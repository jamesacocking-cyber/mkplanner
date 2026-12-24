// The shooter's rules that don't need a world: words, time to reply, points and saved scores.
import { LISTS, WIDE } from '../../data/typing/words.js';

/** Speeds the game can be set to, in words per minute. */
export const PACES = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100, 120];

/** Seconds to type a number of letters at a pace, five letters to a word. */
export const secondsFor = (letters, pace) => (letters * 12) / pace;

/** A pace a bit under how fast somebody has lately typed, from the typing test's saved scores. */
export function suggestPace(results) {
  const speeds = (Array.isArray(results) ? results : []).filter((r) => r?.wpm > 0 && r.mode !== 'flawless').slice(-10).map((r) => r.wpm);
  if (!speeds.length) return 30;
  const usual = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  return PACES.filter((p) => p <= usual * 0.75).pop() ?? PACES[0];
}

/** Deals words of a wanted length, never starting with a letter that's already on the screen. */
export class WordDeck {
  constructor(list = 'everyday', random = Math.random) {
    const usable = (words) => [...new Set(words.filter((w) => /^[a-z]{2,}$/.test(w)))];
    this.words = usable((LISTS[list] ?? LISTS.everyday)[1]);
    this.spare = usable(WIDE);
    this.random = random;
    this.recent = [];
  }

  deal([shortest, longest], taken = new Set()) {
    const fits = (w) => w.length >= shortest && w.length <= longest && !taken.has(w[0]) && !this.recent.includes(w);
    let pool = this.words.filter(fits);
    if (pool.length < 5) pool = [...pool, ...this.spare.filter(fits)];
    if (!pool.length) pool = this.spare.filter((w) => !taken.has(w[0])); // every wanted word used up
    // pick the first letter first, so the screen isn't all S words
    const letters = [...new Set(pool.map((w) => w[0]))];
    const letter = letters[Math.floor(this.random() * letters.length)];
    pool = pool.filter((w) => w[0] === letter);
    const word = pool[Math.floor(this.random() * pool.length)];
    this.recent = [...this.recent, word].slice(-40);
    return word;
  }

  /** One of a few set words whose first letter is free, or null. */
  choose(words, taken) {
    const free = words.filter((w) => !taken.has(w[0]));
    return free[Math.floor(this.random() * free.length)] ?? null;
  }

  /** A letter nothing on the screen is waiting for. */
  letter(taken) {
    const free = [...'abcdefghijklmnoprstuvwy'].filter((c) => !taken.has(c));
    return free[Math.floor(this.random() * free.length)] ?? 'z';
  }
}

export const COFFEE = ['coffee', 'latte', 'espresso', 'mocha', 'brew', 'flat white'].filter((w) => !w.includes(' '));
export const DRUM = ['kaboom', 'explode', 'blast', 'detonate', 'ignite', 'rupture'];

/** What bosses say, and what you have to say back. */
export const SPEECHES = {
  bigfluff: ['nobody ever cleans under here', 'i have eaten nine crumbs today', 'your switches will scratch forever', 'fear the vacuum they said'],
  foreman: ['you are late for your shift', 'every key must bottom out', 'the line does not stop for you', 'solder first and ask questions later', 'clock off or be clocked'],
  motherboard: ['i can feel every key you press', 'your firmware is out of date', 'there is no escape key down here', 'i will remap you from the inside', 'one more layer and it all goes dark', 'please do not hold the reset button'],
};

/** Points double up as clean letters run on: x1 to x8. */
export const STREAK_STEP = 20;
export const multiplier = (streak) => Math.min(8, 1 + Math.floor(streak / STREAK_STEP));

/** What a finished floor is worth on top. */
export function bonuses({ right, wrong, health }) {
  const acc = right + wrong ? right / (right + wrong) : 0;
  return { accuracy: Math.round(acc ** 3 * 1000), health: Math.max(0, Math.round(health)) * 5 };
}

/** Speed and accuracy of a run. `fighting` is seconds with something there to type. */
export function figures({ right, wrong, fighting }) {
  return { wpm: fighting > 0 ? (right * 12) / fighting : 0, acc: right + wrong ? (100 * right) / (right + wrong) : 0 };
}

const KEEP = 200;
/** Saved scores with a run added; the oldest go first, but never a best one. */
export function addRun(runs, run) {
  const all = [...runs, run];
  if (all.length <= KEEP) return all;
  const best = new Set(bests(all).map((r) => r.at));
  const drop = all.findIndex((r) => !best.has(r.at));
  return all.filter((_, i) => i !== drop);
}

/** The best score for each game and pace, slowest pace first. */
export function bests(runs) {
  const top = new Map();
  for (const r of runs) {
    const key = `${r.mode} ${r.pace}`;
    if (!top.has(key) || r.score > top.get(key).score) top.set(key, r);
  }
  return [...top.values()].sort((a, b) => a.mode.localeCompare(b.mode) || a.pace - b.pace);
}

/**
 * A run left between floors, read back from storage, or null if it can't be carried on. `floor` is the
 * one to play next, counting from 0, and `total` the figures added up over the floors before it.
 */
export function goodCheckpoint(c, floors) {
  const count = (n) => Number.isFinite(n) && n >= 0;
  const ok = c && Number.isInteger(c.floor) && c.floor > 0 && c.floor < floors && PACES.includes(c.pace) && Object.hasOwn(LISTS, c.list)
    && c.health > 0 && c.health <= 100 && count(c.score) && c.total && ['right', 'wrong', 'fighting', 'kills', 'bestStreak'].every((k) => count(c.total[k]))
    && c.total.missed && Object.values(c.total.missed).every(count);
  return ok ? c : null;
}
