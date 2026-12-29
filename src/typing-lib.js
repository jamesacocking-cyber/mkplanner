// Word making, scoring and per-key statistics for the typing test (typing.html).
// Nothing here touches the page, so tools/test-typing.mjs can check it.
import { midnight } from './typing-history.js';

// ---------------------------------------------------------------- what to type

/** Endless words from a list, never the same word twice in three, with optional sentences and numbers. */
export function wordStream(words, { punct = false, nums = false, random = Math.random } = {}) {
  let last = '', before = '';
  const plain = () => {
    let w;
    for (let tries = 0; tries < 12; tries++) {
      w = words[Math.floor(random() * words.length)];
      if (w !== last && w !== before) break;
    }
    before = last;
    last = w;
    return w;
  };
  const pick = () => (nums && random() < 0.12 ? String(Math.floor(random() * 10 ** (1 + Math.floor(random() * 4)))) : plain());
  if (!punct) return pick;

  let left = 0; // words to go in this sentence
  return () => {
    let w = pick();
    if (left === 0) {
      left = 4 + Math.floor(random() * 9);
      w = w[0].toUpperCase() + w.slice(1);
    }
    left--;
    const r = random();
    if (left === 0) return w + (r < 0.8 ? '.' : r < 0.9 ? '?' : '!');
    if (r < 0.1) return `${w},`;
    if (r < 0.12) return `${w};`;
    if (r < 0.14) return `${w}:`;
    if (r < 0.18) return `"${w}"`;
    if (r < 0.2) return `(${w})`;
    if (r < 0.23) return `${w}-${plain().toLowerCase()}`;
    if (r < 0.26 && /[a-z]$/.test(w)) return `${w}'s`;
    return w;
  };
}

/** The first `count` words of a stream; a punctuated run ends on a full stop. */
export function takeWords(stream, count, { punct = false } = {}) {
  const out = Array.from({ length: count }, () => stream());
  if (punct && count) out[count - 1] = out[count - 1].replace(/[,;:]$/, '').replace(/([^.?!])$/, '$1.');
  return out;
}

/** Endless words from whole passages, one after the other, none twice until all have been used. */
export function textStream(passages, random = Math.random) {
  let queue = [], words = [];
  return () => {
    if (!words.length) {
      if (!queue.length) queue = passages.map((p) => [random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
      words = queue.pop().text.split(' ');
    }
    return words.shift();
  };
}

// ---------------------------------------------------------------- letter practice

/** Letters join the lessons in this order, most useful first. */
export const LETTER_ORDER = [...'eniarltosudycghpmkbwfzvxqj'];
export const START_LETTERS = 6;
const ENOUGH = 8; // timed presses before a letter's speed means anything
const CLEAN = 0.9; // accuracy a letter needs to count as learnt

/** How one key is going against the target speed. `score` ranks keys, lowest needs most work. */
export function keyState(stat, target) {
  const wpm = stat?.tn ? 12000 / stat.ms : 0;
  const acc = stat?.n ? 1 - stat.er : 0;
  const speed = stat?.tn >= ENOUGH ? wpm / target : 0;
  const done = speed >= 1 && acc >= CLEAN;
  return { wpm, acc, n: stat?.n ?? 0, done, score: speed * acc * acc, progress: done ? 1 : Math.min(0.99, speed) * Math.min(1, acc / CLEAN) };
}

/**
 * Which letters the next lesson uses. A new one joins once every letter so far reaches the target
 * speed at 90% accuracy; once in, a letter stays in (`unlocked` is how many have joined before).
 */
export function lesson(stats, target, unlocked = START_LETTERS) {
  let count = Math.max(START_LETTERS, Math.min(LETTER_ORDER.length, unlocked));
  while (count < LETTER_ORDER.length && LETTER_ORDER.slice(0, count).every((l) => keyState(stats[l], target).done)) count++;
  const letters = LETTER_ORDER.slice(0, count).map((letter) => ({ letter, ...keyState(stats[letter], target) }));
  const todo = letters.filter((l) => !l.done);
  const focus = (todo.length ? todo : letters).reduce((a, b) => (b.score < a.score ? b : a)).letter;
  return { count, letters, locked: LETTER_ORDER.slice(count), focus, mastered: !todo.length };
}

/** Which letter tends to follow which two, learnt from real words, for making pronounceable ones up. */
export function letterModel(words) {
  const model = new Map();
  for (const w of words) {
    const s = `  ${w} `;
    for (let i = 2; i < s.length; i++) {
      const key = s.slice(i - 2, i);
      let next = model.get(key);
      if (!next) model.set(key, (next = new Map()));
      next.set(s[i], (next.get(s[i]) ?? 0) + 1);
    }
  }
  return model;
}

// words the letter model could stumble into that nobody wants to be told to type
const RUDE = /anal|anus|arse|cock|cum|cunt|dick|fag|fuck|nazi|nig|piss|porn|rap[ei]|sex|shit|slag|slut|tit|turd|twat|whor/;

/** A made-up word from `letters` only, 3 to 6 long, or null when it came out as a stutter or a stub. */
export function madeUpWord(model, letters, random = Math.random) {
  let word = '';
  while (word.length < 6) {
    const next = [...(model.get(`  ${word}`.slice(-2)) ?? [])]
      .filter(([c]) => (c === ' ' ? word.length >= 3 : letters.has(c)));
    if (!next.length) break;
    let r = random() * next.reduce((n, [, k]) => n + k, 0);
    const [c] = next.find(([, k]) => (r -= k) < 0) ?? next[next.length - 1];
    if (c === ' ') break;
    word += c;
  }
  const stutters = /(.).*\1.*\1|(..).*\2/.test(word); // "inini", "leelel"
  return word.length >= 3 && !stutters && !RUDE.test(word) ? word : null;
}

/**
 * Words for a lesson: only the letters it uses, most of them with the letter in focus. Real words
 * where there are enough; made-up ones fill in while the first few letters allow only a handful.
 */
export function practiceWords(words, model, { letters, focus, count = 30, random = Math.random }) {
  const allowed = new Set(letters);
  const pool = words.filter((w) => w.length > 1 && [...w].every((c) => allowed.has(c)));
  const focused = pool.filter((w) => w.includes(focus));
  const out = [];
  while (out.length < count) {
    const wantFocus = random() < 0.65;
    const from = wantFocus ? focused : pool;
    let w = null;
    if (random() < from.length / 40) w = from[Math.floor(random() * from.length)];
    else {
      for (let tries = 0; tries < 40 && !w; tries++) {
        const made = madeUpWord(model, allowed, random);
        if (made && (!wantFocus || made.includes(focus))) w = made;
      }
      w ??= pool[Math.floor(random() * pool.length)] ?? letters.join('');
    }
    // a repeat close by is dull; let it through only when there is little to choose from
    if (out.slice(-4).includes(w) && random() < 0.9) continue;
    out.push(w);
  }
  return out;
}

// ---------------------------------------------------------------- scoring

/**
 * Score a run. Speeds count five characters as a word.
 *   words    [{ want, got, done }] in order: got is what stands typed, done once it was moved on from
 *   presses  [{ t, ok }] every character key pressed, t in ms from the first
 *   ms       how long the run took
 * wpm counts only words typed right (with their spaces), raw counts everything left standing.
 */
export function score(words, presses, ms) {
  let right = 0, all = 0;
  const chars = { right: 0, wrong: 0, extra: 0, missed: 0 };
  words.forEach((w, i) => {
    if (!w.got && !w.done) return;
    const space = w.done && i < words.length - 1 ? 1 : 0;
    [...w.got].forEach((c, j) => { chars[j >= w.want.length ? 'extra' : c === w.want[j] ? 'right' : 'wrong']++; });
    if (w.done) chars.missed += Math.max(0, w.want.length - w.got.length);
    if (w.done ? w.got === w.want : w.want.startsWith(w.got)) right += w.got.length + space;
    all += w.got.length + space;
  });
  const minutes = ms / 60000;
  const ok = presses.filter((p) => p.ok).length;
  return {
    wpm: minutes > 0 ? right / 5 / minutes : 0,
    raw: minutes > 0 ? all / 5 / minutes : 0,
    acc: presses.length ? (100 * ok) / presses.length : 0,
    cons: consistency(perSecond(presses, ms).map((s) => s.raw)),
    chars,
    slips: presses.length - ok,
  };
}

/** Speed and slips in each second of a run: [{ t, raw, slips }], t being the second's end. */
export function perSecond(presses, ms) {
  const seconds = ms / 1000;
  // a sliver at the end isn't a second; it belongs to the one before
  const n = Math.max(1, seconds % 1 < 0.35 ? Math.floor(seconds) : Math.ceil(seconds));
  const out = Array.from({ length: n }, (_, i) => ({ t: i === n - 1 ? seconds : i + 1, keys: 0, slips: 0 }));
  for (const p of presses) {
    const s = out[Math.min(n - 1, Math.max(0, Math.floor(p.t / 1000)))];
    s.keys++;
    if (!p.ok) s.slips++;
  }
  return out.map((s, i) => ({ t: s.t, slips: s.slips, raw: (s.keys * 12) / Math.max(0.35, s.t - i) }));
}

/** 100 for a perfectly even pace, falling as the speed from second to second spreads out. */
export function consistency(speeds) {
  const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  if (!mean) return 0; // nothing typed
  const cv = Math.sqrt(speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length) / mean;
  return 100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5));
}

/** Why a run shouldn't count towards the scores, or null when it should. */
export function whyNotKept(result, { repeat = false, idleMs = 0 } = {}) {
  if (repeat) return 'You had seen these words before, so it doesn’t count towards your scores.';
  if (idleMs > 10000) return 'You stopped typing for a while, so it doesn’t count towards your scores.';
  if (result.mode !== 'flawless' && result.acc < 50) return 'More than half the keys were wrong, so it doesn’t count towards your scores.';
  if (result.mode === 'flawless' ? result.streak < 1 : result.keys < 10) return 'Too short to count towards your scores.';
  return null;
}

// ---------------------------------------------------------------- tests and records

const num = (n) => n.toLocaleString('en-AU');

/** Tests with the same key are the same kind of test, so their scores can be compared. */
export function testKey({ mode, size, list, punct, nums, text }) {
  if (mode === 'practice') return 'practice';
  if (mode === 'quote') return `quote-${size}${text === 'modern' ? '-modern' : ''}`; // the first ones, all from books, had no `text`
  return [mode, mode === 'flawless' ? null : size, list, punct ? 'punct' : null, nums ? 'nums' : null].filter((x) => x != null).join('-');
}

const LIST_NAMES = { everyday: 'everyday words', wide: 'harder words', keyboard: 'keyboard talk', modern: 'modern writing' };

export function testName({ mode, size, list, punct, nums, text }) {
  if (mode === 'practice') return 'Letter practice';
  if (mode === 'quote') return `${size[0].toUpperCase()}${size.slice(1)} passage, ${text === 'modern' ? 'modern writing' : 'classic books'}`;
  const base = mode === 'time' ? `${size} seconds` : mode === 'words' ? `${size} words` : 'No mistakes';
  return [base, LIST_NAMES[list], punct && 'punctuation', nums && 'numbers'].filter(Boolean).join(', ');
}

const faster = (a, b) => a.wpm > b.wpm;
/** More accurate, or as accurate and faster: 100% at 80 wpm beats 100% at 60. */
const cleaner = (a, b) => a.acc > b.acc || (a.acc === b.acc && a.wpm > b.wpm);
const further = (a, b) => (a.streak ?? 0) > (b.streak ?? 0) || (a.streak === b.streak && a.wpm > b.wpm);
const top = (list, beats) => list.reduce((best, r) => (!best || beats(r, best) ? r : best), null);

/** The fastest, most accurate and (for No mistakes) longest runs. */
export function records(results) {
  // a No mistakes run always ends on its one slip, so its speed and accuracy aren't comparable
  const runs = results.filter((r) => r.mode !== 'flawless');
  return { fastest: top(runs, faster), cleanest: top(runs, cleaner), longest: top(results.filter((r) => r.mode === 'flawless'), further) };
}

/**
 * What a new result means next to earlier runs of the same test. The averages are over the 30 days up
 * to it, or over all of them (`since` is false) when there were none in that time.
 */
export function compare(result, earlier) {
  const same = earlier.filter((r) => testKey(r) === testKey(result));
  const month = same.filter((r) => r.at >= midnight(result.at, -29));
  const recent = month.length ? month : same;
  const mean = (k) => (recent.length ? recent.reduce((n, r) => n + r[k], 0) / recent.length : null);
  return {
    before: same.length,
    since: month.length > 0,
    avgWpm: mean('wpm'),
    avgAcc: mean('acc'),
    fastest: same.length > 0 && result.mode !== 'flawless' && same.every((r) => faster(result, r)),
    cleanest: same.length > 0 && result.mode !== 'flawless' && same.every((r) => cleaner(result, r)),
    longest: same.length > 0 && result.mode === 'flawless' && same.every((r) => further(result, r)),
    best: top(same, result.mode === 'flawless' ? further : faster),
  };
}

export function duration(ms) {
  if (ms < 59500) return `${Math.round(ms / 1000)} sec`;
  const min = Math.round(ms / 60000);
  return min < 60 ? `${min} min` : `${num(Math.floor(min / 60))} h ${min % 60} min`;
}

/** Every score as a spreadsheet. */
export function toCsv(results, boardName = (id) => id) {
  const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
  const rows = results.map((r) => [
    new Date(r.at).toISOString(), testName(r), r.wpm.toFixed(1), r.raw.toFixed(1), r.acc.toFixed(1), r.cons.toFixed(0),
    r.streak ?? '', (r.ms / 1000).toFixed(1), r.keys, r.slips, boardName(r.board),
  ]);
  return [['When', 'Test', 'WPM', 'Raw WPM', 'Accuracy %', 'Consistency %', 'Keys without a mistake', 'Seconds', 'Keys pressed', 'Wrong keys', 'Keyboard'], ...rows]
    .map((row) => row.map(cell).join(',')).join('\r\n');
}

// ---------------------------------------------------------------- backup file

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The text of a backup: the scores, the per-key figures (all together and by keyboard) and how many letters are unlocked. */
export function makeBackup({ results, keys, boardKeys, unlocked }, now = new Date()) {
  return JSON.stringify({ app: 'mkplanner', kind: 'typing', v: 1, at: now.toISOString(), results, keys, boardKeys, unlocked });
}

/**
 * What a backup holds: { at, results, keys, boardKeys, unlocked }. Earlier backups had no `boardKeys`,
 * and the ones from the old typing games page (kind "games") work too, less the games. Throws an
 * Error whose message can be shown.
 */
export function readBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch { /* told below */ }
  if (file?.app !== 'mkplanner' || !['typing', 'games'].includes(file.kind)) throw new Error('That isn’t a backup of typing scores.');
  if (file.v !== 1) throw new Error('That backup was made by a newer version of this page. Reload the page and try again.');
  const old = file.kind === 'games' ? file.saves ?? {} : null;
  const from = old ? { results: old['mkplanner-typing-results'], keys: old['mkplanner-typing-keys'], unlocked: old['mkplanner-typing']?.unlocked } : file;
  const numbers = (o, names) => isObject(o) && names.every((name) => Number.isFinite(o[name]));
  const results = (Array.isArray(from.results) ? from.results : []).filter((r) => numbers(r, ['at', 'wpm', 'raw', 'acc', 'cons', 'ms']));
  const figures = (o) => Object.fromEntries(Object.entries(isObject(o) ? o : {}).filter(([, k]) => numbers(k, ['n', 'miss', 'er', 'ms', 'tn'])));
  const keys = figures(from.keys);
  const boardKeys = Object.fromEntries(Object.entries(isObject(from.boardKeys) ? from.boardKeys : {}).map(([board, k]) => [board, figures(k)]));
  if (!results.length && !Object.keys(keys).length) throw new Error('There are no typing scores in that backup.');
  const at = new Date(file.at);
  const unlocked = Number.isInteger(from.unlocked) ? Math.min(Math.max(from.unlocked, START_LETTERS), LETTER_ORDER.length) : START_LETTERS;
  return { at: Number.isNaN(at.getTime()) ? null : at, results, keys, boardKeys, unlocked };
}

// ---------------------------------------------------------------- per-key statistics

/** How many presses back the figures go: all together, to show how a key is going lately, and for one keyboard, to compare it with another. */
export const LATELY = { er: 50, ms: 30 };
export const LONGER = { er: 1000, ms: 1000 };

/**
 * Add a run's key presses to the running figures, kept per character:
 *   n, miss   presses, and how many were wrong
 *   er        recent share wrong
 *   ms, tn    recent time to reach the key, and how many presses were timed
 *   as        what was pressed instead, and how often
 * strokes: [{ want, got, ms }], ms being the time since the key before (0 when it can't be told).
 */
export function recordKeys(stats, strokes, back = LATELY) {
  for (const { want, got, ms } of strokes) {
    const k = (stats[want] ??= { n: 0, miss: 0, er: 0, ms: 0, tn: 0 });
    k.n++;
    k.er += ((got === want ? 0 : 1) - k.er) / Math.min(k.n, back.er);
    if (got !== want) {
      k.miss++;
      k.as ??= {};
      k.as[got] = (k.as[got] ?? 0) + 1;
    } else if (ms > 0 && ms < 1500) {
      k.tn++;
      k.ms += (ms - k.ms) / Math.min(k.tn, back.ms);
    }
  }
  return stats;
}

const SHIFTED = {
  '!': '1', '@': '2', '#': '3', $: '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', _: '-', '+': '=',
  '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/', '~': '`',
};
const NAMED = {
  '-': 'minus', '=': 'equal', '[': 'lbracket', ']': 'rbracket', '\\': 'backslash', ';': 'semicolon', "'": 'quote',
  ',': 'comma', '.': 'period', '/': 'slash', '`': 'grave', ' ': 'space',
};

/** The id, in data/boards, of the key that types a character on a US layout. */
export function keyFor(char) {
  const base = SHIFTED[char] ?? char.toLowerCase();
  return NAMED[base] ?? base;
}

/** The per-character figures added up per key: Map of key id to { n, acc, wpm, tn, instead }. */
export function byKey(stats) {
  const keys = new Map();
  for (const [char, s] of Object.entries(stats)) {
    const id = keyFor(char);
    const k = keys.get(id) ?? { id, n: 0, er: 0, ms: 0, tn: 0, as: {} };
    k.er = (k.er * k.n + s.er * s.n) / (k.n + s.n);
    if (s.tn) k.ms = (k.ms * k.tn + s.ms * s.tn) / (k.tn + s.tn);
    k.n += s.n;
    k.tn += s.tn;
    for (const [got, n] of Object.entries(s.as ?? {})) {
      const other = keyFor(got);
      if (other !== id) k.as[other] = (k.as[other] ?? 0) + n; // same key means only Shift was wrong
    }
    keys.set(id, k);
  }
  for (const k of keys.values()) {
    k.acc = 100 * (1 - k.er);
    k.wpm = k.tn ? 12000 / k.ms : 0;
    k.instead = Object.entries(k.as).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
  return keys;
}

/**
 * Keys that are clearly harder on one keyboard than on another, the biggest differences first:
 * [{ id, worst, best }], worst and best being { board, wpm, acc }. `boards` is Map of board to byKey()
 * figures, measure 'acc' or 'wpm'. A difference counts once it's too big to be luck for the number
 * of presses, and big enough to matter.
 */
export function boardGaps(boards, measure) {
  const missed = measure === 'acc';
  const presses = (k) => Math.min(missed ? k.n : k.tn, LONGER[missed ? 'er' : 'ms']);
  const out = [];
  for (const id of new Set([...boards.values()].flatMap((keys) => [...keys.keys()]))) {
    const on = [...boards].map(([board, keys]) => ({ board, ...keys.get(id) })).filter((k) => k.id && presses(k) >= 40);
    if (on.length < 2) continue;
    on.sort((a, b) => (missed ? b.er - a.er : b.ms - a.ms));
    const worst = on[0], best = on.at(-1);
    const spread = Math.sqrt(1 / presses(worst) + 1 / presses(best));
    const share = (worst.er + best.er) / 2;
    const size = missed ? worst.er - best.er : worst.ms / best.ms - 1;
    // the time a key takes varies by about half from press to press
    const luck = missed ? Math.sqrt(share * (1 - share)) * spread : 0.5 * spread;
    if (size >= Math.max(missed ? 0.02 : 0.1, 3.3 * luck)) out.push({ id, worst, best, size });
  }
  return out.sort((a, b) => b.size - a.size);
}
