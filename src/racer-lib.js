// Rules, times and ghosts for the typing racer (typing-racer.html).
// Nothing here touches the page, so tools/test-typing-racer.mjs can check it.

/** Each track is a stretch of road measured in keys: one right key drives one key's length. */
export const TRACKS = [
  { id: 'coast', name: 'Sunset Coast', keys: 200, list: 'common', about: '200 keys, common words' },
  { id: 'city', name: 'Neon City', keys: 260, list: 'keyboard', about: '260 keys, keyboard talk' },
  { id: 'canyon', name: 'Keycap Canyon', keys: 300, list: 'everyday', punct: true, about: '300 keys, capitals and punctuation' },
  { id: 'snow', name: 'Snow Pass', keys: 360, list: 'wide', about: '360 keys, harder words' },
];

export const SKID_KEYS = 3; // right keys that only steady the car after a slip
export const NITRO_EVERY = 30; // clean keys in a row that fire the nitro
export const NITRO_KEYS = 3; // extra road it covers
const MOST_EXTRA = 8; // letters kept past the end of a word

/** A race over `length` keys of road. `nextWord` supplies words for as long as it takes. */
export function newRace(length, nextWord) {
  const race = {
    length, nextWord, words: [], at: 0, dist: 0, skid: 0, streak: 0, bestStreak: 0, right: 0, presses: 0, slips: 0, skids: 0,
    times: [0], strokes: [], lastKeyAt: 0, ms: null,
  };
  topUp(race);
  return race;
}

/** Keep plenty of words ahead of the one being typed; returns the new ones. */
export function topUp(race) {
  const added = [];
  while (race.words.length < race.at + 30) {
    const word = { want: race.nextWord(), got: '', paid: 0, slipped: false };
    race.words.push(word);
    added.push(word);
  }
  return added;
}

/** Move the car on and note when it reached each key's length of road. */
function drive(race, by, t) {
  race.dist = Math.min(race.length, race.dist + by);
  while (race.times.length <= race.dist) race.times.push(t);
  if (race.dist === race.length) race.ms = t;
}

/**
 * One character typed, `t` ms after the lights went out.
 * A right key drives the car on. The first wrong key in a word sends it into a skid, and the next
 * few right keys only steady it. Going back to fix a letter costs nothing but the time it takes.
 */
export function press(race, char, t) {
  const word = race.words[race.at];
  const i = word.got.length;
  if (race.ms != null || (char === ' ' && i === 0)) return null; // a stray second space isn't a slip
  const want = word.want[i] ?? ' ';
  const ok = char === want;
  race.presses++;
  if (i <= word.want.length) race.strokes.push({ want, got: char, ms: race.lastKeyAt ? t - race.lastKeyAt : 0 });
  race.lastKeyAt = t;
  const out = { ok, skid: false, nitro: false, next: char === ' ' };

  if (ok) {
    if (i >= word.paid) { // letters typed again after going back don't drive any further
      word.paid = i + 1;
      race.right++;
      race.streak++;
      race.bestStreak = Math.max(race.bestStreak, race.streak);
      let by = 1;
      if (race.skid) { race.skid--; by = 0; }
      if (race.streak % NITRO_EVERY === 0) { by += NITRO_KEYS; out.nitro = true; }
      drive(race, by, t);
    }
  } else {
    race.slips++;
    race.streak = 0;
    if (!word.slipped) {
      word.slipped = true;
      race.skid = SKID_KEYS;
      race.skids++;
      out.skid = true;
    }
  }
  if (char === ' ') race.at++;
  else if (i < word.want.length + MOST_EXTRA) word.got += char;
  return out;
}

/** Take letters off the word being typed, leaving `keep` of them. */
export function back(race, keep) {
  const word = race.words[race.at];
  word.got = word.got.slice(0, keep);
  race.lastKeyAt = 0; // the next key follows a correction, so its time says nothing
}

/** How the race went. */
export function summary(race) {
  return {
    ms: Math.round(race.ms), wpm: Math.round((race.right / 5 / (race.ms / 60000)) * 10) / 10,
    acc: Math.round((1000 * (race.presses - race.slips)) / race.presses) / 10, skids: race.skids, streak: race.bestStreak,
  };
}

// ---------------------------------------------------------------- rivals

/** How far along a car was `t` ms in, from the times it reached each key's length. */
export function distAt(times, t) {
  if (t <= 0) return 0;
  const last = times.length - 1;
  if (t >= times[last]) return last;
  let lo = 0, hi = last; // times[lo] <= t < times[hi]
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid; else hi = mid;
  }
  return lo + (t - times[lo]) / (times[hi] - times[lo]);
}

/** A car that types at one speed all the way. */
export const paceTimes = (length, wpm) => Array.from({ length: length + 1 }, (_, i) => (i * 12000) / wpm);

/** Speed for the pace car: the average of the last ten typing tests, or null without any. */
export function usualSpeed(results) {
  const runs = results.filter((r) => r.mode !== 'flawless' && r.wpm > 0).slice(-10);
  if (!runs.length) return null;
  return Math.max(10, Math.round(runs.reduce((n, r) => n + r.wpm, 0) / runs.length));
}

/** Where `ms` comes against the rivals' times, 1 for first; a dead heat goes to you. */
export const placeOf = (ms, rivals) => 1 + rivals.filter((r) => r.ms < ms).length;

/** The place part way through a race. */
export const placeAt = (dist, t, rivals) => 1 + rivals.filter((r) => distAt(r.times, t) > dist).length;

export const ordinal = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

export function lapTime(ms) {
  const tenths = Math.round(ms / 100);
  const s = (tenths % 600) / 10;
  return `${Math.floor(tenths / 600)}:${s.toFixed(1).padStart(4, '0')}`;
}

// ---------------------------------------------------------------- saved ghosts: { track: { keyboard: { ms, wpm, acc, at, gaps } } }

/** Times are saved as the gaps between them, which are shorter to write. */
export const packTimes = (times) => times.slice(1).map((t, i) => Math.round(t) - Math.round(times[i]));
export function unpackTimes(gaps) {
  const times = [0];
  for (const g of gaps) times.push(times[times.length - 1] + g);
  return times;
}

/** A saved ghost for this track, or null if there's none or the track has changed since. */
export function ghostOf(ghosts, track, board) {
  const g = ghosts[track.id]?.[board || 'none'];
  return g && Array.isArray(g.gaps) && g.gaps.length === track.keys && g.gaps.every((n) => n >= 0) ? g : null;
}

/** Save a run as its keyboard's ghost if it beat the one there. */
export function keepGhost(ghosts, track, board, run, times) {
  const old = ghostOf(ghosts, track, board);
  if (old && old.ms <= run.ms) return false;
  (ghosts[track.id] ??= {})[board || 'none'] = { ms: run.ms, wpm: run.wpm, acc: run.acc, at: run.at, gaps: packTimes(times) };
  return true;
}
