// The 3D viewer's remembered build and page link: node tools/test-viewer-build.mjs
import assert from 'node:assert/strict';
import { readBuild, buildQuery, fittingSet } from '../src/viewerBuild.js';
import { boards, viewerBoards } from '../data/boards/index.js';
import { setsFor } from '../data/sets/index.js';

const read = (q, stored = null) => readBuild(new URLSearchParams(q), stored);
const state = {
  boardId: 'constellation', setId: 'analog-dreams-r3', scene: 'oak', deskmat: 'mint', cable: 'none', lighting: 'daylight', legends: false,
  finish: { accent: 'red', plate: 'blue' }, kits: { accent: 'pink' },
};

// a link reopens the whole build, also where a finish and a kit share an id
const link = buildQuery(state).toString();
const back = read(link);
assert.equal(back.board, 'constellation');
assert.equal(back.set, 'analog-dreams-r3');
assert.deepEqual([back.scene, back.mat, back.cable, back.light, back.legends], ['oak', 'mint', 'none', 'daylight', false]);
assert.deepEqual(back.finish.constellation, { accent: 'red', plate: 'blue' });
assert.deepEqual(back.kits['analog-dreams-r3'], { accent: 'pink' });

// links made before kit-<id> still work
assert.deepEqual(read('set=analog-dreams-r3&accent=yellow').kits['analog-dreams-r3'], { accent: 'yellow' });
assert.equal(read('legends=0').legends, false);

// a link to a set opens on the remembered board; the link wins where both speak
const stored = { board: 'neo65', set: 'ohm', scene: 'walnut', mat: 'navy', light: 'candle', legends: false, finish: { constellation: { accent: 'lilac', plate: 'red' } }, kits: { ohm: { numrow: 'clear' } } };
const mixed = read('set=tiramisu', stored);
assert.deepEqual([mixed.board, mixed.set, mixed.mat, mixed.light, mixed.legends], ['neo65', 'tiramisu', 'navy', 'candle', false]);
assert.deepEqual(mixed.kits.ohm, { numrow: 'clear' });
assert.deepEqual(read('board=constellation&accent=red', stored).finish.constellation, { accent: 'red', plate: 'red' });
assert.equal(read('scene=oak', stored).light, undefined); // the scene's own lighting
assert.equal(read(link, stored).legends, false);
assert.equal(read('legends=1', stored).legends, true);

// caps for MX stems and for Topre stems don't mix
const realforce = viewerBoards.find((b) => b.id === 'realforce-r4-tkl');
assert.deepEqual(setsFor(realforce).map((s) => s.id), ['realforce-stock', 'ursa-dolch-neue', 'ursa-black', 'ursa-classic', 'ursa-kokiri-forest']);
for (const board of boards) assert.ok(setsFor(board).every((s) => /^(gmk|keykobo|mtnu)/.test(s.profile)), board.id);
const pick = (q, was) => { const b = read(q, was); return [b.board, b.set]; };
assert.deepEqual(pick('board=realforce-r4-tkl'), ['realforce-r4-tkl', 'realforce-stock']);
assert.deepEqual(read('board=realforce-r4-tkl&case=G5020').finish['realforce-r4-tkl'], { case: 'G5020' });
assert.deepEqual(pick('board=realforce-r4-tkl&set=ohm'), ['realforce-r4-tkl', 'realforce-stock']);
assert.deepEqual(pick('board=neo65&set=ursa-black'), ['neo65', 'prussian-alert']);
// a link to a set alone goes to a board it fits
assert.deepEqual(pick('set=ursa-classic', stored), ['realforce-r4-tkl', 'ursa-classic']);
assert.deepEqual(pick('set=ohm', { board: 'realforce-r4-tkl', set: 'ursa-black' }), ['pangea-fullsize', 'ohm']);
// each kind of switch keeps its own last set
const both = { board: 'realforce-r4-tkl', set: 'ursa-black', sets: { mx: 'ohm', topre: 'ursa-black' } };
assert.deepEqual(pick('board=neo65', both), ['neo65', 'ohm']);
assert.deepEqual(pick('', both), ['realforce-r4-tkl', 'ursa-black']);
assert.equal(fittingSet(realforce, both.sets, 'tiramisu').id, 'ursa-black');
assert.equal(fittingSet(boards[1], both.sets, 'tiramisu').id, 'tiramisu');

// nothing or nonsense remembered
for (const junk of [null, 3, 'x', [], { board: 7, finish: 'x', kits: null, sets: 5 }]) {
  const b = read('', junk);
  assert.equal(b.board, 'pangea-fullsize');
  assert.equal(b.legends, true);
  assert.deepEqual(b.finish, {});
}
console.log('viewer build: ok');
