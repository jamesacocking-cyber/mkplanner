// Keyboard news: where it is read from, what is left out, and why a story is relevant to James.
// Shared by tools/update-news.mjs (reads the sources), src/news.js (the page) and the hub.

// type: 'feed' is RSS or Atom; 'keebpedia' is its news page, which has no feed; 'hackernews' its search.
// `about: true` keeps only stories that are about keyboards, for sites that cover other things too:
// ones that say so in the headline or extract, or mention keyboards at least three times.
// `logo` is the site's own logo in its posts, which isn't a picture of the story.
// `forYou: true` keeps only what would be "For you", for sites that post far more than that.
// `roundup: true` is for lists of other sites' stories (`from` in the story); a story's own site wins if both have it.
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
  { id: 'greenkeys', name: 'Green Keys', kind: 'News', type: 'feed', url: 'https://green-keys.info/en/feed/', site: 'https://green-keys.info/en/', forYou: true },
  { id: 'treehouse', name: 'Keyboard Treehouse', kind: 'Article', type: 'feed', url: 'https://keyboardtreehouse.com/blogs/news.atom', site: 'https://keyboardtreehouse.com/blogs/news', forYou: true },
  { id: 'gkf', name: 'Good Keyboard Friends', kind: 'Podcast', type: 'feed', url: 'https://anchor.fm/s/104a616e8/podcast/rss', site: 'https://podcasts.apple.com/podcast/id1813195906', base: 2 },
  { id: 'newswire', name: 'Keyboard Newswire', kind: 'News', type: 'feed', url: 'https://keyboard-newswire.com/feed.xml', site: 'https://keyboard-newswire.com/', forYou: true, roundup: true },
  { id: 'hackernews', name: 'Hacker News', kind: 'Article', type: 'hackernews', url: 'https://hn.algolia.com/api/v1/search_by_date?query=keyboard&tags=story&restrictSearchableAttributes=title&numericFilters=points%3E40&hitsPerPage=40', site: 'https://news.ycombinator.com/', roundup: true },
  { id: 'keebtalk', name: 'KeebTalk', kind: 'Discussion', type: 'feed', url: 'https://www.keebtalk.com/latest.rss', site: 'https://www.keebtalk.com/', forum: true },
  // new threads on Geekhack's Keyboards, Keyboard Keycaps, Reviews, Media and Making Stuff Together boards
  { id: 'geekhack', name: 'Geekhack', kind: 'Discussion', type: 'feed', url: 'https://geekhack.org/index.php?action=.xml;type=rss2;sa=news;boards=31,80,139,113,117;limit=40', site: 'https://geekhack.org/', forum: true },
];
export const sourceOf = (id) => SOURCES.find((s) => s.id === id);

// Why a story might matter to James: his boards, what he buys and builds, and the things that
// affect everyone in the hobby. `points` count in full for the title and half for the summary.
export const TOPICS = [
  { id: 'boards', label: 'Your boards', points: 5, re: /\bpangea\b|\bbowl keyboards?\b|\bneo ?65\w*|\bae ?boards?\b|\bconstellation\b/i, cased: /(^|[^r] )Bowl\b(?! of)/ }, // Bowl makes the Pangea; not the Super Bowl
  { id: 'ec', label: 'EC', points: 4, re: /electro-?\s?capacitive|\btopre\b|\brealforce\b|\bhhkb\b(?! layout)|\bdynacap\b|\bmetapulse\b|\bcipulot\b/i, cased: /\bEC\b/ },
  { id: 'tactile', label: 'Tactile switches', points: 4, re: /\btactiles?\b|best-selling keyboard switches/i },
  { id: 'gmk', label: 'GMK, MTNU and DCS', points: 4, re: /\bGMK\b|\bMTNU\b|\bDCS\b|\bsignature plastics\b|\bpenguin belly/i },
  { id: 'safety', label: 'Security', points: 5, re: /\bmalware\b|\bvulnerabilit|\bsecurity (flaw|hole|issue|warning)|\bsoftware flaw\b|\bhacked\b|\bcompromised\b|\brecall(s|ed)?\b/i },
  { id: 'industry', label: 'Shops and industry', points: 3, re: /\btariffs?\b|\bbankrupt|\binsolven|\bfinancial (trouble|difficult)|\brefunds?\b|\bclos(es|ing) (down|its doors|up shop)\b|\blast day (in|at|of)\b|\bshut(s|ting)? down\b|\bdiscontinued\b|\blead times?\b|\bburnout\b|\bfactory\b(?! artisan)|\bout of business\b|\bstill alive\b|\bceas(e[sd]?|ing) (operations|trading|production)\b/i },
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
  [3, /\b([Hh]all[- ][Ee]ffect|[Mm]agnetic|TMR|HE\d*|[Rr]apid [Tt]rigger|8 ?[Kk][Hh]z)\b/], // HE, but not "he"
  [3, /\bartisans?\b/i],
  [2, /\blow[- ]profile\b|\bchoc\b|\bsplit\b|\bmacro ?pads?\b|\bkeypad\b|\b40 ?%|\bgaming\b/i],
  [2, /\bmeet-?ups?\b|\bopen day\b/i],
  [2, /\b(razer|logitech|corsair|steelseries|hyperx|roccat|asus)\b/i],
];

// Group buys have their own page, and sales aren't news. A buy in trouble still is.
const TRADE = /\bgroup[- ]?buys?\b|\[(GB|IC|PO|WTB|WTS|WTT|H|W)\]|\binterest check\b|\bpre[- ]?orders?\b|\braffles?\b|\blottery\b|\bupcoming:|\bsponsored\b|\brestock(s|ed)?\b|\bback in stock\b|\bavailable for purchase\b/i;
const DEALS = /\bdeals?\b|\bblack friday\b|\bcyber monday\b|\bprime day\b|\bhalf[- ]price\b|\b(now|just|only|for) (just )?(usd ?|[$£€])\d|(usd ?|[$£€])\d+ off\b|\d+ ?(%|percent) off\b|\blowest[- ]ever\b|\ball-time low\b|\b(christmas|year-end) sale\b|\bcloses its\b.*\bsale\b|\bgiveaway\b/i;
const OTHER = /\bmouse\b|\bmice\b|\bdesk ?(mat|pad)s?\b|\bheadsets?\b|\bhow to buy\b/i;
const ABOUT = /\bkeyboards?\b|\bkeycaps?\b|\bkeebs?\b|\bmechanical switch|\bswitches\b|\btactile|\bQMK\b|\bTKL\b|\b\d{2} ?% board/i;
const aboutKeyboards = (lead, body) => ABOUT.test(lead) || TOPICS.some((t) => ['boards', 'ec', 'gmk'].includes(t.id) && mentions(t, lead)) || (body.match(new RegExp(ABOUT.source, 'gi')) ?? []).length >= 3;
const FORUM_SKIP = /classified|group buys?|interest check|vendor|artisan|site feedback|introduc/i;
const ASKING = /\?\s*$|^((what|how) (is|are|do|does|can|should|would|much|many|to)|which|where|who|is|are|does|do|can|should|any(one|body)?|has|have|need|help|looking for|hi|hello|hey|best)\b|\b(recommend(ation)?s?|help|identify)\b/i;
// keyboards on a screen, or programs worked from one
const ON_SCREEN = /\bkeyboard[- ]?(driven|centric|controlled|only|first|friendly|shortcuts?|navigation)\b|\b(virtual|on-?screen|touch ?screen|ios|iphone|ipad|android|(smart)?phones?|emoji|swipe|gboard|macbook|laptop|menu bar|tui|desktop app(lication)?|track-?pad|accordion|guitar|piano|synth\w*)\b/i;

const unescaped = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

export function wanted(item) {
  const src = sourceOf(item.source);
  if (!src || !item.title || !item.url || !item.at || item.offTopic) return false;
  // the address often says what the headline doesn't ("…-60-interest-check")
  const named = `${item.title} | ${unescaped(new URL(item.url).pathname).replace(/[-_/]+/g, ' ')}`;
  // and a product announcement, or a shop's in a roundup, that mentions a raffle or group buy is there to sell it
  const offer = item.section === 'Product announcements' || src.roundup ? `${named} | ${item.summary ?? ''}` : named;
  if (TRADE.test(offer) && !relevance(item, { trouble: true }).points) return false;
  if (DEALS.test(item.title) && !/\breview\b/i.test(item.title)) return false; // a review may name the price
  if (OTHER.test(named) && !ABOUT.test(item.title)) return false;
  if (item.section === 'Events' && src.type === 'keebpedia') return false;
  if (src.roundup && SOURCES.some((s) => s.name === item.from)) return false; // read from that site itself
  const { points } = relevance(item);
  if (src.forYou && points < FOR_YOU) return false;
  // a forum has far more threads than news: keep those about something James cares about, and of the
  // rest only the ones that touch on a topic and aren't a question or a call for help
  if (src.forum && (FORUM_SKIP.test(item.section ?? '') || (points < FOR_YOU && (points < 1 || ASKING.test(item.title))))) return false;
  return true;
}

export const FOR_YOU = 3;
const mentions = (topic, text) => topic.re.test(text) || !!topic.cased?.test(text); // `cased`: EC, VIA and Bowl, but not "ec", "via" or "bowl"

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
  if (['Discussion', 'Commentary', 'Podcast'].includes(base)) return base;
  return /\breview(ed)?\b|\bhands[- ]on\b/i.test(item.title) ? 'Review' : base === 'Review' ? 'Article' : base;
};

// Green Keys puts two headlines in one: a card has room for the first
export const headline = (i) => (i.title.length > 90 ? i.title.split('; ')[0] : i.title);

const titleKey = (t) => t.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
// a review posted to a forum as well, in the same week and with a word more or less in the title
function sameStory(a, b) {
  if (Math.abs(Date.parse(a.at) - Date.parse(b.at)) > 7 * 864e5) return false;
  const [x, y] = [a, b].map((i) => new Set(titleKey(i.title).split(' ')));
  const both = [...x].filter((w) => y.has(w)).length;
  return both / (x.size + y.size - both) >= 0.8;
}

// New readings over old ones, newest first; `added` is when a story was first gathered. The same story or headline from two places is
// listed once: a forum thread gives way to the article it is about, and a roundup to the story's own site.
export function mergeNews(old, fresh, now = new Date(), { days = 120, max = 300 } = {}) {
  const byUrl = new Map(old.map((i) => [i.url, i]));
  const roundup = (i) => !!sourceOf(i.source)?.roundup;
  for (const i of fresh) {
    const had = byUrl.get(i.url);
    if (roundup(i) && (!wanted(i) || (had && !roundup(had)))) continue;
    byUrl.set(i.url, { added: had?.added ?? now.toISOString(), ...i });
  }
  const cutoff = now.getTime() - days * 864e5;
  const seen = new Map();
  const second = (i) => Number(roundup(i) || !!sourceOf(i.source).forum);
  const list = [...byUrl.values()]
    .filter((i) => wanted(i) && Date.parse(i.at) >= cutoff && Date.parse(i.at) <= now.getTime() + 864e5)
    .sort((a, b) => second(a) - second(b) || a.at.localeCompare(b.at));
  for (const i of list) if (!seen.has(titleKey(i.title)) && !(second(i) && [...seen.values()].some((a) => sameStory(a, i)))) seen.set(titleKey(i.title), i);
  return [...seen.values()].sort((a, b) => b.at.localeCompare(a.at) || a.url.localeCompare(b.url)).slice(0, max);
}

// The few to read first: most relevant, with a point off for every four days of age. Articles, not threads or a roundup's one line.
export function leads(items, now = new Date(), n = 3) {
  const picked = [];
  const ranked = items
    .map((i) => ({ i, age: (now - Date.parse(i.at)) / 864e5, points: relevance(i).points }))
    .filter((r) => r.age <= 21 && r.points >= FOR_YOU && kindOf(r.i) !== 'Discussion' && !sourceOf(r.i.source).roundup)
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
      return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>|[^<]+/g, (text, asIs) => asIs ?? decode(text)) : ''; // Geekhack cuts CDATA in two at a "]"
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
    const from = source.roundup ? plain(raw('source')) : '';
    const text = plain(desc) || plain(body);
    const summary = shorten(from ? text.replace(` — ${from}`, '') : text);
    out.push(clean({
      url: canonical(url), title, source: source.id, at, summary,
      image: pic ? cardSize(https(pic, source.site)) : null,
      author: plain(raw('dc:creator') || block.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1] || ''),
      from: from.replace(/^✉ /, ''), // a shop's newsletter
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

// Hacker News' search answers in JSON, and only with stories its readers voted up (points in the address).
export function parseHackerNews(json, source) {
  return JSON.parse(json).hits.flatMap((h) => {
    const page = `https://news.ycombinator.com/item?id=${h.objectID}`;
    const url = https(h.url || page, source.site);
    const at = iso(h.created_at);
    if (!url || !at || !h.title) return [];
    return [clean({
      url: canonical(url), title: h.title.replace(/^(Show|Ask|Tell) HN: /, ''), source: source.id, at,
      summary: `${h.points} points and ${h.num_comments} comments on Hacker News.`,
      from: new URL(url).host.replace(/^www\./, ''),
      offTopic: ON_SCREEN.test(h.title) ? true : null,
    })];
  });
}

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
const PARSERS = { feed: parseFeed, keebpedia: parseKeebpedia, hackernews: parseHackerNews };
export const parseSource = (text, source) => PARSERS[source.type](text, source);
