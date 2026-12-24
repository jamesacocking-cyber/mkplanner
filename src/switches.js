// New Tactile Switches: renders data/switches/tactile.json (written by
// tools/update-tactile-switches.mjs) as one card per switch, with each shop's price and stock,
// and a bench to compare the switches' sound tests side by side (src/sound-bench.js).
import { TIERS, PREFERRED, tiersFor, forces } from './weights.js';
import { DATA_URL, NEW_DAYS, groupSwitches, groupKey, isNewGroup, perSwitchAud, toAud } from './switch-groups.js';
import { createBench } from './sound-bench.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const stored = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

// Weight tiers to show: ?w= wins, then the last choice on this device, then the preferred ones.
const ALL_WEIGHTS = [...TIERS.map((t) => t.id), 'unknown'];
function initialWeights() {
  const w = params.get('w') ?? stored('mkplanner-weights');
  const list = (w ?? '').split(',').filter((x) => ALL_WEIGHTS.includes(x));
  return new Set(w === 'all' ? ALL_WEIGHTS : list.length ? list : PREFERRED);
}

const state = {
  show: params.get('show') === 'all' ? 'all' : 'new',
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'new',
  stock: params.get('stock') === '1',
  gone: params.get('gone') === '1',
  sound: params.get('sound') === '1',
  weights: initialWeights(),
  shops: null, // Set of shop ids, filled once the data says which shops there are
};

const LABELS = {
  tactileForce: 'Tactile', actuationForce: 'Actuation', bottomOutForce: 'Bottom-out', preTravel: 'Pre-travel',
  totalTravel: 'Travel', stem: 'Stem', topHousing: 'Top', bottomHousing: 'Bottom', spring: 'Spring', pins: 'Pins',
};
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const fmtWhen = (d) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const SYMBOL = { AUD: 'A$', USD: 'US$', SGD: 'S$' };

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}

let data = null;
let groups = [];
const fx = () => data.fx;
const shopName = (id) => data.shops?.[id]?.name ?? id;
const aud = (n) => (n == null ? null : `A$${n.toFixed(2)}`);
const native = (o) => `${SYMBOL[o.currency] ?? o.currency + ' '}${o.price.toFixed(2)}`;

function stars(value) {
  const n = Math.round(value);
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

const tierCache = new Map();
const tiers = (g) => { if (!tierCache.has(g.key)) tierCache.set(g.key, tiersFor(g.specs)); return tierCache.get(g.key); };
const weightIds = (g) => { const t = tiers(g); return t.length ? t.map((x) => x.id) : ['unknown']; };

// The listings a card shows: the chosen shops, delisted ones only when asked for.
const offersOf = (g) => g.offers.filter((o) => state.shops.has(o.shop) && (state.gone || !o.gone));
const bestOffer = (g) => offersOf(g).filter((o) => !o.gone && o.price != null)
  .sort((a, b) => Number(b.available) - Number(a.available) || perSwitchAud(a, fx()) - perSwitchAud(b, fx()))[0] ?? null;
const stockQty = (g) => offersOf(g).filter((o) => o.available).reduce((s, o) => s + (o.stock?.qty ?? 0), 0);

// "4 left", "In stock", "Sold out" … and how it moved since the last change.
function stockCell(o) {
  const s = o.stock ?? { level: o.available ? 'in' : 'out', qty: null };
  let label;
  if (o.gone) label = 'Delisted';
  else if (s.level === 'out') label = 'Sold out';
  else if (s.level === 'preorder') label = 'Pre-order';
  else if (s.level === 'backorder') label = 'Backorder';
  else if (s.qty != null) label = `${s.qty} left`;
  else label = s.level === 'low' ? 'Low stock' : 'In stock';
  const cls = o.gone || s.level === 'out' ? 'out' : s.level === 'low' ? 'low' : s.level === 'in' ? 'in' : 'pre';
  const title = s.qty != null && o.pack && !o.gone && s.level !== 'out' ? `${s.qty} × ${o.pack}-packs: about ${s.qty * o.pack} switches` : null;
  const pill = el('span', { class: `stock ${cls}`, title }, label);
  // movement: the last two stock readings with a count
  const log = (o.stockLog ?? []).filter((x) => x.qty != null);
  let move = null;
  if (log.length >= 2) {
    const [a, b] = log.slice(-2);
    const d = b.qty - a.qty;
    if (d) move = el('span', { class: 'move ' + (d < 0 ? 'down' : 'up'), title: `${a.qty} on ${fmtWhen(a.at + ':00:00Z')}, ${b.qty} on ${fmtWhen(b.at + ':00:00Z')}` },
      `${d < 0 ? '▼' : '▲'} ${Math.abs(d)} since ${fmtShort(a.at + ':00:00Z')}`);
  }
  return [pill, move];
}

function stockTable(g) {
  const rows = offersOf(g).map((o) => {
    const each = perSwitchAud(o, fx());
    const price = o.price != null
      ? el('span', { title: o.currency !== 'AUD' ? `${native(o)} at the shop` : null },
        `${aud(toAud(o.price, o.currency, fx())) ?? native(o)}${o.pack ? ` / ${o.pack}` : ''}`,
        each != null && o.pack ? el('small', {}, ` (${aud(each)} ea)`) : null)
      : el('span', { class: 'muted' }, 'No price');
    return el('tr', { class: o.gone ? 'gone' : null },
      el('th', { scope: 'row' }, el('a', { href: o.url, target: '_blank', rel: 'noopener', title: o.title }, shopName(o.shop))),
      el('td', {}, price),
      el('td', { class: 'stk' }, stockCell(o)));
  });
  return el('table', { class: 'offers' },
    el('caption', { class: 'sr' }, `Price and stock at each shop`),
    el('tbody', {}, rows));
}

function card(g) {
  const chips = Object.entries(LABELS).filter(([k]) => g.specs?.[k]).map(([k, l]) => el('li', {}, el('b', {}, l + ' '), g.specs[k]));
  const best = bestOffer(g);
  const lead = best ?? offersOf(g)[0] ?? g.offers[0];
  // Shopify's CDN serves resized images with a _600x suffix; fall back to the original.
  const shopify = /cdn\.shopify\.com|\/cdn\/shop\//.test(g.image ?? '');
  const img = g.image ? el('img', { src: shopify ? g.image.replace(/(\.\w+)(\?|$)/, '_600x$1$2') : g.image, alt: g.name, loading: 'lazy' }) : el('span', {}, 'No photo');
  if (g.image) {
    img.addEventListener('error', () => {
      if (img.src !== g.image) img.src = g.image;
      else img.replaceWith(el('span', {}, 'Photo unavailable'));
    });
  }
  const t = tiers(g);
  const weight = t.length
    ? el('div', { class: 'weights' }, t.map((x) => el('span', { class: 'weight' + (PREFERRED.includes(x.id) ? ' pref' : '') }, x.label)))
    : null;
  const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${g.name} switch ${q}`)}`;
  // each video: Compare puts it on the bench at the top of the page; ↗ opens it on YouTube
  const seen = {};
  const media = [
    ...(g.videos ?? []).map((v) => {
      const base = (v.kind === 'sound' ? 'Sound test' : 'Video review') + (onNeo65(v) ? ' on a Neo65' : '');
      const n = (seen[base] = (seen[base] ?? 0) + 1);
      const label = n > 1 ? `${base} ${n}` : base;
      const on = bench?.has(v.id);
      const cmp = el('button', { type: 'button', class: 'vbtn' + (v.kind === 'sound' ? ' sound' : ''), 'data-vid': v.id, 'aria-pressed': String(!!on),
        title: `${on ? 'Take off' : 'Put on'} the comparison bench${v.label ? `: ${v.label}` : ''}` }, (on ? '✓ ' : '+ ') + label);
      cmp.addEventListener('click', () => { if (bench.toggle(v.id) && bench.has(v.id) && bench.ids.length === 1) $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      return el('span', { class: 'vpair' }, cmp,
        el('a', { class: 'yt', href: `https://www.youtube.com/watch?v=${v.id}`, target: '_blank', rel: 'noopener', title: 'Open on YouTube', 'aria-label': `Open ${label} on YouTube` }, '↗'));
    }),
    g.writeup && el('a', { href: g.writeup.url, target: '_blank', rel: 'noopener', title: g.writeup.title }, '✎ UniKeys review'),
  ].filter(Boolean);
  if (!(g.videos ?? []).some((v) => v.kind === 'sound')) {
    media.push(el('a', { class: 'search', href: yt('sound test'), target: '_blank', rel: 'noopener' }, 'Search YouTube for sound tests'));
  }
  const live = offersOf(g).filter((o) => !o.gone);
  const inStock = live.filter((o) => o.available).length;
  const bestEach = best && perSwitchAud(best, fx());
  const ratingTitle = g.rating && `${g.rating.value.toFixed(1)} out of 5 from ${g.rating.count} review${g.rating.count === 1 ? '' : 's'}${g.rating.shops > 1 ? ` at ${g.rating.shops} shops` : ` at ${shopName(g.offers.find((o) => o.rating?.count)?.shop)}`}`;

  return el('article', { class: 'sw' + (g.gone ? ' gone' : '') },
    el('a', { class: 'pic', href: lead.url, target: '_blank', rel: 'noopener', tabindex: '-1' }, img),
    el('div', { class: 'body' },
      el('div', { class: 'meta' },
        isNewGroup(g) && el('span', { class: 'badge new' }, 'New'),
        g.gone ? el('span', { class: 'badge gone' }, 'Delisted') : !inStock && el('span', { class: 'badge out' }, 'Sold out'),
        g.vendor && el('span', {}, g.vendor),
        g.listedAt && el('span', {}, 'Listed ' + fmtDate(g.listedAt)),
      ),
      el('h2', {}, g.name),
      weight,
      el('div', { class: 'meta' },
        bestEach != null && el('span', {}, `From ${aud(bestEach)} a switch${best.available ? '' : ' (sold out)'}`),
        el('span', {}, `${inStock} of ${live.length} shop${live.length === 1 ? '' : 's'} in stock`),
        g.rating && el('span', { class: 'rating', title: ratingTitle },
          el('span', { class: 'stars', 'aria-hidden': 'true' }, stars(g.rating.value)), ` ${g.rating.value.toFixed(1)} (${g.rating.count})`),
      ),
      el('p', { class: 'overview' }, g.overview),
      chips.length > 0 && el('ul', { class: 'chips' }, chips),
      media.length > 0 && el('div', { class: 'media' }, media),
      stockTable(g),
    ),
  );
}

function visible(g) {
  const offers = offersOf(g);
  if (!offers.length) return false;
  if (!state.gone && g.gone) return false;
  if (state.stock && !offers.some((o) => o.available)) return false;
  if (state.sound && !(g.videos ?? []).some((v) => v.kind === 'sound')) return false;
  if (state.show === 'new' && !isNewGroup(g)) return false;
  return weightIds(g).some((w) => state.weights.has(w));
}

function render() {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = groups.filter((g) => visible(g) &&
    words.every((w) => [g.name, g.vendor, g.overview, ...g.offers.map((o) => `${o.title} ${shopName(o.shop)}`), ...tiers(g).map((t) => t.label), ...Object.values(g.specs ?? {})].join(' ').toLowerCase().includes(w)));
  const each = (g) => { const b = bestOffer(g); return b ? perSwitchAud(b, fx()) ?? Infinity : Infinity; };
  // a switch sold in several weights sorts by its lightest going up, its heaviest coming down;
  // switches with no bottom-out force go last either way
  const fs = (g) => forces(g.specs?.bottomOutForce);
  const light = (g) => (fs(g).length ? Math.min(...fs(g)) : Infinity);
  const heavy = (g) => (fs(g).length ? Math.max(...fs(g)) : -Infinity);
  const by = {
    new: (a, b) => String(b.listedAt ?? '').localeCompare(String(a.listedAt ?? '')) || a.name.localeCompare(b.name),
    price: (a, b) => each(a) - each(b),
    stock: (a, b) => stockQty(b) - stockQty(a) || offersOf(b).filter((o) => o.available).length - offersOf(a).filter((o) => o.available).length,
    force: (a, b) => light(a) - light(b) || a.name.localeCompare(b.name),
    heavy: (a, b) => heavy(b) - heavy(a) || a.name.localeCompare(b.name),
    rating: (a, b) => (b.rating?.value ?? 0) - (a.rating?.value ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0),
    name: (a, b) => a.name.localeCompare(b.name),
  }[state.sort] ?? (() => 0);
  list.sort(by);
  const grid = $('grid');
  grid.replaceChildren(...list.map(card));
  if (!list.length) {
    grid.replaceChildren(el('div', { class: 'empty' }, state.show === 'new' && !words.length
      ? `No tactile switches at these weights and shops listed in the last ${NEW_DAYS} days. Choose All, or add a weight or shop.`
      : 'Nothing matches.'));
  }
  for (const b of document.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', String(b.dataset.show === state.show));
  for (const b of document.querySelectorAll('[data-weight]')) b.setAttribute('aria-pressed', String(state.weights.has(b.dataset.weight)));
  for (const b of document.querySelectorAll('[data-shop]')) b.setAttribute('aria-pressed', String(state.shops.has(b.dataset.shop)));
  saveUrl();
}

function saveUrl() {
  const q = new URLSearchParams();
  if (state.show === 'all') q.set('show', 'all');
  if (state.q) q.set('q', state.q);
  if (state.sort !== 'new') q.set('sort', state.sort);
  if (state.stock) q.set('stock', '1');
  if (state.gone) q.set('gone', '1');
  if (state.sound) q.set('sound', '1');
  const w = [...state.weights].sort().join(',');
  if (w !== [...PREFERRED].sort().join(',')) q.set('w', state.weights.size === ALL_WEIGHTS.length ? 'all' : w || 'none');
  const allShops = Object.keys(data.shops ?? {});
  if (state.shops.size !== allShops.length) q.set('shops', [...state.shops].join(',') || 'none');
  if (bench?.ids.length) q.set('v', bench.ids.join(','));
  if (params.get('theme')) q.set('theme', params.get('theme'));
  try { history.replaceState(null, '', q.size ? '?' + String(q).replace(/%2C/g, ',') : location.pathname); } catch { /* sandboxed */ }
  store('mkplanner-weights', [...state.weights].join(',') || 'none');
  store('mkplanner-switch-shops', state.shops.size === allShops.length ? 'all' : [...state.shops].join(',') || 'none');
}

function weightButtons() {
  const counts = {};
  for (const g of groups) if (!g.gone) for (const w of weightIds(g)) counts[w] = (counts[w] ?? 0) + 1;
  $('weights').replaceChildren(...ALL_WEIGHTS.map((id) => {
    const label = id === 'unknown' ? 'Not listed' : TIERS.find((t) => t.id === id).label;
    const b = el('button', { type: 'button', 'data-weight': id,
      title: id === 'unknown' ? 'Listings that give no bottom-out force' : `${label} bottom-out force` },
    label, el('span', { class: 'n' }, String(counts[id] ?? 0)));
    b.addEventListener('click', () => { state.weights.has(id) ? state.weights.delete(id) : state.weights.add(id); render(); });
    return b;
  }));
}

function shopButtons() {
  const ids = Object.keys(data.shops ?? {});
  $('shops').replaceChildren(...ids.map((id) => {
    const s = data.shops[id];
    const n = data.items.filter((i) => i.shop === id && !i.gone).length;
    const b = el('button', { type: 'button', 'data-shop': id,
      title: s.ok == null ? `${s.name}: not checked yet` : s.ok === false ? `${s.name} couldn't be read on the last check${s.error ? ` (${s.error})` : ''}; showing its earlier listings` : `${s.name} (${s.country}, prices in ${s.currency})` },
    s.name, s.ok === false ? ' ⚠' : null, el('span', { class: 'n' }, String(n)));
    b.addEventListener('click', () => { state.shops.has(id) ? state.shops.delete(id) : state.shops.add(id); render(); });
    return b;
  }));
}

function initialShops() {
  const ids = Object.keys(data.shops ?? {});
  const s = params.get('shops') ?? stored('mkplanner-switch-shops');
  if (!s || s === 'all') return new Set(ids);
  const list = s.split(',').filter((x) => ids.includes(x));
  return new Set(s === 'none' ? [] : list.length ? list : ids);
}

function shopStatus() {
  const parts = Object.values(data.shops ?? {}).map((s) => s.ok === false
    ? `${s.name} couldn't be read on the last check (${s.error ?? 'unknown error'}), so its listings are from ${s.checkedAt ? fmtWhen(s.checkedAt) : 'an earlier check'}.`
    : null).filter(Boolean);
  const rates = data.fx?.rates;
  const names = { USD: 'US dollars', SGD: 'Singapore dollars' };
  const foreign = Object.values(data.shops ?? {}).filter((s) => s.currency !== 'AUD').map((s) => `${s.name} (${names[s.currency] ?? s.currency})`);
  const fxText = rates
    ? `Prices are in Australian dollars, as the shops charge Australians. ${foreign.length ? `${new Intl.ListFormat('en-AU').format(foreign)} ${foreign.length > 1 ? 'are' : 'is'} converted at 1 USD = ${rates.USD.toFixed(4)} AUD${rates.SGD ? ` and 1 SGD = ${rates.SGD.toFixed(4)} AUD` : ''} (${data.fx.source}, ${fmtDate(data.fx.date)}), so a card charge will differ slightly. Hover a price to see the shop's own.` : ''}`
    : 'Foreign prices are shown in their own currency until the first exchange rate is fetched.';
  $('fx').textContent = [fxText, ...parts].join(' ');
}

// ---------- sound tests ----------

let bench = null;
let benchInView = false;
// Shop captions are often marketing snippets: keep one as a title only when it describes the video.
const usefulLabel = (l) => (l && /sound test|review|typing|neo\s?65|tested by/i.test(l) ? l.replace(/^●\s*/, '').trim() : null);
const onNeo65 = (v) => /neo\s?65/i.test(`${v.label ?? ''} ${v.title ?? ''} ${v.board ?? ''}`);

// Hand-picked videos (data/switches/videos.json) join the card of the switch they name.
async function addExtraVideos() {
  let extra = [];
  try { extra = (await (await fetch('data/switches/videos.json', { cache: 'no-cache' })).json()).videos ?? []; } catch { /* none */ }
  for (const x of extra) {
    const k = groupKey({ name: x.switch });
    const g = groups.find((g) => g.offers.some((o) => groupKey(o) === k));
    if (g && !g.videos.some((v) => v.id === x.id)) g.videos.push({ id: x.id, kind: x.kind, label: x.title, board: x.board });
  }
}

function videoInfo(id) {
  for (const g of groups) {
    const v = g.videos?.find((x) => x.id === id);
    if (v) {
      return { source: g.name, title: usefulLabel(v.label) ?? `${g.name} ${v.kind === 'sound' ? 'sound test' : 'video review'}`,
        detail: [onNeo65(v) && 'On a Neo65', g.specs?.bottomOutForce && `${g.specs.bottomOutForce} bottom-out`].filter(Boolean).join(' · ') || null };
    }
  }
  return { source: 'YouTube', title: 'YouTube video', detail: null };
}

function benchPill() {
  const n = bench?.ids.length ?? 0;
  $('tobench').hidden = !n || benchInView;
  $('tobench').textContent = `🔊 Bench (${n}) ↑`;
}

function benchChanged() {
  for (const b of document.querySelectorAll('[data-vid]')) {
    const on = bench.has(b.dataset.vid);
    b.setAttribute('aria-pressed', String(on));
    b.textContent = (on ? '✓ ' : '+ ') + b.textContent.slice(2);
  }
  benchPill();
  if (state.shops) saveUrl();
}

async function main() {
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch {
    $('summary').textContent = '';
    $('grid').replaceChildren(el('div', { class: 'empty' },
      'The switch list hasn’t been fetched yet. It fills in when the GitHub Action first runs ',
      '(Actions → Tactile switches → Run workflow), or locally with ', el('code', {}, 'npm run switches'), '.'));
    return;
  }
  groups = groupSwitches(data);
  await addExtraVideos();
  bench = createBench({ ids: (params.get('v') ?? '').split(','), info: videoInfo, onChange: benchChanged });
  state.shops = initialShops();
  const live = groups.filter((g) => !g.gone);
  const fresh = live.filter((g) => isNewGroup(g)).length;
  const liked = live.filter((g) => tiers(g).some((t) => PREFERRED.includes(t.id))).length;
  const shopCount = new Set(data.items.filter((i) => !i.gone).map((i) => i.shop)).size;
  $('summary').textContent = `${live.length} tactile switches across ${shopCount} shop${shopCount === 1 ? '' : 's'}: ${fresh} listed in the last ${NEW_DAYS} days, ${liked} medium to heavy. Prices and stock last checked ${fmtWhen(data.checkedAt)}.`;
  shopStatus();
  weightButtons();
  shopButtons();
  $('controls').hidden = false;
  $('q').value = state.q;
  $('sort').value = state.sort;
  $('stock').checked = state.stock;
  $('gone').checked = state.gone;
  $('sound').checked = state.sound;
  $('q').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
  $('stock').addEventListener('change', (e) => { state.stock = e.target.checked; render(); });
  $('gone').addEventListener('change', (e) => { state.gone = e.target.checked; render(); });
  $('sound').addEventListener('change', (e) => { state.sound = e.target.checked; render(); });
  $('tobench').addEventListener('click', () => $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  new IntersectionObserver(([e]) => { benchInView = e.isIntersecting; benchPill(); }).observe($('bench'));
  for (const b of document.querySelectorAll('[data-show]')) b.addEventListener('click', () => { state.show = b.dataset.show; render(); });
  render();
}
main().finally(() => document.querySelector('.filling')?.classList.remove('filling'));
