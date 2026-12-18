// Renders data/groupbuys/groupbuys.json (written by tools/update-groupbuys.mjs).
import { STATUSES, MY_PROFILES, OPEN, UNDERWAY, DONE, statusNow, toAUD, baseKit, isOceania } from './groupbuys-lib.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DAY = 864e5;
const STORE = { follow: 'mkplanner-groupbuys-following', kinds: 'mkplanner-groupbuys-kinds' };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

// What to show: James's profiles first, then other keycaps, then boards and the rest.
const KINDS = [
  ...MY_PROFILES.map((p) => ({ id: p, label: p, test: (i) => i.profile === p })),
  { id: 'other-caps', label: 'Other keycaps', test: (i) => i.category === 'keycaps' && !MY_PROFILES.includes(i.profile) },
  { id: 'boards', label: 'Keyboards and other', test: (i) => i.category !== 'keycaps' },
];
const kindOf = (i) => KINDS.find((k) => k.test(i))?.id ?? 'boards';

const state = {
  show: ['current', 'open', 'done', 'all'].includes(params.get('show')) ? params.get('show') : 'current',
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'closing',
  following: params.get('following') === '1',
  kinds: new Set(params.get('kinds')?.split(',') ?? load(STORE.kinds, MY_PROFILES)),
  follow: new Set(load(STORE.follow, [])),
  wbAll: false,
};

const now = new Date();
const today = now.toISOString().slice(0, 10);
const fmt = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(undefined, opts) : '');
const daysUntil = (d) => Math.round((new Date(d + 'T23:59:59') - now) / DAY);
function range(a, b) {
  if (a && b) {
    const sameYear = a.slice(0, 4) === b.slice(0, 4);
    return `${fmt(a, sameYear ? { day: 'numeric', month: 'short' } : undefined)} – ${fmt(b)}`;
  }
  return a ? `from ${fmt(a)}` : b ? `until ${fmt(b)}` : '';
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}

let fx = null;
const SYMBOL = { USD: 'US$', EUR: '€', GBP: '£', CAD: 'C$', SGD: 'S$', CNY: '¥', KRW: '₩', AUD: 'A$' };
const money = (n, cur) => `${SYMBOL[cur] ?? cur + ' '}${n % 1 ? n.toFixed(2) : n}`;
const aud = (k) => toAUD(k.price, k.currency, fx);
const audText = (k) => { const a = aud(k); return a == null ? money(k.price, k.currency) : `A$${Math.round(a)}`; };

// Imgur's page links (imgur.com/x.jpg) aren't images; i.imgur.com serves the file.
// "Base" → "Base kit", "Base (40s)" → "Base kit (40s)", "MX Base" → "MX Base kit"
const kitLabel = (n) => (/kit\b/i.test(n) ? n : n.replace(/^([^(]*?)(\s*\(.*)?$/, (_, a, b) => `${a} kit${b ?? ''}`));
const imageUrl = (u) => (u ? u.replace(/^https?:\/\/imgur\.com\//, 'https://i.imgur.com/') : null);

function star(id, onChange) {
  const b = el('button', { type: 'button', class: 'star', 'aria-pressed': String(state.follow.has(id)), title: 'Follow' }, state.follow.has(id) ? '★' : '☆');
  b.addEventListener('click', (e) => {
    e.preventDefault();
    state.follow.has(id) ? state.follow.delete(id) : state.follow.add(id);
    save(STORE.follow, [...state.follow]);
    onChange();
  });
  b.setAttribute('aria-label', state.follow.has(id) ? 'Unfollow' : 'Follow');
  return b;
}

function when(i, s) {
  if (s === 'live' && i.end) {
    const d = daysUntil(i.end);
    return el('span', { class: 'when' + (d <= 7 ? ' soon' : '') }, d <= 0 ? 'Closes today' : d === 1 ? 'Closes tomorrow' : `Closes in ${d} days`);
  }
  if (s === 'upcoming' && i.start) { const d = daysUntil(i.start); return el('span', { class: 'when' }, d <= 1 ? 'Opens tomorrow' : `Opens in ${d} days`); }
  return null;
}

function card(i, rerender) {
  const s = statusNow(i, now);
  const base = baseKit(i.kits);
  const oce = (i.vendors ?? []).filter(isOceania);
  const img = imageUrl(i.image);
  const pic = img ? el('img', { src: img, alt: i.name, loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('span', {}, 'No picture');
  if (img) pic.addEventListener('error', () => pic.replaceWith(el('span', {}, 'Picture unavailable')));
  const viewerProfile = i.profile === 'MTNU' ? 'mtnu' : 'gmk-cherry';
  const kits = (i.kits ?? []).length > 1 || (i.vendors ?? []).length
    ? el('details', { class: 'more' },
      el('summary', {}, [i.kits?.length ? `${i.kits.length} kit${i.kits.length === 1 ? '' : 's'}` : null, i.vendors?.length ? `${i.vendors.length} vendors` : null].filter(Boolean).join(', ')),
      i.kits?.length ? el('table', {}, el('tbody', {}, i.kits.map((k) => el('tr', {},
        el('td', {}, k.name), el('td', { class: 'num' }, audText(k)), el('td', { class: 'num reg' }, k.currency === 'AUD' ? '' : money(k.price, k.currency)))))) : null,
      i.vendors?.length ? el('table', {}, el('tbody', {}, i.vendors.map((v) => el('tr', {}, el('td', { class: 'reg' }, v.region), el('td', {}, v.name))))) : null)
    : null;
  return el('article', { class: `sw gb${DONE.includes(s) ? ' finished' : ''}` },
    star(i.id, rerender),
    el('a', { class: 'pic', href: i.url, target: '_blank', rel: 'noopener', tabindex: '-1' }, pic),
    el('div', { class: 'body' },
      el('div', { class: 'meta' },
        el('span', { class: `st ${s}` }, STATUSES[s]),
        when(i, s),
        i.kind && i.kind !== 'GB' && el('span', {}, i.kind),
        i.profile && el('span', {}, i.profile === 'GMK' ? 'GMK (Cherry)' : i.profile),
      ),
      el('h2', {}, i.name),
      el('div', { class: 'meta' },
        (i.start || i.end) && el('span', {}, `${i.kind === 'Pre-order' ? 'Pre-order' : 'GB'} ${range(i.start, i.end)}`),
        i.designer && el('span', {}, `by ${i.designer}`),
        i.eta && el('span', {}, `ETA ${i.eta}`),
      ),
      base && el('div', { class: 'price' }, el('b', {}, audText(base)), ` ${kitLabel(base.name)}`,
        base.currency !== 'AUD' && aud(base) != null ? el('span', { class: 'orig' }, ` (${money(base.price, base.currency)})`) : null),
      (i.vendors ?? []).length ? el('div', { class: 'oce' + (oce.length ? '' : ' none') },
        oce.length ? `Oceania: ${oce.map((v) => v.name).join(', ')}` : 'No Oceania vendor listed') : null,
      i.update?.text && el('p', { class: 'update' }, el('time', { datetime: i.update.date }, `Update ${fmt(i.update.date)}`), i.update.text),
      kits,
      el('div', { class: 'links' },
        el('a', { href: i.url, target: '_blank', rel: 'noopener' }, i.source === 'communikeys' ? 'Communikeys ↗' : 'Geekhack thread ↗'),
        i.viewerSet && el('a', { href: `viewer.html?set=${encodeURIComponent(i.viewerSet)}&profile=${viewerProfile}` }, 'Preview in 3D'),
      ),
    ),
  );
}

const showMatch = (s) => ({ current: [...OPEN, ...UNDERWAY, 'unknown'], open: OPEN, done: DONE, all: Object.keys(STATUSES) }[state.show].includes(s));

function render(data) {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (i) => [i.name, i.title, i.designer, i.starter, i.profile, i.eta, ...(i.vendors ?? []).map((v) => `${v.name} ${v.region}`)].join(' ').toLowerCase();
  const list = data.items.filter((i) =>
    (!state.following || state.follow.has(i.id)) &&
    (state.following || state.kinds.has(kindOf(i))) &&
    showMatch(statusNow(i, now)) &&
    words.every((w) => hay(i).includes(w)));
  const order = (i) => { const s = statusNow(i, now); return OPEN.includes(s) ? 0 : UNDERWAY.includes(s) ? 1 : s === 'unknown' ? 2 : 3; };
  const ending = (i) => (statusNow(i, now) === 'upcoming' ? i.start : i.end) ?? '9999';
  const activity = (i) => String(i.update?.date > (i.lastPostAt ?? '') ? i.update.date : i.lastPostAt ?? i.postedAt ?? '');
  const price = (i) => { const b = baseKit(i.kits); return b ? aud(b) ?? Infinity : Infinity; };
  const by = {
    closing: (a, b) => order(a) - order(b) || (order(a) === 0 ? ending(a).localeCompare(ending(b)) : activity(b).localeCompare(activity(a))),
    update: (a, b) => activity(b).localeCompare(activity(a)),
    new: (a, b) => String(b.postedAt).localeCompare(String(a.postedAt)),
    price: (a, b) => price(a) - price(b),
  }[state.sort] ?? (() => 0);
  list.sort(by);
  const rerender = () => render(data);
  $('grid').replaceChildren(...list.map((i) => card(i, rerender)));
  if (!list.length) {
    $('grid').replaceChildren(el('div', { class: 'empty' }, state.following && !state.follow.size
      ? 'You’re not following anything yet. Tap ☆ on a group buy or a Communikeys design to follow it.'
      : state.show === 'open' ? 'No group buys in these profiles are open right now. Try All, or add a profile.' : 'Nothing matches.'));
  }
  for (const b of document.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', String(b.dataset.show === state.show));
  for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', String(state.kinds.has(b.dataset.kind)));
  $('following').setAttribute('aria-pressed', String(state.following));
  $('following-n').textContent = String(state.follow.size);
  renderWorkbench(data);

  const q = new URLSearchParams();
  if (state.show !== 'current') q.set('show', state.show);
  if (state.q) q.set('q', state.q);
  if (state.sort !== 'closing') q.set('sort', state.sort);
  if (state.following) q.set('following', '1');
  if (params.get('theme')) q.set('theme', params.get('theme'));
  try { history.replaceState(null, '', q.size ? '?' + q : location.pathname); } catch { /* sandboxed */ }
  save(STORE.kinds, [...state.kinds]);
}

function renderWorkbench(data) {
  const wb = data.workbench ?? [];
  if (!wb.length) { $('ck').hidden = true; return; }
  $('ck').hidden = false;
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = wb.filter((w) =>
    (state.following ? state.follow.has(w.id) : (w.profile ? state.kinds.has(w.profile) : state.kinds.has('boards'))) &&
    words.every((x) => `${w.name} ${w.designer} ${w.tag} ${w.pitch ?? ''}`.toLowerCase().includes(x)))
    .sort((a, b) => (state.follow.has(b.id) - state.follow.has(a.id)) || (b.back ?? 0) - (a.back ?? 0) || (b.comments ?? 0) - (a.comments ?? 0));
  const openCk = data.items.filter((i) => i.source === 'communikeys').length;
  $('ck-summary').textContent = `${openCk ? `${openCk} Communikeys group buys are listed above. ` : 'No Communikeys group buys have opened yet. '}`
    + `These ${list.length} designs in your chosen profiles are gathering feedback, most wanted first.`;
  const shown = state.wbAll ? list : list.slice(0, 12);
  const rerender = () => render(data);
  $('wb').replaceChildren(...shown.map((w) => {
    const pic = w.image ? el('img', { src: w.image, alt: w.name, loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('span', { class: 'meta' }, w.tag ?? '');
    if (w.image) pic.addEventListener('error', () => pic.replaceWith(el('span', { class: 'meta' }, w.tag ?? '')));
    return el('article', { class: 'wbc' },
      star(w.id, rerender),
      el('a', { class: 'pic', href: w.url, target: '_blank', rel: 'noopener', tabindex: '-1' }, pic),
      el('div', { class: 'body' },
        el('h3', {}, el('a', { href: w.url, target: '_blank', rel: 'noopener', title: w.pitch ?? null }, w.name)),
        el('div', { class: 'meta' },
          w.tag && el('span', {}, w.tag.replace(/^GMKCYL$/, 'GMK CYL').replace(/^GMKMTNU$/, 'GMK MTNU').replace(/^SPDCS$/, 'SP DCS')),
          w.designer && el('span', {}, '@' + w.designer),
          w.rev && el('span', {}, `Rev ${w.rev}`)),
        el('div', { class: 'meta' }, `${w.back ?? 0} would back · ${w.comments ?? 0} comments`)));
  }));
  $('wb-more').hidden = state.wbAll || list.length <= 12;
  $('wb-more').textContent = `Show all ${list.length}`;
}

function kindButtons(data) {
  const counts = {};
  for (const i of data.items) counts[kindOf(i)] = (counts[kindOf(i)] ?? 0) + 1;
  $('kinds').replaceChildren(...KINDS.map((k) => {
    const b = el('button', { type: 'button', 'data-kind': k.id, title: MY_PROFILES.includes(k.id) ? `${k.label} profile` : null }, k.label, el('span', { class: 'n' }, String(counts[k.id] ?? 0)));
    b.addEventListener('click', () => { state.kinds.has(k.id) ? state.kinds.delete(k.id) : state.kinds.add(k.id); render(data); });
    return b;
  }));
}

async function main() {
  let data;
  try {
    const res = await fetch('data/groupbuys/groupbuys.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch {
    $('summary').textContent = '';
    $('grid').replaceChildren(el('div', { class: 'empty' }, 'The group buy list hasn’t been fetched yet. It fills in when the daily GitHub Action first runs (Actions → Group buys → Run workflow).'));
    return;
  }
  fx = data.fx;
  const st = data.items.map((i) => statusNow(i, now));
  const mine = data.items.filter((i) => MY_PROFILES.includes(i.profile));
  const mineOpen = mine.filter((i) => OPEN.includes(statusNow(i, now)));
  const soon = mineOpen.filter((i) => i.end && daysUntil(i.end) <= 7).length;
  $('summary').textContent = `${st.filter((s) => OPEN.includes(s)).length} group buys open now (${mineOpen.length} in GMK, MTNU, PBS or DCS${soon ? `, ${soon} closing within a week` : ''}), `
    + `${st.filter((s) => UNDERWAY.includes(s)).length} closed and in production or shipping. Checked ${fmt(data.checkedAt.slice(0, 10))}.`;
  $('fx').textContent = fx?.perAUD
    ? `Prices are converted to Australian dollars at the European Central Bank's rate for ${fmt(fx.date)} (1 AUD = ${fx.perAUD.USD.toFixed(4)} USD = ${fx.perAUD.EUR.toFixed(4)} EUR), before shipping, GST and card fees.`
    : 'Prices are in the currency the thread gives until the first exchange rate is fetched.';
  kindButtons(data);
  $('controls').hidden = false;
  $('q').value = state.q;
  $('sort').value = state.sort;
  $('q').addEventListener('input', (e) => { state.q = e.target.value; render(data); });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(data); });
  $('following').addEventListener('click', () => { state.following = !state.following; render(data); });
  $('wb-more').addEventListener('click', () => { state.wbAll = true; render(data); });
  for (const b of document.querySelectorAll('[data-show]')) b.addEventListener('click', () => { state.show = b.dataset.show; render(data); });
  render(data);
}
main();
