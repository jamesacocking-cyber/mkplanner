// Keyboard news: where it is read from, what is left out, and why a story is relevant to James.
// Shared by tools/update-news.mjs (reads the sources), src/news.js (the page) and the hub.

// type: 'feed' is RSS or Atom; 'keebpedia' is its news page, which has no feed.
// `about: true` keeps only stories that are about keyboards, for sites that cover other things too:
// ones that say so in the headline or extract, or mention keyboards at least three times.
// `logo` is the site's own logo in its posts, which isn't a picture of the story.
export const SOURCES = [
  { id: 'kbdnews', name: 'KBD.news', kind: 'News', type: 'feed', url: 'https://kbd.news/rss.xml', site: 'https://kbd.news/' },
  { id: 'keebpedia', name: 'Keebpedia', kind: 'News', type: 'keebpedia', url: 'https://keebpedia.com/news', site: 'https://keebpedia.com/news' },
  { id: 'alexotos', name: 'Alexotos', kind: 'Review', type: 'feed', url: 'https://www.alexotos.com/feed/', site: 'https://www.alexotos.com/', about: true, base: 3, logo: /\/Untitled-3[^/]*$/ },
  { id: 'theremingoat', name: 'ThereminGoat', kind: 'Review', type: 'feed', url: 'https://www.theremingoat.com/blog?format=rss', site: 'https://www.theremingoat.com/', base: 2 },
  { id: 'prototypist', name: 'proto[Typist]', kind: 'Commentary', type: 'feed', url: 'https://prototypist.net/blogs/jaes_ramblings.atom', site: 'https://prototypist.net/blogs/jaes_ramblings', about: true, base: 3 },
  { id: 'matt3o', name: 'matt3o', kind: 'Commentary', type: 'feed', url: 'https://matt3o.com/rss.xml', site: 'https://matt3o.com/', about: true, base: 3 },
  { id: 'snacksclacks', name: 'Snacks & Clacks', kind: 'Review', type: 'feed', url: 'https://snacksclacks.com/feed/', site: 'https://snacksclacks.com/', base: 1 },
  { id: 'tomshardware', name: "Tom's Hardware", kind: 'News', type: 'feed', url: 'https://www.tomshardware.com/feeds/tag/mechanical-keyboards', site: 'https://www.tomshardware.com/peripherals/mechanical-keyboards', about: true },
  { id: 'pcgamer', name: 'PC Gamer', kind: 'News', type: 'feed', url: 'https://www.pcgamer.com/feeds/tag/gaming-keyboards', site: 'https://www.pcgamer.com/hardware/gaming-keyboards/', about: true },
  { id: 'techradar', name: 'TechRadar', kind: 'News', type: 'feed', url: 'https://www.techradar.com/au/feeds/tag/keyboards', site: 'https://www.techradar.com/computing/keyboards', about: true },
  { id: 'hackaday', name: 'Hackaday', kind: 'News', type: 'feed', url: 'https://hackaday.com/tag/keyboard/feed/', site: 'https://hackaday.com/tag/keyboard/', about: true },
  { id: 'keebtalk', name: 'KeebTalk', kind: 'Discussion', type: 'feed', url: 'https://www.keebtalk.com/latest.rss', site: 'https://www.keebtalk.com/', forum: true },
];
export const sourceOf = (id) => SOURCES.find((s) => s.id === id);

// Why a story might matter to James: his boards, what he buys and builds, and the things that
// affect everyone in the hobby. `points` count in full for the title and half for the summary.
export const TOPICS = [
  { id: 'boards', label: 'Your boards', points: 5, re: /\bpangea\b|\bbowl keyboards?\b|\bneo ?65\w*|\bae ?boards?\b|\bconstellation\b/i },
  { id: 'ec', label: 'EC', points: 4, re: /electro-?\s?capacitive|\btopre\b|\brealforce\b|\bhhkb\b(?! layout)|\bdynacap\b|\bmetapulse\b|\bcipulot\b/i, cased: /\bEC\b/ },
  { id: 'tactile', label: 'Tactile switches', points: 4, re: /\btactiles?\b|best-selling keyboard switches/i },
  { id: 'gmk', label: 'GMK, MTNU and DCS', points: 4, re: /\bGMK\b|\bMTNU\b|\bDCS\b|\bsignature plastics\b|\bpenguin belly/i },
  { id: 'safety', label: 'Security', points: 5, re: /\bmalware\b|\bvulnerabilit|\bsecurity (flaw|hole|issue|warning)|\bsoftware flaw\b|\bhacked\b|\bcompromised\b|\brecall(s|ed)?\b/i },
  { id: 'industry', label: 'Shops and industry', points: 3, re: /\btariffs?\b|\bbankrupt|\binsolven|\bfinancial (trouble|difficult)|\brefunds?\b|\bclos(es|ing) (down|its doors|up shop)\b|\blast day (in|at|of)\b|\bshut(s|ting)? down\b|\bdiscontinued\b|\blead times?\b|\bburnout\b|\bfactory\b/i },
  { id: 'switches', label: 'Switches', points: 2, re: /\bswitch(es)?\b/i },
  { id: 'size', label: 'TKL and 60%', points: 2, re: /\bTKL\b|\btenkeyless\b|\b60 ?%|\b80 ?%|\bneo ?(60|80)\w*/i },
  { id: 'makers', label: 'Makers you follow', points: 3, re: /\bqwertykeys\b|\bneo ?\d{2}\w*\b|\bmode (designs|envoy|prologue|sonnet)\b|\bgeon\b|\bswagkeys\b|\bkbdfans\b|\bomnitype\b|\bcannonkeys\b|\bnovelkeys\b|\bmilktooth\b|\bunikeys\b|\bkeebz ?n ?cables\b|\bswitchkeys\b|\boblotzky\b|\bmatt3o\b/i },
  { id: 'firmware', label: 'QMK and firmware', points: 2, re: /\bQMK\b|\bfirmware\b/i, cased: /\bVIAL?\b/ },
  { id: 'australia', label: 'Australia', points: 5, re: /\baustralian?\b|\bsydney\b|\bmelbourne\b/i },
];
export const topicOf = (id) => TOPICS.find((t) => t.id === id);

// Outside what James is into: magnetic gaming boards, artisans, low profile and tiny or split boards,
// and meetups he can't get to (an Australian one makes the points back).
const LESS = [
  [3, /\b(hall effect|magnetic|TMR|HE\d*|rapid trigger|8 ?khz)\b/i],
  [3, /\bartisans?\b/i],
  [2, /\blow[- ]profile\b|\bchoc\b|\bsplit\b|\bmacro ?pads?\b|\bkeypad\b|\b40 ?%|\bgaming\b/i],
  [2, /\bmeet-?ups?\b|\bopen day\b/i],
  [2, /\b(razer|logitech|corsair|steelseries|hyperx|roccat|asus)\b/i],
];

// Group buys have their own page, and sales aren't news. A buy in trouble still is.
const TRADE = /\bgroup[- ]buys?\b|\[(GB|IC|PO|WTB|WTS|WTT|H|W)\]|\binterest check\b|\bpre[- ]?orders?\b|\braffles?\b|\bupcoming:/i;
const DEALS = /\bdeals?\b|\bblack friday\b|\bcyber monday\b|\bprime day\b|\bhalf[- ]price\b|\b(now|just|only|for) (just )?(usd ?|[$£€])\d|(usd ?|[$£€])\d+ off\b|\d+ ?(%|percent) off\b|\blowest[- ]ever\b|\ball-time low\b|\b(christmas|year-end) sale\b|\bcloses its\b.*\bsale\b|\bgiveaway\b/i;
const OTHER = /\bmouse\b|\bmice\b|\bdesk ?(mat|pad)s?\b|\bheadsets?\b|\bhow to buy\b/i;
const ABOUT = /\bkeyboards?\b|\bkeycaps?\b|\bkeebs?\b|\bmechanical switch|\bswitches\b|\btactile|\bQMK\b|\bTKL\b|\b\d{2} ?% board/i;
const aboutKeyboards = (lead, body) => ABOUT.test(lead) || TOPICS.some((t) => ['boards', 'ec', 'gmk'].includes(t.id) && mentions(t, lead)) || (body.match(new RegExp(ABOUT.source, 'gi')) ?? []).length >= 3;
const FORUM_SKIP = /classified|group buys?|interest check|vendor|artisan|site feedback|introduc/i;

const unescaped = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

export function wanted(item) {
  const src = sourceOf(item.source);
  if (!src || !item.title || !item.url || !item.at || item.offTopic) return false;
  // the address often says what the headline doesn't ("…-60-interest-check")
  const named = `${item.title} | ${unescaped(new URL(item.url).pathname).replace(/[-_/]+/g, ' ')}`;
  // and a product announcement that mentions a raffle or group buy is there to sell it
  const offer = item.section === 'Product announcements' ? `${named} | ${item.summary ?? ''}` : named;
  if (TRADE.test(offer) && !relevance(item, { trouble: true }).points) return false;
  if (DEALS.test(item.title) && !/\breview\b/i.test(item.title)) return false; // a review may name the price
  if (OTHER.test(named) && !ABOUT.test(item.title)) return false;
  if (item.section === 'Events' && src.type === 'keebpedia') return false;
  // a forum has far more threads than news: keep only those about something James cares about
  if (src.forum && (FORUM_SKIP.test(item.section ?? '') || relevance(item).points < FOR_YOU)) return false;
  return true;
}

export const FOR_YOU = 3;
const mentions = (topic, text) => topic.re.test(text) || !!topic.cased?.test(text); // `cased`: EC and VIA, but not "ec" or "via"

// { points, topics: [ids] }. With `trouble`, counts only security and industry topics.
export function relevance(item, { trouble = false } = {}) {
  let points = trouble ? 0 : sourceOf(item.source)?.base ?? 0;
  const topics = [];
  for (const t of TOPICS) {
    if (trouble && !['safety', 'industry'].includes(t.id)) continue;
    const inTitle = mentions(t, item.title);
    if (!inTitle && !mentions(t, `${item.summary ?? ''} ${item.section ?? ''}`)) continue;
    topics.push(t.id);
    points += inTitle ? t.points : t.points / 2;
  }
  if (!trouble && item.section === 'Linear switch') points -= 2; // James is after tactiles
  if (!trouble) for (const [n, re] of LESS) if (re.test(item.title)) points -= n;
  return { points, topics };
}

export const kindOf = (item) => {
  const base = sourceOf(item.source)?.kind ?? 'News';
  if (base === 'Discussion' || base === 'Commentary') return base;
  return /\breview(ed)?\b|\bhands[- ]on\b/i.test(item.title) ? 'Review' : base === 'Review' ? 'Article' : base;
};

const titleKey = (t) => t.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();

// New readings over old ones, newest first; `added` is when a story was first gathered. The same headline from two places is listed once,
// and a forum thread gives way to the article it is about.
export function mergeNews(old, fresh, now = new Date(), { days = 120, max = 300 } = {}) {
  const byUrl = new Map(old.map((i) => [i.url, i]));
  for (const i of fresh) byUrl.set(i.url, { added: byUrl.get(i.url)?.added ?? now.toISOString(), ...i });
  const cutoff = now.getTime() - days * 864e5;
  const seen = new Map();
  const list = [...byUrl.values()]
    .filter((i) => wanted(i) && Date.parse(i.at) >= cutoff && Date.parse(i.at) <= now.getTime() + 864e5)
    .sort((a, b) => Number(!!sourceOf(a.source).forum) - Number(!!sourceOf(b.source).forum) || a.at.localeCompare(b.at));
  for (const i of list) if (!seen.has(titleKey(i.title))) seen.set(titleKey(i.title), i);
  return [...seen.values()].sort((a, b) => b.at.localeCompare(a.at) || a.url.localeCompare(b.url)).slice(0, max);
}

// The few to read first: most relevant, with a point off for every four days of age.
export function leads(items, now = new Date(), n = 3) {
  const picked = [];
  const ranked = items
    .map((i) => ({ i, age: (now - Date.parse(i.at)) / 864e5, points: relevance(i).points }))
    .filter((r) => r.age <= 21 && r.points >= FOR_YOU && kindOf(r.i) !== 'Discussion')
    .sort((a, b) => (b.points - b.age / 4) - (a.points - a.age / 4));
  for (const { i } of ranked) {
    if (picked.length === n) break;
    if (picked.filter((p) => p.source === i.source).length < 2) picked.push(i); // not all from one site
  }
  return picked;
}

// --- reading the sources ---

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
export const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});
const plain = (html) => decode(html.replace(/<a\b[^>]*class="[^"]*read-?more[^"]*"[^>]*>[\s\S]*?<\/a>/gi, ' ').replace(/<(script|style|figcaption)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
export function shorten(text, max = 200) {
  const t = text.replace(/\s*…\s*read more$/i, '').replace(/\s*(\[…\]|\[\.\.\.\])\s*$/, '…').replace(/\s*The post .{0,200} appeared first on .*$/, '').trim();
  if (t.length <= max) return t;
  return t.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:.–—-]+$/, '') + '…';
}
const https = (u, base) => {
  try { const x = new URL(decode(u.trim()), base); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
};
// Some sites' feeds point at pictures far bigger than a card; ask their servers for a smaller copy.
const cardSize = (u) => u && u.replace(/(squarespace-cdn\.com\/.*[?&]format=)\d+w/, '$1750w').replace(/(futurecdn\.net\/\w+)-1920-80\./, '$1-970-80.');
// The same for showing a story: the smaller copy the site's own server makes, about twice the width of
// a card. Kept apart from the gathered address, which the page goes back to if the copy won't load.
export const cardImage = (u) => u && u
  .replace(/^https:\/\/keebpedia\.com(\/news\/[^?]+)$/, (_, file) => `https://keebpedia.com/_next/image?url=${encodeURIComponent(file)}&w=640&q=75`) // 640 is the only width near a card's it allows
  .replace(/^(https:\/\/hackaday\.com\/wp-content\/uploads\/[^?]+)$/, '$1?w=700')
  .replace(/^(https:\/\/i\d\.wp\.com\/[^?]+)\?.*$/, '$1?w=700&ssl=1')
  .replace(/(futurecdn\.net\/\w+)-970-80\./, '$1-650-80.');
// WordPress lists a picture's other sizes beside it: the smallest that still fills a card on a sharp screen.
const listedSize = (tag) => {
  const sizes = [...(tag.match(/\bsrcset="([^"]+)"/)?.[1] ?? '').matchAll(/(\S+)\s+(\d+)w/g)].map(([, u, w]) => [u, Number(w)]);
  return sizes.filter(([, w]) => w >= 700).sort((a, b) => a[1] - b[1])[0]?.[0];
};
const iso = (s) => { const d = new Date(s ?? ''); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const canonical = (u) => { const x = new URL(u); for (const k of [...x.searchParams.keys()]) if (/^utm_/.test(k)) x.searchParams.delete(k); x.hash = ''; return x.href; };

// A switch review's headline rarely says whether it's a tactile; the review itself does, over and over.
export function switchType(text) {
  const count = (re) => (text.match(re) ?? []).length;
  const [tactile, linear] = [count(/\btactil/gi), count(/\blinear/gi)];
  return tactile + linear < 5 ? '' : tactile > linear * 1.5 ? 'Tactile switch' : linear > tactile * 1.5 ? 'Linear switch' : '';
}

// A post can also attach a sound test or a video, so check that what's attached is a picture.
function attachedPicture(block) {
  for (const [tag] of block.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/g)) {
    const url = tag.match(/\burl="([^"]+)"/)?.[1];
    const type = tag.match(/\b(?:type|medium)="([^"]+)"/)?.[1];
    if (url && (type ? /^image/i.test(type) : !/\.(mp3|m4a|ogg|wav|mp4|webm|mov)(\?|$)/i.test(url))) return url;
  }
}

export function parseFeed(xml, source) {
  const out = [];
  for (const [, , block] of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const raw = (tag) => {
      const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
      if (!m) return '';
      const c = m[1].match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
      return c ? c[1] : decode(m[1]);
    };
    const link = raw('link').trim() || block.match(/<link\b[^>]*rel="alternate"[^>]*href="([^"]+)"/)?.[1] || block.match(/<link\b[^>]*href="([^"]+)"/)?.[1] || '';
    const url = https(link, source.site);
    const at = iso(raw('pubDate') || raw('published') || raw('updated'));
    const title = plain(raw('title'));
    if (!url || !at || !title) continue;
    const desc = raw('description') || raw('summary');
    const body = raw('content:encoded') || raw('content') || desc;
    const inText = [...`${body} ${desc}`.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/g)];
    const full = [attachedPicture(block), ...inText.map((m) => m[1])].find((u) => u && !source.logo?.test(u));
    const tag = inText.find((m) => m[1] === full)?.[0];
    const pic = (tag && listedSize(tag)) || full;
    const section = source.forum ? plain(raw('category')) : /\bswitch(es)? review\b/i.test(title) ? switchType(plain(body)) : '';
    const summary = shorten(plain(desc) || plain(body));
    out.push(clean({
      url: canonical(url), title, source: source.id, at, summary,
      image: pic ? cardSize(https(pic, source.site)) : null,
      author: plain(raw('dc:creator') || block.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1] || ''),
      section,
      offTopic: source.about && !aboutKeyboards(`${title} ${summary}`, plain(body)) ? true : null,
    }));
  }
  return out;
}

export function parseKeebpedia(html, source) {
  const out = [];
  for (const [, block] of html.matchAll(/<article\b[^>]*class="[^"]*news-card[^"]*"[^>]*>([\s\S]*?)<\/article>/g)) {
    const head = block.match(/<h[23][^>]*>\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    const at = iso(block.match(/<time\b[^>]*datetime="([^"]+)"/i)?.[1]);
    if (!head || !at) continue;
    const pic = block.match(/<img\b[^>]*\ssrc="([^"]+)"/)?.[1];
    // their image resizer's address holds the picture's own address
    const file = pic && decode(pic).match(/[?&]url=([^&]+)/)?.[1];
    out.push(clean({
      url: https(head[1], source.site), title: plain(head[2]), source: source.id, at,
      summary: shorten(plain(block.match(/<\/h[23]>\s*<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '')),
      image: pic ? https(file ? unescaped(file) : pic, source.site) : null,
      section: plain(block.match(/class="news-category"[^>]*>([\s\S]*?)</)?.[1] ?? ''),
    }));
  }
  return out;
}

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
export const parseSource = (text, source) => (source.type === 'keebpedia' ? parseKeebpedia : parseFeed)(text, source);
