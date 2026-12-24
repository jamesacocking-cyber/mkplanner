// Keeps data/groupbuys/groupbuys.json (read by groupbuys.html) up to date with:
//   - Geekhack's "Group Buys and Preorders" board (board 70): every thread, its dates, kits and
//     prices, vendors (with the Oceania one picked out), stage (live, production, shipping ...)
//     and the organiser's latest update;
//   - Communikeys (communikeys.xyz): its group buys once they open;
//   - Alexotos' tracker data, KeyAtlas' group buy list, GMK's own shop and the vendors' Shopify stores;
//   - the page each listed buy links to at any other shop, for what that shop charges Australians;
//   - boards' complete prices checked by hand for the build planner (data/planner/board-prices.json);
//   - AUD exchange rates (European Central Bank, via frankfurter.dev);
// and writes the calendar files groupbuys.html links to (src/groupbuys-calendar.js):
// data/groupbuys/groupbuys.ics, a feed of every listed buy's opening and closing day, and one
// file per buy in data/groupbuys/calendar/.
//
// Geekhack is read through its feeds (one for new threads, one for new posts), then the first
// page of each thread that is new or has new posts, at most MAX_TOPICS a run, a second apart.
// Anything a run can't read keeps its previous value, so a bad day never empties the list.
//
//   node tools/update-groupbuys.mjs            fetch and update
//   node tools/update-groupbuys.mjs --offline  only re-derive names, profiles, 3D viewer
//                                             matches and stages from what's already saved
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTitle, parseDates, parseKits, statusHint, viewerSetFor, layoutOf, inScope, matchKey, cleanName, currencyOf, isBaseKit, toAUD, statusNow, onTracker } from '../src/groupbuys-lib.js';
import { toICS, calendarFiles } from '../src/groupbuys-calendar.js';
import { inAustralia, feedCurrency } from './shopify.mjs';

const OUT = fileURLToPath(new URL('../data/groupbuys/groupbuys.json', import.meta.url));
const FEED = fileURLToPath(new URL('../data/groupbuys/groupbuys.ics', import.meta.url));
const CAL_DIR = fileURLToPath(new URL('../data/groupbuys/calendar/', import.meta.url));
const CHECKED = fileURLToPath(new URL('../data/planner/board-prices.json', import.meta.url));
const SITE = 'https://jamesacocking-cyber.github.io/mkplanner/'; // the published site, for links in calendar entries
const GH = 'https://geekhack.org/index.php';
const BOARD = 70;
const MAX_TOPICS = 40;
const UA = 'groupbuy-tracker (personal, once a day)';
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


// ---------- other sources: Alexotos, KeyAtlas and the shops ----------
//
// Each gives "records": one set or board as that source sees it, with the shop listings it knows
// of. mergeRecords() files every record under the Geekhack thread for the same set when there is
// one (matchKey), or under a card of its own.

// Shops James named (2026-12-19) that run Shopify, so /products.json lists what they sell.
// currency: the shop's own (from its /meta.json). The feeds are read as Australia sees them, and some shops have
// Australian prices of their own, so each listing is saved with the currency the shop gave.
export const SHOPS = [
  { id: 'knc', name: 'Keebz N Cables', url: 'https://keebzncables.com', region: 'AU', currency: 'AUD' },
  { id: 'switchkeys', name: 'SwitchKeys', url: 'https://switchkeys.com.au', region: 'AU', currency: 'AUD' },
  { id: 'soupkeys', name: 'SoupKeys', url: 'https://www.soupkeys.com', region: 'AU', currency: 'AUD' },
  // Toro Studio's shop (found 2026-12-21 through its Discord, which doesn't publish its group buy posts to followers)
  { id: 'toro', name: 'Toro Studio', url: 'https://torokeeb.store', region: 'AU', currency: 'AUD' },
  { id: 'bowl', name: 'Bowl Keyboards', url: 'https://bowlkeyboards.com', region: 'US', currency: 'USD' },
  { id: 'omnitype', name: 'Omnitype', url: 'https://omnitype.com', region: 'US', currency: 'USD' },
  { id: 'novelkeys', name: 'NovelKeys', url: 'https://novelkeys.com', region: 'US', currency: 'USD' },
  { id: 'sneakbox', name: 'Sneakbox', url: 'https://sneakbox.com', region: 'US', currency: 'USD' },
  { id: 'mode', name: 'Mode Designs', url: 'https://modedesigns.com', region: 'US', currency: 'USD' },
  { id: 'merisi', name: 'Merisi Works', url: 'https://merisi.works', region: 'US', currency: 'USD' },
  { id: 'jjw', name: 'jjw', url: 'https://jjwkb.com', region: 'US', currency: 'USD' },
  { id: 'oblotzky', name: 'Oblotzky Industries', url: 'https://oblotzky.industries', region: 'EU', currency: 'EUR' },
  { id: 'kbdfans', name: 'KBDfans', url: 'https://kbdfans.com', region: 'CN', currency: 'USD' },
  { id: 'qwertykeys', name: 'Qwertykeys', url: 'https://qwertykeys.com', region: 'HK', currency: 'USD' },
  { id: 'swagkeys', name: 'Swagkeys', url: 'https://swagkeys.com', region: 'KR', currency: 'USD' },
  { id: 'geon', name: 'Geon Works', url: 'https://geon.works', region: 'KR', currency: 'USD' },
  { id: 'klc', name: 'KLC', url: 'https://klc-playground.com', region: 'KR', currency: 'USD' },
  { id: 'ilumkb', name: 'iLumkb', url: 'https://ilumkb.com', region: 'SG', currency: 'SGD' },
  { id: 'qwertyqop', name: 'qwertyqop', url: 'https://qwertyqop.com', region: 'SG', currency: 'SGD' },
  // added 2026-12-21
  { id: 'machina', name: 'Machina', url: 'https://machina.mx', region: 'HK', currency: 'USD' },
  { id: 'nuxros', name: 'Nuxros', url: 'https://nuxroskb.store', region: 'VN', currency: 'USD' },
  { id: 'thocc', name: 'Thocc Exchange', url: 'https://thoccexchange.com', region: 'UK', currency: 'GBP' },
  // its whole feed is 3.8 MB; these two collections hold its group buys
  { id: 'zfrontier', name: 'zFrontier', url: 'https://en.zfrontier.com', region: 'HK', currency: 'USD',
    feeds: ['/collections/groupbuy/products.json?limit=250', '/collections/pre-order/products.json?limit=250'] },
];
// Named sources with nothing this script can read, said on the page so they aren't silently missing.
export const UNREADABLE = [
  ['Keyspensory', 'it sells pre-orders and in-stock boards rather than group buys, and its catalogue is only at an /api/ address its robots.txt asks bots to stay out of'],
  ['Show Labs', 'its site turns away automated requests'],
  ['KeycapLendar', 'an app whose data can’t be read without signing in'],
  ['Reddit', 'refuses requests from GitHub’s servers'],
];

const GBISH = /group[\s-]?buy|\[gb\]|\(gb\)|\bgb\b|pre-?orders?|preorder/i;
// "$169 grand base", "€89 base", "From $45", "C$155", "HK$2,110.00" → { price, currency }
export function parseMoney(text) {
  const m = String(text ?? '').match(/((?:\b[a-z]{1,3})?\$|[€£¥₩])\s*(\d[\d.,]*)|(\d[\d.,]*)\s*(€|USD|EUR|GBP|AUD|SGD|CAD|HKD)/i);
  const currency = m && currencyOf(m[1] ?? m[4]);
  if (!currency) return null;
  // one or two digits after the last dot or comma are cents; any other separator groups thousands
  const [, whole, cents = '0'] = (m[2] ?? m[3]).replace(/[.,]+$/, '').match(/^(.*?)(?:[.,](\d{1,2}))?$/);
  return { price: Number(`${whole.replace(/[.,]/g, '')}.${cents}`), currency };
}
const day = (d) => (d ? String(d).replace(/^\$D/, '').slice(0, 10) : null);
// Some trackers get years wrong ("30 Nov - 20 Dec" saved as ending 2023): drop an end that's
// before the start or more than five months after it, and anything that isn't a date.
function saneDates(start, end) {
  [start, end] = [start, end].map((d) => (/^\d{4}-\d\d-\d\d$/.test(d ?? '') ? d : null));
  if (start && end && (end < start || (new Date(end) - new Date(start)) / 864e5 > 150)) end = null;
  return { start, end };
}
function describe(name, { category, extra = '' } = {}) {
  const p = parseTitle(cleanName(name));
  const caps = /keycaps?|keyset/i.test(name);
  // "... Add-ons", "... Plates" or "... Keyboard Accessories" for a board, even one named after a keycap set
  const parts = !caps && layoutOf(name) && /\b(add-?ons?|parts|plates?|pcbs?|weights?|(?:top|bottom) case|accessor(?:y|ies)|foams?|stabili[sz]ers?)\b/i.test(name)
    && !/\bkeyboard kit\b|\bbarebones?\b/i.test(name);
  // "SENSY Seal80 DCS Night Special Edition Barebone Kit" is a board named after a DCS set, not keycaps
  const board = !caps && layoutOf(name) && /\b(barebones?|keyboard)\b/i.test(name);
  const cat = parts ? 'parts' : board ? 'keyboards' : caps && !category ? 'keycaps' : category ?? p.category;
  return {
    name: p.name || cleanName(name),
    profile: cat === 'keycaps' ? p.profile : null,
    layout: cat === 'keyboards' ? p.layout ?? layoutOf(`${name} ${extra}`) : null,
    category: cat,
  };
}

// ---------- board parts (read by the build planner) ----------
// A part row: { type: 'kit' | 'plate' | 'pcb' | 'other', name, price, currency, source, shop, region, url, available, inKit }.
// inKit rows are choices inside a kit (price is the extra over the kit's cheapest price); the others are bought on their own.
export function partType(name, fallback = 'other') {
  const s = String(name ?? '');
  if (/\b(kit|keyboard|case|barebones?|bundle)\b|^\s*(base|from)\s*$/i.test(s)) return 'kit';
  if (/\bplates?\b/i.test(s)) return 'plate';
  if (/\bpcbs?\b|daughter ?board/i.test(s)) return 'pcb';
  return fallback;
}
// "Neo80 Cu - Parts (Pre-Order)", "[PRE-ORDER] Parts for Seal80 Nights Edition [...]", "Cat 60 PCB" → the board's name
const PART_WORDS = /\b(?:spare|extra)?\s*(?:parts?|plates?|pcbs?|components)\b(?:\s+for\b)?/gi;
export function boardOfParts(title) {
  const s = cleanName(title).replace(/\s*\[[^\]]*\]\s*/g, ' ').replace(PART_WORDS, ' ');
  return s.split(/\s+[|–—-]\s+|\s+-\s*$|^\s*-\s+/).map((x) => x.trim()).find(Boolean) ?? '';
}
const PARTS_PRODUCT = /\b(?:parts?|plates?|pcbs?|components)\b/i;
const tidy = (t) => cleanName(t).replace(/\s*\[[^\]]*\]\s*/g, ' ').replace(/\s+/g, ' ').trim();

// What a product costs: a keycap set's base kit (base: true), as its add-on kits cost less, or a board's cheapest
// version. A mouse pad, a $2 pack of screws or a "case only" sold on a board's page isn't the board.
export function productPrice(p, category) {
  const priced = (p.variants ?? []).map((v) => ({ title: v.title, price: Number(v.price) })).filter((v) => v.price > 0);
  const base = category === 'keycaps' && (priced.find((v) => isBaseKit(v.title)) ?? (priced.length === 1 && priced[0]));
  if (base) return { price: base.price, base: true };
  const kits = category === 'keyboards' ? priced.filter((v) => partType(v.title) === 'kit') : [];
  const whole = kits.filter((v) => !/\bonly\b/i.test(v.title));
  const prices = [whole, kits, priced].find((x) => x.length)?.map((v) => v.price) ?? [];
  return { price: prices.length ? Math.min(...prices.filter((n) => n >= 0.2 * Math.max(...prices))) : null };
}

// Rows for a keyboard kit product: the kit at its price, plus each plate or PCB choice it offers.
function kitParts(p, shop, price) {
  const row = { shop: shop.name, region: shop.region, url: `${shop.url}/products/${p.handle}`, currency: shop.currency };
  const out = [{ type: 'kit', name: p.title.replace(/\s*[[(][^\])]*(?:pre-?order|group ?buy|gb)[^\])]*[\])]\s*/gi, ' ').trim(), price, available: (p.variants ?? []).some((v) => v.available !== false), ...row }];
  (p.options ?? []).forEach((o, n) => {
    const type = /plate/i.test(o.name) && !/pcb/i.test(o.name) ? 'plate' : /pcb/i.test(o.name) && !/plate/i.test(o.name) ? 'pcb' : null;
    if (!type) return;
    const cheapest = (v) => Math.min(...(p.variants ?? []).filter((x) => x[`option${n + 1}`] === v).map((x) => Number(x.price)).filter((x) => x > 0));
    const costs = o.values.map((v) => [v, cheapest(v)]).filter(([, c]) => Number.isFinite(c));
    const low = Math.min(...costs.map(([, c]) => c));
    for (const [v, c] of costs) out.push({ type, name: /plate|pcb/i.test(v) ? v : `${v} ${type === 'plate' ? 'plate' : 'PCB'}`, price: Math.round((c - low) * 100) / 100, inKit: true, ...row });
  });
  return out;
}
// Rows for a product that sells a board's plates, PCBs and spares on their own.
function partsProductRows(p, shop) {
  const fallback = partType(p.title.replace(/\bparts?\b/i, ''), 'other');
  return (p.variants ?? []).filter((v) => Number(v.price) > 0).map((v) => ({
    type: partType(v.title === 'Default Title' ? p.title : v.title, fallback),
    name: v.title === 'Default Title' ? tidy(p.title) : v.title, price: Number(v.price), currency: shop.currency,
    shop: shop.name, region: shop.region, url: `${shop.url}/products/${p.handle}`, available: !!v.available,
  })).map((r) => (r.type === 'kit' ? { ...r, type: 'other' } : r));
}

// What a shop calls a listing: its title first ("[GB] ...", "[Pre-order] ..."), then its tags.
export function shopKind(title, tags = '') {
  if (/group[\s-]?buy|\[gb\]|\(gb\)|\bgb\b/i.test(title)) return 'GB';
  if (/pre[\s-]?orders?|preorder/i.test(title)) return 'Pre-order';
  return /pre[\s-]?orders?|preorder/i.test(tags) && !/group[\s-]?buy|\bgb\b/i.test(tags) ? 'Pre-order' : 'GB';
}

// A Shopify shop's group buys and pre-orders.
const ADDON = /down ?payment|\[extras|\bextras? (?:pre-?order|run)|artisans?\b|\b\d?\s*pack\b|accent pack/i;

export function shopRecords(shop, products, now = new Date()) {
  const out = [];
  for (const p of products ?? []) {
    const tags = (p.tags ?? []).join(' ');
    const type = String(p.product_type ?? '');
    // plates, PCBs and spares sold on their own go on the board they're for (if it's tracked, and they're on sale or recent)
    if (PARTS_PRODUCT.test(p.title) && !/keycap|deskmat|desk mat|switch/i.test(`${p.title} ${type}`) && boardOfParts(p.title)) {
      const board = boardOfParts(p.title);
      const rows = partsProductRows(p, shop);
      if ((rows.some((r) => r.available) || now - new Date(p.published_at ?? 0) < 400 * 864e5) && layoutOf(board)) out.push({ source: `shop:${shop.id}`, attachTo: matchKey({ category: 'keyboards', name: board }), title: p.title, parts: rows });
      continue;
    }
    if (now - new Date(p.published_at ?? p.created_at ?? 0) > 400 * 864e5) continue;
    if (!GBISH.test(`${p.title} ${tags} ${type}`) || /\b(?:in[\s-]?stock|instock)\b/i.test(p.title)) continue;
    // Down payments, extras runs, artisans and small packs are add-ons, not group buys of their own.
    if (ADDON.test(p.title)) continue;
    const d = describe(p.title, { category: /keycap/i.test(type) ? 'keycaps' : undefined, extra: `${type} ${tags}` });
    if (/parts?|accessor|artisan|desk|cable|switch/i.test(type) && d.category !== 'keycaps') continue;
    const text = htmlToText(p.body_html ?? '');
    const post = parseFirstPost(text, new Date(p.published_at ?? now));
    const available = (p.variants ?? []).some((v) => v.available);
    const dates = saneDates(post.start, post.end);
    // A sold-out listing only matters while its group buy is recent.
    if (!available && !(dates.end && now - new Date(dates.end) < 30 * 864e5)) continue;
    const { price, base } = productPrice(p, d.category);
    out.push({
      source: `shop:${shop.id}`, ...d, title: p.title,
      ...(d.category === 'keyboards' && price ? { parts: kitParts(p, shop, price) } : {}),
      kind: shopKind(p.title, tags),
      status: available ? 'live' : 'closed',
      ...dates, eta: post.eta, image: p.images?.[0]?.src ?? null,
      postedAt: day(p.published_at),
      listing: { shop: shop.name, region: shop.region, url: `${shop.url}/products/${p.handle}`,
        price, currency: shop.currency, base, end: dates.end, available, read: 'feed' },
    });
  }
  return out;
}

// Alexotos' group buy tracker (alexotos.com/group-buy-tracker) publishes its list as data.json on GitHub.
export function alexotosRecords(data) {
  const out = [];
  for (const i of data?.items ?? []) {
    if (!['keycaps', 'keyboard'].includes(i.type)) continue;
    if (i.type === 'keyboard' && /dynapak|dynacap|\bpcbs?\b|plates?\b|case only|conversion/i.test(i.name)) continue;
    const d = describe(i.name, { category: i.type === 'keycaps' ? 'keycaps' : 'keyboards', extra: i.note ?? '' });
    const money = parseMoney(i.price);
    out.push({
      source: 'alexotos', ...d, title: i.name,
      kind: i.kind === 'preorder' ? 'Pre-order' : i.kind === 'ic' ? 'IC' : 'GB',
      status: i.kind === 'ic' ? 'ic' : i.soon ? 'upcoming' : 'live',
      ...saneDates(i.start, i.end), eta: i.ships ?? null, designer: i.designer ?? null, image: i.img ?? null,
      postedAt: i.added ?? null, priceText: i.price ?? null,
      kits: money ? [{ name: /base/i.test(i.price) ? 'Base' : 'From', price: money.price, currency: money.currency }] : [],
      listings: (i.vendors ?? []).map((v) => ({ shop: v.n, region: v.r, url: v.u, ...(parseMoney(v.p) ?? { price: null, currency: null }), end: saneDates(i.start, v.end).end })),
    });
  }
  return out;
}

// KeyAtlas (keyatlas.io) project lists are Next.js pages: the projects are in the page's flight data.
export function keyAtlasProjects(html) {
  let flight = '';
  for (const m of String(html).matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) { try { flight += JSON.parse(m[1]); } catch { /* not a string chunk */ } }
  const out = [];
  for (let at = flight.indexOf('"initialProjects":['); at >= 0; at = flight.indexOf('"initialProjects":[', at + 1)) {
    const i = flight.indexOf('[', at);
    let depth = 0, inStr = false;
    for (let j = i; j < flight.length; j++) {
      const c = flight[j];
      if (inStr) { if (c === '\\') j++; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '[' || c === '{') depth++;
      else if ((c === ']' || c === '}') && !--depth) { try { out.push(...JSON.parse(flight.slice(i, j + 1))); } catch { /* cut short */ } break; }
    }
  }
  return out;
}
const KA_STATUS = { GROUP_BUY: 'live', INTEREST_CHECK: 'ic', PRODUCTION: 'production', SHIPPING: 'shipping', COMPLETED: 'complete', CANCELLED: 'cancelled', CANCELED: 'cancelled' };
export function keyAtlasRecords(projects) {
  const out = [];
  for (const p of projects ?? []) {
    if (!['KEYCAPS', 'KEYBOARDS'].includes(p.category)) continue;
    const d = describe(p.title, { category: p.category === 'KEYCAPS' ? 'keycaps' : 'keyboards' });
    if (d.category === 'keycaps' && !d.profile && (p.tags ?? []).includes('dcs-profile')) d.profile = 'DCS';
    out.push({
      source: 'keyatlas', ...d, title: p.title, url: `https://keyatlas.io/projects/${p.slug}`,
      kind: 'GB', status: KA_STATUS[p.status] ?? 'unknown',
      ...saneDates(day(p.gbStartDate), day(p.gbEndDate)), eta: p.estimatedDelivery || null, designer: p.designer ?? null,
      image: p.heroImage ?? null, postedAt: day(p.createdAt),
      kits: p.priceMin ? [{ name: 'From', price: p.priceMin / 100, currency: p.currency ?? 'USD' }] : [],
      listings: p.vendor?.name ? [{ shop: p.vendor.name, region: null, url: null, price: null, currency: null }] : [],
    });
  }
  return out;
}

// GMK's own shop (Shopware 6). Its Group Buys category is alphabetical, 12 to a page, with no dates or stock,
// so the newest products (GMK numbers count up) are opened: each page says "Group buy: Nov. 20th - Dec. 20th
// 2026" and shows a buy button only while its kits can be ordered.
export const GMK_GROUP_BUYS = 'https://www.gmk.net/shop/en/group-buys/';
export function gmkListing(html) {
  const products = [];
  for (const box of String(html).split('class="card product-box').slice(1)) {
    const url = box.match(/href="(https:\/\/www\.gmk\.net\/shop\/en\/[^"]+)"/)?.[1];
    const name = box.match(/title="([^"]+)"/)?.[1];
    if (!url || !name) continue;
    const price = box.match(/class="product-price[^"]*">\s*€\s*([\d.,]+)/)?.[1];
    products.push({ name: decode(name).replace(/\s+/g, ' ').trim(), url, number: Number(url.match(/\/gmk(\d+)$/i)?.[1]) || null,
      price: price ? Number(price.replace(/,/g, '')) : null });
  }
  const pages = Math.max(1, ...[...String(html).matchAll(/[?&]p=(\d+)/g)].map((m) => Number(m[1])));
  return { products, pages };
}
export function gmkRecord(product, html, now = new Date()) {
  const text = htmlToText(html);
  const gb = text.match(/Group buy:\s*([^\n]{0,60}?\d{4})/i);
  const { start, end } = gb ? parseDates(gb[1], now) : { start: null, end: null };
  const available = /class="[^"]*\bbtn-buy\b/.test(html);
  const today = now.toISOString().slice(0, 10);
  return {
    source: 'shop:gmk', ...describe(product.name, { category: 'keycaps' }), title: product.name,
    kind: /pre-?order/i.test(product.name) ? 'Pre-order' : 'GB',
    status: start && start > today ? 'upcoming' : available ? 'live' : 'closed',
    ...saneDates(start, end),
    eta: text.match(/Available from\s+(Q[1-4]\s*\/\s*\d{4}|[A-Z][a-z]+\.?\s+\d{4})/i)?.[1].replace(/\s*\/\s*/, ' ') ?? null,
    image: [html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/)?.[1]].find((u) => u && !/placeholder/i.test(u)) ?? null,
    listing: { shop: 'GMK', region: 'DE', url: product.url, price: product.price, currency: 'EUR', available },
  };
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const shopKey = (name) => slug(name).replace(/-/g, '').replace(/(keyboards?|works|industries|store|studio)$/, '');
const sameShop = (a, b) => shopKey(a) === shopKey(b);
// A closing date in a shop's description counts when it's near the buy's own: some are for another round or year.
const nearEnd = (end, item) => (end && item.end && Math.abs(new Date(end) - new Date(item.end)) / 864e5 <= 45 ? end : null);

// Files every record under its card. readSources: the sources that answered this run; a card keeps
// the listings of a source that didn't, so one bad day doesn't strip its shops.
// "MM Studio Class 60 V2" and "Class60 V2", "KBDfans Ko-Onibi 60%" and "Ko-Onibi 60%": one name ends with the other.
function nearKey(key, byKey) {
  const [kind, base, round] = key.split('|');
  const ok = (b) => b.length >= 5 && (/\d/.test(b) || b.includes(' '));
  for (const k of byKey.keys()) {
    const [k2, b2, r2] = k.split('|');
    if (k2 !== kind || r2 !== round || b2 === base) continue;
    if ((base.endsWith(` ${b2}`) && ok(b2)) || (b2.endsWith(` ${base}`) && ok(base))) return k;
  }
  return null;
}

export function mergeRecords(items, records, readSources, now = new Date()) {
  // Items that only the trackers and shops know about are rebuilt from this run's records when every one of their
  // sources was read; one that has gone from them stays from its closing day (it can still be open in another
  // time zone) until 30 days after, as closed.
  const today = now.toISOString().slice(0, 10);
  const rebuilt = new Map();
  for (const [id, item] of items) {
    if (!id.startsWith('x-') || !(item.sources ?? [item.source]).every((x) => readSources.has(x))) continue;
    rebuilt.set(id, item);
    items.delete(id);
  }
  const byKey = new Map();
  for (const i of items.values()) if (inScope(i)) byKey.set(matchKey(i), i);
  const fresh = new Map(); // id → listings from this run
  const freshParts = new Map(); // id → part rows from this run
  const addParts = (item, rows, source) => freshParts.set(item.id, [...(freshParts.get(item.id) ?? []), ...rows.map((x) => ({ ...x, source }))]);
  const loose = [];
  for (const r of records) {
    if (r.attachTo) { loose.push(r); continue; }
    if (!inScope(r)) continue;
    const key = matchKey(r);
    let item = byKey.get(key) ?? byKey.get(nearKey(key, byKey));
    if (!item) {
      const id = `x-${slug(key)}`;
      item = {
        id, source: r.source, url: r.url ?? r.listings?.find((l) => l.url)?.url ?? r.listing?.url ?? null,
        title: r.title, name: r.name, category: r.category, profile: r.profile, layout: r.layout, kind: r.kind,
        status: r.status, start: null, end: null, kits: [], vendors: [], eta: null, designer: null, image: null,
        postedAt: r.postedAt ?? null, firstSeen: rebuilt.get(id)?.firstSeen ?? today,
        // listings and parts from shops not read this run carry over (the last pass keeps only those)
        ...(rebuilt.has(id) ? { listings: rebuilt.get(id).listings, parts: rebuilt.get(id).parts } : {}),
        ...(items.get(id) ?? {}),
      };
      rebuilt.delete(id);
      items.set(item.id, item);
      byKey.set(key, item);
    }
    // fill gaps; a Geekhack thread's own details win
    for (const k of ['start', 'end', 'eta', 'designer', 'image']) if (item[k] == null && r[k] != null) item[k] = r[k];
    if (!item.kits?.length && r.kits?.length) item.kits = r.kits;
    if (!item.url && r.url) item.url = r.url;
    if (item.source !== 'geekhack' && r.status && (item.status === 'unknown' || (r.source === 'alexotos' && r.status !== 'closed'))) item.status = r.status;
    item.sources = [...new Set([...(item.sources ?? [item.source]), r.source])];
    const list = fresh.get(item.id) ?? [];
    for (const l of [...(r.listings ?? []), r.listing && { ...r.listing, end: nearEnd(r.listing.end, item) }].filter(Boolean)) {
      const same = list.find((x) => sameShop(x.shop, l.shop));
      if (!same) { list.push({ ...l, source: r.source }); continue; }
      // what a shop itself charges Australians beats a tracker's copy of its price
      if (l.read && l.price && !same.read) Object.assign(same, { price: l.price, currency: l.currency, base: l.base });
      for (const k of ['url', 'price', 'currency', 'region', 'end', 'available', 'read']) if (same[k] == null && l[k] != null) same[k] = l[k];
    }
    fresh.set(item.id, list);
    if (r.parts?.length && item.category === 'keyboards') addParts(item, r.parts, r.source);
  }
  for (const [id, item] of rebuilt) if (item.end && item.end <= today && (now - new Date(item.end)) / 864e5 <= 30) items.set(id, item);
  for (const r of loose) {
    const item = byKey.get(r.attachTo);
    if (item?.category === 'keyboards') addParts(item, r.parts, r.source);
  }
  for (const item of items.values()) {
    if (item.category === 'keyboards') {
      const keptParts = (item.parts ?? []).filter((x) => x.source !== 'kits' && !readSources.has(x.source));
      const rows = [...(freshParts.get(item.id) ?? []), ...keptParts];
      if (rows.length) item.parts = rows; else delete item.parts;
    }
    const kept = (item.listings ?? []).filter((l) => !readSources.has(l.source));
    const now2 = fresh.get(item.id) ?? [];
    const merged = [...now2, ...kept.filter((l) => !now2.some((x) => sameShop(x.shop, l.shop)))];
    if (merged.length) item.listings = merged; else delete item.listings;
  }
  return items;
}

// ---------- what boards and sets really cost ----------

// Trackers give the price Americans or Europeans see, often for a set's cheapest add-on, and sometimes in the wrong
// currency. So the page a listed buy links to at a shop whose feed hasn't given its price is asked what it charges
// Australians, and when it closes. A page that can't be read keeps what it last gave. listing.read says where a
// shop's own price came from: 'feed' or 'page'.
export async function readShopPages(items, previous, fetchText, pause = 1000) {
  const before = new Map(previous.map((i) => [i.id, i]));
  for (const item of items) {
    const listings = [];
    const parts = [];
    for (const l of item.listings ?? []) {
      if (l.source === 'checked') continue; // withChecked() adds these again
      const [, shop, handle] = (l.read !== 'feed' && l.url?.match(/^(https:\/\/[^/]+)\/(?:.*\/)?products\/([^/?#]+)/)) || [];
      if (!handle) { listings.push(l); continue; }
      try {
        const { product } = JSON.parse(await fetchText(inAustralia(`${shop}/products/${handle}.json`), 'application/json'));
        if (describe(product.title).category === 'parts') throw new Error(`"${product.title}" is only parts`);
        const { price, base } = productPrice(product, item.category);
        const currency = product.variants[0]?.price_currency;
        if (price && !currency) throw new Error('its price has no currency');
        const post = parseFirstPost(htmlToText(product.body_html), new Date(product.published_at));
        listings.push({ ...l, ...(price && { price, currency, base }), end: l.end ?? nearEnd(saneDates(post.start, post.end).end, item), read: 'page' });
        if (price && item.category === 'keyboards') parts.push(...kitParts(product, { name: l.shop, region: l.region, url: shop, currency }, price));
      } catch (e) {
        console.warn(`  ${item.name} at ${l.shop}: ${e.message}`);
        const old = before.get(item.id);
        const was = old?.listings?.find((x) => x.read && x.url === l.url);
        listings.push(was ? { ...l, price: was.price, currency: was.currency, base: was.base, end: l.end ?? was.end, read: 'page' } : l);
        parts.push(...(old?.parts ?? []).filter((x) => x.source === 'page' && x.shop === l.shop));
      }
      await sleep(pause);
    }
    if (item.listings) item.listings = listings;
    if (parts.length) item.parts = [...(item.parts ?? []), ...parts.map((x) => ({ ...x, source: 'page' }))];
  }
}

// The least a hand-checked board can cost: the cheapest shop's complete kit, or the kit plus the cheapest of each part
// it needs but leaves out.
function checkedPrice({ kit, alsoAt = [], choices = [], prebuilt }, fx) {
  const aud = (price, currency = kit.currency) => (price == null ? null : toAUD(price, currency, fx)) ?? Infinity;
  const at = ({ price, currency, shop, url }) => ({ price, currency, shop, url });
  const apart = choices.filter((c) => c.required && !c.included);
  if (prebuilt || !apart.length) {
    const best = alsoAt.reduce((a, b) => (aud(b.price, b.currency) < aud(a.price, a.currency) ? b : a), kit);
    return { ...at(best), ...(prebuilt && { built: true }) };
  }
  const out = at(kit);
  const parts = apart.map((c) => (/^[A-Z]+$/.test(c.label) ? c.label : c.label.toLowerCase()));
  const total = apart.reduce((sum, c) => sum + Math.min(...c.options.map((o) => aud(o.price, o.currency))), aud(kit.price));
  const cents = (n) => Math.round(n * 100) / 100;
  return Number.isFinite(total) ? { ...out, price: cents(total), currency: 'AUD', kit: cents(aud(kit.price)), parts } : { ...out, parts };
}

// A board's hand-checked price goes on its card, and the shops checked join its listings. Against that, or against
// the middle one of at least three shops' prices, a shop charging much less is marked part: true (Swagkeys' US$92
// Ko-Onibi is its top case alone), and a stand-in price is dropped (Delta Key Co's is €18 until you pick a colour).
export function withChecked(item, sheet, fx) {
  if (item.category !== 'keyboards') return item;
  const { checked, ...out } = item;
  const aud = (x) => toAUD(x.price, x.currency, fx);
  let listings = (item.listings ?? []).filter((l) => l.source !== 'checked');
  const prices = listings.map(aud).filter(Boolean).sort((a, b) => a - b);
  const whole = sheet ? aud(sheet.kit) : prices.length >= 3 ? prices[Math.floor(prices.length / 2)] : null;
  listings = listings.map(({ part, ...l }) => {
    const share = whole && l.price && aud(l) ? aud(l) / whole : 1;
    return share < 0.2 ? { ...l, price: null } : share < (sheet ? 0.85 : 0.5) ? { ...l, part: true } : l;
  });
  if (sheet) {
    out.checked = checkedPrice(sheet, fx);
    for (const { shop, region = null, url, price, currency } of [sheet.kit, ...(sheet.alsoAt ?? [])]) {
      const at = listings.findIndex((l) => sameShop(l.shop, shop));
      if (at < 0) listings.push({ shop, region, url, price, currency, source: 'checked' });
      else if (!listings[at].price || listings[at].part) { const { part, ...l } = listings[at]; listings[at] = { ...l, url, price, currency }; }
    }
  }
  return listings.length ? { ...out, listings } : out;
}

// ---------- merging ----------

// Re-derive everything that comes from the title, keeping hand-entered or previously read details.
export function enrich(item, sets) {
  return withParts(enrichOne(item, sets));
}
// A board's part rows: the kits from its post or tracker, then what the shops list; kits, plates, PCBs, other.
const PART_ORDER = ['kit', 'plate', 'pcb', 'other'];
export function withParts(item) {
  if (item.category !== 'keyboards') { if (!item.parts) return item; const { parts, ...rest } = item; return rest; }
  const fromKits = (item.kits ?? []).filter((k) => k.price > 0).map((k, n) => ({
    type: partType(k.name, n === 0 ? 'kit' : 'other'), name: k.name, price: k.price, currency: k.currency, source: 'kits' }));
  // one row per shop, part and price (a shop can list the same plate in "Plate", "PCB" and "Extra parts" products)
  const seen = new Map();
  for (const x of (item.parts ?? []).filter((r) => r.source !== 'kits')) {
    const k = [x.shop, x.type, String(x.name).toLowerCase(), x.price, !!x.inKit].join('|');
    if (!seen.has(k) || (x.available && !seen.get(k).available)) seen.set(k, x);
  }
  const rows = [...fromKits, ...seen.values()];
  const oce = (x) => (/^(AU|NZ)$/.test(x.region ?? '') ? 0 : 1);
  rows.sort((a, b) => PART_ORDER.indexOf(a.type) - PART_ORDER.indexOf(b.type) || (a.source === 'kits' ? -1 : b.source === 'kits' ? 1 : 0)
    || oce(a) - oce(b) || String(a.shop ?? '').localeCompare(String(b.shop ?? '')) || !!a.inKit - !!b.inKit || a.price - b.price);
  if (!rows.length) { const { parts, ...rest } = item; return rest; }
  return { ...item, parts: rows };
}
function enrichOne(item, sets) {
  if (item.source !== 'geekhack') return { ...item, viewerSet: sets ? viewerSetFor(item, sets) : item.viewerSet ?? null };
  const t = parseTitle(item.title, new Date(item.postedAt ?? Date.now()));
  const out = { ...item, kind: t.kind ?? item.kind, name: t.name || item.name, note: t.note || null, profile: t.profile, layout: t.layout, category: t.category };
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
    const j = JSON.parse(await get('https://api.frankfurter.dev/v1/latest?base=AUD', 'application/json'));
    if (j.rates?.USD) {
      // keep yesterday's rates unless the US dollar moved by more than 0.5%, so the file doesn't change every day
      if (prev && Object.keys(j.rates).every((c) => prev.perAUD[c]) && Math.abs(j.rates.USD / prev.perAUD.USD - 1) < 0.005) return prev;
      return { perAUD: j.rates, date: j.date, source: 'European Central Bank via frankfurter.dev' };
    }
  } catch (e) { console.warn(`  fx: ${e.message}`); }
  return prev ?? null;
}

// Fills in the country of a shop named without one (KeyAtlas gives only names) from SHOPS, or from another
// buy that gives it, so its closing time can be worked out.
export function fillRegions(list) {
  const regions = new Map([['gmk', 'DE'], ...SHOPS.map((s) => [shopKey(s.name), s.region])]);
  const nameOf = (s) => shopKey(s.shop ?? s.name);
  for (const s of list.flatMap((i) => [...(i.listings ?? []), ...(i.vendors ?? [])])) if (s.region && !regions.has(nameOf(s))) regions.set(nameOf(s), s.region);
  const fill = (s) => (!s.region && regions.has(nameOf(s)) ? { ...s, region: regions.get(nameOf(s)) } : s);
  return list.map((i) => ({ ...i, ...(i.listings && { listings: i.listings.map(fill) }), ...(i.vendors && { vendors: i.vendors.map(fill) }) }));
}

// The calendar feed and a file for each listed buy with a date; files of buys no longer listed go.
// Each buy gets its file's path (item.ics) for the page. The files only change when a buy does.
async function writeCalendar(list, fx, now) {
  const listed = list.filter((i) => onTracker(i, now));
  const { files, names } = calendarFiles(listed, { fx, site: SITE, now });
  await mkdir(CAL_DIR, { recursive: true });
  await writeFile(FEED, toICS(listed, { fx, site: SITE, now, name: 'Group buys' }));
  for (const [name, text] of files) await writeFile(join(CAL_DIR, name), text);
  for (const f of await readdir(CAL_DIR)) if (f.endsWith('.ics') && !files.has(f)) await unlink(join(CAL_DIR, f));
  for (const i of list) { if (names.has(i.id)) i.ics = `calendar/${names.get(i.id)}`; else delete i.ics; }
  return { listed: listed.length, files: files.size };
}

async function main() {
  const offline = process.argv.includes('--offline');
  const now = new Date();
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* first run */ }
  let sets = null;
  try { sets = (await import('../data/sets/gmk.js')).gmkSets; } catch { /* viewer data missing */ }
  let checked = {};
  try { checked = JSON.parse(await readFile(CHECKED, 'utf8')); } catch (e) { console.warn(`  checked prices: ${e.message}`); }
  const items = new Map((previous?.items ?? []).map((i) => [i.id, i]));
  let fx = previous?.fx ?? null;
  let pendingRecords = null;
  let sourcesRead = previous?.sourcesRead ?? [];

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
      console.log(`Communikeys: ${gbs.length} group buys.`);
    } catch (e) { console.warn(`  communikeys: ${e.message}`); }

    // 3. Alexotos, KeyAtlas and the shops
    const records = [];
    const read = new Set();
    const take = (source, recs) => { records.push(...recs); read.add(source); console.log(`${source}: ${recs.length} in scope or near it.`); };
    try { take('alexotos', alexotosRecords(JSON.parse(await get('https://raw.githubusercontent.com/alexotos/group-buy-radar/main/data.json', 'application/json')))); }
    catch (e) { console.warn(`  alexotos: ${e.message}`); }
    try {
      const projects = [];
      // KeyAtlas asks crawlers to wait 10 s between requests (robots.txt), and keeps /api/ to itself
      for (let page = 1; page <= 3; page++) {
        if (page > 1) await sleep(10500);
        projects.push(...keyAtlasProjects(await get(`https://keyatlas.io/projects?status=GROUP_BUY${page > 1 ? `&page=${page}` : ''}`)));
      }
      if (projects.length) take('keyatlas', keyAtlasRecords(projects));
    } catch (e) { console.warn(`  keyatlas: ${e.message}`); }
    for (const shop of SHOPS) {
      try {
        const products = new Map();
        for (const path of shop.feeds ?? ['/products.json?limit=250']) {
          for (const p of JSON.parse(await get(inAustralia(`${shop.url}${path}`), 'application/json')).products ?? []) products.set(p.id, p);
          await sleep(800);
        }
        const list = [...products.values()];
        const currency = await feedCurrency(shop, list, get);
        await sleep(800);
        take(`shop:${shop.id}`, shopRecords({ ...shop, currency }, list, now));
      } catch (e) { console.warn(`  ${shop.name}: ${e.message}`); }
    }
    try {
      const first = gmkListing(await get(GMK_GROUP_BUYS));
      const products = [...first.products];
      for (let page = 2; page <= Math.min(first.pages, 15); page++) {
        await sleep(1500);
        products.push(...gmkListing(await get(`${GMK_GROUP_BUYS}?p=${page}`)).products);
      }
      const recs = [];
      for (const p of products.filter((x) => x.number).sort((a, b) => b.number - a.number).slice(0, 10)) {
        await sleep(1500);
        recs.push(gmkRecord(p, await get(p.url), now));
      }
      if (recs.length) take('shop:gmk', recs);
    } catch (e) { console.warn(`  gmk: ${e.message}`); }
    sourcesRead = [...read];
    pendingRecords = records;

    fx = await fetchFx(fx);
  }

  let all = new Map([...items.values()].map((i) => enrich(i, sets)).map((i) => [i.id, i]));
  if (pendingRecords) {
    all = mergeRecords(all, pendingRecords, new Set([...sourcesRead, 'page']), now);
    await readShopPages([...all.values()].filter((i) => onTracker(i, now) && statusNow(i, now) !== 'ic'), previous?.items ?? [], get);
  }
  const list = fillRegions([...all.values()].map((i) => withChecked(enrich(i, sets), checked[i.id], fx)).filter(inScope))
    .sort((a, b) => String(b.lastPostAt ?? b.postedAt).localeCompare(String(a.lastPostAt ?? a.postedAt)));
  const cal = await writeCalendar(list, fx, now);
  const data = { checkedAt: now.toISOString(), fx, sourcesRead, unreadable: UNREADABLE.map(([name, why]) => ({ name, why })), items: list };
  const strip = (d) => d && JSON.stringify({ ...d, checkedAt: null });
  if (previous && strip(previous) === strip(data)) { console.log(`No changes (${list.length} group buys).`); return; }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log(`${list.length} group buys saved, ${cal.listed} of them listed on the page, ${cal.files} with dates in the calendar.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
