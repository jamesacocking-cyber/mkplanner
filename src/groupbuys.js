// Renders data/groupbuys/groupbuys.json (written by tools/update-groupbuys.mjs).
import { STATUSES, statusNow, toAUD, baseKit, isOceania, onTracker, closings, closing, clockTime, sydneyTime, sydneyToday } from './groupbuys-lib.js';
import { TAGS, itemNeedle, mentions } from './discord-lib.js';
import { calendarEvents, monthWeeks, calendarMonths, googleLink } from './groupbuys-calendar.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DAY = 864e5;
const STORE = { follow: 'mkplanner-groupbuys-following', kinds: 'mkplanner-groupbuys-kinds', view: 'mkplanner-groupbuys-view' };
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
  // links to a search (?q=) show the card; otherwise the view last chosen
  view: (params.get('view') ?? (params.has('q') ? 'cards' : load(STORE.view, 'cards'))) === 'calendar' ? 'calendar' : 'cards',
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'closing',
  following: params.get('following') === '1',
  kinds: new Set(storedKinds()),
  follow: new Set(load(STORE.follow, [])),
  dcTag: 'all',
  dcShown: 3,
};
// Announcements from the Discord channels James follows (data/discord/announcements.json), and
// for each tracker item the announcements that name it, newest first.
let discord = null;
const discordFor = new Map();

const now = new Date();
const today = sydneyToday(now); // closing times are in Sydney time, so days are counted there too
const fmt = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(undefined, opts) : '');
const daysUntil = (d) => Math.round((new Date(d + 'T00:00:00') - new Date(today + 'T00:00:00')) / DAY); // calendar days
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

// The day a buy closes in Sydney, or the closing date it's listed with when no shop's country is known.
const closingDay = (i) => i.closing?.sydney.date ?? i.end;
function closesIn(i) {
  const d = daysUntil(closingDay(i));
  const hours = i.closing ? (i.closing.at - now) / 36e5 : null;
  if (hours == null ? d < 0 : hours <= 0) return 'May have closed';
  if (hours != null && hours < 24) return hours < 1.5 ? 'Closes in about an hour' : `Closes in about ${Math.round(hours)} hours`;
  return d === 0 ? 'Closes today' : d === 1 ? 'Closes tomorrow' : `Closes in ${d} days`;
}
function when(i, s) {
  if (s === 'live' && i.end) return el('span', { class: 'when' + (daysUntil(closingDay(i)) <= 7 ? ' soon' : '') }, closesIn(i));
  if (s === 'upcoming' && i.start) { const d = daysUntil(i.start); return el('span', { class: 'when' }, d <= 0 ? 'Opens today' : d === 1 ? 'Opens tomorrow' : `Opens in ${d} days`); }
  return null;
}
// "Closes about 4 pm Wed 23 Dec, Sydney time (Keybay, CA)"
function closingLine(i) {
  const c = i.closing;
  return el('p', { class: 'closes', title: `Its closing date is ${fmt(c.end)}, with no time given, so this is the midnight that ends that day where the shop is. It can close earlier.` },
    `${c.at > now ? 'Closes' : 'Was due to close'} ${c.sydney.time ? 'about' : 'at the'} `, el('b', {}, c.sydney.text), `, Sydney time (${c.name}, ${c.region})`,
    c.others && el('span', {}, `; other shops up to ${c.others.text}`));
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
        el('td', {}, v.url ? el('a', { href: v.url, target: '_blank', rel: 'noopener' }, v.name) : v.name, v.available === false ? el('span', { class: 'reg' }, ' sold out')
          : v.at && s !== 'ic' ? el('span', { class: 'till' }, `${v.at > now ? 'closes' : 'was due to close'} ${sydneyTime(v.at).text}`) : null),
        el('td', { class: 'num' }, v.price ? `from ${audText(v)}` : ''))))) : null,
      vendors.some((v) => v.at) && s !== 'ic' ? el('p', { class: 'note' }, 'Closing times are estimates, in Sydney time.') : null)
    : null;
  return el('article', { class: 'sw gb' },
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
      i.closing && s !== 'ic' && closingLine(i),
      base && el('div', { class: 'price' }, base.name === 'From' ? 'From ' : null, el('b', {}, audText(base)), base.name === 'From' ? null : ` ${kitLabel(base.name)}`,
        base.currency !== 'AUD' && aud(base) != null ? el('span', { class: 'orig' }, ` (${money(base.price, base.currency)})`) : null),
      vendors.length ? el('div', { class: 'oce' + (oce.length ? '' : ' none') },
        oce.length ? `Oceania: ${oce.map((v) => v.name).join(', ')}` : 'No Oceania vendor listed') : null,
      discordLine(i),
      i.update?.text && el('p', { class: 'update' }, el('time', { datetime: i.update.date }, `Update ${fmt(i.update.date)}`), i.update.text),
      kits,
      calendarMenu(i),
      el('div', { class: 'links' },
        sourceLinks(i),
        i.viewerSet && el('a', { href: `viewer.html?set=${encodeURIComponent(i.viewerSet)}&profile=${viewerProfile}` }, 'Preview in 3D'),
      ),
    ),
  );
}

// Adding a group buy's opening and closing days to a calendar: its own file (with reminders) or Google.
function calendarMenu(i) {
  const days = calendarEvents([i], now).filter((e) => e.date >= today);
  if (!days.length) return null;
  const opts = { fx, site: new URL('.', location.href).href };
  return el('details', { class: 'more' },
    el('summary', {}, 'Add to calendar'),
    el('ul', { class: 'addcal' },
      i.ics && el('li', {}, el('a', { href: `data/groupbuys/${i.ics}` }, 'iPhone, Mac or Outlook (.ics file)'), ', with reminders'),
      ...days.map((e) => el('li', {}, el('a', { href: googleLink(e, opts), target: '_blank', rel: 'noopener' }, `Google Calendar: ${e.type === 'opens' ? 'opening day' : e.time ? 'closing time' : 'closing day'}`)))));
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
  $('dc-summary').textContent = `${discord.items.length} announcement${discord.items.length === 1 ? '' : 's'} from ${servers.length === 1 ? servers[0] : `${servers.length} servers`} you follow into your Discord server`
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
        items.length ? el('span', { class: 'also' }, 'On the tracker: ', ...items.slice(0, 3).flatMap((i, n) => [n ? ', ' : null, el('a', { href: `?q=${encodeURIComponent(i.name)}` }, i.name)])) : null));
  }) : [el('div', { class: 'empty' }, 'No announcements match.')]));
  $('dc-more').hidden = list.length <= state.dcShown;
  $('dc-more').textContent = `Show more (${list.length - state.dcShown} left)`;
}

// One row per shop, Oceania first, then cheapest first.
function whereToBuy(i) {
  return closings(i).map((v) => ({ ...v, oce: isOceania(v) }))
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

function render(data) {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (i) => [i.name, i.title, i.designer, i.starter, i.profile, i.layout, i.eta, ...(i.vendors ?? []).map((v) => `${v.name} ${v.region}`), ...(i.listings ?? []).map((v) => `${v.shop} ${v.region}`)].join(' ').toLowerCase();
  const list = data.items.filter((i) =>
    (!state.following || state.follow.has(i.id)) &&
    (state.following || state.kinds.has(kindOf(i))) &&
    words.every((w) => hay(i).includes(w)));
  // open first, closing soonest; then opening soon, soonest first; then interest checks
  const order = (i) => ['live', 'upcoming', 'ic', 'unknown'].indexOf(statusNow(i, now));
  const ending = (i) => (statusNow(i, now) === 'upcoming' ? i.start : (i.closing?.at ?? (i.end && clockTime(i.end, 24)))?.toISOString()) ?? '9999';
  const activity = (i) => String(i.update?.date > (i.lastPostAt ?? '') ? i.update.date : i.lastPostAt ?? i.postedAt ?? '');
  const price = (i) => { const b = baseKit(i.kits); return b ? aud(b) ?? Infinity : Infinity; };
  const by = {
    closing: (a, b) => order(a) - order(b) || (order(a) <= 1 ? ending(a).localeCompare(ending(b)) : activity(b).localeCompare(activity(a))),
    update: (a, b) => activity(b).localeCompare(activity(a)),
    new: (a, b) => String(b.postedAt).localeCompare(String(a.postedAt)),
    price: (a, b) => price(a) - price(b),
  }[state.sort] ?? (() => 0);
  list.sort(by);
  const calendar = state.view === 'calendar';
  $('grid').hidden = calendar;
  $('cal').hidden = !calendar;
  $('sort').hidden = calendar;
  if (calendar) $('cal').after($('dc')); else $('grid').before($('dc')); // the dates come first in the calendar
  const none = list.length ? null : el('div', { class: 'empty' }, state.following && !state.follow.size
    ? 'You’re not following anything yet. Tap ☆ on a group buy to follow it.'
    : state.following ? 'Nothing you follow is open right now.'
    : state.q ? 'Nothing matches.' : 'No group buys of these kinds are open right now. Turn on another kind above.');
  if (calendar) renderCalendar(list, data, none);
  else $('grid').replaceChildren(...(none ? [none] : list.map((i) => card(i, () => render(data)))));
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', String(state.kinds.has(b.dataset.kind)));
  $('following').setAttribute('aria-pressed', String(state.following));
  $('following-n').textContent = String(state.follow.size);
  renderDiscord(data);

  const q = new URLSearchParams();
  if (calendar) q.set('view', 'calendar');
  if (state.q) q.set('q', state.q);
  if (state.sort !== 'closing') q.set('sort', state.sort);
  if (state.following) q.set('following', '1');
  if (params.get('theme')) q.set('theme', params.get('theme'));
  try { history.replaceState(null, '', q.size ? '?' + q : location.pathname); } catch { /* sandboxed */ }
  save(STORE.kinds, [...state.kinds]);
}

// ---------- Calendar view ----------
// The months ahead with each opening and closing day; on phones, a list of just those days. Tapping
// a group buy opens its card.
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function renderCalendar(list, data, none) {
  const events = calendarEvents(list, now);
  const byDay = new Map();
  for (const ev of events) byDay.set(ev.date, [...(byDay.get(ev.date) ?? []), ev]);
  const months = none ? [] : calendarMonths(events, today);
  $('cal-months').replaceChildren(...(none ? [none] : months.map((m) => monthView(m, byDay, data))));
  const undated = list.filter((i) => !calendarEvents([i]).length);
  $('cal-undated').replaceChildren(...(undated.length ? [
    el('h2', { class: 'section' }, 'No dates yet'),
    el('p', { class: 'cal-note' }, 'Mostly interest checks. They appear in the calendar once a source gives them dates.'),
    el('div', { class: 'undated' }, undated.map((i) => entryButton(i, STATUSES[statusNow(i, now)], 'ic', data))),
  ] : []));
}
function monthView({ year, month }, byDay, data) {
  const name = new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const days = monthWeeks(year, month).flat().map((d) => {
    if (!d) return el('div', { class: 'day out' });
    const entries = byDay.get(d) ?? [];
    return el('div', { class: ['day', entries.length && 'has', d < today && 'past', d === today && 'today'].filter(Boolean).join(' ') },
      el('time', { class: 'd', datetime: d }, el('span', { class: 'wd' }, fmt(d, { weekday: 'short' }), ' '), String(Number(d.slice(8))), el('span', { class: 'mo' }, ' ', fmt(d, { month: 'short' }))),
      entries.length ? el('div', { class: 'evs' }, entries.map((ev) => entryButton(ev.item, ev.type === 'opens' ? 'Opens' : ev.time ? `Closes ~${ev.time}` : 'Closes', ev.type, data))) : null);
  });
  return el('section', { class: 'cal-month', 'aria-label': name },
    el('h2', { class: 'section' }, name),
    days.some((d) => d.classList.contains('has') && !d.classList.contains('past')) ? null
      : el('p', { class: 'cal-note none' }, days.some((d) => d.classList.contains('has')) ? 'Nothing else opens or closes this month.' : 'Nothing opens or closes this month.'),
    el('div', { class: 'cal-grid' }, WEEKDAYS.map((w) => el('div', { class: 'dow' }, w)), days));
}
function entryButton(i, what, cls, data) {
  const b = el('button', { type: 'button', class: `ev ${cls}`, title: i.name },
    el('span', { class: 'what' }, what), ' ', el('span', { class: 'nm' }, state.follow.has(i.id) ? '★ ' : null, i.name));
  b.addEventListener('click', () => openCard(i, data));
  return b;
}
function openCard(i, data) {
  const show = () => $('gb-dialog-card').replaceChildren(card(i, () => { render(data); show(); }));
  show();
  $('gb-dialog').showModal();
}
// One feed with every listed group buy, rewritten each morning, that a phone's calendar subscribes to.
function calendarLinks() {
  const feed = new URL('data/groupbuys/groupbuys.ics', location.href);
  feed.search = '';
  const webcal = feed.href.replace(/^https?:/, 'webcal:');
  $('cal-apple').href = webcal;
  $('cal-google').href = `https://calendar.google.com/calendar/render?cid=${webcal}`;
  $('cal-link').textContent = feed.href;
  $('cal-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(feed.href); $('cal-copy').textContent = 'Copied'; setTimeout(() => { $('cal-copy').textContent = 'Copy link'; }, 2000); }
    catch { $('cal-how').open = true; }
  });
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
  // only group buys that are open or about to open, and interest checks (see onTracker)
  data.items = data.items.filter((i) => onTracker(i, now));
  for (const i of data.items) i.closing = closing(i, now);
  const st = data.items.map((i) => statusNow(i, now));
  const live = data.items.filter((i) => statusNow(i, now) === 'live');
  const caps = live.filter((i) => i.category === 'keycaps').length;
  const soon = live.filter((i) => i.end && daysUntil(closingDay(i)) <= 7).length;
  const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  $('summary').textContent = `${count(live.length, 'group buy')} open now (${count(caps, 'keycap set')} and ${count(live.length - caps, 'keyboard')}${soon ? `; ${soon} closing within a week` : ''}), `
    + `${st.filter((s) => s === 'upcoming').length} opening soon and ${count(st.filter((s) => s === 'ic').length, 'interest check')}. `
    + `Pre-orders, and buys that have closed or are in production or shipping, aren’t listed. Checked ${fmt(data.checkedAt.slice(0, 10))}.`;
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
  $('dc-more').addEventListener('click', () => { state.dcShown += 12; renderDiscord(data); });
  for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => { state.view = b.dataset.view; save(STORE.view, state.view); render(data); });
  calendarLinks();
  $('gb-dialog-close').addEventListener('click', () => $('gb-dialog').close());
  $('gb-dialog').addEventListener('click', (e) => { if (e.target === $('gb-dialog')) $('gb-dialog').close(); });
  render(data);
}
// Which sources were read, and which can't be (with the reason).
function sourcesNote(data) {
  const read = data.sourcesRead ?? [];
  const shops = read.filter((x) => x.startsWith('shop:')).length;
  const out = (data.unreadable ?? []).map((u) => `${u.name} (${u.why})`);
  $('sources').textContent = `${shops ? `Also read from ${shops} vendor stores' group buy listings. ` : ''}`
    + (out.length ? `Not read: ${out.join('; ')}. Their group buys still show up when Alexotos, KeyAtlas or Geekhack lists them.` : '');
}

main().finally(() => document.querySelector('.filling')?.classList.remove('filling'));
