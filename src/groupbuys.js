// Renders data/groupbuys/groupbuys.json (written by tools/update-groupbuys.mjs).
import { STATUSES, OPEN, UNDERWAY, DONE, statusNow, toAUD, baseKit, isOceania } from './groupbuys-lib.js';
import { TAGS, itemNeedle, mentions } from './discord-lib.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DAY = 864e5;
const STORE = { follow: 'mkplanner-groupbuys-following', kinds: 'mkplanner-groupbuys-kinds' };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

// The tracker covers GMK keycaps (CYL and MTNU), DCS keycaps, and TKL and 60% keyboards.
const KINDS = [
  { id: 'GMK', label: 'GMK CYL', title: 'GMK keycaps in the Cherry (CYL) profile' },
  { id: 'MTNU', label: 'GMK MTNU', title: 'GMK keycaps in the MTNU profile' },
  { id: 'DCS', label: 'DCS', title: 'DCS profile keycaps' },
  { id: 'TKL', label: 'TKL', title: 'Tenkeyless and 80% keyboards' },
  { id: '60%', label: '60%', title: '60% keyboards' },
];
const KIND_IDS = KINDS.map((k) => k.id);
const kindOf = (i) => (i.category === 'keycaps' ? i.profile : i.layout);
const storedKinds = () => { const k = (params.get('kinds')?.split(',') ?? load(STORE.kinds, KIND_IDS)).filter((x) => KIND_IDS.includes(x)); return k.length ? k : KIND_IDS; };

const state = {
  show: ['current', 'open', 'done', 'all'].includes(params.get('show')) ? params.get('show') : 'current',
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'closing',
  following: params.get('following') === '1',
  kinds: new Set(storedKinds()),
  follow: new Set(load(STORE.follow, [])),
  wbAll: false,
  dcTag: 'all',
  dcShown: 3,
};
// Announcements from the Discord channels James follows (data/discord/announcements.json), and
// for each tracker item the announcements that name it, newest first.
let discord = null;
const discordFor = new Map();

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
  const vendors = whereToBuy(i);
  const oce = vendors.filter((v) => v.oce);
  const img = imageUrl(i.image);
  const pic = img ? el('img', { src: img, alt: i.name, loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('span', {}, 'No picture');
  if (img) pic.addEventListener('error', () => pic.replaceWith(el('span', {}, 'Picture unavailable')));
  const viewerProfile = i.profile === 'MTNU' ? 'mtnu' : 'gmk-cherry';
  const kits = (i.kits ?? []).length > 1 || vendors.length
    ? el('details', { class: 'more' },
      el('summary', {}, [i.kits?.length > 1 ? `${i.kits.length} kits` : null, vendors.length ? `Where to buy (${vendors.length})` : null].filter(Boolean).join(', ')),
      i.kits?.length > 1 ? el('table', {}, el('tbody', {}, i.kits.map((k) => el('tr', {},
        el('td', {}, k.name), el('td', { class: 'num' }, audText(k)), el('td', { class: 'num reg' }, k.currency === 'AUD' ? '' : money(k.price, k.currency)))))) : null,
      vendors.length ? el('table', { class: 'buy' }, el('tbody', {}, vendors.map((v) => el('tr', { class: v.oce ? 'oce-row' : null },
        el('td', { class: 'reg' }, v.region ?? ''),
        el('td', {}, v.url ? el('a', { href: v.url, target: '_blank', rel: 'noopener' }, v.name) : v.name, v.available === false ? el('span', { class: 'reg' }, ' sold out') : null),
        el('td', { class: 'num' }, v.price ? `from ${audText(v)}` : ''))))) : null)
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
        i.eta && el('span', {}, `ETA ${i.eta.replace(/^eta[:\s]*/i, '')}`),
      ),
      base && el('div', { class: 'price' }, base.name === 'From' ? 'From ' : null, el('b', {}, audText(base)), base.name === 'From' ? null : ` ${kitLabel(base.name)}`,
        base.currency !== 'AUD' && aud(base) != null ? el('span', { class: 'orig' }, ` (${money(base.price, base.currency)})`) : null),
      vendors.length ? el('div', { class: 'oce' + (oce.length ? '' : ' none') },
        oce.length ? `Oceania: ${oce.map((v) => v.name).join(', ')}` : 'No Oceania vendor listed') : null,
      discordLine(i),
      i.update?.text && el('p', { class: 'update' }, el('time', { datetime: i.update.date }, `Update ${fmt(i.update.date)}`), i.update.text),
      kits,
      el('div', { class: 'links' },
        sourceLinks(i),
        i.viewerSet && el('a', { href: `viewer.html?set=${encodeURIComponent(i.viewerSet)}&profile=${viewerProfile}` }, 'Preview in 3D'),
      ),
    ),
  );
}

const ago = (iso) => {
  const d = Math.floor((now - new Date(iso)) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : fmt(iso.slice(0, 10), { day: 'numeric', month: 'short' });
};
function discordLine(i) {
  const hits = discordFor.get(i.id);
  if (!hits?.length) return null;
  const a = hits[0];
  return el('p', { class: 'dc-hit' },
    el('a', { href: a.url, target: '_blank', rel: 'noopener', title: a.title ?? a.text.slice(0, 200) }, `Discord: ${a.server}, ${ago(a.at)}${a.tags.length ? ` (${a.tags.join(', ').toLowerCase()})` : ''}`),
    hits.length > 1 ? el('span', { class: 'reg' }, ` +${hits.length - 1} more`) : null);
}

// "From your Discord feed": every followed announcement, newest first.
function renderDiscord(data) {
  if (!discord?.items?.length) { $('dc').hidden = true; return; }
  $('dc').hidden = false;
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const tracked = (a) => data.items.filter((i) => discordFor.get(i.id)?.includes(a));
  const list = discord.items.filter((a) =>
    (state.dcTag === 'all' || (state.dcTag === 'tracked' ? tracked(a).length : a.tags.includes(state.dcTag))) &&
    words.every((w) => [a.server, a.title, a.text].join(' ').toLowerCase().includes(w)));
  const servers = discord.servers ?? [];
  $('dc-summary').textContent = `${discord.items.length} announcements from ${servers.length === 1 ? servers[0] : `${servers.length} servers`} you follow into your Discord server`
    + `, latest ${ago(discord.items[0].at)}.${state.q ? ` ${list.length} match “${state.q}”.` : ''}`;
  const counts = Object.fromEntries(TAGS.map(([t]) => [t, discord.items.filter((a) => a.tags.includes(t)).length]));
  const tags = [['all', 'All'], ['tracked', 'On the tracker'], ...TAGS.map(([t]) => [t, t]).filter(([t]) => counts[t])];
  $('dc-tags').replaceChildren(...tags.map(([id, label]) => {
    const b = el('button', { type: 'button', 'aria-pressed': String(state.dcTag === id) }, label);
    b.addEventListener('click', () => { state.dcTag = id; state.dcShown = 3; renderDiscord(data); });
    return b;
  }));
  const shown = list.slice(0, state.dcShown);
  $('dc-list').replaceChildren(...(shown.length ? shown.map((a) => {
    const long = a.text.length > 320;
    const body = long
      ? el('details', { class: 'dc-text' }, el('summary', {}, a.text.slice(0, 300).replace(/\s+\S*$/, '') + '…'), el('p', {}, a.text))
      : el('p', { class: 'dc-text' }, a.text);
    const items = tracked(a);
    return el('article', { class: 'dcc' },
      a.image ? el('img', { src: a.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null,
      el('div', { class: 'meta' },
        el('b', {}, a.server),
        el('time', { datetime: a.at, title: new Date(a.at).toLocaleString() }, ago(a.at)),
        ...a.tags.map((t) => el('span', { class: 'tag' }, t))),
      a.title && !a.text.startsWith(a.title) ? el('h3', {}, a.title) : null,
      a.text ? body : null,
      el('div', { class: 'links' },
        el('a', { href: a.url, target: '_blank', rel: 'noopener' }, 'Open in Discord ↗'),
        ...a.links.filter((u) => !/discord\.(com|gg)/.test(u)).slice(0, 2).map((u) => { let h = u; try { h = new URL(u).hostname.replace(/^www\./, ''); } catch { /* keep */ } return el('a', { href: u, target: '_blank', rel: 'noopener' }, `${h} ↗`); }),
        a.pictures ? el('span', { class: 'also' }, `${a.pictures} picture${a.pictures > 1 ? 's' : ''} in Discord`) : null,
        items.length ? el('span', { class: 'also' }, 'On the tracker: ', ...items.slice(0, 3).flatMap((i, n) => [n ? ', ' : null, el('a', { href: `?q=${encodeURIComponent(i.name)}&show=all` }, i.name)])) : null));
  }) : [el('div', { class: 'empty' }, 'No announcements match.')]));
  $('dc-more').hidden = list.length <= state.dcShown;
  $('dc-more').textContent = `Show more (${list.length - state.dcShown} left)`;
}

// Shop listings, tracker vendor lists and the Geekhack vendor list, one row per shop, Oceania first.
function whereToBuy(i) {
  const rows = new Map();
  const key = (n) => String(n ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const l of i.listings ?? []) {
    const k = key(l.shop);
    const had = rows.get(k);
    if (had && (had.price || !l.price)) continue;
    rows.set(k, { name: l.shop, region: l.region, url: l.url, price: l.price, currency: l.currency, available: l.available });
  }
  for (const v of i.vendors ?? []) if (!rows.has(key(v.name))) rows.set(key(v.name), { name: v.name, region: v.region, url: v.url });
  return [...rows.values()].map((v) => ({ ...v, oce: isOceania(v) }))
    .sort((a, b) => b.oce - a.oce || (aud(a) ?? Infinity) - (aud(b) ?? Infinity));
}

const SOURCE_NAMES = { geekhack: 'Geekhack thread', communikeys: 'Communikeys', alexotos: 'Alexotos', keyatlas: 'KeyAtlas' };
function sourceLinks(i) {
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const shopName = (u) => [...(i.listings ?? []), ...(i.vendors ?? []).map((v) => ({ ...v, shop: v.name }))].find((l) => l.url && host(l.url) === host(u))?.shop ?? host(u);
  const label = (u) => /geekhack\.org/.test(u) ? SOURCE_NAMES.geekhack : /communikeys/.test(u) ? SOURCE_NAMES.communikeys : /keyatlas/.test(u) ? SOURCE_NAMES.keyatlas : /alexotos/.test(u) ? SOURCE_NAMES.alexotos : shopName(u);
  const links = [];
  if (i.url) links.push(el('a', { href: i.url, target: '_blank', rel: 'noopener' }, `${label(i.url)} ↗`));
  const also = (i.sources ?? []).filter((x) => SOURCE_NAMES[x] && label(i.url ?? '') !== SOURCE_NAMES[x]).map((x) => SOURCE_NAMES[x].replace(' thread', ''));
  if (also.length) links.push(el('span', { class: 'also' }, `Also on ${also.join(', ')}`));
  return links;
}

const showMatch = (s) => ({ current: [...OPEN, ...UNDERWAY, 'ic', 'unknown'], open: OPEN, done: DONE, all: Object.keys(STATUSES) }[state.show].includes(s));

function render(data) {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (i) => [i.name, i.title, i.designer, i.starter, i.profile, i.layout, i.eta, ...(i.vendors ?? []).map((v) => `${v.name} ${v.region}`), ...(i.listings ?? []).map((v) => `${v.shop} ${v.region}`)].join(' ').toLowerCase();
  const list = data.items.filter((i) =>
    (!state.following || state.follow.has(i.id)) &&
    (state.following || state.kinds.has(kindOf(i))) &&
    showMatch(statusNow(i, now)) &&
    words.every((w) => hay(i).includes(w)));
  const order = (i) => { const s = statusNow(i, now); return OPEN.includes(s) ? 0 : s === 'ic' ? 1 : UNDERWAY.includes(s) ? 2 : s === 'unknown' ? 3 : 4; };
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
      : state.show === 'open' ? 'No group buys of these kinds are open right now. Try All, or turn on another kind.' : 'Nothing matches.'));
  }
  for (const b of document.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', String(b.dataset.show === state.show));
  for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', String(state.kinds.has(b.dataset.kind)));
  $('following').setAttribute('aria-pressed', String(state.following));
  $('following-n').textContent = String(state.follow.size);
  renderWorkbench(data);
  renderDiscord(data);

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
    (state.following ? state.follow.has(w.id) : state.kinds.has(w.profile)) &&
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
    const b = el('button', { type: 'button', 'data-kind': k.id, title: k.title }, k.label, el('span', { class: 'n' }, String(counts[k.id] ?? 0)));
    b.addEventListener('click', () => { state.kinds.has(k.id) ? state.kinds.delete(k.id) : state.kinds.add(k.id); render(data); });
    return b;
  }));
}

async function loadDiscord(items) {
  try {
    const res = await fetch('data/discord/announcements.json', { cache: 'no-cache' });
    if (!res.ok) return;
    discord = await res.json();
  } catch { return; }
  for (const i of items) {
    const needle = itemNeedle(i);
    const hits = needle ? discord.items.filter((a) => mentions(a, needle)) : [];
    if (hits.length) discordFor.set(i.id, hits);
  }
  $('dc-note').textContent = `The Discord section is read every 3 hours by another GitHub Action, from the announcement channels you follow into your own Discord server.`;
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
  const open = data.items.filter((i) => OPEN.includes(statusNow(i, now)));
  const caps = open.filter((i) => i.category === 'keycaps').length;
  const soon = open.filter((i) => i.end && daysUntil(i.end) <= 7).length;
  $('summary').textContent = `${open.length} group buys and pre-orders open now (${caps} GMK and DCS keycap sets, ${open.length - caps} TKL and 60% keyboards${soon ? `; ${soon} closing within a week` : ''}), `
    + `${st.filter((s) => s === 'ic').length} interest checks, ${st.filter((s) => UNDERWAY.includes(s)).length} closed and in production or shipping. Checked ${fmt(data.checkedAt.slice(0, 10))}.`;
  sourcesNote(data);
  $('fx').textContent = fx?.perAUD
    ? `Prices are converted to Australian dollars at the European Central Bank's rate for ${fmt(fx.date)} (1 AUD = ${fx.perAUD.USD.toFixed(4)} USD = ${fx.perAUD.EUR.toFixed(4)} EUR), before shipping, GST and card fees.`
    : 'Prices are in the currency the thread gives until the first exchange rate is fetched.';
  await loadDiscord(data.items);
  kindButtons(data);
  $('controls').hidden = false;
  $('q').value = state.q;
  $('sort').value = state.sort;
  $('q').addEventListener('input', (e) => { state.q = e.target.value; render(data); });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(data); });
  $('following').addEventListener('click', () => { state.following = !state.following; render(data); });
  $('wb-more').addEventListener('click', () => { state.wbAll = true; render(data); });
  $('dc-more').addEventListener('click', () => { state.dcShown += 12; renderDiscord(data); });
  for (const b of document.querySelectorAll('[data-show]')) b.addEventListener('click', () => { state.show = b.dataset.show; render(data); });
  render(data);
}
// Which sources were read, and which can't be (with the reason).
function sourcesNote(data) {
  const read = data.sourcesRead ?? [];
  const shops = read.filter((x) => x.startsWith('shop:')).length;
  const out = (data.unreadable ?? []).map((u) => `${u.name} (${u.why})`);
  $('sources').textContent = `${shops ? `Also read from ${shops} vendor stores' group buy and pre-order listings. ` : ''}`
    + (out.length ? `Not read: ${out.join('; ')}. Their group buys still show up when Alexotos, KeyAtlas or Geekhack lists them.` : '');
}

main();
