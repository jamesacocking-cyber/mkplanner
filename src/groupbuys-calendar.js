// Group buy calendar (James, 2026-12-22): the opening and closing days of the group buys on the
// tracker, for the month view on groupbuys.html and as iCalendar files for a phone's calendar. The
// daily update writes one feed with every listed buy (data/groupbuys/groupbuys.ics, to subscribe to)
// and one file for each buy (data/groupbuys/calendar/). No DOM or Node here, so both sides share it.
import { baseKit, toAUD, isOceania } from './groupbuys-lib.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const longDay = (d) => `${Number(d.slice(8, 10))} ${MONTH_NAMES[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

// One entry for each opening and closing day, oldest first; a buy closing comes before one opening
// on the same day.
export function calendarEvents(items) {
  const out = [];
  for (const item of items) {
    if (DAY_RE.test(item.start ?? '')) out.push({ date: item.start, type: 'opens', item });
    if (DAY_RE.test(item.end ?? '')) out.push({ date: item.end, type: 'closes', item });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type) || a.item.name.localeCompare(b.item.name));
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
// "Keebz N Cables (AU), Delta Key Co (US)": Oceania shops first, at most six
function shopsText(item) {
  const shops = new Map();
  for (const s of [...(item.listings ?? []).map((l) => ({ name: l.shop, region: l.region })), ...(item.vendors ?? [])]) {
    const key = String(s.name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (key && !shops.has(key)) shops.set(key, s);
  }
  const list = [...shops.values()].sort((a, b) => isOceania(b) - isOceania(a));
  return list.length ? list.slice(0, 6).map((s) => (s.region ? `${s.name} (${s.region})` : s.name)).join(', ') + (list.length > 6 ? ' and more' : '') : null;
}

// The words of a calendar entry: { summary, description, reminder }
export function eventText({ type, item }, { fx = null, site = null } = {}) {
  const { start, end } = item;
  const lines = [
    start && end ? `Group buy ${longDay(start)} to ${longDay(end)}` : start ? `Group buy opens ${longDay(start)}` : `Group buy closes ${longDay(end)}`,
    priceText(item, fx),
    shopsText(item) && `Where to buy: ${shopsText(item)}`,
    item.url,
    site && `On the tracker: ${site}groupbuys.html?q=${encodeURIComponent(item.name)}`,
  ];
  return {
    summary: `${item.name} ${type}`,
    description: lines.filter(Boolean).join('\n'),
    reminder: `${item.name} ${type === 'closes' ? 'closes tomorrow' : 'opens today'}`,
  };
}

const compact = (d) => d.replaceAll('-', '');
const nextDay = (d) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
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

// All-day entries: 9 am the day before a buy closes and 9 am the day it opens, in the phone's own time.
const REMINDER = { opens: 'PT9H', closes: '-PT15H' };
function eventLines(ev, opts) {
  const { item, type, date } = ev;
  const text = eventText(ev, opts);
  return [
    'BEGIN:VEVENT',
    `UID:${item.id}-${type}@mkplanner`,
    // from the day the tracker first saw the buy, so the files only change when the buy does
    `DTSTAMP:${compact(DAY_RE.test(item.firstSeen ?? '') ? item.firstSeen : date)}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(date))}`,
    `SUMMARY:${esc(text.summary)}`,
    `DESCRIPTION:${esc(text.description)}`,
    ...(item.url ? [`URL:${item.url.replace(/[\r\n]/g, '')}`] : []),
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(text.reminder)}`,
    `TRIGGER:${REMINDER[type]}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

// An iCalendar file. With a name it's a feed to subscribe to, which phones check for changes twice a day.
export function toICS(items, { name = null, ...opts } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//mkplanner//Group buy tracker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...(name ? [`X-WR-CALNAME:${esc(name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H'] : []),
    ...calendarEvents(items).flatMap((ev) => eventLines(ev, opts)),
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

// Opens Google Calendar with the entry filled in. Google's links can't carry a reminder, so the
// calendar's own default applies.
export function googleLink(ev, opts) {
  const { summary, description } = eventText(ev, opts);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(summary)}`
    + `&dates=${compact(ev.date)}/${compact(nextDay(ev.date))}&details=${encodeURIComponent(description)}`;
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
