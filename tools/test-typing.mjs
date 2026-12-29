// Checks for the typing test: word making, scoring, records, per-key figures and sums over time.
import assert from 'node:assert/strict';
import { LISTS, COMMON, WIDE } from '../data/typing/words.js';
import { QUOTES, QUOTE_SIZES } from '../data/typing/quotes.js';
import { WRITING } from '../data/typing/writing.js';
import { boards } from '../data/boards/index.js';
import { resolveKeys } from '../data/lib/layout.js';
import {
  LETTER_ORDER, LONGER, START_LETTERS, boardGaps, byKey, compare, consistency, duration, keyFor, lesson, letterModel, makeBackup, perSecond, practiceWords,
  readBackup, recordKeys, records, score, takeWords, testKey, testName, textStream, toCsv, whyNotKept, wordStream,
} from '../src/typing-lib.js';
import { clearly, dayOf, daysSince, fromSaved, gather, lately, midnight, natural, pack, period, scaleEnds, sinceStart, summary, toSave, unpack } from '../src/typing-history.js';

process.env.TZ = 'Australia/Sydney'; // where the clocks change, on 5 April and 4 October 2026

/** Repeatable random numbers, so a failure can be reproduced. */
function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.05, `${msg ?? ''} expected ${b}, got ${a}`);

// ---- word lists and quotes: everything can be typed on a US layout
for (const [id, [name, words]] of Object.entries(LISTS)) {
  assert.ok(name && words.length > 100, `${id} has words`);
  assert.equal(new Set(words).size, words.length, `${id} has no repeats`);
  for (const w of words) assert.match(w, /^[A-Za-z]+$/, `${id}: ${w}`);
}
const ids = new Set(resolveKeys(boards[0]).map((k) => k.id));
assert.ok(QUOTES.every((q) => q.by), 'the books have authors');
for (const q of [...QUOTES, ...WRITING]) {
  assert.ok(q.work);
  assert.match(q.text, /^[\x20-\x7e]+$/, `typeable: ${q.text}`);
  assert.ok(!/ {2}|^ | $/.test(q.text), `single spaces: ${q.text}`);
  for (const c of q.text) assert.ok(ids.has(keyFor(c)), `there is a key for ${c}`);
  assert.equal(Object.values(QUOTE_SIZES).filter(([, a, b]) => q.text.length >= a && q.text.length <= b).length, 1, 'fits one size');
}
for (const texts of [QUOTES, WRITING]) {
  assert.equal(new Set(texts.map((q) => q.text)).size, texts.length, 'no passage twice');
  for (const [id, [, a, b]] of Object.entries(QUOTE_SIZES)) {
    assert.ok(texts.filter((q) => q.text.length >= a && q.text.length <= b).length >= 10, `enough ${id} passages`);
  }
}
assert.ok(WRITING.filter((q) => /\d/.test(q.text)).length > WRITING.length * 0.7, 'most everyday passages have numbers in them');

// ---- words
{
  const plain = takeWords(wordStream(COMMON, { random: rng(1) }), 500);
  assert.equal(plain.length, 500);
  assert.ok(plain.every((w) => COMMON.includes(w)));
  assert.ok(plain.every((w, i) => w !== plain[i - 1] && w !== plain[i - 2]), 'no close repeats');
  const nums = takeWords(wordStream(COMMON, { nums: true, random: rng(2) }), 500);
  assert.ok(nums.filter((w) => /^\d{1,4}$/.test(w)).length > 25, 'numbers turn up');
  const punct = takeWords(wordStream(COMMON, { punct: true, random: rng(3) }), 500, { punct: true });
  assert.match(punct[0], /^["(]?[A-Z]/, 'starts with a capital');
  assert.match(punct.at(-1), /[.?!]$/, 'ends the sentence');
  punct.forEach((w, i) => { if (i && /[.?!]$/.test(punct[i - 1])) assert.match(w, /^["(]?[A-Z]/, `capital after ${punct[i - 1]}`); });
  assert.ok(punct.every((w) => !/\s/.test(w)));
  const all = WRITING.reduce((n, q) => n + q.text.split(' ').length, 0);
  const text = takeWords(textStream(WRITING, rng(4)), all + 5);
  assert.deepEqual(text.slice(0, all).sort(), WRITING.flatMap((q) => q.text.split(' ')).sort(), 'every passage comes once before any comes again');
  assert.ok(` ${text.join(' ')} `.includes(` ${WRITING[7].text} `), 'and in one piece');
  for (let s = 0; s < 40; s++) assert.match(takeWords(wordStream(COMMON, { punct: true, nums: true, random: rng(s) }), 10, { punct: true }).at(-1), /[.?!]$/);
}

// ---- letter practice
{
  const target = 40;
  const good = () => ({ n: 40, miss: 0, er: 0, ms: 200, tn: 40 }); // 60 wpm
  assert.equal(new Set(LETTER_ORDER).size, 26);
  let l = lesson({}, target);
  assert.equal(l.count, START_LETTERS);
  assert.equal(l.locked.length, 20);
  assert.equal(l.focus, 'e');

  const stats = Object.fromEntries(LETTER_ORDER.slice(0, 6).map((c) => [c, good()]));
  l = lesson(stats, target);
  assert.equal(l.count, 7, 'the next letter joins once the first six are learnt');
  assert.equal(l.focus, LETTER_ORDER[6]);

  stats.n.ms = 400; // 30 wpm: too slow now, but nothing is taken away
  l = lesson(stats, target, 7);
  assert.equal(l.count, 7);
  stats[LETTER_ORDER[6]] = good();
  assert.equal(lesson(stats, target, 7).focus, 'n');
  assert.equal(lesson(stats, target, 7).count, 7, 'a slow letter holds up the next');
  stats.n = { ...good(), er: 0.2 };
  assert.equal(lesson(stats, target, 7).count, 7, 'so does an inaccurate one');

  const all = Object.fromEntries(LETTER_ORDER.map((c) => [c, good()]));
  all.x.ms = 250;
  l = lesson(all, target);
  assert.equal(l.count, 26);
  assert.ok(l.mastered);
  assert.equal(l.focus, 'x', 'with every letter learnt, the slowest is practised');

  const model = letterModel(WIDE);
  for (const count of [6, 7, 9, 14, 26]) {
    const letters = LETTER_ORDER.slice(0, count);
    const focus = letters.at(-1);
    const words = practiceWords(WIDE, model, { letters, focus, count: 200, random: rng(count) });
    assert.equal(words.length, 200);
    assert.ok(words.every((w) => [...w].every((c) => letters.includes(c))), `only the ${count} letters`);
    assert.ok(words.filter((w) => w.includes(focus)).length >= 110, `mostly ${focus}`);
    assert.ok(new Set(words).size > 45, `varied with ${count} letters: ${new Set(words).size}`);
  }
}

// ---- scoring
{
  const press = (n, ms, bad = []) => Array.from({ length: n }, (_, i) => ({ t: (i * ms) / n, ok: !bad.includes(i) }));
  // 'the cat sat' in 6 seconds: 11 characters = 2.2 words in a tenth of a minute
  let s = score([{ want: 'the', got: 'the', done: true }, { want: 'cat', got: 'cat', done: true }, { want: 'sat', got: 'sat', done: true }], press(11, 6000), 6000);
  near(s.wpm, 22); near(s.raw, 22); near(s.acc, 100);
  assert.deepEqual(s.chars, { right: 9, wrong: 0, extra: 0, missed: 0 });

  // a wrong word earns nothing for speed, but counts as raw
  s = score([{ want: 'the', got: 'thw', done: true }, { want: 'cat', got: 'cat', done: true }], press(7, 6000, [2]), 6000);
  near(s.wpm, 6); near(s.raw, 14); near(s.acc, (100 * 6) / 7);
  assert.equal(s.slips, 1);

  // extra and missed letters
  s = score([{ want: 'the', got: 'theee', done: true }, { want: 'house', got: 'ho', done: true }, { want: 'x', got: '', done: false }], press(9, 6000), 6000);
  assert.deepEqual(s.chars, { right: 5, wrong: 0, extra: 2, missed: 3 });
  near(s.wpm, 0); near(s.raw, 18);

  // time ran out part way through a word: what's there counts if it's right so far
  near(score([{ want: 'the', got: 'the', done: true }, { want: 'house', got: 'hou', done: false }], press(7, 6000), 6000).wpm, 14);
  near(score([{ want: 'the', got: 'the', done: true }, { want: 'house', got: 'hoi', done: false }], press(7, 6000), 6000).wpm, 8);
  const none = score([{ want: 'the', got: '', done: false }], [], 0);
  assert.deepEqual([none.wpm, none.raw, none.acc, none.cons], [0, 0, 0, 0]);

  const secs = perSecond([{ t: 0, ok: true }, { t: 100, ok: false }, { t: 1500, ok: true }, { t: 2100, ok: true }], 2200);
  assert.equal(secs.length, 2, 'a sliver at the end joins the last second');
  assert.deepEqual(secs.map((x) => x.slips), [1, 0]);
  near(secs[0].raw, 24); near(secs[1].raw, 24 / 1.2);
  near(consistency([60, 60, 60]), 100);
  assert.ok(consistency([20, 100, 40, 90]) < consistency([60, 70, 65, 62]));
}

// ---- records
{
  const base = { mode: 'time', size: 30, list: 'common', punct: false, nums: false, wpm: 70, raw: 72, acc: 95, cons: 80, ms: 30000, keys: 180, slips: 9, board: 'neo65', at: 0 };
  const results = [base, { ...base, wpm: 80, acc: 93 }, { ...base, wpm: 60, acc: 100 }, { ...base, mode: 'flawless', streak: 90, wpm: 120, acc: 99 }];
  const r = records(results);
  assert.equal(r.fastest.wpm, 80);
  assert.equal(r.cleanest.acc, 100);
  assert.equal(r.longest.streak, 90);
  assert.deepEqual(records([]), { fastest: null, cleanest: null, longest: null });

  let c = compare({ ...base, wpm: 81, acc: 99 }, results);
  assert.ok(c.fastest && !c.cleanest && c.before === 3);
  near(c.avgWpm, 70);
  assert.ok(c.since, 'the average is of the last 30 days');
  const later = (days, o) => ({ ...base, at: midnight(base.at, days) + 5000, ...o });
  c = compare(later(40, { wpm: 90 }), [base, later(5, { wpm: 60 }), later(11, { wpm: 82 }), later(39, { wpm: 88 })]);
  assert.deepEqual([c.avgWpm, c.since, c.before], [85, true, 4], 'the day 29 days before counts, and nothing earlier');
  c = compare(later(400), [base, later(5, { wpm: 60 })]);
  assert.deepEqual([c.avgWpm, c.since], [65, false], 'after a long break it’s the average of all of them');
  c = compare({ ...base, wpm: 65, acc: 100 }, results);
  assert.ok(!c.fastest && c.cleanest, '100% again, but faster');
  c = compare({ ...base, size: 60, wpm: 500 }, results);
  assert.ok(!c.fastest && c.before === 0, 'a first run of a test is no record');
  assert.ok(compare({ ...results[3], streak: 91 }, results).longest);

  assert.notEqual(testKey(base), testKey({ ...base, punct: true }));
  assert.equal(testKey({ ...base, mode: 'practice' }), testKey({ ...base, mode: 'practice', list: 'wide' }));
  assert.equal(testName(base), '30 seconds');
  assert.equal(testName({ ...base, mode: 'words', size: 25, list: 'everyday', punct: true, nums: true }), '25 words, everyday words, punctuation, numbers');
  // passages from books were called quotes at first, and their scores must stay together
  assert.equal(testKey({ mode: 'quote', size: 'medium' }), testKey({ mode: 'quote', size: 'medium', text: 'books' }));
  assert.notEqual(testKey({ mode: 'quote', size: 'medium', text: 'modern' }), testKey({ mode: 'quote', size: 'medium', text: 'books' }));
  assert.equal(testName({ mode: 'quote', size: 'medium' }), 'Medium passage, classic books');
  assert.equal(testName({ mode: 'quote', size: 'short', text: 'modern' }), 'Short passage, modern writing');
  assert.equal(testName({ ...base, list: 'modern' }), '30 seconds, modern writing');

  assert.equal(whyNotKept(base), null);
  assert.match(whyNotKept(base, { repeat: true }), /before/);
  assert.match(whyNotKept(base, { idleMs: 12000 }), /stopped/);
  assert.match(whyNotKept({ ...base, acc: 30 }), /half/);
  assert.match(whyNotKept({ ...base, keys: 3 }), /short/);
  assert.equal(whyNotKept({ ...base, mode: 'flawless', streak: 4, acc: 80, keys: 5 }), null);

  assert.equal(duration(42000), '42 sec');
  assert.equal(duration(3900000), '1 h 5 min');
  const csv = toCsv([{ ...base, punct: true }], () => 'Neo65').split('\r\n');
  assert.equal(csv.length, 2);
  assert.match(csv[1], /^1970-01-01T00:00:00.000Z,"30 seconds, punctuation",70\.0,72\.0,95\.0,80,,30\.0,180,9,Neo65$/);
}

// ---- per-key figures
{
  assert.equal(keyFor('A'), 'a');
  assert.equal(keyFor('?'), 'slash');
  assert.equal(keyFor('"'), 'quote');
  assert.equal(keyFor(' '), 'space');
  assert.equal(keyFor('$'), '4');
  for (const b of boards) {
    const have = new Set(resolveKeys(b).map((k) => k.id));
    for (const c of 'abcdefghijklmnopqrstuvwxyz0123456789-=[]\\;\',./ ') assert.ok(have.has(keyFor(c)), `${b.id} has ${c}`);
  }

  const stats = recordKeys({}, [
    { want: 't', got: 't', ms: 0 }, { want: 't', got: 't', ms: 100 }, { want: 't', got: 'r', ms: 90 }, { want: 't', got: 't', ms: 300 },
    { want: 'T', got: 't', ms: 100 }, { want: 'e', got: 'e', ms: 5000 },
  ]);
  assert.equal(stats.t.n, 4);
  assert.equal(stats.t.miss, 1);
  assert.equal(stats.t.tn, 2, 'the first press has no time, a wrong one isn’t timed');
  near(stats.t.ms, 200); near(stats.t.er, 0.25);
  assert.equal(stats.e.tn, 0, 'a long pause isn’t the key’s fault');
  const keys = byKey(stats);
  assert.equal(keys.get('t').n, 5);
  assert.equal(keys.get('t').instead, 'r', 'forgetting Shift isn’t hitting another key');
  near(keys.get('t').wpm, 60); near(keys.get('t').acc, 60);
  assert.deepEqual(JSON.parse(JSON.stringify(stats)), stats, 'survives being saved');

  // one keyboard's figures go back further than the ones that show how a key is going lately
  const slowing = [...Array(300).fill(100), ...Array(100).fill(200)].map((ms) => ({ want: 'e', got: 'e', ms }));
  near(recordKeys({}, slowing, LONGER).e.ms, 125);
  assert.ok(recordKeys({}, slowing).e.ms > 190);
}

// ---- one keyboard against another: real differences are found, and luck isn't taken for one
{
  const random = rng(5);
  const typed = (n, { miss = {}, slow = {} } = {}) => byKey(recordKeys({}, Array.from({ length: n }, () => {
    const want = 'etaoinshrdlucmfwbp'[Math.floor(random() * 18)];
    return { want, got: random() < 0.03 + (miss[want] ?? 0) ? '#' : want, ms: 170 * (slow[want] ?? 1) * (0.4 + 1.2 * random()) };
  }), LONGER));
  const boards = new Map([['pangea', typed(12000)], ['neo65', typed(12000, { miss: { b: 0.08 }, slow: { p: 1.4 } })], ['constellation', typed(12000)]]);
  const missed = boardGaps(boards, 'acc'), slower = boardGaps(boards, 'wpm');
  assert.deepEqual(missed.map((g) => [g.id, g.worst.board]), [['b', 'neo65']]);
  assert.deepEqual(slower.map((g) => [g.id, g.worst.board]), [['p', 'neo65']]);
  assert.ok(missed[0].worst.acc < missed[0].best.acc && slower[0].worst.wpm < slower[0].best.wpm);
  assert.deepEqual(boardGaps(new Map([['pangea', typed(300)], ['neo65', typed(300, { miss: { b: 0.08 } })]]), 'acc'), [], 'too few presses to say');
  assert.deepEqual(boardGaps(new Map([['pangea', typed(12000)]]), 'acc'), [], 'nothing to compare with');
}

// ---- sums over time
{
  const run = (at, wpm = 60, more = {}) => ({ at: new Date(...at).getTime(), mode: 'time', size: 30, list: 'common', punct: false, nums: false, wpm, raw: wpm, acc: 95, cons: 80, ms: 30000, keys: 150, slips: 7, board: 'neo65', ...more });
  const days = (by, at) => period(by, new Date(...at).getTime()).map(dayOf);
  assert.deepEqual(days('day', [2026, 11, 29, 23, 59]), ['2026-12-29', '2026-12-30']);
  assert.deepEqual(days('week', [2026, 11, 28]), ['2026-12-28', '2027-01-04'], 'weeks start on a Monday');
  assert.deepEqual(days('week', [2027, 0, 3, 23]), ['2026-12-28', '2027-01-04'], 'and end on a Sunday, whatever the year');
  assert.deepEqual(days('month', [2027, 1, 14]), ['2027-02-01', '2027-03-01']);
  const [from, to] = period('week', new Date(2026, 3, 2).getTime());
  assert.deepEqual([(to - from) / 3600000, new Date(to).getHours()], [169, 0], 'the week the clocks go back is an hour longer');
  assert.equal((midnight(new Date(2026, 9, 5)) - midnight(new Date(2026, 9, 5), -1)) / 3600000, 23);

  const list = [run([2026, 10, 30, 9], 50), run([2026, 11, 1, 0], 60, { acc: 97 }), run([2026, 11, 1, 23, 59], 70, { acc: 99 }), run([2026, 11, 1, 12], 200, { mode: 'flawless', streak: 40, acc: 50 }), run([2026, 11, 9], 80)];
  const byDay = gather(list, 'day');
  assert.deepEqual(byDay.map((d) => [dayOf(d.at), d.n, d.runs, d.wpm, d.acc, d.best]), [['2026-11-30', 1, 1, 50, 95, 50], ['2026-12-01', 3, 2, 65, 98, 70], ['2026-12-09', 1, 1, 80, 95, 80]]);
  assert.deepEqual(gather(list, 'week').map((d) => [dayOf(d.at), d.runs, d.wpm]), [['2026-11-30', 3, 60], ['2026-12-07', 1, 80]]);
  assert.deepEqual(gather([...list].reverse(), 'month').map((d) => [dayOf(d.at), dayOf(d.end), d.runs, d.wpm]), [['2026-11-01', '2026-12-01', 1, 50], ['2026-12-01', '2027-01-01', 3, 70]]);
  const lone = summary(list.filter((r) => r.mode === 'flawless'));
  assert.deepEqual([lone.n, lone.runs, lone.wpm, lone.best], [1, 0, null, null], 'a No mistakes run has no speed to average with others');
  assert.deepEqual([summary(list, true).streak, summary(list, true).wpm, summary(list, true).acc], [40, 200, null], 'unless it’s asked for');

  // the latest stretch against the one before: today is the last of its days
  const now = new Date(2026, 11, 29, 18).getTime();
  const daily = Array.from({ length: 100 }, (_, i) => run([2026, 11, 29 - i, 8], 100 - i));
  const [week, before] = lately(daily, 7, false, now);
  assert.deepEqual([week.n, week.wpm, before.n, before.wpm], [7, 97, 7, 90]);
  assert.equal(lately(daily.slice(0, 7), 7, false, now)[1].runs, 0);
  assert.equal(daysSince(daily, now), 100);
  assert.deepEqual([natural(7), natural(31), natural(32), natural(200), natural(365)], ['day', 'day', 'week', 'week', 'month']);

  // the start against the end, over 30 days, a week, three days or a day
  const since = sinceStart(daily);
  assert.deepEqual([since.days, since.start.n, since.start.wpm, since.end.wpm], [30, 30, 15.5, 85.5]);
  assert.equal(sinceStart(daily.slice(0, 20)).days, 7);
  const ends = (n) => { const { days, start, end } = sinceStart(daily.slice(0, n)); return [days, start.wpm, end.wpm]; };
  assert.deepEqual([ends(6), ends(5)], [[3, 96, 99], [1, 96, 100]]);
  assert.equal(sinceStart(daily.slice(0, 1)), null);
  assert.equal(sinceStart([]), null);

  // a change is only clear when it's bigger than luck, counting good and bad days: with nothing changed, about one look in 20 says it is
  const random = rng(7);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const typed = (days, wpm) => summary(Array.from({ length: days }, (_, d) => {
    const form = wpm + 3 * bell();
    return Array.from({ length: 1 + Math.floor(random() * 6) }, () => run([2026, 11, 1 + d], form + 6 * bell()));
  }).flat());
  const share = (n, m, by) => Array.from({ length: 4000 }, () => clearly(typed(n, 80 + by), typed(m, 80), 'wpm')).filter(Boolean).length / 4000;
  for (const [n, m] of [[2, 2], [3, 6], [25, 25]]) assert.ok(Math.abs(share(n, m, 0) - 0.06) < 0.025, `${n} days against ${m}`);
  assert.ok(share(25, 25, 6) > 0.95 && share(2, 2, 6) < 0.3, 'it takes days to tell');
  const evening = (day, wpm) => summary([wpm - 1, wpm, wpm, wpm + 1].map((w) => run([2026, 11, day], w)));
  assert.equal(clearly(evening(2, 120), evening(1, 60), 'wpm'), false, 'one evening against another can’t say');
  assert.equal(clearly(summary([]), typed(9, 80), 'wpm'), false);

  // colours: one odd day doesn't stretch the scale, and a narrow range isn't blown up
  const usual = Array.from({ length: 60 }, (_, i) => 60 + i / 2);
  assert.deepEqual(scaleEnds([...usual, 5], 10), scaleEnds([...usual, 60], 10));
  assert.deepEqual(scaleEnds([70, 72], 10), [66, 76]);
  assert.deepEqual(scaleEnds([99, 100], 4, 100), [96, 100]);
  assert.deepEqual(scaleEnds([70], 10), [65, 75]);
}

// ---- saving every score: the newest in full, older ones packed, and all of them back again
{
  const kinds = [{ mode: 'time', size: 30, list: 'common', punct: false, nums: false }, { mode: 'quote', size: 'long', text: 'modern' }, { mode: 'quote', size: 'long' }, { mode: 'practice' }, { mode: 'flawless', list: 'wide', punct: true, nums: true }];
  const many = Array.from({ length: 3702 }, (_, i) => ({
    at: 1.7e12 + i * 60000, ...kinds[i % 5], wpm: 60 + i / 100, raw: 61 + i / 100, acc: 95.25, cons: 80.5, ms: 30000 + i, keys: 150, slips: i % 9, board: ['neo65', ''][i % 2], ...(i % 5 === 4 && { streak: i }),
  }));
  const { older, newest } = toSave(many);
  assert.deepEqual([older.rows.length, newest.length], [1000, 2702], 'older ones move over 500 at a time');
  assert.ok(JSON.stringify(older).length / older.rows.length < 65, 'and take a third of the room');
  assert.deepEqual(fromSaved(JSON.parse(JSON.stringify({ older, newest }))), many);
  assert.deepEqual(many.map(testKey), fromSaved({ older, newest }).map(testKey));
  assert.deepEqual(toSave(many.slice(0, 3000)).older.rows, [], 'nothing is packed before it has to be');
  assert.deepEqual(fromSaved({ older: pack(many.slice(0, 600)), newest: many.slice(500) }), many, 'a score saved in both places counts once');
  assert.deepEqual(fromSaved({ older: null, newest: many }), many);
  assert.deepEqual(unpack({ kinds: [{ mode: 'practice' }], rows: [[0, 1, 2], [9, 1, 2, 3, 4, 5, 6], 'x', [0, 1, 2, 3, 4, 5, 6]] }), [{ mode: 'practice', at: 1, wpm: 2, raw: 3, acc: 4, cons: 5, ms: 6 }], 'odd rows are left out');
}

// ---- the backup file: comes back the same, takes the old games page's backups, refuses anything else
{
  const keys = recordKeys({}, [{ want: 'a', got: 'a', ms: 200 }, { want: 'b', got: 'v', ms: 0 }]);
  const run = { at: 1, mode: 'time', size: 30, wpm: 60, raw: 61, acc: 98, cons: 70, ms: 30000 };
  const now = new Date('2026-12-29T00:00:00Z');
  const boardKeys = { neo65: keys };
  assert.deepEqual(readBackup(makeBackup({ results: [run], keys, boardKeys, unlocked: 9 }, now)), { at: now, results: [run], keys, boardKeys, unlocked: 9 });
  assert.deepEqual(readBackup(makeBackup({ results: [run], keys, unlocked: 9 }, now)).boardKeys, {}, 'the first backups had no figures for each keyboard');
  assert.deepEqual(readBackup(makeBackup({ results: [run], keys, boardKeys: { neo65: { ...keys, c: 1 }, x: null }, unlocked: 9 }, now)).boardKeys, { neo65: keys, x: {} });
  const old = (saves) => JSON.stringify({ app: 'mkplanner', kind: 'games', v: 1, at: now.toISOString(), saves });
  assert.deepEqual(readBackup(old({ 'mkplanner-racer': {}, 'mkplanner-typing': { unlocked: 9 }, 'mkplanner-typing-results': [run], 'mkplanner-typing-keys': keys })), { at: now, results: [run], keys, boardKeys: {}, unlocked: 9 });
  assert.throws(() => readBackup(old({ 'mkplanner-racer': { a: 1 } })), /no typing scores/);
  assert.deepEqual(readBackup(makeBackup({ results: [run, null, { at: 2 }], keys: { a: 1, ...keys }, unlocked: 99 })).results, [run], 'odd scores are left out');
  for (const bad of ['', 'null', '[]', '{}']) assert.throws(() => readBackup(bad), /isn’t a backup/, bad);
  assert.throws(() => readBackup(JSON.stringify({ app: 'mkplanner', kind: 'typing', v: 2 })), /newer/);
}

console.log('Typing test checks passed.');
