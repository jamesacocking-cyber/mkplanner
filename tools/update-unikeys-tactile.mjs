// Curates the tactile switches sold by UniKeys (unikeyboards.com) into
// data/switches/unikeys-tactile.json for switches.html.
//
// UniKeys runs on Shopify, so every collection has a public JSON feed
// (/collections/<handle>/products.json). This script reads the tactile collection and the
// general switch collection (in case a new tactile is listed there first), keeps the
// tactile switches, pulls the specs out of each product description, writes a short
// overview, and merges the result with the previous file:
//   - firstSeen: the day this tracker first saw the product (kept across runs)
//   - gone / goneSince: products no longer listed (kept for history, hidden by default)
//
// Run by .github/workflows/unikeys-tactile.yml every day. Locally: npm run switches
// (needs access to unikeyboards.com). `--from <file.json>` reads a saved products.json
// instead of the network, for testing.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const STORE = 'https://unikeyboards.com';
const COLLECTIONS = ['tactile-switches', 'keyboard-switches'];
const OUT = fileURLToPath(new URL('../data/switches/unikeys-tactile.json', import.meta.url));

// ---------- fetching ----------

async function fetchCollection(handle) {
  const products = [];
  for (let page = 1; page <= 40; page++) {
    const url = `${STORE}/collections/${handle}/products.json?limit=250&page=${page}`;
    let res;
    for (let attempt = 1; ; attempt++) {
      res = await fetch(url, { headers: { 'user-agent': 'mkplanner-switch-tracker (personal, once a day)', accept: 'application/json' } });
      if (res.ok || attempt === 4 || (res.status < 500 && res.status !== 429)) break;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const { products: batch } = await res.json();
    if (!batch?.length) break;
    products.push(...batch);
    if (batch.length < 250) break;
  }
  return products;
}

async function get(url, accept = 'text/html') {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': 'mkplanner-switch-tracker (personal, once a day)', accept } });
    if (res.ok) return res.text();
    if (attempt === 3 || (res.status < 500 && res.status !== 429)) throw new Error(`${url}: HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

// Ratings live only on the product pages. A page that fails keeps yesterday's rating.
// The "Review Video" tab is filled from the product page, not the description, so videos are
// read here too.
async function fetchRatings(items) {
  const ratings = new Map();
  const videos = new Map();
  for (const item of items) {
    try {
      const html = await get(item.url);
      ratings.set(item.id, parseRating(html));
      videos.set(item.id, parseVideos(html));
    } catch (e) { console.warn(`  page: ${e.message}`); }
    await new Promise((r) => setTimeout(r, 300));
  }
  return { ratings, videos };
}

async function fetchPosts() {
  try { return parseBlogFeed(await get(`${STORE}/blogs/unikeys-switch-reviews.atom`, 'application/atom+xml')); }
  catch (e) { console.warn(`  blog: ${e.message}`); return null; }
}

// USD → AUD, European Central Bank reference rate (via Frankfurter), with a fallback.
async function fetchFx() {
  try {
    const j = JSON.parse(await get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=AUD', 'application/json'));
    if (j.rates?.AUD) return { AUD: j.rates.AUD, date: j.date, source: 'European Central Bank via frankfurter.dev' };
  } catch (e) { console.warn(`  fx: ${e.message}`); }
  try {
    const j = JSON.parse(await get('https://open.er-api.com/v6/latest/USD', 'application/json'));
    if (j.rates?.AUD) return { AUD: j.rates.AUD, date: new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10), source: 'open.er-api.com' };
  } catch (e) { console.warn(`  fx: ${e.message}`); }
  return null;
}

// ---------- classification ----------

const words = (p) => [p.title, p.product_type, ...(Array.isArray(p.tags) ? p.tags : String(p.tags ?? '').split(','))].join(' | ');

export function isTactileSwitch(p) {
  const all = words(p);
  if (!/switch/i.test(all)) return false;
  // not keycaps, testers, pullers, lube, films …
  if (/\b(tester|puller|opener|lube|film|spring(s)? only|keycap|sample pack|bundles?)\b/i.test(p.title)) return false;
  if (/tactile/i.test(p.title)) return true;
  // fall back to the shop's own tags when the title doesn't say
  if (/linear|clicky|silent linear/i.test(p.title)) return false;
  const tags = (Array.isArray(p.tags) ? p.tags : String(p.tags ?? '').split(',')).map((t) => t.trim().toLowerCase());
  return tags.includes('tactile switch') || tags.includes('tactile') || /tactile/i.test(p.product_type ?? '');
}

// ---------- description parsing ----------

const stripTags = (h) => h.replace(/<[^>]+>/g, ' ');

export function htmlToLines(html = '') {
  return html
    // a table row becomes "label: value", whatever markup sits inside its cells
    .replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi, (_, row) =>
      '\n' + [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => stripTags(c[1]).trim()).filter(Boolean).join(': ') + '\n')
    .replace(/<\s*(br|\/p|\/li|\/div|\/h\d|\/tr)\s*\/?>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ': ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&mdash;/g, '–').replace(/&[a-z]+;/gi, ' ')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').replace(/:\s*:\s*/g, ': ').replace(/:\s*$/, '').trim())
    .filter(Boolean);
}

// Each spec: the labels shops use for it. Order is the display order.
const SPECS = [
  ['type', /^(switch )?type$/],
  ['manufacturer', /^(manufacturer|factory|brand|made by|oem)$/],
  ['tactileForce', /^(tactile|peak|bump)( force| feel)?( peak)?$|^tactile (point|peak|bump)$/],
  ['actuationForce', /^(actuation|operating|operation|initial)( force)?$/],
  ['bottomOutForce', /^(bottom[- ]?out|end|ending|total)( force)?$/],
  ['force', /^(force|spring force|weight)$/],
  ['preTravel', /^pre[- ]?travel$/],
  ['totalTravel', /^(total )?travel( distance)?$/],
  ['stem', /^stem( material)?$/],
  ['topHousing', /^(top|upper) (housing|shell)( material)?$/],
  ['bottomHousing', /^(bottom|lower) (housing|shell)( material)?$/],
  ['housing', /^(housing|shell)s?( material)?$/],
  ['spring', /^spring( type| length)?$/],
  ['pins', /^pins?( count)?$/],
  ['lube', /^(lube|lubrication|factory lube(d)?)$/],
];

export function parseSpecs(html) {
  const specs = {};
  const rest = [];
  for (const line of htmlToLines(html)) {
    const m = line.match(/^([A-Za-z][A-Za-z \-/()]{1,32}?)\s*[:：]\s*(.+)$/);
    if (m) {
      const label = m[1].toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
      const hit = SPECS.find(([, re]) => re.test(label));
      if (hit && !specs[hit[0]]) { specs[hit[0]] = m[2].trim().slice(0, 80); continue; }
      if (hit) continue;
    }
    rest.push(line);
  }
  // housings given as one line count for both
  if (specs.housing && !specs.topHousing && !specs.bottomHousing) { specs.topHousing = specs.bottomHousing = specs.housing; }
  delete specs.housing;
  // a lone force usually means bottom-out on UniKeys listings
  if (specs.force && !specs.bottomOutForce) specs.bottomOutForce = specs.force;
  delete specs.force;
  return { specs, rest };
}

// First proper sentence(s) of marketing copy, for flavour.
function blurb(rest) {
  const prose = rest.filter((l) => l.length > 50 && /[a-z]/.test(l) && !/shipping|warranty|notice|please|disclaimer|pcs\b|package|pre-?order|estimated|refund/i.test(l));
  if (!prose.length) return '';
  let text = prose.slice(0, 2).join(' ');
  if (text.length > 260) text = text.slice(0, 260).replace(/\s+\S*$/, '') + '…';
  return text;
}

const join = (...parts) => parts.filter(Boolean).join(', ');

export function overview(p, specs, rest) {
  const forces = [
    specs.tactileForce && `${specs.tactileForce} tactile peak`,
    specs.actuationForce && `${specs.actuationForce} actuation`,
    specs.bottomOutForce && `${specs.bottomOutForce} bottom-out`,
  ];
  const travel = [specs.preTravel && `${specs.preTravel} pre-travel`, specs.totalTravel && `${specs.totalTravel} total travel`];
  const housing = specs.topHousing && specs.bottomHousing && specs.topHousing !== specs.bottomHousing
    ? `${specs.topHousing} top / ${specs.bottomHousing} bottom housing`
    : specs.topHousing && `${specs.topHousing} housing`;
  const build = [specs.stem && `${specs.stem} stem`, housing, specs.spring && `${specs.spring} spring`, specs.pins && `${specs.pins.replace(/\s*pins?$/i, '')}-pin`];
  const sentences = [];
  const feel = join(...forces, ...travel);
  if (feel) sentences.push(cap(feel) + '.');
  const made = join(...build);
  if (made) sentences.push(cap(made) + '.');
  if (/factory lubed|pre-?lubed/i.test(p.title + ' ' + (specs.lube ?? '') + rest.join(' '))) sentences.push('Factory lubed.');
  const b = blurb(rest);
  if (b) sentences.push(b);
  return sentences.join(' ') || 'No specs in the listing yet; open the product page for details.';
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function cleanName(title) {
  return title
    .replace(/\s*\((\d+)\s*pcs\)/i, '')
    .replace(/\s*(factory[- ]lubed|pre-?lubed)\s*/i, ' ')
    .replace(/\s+switch(es)?\s*$/i, '')
    .replace(/\s+tactile\s*$/i, '') // every switch here is tactile
    .replace(/\s+/g, ' ')
    .trim();
}

export function toItem(p) {
  const { specs, rest } = parseSpecs(p.body_html);
  const variants = p.variants ?? [];
  const prices = variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
  const pack = p.title.match(/\((\d+)\s*pcs\)/i)?.[1];
  return {
    id: p.id,
    name: cleanName(p.title),
    title: p.title,
    vendor: p.vendor || specs.manufacturer || '',
    url: `${STORE}/products/${p.handle}`,
    image: p.images?.[0]?.src ?? p.image?.src ?? null,
    price: prices.length ? Math.min(...prices) : null,
    pack: pack ? Number(pack) : null,
    available: variants.some((v) => v.available),
    publishedAt: p.published_at ?? p.created_at ?? null,
    specs,
    overview: overview(p, specs, rest),
    videos: parseVideos(p.body_html),
  };
}


// ---------- reviews, videos, prices ----------

// YouTube videos embedded or linked in a listing, labelled with the text just before them
// (UniKeys puts "Full Review & Back-to-Back Sound Test, tested by …" above each embed).
export function parseVideos(html = '') {
  html = html.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ');
  const out = [];
  const re = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/g;
  let last = 0;
  for (const m of html.matchAll(re)) {
    const before = htmlToLines(html.slice(last, m.index).replace(/^[^<]*>/, '').replace(/<[^>]*$/, ''));
    last = m.index + m[0].length;
    if (out.some((v) => v.id === m[1])) continue;
    const label = (before.filter((l) => !/^review video$/i.test(l)).pop() ?? '').slice(0, 90);
    const kind = /sound|typing test|asmr/i.test(label) ? 'sound' : 'review';
    out.push({ id: m[1], label, kind });
  }
  return out;
}

// Star rating on a product page: JSON-LD aggregateRating, the Loox rating widget's data
// attributes, or the "Overall rating: 4.8 / 5 from 12 reviews" text, whichever is there.
export function parseRating(html = '') {
  const agg = html.match(/"aggregateRating"\s*:\s*\{[^}]*\}/);
  if (agg) {
    const v = agg[0].match(/"ratingValue"\s*:\s*"?([\d.]+)/);
    const c = agg[0].match(/"(?:reviewCount|ratingCount)"\s*:\s*"?(\d+)/);
    if (v && c && +c[1] > 0) return { value: +v[1], count: +c[1] };
  }
  const loox = html.match(/<[^>]*class="[^"]*loox-rating[^"]*"[^>]*>/);
  if (loox) {
    const v = loox[0].match(/data-rating="([\d.]+)"/);
    const c = loox[0].match(/data-raters="(\d+)"/);
    if (v && c && +c[1] > 0) return { value: +v[1], count: +c[1] };
  }
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const t = text.match(/Overall rating:?\s*([\d.]+)\s*\/\s*5\s*(?:from|based on)\s*(\d+)\s*reviews?/i)
    ?? text.match(/\b([1-5](?:\.\d)?)\s*\(\s*(\d+)\s*reviews?\s*\)/i);
  if (t && +t[2] > 0) return { value: +t[1], count: +t[2] };
  return null;
}

// UniKeys' own written switch reviews (blog "Vere's Switch Reviews"), from its Atom feed.
export function parseBlogFeed(xml = '') {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    title: (e.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').trim(),
    url: e.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)?.[1] ?? e.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? null,
  })).filter((x) => x.title && x.url);
}

const GENERIC = new Set(['tactile', 'switch', 'switches', 'light', 'heavy', 'medium', 'v2', 'v3', 'pro', 'the', 'x', 'and', 'silent']);
const keyWords = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);

// The blog post that reviews this switch: every distinctive word of its name (not the maker,
// not "light"/"v2"…) must appear in the post title.
export function matchWriteup(item, posts, brands = new Set()) {
  const maker = new Set([...keyWords(item.vendor), ...brands]);
  const words = keyWords(item.name).filter((w) => !maker.has(w) && !GENERIC.has(w));
  if (!words.some((w) => w.length > 2)) return null;
  const hit = posts.find((p) => { const t = new Set(keyWords(p.title)); return words.every((w) => t.has(w)); });
  return hit ? { title: hit.title, url: hit.url } : null;
}

// ---------- merging ----------

// extras: { ratings: Map<id, {value, count}>, posts: [{title, url}], fx: {AUD, date, source} }
export function merge(previous, products, now = new Date(), extras = {}) {
  const today = now.toISOString().slice(0, 10);
  const before = new Map((previous?.items ?? []).map((i) => [i.id, i]));
  const seen = new Map();
  for (const p of products) if (isTactileSwitch(p) && !seen.has(p.id)) seen.set(p.id, toItem(p));

  // makers and collab partners ("Gateron x Siliworks …"), so post matching looks at the switch's own name
  const brands = new Set();
  for (const p of products) {
    keyWords(p.vendor ?? '').forEach((w) => brands.add(w));
    const t = keyWords(cleanName(p.title));
    t.forEach((w, k) => { if (w === 'x') { if (t[k - 1]) brands.add(t[k - 1]); if (t[k + 1]) brands.add(t[k + 1]); } });
  }
  for (const post of extras.posts ?? []) {
    const t = keyWords(post.title);
    t.forEach((w, k) => { if (w === 'x') { if (t[k - 1]) brands.add(t[k - 1]); if (t[k + 1]) brands.add(t[k + 1]); } });
  }
  const items = [];
  const added = [];
  for (const [id, item] of seen) {
    const old = before.get(id);
    if (!old) added.push(item.name);
    const rating = extras.ratings?.has(id) ? extras.ratings.get(id) : old?.rating ?? null;
    const pageVideos = extras.videos?.has(id) ? extras.videos.get(id) : old?.pageVideos ?? [];
    const videos = [...item.videos, ...pageVideos.filter((v) => !item.videos.some((w) => w.id === v.id))];
    const writeup = extras.posts ? matchWriteup(item, extras.posts, brands) : old?.writeup ?? null;
    items.push({ ...item, videos, pageVideos, rating, writeup, firstSeen: old?.firstSeen ?? today });
  }
  const listed = new Set(products.map((p) => p.id));
  for (const [id, old] of before) {
    // still listed but no longer counted as a tactile switch (rules changed): drop it
    if (seen.has(id) || listed.has(id)) continue;
    items.push({ ...old, available: false, gone: true, goneSince: old.goneSince ?? today });
  }
  items.sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)) || a.name.localeCompare(b.name));
  return {
    data: {
      source: `${STORE}/collections/tactile-switches`,
      checkedAt: now.toISOString(),
      // the very first run lists the whole back catalogue; later runs add only new listings
      seededOn: previous?.seededOn ?? today,
      count: items.filter((i) => !i.gone).length,
      // UniKeys prices in USD only; the page converts with this rate
      fx: extras.fx ?? previous?.fx ?? null,
      items,
    },
    added,
  };
}

// ---------- main ----------

async function main() {
  const fromArg = process.argv.indexOf('--from');
  let products;
  if (fromArg > 0) {
    products = JSON.parse(await readFile(process.argv[fromArg + 1], 'utf8')).products;
  } else {
    products = [];
    for (const c of COLLECTIONS) products.push(...await fetchCollection(c));
  }
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* first run */ }
  if (!products.some(isTactileSwitch)) throw new Error('No tactile switches found: the shop layout may have changed. Leaving the data as it was.');
  let extras = {};
  if (fromArg < 0) {
    const live = new Map();
    for (const p of products) if (isTactileSwitch(p)) live.set(p.id, toItem(p));
    const [{ ratings, videos }, posts, fx] = [await fetchRatings([...live.values()]), await fetchPosts(), await fetchFx()];
    // keep yesterday's rate unless it moved by more than 0.5%, so the data doesn't change every day
    const prev = previous?.fx;
    const keepFx = fx && prev && Math.abs(fx.AUD / prev.AUD - 1) < 0.005;
    // a video on many pages is site furniture (a banner, a channel trailer), not this switch's
    const seenOn = {};
    for (const list of videos.values()) for (const v of list) seenOn[v.id] = (seenOn[v.id] ?? 0) + 1;
    for (const [id, list] of videos) videos.set(id, list.filter((v) => seenOn[v.id] <= 3));
    extras = { ratings, videos, posts, fx: keepFx ? prev : fx ?? prev ?? null };
    const rated = [...ratings.values()].filter(Boolean).length;
    const filmed = [...videos.values()].filter((v) => v.length).length;
    console.log(`${rated} switches have star ratings, ${filmed} have videos on their page; ${posts?.length ?? 0} UniKeys review posts; 1 USD = ${extras.fx?.AUD ?? '?'} AUD.`);
  }
  const { data, added } = merge(previous, products, new Date(), extras);
  // Only rewrite when something other than the timestamp changed, so the daily job doesn't
  // make empty commits.
  const strip = (d) => d && JSON.stringify({ ...d, checkedAt: null });
  if (previous && strip(previous) === strip(data)) { console.log(`No changes (${data.count} tactile switches).`); return; }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log(`${data.count} tactile switches listed; ${added.length} new${added.length ? ': ' + added.join(', ') : ''}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
