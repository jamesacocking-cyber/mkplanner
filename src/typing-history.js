// The long view of the typing test's scores: averages by day, week and month, how one stretch of
// time compares with the one before it, and older scores packed small so that none are ever dropped.
// Nothing here touches the page, so tools/test-typing.mjs can check it. Days are the device's own.

const pad = (n) => String(n).padStart(2, '0');

/** The day a time falls on, as text that sorts by date: '2026-12-29'. */
export const dayOf = (at) => { const d = new Date(at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** Midnight at the start of the day that a time falls on, or of the one `days` after it. */
export const midnight = (at, days = 0) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime(); };

/** When the 'day', 'week' (from Monday) or 'month' that a time falls in starts, and when it ends. */
export function period(by, at) {
  const d = new Date(at);
  if (by === 'month') return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()];
  const back = by === 'week' ? (d.getDay() + 6) % 7 : 0;
  return [midnight(at, -back), midnight(at, by === 'week' ? 7 - back : 1)];
}

const sum = (list, value) => list.reduce((n, x) => n + value(x), 0);

/** Tests split into the 'day', 'week' or 'month' they were on, oldest first: [{ at, end, list }], from `at` until `end`. */
function split(results, by) {
  const groups = new Map();
  let group = null;
  for (const r of results) {
    if (!group || r.at < group.at || r.at >= group.end) { // most tests are in the same one as the test before
      const [at, end] = period(by, r.at);
      group = groups.get(at) ?? { at, end, list: [] };
      groups.set(at, group);
    }
    group.list.push(r);
  }
  return [...groups.values()].sort((a, b) => a.at - b.at);
}

/**
 * Some tests added up. `n` and `ms` count them all. `runs`, the averages (wpm, acc, streak) and `best`
 * are about the ones whose speeds compare: No mistakes runs always end on a slip, so they stay out
 * unless `streaks` says that they're all there is to look at. For clearly(), `days` is how many days
 * the runs were on, and `off` how far each day was from those averages, squared, and counted once
 * for each of its runs.
 */
export function summary(results, streaks = false) {
  const runs = results.filter((r) => (r.mode === 'flawless') === streaks);
  const mean = (k) => (runs.length ? sum(runs, (r) => r[k]) / runs.length : null);
  const means = { wpm: mean('wpm'), acc: streaks ? null : mean('acc'), streak: streaks ? mean('streak') : null };
  const days = split(runs, 'day');
  const off = (k) => (means[k] === null ? null : sum(days, ({ list }) => sum(list, (r) => r[k] - means[k]) ** 2 / list.length));
  return {
    n: results.length, ms: sum(results, (r) => r.ms), runs: runs.length, ...means, days: days.length, off: { wpm: off('wpm'), acc: off('acc'), streak: off('streak') },
    best: runs.length ? runs.reduce((m, r) => Math.max(m, r.wpm), 0) : null,
  };
}

/**
 * Whether two summaries' averages of `k` differ by more than the usual ups and downs from day to
 * day, which takes a few days to know. When nothing has really changed this still says yes about
 * one time in 20. Going by single tests instead, one good evening would often pass for progress.
 */
export function clearly(now, before, k) {
  const free = now.days + before.days - 2;
  if (free < 2) return false;
  const luck = Math.sqrt(((now.off[k] + before.off[k]) / free) * (1 / now.runs + 1 / before.runs));
  return Math.abs(now[k] - before[k]) > (1.96 + 2.4 / (free - 1)) * luck; // close to Student's t
}

/** Tests added up by 'day', 'week' or 'month', oldest first: [{ at, end, ...summary }]. */
export const gather = (results, by, streaks = false) => split(results, by).map(({ at, end, list }) => ({ at, end, ...summary(list, streaks) }));

const first = (results) => results.reduce((m, r) => Math.min(m, r.at), Infinity);
const last = (results) => results.reduce((m, r) => Math.max(m, r.at), -Infinity);

/** How many days there are from the first test to `until`, both included. */
export const daysSince = (results, until = Date.now()) => (results.length ? Math.round((midnight(until, 1) - midnight(first(results))) / 86400000) : 0);

/** The averages that make a readable line: by day for a month, by week for half a year, then by month. */
export const natural = (days) => (days <= 31 ? 'day' : days <= 200 ? 'week' : 'month');

/** The latest `days` days, today included, and as many before them: [now, before]. */
export function lately(results, days, streaks = false, now = Date.now()) {
  const from = midnight(now, 1 - days), start = midnight(now, 1 - 2 * days);
  return [summary(results.filter((r) => r.at >= from), streaks), summary(results.filter((r) => r.at >= start && r.at < from), streaks)];
}

/**
 * The start of a history against the end of it: { days, start, end }, each being `days` long, up to
 * 30 once there's enough, as one day can be far from the usual. null until there are tests on two days.
 */
export function sinceStart(results, streaks = false) {
  const runs = results.filter((r) => (r.mode === 'flawless') === streaks);
  const covers = daysSince(runs, last(runs));
  if (covers < 2) return null;
  const days = covers >= 60 ? 30 : covers >= 14 ? 7 : covers >= 6 ? 3 : 1;
  const early = midnight(first(runs), days), late = midnight(last(runs), 1 - days);
  return { days, start: summary(runs.filter((r) => r.at < early), streaks), end: summary(runs.filter((r) => r.at >= late), streaks) };
}

/**
 * The two ends of a colour scale. They leave out the odd day that would wash out the rest, and stay
 * `apart`, so that small wobbles don't look like big changes; `top` is as high as a value goes.
 */
export function scaleEnds(values, apart, top = Infinity) {
  const v = [...values].sort((a, b) => a - b);
  if (!v.length) return [0, apart];
  const lo = v[Math.floor((v.length - 1) * 0.05)], hi = v[Math.ceil((v.length - 1) * 0.95)];
  if (hi - lo >= apart) return [lo, hi];
  const end = Math.min(top, (lo + hi + apart) / 2);
  return [end - apart, end];
}

// ---------------------------------------------------------------- saving every score

const FULL = 3000; // the newest scores are saved as they are
const STEP = 500; // older ones are packed, this many at a time
const KIND = ['mode', 'size', 'list', 'punct', 'nums', 'text', 'board'];
const FIGURES = ['at', 'wpm', 'raw', 'acc', 'cons', 'ms', 'keys', 'slips', 'streak'];

/** Scores as rows of figures, a third of the size. Where a passage came from is all that's left out. */
export function pack(results) {
  const kinds = [], known = new Map();
  const rows = results.map((r) => {
    const kind = Object.fromEntries(KIND.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]));
    const name = JSON.stringify(kind);
    if (!known.has(name)) known.set(name, kinds.push(kind) - 1);
    const row = [known.get(name), ...FIGURES.map((k) => r[k] ?? null)];
    while (row.at(-1) === null) row.pop();
    return row;
  });
  return { kinds, rows };
}

/** The scores in a pack. A row that makes no sense is left out. */
export function unpack(packed) {
  if (!Array.isArray(packed?.rows) || !Array.isArray(packed.kinds)) return [];
  return packed.rows.filter((row) => Array.isArray(row) && packed.kinds[row[0]] && [1, 2, 4, 6].every((i) => Number.isFinite(row[i])))
    .map(([kind, ...figures]) => ({ ...packed.kinds[kind], ...Object.fromEntries(FIGURES.map((k, i) => [k, figures[i]]).filter(([, v]) => v != null)) }));
}

/** Every score as it's saved: { older, newest }. */
export function toSave(results) {
  const cut = Math.max(0, Math.ceil((results.length - FULL) / STEP) * STEP);
  return { older: pack(results.slice(0, cut)), newest: results.slice(cut) };
}

/** Every score, from what was saved. */
export function fromSaved({ older, newest }) {
  const have = new Set(newest.map((r) => r.at));
  return [...unpack(older).filter((r) => !have.has(r.at)), ...newest];
}
