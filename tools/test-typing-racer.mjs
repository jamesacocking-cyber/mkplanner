// Checks for the typing racer's rules, rivals and saved ghosts.
import assert from 'node:assert/strict';
import { LISTS } from '../data/typing/words.js';
import {
  NITRO_EVERY, NITRO_KEYS, SKID_KEYS, TRACKS, back, distAt, ghostOf, keepGhost, lapTime, newRace, ordinal, paceTimes, placeAt,
  placeOf, press, summary, topUp, unpackTimes, usualSpeed,
} from '../src/racer-lib.js';

const loop = (words) => { let i = 0; return () => words[i++ % words.length]; };
/** Type text at a key every `gap` ms, carrying on from `t`. */
const type = (race, text, t = 0, gap = 100) => { let out; for (const c of text) out = press(race, c, (t += gap)); return out; };

for (const t of TRACKS) assert.ok(t.list in LISTS && t.keys > 100, t.id);
assert.equal(new Set(TRACKS.map((t) => t.id)).size, TRACKS.length);

{ // a clean run: one key, one length of road, plus the nitro
  const race = newRace(100, loop(['abcd']));
  let t = 0;
  while (race.ms == null) { type(race, 'abcd ', t); t += 500; topUp(race); }
  assert.equal(race.dist, 100);
  assert.equal(race.times.length, 101);
  assert.ok(race.times.every((x, i) => !i || x >= race.times[i - 1]));
  assert.equal(race.right, 100 - NITRO_KEYS * Math.floor(100 / (NITRO_EVERY + NITRO_KEYS)));
  const s = summary(race);
  assert.equal(s.acc, 100);
  assert.equal(s.wpm, 120);
  assert.equal(press(race, 'x', 1e6), null, 'nothing counts after the line');
}
{ // a slip skids once per word, and the next right keys only steady the car
  const race = newRace(100, loop(['hello', 'there']));
  assert.equal(type(race, 'h').ok, true);
  assert.equal(race.dist, 1);
  assert.deepEqual([type(race, 'x').skid, type(race, 'x').skid], [true, false]);
  assert.equal(race.skid, SKID_KEYS);
  type(race, 'lo');
  assert.equal(race.dist, 1);
  type(race, ' ');
  assert.deepEqual([race.at, race.dist, race.skid], [1, 1, 0]);
  type(race, 't');
  assert.equal(race.dist, 2);
  assert.equal(race.slips, 2);
  assert.equal(race.skids, 1);
}
{ // going back to fix a letter: the fix drives on, but no letter pays twice
  const race = newRace(100, loop(['hello']));
  type(race, 'he');
  back(race, 0);
  type(race, 'he');
  assert.equal(race.dist, 2);
  type(race, 'x');
  back(race, 2);
  type(race, 'llo');
  assert.equal(race.words[0].got, 'hello');
  assert.equal(race.right, 5);
  assert.equal(race.dist, 2);
}
{ // spaces: a stray one is ignored, an early one moves to the next word, a missed one waits
  const race = newRace(100, loop(['ab', 'cd']));
  assert.equal(press(race, ' ', 5), null);
  type(race, 'a ');
  assert.deepEqual([race.at, race.slips], [1, 1]);
  type(race, 'cdxxxxxxxxxxxxxxx');
  assert.equal(race.at, 1);
  assert.ok(race.words[1].got.length <= 10);
  type(race, ' ');
  assert.equal(race.at, 2);
}
{ // rivals
  const times = paceTimes(200, 60);
  assert.equal(times.at(-1), 40000);
  assert.equal(distAt(times, 20000), 100);
  assert.equal(distAt(times, -5), 0);
  assert.equal(distAt(times, 1e9), 200);
  assert.equal(distAt([0, 100, 100, 100, 300], 100), 3, 'a nitro jump');
  assert.equal(distAt([0, 100, 100, 100, 300], 200), 3.5);
  const rivals = [{ ms: 40000, times }, { ms: 30000, times: paceTimes(200, 80) }];
  assert.deepEqual([placeOf(35000, rivals), placeOf(30000, rivals), placeOf(50000, rivals)], [2, 1, 3]);
  assert.equal(placeAt(110, 20000, rivals), 2);
  assert.equal(usualSpeed([]), null);
  assert.equal(usualSpeed([{ mode: 'time', wpm: 60 }, { mode: 'words', wpm: 71 }, { mode: 'flawless', wpm: 500 }]), 66);
}
{ // ghosts
  const track = { id: 'x', keys: 3 };
  const ghosts = {};
  assert.equal(ghostOf(ghosts, track, 'neo65'), null);
  assert.equal(keepGhost(ghosts, track, 'neo65', { ms: 300, wpm: 1, acc: 1, at: 1 }, [0, 99.6, 200.2, 300]), true);
  assert.deepEqual(unpackTimes(ghostOf(ghosts, track, 'neo65').gaps), [0, 100, 200, 300]);
  assert.equal(keepGhost(ghosts, track, 'neo65', { ms: 310 }, [0, 1, 2, 310]), false);
  assert.equal(keepGhost(ghosts, track, '', { ms: 310 }, [0, 1, 2, 310]), true, 'each keyboard has its own');
  assert.equal(ghostOf(ghosts, { id: 'x', keys: 4 }, 'neo65'), null, 'a changed track starts afresh');
}
assert.deepEqual([1, 2, 3, 4, 11, 12, 21].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '21st']);
assert.deepEqual([lapTime(0), lapTime(9960), lapTime(59960), lapTime(83400)], ['0:00.0', '0:10.0', '1:00.0', '1:23.4']);
console.log('Typing racer checks passed.');
