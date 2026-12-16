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
  };
}

// ---------- merging ----------

export function merge(previous, products, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const before = new Map((previous?.items ?? []).map((i) => [i.id, i]));
  const seen = new Map();
  for (const p of products) if (isTactileSwitch(p) && !seen.has(p.id)) seen.set(p.id, toItem(p));

  const items = [];
  const added = [];
  for (const [id, item] of seen) {
    const old = before.get(id);
    if (!old) added.push(item.name);
    items.push({ ...item, firstSeen: old?.firstSeen ?? today });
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
  const { data, added } = merge(previous, products);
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
