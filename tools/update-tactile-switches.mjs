// Curates the tactile switches sold by several shops into data/switches/tactile.json for
// switches.html (New Tactile Switches), with each shop's price and stock.
//
// Shops (SHOPS below):
//   - Shopify shops (UniKeys, Keebz N Cables, Cafege, SwitchKeys, Ktechs) publish their catalogue
//     as JSON (/products.json or /collections/<handle>/products.json). This script keeps the
//     tactile switches, pulls the specs out of each description, then reads each product page
//     for its star rating, review videos and stock wording ("Only 4 left").
//   - Milktooth isn't on Shopify: its product sitemap lists every product, and each product page
//     carries the specs. Pages that turn out not to be tactile switches are remembered in
//     data.skip so later runs only re-read the tactiles (for price and stock) and new products.
//
// Merged with the previous file:
//   - firstSeen: the day this tracker first saw the listing (kept across runs)
//   - gone / goneSince: listings no longer in the shop's catalogue (kept, hidden by default)
//   - stockLog: the last changes in stock, so the page can show stock going down
//   - a shop that can't be read this run keeps yesterday's listings untouched
//
// Run by .github/workflows/tactile-switches.yml every 3 hours. Locally: npm run switches
// (needs access to the shops). `--from <file.json>` reads a saved UniKeys products.json instead
// of the network, for testing.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inAustralia, feedCurrency } from './shopify.mjs';
import { isExcludedBrand } from '../src/switch-groups.js';

const OUT = fileURLToPath(new URL('../data/switches/tactile.json', import.meta.url));
const OLD = fileURLToPath(new URL('../data/switches/unikeys-tactile.json', import.meta.url));
const UA = 'switch-tracker (personal, every few hours)';

// currency: the shop's own. The Shopify shops are read as Australia sees them, and some have Australian prices of
// their own (UniKeys), so each listing is saved with the currency the shop gave.
export const SHOPS = [
  { id: 'unikeys', name: 'UniKeys', url: 'https://unikeyboards.com', country: 'US', currency: 'USD', kind: 'shopify',
    feeds: ['/collections/tactile-switches', '/collections/keyboard-switches'], blog: '/blogs/unikeys-switch-reviews.atom' },
  { id: 'knc', name: 'Keebz N Cables', url: 'https://www.keebzncables.com', country: 'AU', currency: 'AUD', kind: 'shopify', feeds: [''] },
  { id: 'cafege', name: 'Cafege', url: 'https://cafege.com.au', country: 'AU', currency: 'AUD', kind: 'shopify', feeds: [''] },
  { id: 'switchkeys', name: 'SwitchKeys', url: 'https://switchkeys.com.au', country: 'AU', currency: 'AUD', kind: 'shopify', feeds: [''] },
  { id: 'ktechs', name: 'Ktechs', url: 'https://ktechs.store', country: 'SG', currency: 'SGD', kind: 'shopify', feeds: [''] },
  // Milktooth shows prices in the visitor's currency; GitHub's runners are in the US, so USD.
  { id: 'milktooth', name: 'Milktooth', url: 'https://milktooth.com', country: 'US', currency: 'USD', kind: 'milktooth' },
];
const shopById = Object.fromEntries(SHOPS.map((s) => [s.id, s]));

// ---------- fetching ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, accept = 'text/html') {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept } });
    if (res.ok) return res.text();
    if (attempt === 3 || (res.status < 500 && res.status !== 429)) throw new Error(`${url}: HTTP ${res.status}`);
    await sleep(2000 * attempt);
  }
}

// Every product in a Shopify feed (the whole catalogue, or one collection).
async function shopifyFeed(shop, path) {
  const products = [];
  for (let page = 1; page <= 40; page++) {
    const { products: batch } = JSON.parse(await get(inAustralia(`${shop.url}${path}/products.json?limit=250&page=${page}`), 'application/json'));
    if (!batch?.length) break;
    products.push(...batch);
    if (batch.length < 250) break;
  }
  return products;
}

// USD and SGD → AUD, European Central Bank reference rates (via Frankfurter), with a fallback.
// rates[X] = the AUD value of 1 X. AUD (USD → AUD) is kept on its own for older pages.
async function fetchFx() {
  try {
    const j = JSON.parse(await get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=AUD,SGD', 'application/json'));
    if (j.rates?.AUD && j.rates?.SGD) return fxFrom(j.rates.AUD, j.rates.SGD, j.date, 'European Central Bank via frankfurter.dev');
  } catch (e) { console.warn(`  fx: ${e.message}`); }
  try {
    const j = JSON.parse(await get('https://open.er-api.com/v6/latest/USD', 'application/json'));
    if (j.rates?.AUD && j.rates?.SGD) return fxFrom(j.rates.AUD, j.rates.SGD, new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10), 'open.er-api.com');
  } catch (e) { console.warn(`  fx: ${e.message}`); }
  return null;
}
const round4 = (n) => Math.round(n * 1e4) / 1e4;
const fxFrom = (usdAud, usdSgd, date, source) => ({ AUD: round4(usdAud), rates: { AUD: 1, USD: round4(usdAud), SGD: round4(usdAud / usdSgd) }, date, source });

// ---------- classification ----------

const tagList = (p) => (Array.isArray(p.tags) ? p.tags : String(p.tags ?? '').split(',')).map((t) => t.trim()).filter(Boolean);
const words = (p) => [p.title, p.product_type, ...tagList(p)].join(' | ');

const notForMx = (title) => /\bHE\b/.test(title) || /\b(hall[- ]effect|magnetic|low[- ]?profile)\b/i.test(title);

export function isTactileSwitch(p) {
  const all = words(p);
  // Cafege calls them "… Tactiles" with no "switch" anywhere
  if (!/switch/i.test(all) && !/\btactiles?\b/i.test(p.title)) return false;
  // not keycaps, testers, pullers, lube, films, mystery boxes …
  if (/\b(tester|puller|opener|lube|film|spring(s)? only|keycap|sample pack|sampler|bundles?|mystery|slider|stem(s)? only|kit|housings?|deconstructed)\b/i.test(p.title)) return false;
  // magnetic (Hall effect) and low-profile switches don't fit an MX board
  if (notForMx(p.title)) return false;
  // a sampler whose title doesn't say so ("KnC Exclusives 3rd Edition"), only its description
  if (!/switch|tactile/i.test(p.title) && /\bsample packs?\b/i.test(p.body_html ?? '')) return false;
  if (/tactile/i.test(p.title)) return true;
  // fall back to the shop's own tags when the title doesn't say
  if (/linear|clicky|silent linear|hall effect|magnetic/i.test(p.title)) return false;
  const tags = tagList(p).map((t) => t.toLowerCase());
  return tags.includes('tactile switch') || tags.includes('tactile switches') || tags.includes('tactile') || tags.includes('silent tactile') || /tactile/i.test(p.product_type ?? '');
}

// ---------- description parsing ----------

const stripTags = (h) => h.replace(/<[^>]+>/g, ' ');
const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'")
  .replace(/&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&mdash;/g, '–').replace(/&plusmn;/g, '±').replace(/&[a-z]+;/gi, ' ');

export function htmlToLines(html = '') {
  return decode(html
    // a table row becomes "label: value", whatever markup sits inside its cells
    .replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi, (_, row) =>
      '\n' + [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => stripTags(c[1]).trim()).filter(Boolean).join(': ') + '\n')
    // a definition list term/description pair too
    .replace(/<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/gi, (_, a, b) => `\n${stripTags(a).trim()}: ${stripTags(b).trim()}\n`)
    .replace(/<\s*(br|\/p|\/li|\/div|\/h\d|\/tr|\/dt|\/dd|\/span|\/button|\/a)\s*\/?>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ': ')
    .replace(/<[^>]+>/g, ''))
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').replace(/:\s*:\s*/g, ': ').replace(/:\s*$/, '').trim())
    .filter(Boolean);
}

// Each spec: the labels shops use for it. Order is the display order.
const SPECS = [
  ['type', /^(switch )?type$/],
  ['manufacturer', /^(manufacturer|factory|brand|made by|oem)$/],
  ['tactileForce', /^(tactile|peak|bump)( force| feel)?( peak)?$|^tactile (point|peak|bump)( force)?$/],
  ['actuationForce', /^(actuation|operating|operation|initial)( force)?$/],
  ['bottomOutForce', /^(bottom[- ]?out|end|ending|total)( force)?$/],
  ['force', /^(force|spring force|weight)$/],
  ['preTravel', /^pre[- ]?travel( distance)?$/],
  ['totalTravel', /^(total )?travel( distance)?$/],
  ['stem', /^stem( material)?$/],
  ['topHousing', /^(top|upper) (housing|shell)( material)?$/],
  ['bottomHousing', /^(bottom|lower) (housing|shell)( material)?$/],
  ['housing', /^(housing|shell)s?( material)?$/],
  ['spring', /^spring( type| length)?$/],
  ['pins', /^pins?( count)?$|^mount( type)?$/],
  ['lube', /^(lube|lubrication|factory lube(d)?|lubed)$/],
];
const specOf = (label) => SPECS.find(([, re]) => re.test(label.toLowerCase().replace(/\(.*?\)/g, '').replace(/[:：]$/, '').replace(/\s+/g, ' ').trim()));

// Specs from "Label: value" lines, or a label on one line and its value on the next
// (how Milktooth lays its spec sheet out).
export function parseSpecs(html) {
  const specs = {};
  const rest = [];
  const lines = htmlToLines(html);
  for (let k = 0; k < lines.length; k++) {
    const line = lines[k];
    const m = line.match(/^([A-Za-z][A-Za-z \-/()]{1,32}?)\s*[:：]\s*(.+)$/);
    if (m) {
      const hit = specOf(m[1]);
      if (hit && !specs[hit[0]]) { specs[hit[0]] = m[2].trim().slice(0, 80); continue; }
      if (hit) continue;
    }
    // a bare "Tactile" is a value (the switch type), not the label for tactile force
    const isLabel = (l) => l.length <= 34 && !/^(tactile|linear|clicky|silent tactile)$/i.test(l) && specOf(l);
    const alone = isLabel(line);
    const next = lines[k + 1];
    if (alone && next && next.length <= 80 && !isLabel(next) && !/^show (more|less)\b/i.test(next)) {
      if (!specs[alone[0]]) specs[alone[0]] = next.trim();
      k++;
      continue;
    }
    rest.push(line);
  }
  // housings given as one line count for both
  if (specs.housing && !specs.topHousing && !specs.bottomHousing) { specs.topHousing = specs.bottomHousing = specs.housing; }
  delete specs.housing;
  // a lone force usually means bottom-out
  if (specs.force && !specs.bottomOutForce) specs.bottomOutForce = specs.force;
  delete specs.force;
  // "PCB (5-pin)", "PCB mount (5-pin)", "5 Pins" → "5 pins"; "Plate (3-pin)" too
  if (specs.pins) { const n = specs.pins.match(/(\d)\s*-?\s*pins?\b/i)?.[1]; if (n) specs.pins = `${n} pins`; }
  return { specs, rest };
}

// First proper sentence(s) of marketing copy, for flavour.
function blurb(rest) {
  const prose = rest.filter((l) => l.length > 50 && /[a-z]/.test(l) && !/shipping|warranty|notice|please|disclaimer|pcs\b|package|pre-?order|estimated|refund|cookie|newsletter|subscribe/i.test(l));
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
  if (/factory lubed|pre-?lubed/i.test(p.title + ' ' + (specs.lube ?? '') + rest.join(' ')) || /^(yes|factory)/i.test(specs.lube ?? '')) sentences.push('Factory lubed.');
  const b = blurb(rest);
  if (b) sentences.push(b);
  return sentences.join(' ') || 'No specs in the listing yet; open the product page for details.';
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Full-width punctuation as ordinary characters: "(10PCS）" → "(10PCS)".
const plainWidth = (s) => s.replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

export function cleanName(title) {
  return plainWidth(title)
    .replace(/^\s*\[[^\]]*\]\s*/, '') // "[Pre-order] …"
    .replace(/\s*\((\d+)\s*pcs\)/i, '')
    .replace(/\s*\(?\bx\s?\d{1,3}\)?\s*$/i, '') // SwitchKeys' "(x10)"
    .replace(/\s*\((in[- ]stock|pre-?order|restock(ed)?)\)/i, '')
    .replace(/\s*(factory[- ]lubed|pre-?lubed)\s*/i, ' ')
    .replace(/\s+(tactile\s+)?switch(es)?\s+edition\s*$/i, '')
    .replace(/\s+(mechanical\s+)?(keyboard\s+)?switch(es)?\s*$/i, '')
    .replace(/\s+tactiles?\s*$/i, '') // every switch here is tactile
    .replace(/\s+/g, ' ')
    .trim();
}

// Switches per pack, as a title or variant has it ("(10PCS)", "(x10)", "35", "70 pcs") …
const PACK_NAMED = [
  /\((\d+)\s*pcs\)/i,
  /\(\s*x\s?(\d{1,3})\s*\)/i,
  /\bx(\d{1,3})\s*$/i,
  /^\s*(?:x\s*)?(\d{1,3})\s*(?:x|pcs|pieces|switch(?:es)?)?\s*$/i,
];
// … and as a description or product page says it ("10 switches per order", "1 Qty = 10 switches", "1 = 10 switches",
// "sold in packs of 10").
const PACK_SAID = [
  /\b(\d{1,3})\s*(?:pcs|pieces|switch(?:es)?)\s*(?:per|\/|a|in (?:a|each|one))\s*(?:pack|order|bag|unit|quantity)/i,
  /\b1\s*(?:quantity|qty|unit|pack)?\s*=\s*(\d{1,3})\s*(?:switch|pcs|pieces)/i,
  /\b(?:packs?|bags?|sets?) of (\d{1,3})\b/i,
];
export function packOf(text = '', patterns = [...PACK_NAMED, ...PACK_SAID]) {
  text = plainWidth(text);
  for (const re of patterns) {
    const n = Number(text.match(re)?.[1]);
    if (n >= 2 && n <= 200) return n;
  }
  return null;
}

// A variant's own pack size: its title ("35"), or one of its options ("Unlubed / 10").
function variantPack(p, v) {
  if (v.option1 == null) return packOf(v.title);
  const options = [v.option1, v.option2, v.option3].filter((o, k) => o && !/weight|force|spring/i.test(p.options?.[k]?.name ?? ''));
  return options.map((o) => packOf(o)).find(Boolean) ?? null;
}

const isForce = (s) => /^\s*\d{2,3}(\.\d)?\s*g(f)?\s*$/i.test(s);

export function fromShopify(shop, p) {
  const { specs, rest } = parseSpecs(p.body_html ?? '');
  let variants = p.variants ?? [];
  // A product that mixes linear and tactile variants (Cafege's Haimu x Geonworks): keep the tactiles.
  const typed = variants.filter((v) => /tactile|linear|clicky/i.test(v.title));
  if (typed.length) variants = variants.filter((v) => /tactile/i.test(v.title));
  if (!specs.bottomOutForce && variants.length && variants.every((v) => isForce(v.title))) specs.bottomOutForce = variants.map((v) => v.title.trim()).join(' / ');
  const bodyPack = packOf(p.title) ?? packOf(rest.join(' '));
  // the cheapest switch, whichever pack size gives it
  let best = null;
  for (const v of variants) {
    const price = Number(v.price);
    if (!Number.isFinite(price) || price <= 0) continue;
    const pack = variantPack(p, v) ?? bodyPack;
    const each = price / (pack ?? 1);
    if (!best || (v.available && !best.available) || (v.available === best.available && each < best.each)) best = { price, pack, each, available: v.available };
  }
  const maker = sameWords(p.vendor, shop.name) ? specs.manufacturer ?? '' : p.vendor || specs.manufacturer || '';
  return {
    id: `${shop.id}:${p.id}`,
    shop: shop.id,
    name: cleanName(p.title),
    title: p.title,
    vendor: maker,
    url: `${shop.url}/products/${p.handle}`,
    image: p.images?.[0]?.src ?? p.image?.src ?? null,
    price: best?.price ?? null,
    currency: shop.currency,
    pack: best?.pack ?? null,
    available: variants.some((v) => v.available),
    preorder: /pre-?order|group buy/i.test(p.title) || tagList(p).some((t) => /^pre-?order/i.test(t)),
    publishedAt: p.published_at ?? p.created_at ?? null,
    specs,
    overview: overview(p, specs, rest),
    videos: parseVideos(p.body_html),
  };
}
const sameWords = (a = '', b = '') => a.toLowerCase().replace(/[^a-z0-9]/g, '') === b.toLowerCase().replace(/[^a-z0-9]/g, '');

// ---------- product pages: reviews, videos, stock ----------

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
    // a plain link: its own text ("Watch the typing demo video") says what it is
    const anchor = /<a\b[^>]*$/i.test(html.slice(Math.max(0, m.index - 300), m.index))
      ? htmlToLines(html.slice(m.index, m.index + 400).match(/^[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? '').join(' ') : '';
    const label = (anchor || before.filter((l) => !/^review video$/i.test(l)).pop() || '').slice(0, 90);
    const kind = /sound|typing (test|demo)|asmr/i.test(label) ? 'sound' : 'review';
    out.push({ id: m[1], label, kind });
  }
  return out;
}

// Star rating on a product page: JSON-LD aggregateRating, the Judge.me or Loox widgets' data
// attributes, or "Overall rating: 4.8 / 5 from 12 reviews"-style text, whichever is there.
export function parseRating(html = '') {
  const agg = html.match(/"aggregateRating"\s*:\s*\{[^}]*\}/);
  if (agg) {
    const v = agg[0].match(/"ratingValue"\s*:\s*"?([\d.]+)/);
    const c = agg[0].match(/"(?:reviewCount|ratingCount)"\s*:\s*"?(\d+)/);
    if (v && c && +c[1] > 0) return { value: +v[1], count: +c[1] };
  }
  const jdgm = html.match(/<[^>]*class=["'][^"']*jdgm-prev-badge[^"']*["'][^>]*>/);
  if (jdgm) {
    const v = jdgm[0].match(/data-average-rating=["']([\d.]+)["']/);
    const c = jdgm[0].match(/data-number-of-reviews=["'](\d+)["']/);
    if (v && c && +c[1] > 0) return { value: +v[1], count: +c[1] };
  }
  const loox = html.match(/<[^>]*class="[^"]*loox-rating[^"]*"[^>]*>/);
  if (loox) {
    const v = loox[0].match(/data-rating="([\d.]+)"/);
    const c = loox[0].match(/data-raters="(\d+)"/);
    if (v && c && +c[1] > 0) return { value: +v[1], count: +c[1] };
  }
  const text = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const t = text.match(/Overall rating:?\s*([\d.]+)\s*\/\s*5\s*(?:from|based on)\s*(\d+)\s*reviews?/i)
    ?? text.match(/\b([1-5](?:\.\d+)?)\s*out of 5(?: stars)?\s*(?:from|based on)?\s*(\d+)\s*reviews?/i)
    ?? text.match(/\b([1-5](?:\.\d)?)\s*\(\s*(\d+)\s*reviews?\s*\)/i);
  if (t && +t[2] > 0) return { value: +t[1], count: +t[2] };
  return null;
}

// A product page's own text. Header, footer and "you may also like" sections are left out, so
// another product's stock or pack size isn't picked up.
function pageText(html) {
  let main = html.replace(/<(script|style|noscript|svg|header|footer|nav)\b[\s\S]*?<\/\1>/gi, ' ');
  const cut = main.search(/you may also like|related products|recommended (for you|products)|recently viewed|customers also (bought|viewed)|pairs well with/i);
  if (cut > 0) main = main.slice(0, cut);
  return htmlToLines(main).join('\n');
}

// Switches per pack as a product page gives it: Ktechs puts "1 Qty = 10 switches" beside the
// quantity box and nowhere in its catalogue.
export const pagePack = (html = '') => packOf(pageText(html), PACK_SAID);

// How much stock a product page admits to. Shops differ: some print "Only 4 left" or
// "12 in stock", some put inventory_quantity in the page's product JSON, most only say
// sold out or not.
export function parseStock(html = '') {
  const out = { qty: null, low: false, backorder: false };
  const inv = [...html.matchAll(/"inventory_quantity"\s*:\s*(-?\d+)/g)].map((m) => +m[1]);
  if (inv.length) out.qty = inv.reduce((s, n) => s + Math.max(0, n), 0);
  const text = pageText(html);
  const m = text.match(/\b(?:only\s+)?(\d{1,5})\s+(?:items?\s+|units?\s+|pcs\s+|pieces\s+|packs?\s+|bags?\s+)?(?:left|remaining)\b/i)
    ?? text.match(/\b(\d{1,5})\s+(?:items?\s+|units?\s+|pcs\s+|packs?\s+)?(?:in stock|available)\b/i)
    ?? text.match(/\b(?:stock|inventory|quantity available)\s*[:：]\s*(\d{1,5})\b/i);
  if (m && out.qty == null) out.qty = Number(m[1]);
  out.low = /\blow (in )?stock\b|almost gone|selling fast|\bonly \d+ left\b/i.test(text);
  // some themes carry every stock message in the page and show one: only trust "backordered"
  // when the page doesn't also say in stock
  out.backorder = /\bback-?order(ed)?\b/i.test(text) && !/\bin stock\b/i.test(text);
  return out;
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

// ---------- Milktooth ----------

const slugOf = (url) => url.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop();
const meta = (html, prop) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, 'i'))?.[1]
  ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'))?.[1];

function jsonLdProduct(html) {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      const list = [j, ...(Array.isArray(j) ? j : []), ...(j['@graph'] ?? [])];
      const p = list.find((x) => x && (x['@type'] === 'Product' || (Array.isArray(x['@type']) && x['@type'].includes('Product'))));
      if (p) return p;
    } catch { /* not JSON */ }
  }
  return null;
}

// One Milktooth product page → a listing, null when it's not a tactile switch, or
// undefined when the page couldn't be read as a product at all.
export function fromMilktooth(shop, url, html) {
  const ld = jsonLdProduct(html);
  const body = html.replace(/<(script|style|noscript|svg|header|footer|nav)\b[\s\S]*?<\/\1>/gi, ' ');
  const { specs, rest } = parseSpecs(body);
  const rawTitle = ld?.name ?? decode(meta(html, 'og:title') ?? html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '') ?? '').replace(/\s*[|–-]\s*Milktooth.*$/i, '').trim();
  const text = rest.join('\n');
  const offer = [].concat(ld?.offers ?? [])[0];
  const price = Number(offer?.price ?? offer?.lowPrice ?? text.match(/\$\s?(\d+(?:\.\d{1,2})?)\s*USD/)?.[1] ?? html.match(/\$\s?(\d+(?:\.\d{1,2})?)\s*USD/)?.[1]);
  if (!rawTitle || (!specs.type && !Number.isFinite(price))) return undefined;
  const type = specs.type ?? '';
  const tactile = /tactile/i.test(type) || (!type && /tactile/i.test(rawTitle) && !/linear|clicky/i.test(rawTitle));
  if (!tactile || /linear|clicky/i.test(type) && !/tactile/i.test(type) || notForMx(rawTitle)) return null;
  if (!specs.type && !specs.bottomOutForce && !/switch/i.test(rawTitle)) return null;
  const availability = String(offer?.availability ?? '');
  const out = availability ? !/InStock|LimitedAvailability|PreOrder|BackOrder/i.test(availability) : /out of stock|sold out|notify me when (it'?s )?back/i.test(text);
  const p = { title: rawTitle };
  const item = {
    id: `${shop.id}:${slugOf(url)}`,
    shop: shop.id,
    name: cleanName(rawTitle.replace(/\btactile\s+tactile\b/i, 'Tactile')),
    title: rawTitle,
    vendor: (typeof ld?.brand === 'string' ? ld.brand : ld?.brand?.name) ?? specs.manufacturer ?? '',
    url,
    image: [].concat(ld?.image ?? [])[0]?.url ?? [].concat(ld?.image ?? [])[0] ?? meta(html, 'og:image') ?? null,
    price: Number.isFinite(price) && price > 0 ? price : null,
    currency: offer?.priceCurrency ?? shop.currency,
    pack: packOf(text) ?? packOf(html.replace(/<[^>]+>/g, ' ')),
    available: !out,
    preorder: /PreOrder/i.test(availability),
    publishedAt: null, // Milktooth doesn't say; the page uses firstSeen instead
    specs,
    overview: overview(p, specs, rest.filter((l) => !/free shipping|notify me|add to cart|show more/i.test(l))),
    videos: parseVideos(html),
  };
  // a brand James isn't interested in: skipped like a linear, so it isn't read again
  return isExcludedBrand(item) ? null : item;
}

async function milktoothUrls(shop) {
  const index = await get(`${shop.url}/sitemap.xml`, 'application/xml');
  const maps = [...index.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  const children = maps.filter((u) => /\.xml$/i.test(u));
  const lists = children.length ? children.filter((u) => /product|catalog/i.test(u)) : [];
  const locs = children.length ? [] : maps;
  for (const u of lists) {
    try { locs.push(...[...(await get(u, 'application/xml')).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1])); }
    catch (e) { console.warn(`  milktooth: ${e.message}`); }
  }
  // product pages only (/products/<slug> or /products/switches/<slug>), not the category pages
  const products = locs.filter((u) => /\/products\/(switches\/)?[^/]+\/?$/.test(new URL(u).pathname) && !/\/products\/(switches|keycaps|keyboards|accessories)\/?$/.test(new URL(u).pathname));
  return [...new Map(products.map((u) => [slugOf(u), u])).values()];
}

// ---------- reading a shop ----------

async function readPages(listings, extras) {
  for (const item of listings) {
    try {
      const html = await get(item.url);
      extras.ratings.set(item.id, parseRating(html));
      extras.videos.set(item.id, parseVideos(html));
      extras.stock.set(item.id, parseStock(html));
      item.pack ??= pagePack(html);
    } catch (e) { console.warn(`  page: ${e.message}`); }
    await sleep(300);
  }
}

async function readShopify(shop, previous, extras) {
  const products = [];
  let lastError = null;
  for (const f of shop.feeds) {
    try { products.push(...await shopifyFeed(shop, f)); } catch (e) { lastError = e; console.warn(`  ${shop.name}: ${e.message}`); }
  }
  if (!products.length) throw lastError ?? new Error('empty catalogue');
  const currency = await feedCurrency(shop, products, get);
  const seen = new Map();
  for (const p of products) if (isTactileSwitch(p) && !seen.has(p.id)) seen.set(p.id, fromShopify({ ...shop, currency }, p));
  // brands James isn't interested in: dropped here, so the merge forgets them (they're still listed)
  const listings = [...seen.values()].filter((i) => !isExcludedBrand(i));
  const hadLive = (previous?.items ?? []).some((i) => i.shop === shop.id && !i.gone);
  if (!listings.length && hadLive) throw new Error('no tactile switches found: the shop layout may have changed');
  await readPages(listings, extras);
  return { items: listings, listed: new Set(products.map((p) => `${shop.id}:${p.id}`)), currency };
}

async function readMilktooth(shop, previous, extras) {
  const urls = await milktoothUrls(shop);
  if (!urls.length) throw new Error('no products in the sitemap');
  const skip = new Set(previous?.skip?.[shop.id] ?? []);
  const known = new Set((previous?.items ?? []).filter((i) => i.shop === shop.id).map((i) => slugOf(i.url)));
  // known tactiles first (for stock), then products not looked at yet, a few hundred a run
  const todo = [...urls.filter((u) => known.has(slugOf(u))), ...urls.filter((u) => !known.has(slugOf(u)) && !skip.has(slugOf(u))).slice(0, 600)];
  const items = [];
  let unreadable = 0;
  const newSkips = [];
  for (const url of todo) {
    let html;
    try { html = await get(url); } catch (e) { console.warn(`  milktooth: ${e.message}`); continue; }
    const item = fromMilktooth(shop, url, html);
    if (item === undefined) unreadable++;
    else if (item === null) newSkips.push(slugOf(url));
    else {
      items.push(item);
      extras.ratings.set(item.id, parseRating(html));
      extras.stock.set(item.id, parseStock(html));
    }
    await sleep(250);
  }
  // Every page unreadable: the site changed. Fail rather than forget what we knew.
  if (todo.length && unreadable > todo.length * 0.8) throw new Error(`${unreadable} of ${todo.length} product pages couldn't be read: the page layout may have changed`);
  const hadLive = (previous?.items ?? []).some((i) => i.shop === shop.id && !i.gone);
  if (!items.length && hadLive) throw new Error('no tactile switches found: the page layout may have changed');
  // a known tactile whose page failed today stays as it was
  const kept = new Set(items.map((i) => i.id));
  const listed = new Set(urls.map((u) => `${shop.id}:${slugOf(u)}`));
  for (const old of previous?.items ?? []) if (old.shop === shop.id && listed.has(old.id) && !kept.has(old.id) && !newSkips.includes(slugOf(old.url))) items.push({ ...old, stale: true });
  extras.skip[shop.id] = [...new Set([...skip, ...newSkips])].sort();
  return { items, listed };
}

// ---------- merging ----------

const stockLevel = (item, stock) => {
  if (!item.available) return 'out';
  if (item.preorder) return 'preorder';
  if (stock?.backorder) return 'backorder';
  if (stock?.low || (stock?.qty != null && stock.qty <= 10)) return 'low';
  return 'in';
};

// fresh: { [shopId]: { items, listed, currency } | { error } } — a shop missing from fresh wasn't read.
// extras: { ratings, videos, stock: Map<id, …>, posts, fx, skip }
export function merge(previous, fresh, now = new Date(), extras = {}) {
  const today = now.toISOString().slice(0, 10);
  const hour = now.toISOString().slice(0, 13);
  const prevItems = previous?.items ?? [];
  const before = new Map(prevItems.map((i) => [i.id, i]));
  const shops = {};
  const items = [];
  const added = [];

  // makers and collab partners ("Gateron x Siliworks …"), so post matching looks at the switch's own name
  const brands = new Set();
  const collab = (t) => t.forEach((w, k) => { if (w === 'x') { if (t[k - 1]) brands.add(t[k - 1]); if (t[k + 1]) brands.add(t[k + 1]); } });
  for (const f of Object.values(fresh)) for (const i of f.items ?? []) { keyWords(i.vendor ?? '').forEach((w) => brands.add(w)); collab(keyWords(i.name)); }
  for (const post of extras.posts ?? []) collab(keyWords(post.title));

  for (const shop of SHOPS) {
    const f = fresh[shop.id];
    const prevShop = prevItems.filter((i) => i.shop === shop.id);
    const was = previous?.shops?.[shop.id];
    const info = { name: shop.name, url: shop.url, country: shop.country, currency: f?.currency ?? was?.currency ?? shop.currency };
    if (!f || f.error) {
      // couldn't read the shop: keep what we had
      items.push(...prevShop);
      shops[shop.id] = { ...info, seededOn: was?.seededOn ?? null, ok: !f ? was?.ok ?? null : false, error: f?.error ?? was?.error ?? null,
        checkedAt: was?.checkedAt ?? null, count: prevShop.filter((i) => !i.gone).length };
      continue;
    }
    const seededOn = was?.seededOn ?? today;
    const seen = new Set();
    for (const raw of f.items) {
      const { stale, ...item } = raw;
      seen.add(item.id);
      const old = before.get(item.id);
      if (stale) { items.push(old ?? item); continue; }
      if (!old) added.push(`${item.name} (${shop.name})`);
      const rating = extras.ratings?.has(item.id) ? extras.ratings.get(item.id) : old?.rating ?? null;
      const pageVideos = extras.videos?.has(item.id) ? extras.videos.get(item.id) : old?.pageVideos ?? [];
      const videos = [...item.videos, ...pageVideos.filter((v) => !item.videos.some((w) => w.id === v.id))];
      const writeup = shop.blog ? (extras.posts ? matchWriteup(item, extras.posts, brands) : old?.writeup ?? null) : null;
      const st = extras.stock?.has(item.id) ? extras.stock.get(item.id) : old?.stock ?? null;
      const stock = { level: stockLevel(item, st), qty: item.available ? st?.qty ?? null : 0 };
      const log = [...(old?.stockLog ?? [])];
      const lastLog = log[log.length - 1];
      if (!lastLog || lastLog.level !== stock.level || lastLog.qty !== stock.qty) log.push({ at: hour, ...stock });
      items.push({ ...item, pack: item.pack ?? old?.pack ?? null, videos, pageVideos, rating, writeup, stock, stockLog: log.slice(-30),
        firstSeen: old?.firstSeen ?? today });
    }
    for (const old of prevShop) {
      if (seen.has(old.id)) continue;
      // still listed but no longer counted as a tactile switch (rules changed): drop it
      if (f.listed?.has(old.id)) continue;
      items.push({ ...old, available: false, gone: true, goneSince: old.goneSince ?? today, stock: { level: 'out', qty: 0 } });
    }
    shops[shop.id] = { ...info, seededOn, ok: true, error: null, checkedAt: now.toISOString(), count: f.items.length };
  }
  items.sort((a, b) => String(b.publishedAt ?? b.firstSeen).localeCompare(String(a.publishedAt ?? a.firstSeen)) || a.name.localeCompare(b.name) || a.shop.localeCompare(b.shop));
  return {
    data: {
      checkedAt: now.toISOString(),
      // the very first run lists the whole back catalogue; later runs add only new listings
      seededOn: previous?.seededOn ?? today,
      count: items.filter((i) => !i.gone).length,
      fx: extras.fx ?? previous?.fx ?? null,
      shops,
      skip: { ...(previous?.skip ?? {}), ...(extras.skip ?? {}) },
      items,
    },
    added,
  };
}

// The old UniKeys-only file, carried over so first-seen dates and ratings aren't lost.
export function fromOldFile(old) {
  if (!old?.items) return null;
  return {
    seededOn: old.seededOn,
    fx: old.fx ? { ...old.fx, rates: old.fx.rates ?? { AUD: 1, USD: old.fx.AUD } } : null,
    shops: { unikeys: { name: 'UniKeys', url: 'https://unikeyboards.com', country: 'US', currency: 'USD', seededOn: old.seededOn, ok: true, error: null, checkedAt: old.checkedAt, count: old.count } },
    skip: {},
    items: old.items.map((i) => ({
      ...i, id: `unikeys:${i.id}`, shop: 'unikeys', currency: 'USD', preorder: false,
      stock: { level: i.gone || !i.available ? 'out' : 'in', qty: i.gone || !i.available ? 0 : null },
      stockLog: [],
    })),
  };
}

// ---------- main ----------

const strip = (d) => d && JSON.stringify(d, (k, v) => (k === 'checkedAt' ? undefined : v));

async function main() {
  const fromArg = process.argv.indexOf('--from');
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch {
    try { previous = fromOldFile(JSON.parse(await readFile(OLD, 'utf8'))); } catch { /* first run */ }
  }
  const extras = { ratings: new Map(), videos: new Map(), stock: new Map(), skip: {} };
  const fresh = {};
  if (fromArg > 0) {
    const { products } = JSON.parse(await readFile(process.argv[fromArg + 1], 'utf8'));
    const shop = shopById.unikeys;
    fresh.unikeys = { items: products.filter(isTactileSwitch).map((p) => fromShopify(shop, p)).filter((i) => !isExcludedBrand(i)), listed: new Set(products.map((p) => `unikeys:${p.id}`)) };
    delete extras.ratings; delete extras.videos; delete extras.stock;
  } else {
    for (const shop of SHOPS) {
      if (only && !only.includes(shop.id)) continue;
      const started = Date.now();
      try {
        fresh[shop.id] = shop.kind === 'milktooth' ? await readMilktooth(shop, previous, extras) : await readShopify(shop, previous, extras);
        const live = fresh[shop.id].items;
        console.log(`${shop.name}: ${live.length} tactile switches, ${live.filter((i) => i.available).length} in stock (${Math.round((Date.now() - started) / 1000)} s).`);
      } catch (e) {
        fresh[shop.id] = { error: e.message };
        console.warn(`::warning::${shop.name} couldn't be read: ${e.message}. Keeping its previous listings.`);
      }
    }
    if (Object.values(fresh).every((f) => f.error)) throw new Error('No shop could be read. Leaving the data as it was.');
    if (!only || only.includes('unikeys')) {
      try { extras.posts = parseBlogFeed(await get(`${shopById.unikeys.url}${shopById.unikeys.blog}`, 'application/atom+xml')); }
      catch (e) { console.warn(`  blog: ${e.message}`); }
    }
    // a video on many pages of one shop is site furniture (a banner, a channel trailer), not this switch's
    const seenOn = {};
    for (const [id, list] of extras.videos) for (const v of list) { const k = `${id.split(':')[0]}|${v.id}`; seenOn[k] = (seenOn[k] ?? 0) + 1; }
    for (const [id, list] of extras.videos) extras.videos.set(id, list.filter((v) => seenOn[`${id.split(':')[0]}|${v.id}`] <= 3));
    const fx = await fetchFx();
    // keep the previous rates unless one moved by more than 0.5%, so the data doesn't change every run
    const prev = previous?.fx;
    const moved = (a, b) => !a || !b || Math.abs(a / b - 1) >= 0.005;
    const keepFx = fx && prev?.rates && !moved(fx.rates.USD, prev.rates.USD) && !moved(fx.rates.SGD, prev.rates.SGD);
    extras.fx = keepFx ? prev : fx ?? prev ?? null;
    const rated = [...extras.ratings.values()].filter(Boolean).length;
    const counted = [...extras.stock.values()].filter((s) => s?.qty != null).length;
    console.log(`${rated} listings have star ratings, ${counted} show a stock count; ${extras.posts?.length ?? 0} UniKeys review posts; 1 USD = ${extras.fx?.rates?.USD ?? '?'} AUD, 1 SGD = ${extras.fx?.rates?.SGD ?? '?'} AUD.`);
  }
  const { data, added } = merge(previous, fresh, new Date(), extras);
  // Only rewrite when something other than the timestamps changed, so the job doesn't make empty commits.
  if (previous && strip(previous) === strip(data)) { console.log(`No changes (${data.count} tactile switch listings).`); return; }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log(`${data.count} tactile switch listings; ${added.length} new${added.length ? ': ' + added.join(', ') : ''}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
