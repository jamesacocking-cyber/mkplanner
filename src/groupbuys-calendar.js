// Group buy calendar (James, 2026-12-22): the opening and closing days of the group buys on the
// tracker, for the month view on groupbuys.html and as iCalendar files for a phone's calendar. The
// daily update writes one feed with every listed buy (data/groupbuys/groupbuys.ics, to subscribe to)
// and one file for each buy (data/groupbuys/calendar/). No DOM or Node here, so both sides share it.
// Closing entries are at the estimated closing time in Sydney (see closing() in groupbuys-lib.js).
import { baseKit, toAUD, isOceania, shopsOf, closingShops, closing, clockTime, sydneyTime } from './groupbuys-lib.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const longDay = (d) => `${Number(d.slice(8, 10))} ${MONTH_NAMES[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

// One entry for each opening and closing day, oldest first; a buy closing comes before one opening on the
// same day. A closing with an estimated time has it as `at` (a Date) and `time` ("4 pm", in Sydney); one at
// the end of a Sydney day, or with no estimate, is for the whole day.
export function calendarEvents(items, now = new Date()) {
  const out = [];
  for (const item of items) {
    if (DAY_RE.test(item.start ?? '')) out.push({ date: item.start, type: 'opens', item });
    if (DAY_RE.test(item.end ?? '')) {
      const c = closing(item, now);
      out.push({ date: c?.sydney.date ?? item.end, type: 'closes', item, ...(c?.sydney.time ? { at: c.at, time: c.sydney.time } : {}) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type) || (a.at ?? Infinity) - (b.at ?? Infinity) || a.item.name.localeCompare(b.item.name));
}

// A month as weeks of seven days, Monday first; days outside the month are null.
export function monthWeeks(year, month) { // month: 0 = January
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, d) => `${year}-${pad(month + 1)}-${pad(d + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

// The months to show: from today's month to the last month with an event, at most a year.
export function calendarMonths(events, today) {
  const month = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
  const first = month(today);
  const last = Math.min(first + 11, events.reduce((m, e) => Math.max(m, month(e.date)), first));
  return Array.from({ length: last - first + 1 }, (_, n) => ({ year: Math.floor((first + n) / 12), month: (first + n) % 12 }));
}

// ---------- Calendar files ----------
const SYMBOL = { USD: 'US$', EUR: '€', GBP: '£', CAD: 'C$', SGD: 'S$', CNY: '¥', KRW: '₩', AUD: 'A$' };
function priceText(item, fx) {
  const kit = baseKit(item.kits);
  if (kit?.price == null) return null;
  const orig = `${SYMBOL[kit.currency] ?? `${kit.currency} `}${kit.price}`;
  const aud = toAUD(kit.price, kit.currency, fx);
  const price = kit.currency === 'AUD' || aud == null ? orig : `A$${Math.round(aud)} (${orig})`;
  return kit.name === 'From' ? `From ${price}` : `${kit.name}${/kit\b/i.test(kit.name) ? '' : ' kit'} ${price}`;
}
const shopName = (s) => (s.region ? `${s.name} (${s.region})` : s.name);
// "Where to buy: Keebz N Cables (AU), Delta Key Co (EU)": Oceania shops first, at most six
function shopsText(item) {
  const shops = shopsOf(item).sort((a, b) => isOceania(b) - isOceania(a));
  return shops.length ? `Where to buy: ${shops.slice(0, 6).map(shopName).join(', ')}${shops.length > 6 ? ' and more' : ''}` : null;
}
// "Estimated closing times in Sydney:" and a line for each shop, Oceania first, then in the order they close
function closingText(item) {
  const shops = closingShops(item).sort((a, b) => isOceania(b) - isOceania(a));
  return shops.length ? ['Estimated closing times in Sydney:', ...shops.map((s) => `${shopName(s)}: ${sydneyTime(s.at).text}`)].join('\n') : null;
}

// The words of a calendar entry: { summary, description, reminder }
export function eventText({ type, item, time }, { fx = null, site = null } = {}) {
  const { start, end } = item;
  const lines = [
    start && end ? `Group buy ${longDay(start)} to ${longDay(end)}` : start ? `Group buy opens ${longDay(start)}` : `Group buy closes ${longDay(end)}`,
    priceText(item, fx),
    (type === 'closes' && closingText(item)) || shopsText(item),
    item.url,
    site && `On the tracker: ${site}groupbuys.html?q=${encodeURIComponent(item.name)}`,
  ];
  return {
    summary: `${item.name} ${type}${time ? ' (est.)' : ''}`,
    description: lines.filter(Boolean).join('\n'),
    reminder: `${item.name} ${type === 'opens' ? 'opens today' : time ? `closes tomorrow, about ${time}` : 'closes tomorrow'}`,
  };
}

const compact = (d) => d.replaceAll('-', '');
const addDays = (d, n) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const stamp = (at) => at.toISOString().replace(/[-:]|\.\d+/g, ''); // 20261223T050000Z
// RFC 5545: backslashes, semicolons, commas and line breaks in text are escaped ...
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// ... and lines over 75 bytes are folded: a line break and a space, never inside a character.
const bytes = (s) => new TextEncoder().encode(s).length;
export function foldLine(line) {
  if (bytes(line) <= 75) return line;
  const out = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = bytes(ch);
    if (size + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0; }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

// Reminders: 9 am the day before a buy closes and 9 am the day it opens. An all-day entry starts at midnight
// where the phone is; for one with a time it's 9 am in Sydney.
function reminder({ type, date, at }) {
  if (type === 'opens') return 'PT9H';
  if (!at) return '-PT15H';
  const minutes = (at - clockTime(addDays(date, -1), 9)) / 6e4;
  return `-PT${Math.floor(minutes / 60)}H${minutes % 60 ? `${minutes % 60}M` : ''}`;
}
function eventLines(ev, opts) {
  const { item, type, date, at } = ev;
  const text = eventText(ev, opts);
  return [
    'BEGIN:VEVENT',
    `UID:${item.id}-${type}@mkplanner`,
    // from the day the tracker first saw the buy, so the files only change when the buy does
    `DTSTAMP:${compact(DAY_RE.test(item.firstSeen ?? '') ? item.firstSeen : date)}T000000Z`,
    // with a time and no end, it takes up no time in the calendar
    ...(at ? [`DTSTART:${stamp(at)}`] : [`DTSTART;VALUE=DATE:${compact(date)}`, `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`]),
    `SUMMARY:${esc(text.summary)}`,
    `DESCRIPTION:${esc(text.description)}`,
    ...(item.url ? [`URL:${item.url.replace(/[\r\n]/g, '')}`] : []),
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(text.reminder)}`,
    `TRIGGER:${reminder(ev)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

// An iCalendar file. With a name it's a feed to subscribe to, which phones check for changes twice a day.
export function toICS(items, { name = null, now = new Date(), ...opts } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//mkplanner//Group buy tracker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...(name ? [`X-WR-CALNAME:${esc(name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H'] : []),
    ...calendarEvents(items, now).flatMap((ev) => eventLines(ev, opts)),
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

// Opens Google Calendar with the entry filled in. Google's links can't carry a reminder, so the
// calendar's own default applies.
export function googleLink(ev, opts) {
  const { summary, description } = eventText(ev, opts);
  const dates = ev.at ? `${stamp(ev.at)}/${stamp(ev.at)}` : `${compact(ev.date)}/${compact(addDays(ev.date, 1))}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(summary)}`
    + `&dates=${dates}&details=${encodeURIComponent(description)}`;
}

// The per-buy files for the daily update: Map of file name → contents, and each item's file name.
export function calendarFiles(items, opts) {
  const files = new Map();
  const names = new Map();
  for (const item of items) {
    if (!calendarEvents([item]).length) continue;
    const slug = String(item.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'group-buy';
    let name = `${slug}.ics`;
    for (let n = 2; files.has(name); n++) name = `${slug}-${n}.ics`;
    files.set(name, toICS([item], opts));
    names.set(item.id, name);
  }
  return { files, names };
}
