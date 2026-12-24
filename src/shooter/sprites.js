// The shooter's cast and props, modelled in code (see sculpt.js). Everything is original and made
// of what you'd find inside a keyboard, or under one.
import { R } from './palette.js';
import { ball, block, crumble, limb, mat, sculpt, turn } from './sculpt.js';

const dark = mat(R.GREY, 1, 4);
const steel = mat(R.STEEL, 3, 12, { shiny: 1 });
const bone = mat(R.BONE, 6, 15);
const eye = mat(R.HOT, 9, 15);
const pupil = mat(R.GREY, 1, 2);
const wave = (t) => Math.sin(t * Math.PI * 2);

const teeth = (n, y, z, width, long, m = bone) => Array.from({ length: n }, (_, i) => {
  const x = (i / (n - 1) - 0.5) * width;
  return limb([x, y, z - Math.abs(x) * 0.25], [x, y - long * (i % 2 ? 0.7 : 1), z - Math.abs(x) * 0.25 + 1], 1.5, 0.4, m);
});

/** Fluff: what lives under the space bar. */
function fluff(t, { bite = 0, body = R.DUST, horns = false } = {}) {
  const fur = mat(body, 2, 11, { rough: 0.55 });
  const hop = Math.abs(wave(t / 2)) * 9;
  const squash = 1 - Math.max(0, 3 - hop) * 0.04;
  const y = 23 + hop;
  const tufts = Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.4, r = 22 + (i % 3) * 2, up = Math.sin(i * 1.7) * 0.8;
    return ball([Math.cos(a) * r * 0.92, y + up * 17, Math.sin(a) * 9], 5 + (i % 4), fur);
  });
  return [
    ball([0, y, 0], [24, 21 * squash, 18], fur), tufts,
    limb([-10, y + 14, 0], [-17 + wave(t) * 2, y + 38, -4], 6, 3, fur), limb([10, y + 14, 0], [16 + wave(t) * 2, y + 36, -4], 6, 3, fur),
    horns ? [limb([-20, y + 10, 6], [-32, y + 28, 8], 5, 1, bone), limb([20, y + 10, 6], [32, y + 28, 8], 5, 1, bone)] : [],
    ball([-8, y + 6, 17], [5.5, 6, 4], eye), ball([8, y + 6, 17], [5.5, 6, 4], eye),
    ball([-7, y + 5, 21], [1.8, 2.8, 1.5], pupil), ball([7, y + 5, 21], [1.8, 2.8, 1.5], pupil),
    ball([0, y - 7 - bite * 2, 16], [12, 4 + bite * 5, 5], mat(R.RED, 1, 4)), teeth(6, y - 4 + bite, 21, 19, 5 + bite * 2),
    ball([-12, 5 + hop * 0.8, 6], [7, 4, 8], fur), ball([12, 5 + hop * 0.8, 6], [7, 4, 8], fur),
  ];
}

/** Rattler: a stabiliser that grew legs. */
function rattler(t, { bite = 0 } = {}) {
  const wire = mat(R.YELLOW, 4, 14, { shiny: 1 });
  const shell = mat(R.RED, 3, 11);
  const y = 27 + wave(t * 2) * 1.5;
  const legs = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => {
    const step = wave(t + i / 3 + (s > 0 ? 0.5 : 0)) * 5;
    const knee = [s * (24 + i * 4), y + 16 - i * 5, 8 - i * 8];
    return [limb([s * 12, y, 4 - i * 4], knee, 2.2, 1.8, wire), limb(knee, [s * (30 + i * 5) + step, 1 + Math.max(0, step), 14 - i * 11], 1.8, 1.2, wire)];
  }));
  return [
    legs, block([0, y, 0], [15, 9, 11], shell, turn(8, 0, 0), 0.8), block([0, y + 10, -1], [8, 3, 7], dark, turn(8), 0.9),
    ball([0, y + 2, 11], [7.5, 6.5, 5], mat(R.GREY, 2, 6)), ball([0, y + 2, 13], [5.5, 4.8, 4.5], eye), ball([0, y + 2, 17.4], [1.4, 3.4, 1], pupil),
    limb([-8, y - 7, 10], [-5 + bite * 3, y - 16 - bite * 3, 16], 2.6, 0.6, bone), limb([8, y - 7, 10], [5 - bite * 3, y - 16 - bite * 3, 16], 2.6, 0.6, bone),
  ];
}

/** Ghost key: a key press nobody made. */
function ghost(t, { bite = 0 } = {}) {
  const pale = mat(R.GLOW, 3, 13);
  const y = 46 + wave(t) * 3;
  const tails = Array.from({ length: 7 }, (_, i) => {
    const x = (i - 3) * 7;
    return limb([x * 0.95, y - 14, 0], [x * 0.8 + wave(t + i / 5) * 5, 6 + (i % 2) * 7 + wave(t + i / 3) * 3, -2], 5, 1, pale);
  });
  return [
    tails, block([0, y, 0], [26, 17, 20], pale, turn(16, wave(t) * 6, 0), 0.66),
    ball([-9, y + 1, 21], [5, 7, 4], pupil), ball([9, y + 1, 21], [5, 7, 4], pupil),
    ball([-8, y + 2, 25], 1.7, eye), ball([8, y + 2, 25], 1.7, eye),
    ball([0, y - 11, 23], [5 + bite * 3, 3 + bite * 5, 3], pupil),
  ];
}

/** Spill: somebody's energy drink, still in there, and wearing the can. */
function spill(t, { bite = 0 } = {}) {
  const wet = mat(R.GREEN, 2, 12, { shiny: 1 });
  const can = turn(0, 0, -16);
  const s = wave(t) * 3;
  const y = 28 + s * 0.6;
  return [
    ball([0, 7, 0], [35 - s, 8, 20], wet), ball([-15, 13, 6], [15, 13, 13], wet), ball([17, 11, 5], [14, 11, 12], wet),
    ball([0, y, 0], [22 + s * 0.4, 26 + s, 17], wet), ball([4, y + 21, 0], [13, 14, 12], wet),
    limb([-18, y, 5], [-34, y + 6 + s * 2, 12 + bite * 8], 7, 4, wet), limb([18, y, 5], [35, y + 12 - s * 2 + bite * 6, 12 + bite * 8], 7, 4, wet),
    ball([-6, y + 20, 13], [5, 5.5, 4], mat(R.YELLOW, 9, 15)), ball([10, y + 24, 11], [4, 4.5, 4], mat(R.YELLOW, 9, 15)),
    ball([-6, y + 19, 17], [1.6, 2.6, 1.4], pupil), ball([10, y + 23, 15], [1.4, 2.2, 1.4], pupil),
    ball([0, y + 4, 16], [12, 5 + bite * 6, 4], mat(R.RED, 1, 3)), teeth(5, y + 8 + bite * 3, 19, 18, 5),
    Array.from({ length: 11 }, (_, i) => ball([9 + i * 0.6, y + 34 + i * 2, -1], [10, 2.4, 10], i > 2 && i < 7 ? mat(R.PURPLE, 4, 12) : steel, can)),
    ball([-25, 9, 13], [3, 3, 3], wet), ball([28, 5, 14], [4, 2.5, 3], wet),
  ];
}

/** Solderer: a line robot that never clocked off. `big` is the Foreman. */
function solderer(t, { bite = 0, big = false } = {}) {
  const plate = big ? mat(R.RED, 2, 11) : mat(R.ORANGE, 2, 11);
  const step = wave(t) * 5;
  const arm = bite * 20;
  return [
    limb([-11, 32, 0], [-13, 18, 4 + step], 6, 5, dark), limb([11, 32, 0], [13, 18, 4 - step], 6, 5, dark),
    block([-14, 8 + Math.max(0, step) * 0.6, 4 + step], [8, 8, 10], steel, null, 0.8), block([14, 8 + Math.max(0, -step) * 0.6, 4 - step], [8, 8, 10], steel, null, 0.8),
    block([0, 50, 0], [22, 17, 14], plate, turn(4, 0, step * 0.4)), block([0, 34, 1], [14, 5, 11], dark),
    block([0, 52, 14], [11, 8, 2], mat(R.GREY, 2, 6)), [-6, 0, 6].map((x, i) => ball([x, 52, 17], 2.2, i === 1 ? mat(R.GLOW, 8, 14) : eye)),
    block([0, 75, 1], [13, 9, 11], steel, turn(6, 0, step * -0.5), 0.85), block([0, 75, 13], [10, 3.2, 2], eye, turn(6)),
    big ? [-10, 10].map((x) => limb([x, 82, 0], [x * 2, 97, 2], 4, 1.4, bone)) : limb([7, 83, 0], [9, 94, -2], 1.4, 1, steel),
    ball([-26, 60, 0], 9, steel), ball([26, 60, 0], 9, steel),
    limb([-28, 57, 2], [-34, 38 + arm * 0.6, 12 + bite * 6], 6, 5, dark), limb([-34, 38 + arm * 0.6, 12 + bite * 6], [-31, 25 + arm * 1.6, 26], 5, 3, steel),
    limb([-31, 25 + arm * 1.6, 26], [-29, 13 + arm * 2, 32], 3, 0.8, eye),
    limb([28, 57, 2], [35, 40, 10], 6, 5, dark), block([35, 31, 13], [8, 8, 8], plate, turn(0, 20, 0)), [-4, 4].map((x) => limb([35 + x, 24, 17], [35 + x * 0.6, 14, 21], 2.4, 1, steel)),
  ];
}

/** The Motherboard: the last thing on the last floor. */
function motherboard(t, { bite = 0 } = {}) {
  const board = mat(R.GREEN, 3, 10);
  const gold = mat(R.YELLOW, 5, 14, { shiny: 1 });
  const y = 68 + wave(t) * 3;
  const cables = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => {
    const a = [s * (16 + i * 9), y - 22, 0], b = [s * (26 + i * 11) + wave(t + i / 3) * 5, 26, 10], c = [s * (22 + i * 12) + wave(t + i / 4) * 8, 5 + i * 3 + bite * 14, 20 + bite * 10];
    const m = [mat(R.PINK, 3, 12), mat(R.PURPLE, 3, 12), mat(R.TEAL, 3, 12)][i];
    return [limb(a, b, 4.5, 3.8, m), limb(b, c, 3.8, 3, m), block(c, [4.5, 5, 4.5], gold)];
  }));
  const chips = [[-36, 18], [-37, -4], [36, 16], [37, -6], [-20, 24], [20, 24], [-22, -21], [22, -21]].map(([x, dy]) => block([x, y + dy, 8], [6, 5, 3], dark));
  return [
    cables, block([0, y, 0], [50, 32, 4], board), chips,
    [-44, -33, -22, 22, 33, 44].map((x) => block([x, y + 33, 1], [3, 5, 3], gold)),
    ball([0, y + 2, 5], [21, 20, 9], steel), ball([0, y + 2, 10], [15, 14, 9], mat(R.BONE, 7, 15)), ball([wave(t) * 3, y + 2, 17], [8, 8, 4], eye), ball([wave(t) * 3.5, y + 2, 21], [2.4, 6, 1.4], pupil),
    ball([0, y - 23, 8], [15, 3 + bite * 5, 4], pupil), teeth(7, y - 20 + bite * 2, 12, 26, 6),
    [-28, 28].map((x) => ball([x, y + 9, 6], 3.4, mat(R.GLOW, 7, 14))),
  ];
}

const MODELS = {
  fluff: [96, 96, fluff, {}], rattler: [104, 72, rattler, {}], ghost: [80, 88, ghost, {}], spill: [96, 96, spill, {}], solderer: [96, 104, solderer, {}],
  bigfluff: [96, 96, fluff, { body: R.PURPLE, horns: true }], foreman: [96, 104, solderer, { big: true }], motherboard: [128, 112, motherboard, {}],
};
const WALK = 6;
export const DEATHS = 5;

/** Frames for one kind of foe: walk[], bite, die[]. */
function shoot([w, h, model, look]) {
  const walk = Array.from({ length: WALK }, (_, i) => sculpt(w, h, model(i / WALK, look)));
  return { walk, bite: sculpt(w, h, model(0.25, { ...look, bite: 1 })), die: Array.from({ length: DEATHS }, (_, i) => crumble(walk[0], (i + 0.6) / DEATHS, i >> 1)) };
}

const cap = (ramp, rot, size = 11) => [block([0, 16, 0], [size, size * 0.68, size], mat(ramp, 4, 13), rot, 0.68)];

function drum() {
  const red = mat(R.RED, 3, 11, { shiny: 1 });
  const hoop = mat(R.STEEL, 3, 11);
  const ring = (y, r, m, tall = 3) => ball([0, y, 0], [r, tall, r], m);
  return [
    Array.from({ length: 21 }, (_, i) => ring(6 + i * 2, 17, red)), [6, 20, 34, 47].map((y) => ring(y, 18.4, hoop, 2.4)), ring(48, 15, dark, 2.5),
    block([0, 27, 17], [7, 7, 1.5], mat(R.YELLOW, 8, 14), turn(0, 0, 45)), limb([0, 31, 19], [0, 26, 19], 1.5, 1, pupil), ball([0, 23, 19], 1.3, pupil),
  ];
}
function mug() {
  const china = mat(R.BONE, 6, 15, { shiny: 1 });
  return [
    Array.from({ length: 13 }, (_, i) => ball([0, 5 + i * 2, 0], [12, 3, 12], i > 4 && i < 8 ? mat(R.ORANGE, 5, 12) : china)), ball([0, 30.5, 1], [9.5, 2, 9.5], mat(R.BROWN, 2, 6)),
    [[12, 24], [19, 22], [20, 15], [13, 10]].map((p, i, all) => (i ? limb([...all[i - 1], 0], [...p, 0], 2.4, 2.4, china) : [])),
    limb([-3, 35, 0], [1, 45, 0], 1.6, 0.6, mat(R.GREY, 9, 13)), limb([4, 36, 0], [2, 49, 0], 1.5, 0.5, mat(R.GREY, 9, 13)),
  ];
}
const box = () => [block([0, 14, 0], [20, 14, 15], mat(R.BROWN, 4, 12), turn(12, 28, 0)), block([-9, 33, 0], [10, 7, 9], mat(R.BROWN, 5, 13), turn(12, -15, 0)), cap(R.ORANGE, turn(20, 30, 0), 6).map((p) => ({ ...p, at: [17, 34, 4] }))];

const barrel = turn(38, 0, 0);
/** The keycap gun, seen from behind it. */
function gun(kick) {
  const shell = mat(R.BONE, 4, 13), dim = mat(R.CONCRETE, 2, 8), hot = mat(R.ORANGE, 5, 12);
  const back = kick * 8;
  const row = [-13, 0, 13].map((x, i) => block([x, 25, 6 + back], [5.6, 4, 5.6], i === 1 ? hot : mat(R.GREY, 3, 8), null, 0.72));
  return [
    block([0, 8, 2 + back], [24, 14, 30], shell, null, 0.86), row, block([0, 23, -18 + back], [16, 3, 8], dark),
    [-9, 0, 9].map((x) => ball([x, 26, -18 + back], 2, x ? mat(R.GLOW, 7, 13) : eye)),
    limb([0, 12, -30 + back], [0, 14, -84 + back * 2.2], 13, 9, steel), [-44, -58, -72].map((z) => ball([0, 13, z + back * 1.6], [13.5, 13.5, 3], hot)),
    limb([-15, 6, -26], [-11, 9, -72 + back], 4, 3, dark), limb([15, 6, -26], [11, 9, -72 + back], 4, 3, dark),
    Array.from({ length: 26 }, (_, i) => ball([-31 + Math.cos(i * 1.3) * 4, 4 + Math.sin(i * 1.3) * 5 - i * 0.6, -8 + i * 2.2], 2.2, hot)),
    limb([34, -6, 46], [23, 6, 16], 15, 11, mat(R.BLUE, 2, 8)), [0, 1, 2, 3].map((i) => limb([25, 13 - i * 1.5, 14 - i * 9], [13, 20 - i * 1.5, 12 - i * 9], 5, 4, dim)),
  ];
}

/** The keycap whose face is in the status bar. hurt from 0 (fine) to 3 (barely). */
function face(hurt, mood) {
  const skin = mat([R.ORANGE, R.ORANGE, R.RED, R.RED][hurt], 4, 13);
  const y = 15;
  const open = mood === 'ouch' ? 2 : mood === 'grin' ? 1 : 0;
  const eyeY = y + 3;
  const lids = hurt >= 2 ? 1.6 : 2.8;
  return [
    block([0, y, 0], [15, 13, 12], skin, turn(8), 0.8),
    [-5, 5].map((x) => [ball([x, eyeY, 12], [3, mood === 'ouch' ? 1 : lids, 2.4], bone), mood === 'ouch' ? [] : ball([x + (mood === 'left' ? -1.2 : mood === 'right' ? 1.2 : 0), eyeY, 14.2], [1.2, 1.5, 1], pupil)]),
    ball([0, y - 6, 12.5], [open === 1 ? 6 : 4, open === 2 ? 3.4 : open ? 2.6 : 1.1, 2], pupil), open === 1 ? block([0, y - 5, 14], [4.5, 0.9, 1], bone) : [],
    hurt >= 1 ? limb([8, y + 9, 10], [10, y + 3, 11], 0.9, 0.6, dark) : [], hurt >= 2 ? limb([-10, y + 1, 12], [-8, y - 5, 13], 1, 0.7, dark) : [],
    hurt >= 3 ? [limb([-3, y + 11, 9], [2, y + 7, 10.5], 1, 0.6, dark), limb([2, y + 7, 10.5], [-1, y + 5, 12], 0.8, 0.5, dark)] : [],
  ];
}

const burst = (size) => Array.from({ length: 9 }, (_, i) => limb([0, 32, 0], [Math.cos(i * 0.7) * size * (i % 2 ? 1 : 0.6), 32 + Math.sin(i * 0.7) * size * (i % 2 ? 1 : 0.6), 2], size * 0.3, 0.6, mat(R.HOT, 8, 15)));

/** Every picture the game uses. Takes a moment, so call it once. */
export function makeSprites() {
  return {
    foes: Object.fromEntries(Object.entries(MODELS).map(([id, m]) => [id, shoot(m)])),
    caps: Array.from({ length: 6 }, (_, i) => sculpt(32, 32, cap(R.BONE, turn(i * 60, i * 45, i * 30)))),
    bolts: [0, 1].map((i) => sculpt(40, 40, [ball([0, 20, 0], 12 + i * 2, mat(R.HOT, 5, 12)), burstRing(i)])),
    drum: sculpt(48, 56, drum()), mug: sculpt(48, 52, mug()), box: sculpt(64, 56, box()),
    boom: [14, 24, 31].map((s) => sculpt(64, 64, [ball([0, 32, 0], s * 0.62, mat(R.HOT, 6, 15)), burst(s)], { outline: false })),
    gun: [0, 1].map((k) => sculpt(136, 112, gun(k), { view: barrel, lift: 20 })),
    flash: sculpt(64, 64, burst(30), { outline: false }),
    faces: [0, 1, 2, 3].map((h) => Object.fromEntries(['ahead', 'left', 'right', 'grin', 'ouch'].map((m) => [m, sculpt(34, 32, face(h, m))]))),
  };
}
function burstRing(i) {
  return Array.from({ length: 8 }, (_, j) => { const a = j * Math.PI / 4 + i * 0.4; return limb([Math.cos(a) * 11, 20 + Math.sin(a) * 11, 0], [Math.cos(a) * 18, 20 + Math.sin(a) * 18, 0], 2.4, 0.6, mat(R.HOT, 8, 14)); });
}
