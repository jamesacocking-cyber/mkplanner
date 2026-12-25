// New Tactile Switches: lists data/switches/tactile.json (written by tools/update-tactile-switches.mjs)
// one switch to a row, the new ones first. The chosen switch's photo, shops, specs and videos are
// beside the list, and a bench compares the switches' sound tests side by side (src/sound-bench.js).
import { TIERS, PREFERRED, tiersFor, forces } from './weights.js';
import { DATA_URL, NEW_DAYS, byOffer, groupSwitches, groupKey, isExcludedBrand, isNewGroup, perSwitchAud, toAud } from './switch-groups.js';
import { createBench, MAX } from './sound-bench.js';
import { arrowKeys, beside, el, filterButton, mark, menu, panel, picture, stats } from './page.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const stored = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

// Weights to show: ?w= wins, then the last choice on this device, then the preferred ones.
const ALL_WEIGHTS = [...TIERS.map((t) => t.id), 'unknown'];
function initialWeights() {
  const w = params.get('w') ?? stored('mkplanner-weights');
  const list = (w ?? '').split(',').filter((x) => ALL_WEIGHTS.includes(x));
  return new Set(w === 'all' ? ALL_WEIGHTS : list.length ? list : PREFERRED);
}
const same = (set, list) => set.size === list.length && list.every((x) => set.has(x));

const state = {
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'new',
  stock: params.get('stock') === '1',
  gone: params.get('gone') === '1',
  sound: params.get('sound') === '1',
  weights: initialWeights(),
  shops: null, // Set of shop ids, filled once the data says which shops there are
};

const SPECS = {
  tactileForce: 'Tactile', actuationForce: 'Actuation', bottomOutForce: 'Bottom-out', preTravel: 'Pre-travel',
  totalTravel: 'Travel', stem: 'Stem', topHousing: 'Top', bottomHousing: 'Bottom', spring: 'Spring', pins: 'Pins',
};
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const fmtWhen = (d) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const SYMBOL = { AUD: 'A$', USD: 'US$', SGD: 'S$' };

let data = null;
let groups = [];
const fx = () => data.fx;
const shopName = (id) => data.shops?.[id]?.name ?? id;
const aud = (n) => (n == null ? null : `A$${n.toFixed(2)}`);
const native = (o) => `${SYMBOL[o.currency] ?? o.currency + ' '}${o.price.toFixed(2)}`;
const plural = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`;

const tierCache = new Map();
const tiers = (g) => { if (!tierCache.has(g.key)) tierCache.set(g.key, tiersFor(g.specs)); return tierCache.get(g.key); };
const weightIds = (g) => { const t = tiers(g); return t.length ? t.map((x) => x.id) : ['unknown']; };
const liked = (g) => tiers(g).some((t) => PREFERRED.includes(t.id));

// The listings that count: the chosen shops, delisted ones only when asked for.
const offersOf = (g) => g.offers.filter((o) => state.shops.has(o.shop) && (state.gone || !o.gone));
const onSale = (g) => offersOf(g).filter((o) => !o.gone);
const bestOffer = (g) => onSale(g).filter((o) => o.price != null).sort(byOffer(fx()))[0] ?? null;
const bestEach = (g) => { const b = bestOffer(g); return b && perSwitchAud(b, fx()); };
const stockQty = (g) => offersOf(g).filter((o) => o.available).reduce((s, o) => s + (o.stock?.qty ?? 0), 0);
const sounds = (g) => (g.videos ?? []).filter((v) => v.kind === 'sound');

// "62 g", "55 / 62 g" or "48–58 g", and "3.5 mm": a row's short forms of the specs
function bottomOut(g) {
  const f = [...new Set(forces(g.specs?.bottomOutForce))].sort((a, b) => a - b);
  return f.length ? `${f.length > 2 ? `${f[0]}–${f.at(-1)}` : f.join(' / ')} g` : null;
}
function travel(g) {
  const mm = /\d+(\.\d+)?/.exec(g.specs?.totalTravel ?? '');
  return mm && `${Number(mm[0]).toFixed(1)} mm`;
}
const dot = (g) => el('span', { class: `dot${liked(g) ? ' pref' : ''}`, title: liked(g) ? 'One of your weights' : null });

// One switch in the list. Its name is the button that shows the details.
function row(g) {
  const offers = onSale(g);
  const inStock = offers.filter((o) => o.available).length;
  const each = aud(bestEach(g)) ?? '–';
  const sound = sounds(g);
  const open = el('button', { type: 'button', class: 'pg-open', title: g.name }, g.name);
  open.addEventListener('click', () => show(g, true));
  const compare = sound.length > 0 && el('button', { type: 'button', class: 'pg-chip', 'data-vid': sound[0].id, 'aria-pressed': String(!!bench?.has(sound[0].id)),
    'aria-label': `Compare the sound of ${g.name}`, title: 'Put its sound test on the comparison bench' }, '▶');
  if (compare) compare.addEventListener('click', () => toBench(sound[0].id));
  return el('article', { class: 'pg-row sw-row', 'data-id': g.key },
    picture(g.image, 'pg-pic', { width: 160 }),
    el('div', { class: 'sw-name' }, el('h3', {}, open),
      el('p', { class: 'pg-sub pg-cut pg-wide' }, [g.vendor, isNewGroup(g) && g.listedAt && `listed ${fmtShort(g.listedAt)}`].filter(Boolean).join(' · ')),
      el('p', { class: 'sw-facts pg-cut pg-phone' }, dot(g), [bottomOut(g) ?? 'Weight not listed', travel(g), g.rating && `★ ${g.rating.value.toFixed(1)}`, sound.length && '▶ sound'].filter(Boolean).join(' · '))),
    el('div', { class: 'pg-wide' }, el('p', { class: 'sw-weight' }, dot(g), bottomOut(g) ?? '–'), el('p', { class: 'pg-sub' }, travel(g))),
    el('p', { class: 'sw-each' }, each),
    el('p', { class: `sw-stock ${inStock ? 'in' : 'out'}` }, g.gone ? 'Delisted' : !inStock ? 'Sold out' : [`${inStock} `, el('span', { class: 'pg-wide' }, `of ${offers.length} `), offers.length === 1 || inStock === 1 ? 'shop' : 'shops']),
    el('p', { class: 'sw-rating pg-wide', title: g.rating && plural(g.rating.count, 'review') }, g.rating ? [`★ ${g.rating.value.toFixed(1)} `, el('span', { class: 'pg-sub' }, String(g.rating.count))] : '–'),
    el('div', { class: 'sw-sound pg-wide' }, compare));
}

// The column headings sort the list; a second press turns the weight round, or goes back to newest first.
const COLUMNS = [['name', 'Switch', '↓'], ['heavy', 'Bottom-out', '↓'], ['price', 'Each', '↑'], ['stock', 'In stock', '↓'], ['rating', 'Rating', '↓']];
function columns() {
  return el('div', { class: 'sw-cols pg-wide', role: 'group', 'aria-label': 'Sort by' }, el('span'),
    COLUMNS.map(([id, label, arrow]) => {
      const on = state.sort === id || (id === 'heavy' && state.sort === 'force');
      const b = el('button', { type: 'button', 'aria-pressed': String(on) }, label, on && ` ${state.sort === 'force' ? '↑' : arrow}`);
      b.addEventListener('click', () => { state.sort = !on ? id : state.sort === 'heavy' ? 'force' : 'new'; $('sort').value = state.sort; render(); });
      return b;
    }), el('span', {}, 'Sound'));
}

// "4 left", "In stock", "Sold out" … and how it moved since the last change.
function stockCell(o) {
  const s = o.stock ?? { level: o.available ? 'in' : 'out', qty: null };
  const label = o.gone ? 'Delisted' : { out: 'Sold out', preorder: 'Pre-order', backorder: 'Backorder' }[s.level]
    ?? (s.qty != null ? `${s.qty} left` : s.level === 'low' ? 'Low stock' : 'In stock');
  const cls = o.gone || s.level === 'out' ? 'out' : s.level === 'low' ? 'low' : s.level === 'in' ? 'in' : 'pre';
  const title = s.qty != null && o.pack && !o.gone && s.level !== 'out' ? `${s.qty} × ${o.pack}-packs: about ${s.qty * o.pack} switches` : null;
  // movement: the last two stock readings with a count
  const [a, b] = (o.stockLog ?? []).filter((x) => x.qty != null).slice(-2);
  const moved = b ? b.qty - a.qty : 0;
  const at = (x) => `${x.at}:00:00Z`;
  return [el('span', { class: `stock ${cls}`, title }, label),
    moved !== 0 && el('span', { class: `move ${moved < 0 ? 'down' : 'up'}`, title: `${a.qty} on ${fmtWhen(at(a))}, ${b.qty} on ${fmtWhen(at(b))}` },
      `${moved < 0 ? '▼' : '▲'} ${Math.abs(moved)} since ${fmtShort(at(a))}`)];
}

function shopTable(offers) {
  return el('table', { class: 'pg-table' }, el('caption', { class: 'sr' }, 'Price and stock at each shop'),
    el('tbody', {}, offers.map((o) => {
      const each = perSwitchAud(o, fx());
      return el('tr', { class: o.gone ? 'gone' : null },
        el('td', {}, el('a', { href: o.url, target: '_blank', rel: 'noopener', title: o.title }, shopName(o.shop))),
        el('td', { class: 't' }, stockCell(o)),
        el('td', {}, o.price == null ? el('span', { class: 't' }, 'No price')
          : el('span', { title: o.currency !== 'AUD' ? `${native(o)} at the shop` : null }, `${aud(toAud(o.price, o.currency, fx())) ?? native(o)}${o.pack ? ` / ${o.pack}` : ''}`),
          each != null && o.pack > 1 && el('span', { class: 't each' }, `${aud(each)} each`)));
    })));
}

// The overview opens with the specs in words, which the details already list: this is what follows them.
function listingWords(g) {
  const s = g.specs ?? {};
  let text = g.overview ?? '';
  if (s.tactileForce || s.actuationForce || s.bottomOutForce || s.preTravel || s.totalTravel) text = text.replace(/^.*?(tactile peak|actuation|bottom-out|travel)\.( |$)/, '');
  if (s.stem || s.topHousing || s.spring || s.pins) text = text.replace(/^.*?(stem|housing|spring|-pin)\.( |$)/, '');
  return { lubed: /^Factory lubed\./.test(text), text: text.replace(/^Factory lubed\.\s*/, '') };
}

// A video's Compare button (on or off the bench) with a link to it on YouTube.
function videoButtons(g) {
  const seen = {};
  return (g.videos ?? []).map((v) => {
    const kind = (v.kind === 'sound' ? 'Sound test' : 'Video review') + (onNeo65(v) ? ' on a Neo65' : '');
    const n = (seen[kind] = (seen[kind] ?? 0) + 1);
    const label = n > 1 ? `${kind} ${n}` : kind;
    const b = el('button', { type: 'button', class: `vbtn${v.kind === 'sound' ? ' sound' : ''}`, 'data-vid': v.id, title: `Put it on the comparison bench${v.label ? `: ${v.label}` : ''}` }, el('span', { class: 'sign' }), ` ${label}`);
    b.addEventListener('click', () => toBench(v.id));
    return el('span', { class: 'vpair' }, b,
      el('a', { class: 'yt', href: `https://www.youtube.com/watch?v=${v.id}`, target: '_blank', rel: 'noopener', title: 'Open on YouTube', 'aria-label': `Open ${label} on YouTube` }, '↗'));
  });
}

// Everything known about one switch, for the details.
function detail(g) {
  const offers = offersOf(g).sort((a, b) => !!a.gone - !!b.gone || byOffer(fx())(a, b));
  const best = bestOffer(g);
  const lead = best ?? offers[0] ?? g.offers[0];
  const sound = sounds(g);
  const videos = videoButtons(g);
  const { lubed, text } = listingWords(g);
  const specs = Object.entries(SPECS).filter(([k]) => g.specs?.[k]).map(([k, label]) => [label, g.specs[k]]);
  if (lubed) specs.push(['Lube', 'Factory lubed']);
  const compare = sound.length > 0 && el('button', { type: 'button', class: 'pg-chip big wide', 'data-sounds': sound.map((v) => v.id).join(' ') });
  if (compare) compare.addEventListener('click', () => compareAll(sound.map((v) => v.id)));
  return [
    el('a', { class: 'sw-pic', href: lead.url, target: '_blank', rel: 'noopener', tabindex: '-1' }, picture(g.image, 'pg-hero', { alt: g.name, width: 900, text: g.image ? 'Photo unavailable' : 'No photo' })),
    el('div', { class: 'pg-in' },
      el('div', { class: 'pg-meta' },
        isNewGroup(g) && el('span', { class: 'badge new' }, 'New'),
        g.gone ? el('span', { class: 'badge gone' }, 'Delisted') : !offers.some((o) => o.available) && el('span', { class: 'badge out' }, 'Sold out'),
        tiers(g).map((t) => el('span', { class: `weight${PREFERRED.includes(t.id) ? ' pref' : ''}` }, t.label)),
        g.rating && el('span', { title: g.rating.shops > 1 ? `At ${g.rating.shops} shops` : `At ${shopName(g.offers.find((o) => o.rating?.count)?.shop)}` },
          `★ ${g.rating.value.toFixed(1)} from ${plural(g.rating.count, 'review')}`)),
      el('h2', {}, g.name),
      best && bestEach(g) != null && el('p', {}, el('span', { class: 'pg-big' }, aud(bestEach(g))), el('span', { class: 'pg-sub' }, ` a switch at ${shopName(best.shop)}${best.available ? '' : ', sold out'}`)),
      shopTable(offers),
      specs.length > 0 && el('dl', { class: 'sw-spec' }, specs.map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value)))),
      text && el('p', { class: 'pg-note' }, text),
      videos.length > 0 && el('details', { class: 'pg-more' }, el('summary', {}, `${plural(videos.length, 'video')} to pick from`), el('div', { class: 'sw-videos' }, videos)),
      el('p', { class: 'pg-sub' }, [g.vendor && `By ${g.vendor}`, g.listedAt && `listed ${fmtDate(g.listedAt)}`].filter(Boolean).join(' · ')),
      (g.writeup || !sound.length) && el('p', { class: 'sw-links' },
        g.writeup && el('a', { href: g.writeup.url, target: '_blank', rel: 'noopener', title: g.writeup.title }, 'UniKeys review ↗'),
        !sound.length && el('a', { href: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${g.name} switch sound test`)}`, target: '_blank', rel: 'noopener' }, 'Search YouTube for sound tests ↗')),
      el('div', { class: 'pg-acts' }, compare,
        el('a', { class: 'pg-chip big dark wide', href: lead.url, target: '_blank', rel: 'noopener' }, `Open ${shopName(lead.shop)} ↗`))),
  ];
}

let details = null;
let shown = null; // the switch in the details
function show(g, open = false) {
  shown = g.key;
  mark($('grid'), g.key);
  details.content.replaceChildren(...detail(g));
  drawSounds();
  if (open && !beside.matches) details.open();
}

const SORTED = { new: 'newest first', price: 'cheapest first', stock: 'most stock first', heavy: 'heaviest first', force: 'lightest first', rating: 'best rated first', name: 'by name' };
function order() {
  const each = (g) => bestEach(g) ?? Infinity;
  // a switch sold in several weights sorts by its lightest going up, its heaviest coming down;
  // switches with no bottom-out force go last either way
  const fs = (g) => forces(g.specs?.bottomOutForce);
  const light = (g) => (fs(g).length ? Math.min(...fs(g)) : Infinity);
  const heavy = (g) => (fs(g).length ? Math.max(...fs(g)) : -Infinity);
  const name = (a, b) => a.name.localeCompare(b.name);
  return {
    new: (a, b) => String(b.listedAt ?? '').localeCompare(String(a.listedAt ?? '')) || name(a, b),
    price: (a, b) => each(a) - each(b),
    stock: (a, b) => stockQty(b) - stockQty(a) || offersOf(b).filter((o) => o.available).length - offersOf(a).filter((o) => o.available).length,
    force: (a, b) => light(a) - light(b) || name(a, b),
    heavy: (a, b) => heavy(b) - heavy(a) || name(a, b),
    rating: (a, b) => (b.rating?.value ?? 0) - (a.rating?.value ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0),
    name,
  }[state.sort] ?? (() => 0);
}

function render() {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (g) => [g.name, g.vendor, g.overview, ...g.offers.map((o) => `${o.title} ${shopName(o.shop)}`), ...tiers(g).map((t) => t.label), ...Object.values(g.specs ?? {})].join(' ').toLowerCase();
  const list = groups.filter((g) => {
    const offers = offersOf(g);
    return offers.length > 0 && (state.gone || !g.gone) && (!state.stock || offers.some((o) => o.available)) && (!state.sound || sounds(g).length > 0)
      && words.every((w) => hay(g).includes(w));
  }).sort(order());
  // new switches show whatever their weight; a search also looks past the chosen weights
  const chosen = (g) => weightIds(g).some((w) => state.weights.has(w));
  const older = list.filter((g) => !g.gone && !isNewGroup(g));
  const mine = same(state.weights, PREFERRED);
  const every = state.weights.size === ALL_WEIGHTS.length;
  const sections = [
    ['New', `last ${NEW_DAYS} days, any weight`, list.filter((g) => !g.gone && isNewGroup(g))],
    [mine ? 'At your weights' : every ? 'The rest' : 'At these weights', SORTED[state.sort], older.filter(chosen)],
    ['At other weights', 'also match your search', words.length ? older.filter((g) => !chosen(g)) : []],
    ['Delisted', 'no longer sold', list.filter((g) => g.gone && (chosen(g) || words.length))],
  ].filter(([, , items]) => items.length);
  const all = sections.flatMap(([, , items]) => items);
  $('grid').replaceChildren(...(all.length ? sections.flatMap(([title, note, items], n) => [
    el('h2', { class: 'pg-group' }, title, el('small', {}, `${items.length} · ${note}`)),
    n === 0 && columns(),
    el('div', { class: 'pg-rows' }, items.map(row)),
  ]).filter(Boolean) : [el('div', { class: 'empty' }, 'Nothing matches. Try another weight or shop, or turn a filter off.')]));
  $('side').hidden = !all.length;
  if (all.length && !details.sheet.open) show(all.find((g) => g.key === shown) ?? all[0]);

  const names = TIERS.filter((t) => state.weights.has(t.id)).map((t) => t.label);
  $('weight').replaceChildren(mine ? 'Medium to heavy' : every ? 'Any weight' : names.length === 1 ? names[0] : `${state.weights.size} weights`);
  $('weight').setAttribute('aria-pressed', String(!every));
  const ids = Object.keys(data.shops ?? {});
  const failed = ids.some((id) => data.shops[id].ok === false);
  $('shop').replaceChildren((state.shops.size === ids.length ? `All ${ids.length} shops` : state.shops.size === 1 ? shopName([...state.shops][0]) : `${state.shops.size} shops`) + (failed ? ' ⚠' : ''));
  $('shop').setAttribute('aria-pressed', String(state.shops.size !== ids.length));
  for (const b of document.querySelectorAll('[data-only]')) b.setAttribute('aria-pressed', String(state[b.dataset.only]));
  for (const b of document.querySelectorAll('[data-weight]')) b.setAttribute('aria-pressed', String({ mine, any: every }[b.dataset.weight] ?? state.weights.has(b.dataset.weight)));
  for (const b of document.querySelectorAll('[data-shop]')) b.setAttribute('aria-pressed', String(state.shops.has(b.dataset.shop)));
  filtersOn([!mine, state.shops.size !== ids.length, state.stock, state.sound, state.gone, state.sort !== 'new'].filter(Boolean).length);
  saveUrl();
}
const filtersOn = filterButton($('filter'), $('filters'));

function saveUrl() {
  const q = new URLSearchParams();
  if (state.q) q.set('q', state.q);
  if (state.sort !== 'new') q.set('sort', state.sort);
  if (state.stock) q.set('stock', '1');
  if (state.gone) q.set('gone', '1');
  if (state.sound) q.set('sound', '1');
  const every = state.weights.size === ALL_WEIGHTS.length;
  if (!same(state.weights, PREFERRED)) q.set('w', every ? 'all' : [...state.weights].join(',') || 'none');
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
  const button = (id, label, title, pick) => {
    const b = el('button', { type: 'button', 'data-weight': id, title }, label, counts[id] != null && el('span', { class: 'n' }, String(counts[id])));
    b.addEventListener('click', () => { pick(); render(); });
    return b;
  };
  $('weights').replaceChildren(
    button('mine', 'Yours', 'Medium, medium-heavy and heavy', () => { state.weights = new Set(PREFERRED); }),
    button('any', 'Any', 'Every weight', () => { state.weights = new Set(ALL_WEIGHTS); }),
    ...ALL_WEIGHTS.map((id) => {
      const label = id === 'unknown' ? 'Not listed' : TIERS.find((t) => t.id === id).label;
      return button(id, label, id === 'unknown' ? 'Listings that give no bottom-out force' : `${label} bottom-out force`, () => {
        // from "any weight" the first press picks just that one
        if (state.weights.size === ALL_WEIGHTS.length) state.weights = new Set([id]);
        else if (!state.weights.delete(id)) state.weights.add(id);
      });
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
    b.addEventListener('click', () => { if (!state.shops.delete(id)) state.shops.add(id); render(); });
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
const toTheBench = () => $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' });
// One video on or off the bench; the first one on takes you to it.
function toBench(id) {
  if (!bench.toggle(id) || !bench.has(id) || bench.ids.length > 1) return;
  details.close();
  toTheBench();
}
// All of a switch's sound tests, as many as fit.
function compareAll(ids) {
  const more = ids.filter((id) => !bench.has(id));
  if (more.length && bench.ids.length < MAX) bench.load([...bench.ids, ...more]);
  details.close();
  toTheBench();
}
// Shop captions are often marketing snippets: keep one as a title only when it describes the video.
const usefulLabel = (l) => (l && /sound test|review|typing|neo\s?65|tested by/i.test(l) ? l.replace(/^●\s*/, '').trim() : null);
const onNeo65 = (v) => /neo\s?65/i.test(`${v.label ?? ''} ${v.title ?? ''} ${v.board ?? ''}`);

// Hand-picked videos (data/switches/videos.json) join the switch they name.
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

// Which videos are on the bench, on every button that puts one there.
function drawSounds() {
  for (const b of document.querySelectorAll('[data-vid]')) {
    const on = bench.has(b.dataset.vid);
    b.setAttribute('aria-pressed', String(on));
    const sign = b.querySelector('.sign');
    if (sign) sign.textContent = on ? '✓' : '+';
  }
  for (const b of document.querySelectorAll('[data-sounds]')) {
    const ids = b.dataset.sounds.split(' ');
    b.textContent = ids.some((id) => bench.has(id)) ? '✓ On the comparison bench' : ids.length > 1 ? `▶ Compare its ${ids.length} sound tests` : '▶ Compare its sound test';
  }
}
function benchChanged() {
  if (bench) drawSounds();
  benchPill();
  if (state.shops) saveUrl();
}

async function main() {
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
    // brands James isn't interested in, until the next stock update drops them from the file
    data.items = (data.items ?? []).filter((i) => !isExcludedBrand(i));
  } catch {
    $('side').hidden = true;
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
  $('summary').replaceChildren(...stats([[live.length, 'switches'], [live.filter((g) => isNewGroup(g)).length, 'new'], [live.filter(liked).length, 'at your weights']]));
  const at = new Date(data.checkedAt);
  $('checked').textContent = `Checked ${Date.now() - at < 12 * 36e5 && at.getDate() === new Date().getDate() ? at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : fmtShort(at)}`;
  shopStatus();
  weightButtons();
  shopButtons();
  details = panel($('side'), 'Switch');
  $('controls').hidden = false;
  $('q').value = state.q;
  $('sort').value = state.sort;
  $('q').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
  for (const b of document.querySelectorAll('[data-only]')) b.addEventListener('click', () => { state[b.dataset.only] = !state[b.dataset.only]; render(); });
  for (const m of document.querySelectorAll('.pg-menu')) menu(m);
  $('tobench').addEventListener('click', toTheBench);
  new IntersectionObserver(([e]) => { benchInView = e.isIntersecting; benchPill(); }).observe($('bench'));
  arrowKeys($('grid'));
  render();
  // a link to one switch (from the home page) opens it straight away
  const listed = [...document.querySelectorAll('.sw-row')].map((r) => groups.find((g) => g.key === r.dataset.id));
  const linked = listed.find((g) => g.name === params.get('q')) ?? (params.get('q') && listed.length === 1 ? listed[0] : null);
  if (linked) show(linked, true);
}
main().finally(() => document.querySelector('.filling')?.classList.remove('filling'));
