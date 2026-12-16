// Renders data/switches/unikeys-tactile.json (written by tools/update-unikeys-tactile.mjs).
const NEW_DAYS = 45;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const state = {
  show: params.get('show') === 'all' ? 'all' : 'new',
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'new',
  stock: params.get('stock') === '1',
  gone: params.get('gone') === '1',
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

function card(i) {
  const each = i.price != null && i.pack ? i.price / i.pack : null;
  const priceText = i.price != null ? `$${i.price.toFixed(2)}${i.pack ? ` for ${i.pack} ($${each.toFixed(2)} each)` : ''}` : null;
  const chips = Object.entries(LABELS).filter(([k]) => i.specs?.[k]).map(([k, l]) => el('li', {}, el('b', {}, l + ' '), i.specs[k]));
  // Shopify's CDN serves resized images with a _600x suffix; fall back to the original.
  const img = i.image ? el('img', { src: i.image.replace(/(\.\w+)(\?|$)/, '_600x$1$2'), alt: i.name, loading: 'lazy' }) : el('span', {}, 'No photo');
  if (i.image) {
    img.addEventListener('error', () => {
      if (img.src !== i.image) img.src = i.image;
      else img.replaceWith(el('span', {}, 'Photo unavailable'));
    });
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
      priceText && el('div', { class: 'meta' }, priceText),
      el('p', { class: 'overview' }, i.overview),
      chips.length > 0 && el('ul', { class: 'chips' }, chips),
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
    words.every((w) => [i.name, i.vendor, i.overview, ...Object.values(i.specs ?? {})].join(' ').toLowerCase().includes(w)));
  const perSwitch = (i) => (i.price != null ? i.price / (i.pack || 1) : Infinity);
  const force = (i) => firstNumber(i.specs?.bottomOutForce) || Infinity;
  const by = {
    new: (a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)),
    price: (a, b) => perSwitch(a) - perSwitch(b),
    force: (a, b) => force(a) - force(b),
    name: (a, b) => a.name.localeCompare(b.name),
  }[state.sort] ?? (() => 0);
  list.sort(by);
  const grid = $('grid');
  grid.replaceChildren(...list.map(card));
  if (!list.length) {
    grid.replaceChildren(el('div', { class: 'empty' }, state.show === 'new' && !words.length
      ? `No tactile switches listed in the last ${NEW_DAYS} days. Choose All to see the whole range.`
      : 'Nothing matches.'));
  }
  for (const b of document.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', String(b.dataset.show === state.show));
  const q = new URLSearchParams();
  if (state.show === 'all') q.set('show', 'all');
  if (state.q) q.set('q', state.q);
  if (state.sort !== 'new') q.set('sort', state.sort);
  if (state.stock) q.set('stock', '1');
  if (state.gone) q.set('gone', '1');
  if (params.get('theme')) q.set('theme', params.get('theme'));
  try { history.replaceState(null, '', q.size ? '?' + q : location.pathname); } catch { /* sandboxed */ }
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
  const live = data.items.filter((i) => !i.gone);
  const fresh = live.filter(isNew).length;
  $('summary').textContent = `${live.length} tactile switches at UniKeys, ${fresh} listed in the last ${NEW_DAYS} days. List last changed ${fmtDate(data.checkedAt)}.`;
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
