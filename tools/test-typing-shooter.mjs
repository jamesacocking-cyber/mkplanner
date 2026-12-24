// Checks for the typing shooter: its floors can be walked, its words are never ambiguous, and it is
// winnable at the pace it's set to but not at 40% of it. A pretend typist plays every floor.
import assert from 'node:assert/strict';
import { FLOORS, NIGHT, buildLevel } from '../src/shooter/levels.js';
import { TEXTURES } from '../src/shooter/textures.js';
import { Game, KINDS } from '../src/shooter/game.js';
import { PACES, SPEECHES, WordDeck, addRun, bests, bonuses, figures, goodCheckpoint, multiplier, suggestPace } from '../src/shooter/rules.js';

function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- floors: textures exist, the path never clips a wall, every stop has room for foes
for (const plan of [...FLOORS, NIGHT]) {
  for (const name of [...plan.rooms.flatMap((r) => r.slice(4)), ...plan.solids.map((s) => s[2]), ...plan.faces.map((f) => f[2]), plan.door, plan.ceiling]) assert.ok(TEXTURES[name], `${plan.name}: texture ${name}`);
  const level = buildLevel(plan);
  const open = (x, y) => { const c = Math.floor(y) * level.w + Math.floor(x); return !level.cells[c] || level.doors.has(c); };
  for (let i = 1; i < plan.path.length; i++) {
    const [[ax, ay], [bx, by]] = [plan.path[i - 1], plan.path[i]];
    for (let k = 0; k <= 200; k++) {
      const x = ax + (bx - ax) * k / 200, y = ay + (by - ay) * k / 200;
      for (const [dx, dy] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) assert.ok(open(x + dx, y + dy), `${plan.name}: path hits a wall at ${x.toFixed(1)}, ${y.toFixed(1)}`);
    }
  }
  for (const s of level.stops) assert.ok(s.spots.length >= 10, `${plan.name}: stop ${s.at} has ${s.spots.length} places for foes`);
  for (const [x, y] of plan.boxes) assert.ok(open(x, y), `${plan.name}: box at ${x}, ${y} is in a wall`);
  assert.equal(plan.stops.at(-1).at, plan.path.length - 1, `${plan.name} ends at its last stop`);
}
for (const [id, k] of Object.entries(KINDS)) if (k.boss) for (const s of SPEECHES[id]) assert.match(s, /^[a-z]+( [a-z]+)*$/, s);

// ---- words
for (const list of ['common', 'everyday', 'wide', 'keyboard']) {
  const deck = new WordDeck(list, rng(3));
  for (const k of Object.values(KINDS)) for (let i = 0; k.letters && i < 200; i++) {
    const w = deck.deal(k.letters, new Set('stc'));
    assert.match(w, /^[a-z]+$/);
    assert.ok(!'stc'.includes(w[0]) && w.length >= k.letters[0] && w.length <= k.letters[1], `${list}: ${w}`);
  }
}

/** Play a game with a typist of a given speed; the clock runs in 1/60ths. */
function play({ wpm, slips = 0, seed = 1, limit = 1500, ...options }) {
  const random = rng(seed);
  const game = new Game({ ...options, random });
  let untilKey = 0, t = 0;
  while (!['won', 'dead'].includes(game.state) && t < limit) {
    game.update(1 / 60);
    t += 1 / 60;
    const living = [...game.alive(), ...game.items];
    assert.equal(new Set(living.map((f) => f.word[0])).size, living.length, `ambiguous: ${living.map((f) => f.word)}`);
    untilKey -= 1 / 60;
    if (game.state !== 'fight' || untilKey > 0) continue;
    const next = game.bolts[0]?.word ?? (game.target ? game.target.word[game.target.at] : game.alive().sort((a, b) => Math.hypot(a.x - game.me.x, a.y - game.me.y) - Math.hypot(b.x - game.me.x, b.y - game.me.y))[0]?.word[0]);
    if (!next) continue;
    const fresh = !game.target;
    game.type(random() < slips ? '#' : next);
    untilKey += 12 / wpm + (fresh ? 0.25 : 0);
    untilKey = Math.max(untilKey, 0);
  }
  return { game, t };
}

for (const pace of [15, 30, 60, 100]) {
  for (let floor = 0; floor < FLOORS.length; floor++) {
    for (let seed = 1; seed <= 4; seed++) {
      const { game, t } = play({ floor, pace, wpm: pace, slips: 0.04, seed });
      assert.equal(game.state, 'won', `floor ${floor + 1} at ${pace} wpm, seed ${seed}: ${game.state} after ${t.toFixed(0)} s, ${game.tally.kills} beaten`);
      const f = game.figures();
      assert.ok(f.wpm > pace * 0.5 && f.wpm <= pace * 1.1, `speed shown ${f.wpm} for a ${pace} wpm typist`);
      if (process.argv.includes('-v') && seed === 1) console.log(`floor ${floor + 1}, ${pace} wpm: ${t.toFixed(0)} s, health ${game.health}, score ${game.score}, shown ${f.wpm.toFixed(0)} wpm ${f.acc.toFixed(0)}%`);
    }
    const slow = play({ floor, pace, wpm: pace * 0.4, slips: 0.04 });
    assert.equal(slow.game.state, 'dead', `floor ${floor + 1} at ${pace} wpm is too easy: a typist at 40% of the pace finished with ${slow.game.health}`);
  }
}
{ // the night shift always ends, later for the faster
  const waves = [40, 80].map((wpm) => play({ mode: 'night', pace: 30, wpm }).game).map((g) => { assert.equal(g.state, 'dead'); return g.wave; });
  if (process.argv.includes('-v')) console.log('night shift waves', waves);
  assert.ok(waves[0] >= 2 && waves[1] > waves[0], `waves ${waves}`);
}
{ // letters inside a word go to the typing test's key map, timed only when they follow a right one
  const g = new Game({ random: rng(8) });
  while (!g.alive().length) g.update(1 / 60);
  const [a, b, c] = g.alive()[0].word;
  g.type(a, 1000); g.type(b, 1150); g.type('#', 1300); g.type(c, 1700);
  assert.deepEqual(g.strokes, [{ want: b, got: b, ms: 150 }, { want: c, got: '#', ms: 0 }, { want: c, got: c, ms: 0 }]);
}
{ // no typing means a short game
  const g = new Game({ random: rng(5) });
  for (let i = 0; i < 60 * 120 && g.state !== 'dead'; i++) g.update(1 / 60);
  assert.equal(g.state, 'dead');
}
{ // a wrong key breaks the streak, a dropped word starts again, spaces between words are free
  const g = new Game({ random: rng(6) });
  while (!g.alive().length) g.update(1 / 60);
  const f = g.alive()[0];
  g.type(f.word[0]);
  assert.equal(g.target, f);
  g.type('#');
  assert.equal(g.streak, 0);
  assert.deepEqual(g.tally.missed, { [f.word[1]]: 1 });
  g.drop();
  assert.equal(f.at, 0);
  g.type(' ');
  assert.equal(g.tally.wrong, 1);
  for (const c of f.word.toUpperCase()) g.type(c); // capitals count
  assert.equal(g.tally.kills, 1);
}

// ---- points and scores
assert.equal(multiplier(0), 1);
assert.equal(multiplier(40), 3);
assert.equal(multiplier(999), 8);
assert.deepEqual(bonuses({ right: 10, wrong: 0, health: 50 }), { accuracy: 1000, health: 250 });
assert.deepEqual(figures({ right: 0, wrong: 0, fighting: 0 }), { wpm: 0, acc: 0 });
assert.equal(suggestPace([]), 30);
assert.equal(suggestPace(null), 30);
assert.equal(suggestPace([{ wpm: 80, mode: 'time' }]), 60);
assert.ok(PACES.includes(suggestPace([{ wpm: 5, mode: 'time' }])));
{
  let runs = [{ at: 0, mode: 'floors', pace: 30, score: 9999 }];
  for (let i = 1; i < 260; i++) runs = addRun(runs, { at: i, mode: 'floors', pace: 30, score: i });
  assert.equal(runs.length, 200);
  assert.equal(bests(runs)[0].score, 9999);
}
{ // a run left between floors comes back whole, and a broken one is ignored
  const total = { right: 90, wrong: 3, fighting: 40, kills: 12, bestStreak: 33, missed: { a: 1 } };
  const kept = { floor: 1, pace: 30, list: 'everyday', health: 62, score: 2400, total };
  assert.deepEqual(goodCheckpoint(JSON.parse(JSON.stringify(kept)), 3), kept);
  const g = new Game({ floor: 1, carry: { health: kept.health, score: kept.score } });
  assert.deepEqual([g.score, g.health], [2400, 97]);
  for (const bad of [{ floor: 0 }, { floor: 3 }, { floor: 1.5 }, { pace: 31 }, { list: 'gone' }, { health: 0 }, { score: null }, { total: {} }, { total: { ...total, missed: null } }]) {
    assert.equal(goodCheckpoint({ ...kept, ...bad }, 3), null, JSON.stringify(bad));
  }
  for (const nothing of [null, 7, 'x', []]) assert.equal(goodCheckpoint(nothing, 3), null);
}
console.log('typing shooter: ok');
