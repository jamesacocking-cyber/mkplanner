// Renders data/switches/unikeys-tactile.json (written by tools/update-unikeys-tactile.mjs).
import { TIERS, PREFERRED, tiersFor } from './weights.js';

const NEW_DAYS = 45;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// Weight tiers to show: ?w= wins, then the last choice on this device, then the preferred ones.
const ALL_WEIGHTS = [...TIERS.map((t) => t.id), 'unknown'];
function initialWeights() {
  let w = params.get('w');
  if (!w) { try { w = localStorage.getItem('mkplanner-weights'); } catch { /* storage unavailable */ } }
  const list = (w ?? '').split(',').filter((x) => ALL_WEIGHTS.includes(x));
  return new Set(w === 'all' ? ALL_WEIGHTS : list.length ? list : PREFERRED);
}

const state = {
  show: params.get('show') === 'all' ? 'all' : 'new',
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'new',
  stock: params.get('stock') === '1',
  gone: params.get('gone') === '1',
  weights: initialWeights(),
};

const LABELS = {
  tactileForce: 'Tactile', actuationForce: 'Actuation', bottomOutForce: 'Bottom-out', preTravel: 'Pre-travel',
  totalTravel: 'Travel', stem: 'Stem', topHousing: 'Top', bottomHousing: 'Bottom', spring: 'Spring', pins: 'Pins',
};
const DAY = 86400e3;
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const firstNumber = (s) => Number(String(s ?? '').match(/\d+(\.\d+)?/)?.[0] ?? NaN);

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}

// "New" = published by the shop in the last NEW_DAYS days.
const isNew = (i) => !i.gone && i.publishedAt && Date.now() - new Date(i.publishedAt) < NEW_DAYS * DAY;

let fx = null; // { AUD, date, source } from the data file
function money(usd) {
  if (usd == null) return null;
  return fx?.AUD ? `A$${(usd * fx.AUD).toFixed(2)}` : `US$${usd.toFixed(2)}`;
}

function stars(r) {
  const n = Math.round(r.value);
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

const tierCache = new Map();
const tiers = (i) => { if (!tierCache.has(i.id)) tierCache.set(i.id, tiersFor(i.specs)); return tierCache.get(i.id); };
const weightIds = (i) => { const t = tiers(i); return t.length ? t.map((x) => x.id) : ['unknown']; };

function card(i) {
  const each = i.price != null && i.pack ? i.price / i.pack : null;
  const priceText = i.price != null ? `${money(i.price)}${i.pack ? ` for ${i.pack} (${money(each)} each)` : ''}` : null;
  const chips = Object.entries(LABELS).filter(([k]) => i.specs?.[k]).map(([k, l]) => el('li', {}, el('b', {}, l + ' '), i.specs[k]));
  // Shopify's CDN serves resized images with a _600x suffix; fall back to the original.
  const img = i.image ? el('img', { src: i.image.replace(/(\.\w+)(\?|$)/, '_600x$1$2'), alt: i.name, loading: 'lazy' }) : el('span', {}, 'No photo');
  if (i.image) {
    img.addEventListener('error', () => {
      if (img.src !== i.image) img.src = i.image;
      else img.replaceWith(el('span', {}, 'Photo unavailable'));
    });
  }
  const t = tiers(i);
  const weight = t.length
    ? el('div', { class: 'weights' }, t.map((x) => el('span', { class: 'weight' + (PREFERRED.includes(x.id) ? ' pref' : '') }, x.label)))
    : null;
  const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${i.name} switch ${q}`)}`;
  const media = [
    ...(i.videos ?? []).map((v) => el('a', { href: `https://www.youtube.com/watch?v=${v.id}`, target: '_blank', rel: 'noopener', title: v.label || null },
      '▶ ' + (v.kind === 'sound' ? 'Sound test' : 'Video review'))),
    i.writeup && el('a', { href: i.writeup.url, target: '_blank', rel: 'noopener', title: i.writeup.title }, '✎ UniKeys review'),
  ].filter(Boolean);
  // number repeated labels: "Sound test", "Sound test 2"
  const seen = {};
  for (const a of media) { const n = (seen[a.textContent] = (seen[a.textContent] ?? 0) + 1); if (n > 1) a.textContent += ` ${n}`; }
  if (!(i.videos ?? []).some((v) => v.kind === 'sound')) {
    media.push(el('a', { class: 'search', href: yt('sound test'), target: '_blank', rel: 'noopener' }, 'Search YouTube for sound tests'));
  }

  return el('article', { class: 'sw' + (i.gone ? ' gone' : '') },
    el('a', { class: 'pic', href: i.url, target: '_blank', rel: 'noopener', tabindex: '-1' }, img),
    el('div', { class: 'body' },
      el('div', { class: 'meta' },
        isNew(i) && el('span', { class: 'badge new' }, 'New'),
        i.gone ? el('span', { class: 'badge gone' }, 'Delisted') : !i.available && el('span', { class: 'badge out' }, 'Sold out'),
        i.vendor && el('span', {}, i.vendor),
        i.publishedAt && el('span', {}, 'Listed ' + fmtDate(i.publishedAt)),
      ),
      el('h2', {}, i.name),
      weight,
      el('div', { class: 'meta' },
        priceText && el('span', {}, priceText),
        i.rating && el('a', { class: 'rating', href: i.url, target: '_blank', rel: 'noopener',
          title: `${i.rating.value} out of 5 from ${i.rating.count} UniKeys review${i.rating.count === 1 ? '' : 's'}` },
        el('span', { class: 'stars', 'aria-hidden': 'true' }, stars(i.rating)), ` ${i.rating.value.toFixed(1)} (${i.rating.count})`),
      ),
      el('p', { class: 'overview' }, i.overview),
      chips.length > 0 && el('ul', { class: 'chips' }, chips),
      media.length > 0 && el('div', { class: 'media' }, media),
      el('a', { class: 'go', href: i.url, target: '_blank', rel: 'noopener' }, i.gone ? 'Old UniKeys page ↗' : 'View at UniKeys ↗'),
    ),
  );
}

function render(data) {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = data.items.filter((i) =>
    (state.gone || !i.gone) &&
    (!state.stock || i.available) &&
    (state.show === 'all' || isNew(i)) &&
    weightIds(i).some((w) => state.weights.has(w)) &&
    words.every((w) => [i.name, i.vendor, i.overview, ...tiers(i).map((t) => t.label), ...Object.values(i.specs ?? {})].join(' ').toLowerCase().includes(w)));
  const perSwitch = (i) => (i.price != null ? i.price / (i.pack || 1) : Infinity);
  const force = (i) => firstNumber(i.specs?.bottomOutForce) || Infinity;
  const by = {
    new: (a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)),
    price: (a, b) => perSwitch(a) - perSwitch(b),
    force: (a, b) => force(a) - force(b),
    rating: (a, b) => (b.rating?.value ?? 0) - (a.rating?.value ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0),
    name: (a, b) => a.name.localeCompare(b.name),
  }[state.sort] ?? (() => 0);
  list.sort(by);
  const grid = $('grid');
  grid.replaceChildren(...list.map(card));
  if (!list.length) {
    grid.replaceChildren(el('div', { class: 'empty' }, state.show === 'new' && !words.length
      ? `No tactile switches at these weights listed in the last ${NEW_DAYS} days. Choose All, or add a weight.`
      : 'Nothing matches.'));
  }
  for (const b of document.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', String(b.dataset.show === state.show));
  for (const b of document.querySelectorAll('[data-weight]')) b.setAttribute('aria-pressed', String(state.weights.has(b.dataset.weight)));
  const q = new URLSearchParams();
  if (state.show === 'all') q.set('show', 'all');
  if (state.q) q.set('q', state.q);
  if (state.sort !== 'new') q.set('sort', state.sort);
  if (state.stock) q.set('stock', '1');
  if (state.gone) q.set('gone', '1');
  const w = [...state.weights].sort().join(',');
  if (w !== [...PREFERRED].sort().join(',')) q.set('w', state.weights.size === ALL_WEIGHTS.length ? 'all' : w || 'none');
  if (params.get('theme')) q.set('theme', params.get('theme'));
  try { history.replaceState(null, '', q.size ? '?' + q : location.pathname); } catch { /* sandboxed */ }
  try { localStorage.setItem('mkplanner-weights', [...state.weights].join(',') || 'none'); } catch { /* storage unavailable */ }
}

function weightButtons(data) {
  const counts = {};
  for (const i of data.items) if (!i.gone) for (const w of weightIds(i)) counts[w] = (counts[w] ?? 0) + 1;
  $('weights').replaceChildren(...ALL_WEIGHTS.map((id) => {
    const label = id === 'unknown' ? 'Not listed' : TIERS.find((t) => t.id === id).label;
    const b = el('button', { type: 'button', 'data-weight': id,
      title: id === 'unknown' ? 'Listings that give no bottom-out force' : `${label} bottom-out force` },
    label, el('span', { class: 'n' }, String(counts[id] ?? 0)));
    b.addEventListener('click', () => { state.weights.has(id) ? state.weights.delete(id) : state.weights.add(id); render(data); });
    return b;
  }));
}

async function main() {
  let data;
  try {
    const res = await fetch('data/switches/unikeys-tactile.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch {
    $('summary').textContent = '';
    $('grid').replaceChildren(el('div', { class: 'empty' },
      'The switch list hasn’t been fetched yet. It fills in when the daily GitHub Action first runs ',
      '(Actions → UniKeys tactile switches → Run workflow), or locally with ', el('code', {}, 'npm run switches'), '.'));
    return;
  }
  fx = data.fx;
  const live = data.items.filter((i) => !i.gone);
  const fresh = live.filter(isNew).length;
  const liked = live.filter((i) => tiers(i).some((t) => PREFERRED.includes(t.id))).length;
  $('summary').textContent = `${live.length} tactile switches at UniKeys: ${fresh} listed in the last ${NEW_DAYS} days, ${liked} medium to heavy. List last changed ${fmtDate(data.checkedAt)}.`;
  $('fx').textContent = fx?.AUD
    ? `Prices are converted from UniKeys' US dollars at 1 USD = ${fx.AUD.toFixed(4)} AUD (${fx.source}, ${fmtDate(fx.date)}), so your card's charge will differ slightly.`
    : 'Prices in US dollars until the first exchange rate is fetched.';
  weightButtons(data);
  $('controls').hidden = false;
  $('q').value = state.q;
  $('sort').value = state.sort;
  $('stock').checked = state.stock;
  $('gone').checked = state.gone;
  $('q').addEventListener('input', (e) => { state.q = e.target.value; render(data); });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(data); });
  $('stock').addEventListener('change', (e) => { state.stock = e.target.checked; render(data); });
  $('gone').addEventListener('change', (e) => { state.gone = e.target.checked; render(data); });
  for (const b of document.querySelectorAll('[data-show]')) b.addEventListener('click', () => { state.show = b.dataset.show; render(data); });
  render(data);
}
main();
