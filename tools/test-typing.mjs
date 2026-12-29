// Checks for the typing test: word making, scoring, records and per-key figures.
import assert from 'node:assert/strict';
import { LISTS, COMMON, WIDE } from '../data/typing/words.js';
import { QUOTES, QUOTE_SIZES } from '../data/typing/quotes.js';
import { boards } from '../data/boards/index.js';
import { resolveKeys } from '../data/lib/layout.js';
import {
  LETTER_ORDER, START_LETTERS, byKey, compare, consistency, duration, keyFor, lesson, letterModel, makeBackup, perSecond, practiceWords,
  readBackup, recordKeys, records, rolling, score, takeWords, testKey, testName, toCsv, whyNotKept, wordStream,
} from '../src/typing-lib.js';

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
for (const q of QUOTES) {
  assert.ok(q.work && q.by);
  assert.match(q.text, /^[\x20-\x7e]+$/, `typeable: ${q.text}`);
  assert.ok(!/ {2}|^ | $/.test(q.text), `single spaces: ${q.text}`);
  for (const c of q.text) assert.ok(ids.has(keyFor(c)), `there is a key for ${c}`);
  assert.equal(Object.values(QUOTE_SIZES).filter(([, a, b]) => q.text.length >= a && q.text.length <= b).length, 1, 'fits one size');
}
for (const [id, [, a, b]] of Object.entries(QUOTE_SIZES)) {
  assert.ok(QUOTES.filter((q) => q.text.length >= a && q.text.length <= b).length >= 10, `enough ${id} quotes`);
}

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
  c = compare({ ...base, wpm: 65, acc: 100 }, results);
  assert.ok(!c.fastest && c.cleanest, '100% again, but faster');
  c = compare({ ...base, size: 60, wpm: 500 }, results);
  assert.ok(!c.fastest && c.before === 0, 'a first run of a test is no record');
  assert.ok(compare({ ...results[3], streak: 91 }, results).longest);

  assert.notEqual(testKey(base), testKey({ ...base, punct: true }));
  assert.equal(testKey({ ...base, mode: 'practice' }), testKey({ ...base, mode: 'practice', list: 'wide' }));
  assert.equal(testName(base), '30 seconds');
  assert.equal(testName({ ...base, mode: 'words', size: 25, list: 'everyday', punct: true, nums: true }), '25 words, everyday words, punctuation, numbers');
  assert.equal(testName({ mode: 'quote', size: 'medium' }), 'Medium quote');

  assert.equal(whyNotKept(base), null);
  assert.match(whyNotKept(base, { repeat: true }), /before/);
  assert.match(whyNotKept(base, { idleMs: 12000 }), /stopped/);
  assert.match(whyNotKept({ ...base, acc: 30 }), /half/);
  assert.match(whyNotKept({ ...base, keys: 3 }), /short/);
  assert.equal(whyNotKept({ ...base, mode: 'flawless', streak: 4, acc: 80, keys: 5 }), null);

  assert.deepEqual(rolling([10, 20, 30], 2), [10, 15, 25]);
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
}

// ---- the backup file: comes back the same, takes the old games page's backups, refuses anything else
{
  const keys = recordKeys({}, [{ want: 'a', got: 'a', ms: 200 }, { want: 'b', got: 'v', ms: 0 }]);
  const run = { at: 1, mode: 'time', size: 30, wpm: 60, raw: 61, acc: 98, cons: 70, ms: 30000 };
  const now = new Date('2026-12-29T00:00:00Z');
  assert.deepEqual(readBackup(makeBackup({ results: [run], keys, unlocked: 9 }, now)), { at: now, results: [run], keys, unlocked: 9 });
  const old = (saves) => JSON.stringify({ app: 'mkplanner', kind: 'games', v: 1, at: now.toISOString(), saves });
  assert.deepEqual(readBackup(old({ 'mkplanner-racer': {}, 'mkplanner-typing': { unlocked: 9 }, 'mkplanner-typing-results': [run], 'mkplanner-typing-keys': keys })), { at: now, results: [run], keys, unlocked: 9 });
  assert.throws(() => readBackup(old({ 'mkplanner-racer': { a: 1 } })), /no typing scores/);
  assert.deepEqual(readBackup(makeBackup({ results: [run, null, { at: 2 }], keys: { a: 1, ...keys }, unlocked: 99 })).results, [run], 'odd scores are left out');
  for (const bad of ['', 'null', '[]', '{}']) assert.throws(() => readBackup(bad), /isn’t a backup/, bad);
  assert.throws(() => readBackup(JSON.stringify({ app: 'mkplanner', kind: 'typing', v: 2 })), /newer/);
}

console.log('Typing test checks passed.');
