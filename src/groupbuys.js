// Renders data/groupbuys/groupbuys.json (written by tools/update-groupbuys.mjs).
import { STATUSES, statusNow, toAUD, audText, money, priceOf, isOceania, onTracker, closings, closing, clockTime, sydneyTime, sydneyToday } from './groupbuys-lib.js';
import { calendarEvents, monthWeeks, calendarMonths, googleLink } from './groupbuys-calendar.js';
import { el, beside, stats, panel, arrowKeys, filterButton, picture } from './page.js';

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
  // links to a search (?q=) show the list; otherwise the view last chosen
  view: (params.get('view') ?? (params.has('q') ? 'list' : load(STORE.view, 'list'))) === 'calendar' ? 'calendar' : 'list',
  q: params.get('q') ?? '',
  sort: params.get('sort') ?? 'closing',
  following: params.get('following') === '1',
  kinds: new Set(storedKinds()),
  follow: new Set(load(STORE.follow, [])),
};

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

let fx = null;
const aud = (k) => toAUD(k.price, k.currency, fx);

const kindName = (i) => (i.category === 'keycaps' ? KINDS.find((k) => k.id === i.profile)?.label ?? 'Keycaps' : `${i.layout} keyboard`);

// Following: a star in each row and in the details. Pressing one changes them all where they are.
function star(id) {
  const b = el('button', { type: 'button', class: 'star', 'data-star': id });
  b.addEventListener('click', () => {
    state.follow.has(id) ? state.follow.delete(id) : state.follow.add(id);
    save(STORE.follow, [...state.follow]);
    if (state.following || state.view === 'calendar') render(); else drawStars();
  });
  return b;
}
function drawStars() {
  for (const b of document.querySelectorAll('[data-star]')) {
    const on = state.follow.has(b.dataset.star);
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Unfollow' : 'Follow');
    b.title = on ? 'Unfollow' : 'Follow';
    b.textContent = on ? '★' : '☆';
    b.closest('.gb-row')?.classList.toggle('followed', on);
  }
  $('following-n').textContent = String(state.follow.size);
}

// The day a buy closes in Sydney, or the closing date it's listed with when no shop's country is known.
const closingDay = (i) => i.closing?.sydney.date ?? i.end;
const shortDay = (d) => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
// How long is left, or until it opens: what to say, whether to hurry, how much of it is left, and the day.
function timing(i) {
  const s = statusNow(i, now);
  if (s === 'live' && i.end) {
    const d = daysUntil(closingDay(i));
    const hours = i.closing ? (i.closing.at - now) / 36e5 : null;
    const text = (hours == null ? d < 0 : hours <= 0) ? 'May have closed'
      : hours != null && hours < 24 ? (hours < 1.5 ? 'About an hour left' : `About ${Math.round(hours)} hours left`)
      : d === 0 ? 'Closes today' : d === 1 ? 'Closes tomorrow' : `${d} days left`;
    const total = i.start && (new Date(i.end) - new Date(i.start)) / DAY;
    const { day = shortDay(closingDay(i)), time = null } = i.closing?.sydney ?? {};
    return { text, soon: d <= 7, left: total > 0 ? Math.min(100, Math.max(3, (d / total) * 100)) : null, before: time || !i.closing ? '' : 'end of ', day, after: time ? `, ${time}` : '' };
  }
  if (s === 'live') return { text: 'Open now' };
  if (s === 'upcoming') {
    const d = i.start ? daysUntil(i.start) : null;
    return { text: d == null ? 'Opening soon' : d <= 0 ? 'Opens today' : d === 1 ? 'Opens tomorrow' : `Opens in ${d} days`, before: '', day: i.start && shortDay(i.start), after: '' };
  }
  const post = i.lastPostAt ?? i.postedAt;
  return { text: s === 'ic' ? 'No dates yet' : 'Check the thread', before: 'last post ', day: post && shortDay(post.slice(0, 10)), after: '' };
}

// One group buy in the list. Its name is the button that shows the details.
function row(i) {
  const t = timing(i);
  const price = priceOf(i, fx);
  const oce = whereToBuy(i).filter((v) => v.oce).map((v) => v.name);
  const open = el('button', { type: 'button', class: 'pg-open', title: i.name }, i.name);
  open.addEventListener('click', () => show(i, true));
  const [weekday, ...date] = (t.day ?? '').split(' ');
  return el('article', { class: 'pg-row gb-row', 'data-id': i.id },
    picture(i.image, 'pg-pic', { width: 240 }),
    el('div', { class: 'gb-name' }, el('h3', {}, open),
      el('p', { class: 'pg-sub pg-cut' }, kindName(i), oce.length ? el('b', { class: 'gb-oce' }, ` · Oceania: ${oce.join(', ')}`) : null)),
    el('div', { class: 'gb-when' },
      el('b', { class: t.soon ? 'soon' : null }, t.text),
      t.left != null && el('span', { class: 'gb-left', 'aria-hidden': 'true' }, el('i', { style: `width:${t.left.toFixed(1)}%` })),
      t.day && el('span', { class: 'pg-sub' }, t.before, el('span', { class: 'gb-wd' }, `${weekday} `), date.join(' '), t.after)),
    el('div', { class: 'gb-price' },
      price ? el('p', { class: 'pg-money', title: `${price.before}${audText(price, fx)}${price.after}` }, price.before ? el('small', {}, 'from ') : null, audText(price, fx)) : el('p', { class: 'pg-sub gb-none' }, 'No price yet'),
      price?.shop && el('p', { class: 'pg-sub pg-cut gb-shop' }, `at ${price.shop}`),
      el('p', { class: 'pg-sub gb-kind' }, i.category === 'keycaps' ? kindName(i).replace('GMK ', '') : i.layout)),
    star(i.id));
}

// Everything known about one group buy, for the details.
const SHOPS_SHOWN = 5;
function detail(i) {
  const s = statusNow(i, now);
  const t = timing(i);
  const price = priceOf(i, fx);
  const vendors = whereToBuy(i);
  const oce = vendors.filter((v) => v.oce);
  // the shop to open: one in Oceania, else the one the price is from, else the cheapest
  const selling = vendors.filter((v) => v.url && v.available !== false);
  const shop = selling.find((v) => v.oce) ?? selling.find((v) => v.name.toLowerCase() === price?.shop?.toLowerCase()) ?? selling[0];
  const rows = vendors.map((v, n) => el('tr', { class: v.oce ? 'oce' : null, hidden: n >= SHOPS_SHOWN },
    el('td', {}, v.url ? el('a', { href: v.url, target: '_blank', rel: 'noopener' }, v.name) : el('b', {}, v.name), ' ', el('span', { class: 't' }, v.region ?? '')),
    el('td', { class: 't' }, v.available === false ? 'sold out' : v.at && s !== 'ic' ? `${v.at > now ? 'to' : 'was to'} ${sydneyTime(v.at).text.replace(/^end of /, '')}` : ''),
    el('td', {}, v.price ? `${v.base ? 'base ' : ''}${audText(v, fx)}${v.part ? '*' : ''}` : '')));
  const more = vendors.length > SHOPS_SHOWN && el('button', { type: 'button', class: 'pg-link' }, `▸ ${vendors.length - SHOPS_SHOWN} more shops`);
  if (more) more.addEventListener('click', () => { rows.forEach((r) => { r.hidden = false; }); more.remove(); });
  const calendar = calendarList(i);
  const add = calendar && el('button', { type: 'button', class: 'pg-chip big', 'aria-expanded': 'false' }, '+ Calendar');
  if (add) add.addEventListener('click', () => { calendar.hidden = !calendar.hidden; add.setAttribute('aria-expanded', String(!calendar.hidden)); });
  const planned = i.category === 'keyboards' && ['live', 'upcoming'].includes(s);
  const viewerProfile = i.profile === 'MTNU' ? 'mtnu' : 'gmk-cherry';
  return [
    el('a', { class: 'gb-pic', href: i.url, target: '_blank', rel: 'noopener', tabindex: '-1' }, picture(i.image, 'pg-hero', { alt: i.name, width: 900, text: i.image ? 'Picture unavailable' : 'No picture' })),
    el('div', { class: 'pg-in' },
      el('div', { class: 'pg-meta' },
        el('span', { class: `st ${s}` }, STATUSES[s]),
        el('b', { class: t.soon ? 'soon' : null }, t.text),
        el('span', {}, kindName(i)),
        i.kind && !['GB', 'IC'].includes(i.kind) && el('span', {}, i.kind)),
      el('div', { class: 'gb-title' }, el('h2', {}, i.name), star(i.id)),
      price && el('div', {},
        el('p', { class: 'pg-big' }, price.before ? el('small', {}, 'from ') : null, audText(price, fx)),
        el('p', { class: 'pg-sub' }, price.after.trim(),
          price.currency !== 'AUD' && aud(price) != null ? ` (${money(price.price, price.currency)})` : null)),
      i.closing && s !== 'ic' && closingLine(i),
      el('p', { class: 'pg-sub' }, [
        (i.start || i.end) && `Group buy ${range(i.start, i.end)}`,
        i.designer && `by ${i.designer}`,
        i.eta && `expected ${i.eta.replace(/^eta[:\s]*/i, '')}`].filter(Boolean).join(' · ')),
      i.update?.text && el('p', { class: 'update' }, el('time', { datetime: i.update.date }, `Update ${fmt(i.update.date)}`), i.update.text),
      vendors.length ? [
        el('p', { class: 'pg-lab' }, `Where to buy (${vendors.length})`),
        el('table', { class: 'pg-table' }, el('tbody', {}, rows)),
        more,
        !oce.length && el('p', { class: 'pg-note' }, 'No Oceania shop listed.'),
        ...priceNotes(i, vendors).map((n) => el('p', { class: 'pg-note' }, n)),
      ] : null,
      i.kits?.length > 1 && el('details', { class: 'pg-more' }, el('summary', {}, `${i.kits.length} kits`),
        el('table', { class: 'pg-table' }, el('tbody', {}, i.kits.map((k) => el('tr', {},
          el('td', {}, k.name), el('td', { class: 't' }, k.currency === 'AUD' ? '' : money(k.price, k.currency)), el('td', {}, audText(k, fx))))))),
      el('p', { class: 'gb-links' }, sourceLinks(i)),
      el('div', { class: 'pg-acts' },
        calendar,
        shop ? el('a', { class: 'pg-chip big dark wide', href: shop.url, target: '_blank', rel: 'noopener' }, `Open ${shop.name} ↗`) : null,
        add,
        planned && el('a', { class: 'pg-chip big', href: `planner.html?board=${encodeURIComponent(i.id)}` }, 'Plan this build'),
        i.viewerSet && el('a', { class: 'pg-chip big', href: `viewer.html?set=${encodeURIComponent(i.viewerSet)}&profile=${viewerProfile}` }, 'Preview in 3D'))),
  ];
}

// "Closes about 4 pm Wed 23 Dec, Sydney time (Keybay, CA)"
function closingLine(i) {
  const c = i.closing;
  return el('p', { class: 'closes', title: `Its closing date is ${fmt(c.end)}, with no time given, so this is the midnight that ends that day where the shop is. It can close earlier.` },
    `${c.at > now ? 'Closes' : 'Was due to close'} ${c.sydney.time ? 'about' : 'at the'} `, el('b', {}, c.sydney.text), `, Sydney time (${c.name}, ${c.region})`,
    c.others && el('span', {}, `; other shops up to ${c.others.text}`));
}

// Adding a group buy's opening and closing days to a calendar: its own file (with reminders) or Google.
function calendarList(i) {
  const days = calendarEvents([i], now).filter((e) => e.date >= today);
  if (!days.length) return null;
  const opts = { fx, site: new URL('.', location.href).href };
  return el('ul', { class: 'addcal wide', hidden: true },
    i.ics && el('li', {}, el('a', { href: `data/groupbuys/${i.ics}` }, 'iPhone, Mac or Outlook (.ics file)'), ', with reminders'),
    ...days.map((e) => el('li', {}, el('a', { href: googleLink(e, opts), target: '_blank', rel: 'noopener' }, `Google Calendar: ${e.type === 'opens' ? 'opening day' : e.time ? 'closing time' : 'closing day'}`))));
}

// One row per shop, Oceania first, then cheapest first, with prices for only part of a board after the rest.
function whereToBuy(i) {
  return closings(i).map((v) => ({ ...v, oce: isOceania(v) }))
    .sort((a, b) => b.oce - a.oce || !!a.part - !!b.part || (aud(a) ?? Infinity) - (aud(b) ?? Infinity));
}
function priceNotes(i, shops) {
  return [
    shops.some((v) => v.part) && '* Well below a complete kit’s price, so probably for only part of the board.',
    i.checked?.parts && `These prices can leave out the ${new Intl.ListFormat('en-AU').format(i.checked.parts)}, which you buy separately.`,
  ].filter(Boolean);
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

// The list's headings, with what order each is in when sorted by closing date.
const GROUPS = [
  ['live', 'Open now', 'closing soonest first'],
  ['upcoming', 'Opening soon', 'next to open first'],
  ['ic', 'Interest checks', 'latest activity first'],
  ['unknown', 'Status not clear', 'latest activity first'],
];
const SORTED = { update: 'latest activity first', new: 'newest first', price: 'lowest price first' };

let data = null;
let details = null;
let shown = null; // the group buy in the details
function show(i, open = false) {
  shown = i.id;
  for (const r of document.querySelectorAll('.gb-row')) {
    const on = r.dataset.id === i.id;
    r.classList.toggle('on', on);
    r.querySelector('.pg-open').setAttribute('aria-current', String(on));
  }
  details.content.replaceChildren(...detail(i));
  drawStars();
  if (open && (!beside.matches || state.view === 'calendar')) details.open();
}

function render() {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (i) => [i.name, i.title, i.designer, i.starter, i.profile, i.layout, i.eta, ...(i.vendors ?? []).map((v) => `${v.name} ${v.region}`), ...(i.listings ?? []).map((v) => `${v.shop} ${v.region}`)].join(' ').toLowerCase();
  const list = data.items.filter((i) =>
    (!state.following || state.follow.has(i.id)) &&
    (state.following || state.kinds.has(kindOf(i))) &&
    words.every((w) => hay(i).includes(w)));
  const ending = (i) => (statusNow(i, now) === 'upcoming' ? i.start : (i.closing?.at ?? (i.end && clockTime(i.end, 24)))?.toISOString()) ?? '9999';
  const activity = (i) => String(i.update?.date > (i.lastPostAt ?? '') ? i.update.date : i.lastPostAt ?? i.postedAt ?? '');
  const price = (i) => { const p = priceOf(i, fx); return p ? aud(p) ?? Infinity : Infinity; };
  const latest = (a, b) => activity(b).localeCompare(activity(a));
  const by = {
    closing: (a, b) => (['live', 'upcoming'].includes(statusNow(a, now)) ? ending(a).localeCompare(ending(b)) : latest(a, b)),
    update: latest,
    new: (a, b) => String(b.postedAt).localeCompare(String(a.postedAt)),
    price: (a, b) => price(a) - price(b),
  }[state.sort] ?? (() => 0);
  // open first, then opening soon, then interest checks, each in the order chosen
  const groups = GROUPS.map(([id, title, order]) => ({ title, order: SORTED[state.sort] ?? order, items: list.filter((i) => statusNow(i, now) === id).sort(by) })).filter((g) => g.items.length);
  const calendar = state.view === 'calendar';
  $('list').hidden = calendar;
  $('cal').hidden = !calendar;
  $('sort').hidden = calendar;
  const none = list.length ? null : el('div', { class: 'empty' }, state.following && !state.follow.size
    ? 'You’re not following anything yet. Tap ☆ on a group buy to follow it.'
    : state.following ? 'Nothing you follow is open right now.'
    : state.q ? 'Nothing matches.' : 'No group buys of these kinds are open right now. Turn on another kind above.');
  if (calendar) renderCalendar(groups.flatMap((g) => g.items), none);
  else {
    $('grid').replaceChildren(...(none ? [none] : groups.flatMap((g) => [
      el('h2', { class: 'pg-group' }, g.title, el('small', {}, `${g.items.length} · ${g.order}`)),
      el('div', { class: 'pg-rows' }, g.items.map(row))])));
    $('side').hidden = !list.length;
  }
  if (list.length && !details.sheet.open) show(list.find((i) => i.id === shown) ?? groups[0].items[0]);
  drawStars();
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', String(state.kinds.has(b.dataset.kind)));
  $('following').setAttribute('aria-pressed', String(state.following));
  filtersOn((state.kinds.size < KINDS.length ? 1 : 0) + (state.sort !== 'closing' ? 1 : 0));

  const q = new URLSearchParams();
  if (calendar) q.set('view', 'calendar');
  if (state.q) q.set('q', state.q);
  if (state.sort !== 'closing') q.set('sort', state.sort);
  if (state.following) q.set('following', '1');
  if (params.get('theme')) q.set('theme', params.get('theme'));
  try { history.replaceState(null, '', q.size ? '?' + q : location.pathname); } catch { /* sandboxed */ }
  save(STORE.kinds, [...state.kinds]);
}
const filtersOn = filterButton($('filter'), $('filters'));

// ---------- Calendar view ----------
// The months ahead with each opening and closing day; on phones, a list of just those days. Tapping
// a group buy opens its details.
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function renderCalendar(list, none) {
  const events = calendarEvents(list, now);
  const byDay = new Map();
  for (const ev of events) byDay.set(ev.date, [...(byDay.get(ev.date) ?? []), ev]);
  const months = none ? [] : calendarMonths(events, today);
  $('cal-months').replaceChildren(...(none ? [none] : months.map((m) => monthView(m, byDay))));
  const undated = list.filter((i) => !calendarEvents([i]).length);
  $('cal-undated').replaceChildren(...(undated.length ? [
    el('h2', { class: 'section' }, 'No dates yet'),
    el('p', { class: 'cal-note' }, 'Mostly interest checks. They appear in the calendar once a source gives them dates.'),
    el('div', { class: 'undated' }, undated.map((i) => entryButton(i, STATUSES[statusNow(i, now)], 'ic'))),
  ] : []));
}
function monthView({ year, month }, byDay) {
  const name = new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const days = monthWeeks(year, month).flat().map((d) => {
    if (!d) return el('div', { class: 'day out' });
    const entries = byDay.get(d) ?? [];
    return el('div', { class: ['day', entries.length && 'has', d < today && 'past', d === today && 'today'].filter(Boolean).join(' ') },
      el('time', { class: 'd', datetime: d }, el('span', { class: 'wd' }, fmt(d, { weekday: 'short' }), ' '), String(Number(d.slice(8))), el('span', { class: 'mo' }, ' ', fmt(d, { month: 'short' }))),
      entries.length ? el('div', { class: 'evs' }, entries.map((ev) => entryButton(ev.item, ev.type === 'opens' ? 'Opens' : ev.time ? `Closes ~${ev.time}` : 'Closes', ev.type))) : null);
  });
  return el('section', { class: 'cal-month', 'aria-label': name },
    el('h2', { class: 'section' }, name),
    days.some((d) => d.classList.contains('has') && !d.classList.contains('past')) ? null
      : el('p', { class: 'cal-note none' }, days.some((d) => d.classList.contains('has')) ? 'Nothing else opens or closes this month.' : 'Nothing opens or closes this month.'),
    el('div', { class: 'cal-grid' }, WEEKDAYS.map((w) => el('div', { class: 'dow' }, w)), days));
}
function entryButton(i, what, cls) {
  const b = el('button', { type: 'button', class: `ev ${cls}`, title: i.name },
    el('span', { class: 'what' }, what), ' ', el('span', { class: 'nm' }, state.follow.has(i.id) ? '★ ' : null, i.name));
  b.addEventListener('click', () => show(i, true));
  return b;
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

function kindButtons() {
  const counts = {};
  for (const i of data.items) counts[kindOf(i)] = (counts[kindOf(i)] ?? 0) + 1;
  $('kinds').replaceChildren(...KINDS.map((k) => {
    const b = el('button', { type: 'button', 'data-kind': k.id, title: k.title }, k.label, el('span', { class: 'n' }, String(counts[k.id] ?? 0)));
    b.addEventListener('click', () => { state.kinds.has(k.id) ? state.kinds.delete(k.id) : state.kinds.add(k.id); render(); });
    return b;
  }));
}

async function main() {
  try {
    const res = await fetch('data/groupbuys/groupbuys.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch {
    $('grid').replaceChildren(el('div', { class: 'empty' }, 'The group buy list hasn’t been fetched yet. It fills in when the daily GitHub Action first runs (Actions → Group buys → Run workflow).'));
    $('side').hidden = true;
    return;
  }
  fx = data.fx;
  // only group buys that are open or about to open, and interest checks (see onTracker)
  data.items = data.items.filter((i) => onTracker(i, now));
  for (const i of data.items) i.closing = closing(i, now);
  const count = (s) => data.items.filter((i) => statusNow(i, now) === s).length;
  const soon = data.items.filter((i) => statusNow(i, now) === 'live' && i.end && daysUntil(closingDay(i)) <= 7).length;
  $('summary').replaceChildren(...stats([[count('live'), 'open now'], ...(soon ? [[soon, 'closing within a week']] : []), [count('upcoming'), 'opening soon'], [count('ic'), count('ic') === 1 ? 'interest check' : 'interest checks']]));
  $('checked').textContent = `Checked ${new Date(data.checkedAt).toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short' })}`;
  sourcesNote(data);
  $('fx').textContent = fx?.perAUD
    ? `Prices are what shops charge Australians, where they say. Those in other currencies are converted at the European Central Bank's rate for ${fmt(fx.date)} (1 AUD = ${fx.perAUD.USD.toFixed(4)} USD = ${fx.perAUD.EUR.toFixed(4)} EUR), before shipping, card fees and any GST an overseas shop adds.`
    : 'Prices are in the currency the thread gives until the first exchange rate is fetched.';
  details = panel($('side'), 'Group buy');
  kindButtons();
  $('controls').hidden = false;
  $('q').value = state.q;
  $('sort').value = state.sort;
  $('q').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
  $('following').addEventListener('click', () => { state.following = !state.following; render(); });
  for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => { state.view = b.dataset.view; save(STORE.view, state.view); render(); });
  arrowKeys($('grid'));
  calendarLinks();
  render();
  // a link to one group buy (from the home page or a calendar entry) opens it straight away
  const only = document.querySelectorAll('.gb-row');
  if (params.get('q') && only.length === 1 && !beside.matches) show(data.items.find((i) => i.id === only[0].dataset.id), true);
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
