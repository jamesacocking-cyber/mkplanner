// The Calendar tab of the typing test: twelve months of days, or one month in full, coloured by the
// average speed or accuracy of each day, with the tests of the day that's picked beside them.
import { monthWeeks } from './month-weeks.js';
import { beside, choice, el, panel, redraw } from './page.js';
import { dayOf, gather, midnight, scaleEnds, summary } from './typing-history.js';
import { duration, testName } from './typing-lib.js';
import { $, MEASURES, change, changeInWords, clock, fullDay, fullMonth, hideTip, measuresOf, percent, plural, showTip, whole } from './typing-parts.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// a month is a number, counted from the year 0, so that months can be added and compared
const monthNo = (at) => new Date(at).getFullYear() * 12 + new Date(at).getMonth();
const monthDate = (n) => new Date(Math.floor(n / 12), n % 12, 1);
const monthName = (n, options) => monthDate(n).toLocaleDateString('en-AU', options);
const dateOf = (day) => new Date(`${day}T12:00`);

/**
 * Sets the tab up. `settings` holds what was picked last: `view`, 'year' or 'month' ('' to begin with),
 * and `show`, 'wpm' or 'acc'. The function that comes back draws a list of tests; `any` says whether
 * there are others that the filters leave out.
 */
export function makeCalendar({ settings, saveSettings, boardName }) {
  const details = panel($('daySide'), 'A day of typing');
  details.sheet.classList.add('plain');
  let list = [], streaks = false, days = new Map(), months = new Map();
  let at = null; // the month to show, on its own or among the twelve
  let picked = null; // the day whose tests are listed

  const isYear = () => (settings.view || (months.size > 2 ? 'year' : 'month')) === 'year';
  const measures = () => measuresOf(streaks);
  /** The months in view, first and last. Twelve are always counted back from this month. */
  const inView = () => {
    const now = monthNo(Date.now()), end = isYear() ? now - 12 * Math.floor((now - at) / 12) : at;
    return [isYear() ? end - 11 : at, end];
  };
  /** The tests from one time until another. */
  const during = (from, to) => list.filter((r) => r.at >= from && r.at < to);
  /** The last month up to `n` that has tests whose speeds compare, or null. */
  const monthBy = (n) => [...months].reduce((best, [k, m]) => (k <= n && m.runs && (best === null || k > best) ? k : best), null);

  /** Another month, or another way of looking at them. */
  function update({ month = at, ...picks }) {
    at = month;
    Object.assign(settings, picks);
    saveSettings();
    redraw(draw);
    $('say').textContent = $('calBar').querySelector('h2').textContent;
  }

  function draw() {
    const key = measures()[settings.show === 'acc' ? 1 : 0], m = MEASURES[key];
    const [lo, hi] = scaleEnds([...days.values()].filter((d) => d.runs).map((d) => d[key]), m.least, m.top);
    const heat = (v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    drawBar(m, lo, hi);
    if (isYear()) drawYear(key, heat); else drawMonth(key, heat);
    pick(picked);
  }

  function drawBar(m, lo, hi) {
    const year = isYear(), [start, end] = inView();
    const short = { month: 'short', year: 'numeric' };
    const turn = (id, label, sign, to, ok) => el('button', { type: 'button', class: 'pg-chip', 'data-pick': id, 'aria-label': label, 'aria-disabled': String(!ok), onclick: () => { if (ok) update({ month: to }); } }, sign);
    $('calBar').replaceChildren(
      turn('back', year ? 'The 12 months before' : 'The month before', '‹', start - 1, start > Math.min(...months.keys())),
      turn('on', year ? 'The 12 months after' : 'The month after', '›', end + (year ? 12 : 1), end < monthNo(Date.now())),
      el('h2', {}, year ? `${monthName(start, short)} to ${monthName(end, short)}` : fullMonth(monthDate(at))),
      el('div', { class: 'seg', role: 'group', 'aria-label': 'How much to show' }, choice('year', year, '', () => update({ view: 'year' }), 'Year'), choice('month', !year, '', () => update({ view: 'month' }), 'Month')),
      el('div', { class: 'seg', role: 'group', 'aria-label': 'What the colours show' }, ['wpm', 'acc'].map((show, i) => choice(show, settings.show === show, '', () => update({ show }), MEASURES[measures()[i]].name))),
      el('span', { class: 'ty-scale' }, `≤ ${m.tick(lo)}`, el('span', { class: 'ty-ramp' }), `≥ ${m.tick(hi)}${m.after}`),
      el('p', { class: 'pg-note' }, inShort(year, start, end)),
    );
  }

  /** The time in view added up, and against the 12 months or the month before it. */
  function inShort(year, start, end) {
    const between = (a, b) => summary(during(monthDate(a), monthDate(b + 1)), streaks);
    const now = between(start, end);
    if (!now.n) return 'No tests in this time.';
    const typed = [...days.values()].filter((d) => d.at >= monthDate(start) && d.at < monthDate(end + 1)).length;
    const last = monthBy(start - 1), before = year ? between(start - 12, end - 12) : last === null ? { runs: 0 } : between(last, last);
    const than = year ? 'the 12 months before' : last && monthName(last, { month: 'long', ...(Math.floor(last / 12) !== Math.floor(start / 12) && { year: 'numeric' }) });
    return [
      `${plural(now.n, 'test')} on ${plural(typed, 'day')}`, now.runs > 0 && [', averaging ', measures().map((k, i) => [i > 0 && ' and ', el('b', {}, MEASURES[k].exact(now[k]))])],
      now.runs > 0 && before.runs > 0 && `. That’s ${changeInWords(now, before, streaks)} ${than}`, '.',
    ];
  }

  function dayButton(d, key, heat, ...inside) {
    const s = days.get(d), t = s.runs ? heat(s[key]) : 0;
    const name = fullDay(dateOf(d)), said = s.runs ? measures().map((k) => MEASURES[k].text(s[k])).join(', ') : 'No mistakes runs only', count = plural(s.n, 'test');
    return el('button', {
      type: 'button', class: `ty-day${s.runs ? ' known' : ''}${t > 0.7 ? ' hot' : ''}`, style: `--t:${t.toFixed(3)}`, 'data-day': d, 'aria-label': `${name}: ${said}, ${count}`,
      onclick: () => pick(d, true), onpointerenter: (e) => { if (e.pointerType === 'mouse') showTip(e.currentTarget, name, said, count); }, onpointerleave: hideTip,
    }, inside);
  }

  /** Twelve small months. On a phone their days are too small to tap, so there each month is one button. */
  function drawYear(key, heat) {
    const m = MEASURES[key];
    $('days').className = 'ty-year';
    $('days').replaceChildren(...Array.from({ length: 12 }, (_, i) => inView()[0] + i).map((n) => {
      const s = months.get(n), was = months.get(monthBy(n - 1));
      return el('section', { class: 'ty-mini', 'aria-label': fullMonth(monthDate(n)) },
        el('h3', {},
          el('button', { type: 'button', class: 'ty-open', 'data-pick': `month-${n}`, onclick: () => update({ view: 'month', month: n }) }, monthName(n, { month: 'short' }), n % 12 === 0 && ` ${n / 12}`),
          s?.runs > 0 && el('b', {}, m.exact(s[key]).split(' ')[0], el('span', {}, m.after)), s?.runs > 0 && was && change(s, was, key)),
        el('div', { class: 'ty-week' }, WEEKDAYS.map((w) => el('i', { 'aria-hidden': 'true' }, w[0])), monthWeeks(Math.floor(n / 12), n % 12).flat().map((d) => (!d ? el('i')
          : !days.has(d) ? el('span', { class: 'ty-day' }) : dayButton(d, key, heat, days.get(d).runs ? whole(days.get(d)[key]) : '·')))));
    }));
  }

  /** One month with room for the figures, and each week added up at its end. */
  function drawMonth(key, heat) {
    const other = measures().find((k) => k !== key);
    const split = (text) => { const [, figure, unit] = /^([\d.,]+)(.*)$/.exec(text); return [figure, el('span', { class: unit === '%' ? '' : 'word' }, unit)]; }; // the unit is left out where there's no room
    const figures = (s) => [
      s.runs > 0 && [el('b', {}, split(MEASURES[key].text(s[key]))), el('span', { class: 'also' }, split(MEASURES[other].text(s[other])))],
      el('span', { class: 'also count' }, split(plural(s.n, 'test'))),
    ];
    $('days').className = `ty-month${key === 'acc' ? ' fine' : ''}`;
    $('days').replaceChildren(
      ...[...WEEKDAYS, 'Week'].map((w) => el('i', { 'aria-hidden': 'true' }, w)),
      ...monthWeeks(Math.floor(at / 12), at % 12).flatMap((week) => {
        const typed = week.filter(Boolean), s = summary(during(midnight(dateOf(typed[0])), midnight(dateOf(typed.at(-1)), 1)), streaks);
        return [...week.map((d) => {
          if (!d) return el('i');
          const no = el('span', { class: 'no' }, String(Number(d.slice(8))));
          const cell = days.has(d) ? dayButton(d, key, heat, no, figures(days.get(d))) : el('span', { class: 'ty-day' }, no);
          cell.classList.toggle('today', d === dayOf(Date.now()));
          return cell;
        }), s.n ? el('span', { class: 'ty-sum' }, el('span', { class: 'sr' }, 'This week: '), figures(s)) : el('i')];
      }),
    );
  }

  /** Mark a day and list its tests: beside the calendar where there's room, or in a sheet once it's `asked` for. */
  function pick(d, asked = false) {
    picked = d;
    hideTip();
    const all = [...$('days').querySelectorAll('button.ty-day')];
    const stop = all.find((b) => b.dataset.day === d) ?? all.at(-1); // where the tab key lands; the arrow keys go on from there
    for (const b of all) { b.setAttribute('aria-pressed', String(b.dataset.day === d)); b.tabIndex = b === stop ? 0 : -1; }
    drawDay(d);
    if (asked && !beside.matches) details.open();
  }

  function drawDay(d) {
    const s = days.get(d), start = midnight(dateOf(d));
    const before = summary(during(midnight(start, -30), start), streaks);
    const compared = changeInWords(s, before, streaks);
    details.content.replaceChildren(el('div', { class: 'pg-in' },
      el('h2', {}, fullDay(start)),
      s.runs > 0 && el('div', { class: 'ty-bigs' }, measures().map((k) => el('div', { class: 'ty-big' }, el('b', {}, k === 'acc' ? percent(s[k]) : whole(s[k])), el('span', {}, { wpm: 'wpm', acc: 'accuracy', streak: 'keys' }[k])))),
      el('p', { class: 'pg-note' }, s.runs > 0 && `The average of ${plural(s.runs, 'test')}, the fastest at ${whole(s.best)} wpm. `, `${duration(s.ms)} of typing.`,
        s.runs > 0 && before.runs > 0 && ` ${compared[0].toUpperCase()}${compared.slice(1)} your average over the 30 days before.`),
      el('table', { class: 'pg-table' }, el('tbody', {}, during(start, midnight(start, 1)).map((r) => el('tr', {},
        el('td', {}, testName(r), el('div', { class: 't' }, [clock(r.at), r.board && boardName(r.board)].filter(Boolean).join(', '))),
        el('td', {}, `${whole(r.wpm)} wpm`, el('div', { class: 't' }, r.mode === 'flawless' ? plural(r.streak, 'key') : percent(r.acc)))))))));
  }

  // the arrow keys go to a day with tests: left and right to the next one, up and down at least a week on
  $('days').addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const all = [...$('days').querySelectorAll('button.ty-day')], from = document.activeElement;
    if (!step || !all.includes(from)) return;
    e.preventDefault();
    const to = dayOf(midnight(dateOf(from.dataset.day), step));
    const next = step < 0 ? all.findLast((b) => b.dataset.day <= to) : all.find((b) => b.dataset.day >= to);
    if (!next) return;
    if (beside.matches) pick(next.dataset.day);
    next.focus();
  });

  return (tests, any) => {
    const atEnd = picked === [...days.keys()].at(-1); // then it moves on to a new day
    list = tests;
    streaks = list.length > 0 && list.every((r) => r.mode === 'flawless');
    days = new Map(gather(list, 'day', streaks).map((d) => [dayOf(d.at), d]));
    months = new Map(gather(list, 'month', streaks).map((m) => [monthNo(m.at), m]));
    for (const id of ['calBar', 'daySide']) $(id).hidden = !days.size;
    if (!days.size) return $('days').replaceChildren(el('p', { class: 'ty-empty' }, any ? 'No scores match. Try another test or keyboard.' : 'Finish a test and its day fills in here.'));
    if (atEnd || !days.has(picked)) picked = [...days.keys()].at(-1);
    at ??= Math.max(...months.keys());
    const [from, to] = inView();
    if (![...months.keys()].some((n) => n >= from && n <= to)) at = Math.max(...months.keys()); // not a blank page, when the filters change
    redraw(draw);
  };
}
