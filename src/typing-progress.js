// The Progress tab of the typing test: the best results, how your averages compare with the same
// length of time before, and speed and accuracy over the days, weeks or months you've been typing.
import { lineChart } from './line-chart.js';
import { daysSince, gather, lately, midnight, natural, period, sinceStart } from './typing-history.js';
import { duration, records, testKey, testName } from './typing-lib.js';
import { $, MEASURES, NO_MATCH, button, change, date, day, el, fullMonth, makeTable, measuresOf, nothing, percent, plural, tile, whole } from './typing-parts.js';

const PERIODS = [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']];
const short = { day: 'numeric', month: 'short', year: 'numeric' };
const dates = new Intl.DateTimeFormat('en-AU', short), withWeekday = date({ weekday: 'short', ...short });
/** What to call each stretch that the averages are taken over; `rest` is how long a break in them is nothing out of the ordinary. */
const NAMES = {
  day: { title: 'Day by day', head: 'Day', one: 'day', of: (d) => withWeekday(d.at), rest: 3 * 86400000 },
  week: { title: 'Week by week', head: 'Week', one: 'week', of: (d) => dates.formatRange(d.at, midnight(d.end, -1)), rest: 0 },
  month: { title: 'Month by month', head: 'Month', one: 'month', of: (d) => fullMonth(d.at), rest: 0 },
};
const small = (text) => el('small', '', text);

/**
 * Show some tests: `matching` are all the ones of the kind and keyboard asked for, `list` those in
 * the last `days` days (0 for ever), and `by` is what to average them by, or null to pick what fits.
 * Says which it was.
 */
export function drawProgress({ matching, list, days, by }) {
  const streaks = matching.every((r) => r.mode === 'flawless');
  const covers = daysSince(matching);
  by ??= natural(days ? Math.min(days, covers) : covers);
  drawTiles(matching, list, days, streaks);
  drawChanges(matching, covers, streaks);
  drawTrends(matching, days, by, streaks);
  drawBests(list);
  return by;
}

function drawTiles(matching, list, days, streaks) {
  const best = records(list);
  const recent = Math.min(days || 30, 30);
  const [now] = lately(matching, recent, streaks);
  const tiles = [
    now.runs && tile(`Last ${recent} days`, whole(now.wpm), 'wpm', `${streaks ? `${whole(now.streak)} keys` : `${percent(now.acc)} accuracy`} on average`),
    best.fastest && tile('Fastest', whole(best.fastest.wpm), 'wpm', `${testName(best.fastest)}, ${day(best.fastest.at)}`),
    best.cleanest && tile('Most accurate', percent(best.cleanest.acc), '', `at ${whole(best.cleanest.wpm)} wpm, ${testName(best.cleanest)}`),
    best.longest && tile('Longest without a mistake', whole(best.longest.streak), best.longest.streak === 1 ? 'key' : 'keys', `at ${whole(best.longest.wpm)} wpm, ${day(best.longest.at)}`),
    list.length && tile('Tests', list.length.toLocaleString('en-AU'), '', `${duration(list.reduce((n, r) => n + r.ms, 0))} of typing`),
  ].filter(Boolean);
  $('tiles').replaceChildren(...(tiles.length ? tiles : [nothing(NO_MATCH)]));
}

/** The latest week, month, quarter and year against the ones before, and the end of it all against the start. */
function drawChanges(matching, covers, streaks) {
  const keys = measuresOf(streaks);
  const rows = PERIODS.filter((_, i) => !i || covers > PERIODS[i - 1][0]).map(([days, name]) => {
    const [now, before] = lately(matching, days, streaks);
    return now.runs && [[name, small(plural(now.runs, 'test'))], ...keys.map((k) => [MEASURES[k].exact(now[k]), before.runs ? change(now, before, k) : ''])];
  }).filter(Boolean);
  const all = sinceStart(matching, streaks);
  if (all) {
    const { days, start, end } = all;
    rows.push([['Since you started', small(days > 1 ? `first to latest ${days} days` : 'first to latest day')],
      ...keys.map((k) => [change(end, start, k), small(`${start[k].toFixed(1)} to ${end[k].toFixed(1)}`)])]);
  }
  const box = $('changes');
  box.hidden = !rows.length;
  if (box.hidden) return;
  const mixed = new Set(matching.filter((r) => streaks || r.mode !== 'flawless').map(testKey)).size > 1;
  box.replaceChildren(
    makeTable(['On average', ...keys.map((k) => MEASURES[k].name)], rows, 'How you’re changing'),
    el('p', 'pg-note', `Each is compared with the same length of time before it. The ones in green or red are bigger than your usual ups and downs.${mixed ? ' This mixes all your tests: pick one above to compare like with like.' : ''}`),
  );
}

function drawTrends(matching, days, by, streaks) {
  const to = midnight(Date.now(), 1);
  const since = days ? period(by, midnight(to, -days))[0] : -Infinity; // whole weeks and months only
  const runs = matching.filter((r) => r.at >= since && (streaks || r.mode !== 'flawless'));
  const groups = gather(runs, by, streaks);
  const [box, table] = [$('trends'), $('periods')];
  box.hidden = table.hidden = groups.length < 2;
  if (box.hidden) return;

  const name = NAMES[by];
  const from = Math.max(since, midnight(runs.reduce((m, r) => Math.min(m, r.at), Infinity)));
  const middle = ({ at, end }) => (Math.max(at, from) + Math.min(end, to)) / 2;
  const points = groups.map((g, i) => ({
    at: middle(g), name: name.of(g), gap: i > 0 && g.at - groups[i - 1].end > name.rest, more: [`${plural(g.n, 'test')}, fastest ${whole(g.best)} wpm`],
  }));
  const behind = by === 'day' ? runs.map((r) => ({ ...r, end: period('day', r.at)[1], at: midnight(r.at) })) : gather(runs, 'day', streaks);
  if (!box.children.length) for (let i = 0; i < 2; i++) { const card = el('div', 'ty-card'); card.append(el('div')); box.append(card); }
  measuresOf(streaks).forEach((k, i) => {
    const m = MEASURES[k];
    const dots = behind.map((d) => ({ at: middle(d), value: d[k] }));
    const lowest = Math.min(...dots.map((d) => d.value));
    lineChart(box.children[i].firstChild, {
      title: m.title, label: `${m.title}, averaged ${name.title.toLowerCase()}, from ${m.exact(groups[0][k])} to ${m.exact(groups.at(-1)[k])}. The table called ${name.title} has each one.`,
      points, span: [from, to], dots, dotName: by === 'day' ? 'Each test' : 'Each day', series: [{ name: `Average of the ${name.one}`, values: groups.map((g) => g[k]), tone: 'main' }],
      format: m.tick, unit: m.after, ...(k === 'acc' && { max: 100, min: Math.min(95, Math.floor(lowest / 5) * 5) }), ...(k === 'streak' && { min: 0 }),
    });
  });

  const every = makeTable([name.head, ...measuresOf(streaks).map((k) => MEASURES[k].name), 'Fastest*', 'Tests', 'Time typing*'], groups.map((g, i) => [
    name.of(g), ...measuresOf(streaks).map((k) => [MEASURES[k].exact(g[k]), i ? change(g, groups[i - 1], k) : '']), `${whole(g.best)} wpm`, g.n.toLocaleString('en-AU'), duration(g.ms),
  ]).reverse(), name.title);
  if (groups.length > 14) { // the latest 12 to begin with
    const all = button('', () => cut(!every.classList.contains('cut')));
    const cut = (on) => {
      every.classList.toggle('cut', on);
      all.setAttribute('aria-expanded', String(!on));
      all.textContent = on ? `Show all ${plural(groups.length, name.one)}` : 'Show the latest 12';
    };
    cut(true);
    every.append(all);
  }
  table.replaceChildren(every);
}

/** Each kind of test's records, once there's more than one kind. */
function drawBests(list) {
  const kinds = new Map();
  for (const r of list) { const key = testKey(r); if (kinds.has(key)) kinds.get(key).push(r); else kinds.set(key, [r]); }
  const average = (rs, k) => rs.reduce((n, r) => n + r[k], 0) / rs.length;
  $('bests').replaceChildren(...(kinds.size < 2 ? [] : [makeTable(['Test', 'Fastest', 'Most accurate', 'Average*', 'Done'], [...kinds.values()].sort((a, b) => b.length - a.length).map((rs) => {
    const r = records(rs);
    return [testName(rs[0]), ...(rs[0].mode === 'flawless' ? [`${whole(r.longest.wpm)} wpm`, plural(r.longest.streak, 'key'), `${whole(average(rs, 'streak'))} keys`]
      : [`${whole(r.fastest.wpm)} wpm`, percent(r.cleanest.acc), `${whole(average(rs, 'wpm'))} wpm, ${percent(average(rs, 'acc'))}`]), rs.length.toLocaleString('en-AU')];
  }), 'Personal bests')]));
}
