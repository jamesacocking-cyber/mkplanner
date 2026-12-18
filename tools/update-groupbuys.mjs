// Keeps data/groupbuys/groupbuys.json (read by groupbuys.html) up to date with:
//   - Geekhack's "Group Buys and Preorders" board (board 70): every thread, its dates, kits and
//     prices, vendors (with the Oceania one picked out), stage (live, production, shipping ...)
//     and the organiser's latest update;
//   - Communikeys (communikeys.xyz): its group buys once they open, and the designs on its
//     Workbench that are still gathering feedback;
//   - AUD exchange rates (European Central Bank, via frankfurter.dev).
//
// Geekhack is read through its feeds (one for new threads, one for new posts), then the first
// page of each thread that is new or has new posts, at most MAX_TOPICS a run, a second apart.
// Anything a run can't read keeps its previous value, so a bad day never empties the list.
//
//   node tools/update-groupbuys.mjs            fetch and update
//   node tools/update-groupbuys.mjs --offline  only re-derive names, profiles, 3D viewer
//                                             matches and stages from what's already saved
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTitle, parseDates, parseKits, statusHint, viewerSetFor } from '../src/groupbuys-lib.js';

const OUT = fileURLToPath(new URL('../data/groupbuys/groupbuys.json', import.meta.url));
const GH = 'https://geekhack.org/index.php';
const BOARD = 70;
const MAX_TOPICS = 40;
const UA = 'mkplanner-groupbuy-tracker (personal, once a day)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, accept = 'text/html') {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept } });
    if (res.ok) return decodeBody(new Uint8Array(await res.arrayBuffer()), res.headers.get('content-type'));
    if (attempt === 3 || (res.status < 500 && res.status !== 429)) throw new Error(`${url}: HTTP ${res.status}`);
    await sleep(3000 * attempt);
  }
}

// ---------- text helpers ----------

// Geekhack serves ISO-8859-1 pages that really are Windows-1252 (the € sign is byte 0x80).
export function decodeBody(bytes, contentType = '') {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 2048));
  const cs = (String(contentType).match(/charset=([\w-]+)/i)?.[1] ?? head.match(/encoding="([\w-]+)"|charset=["']?([\w-]+)/i)?.slice(1).find(Boolean) ?? 'utf-8').toLowerCase();
  return new TextDecoder(/8859-1|latin1|1252/.test(cs) ? 'windows-1252' : cs).decode(bytes);
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', euro: '€', pound: '£', yen: '¥', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
export function decode(s) {
  return String(s ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}
// HTML → plain text with line breaks kept where the post had them.
export function htmlToText(html) {
  return decode(String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|blockquote)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]+>/g, ''))
    .replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
}
const tag = (xml, name) => xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i'))?.[1];

// Entries of an RSS 2 or Atom feed: { title, link, date, author, html }.
export function parseFeed(xml) {
  const out = [];
  for (const [, body] of String(xml).matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi)) {
    const link = decode(tag(body, 'link') || body.match(/<link\b[^>]*href="([^"]+)"/i)?.[1] || tag(body, 'guid') || '').trim();
    out.push({
      title: decode(tag(body, 'title') ?? '').trim(),
      link,
      date: (tag(body, 'pubDate') || tag(body, 'published') || tag(body, 'updated') || '').trim() || null,
      author: decode(tag(tag(body, 'author') ?? '', 'name') ?? tag(body, 'author') ?? tag(body, 'dc:creator') ?? '').trim() || null,
      html: decode(tag(body, 'description') ?? tag(body, 'content') ?? tag(body, 'summary') ?? ''),
    });
  }
  return out;
}
export const topicId = (url) => Number(String(url).match(/topic[=,](\d+)/)?.[1]) || null;
const isoDay = (d) => { const t = new Date(d); return isNaN(t) ? null : t.toISOString().slice(0, 10); };

// ---------- Geekhack thread pages ----------

// SMF dates: "Mon, 16 November 2026, 15:01:23", "Today at 03:12:44", "Yesterday at ...".
export function smfDate(s, now = new Date()) {
  if (!s) return null;
  const rel = s.match(/(today|yesterday)\s+at/i);
  if (rel) { const d = new Date(now); if (/yesterday/i.test(rel[1])) d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
  const m = s.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/i);
  return m ? isoDay(`${m[1]} ${m[2]} ${m[3]} UTC`) : null;
}

// Every post on a thread page: { id, author, date, html, text, lastEdit }.
// Geekhack's theme wraps each post in <div class="post_wrapper">, with the poster's profile link,
// "« Reply #2 on: Wed, 04 November 2026, 11:59:56 »", the body in <div class="inner" id="msg_N">
// and a moderatorbar holding "Last Edit: ...".
export function parsePosts(html, now = new Date()) {
  return String(html).split(/<div class="post_wrapper">/i).slice(1).map((chunk) => {
    const bodyStart = chunk.search(/<div class="inner" id="msg_\d+"/i);
    const bodyEnd = chunk.search(/<div class="moderatorbar">/i);
    const body = bodyStart < 0 ? '' : chunk.slice(bodyStart, bodyEnd > bodyStart ? bodyEnd : undefined);
    return {
      id: Number(chunk.match(/id="msg_(\d+)"/)?.[1]) || null,
      author: decode(chunk.match(/title="View the profile of ([^"]+)"/i)?.[1] ?? '') || null,
      date: smfDate(chunk.match(/on:<\/strong>\s*([^&<»]+)/i)?.[1], now),
      html: body,
      text: htmlToText(body),
      lastEdit: smfDate(chunk.slice(Math.max(0, bodyEnd)).match(/Last Edit:\s*([^»<]+)/i)?.[1], now),
    };
  });
}

// The parts of a thread's first page this tracker uses.
export function parseTopicPage(html, now = new Date()) {
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim() || null;
  const posts = parsePosts(html, now);
  const first = posts[0] ?? { html: '', text: '' };
  const images = [...first.html.matchAll(/<img\b[^>]*src="([^"]+)"[^>]*class="bbc_img/gi)]
    .map((m) => decode(m[1])).filter((u) => /^https?:/.test(u) && !/dlattach|smiley|emoji/i.test(u));
  return { title, text: first.text, image: images[0] ?? null, postedAt: first.date ?? null, starter: first.author ?? null, lastEdit: first.lastEdit ?? null, posts };
}

// The organiser's newest progress post among some posts (not the opening post, not quotes).
export function organiserUpdate(posts, starter, firstId) {
  for (const p of [...posts].reverse()) {
    if (!starter || p.author !== starter || p.id === firstId) continue;
    const own = htmlToText(p.html.replace(/<div class="quoteheader">[\s\S]*?<\/blockquote>(\s*<div class="quotefooter">[\s\S]*?<\/div>\s*<\/div>)?/gi, ''))
      .replace(/\s+/g, ' ').trim();
    if (own.length < 15 || /^(reserved|bump|approval bump)/i.test(own)) continue;
    return { date: p.date, text: own.length > 280 ? own.slice(0, 277).replace(/\s+\S*$/, '') + '…' : own };
  }
  return null;
}

// Details from a first post's text.
const REGIONS = 'US|USA|NA|CA|CAN|EU|UK|KR|CN|JP|SG|SEA|SGP|OCE|AU|AUS|NZ|ANZ|TH|VN|MY|IN|TR|ME|MENA|ASIA|GLOBAL|Worldwide|Oceania|Australia|Europe|Asia|Canada|North America|South America|United States|United Kingdom|Korea|South Korea|China|Japan|Singapore|Southeast Asia|Malaysia|Thailand|Vietnam|India|Turkey|Turkiye|Middle East';
const VENDOR_LINE = new RegExp(`^\\s*[-•*]?\\s*\\[?((?:${REGIONS})(?:\\s*(?:/|,|&|and)\\s*(?:${REGIONS}))*)\\]?\\s*[:–—-]+\\s*(.+)$`, 'i');
export function parseFirstPost(text, ref) {
  const lines = String(text ?? '').split('\n');
  let dates = { start: null, end: null };
  for (const l of lines) {
    if (!/\b(gb|group ?buy|pre-?order|dates?|runs?|live|open|duration|timeline|ends?|closes?)\b/i.test(l)) continue;
    const d = parseDates(l, ref);
    if (d.start || d.end) { dates = d; if (d.start && d.end) break; }
  }
  const vendors = [];
  for (const l of lines) {
    const m = l.match(VENDOR_LINE);
    if (!m) continue;
    const name = m[2].replace(/https?:\/\/\S+/g, '').replace(/\(lead( vendor)?\)/i, '(lead)').replace(/[[\]]/g, '').trim().slice(0, 60);
    if (name && !/^\d/.test(name) && !vendors.some((v) => v.name === name)) vendors.push({ name, region: m[1].trim() });
  }
  const eta = lines.map((l) => l.match(/\b(?:eta|estimated (?:fulfil+ment|delivery|shipping)|fulfil+ment|expected delivery)\b\s*[:–-]?\s*(?:is\s+)?(.{3,60})/i)?.[1]).find(Boolean)?.trim() ?? null;
  const designer = lines.map((l) => l.match(/\b(?:designer|designed by|design by)\s*[:–-]?\s*@?([\w.\- ]{2,30})/i)?.[1]).find(Boolean)?.trim() ?? null;
  return { ...dates, kits: parseKits(text), vendors, eta, designer };
}

// ---------- Communikeys ----------

// Cards linking to /workbench/<slug> or /group-buys/<slug>. Each card has a stage chip
// ("Gathering feedback"), "Rev 2", a picture, the name in <h2>, a one-line pitch, "@designer",
// profile chips ("GMK" "CYL"), and "6 would back · 3 comments".
export function parseCommunikeys(html, section) {
  const seen = new Map();
  const re = new RegExp(`<a\\b[^>]*href="(?:https://communikeys\\.xyz)?/${section}/([a-z0-9-]+)"[^>]*>([\\s\\S]*?)</a>`, 'gi');
  const txt = (s) => htmlToText(s ?? '').replace(/\s+/g, ' ').trim();
  for (const [, slug, inner] of html.matchAll(re)) {
    if (seen.has(slug)) continue;
    const name = txt(inner.match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i)?.[1]);
    if (!name) continue;
    const flat = txt(inner.replace(/<!--.*?-->/g, '').replace(/<\/span>/g, '</span> '));
    const designerAt = inner.replace(/<!--.*?-->/g, '').match(/@([\w.-]+)/);
    // the chips right after the designer
    const chips = [...(inner.split(/@<!--\s*-->|@/).slice(1).join('').match(/<span class="rounded[^"]*"[^>]*>([^<]+)<\/span>/g) ?? [])].map((c) => txt(c));
    const img = inner.match(/<img\b[^>]*src="([^"]+)"/i)?.[1];
    seen.set(slug, {
      id: `ck-${slug}`, slug, name,
      url: `https://communikeys.xyz/${section}/${slug}`,
      stage: txt(inner.match(/<span\b[^>]*stage[^>]*>[\s\S]*?<\/span>([^<]+)<\/span>/i)?.[1]) || null,
      pitch: txt(inner.match(/<p class="line-clamp[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1]) || null,
      rev: Number(flat.match(/\bRev\.?\s*(\d+)/i)?.[1]) || null,
      designer: designerAt?.[1] ?? null,
      tag: chips.join(' ') || null,
      back: Number(flat.match(/(\d+)\s*would back/i)?.[1] ?? NaN),
      comments: Number(flat.match(/(\d+)\s*comments?/i)?.[1] ?? NaN),
      image: img ? new URL(decode(img), 'https://communikeys.xyz').href : null,
    });
  }
  return [...seen.values()].map((x) => ({ ...x, back: isNaN(x.back) ? null : x.back, comments: isNaN(x.comments) ? null : x.comments }));
}
export const ckProfile = (tag) => { const t = String(tag ?? ''); return /MTNU/i.test(t) ? 'MTNU' : /GMK|CYL/i.test(t) ? 'GMK' : /DCS/i.test(t) ? 'DCS' : /PBS/i.test(t) ? 'PBS' : null; };

// ---------- merging ----------

// Re-derive everything that comes from the title, keeping hand-entered or previously read details.
export function enrich(item, sets) {
  if (item.source !== 'geekhack') return item;
  const t = parseTitle(item.title, new Date(item.postedAt ?? Date.now()));
  const out = { ...item, kind: t.kind ?? item.kind, name: t.name || item.name, note: t.note || null, profile: t.profile, category: t.category };
  // a stage word in the current title counts (organisers update titles: "| Shipping to vendors!"),
  // and so does the organiser's newest post
  out.status = stageFrom(t.status, updateStage(item.update?.text), item.status, item.start || item.end);
  out.start ??= t.start; out.end ??= t.end;
  out.viewerSet = sets ? viewerSetFor(out, sets) : item.viewerSet ?? null;
  return out;
}

// The further along of two stages (an organiser's "shipping to vendors" post moves a buy on).
const STAGE_ORDER = ['unknown', 'upcoming', 'live', 'closed', 'production', 'shipping', 'complete', 'cancelled'];
const later = (a, b) => (!a ? b ?? null : !b ? a : STAGE_ORDER.indexOf(a) >= STAGE_ORDER.indexOf(b) ? a : b);

// Stage words in an organiser's post. Stricter than for titles: "should be completed within a week"
// or "the numpad kit will be cancelled" must not mark the whole buy complete or cancelled.
export function updateStage(text) {
  const s = String(text ?? '').toLowerCase();
  if (/\b(group buy|gb|the set|this set|it) (has been|was|is) (officially )?cancel+ed|cancel+ing (the|this) (gb|group buy)/.test(s)) return 'cancelled';
  if (/\b(shipping|shipped|sent|arrived|delivered|heading) to (vendors|customers|forwarders)|now (shipping|delivering)|\bhas shipped|have shipped|fulfil+ment (has )?(started|begun)/.test(s)) return 'shipping';
  if (/moq (has been |was )?(reached|met|hit)|will be made|going into production|into production|in production|production (has )?(started|begun)/.test(s)) return 'production';
  return null;
}
// A finished or cancelled title is final; otherwise the furthest stage the title or the organiser's post shows.
export function stageFrom(title, update, prev, hasDates) {
  if (title === 'cancelled' || title === 'complete') return title;
  return later(later(title, update), title || update ? null : prev) ?? (hasDates ? 'live' : 'unknown');
}

export function mergeTopic(prev, page, feedInfo, now = new Date()) {
  const ref = new Date(page.postedAt ?? prev?.postedAt ?? now);
  const post = parseFirstPost(page.text, ref);
  const t = parseTitle(page.title ?? prev?.title, ref);
  const pick = (a, b) => (a == null || (Array.isArray(a) && !a.length) ? b : a);
  const item = {
    ...(prev ?? {}),
    id: `gh-${feedInfo.id}`, source: 'geekhack', url: `${GH}?topic=${feedInfo.id}.0`,
    title: page.title ?? prev?.title,
    starter: pick(page.starter, prev?.starter ?? feedInfo.author ?? null),
    designer: pick(post.designer, prev?.designer ?? null),
    postedAt: pick(page.postedAt, prev?.postedAt ?? feedInfo.postedAt ?? null),
    lastPostAt: pick(feedInfo.lastPostAt, prev?.lastPostAt ?? null),
    start: pick(post.start ?? t.start, prev?.start ?? null),
    end: pick(post.end ?? t.end, prev?.end ?? null),
    kits: pick(post.kits, prev?.kits ?? []),
    vendors: pick(post.vendors, prev?.vendors ?? []),
    eta: pick(post.eta, prev?.eta ?? null),
    image: pick(page.image, prev?.image ?? null),
    status: stageFrom(t.status, updateStage(feedInfo.update?.text), prev?.status, post.start || post.end),
    firstSeen: prev?.firstSeen ?? now.toISOString().slice(0, 10),
  };
  if (feedInfo.update) item.update = feedInfo.update;
  return item;
}

// ---------- main ----------

async function fetchFx(prev) {
  try {
    const j = JSON.parse(await get('https://api.frankfurter.dev/v1/latest?base=AUD&symbols=USD,EUR,GBP,CAD,SGD,CNY,KRW,JPY', 'application/json'));
    if (j.rates?.USD) {
      // keep yesterday's rates unless the US dollar moved by more than 0.5%, so the file doesn't change every day
      if (prev?.perAUD?.USD && Math.abs(j.rates.USD / prev.perAUD.USD - 1) < 0.005) return prev;
      return { perAUD: j.rates, date: j.date, source: 'European Central Bank via frankfurter.dev' };
    }
  } catch (e) { console.warn(`  fx: ${e.message}`); }
  return prev ?? null;
}

async function main() {
  const offline = process.argv.includes('--offline');
  const now = new Date();
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* first run */ }
  let sets = null;
  try { sets = (await import('../data/sets/gmk.js')).gmkSets; } catch { /* viewer data missing */ }
  const items = new Map((previous?.items ?? []).map((i) => [i.id, i]));
  let workbench = previous?.workbench ?? [];
  let fx = previous?.fx ?? null;

  if (!offline) {
    // 1. Geekhack: threads with new posts, and new threads
    const touched = new Map(); // id → { id, lastPostAt, author, update }
    for (const [sa, limit] of [['recent', 100], ['news', 40]]) {
      try {
        const feed = parseFeed(await get(`${GH}?action=.xml;type=rss2;sa=${sa};board=${BOARD};limit=${limit}`, 'application/rss+xml'));
        for (const e of feed) {
          const id = topicId(e.link);
          if (!id) continue;
          const t = touched.get(id) ?? { id };
          const day = isoDay(e.date);
          if (day && (!t.lastPostAt || day > t.lastPostAt)) t.lastPostAt = day;
          if (sa === 'news') t.postedAt = day;
          // the newest post's link (topic=N.msgM) opens the page it's on
          const msg = Number(e.link.match(/msg(\d+)/)?.[1]);
          if (sa === 'recent' && msg && (!t.lastMsg || msg > t.lastMsg)) t.lastMsg = msg;
          touched.set(id, t);
        }
        console.log(`Geekhack ${sa}: ${feed.length} entries.`);
      } catch (e) { console.warn(`  geekhack ${sa}: ${e.message}`); }
      await sleep(1500);
    }
    let fetched = 0;
    const queue = [...touched.values()]
      .filter((t) => { const p = items.get(`gh-${t.id}`); return !p || !p.lastPostAt || t.lastPostAt > p.lastPostAt; })
      .sort((a, b) => String(b.lastPostAt).localeCompare(String(a.lastPostAt)));
    for (const t of queue.slice(0, MAX_TOPICS)) {
      try {
        const page = parseTopicPage(await get(`${GH}?topic=${t.id}.0`), now);
        if (!page.title || !page.posts.length || /an error has occurred/i.test(page.title) || /^\s*\[?IC\]/i.test(page.title)) continue;
        // the organiser's latest post: on the page with the newest reply, else on page 1
        let posts = page.posts;
        if (t.lastMsg && !posts.some((p) => p.id === t.lastMsg)) {
          await sleep(1200);
          try { posts = [...posts, ...parsePosts(await get(`${GH}?topic=${t.id}.msg${t.lastMsg}`), now)]; } catch (e) { console.warn(`  topic ${t.id} latest: ${e.message}`); }
        }
        const update = organiserUpdate(posts, page.starter, page.posts[0]?.id);
        const prev = items.get(`gh-${t.id}`);
        if (update && (!prev?.update?.date || update.date >= prev.update.date)) t.update = update;
        items.set(`gh-${t.id}`, mergeTopic(prev, page, t, now));
        fetched++;
      } catch (e) { console.warn(`  topic ${t.id}: ${e.message}`); }
      await sleep(1200);
    }
    console.log(`Read ${fetched} Geekhack threads (${queue.length} had news).`);

    // 2. Communikeys
    try {
      const gbs = parseCommunikeys(await get('https://communikeys.xyz/group-buys'), 'group-buys');
      for (const g of gbs) {
        const prev = items.get(g.id);
        items.set(g.id, { ...prev, ...g, source: 'communikeys', title: g.name, profile: ckProfile(g.tag), category: 'keycaps',
          status: prev?.status ?? 'live', firstSeen: prev?.firstSeen ?? now.toISOString().slice(0, 10) });
      }
      const wb = parseCommunikeys(await get('https://communikeys.xyz/workbench'), 'workbench');
      if (wb.length) workbench = wb.map((w) => ({ ...w, profile: ckProfile(w.tag) }));
      console.log(`Communikeys: ${gbs.length} group buys, ${wb.length} workbench designs.`);
    } catch (e) { console.warn(`  communikeys: ${e.message}`); }

    fx = await fetchFx(fx);
  }

  const list = [...items.values()].map((i) => enrich(i, sets))
    .sort((a, b) => String(b.lastPostAt ?? b.postedAt).localeCompare(String(a.lastPostAt ?? a.postedAt)));
  const data = { checkedAt: now.toISOString(), fx, items: list, workbench };
  const strip = (d) => d && JSON.stringify({ ...d, checkedAt: null });
  if (previous && strip(previous) === strip(data)) { console.log(`No changes (${list.length} group buys).`); return; }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log(`${list.length} group buys, ${workbench.length} Communikeys workbench designs saved.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
