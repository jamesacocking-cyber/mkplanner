// Rules of the typing RPG (typing-rpg.html): what there is to type, how typing becomes damage,
// levels, the shop and finding a way across a map. Nothing here touches the page, so
// tools/test-typing-rpg.mjs can check it and play whole fights.
import { keyState } from './typing-lib.js';

export const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
export const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];

// ---------------------------------------------------------------- typing

/**
 * One or more phrases on offer. The first letter typed chooses among them (`locked`), then each
 * right key moves along it. A wrong key is a slip and stays put, but if the key after it is what
 * would have come next, the slip counts as a swapped letter and typing carries on past it.
 *   targets [{ id, text }], each starting with a different letter
 */
export function makeTyper(targets) {
  return {
    targets, locked: targets.length === 1 ? targets[0] : null, only: targets.length === 1, pos: 0, slips: 0,
    skipped: false, strokes: [], marks: [], startedAt: null, lastAt: 0, done: false, ms: 0,
  };
}

const same = (want, got) => want === got || (want >= 'a' && want <= 'z' && want.toUpperCase() === got); // caps lock is no slip

/** Type one character at time `now`. Returns 'ok', 'slip', 'done' or 'ignored'. */
export function typeChar(typer, char, now) {
  const t = typer;
  if (t.done) return 'ignored';
  if (!t.locked) {
    t.locked = t.targets.find((x) => same(x.text[0], char)) ?? null;
    if (!t.locked) return 'ignored';
  }
  const { text } = t.locked;
  const want = text[t.pos];
  // a space pressed out of habit at the start, or twice, isn't a mistake
  if (char === ' ' && want !== ' ' && (t.pos === 0 || text[t.pos - 1] === ' ')) return 'ignored';
  const timed = t.lastAt ? now - t.lastAt : 0;
  if (same(want, char)) {
    t.startedAt ??= now;
    if (!t.skipped) t.strokes.push({ want, got: want, ms: timed });
    t.pos++;
  } else if (t.skipped && t.pos + 1 < text.length && same(text[t.pos + 1], char)) {
    t.pos += 2; // the slip stood in for the letter before this one
    t.strokes.push({ want: text[t.pos - 1], got: text[t.pos - 1], ms: timed });
  } else {
    t.startedAt ??= now;
    if (!t.skipped) t.strokes.push({ want, got: char, ms: 0 }); // the first wrong key is the telling one
    t.marks[t.pos] = true;
    t.slips++;
    t.skipped = true;
    t.lastAt = 0;
    return 'slip';
  }
  t.skipped = false;
  t.lastAt = now;
  if (t.pos < text.length) return 'ok';
  t.done = true;
  t.ms = now - t.startedAt;
  return 'done';
}

/** Let go of a phrase to choose another. Slips so far still count. */
export function letGo(typer) {
  if (typer.only || typer.done || !typer.locked) return false;
  Object.assign(typer, { locked: null, pos: 0, skipped: false, marks: [], startedAt: null, lastAt: 0 });
  return true;
}

/** Words per minute over a finished phrase; the clock starts on its first key, so that one isn't counted. */
export const typerWpm = (typer) => (typer.ms > 0 ? ((typer.locked.text.length - 1) / 5) / (typer.ms / 60000) : 0);

/**
 * The player's usual speed, moved a little towards the latest phrase. Long phrases count for more:
 * anyone can rattle off one short word, and the time to block a whole line is worked out from this.
 */
export const nextPace = (pace, wpm, length) => (wpm > 0 && length > 3 ? clamp(pace + (clamp(wpm, 8, 220) - pace) * clamp(length / 130, 0.03, 0.25), 12, 200) : pace);

// ---------------------------------------------------------------- words

export const ROWS = { home: 'asdfghjkl', top: 'qwertyuiop', bottom: 'zxcvbnm' };
const share = (word, letters) => [...word].filter((c) => letters.includes(c)).length / word.length;

/** Words that lean on one row of the board; `null` for any row. */
export function rowWords(words, row, { min = 4, max = 9 } = {}) {
  const least = { home: 0.55, top: 0.6, bottom: 0.3 }[row];
  return words.filter((w) => /^[a-z]+$/.test(w) && w.length >= min && w.length <= max && (!row || share(w, ROWS[row]) >= least));
}

/**
 * The letters that need the most work, worst first, from the typing test's figures for each key.
 * Speed is judged against the player's own typical letter. Empty until there is enough to go on.
 */
export function weakLetters(stats, count = 5) {
  const known = [...'abcdefghijklmnopqrstuvwxyz'].filter((l) => stats[l]?.n >= 6 && stats[l].tn >= 4);
  if (known.length < 8) return [];
  const speeds = known.map((l) => 12000 / stats[l].ms).sort((a, b) => a - b);
  const typical = speeds[Math.floor(speeds.length / 2)];
  return known.map((l) => {
    const { wpm, acc } = keyState(stats[l], typical);
    return { l, score: (wpm / typical) * acc ** 4 };
  }).sort((a, b) => a.score - b.score).slice(0, count).map((x) => x.l);
}

/** `count` different words, none starting with a letter in `not`, shuffled from the pool. */
export function someWords(pool, count, { not = '', random = Math.random } = {}) {
  const out = [];
  for (let tries = 0; out.length < count && tries < 400; tries++) {
    const w = pick(pool, random);
    if (out.includes(w) || (!out.length && not.includes(w[0]))) continue;
    out.push(w);
  }
  return out;
}

/** Words that use the weak letters most, for the Focus move. */
export function weakWords(words, letters, count, { not = '', random = Math.random } = {}) {
  const out = [];
  for (let i = 0; out.length < count && i < 60; i++) {
    const letter = letters[(out.length + (i > 20 ? i : 0)) % letters.length];
    const pool = words.filter((w) => w.length >= 4 && w.length <= 8 && w.includes(letter));
    // of a handful drawn at random, the one with the most weak letters
    const drawn = someWords(pool, Math.min(6, pool.length), { random })
      .filter((w) => !out.includes(w) && (out.length || !not.includes(w[0])))
      .sort((a, b) => share(b, letters) - share(a, letters));
    if (drawn.length) out.push(drawn[0]);
  }
  return out;
}

// ---------------------------------------------------------------- the hero

/** James's three keyboards, each a different way to play. */
export const WEAPONS = {
  pangea: { name: 'Pangea', word: 'pangea', about: 'The greatboard. Full size and heavy: hits hardest.', atk: 1.15, crit: 1.4, mp: 1, block: 1 },
  neo65: { name: 'Neo65', word: 'neo', about: 'Light and nimble: more MP, and more time to block.', atk: 1, crit: 1.4, mp: 1.35, block: 1.2 },
  constellation: { name: 'Constellation', word: 'constellation', about: 'Precise: clean typing lands far bigger criticals.', atk: 0.96, crit: 1.8, mp: 1, block: 1 },
};

export const MOVES = {
  strike: { name: 'Strike', words: 1, power: 1, mp: 0, about: 'A quick hit' },
  thock: { name: 'Thockwave', words: 3, power: 2.2, mp: 5, about: 'A heavy hit' },
  focus: { name: 'Focus', words: 2, power: 0.9, mp: -4, about: 'Your weak keys, gives MP' },
  mend: { name: 'Mend', words: 2, power: 0, heal: 0.42, mp: 4, about: 'Heals you' },
};

export const GEAR = {
  lube: { name: 'Switch lube', word: 'lube', about: 'Every hit does more', stat: 'atk', per: 3 },
  foam: { name: 'Case foam', word: 'foam', about: 'Every hit on you does less', stat: 'def', per: 2 },
  cable: { name: 'Coiled cable', word: 'cable', about: 'More MP', stat: 'mp', per: 6 },
};
export const GEAR_TIERS = 4;
export const COFFEE_PRICE = 12;
export const COFFEE_MOST = 5;
export const gearPrice = (tier) => [30, 70, 130, 210][tier] ?? null;

export const newHero = (weapon = 'pangea') => ({
  weapon, level: 1, xp: 0, caps: 15, coffee: 2, boosts: { might: 0, guard: 0, vigour: 0 }, gear: { lube: 0, foam: 0, cable: 0 },
  hp: 0, mp: 0, pace: 40, clean: 0,
});

export function heroStats(hero) {
  const { level, boosts, gear } = hero;
  const w = WEAPONS[hero.weapon];
  return {
    maxHp: 34 + level * 7 + boosts.vigour * 14,
    maxMp: Math.round((10 + level * 1.5 + gear.cable * GEAR.cable.per) * w.mp),
    atk: (7 + level * 2 + boosts.might * 3 + gear.lube * GEAR.lube.per) * w.atk,
    def: level * 0.8 + boosts.guard * 2.5 + gear.foam * GEAR.foam.per,
    crit: w.crit, block: w.block,
  };
}

export const BOOSTS = {
  might: { name: 'Might', about: 'Hit harder' },
  guard: { name: 'Guard', about: 'Take less damage' },
  vigour: { name: 'Vigour', about: 'More health' },
};

export const xpFor = (level) => Math.round(22 * level ** 1.45);

/** Add experience; returns how many levels were gained. */
export function gainXp(hero, xp) {
  let ups = 0;
  hero.xp += xp;
  while (hero.xp >= xpFor(hero.level)) {
    hero.xp -= xpFor(hero.level);
    hero.level++;
    ups++;
  }
  return ups;
}

// ---------------------------------------------------------------- fighting

/** Clean phrases in a row add 2% each, up to 30%. */
export const streakBonus = (clean) => 1 + Math.min(15, clean) * 0.02;

/** What a finished phrase does: { damage, heal, crit, speed }. Speed is against the player's own pace. */
export function moveResult(hero, moveId, typer, foe, random = Math.random) {
  const s = heroStats(hero);
  const move = MOVES[moveId];
  const speed = clamp(typerWpm(typer) / hero.pace || 1, 0.75, 1.3);
  const crit = typer.slips === 0;
  const care = crit ? s.crit : [1, 1, 0.8, 0.65][typer.slips] ?? 0.5;
  const force = speed * care * streakBonus(hero.clean);
  return {
    crit, speed,
    damage: move.power ? Math.max(1, Math.round(s.atk * move.power * force * (0.92 + random() * 0.16) - foe.def)) : 0,
    heal: move.heal ? Math.round(s.maxHp * move.heal * (crit ? 1.25 : 1) * clamp(care, 0.6, 1)) : 0,
  };
}

/** Seconds to type a foe's attack before it lands, from the player's own pace. Capitals and punctuation take longer. */
export function blockTime(hero, foe, text) {
  const awkward = text.replace(/[a-z ]/g, '').length;
  const atPace = ((text.length + awkward * 1.5) * 12) / hero.pace;
  return (1.1 + atPace * foe.slack) * heroStats(hero).block;
}

/** Damage taken: none for a clean block, a scratch for a scruffy one, more the less was typed in time. */
export function blockResult(hero, foe, typer, random = Math.random) {
  const full = Math.max(2, foe.atk * (0.9 + random() * 0.2) - heroStats(hero).def);
  if (typer.done) return typer.slips ? Math.max(1, Math.round(full * Math.min(0.6, 0.2 + typer.slips * 0.1))) : 0;
  const left = 1 - typer.pos / typer.targets[0].text.length;
  return Math.max(2, Math.round(full * (0.45 + 0.55 * left)));
}

export function makeFoe(kind, level) {
  const { hp = 1, atk = 1, def = 0, slack = 1.55, boss = false } = kind;
  const grow = (a, b) => a + b * level;
  return {
    ...kind, level, boss, slack,
    maxHp: Math.round(grow(11, 13) * hp), hp: Math.round(grow(11, 13) * hp),
    atk: grow(7, 3.6) * atk, def: def + level * 0.5,
    xp: Math.round(grow(7, 4) * (boss ? 5 : 1)), caps: Math.round(grow(5, 2.2) * (boss ? 6 : 1)),
  };
}

// ---------------------------------------------------------------- maps

/** Shortest way over open tiles as a list of [x, y], without the start; null when there is none. */
export function findPath(from, to, open) {
  const key = (x, y) => `${x},${y}`;
  const came = new Map([[key(...from), null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    if (x === to[0] && y === to[1]) {
      const out = [];
      for (let at = queue[i]; at; at = came.get(key(...at))) out.unshift(at);
      return out.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [x + dx, y + dy];
      if (came.has(key(...n)) || !(open(...n) || (n[0] === to[0] && n[1] === to[1]))) continue;
      came.set(key(...n), queue[i]);
      queue.push(n);
    }
  }
  return null;
}
