// Checks for the games' backup file: it holds every game's saves and nothing else, comes back the same,
// and never leaves progress half replaced.
import assert from 'node:assert/strict';
import { makeBackup, partsOf, putSaves, readBackup, readSaves } from '../src/games-backup-lib.js';

/** A stand-in for localStorage that can run out of room. */
class Store {
  constructor(saves = {}, room = Infinity) { this.map = new Map(Object.entries(saves).map(([k, v]) => [k, JSON.stringify(v)])); this.room = room; }
  get length() { return this.map.size; }
  key(i) { return [...this.map.keys()][i] ?? null; }
  getItem(k) { return this.map.get(k) ?? null; }
  removeItem(k) { this.map.delete(k); }
  setItem(k, v) {
    const size = [...this.map].reduce((n, [key, text]) => n + (key === k ? 0 : text.length), v.length);
    if (size > this.room) throw new Error('full');
    this.map.set(k, v);
  }
  all() { return Object.fromEntries([...this.map].sort()); }
}

const saves = {
  'mkplanner-racer': { board: 'pangea' }, 'mkplanner-racer-ghosts': { coast: { pangea: { ms: 1 }, neo65: { ms: 2 } } },
  'mkplanner-shooter-runs': [{ score: 5 }], 'mkplanner-shooter-checkpoint': { floor: 1 },
  'mkplanner-typing-rpg': { hero: { level: 4 }, beaten: ['a'] }, 'mkplanner-typing-rpg-sound': false,
  'mkplanner-typing-monsters': { v: 1, badges: ['x', 'y', 'z'], caught: Array(12).fill('m') }, 'mkplanner-typing-monsters-sound': true,
  'mkplanner-typing-results': [{ wpm: 60 }, { wpm: 61 }], 'mkplanner-typing-keys': { a: { n: 1 } }, 'mkplanner-typing-newgame': { v: 1 },
};
const others = { 'mkplanner-builds': { x: 1 }, 'mkplanner-theme-v2': 'dark' };

// ---- the round trip, into an empty browser
const text = makeBackup(readSaves(new Store({ ...saves, ...others })), new Date('2026-12-25T00:00:00Z'));
const back = readBackup(text);
assert.deepEqual(back.saves, saves);
assert.equal(back.at.toISOString(), '2026-12-25T00:00:00.000Z');
const parts = partsOf(back.saves), ids = parts.map((p) => p.id);
assert.deepEqual(parts.map((p) => [p.id, p.about]), [
  ['racer', '2 best times'], ['shooter', '1 saved score, a run waiting at floor 2'], ['rpg', 'level 4, 1 boss beaten'], ['monsters', '12 monsters caught, 3 of 6 legends'], ['typing', '2 tests, 1 key on the map'], ['other', 'some progress'],
]);
const empty = new Store();
putSaves(empty, back.saves, ids);
assert.deepEqual(empty.all(), new Store(saves).all());

// ---- only the chosen parts change, a part's leftovers go, and it can be undone
{
  const store = new Store({ ...others, 'mkplanner-shooter-checkpoint': { floor: 2 }, 'mkplanner-typing-rpg': { hero: { level: 9 } } });
  const before = store.all();
  const undo = putSaves(store, { 'mkplanner-shooter-runs': [], 'mkplanner-typing-rpg': { hero: { level: 1 } }, 'mkplanner-builds': {} }, ['shooter']);
  assert.deepEqual(store.all(), new Store({ ...others, 'mkplanner-shooter-runs': [], 'mkplanner-typing-rpg': { hero: { level: 9 } } }).all());
  undo();
  assert.deepEqual(store.all(), before);
}
{ // no room: nothing changes
  const store = new Store({ 'mkplanner-racer': { a: 1 } }, 40);
  const before = store.all();
  assert.throws(() => putSaves(store, { 'mkplanner-racer': { a: 2 }, 'mkplanner-racer-ghosts': { long: 'x'.repeat(50) } }, ['racer']));
  assert.deepEqual(store.all(), before);
}

// ---- files that aren't backups
for (const bad of ['', 'hello', 'null', '[]', '{}', '{"app":"mkplanner","kind":"games","v":1}', JSON.stringify({ app: 'mkplanner', kind: 'games', v: 1, saves: others })]) assert.throws(() => readBackup(bad), /backup/, bad);
assert.throws(() => readBackup(JSON.stringify({ app: 'mkplanner', kind: 'games', v: 2, saves })), /newer/);
assert.deepEqual(partsOf({ 'mkplanner-racer-ghosts': [null], 'mkplanner-typing-rpg': { hero: null } }).map((p) => p.about), [null, null]); // odd saves don't break the list
console.log('typing games backup: ok');
