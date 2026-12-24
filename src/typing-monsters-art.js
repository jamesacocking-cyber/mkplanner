// Pixel art for Wildcaps: the monsters, tall grass, the blank cap that catches them and what each
// element looks like when it hits. All drawn by code on the grid in pixel-pad.js; maps, people and
// battle backdrops come from the RPG's typing-rpg-art.js.
import { INK, R, cap, pad } from './pixel-pad.js';
import { THEMES } from './typing-rpg-art.js';

const ink = [INK, INK, INK, INK];
const C = {
  char: ['#2a2230', '#40343f', '#5c4a52', '#7d6668'], flame: ['#c23a0c', '#f2701d', '#ffb02e', '#fff0a0'],
  crab: ['#7a1f14', '#b8361e', '#e55a2c', '#ff9a5c'], brass: ['#7a4f12', '#b07c22', '#dcae44', '#ffe28a'],
  hippo: ['#27508c', '#3f7cc0', '#6aaae4', '#b4dcfa'], belly: ['#8fb4d0', '#b9d6e6', '#dff0f4', '#ffffff'],
  squid: ['#4a2468', '#7a3c94', '#ac62c0', '#e0a4e4'], hedge: ['#1f5426', '#357a30', '#58a63c', '#9cd660'],
  hog: ['#7d5a3c', '#a9805a', '#d6ac80', '#f4d6ae'], thyme: ['#5c6e3c', '#84985a', '#b4c486', '#e2ecb8'],
  capy: ['#6b4420', '#9a672f', '#c89046', '#eabf74'], volt: ['#c98a08', '#f2c230', '#ffe25c', '#fff8bc'],
  bug: ['#33404e', '#50647a', '#7c94a8', '#bccdd6'], wombat: ['#5a4638', '#806650', '#a68a6c', '#cdb494'],
  brick: ['#7c3a24', '#a85638', '#cc7a54', '#e8a684'], geode: ['#4c4654', '#6c6574', '#938c98', '#c2bcc4'],
  gem: ['#5c2c96', '#8c4cc8', '#bc82ec', '#efd0ff'], stoat: ['#8aa4be', '#bcd2e4', '#e6f2fa', '#ffffff'],
  yak: ['#4a5a7c', '#6a80a4', '#94aeca', '#c8dcea'], ice: ['#4a98c8', '#7cc8ea', '#b8eafa', '#ffffff'], bone: R.horn,
};

/** A lick of flame standing on x, y. */
function lick(p, x, y, w, h, tone = C.flame) {
  p.poly([[x - w / 2, y], [x - w * 0.55, y - h * 0.45], [x - w * 0.1, y - h], [x + w * 0.2, y - h * 0.62], [x + w * 0.5, y - h * 0.72], [x + w / 2, y]], tone[1]);
  p.poly([[x - w * 0.3, y], [x - w * 0.3, y - h * 0.38], [x, y - h * 0.68], [x + w * 0.32, y - h * 0.34], [x + w * 0.3, y]], tone[2]);
  p.poly([[x - w * 0.14, y], [x, y - h * 0.36], [x + w * 0.16, y]], tone[3]);
}
/** A pointed shard, lit from the left. */
const shard = (p, points, tone) => { const xs = points.map((q) => q[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2; p.poly(points, (x) => (x < mid - 0.4 ? tone[3] : x < mid + 1.2 ? tone[2] : tone[1])); };
const leafAt = (p, x, y, w, h, tone = C.hedge) => { p.poly([[x - w, y], [x, y - h], [x + w, y], [x, y + h]], (dx, dy) => (dy < y ? tone[3] : tone[2])); p.box(x - w + 1, y, w * 2 - 2, 0.8, tone[1]); };
const bolt = (p, x, y, s, c = C.volt[2]) => p.poly([[x + 2 * s, y], [x - 1.4 * s, y + 3.4 * s], [x + 0.2 * s, y + 3.4 * s], [x - 1.6 * s, y + 7 * s], [x + 2.6 * s, y + 2.6 * s], [x + 0.8 * s, y + 2.6 * s]], c);

// each is [width, height, draw], facing left
const MONSTERS = {
  charlamb: [32, 32, (p) => {
    for (const x of [12, 16, 21, 25]) p.box(x, 24, 2.6, 7, C.char[x % 2 ? 0 : 1]);
    lick(p, 28, 15, 6, 9);
    p.ball(19, 18, 10, 8.4, C.char, { rough: 0.28 });
    for (const [x, y] of [[15, 15], [21, 13], [25, 18], [18, 21], [23, 23]]) p.box(x, y, 2.4, 1.6, C.flame[1]).box(x + 0.6, y, 1.2, 1, C.flame[2]);
    p.poly([[13, 11], [18, 8], [16, 14]], R.horn[1]);
    p.ball(8.5, 14, 6, 6.6, R.horn).ball(6.4, 17.4, 4, 3.2, R.horn, { bias: 0.3 });
    lick(p, 9, 8.6, 6, 7);
    p.eye(4.4, 11.6, { size: 3.4, look: -1 }).eye(10, 11.6, { size: 3.4, look: -1 }).box(4, 17.4, 1.2, 1.2, INK).box(5.4, 19, 4, 1, R.horn[0]);
  }],
  blazeram: [46, 42, (p) => {
    for (const x of [16, 22, 32, 37]) p.box(x, 31, 4, 10, C.char[x % 2 ? 0 : 1]).box(x, 38, 4, 3, INK);
    lick(p, 41, 20, 9, 15); lick(p, 32, 15, 10, 11); lick(p, 24, 13, 8, 9);
    p.ball(28, 23, 15, 11.6, C.char, { rough: 0.24 });
    for (const [x, y] of [[21, 18], [29, 15], [36, 20], [25, 27], [33, 28], [39, 25]]) p.box(x, y, 3.4, 2, C.flame[1]).box(x + 0.8, y, 1.8, 1.2, C.flame[2]);
    p.ball(12, 20, 8, 8.6, R.horn).ball(8.6, 25, 5.4, 4.4, R.horn, { bias: 0.25 });
    p.tube([[14, 12], [21, 10], [24, 16], [21, 22], [16, 20], [17, 16]], 2.6, C.flame).tube([[8, 12], [4, 9], [1.6, 13], [3, 17]], 2, C.flame);
    p.poly([[5, 15.6], [10, 18], [10, 19.4], [5, 17.4]], INK).poly([[17, 15.6], [12.4, 18], [12.4, 19.4], [17, 17.4]], INK);
    p.eye(6, 17.8, { size: 3.6, look: -1, white: C.flame[3] }).eye(12.4, 17.8, { size: 3.6, look: -1, white: C.flame[3] });
    p.box(5, 25, 1.6, 1.6, INK).box(9, 25, 1.6, 1.6, INK).box(6, 28, 6, 1, R.horn[0]);
  }],
  pinchar: [32, 32, (p) => {
    for (const [x, d] of [[11, -3], [15, -1], [20, 2], [24, 4]]) p.tube([[x, 24], [x + d, 30]], 1.2, C.crab);
    p.tube([[9, 19], [4, 15]], 1.7, C.crab).tube([[24, 19], [28, 14]], 1.7, C.crab);
    p.ball(4.4, 10, 4, 4.4, C.crab).poly([[3, 4], [6, 4], [4.6, 10]], null).ball(27.6, 9, 4, 4.4, C.crab).poly([[26, 3], [29, 3], [27.6, 9]], null);
    lick(p, 4.6, 8, 3.6, 6); lick(p, 27.6, 7, 3.6, 6);
    p.ball(16.4, 21, 10, 7, C.crab).box(9, 24.6, 15, 1.2, C.crab[0]);
    p.tube([[13, 15], [12.6, 11]], 0.8, C.crab).tube([[19, 15], [19.4, 11]], 0.8, C.crab);
    p.eye(10.4, 7.6, { size: 4, look: -1 }).eye(17.4, 7.6, { size: 4, look: -1 }).box(12, 20.6, 6, 1.4, INK).box(13, 22, 1.2, 1.2, '#fff');
    p.box(20, 18, 2, 1.4, C.crab[3]).box(22.4, 20, 1.4, 1.2, C.crab[3]);
  }],
  crucicrab: [48, 42, (p) => {
    for (const [x, d] of [[15, -5], [21, -2], [30, 3], [36, 6]]) p.tube([[x, 33], [x + d, 40]], 1.8, C.crab);
    lick(p, 21, 12, 7, 8); lick(p, 28, 12, 9, 11); lick(p, 35, 12, 6, 7);
    p.poly([[15, 11], [41, 11], [38, 27], [18, 27]], (x) => (x < 20 ? C.brass[3] : x < 33 ? C.brass[2] : C.brass[1])).ball(28, 11.4, 13, 2.8, C.flame, { bias: 0.5 }).box(16, 20, 24, 1.6, C.brass[0]);
    p.poly([[20, 13], [23, 13], [22.6, 19], [21, 19]], C.flame[1]);
    p.tube([[14, 28], [7, 24]], 2.6, C.crab).tube([[37, 28], [43, 25]], 2.4, C.crab);
    p.ball(6.6, 16, 6, 7, C.crab).poly([[4, 7], [9, 7], [6.4, 16]], null).ball(43, 18, 4.6, 5.6, C.crab).poly([[41, 11], [45, 11], [43, 18]], null);
    p.ball(25, 31, 14.6, 7.4, C.crab).box(13, 35, 24, 1.4, C.crab[0]);
    p.eye(15, 25, { size: 4.6, look: -1, white: C.flame[3] }).eye(23, 25, { size: 4.6, look: -1, white: C.flame[3] }).poly([[14, 23], [20, 25.4], [20, 26.6], [14, 24.4]], INK).poly([[28.4, 23], [22.6, 25.4], [22.6, 26.6], [28.4, 24.4]], INK);
    p.box(17, 32, 9, 2, INK).box(18.4, 32, 1.6, 1.2, '#fff').box(22.4, 32, 1.6, 1.2, '#fff').box(31, 29, 3, 1.6, C.crab[3]);
  }],
  hippuddle: [32, 32, (p) => {
    p.ball(16, 30, 15, 2.4, C.ice);
    p.box(12, 24, 4, 6, C.hippo[1]).box(23, 24, 4, 6, C.hippo[0]).ball(20, 20, 9.6, 7.8, C.hippo).ball(19, 24, 6.4, 3.6, C.belly);
    p.ball(14.6, 5.6, 2, 2.2, C.hippo).ball(6.6, 5.8, 2, 2.2, C.hippo).ball(10.6, 12, 7.4, 7, C.hippo).ball(8, 17, 7.4, 5, C.hippo, { bias: 0.25 });
    p.box(4.4, 13.8, 1.6, 1.4, INK).box(9.4, 13.8, 1.6, 1.4, INK).box(3, 18.6, 9, 1, C.hippo[0]).box(5, 19.4, 2, 1.8, '#fff').box(9, 19.4, 2, 1.8, '#fff');
    p.eye(5.4, 8, { size: 3.4, look: -1 }).eye(11.4, 8, { size: 3.4, look: -1 }).tube([[28.6, 17], [31, 14.6]], 0.8, C.hippo).box(24, 15, 2, 1.4, C.hippo[3]);
  }],
  hippotide: [48, 42, (p) => {
    p.ball(24, 39.6, 23, 2.8, C.ice);
    p.box(17, 31, 6, 8, C.hippo[1]).box(33, 31, 6, 8, C.hippo[0]).ball(29, 25, 15, 12, C.hippo).ball(28, 32, 11, 5, C.belly);
    // a wave rides along its back
    p.poly([[17, 14], [20, 5], [27, 2], [33, 5], [30, 6], [29, 9], [35, 8], [41, 11], [46, 19], [44, 23], [38, 15], [28, 13]], (x, y) => (y < 6 ? '#fff' : y < 10 ? C.ice[2] : C.ice[1]));
    p.ball(20.6, 9, 2.8, 3, C.hippo).ball(8, 9, 2.8, 3, C.hippo).ball(14, 17, 10, 9, C.hippo).ball(11, 24, 10.6, 7, C.hippo, { bias: 0.2 });
    p.box(5, 19.6, 2.4, 2, INK).box(12.4, 19.6, 2.4, 2, INK).poly([[2, 25.6], [20, 25.6], [18, 31.4], [5, 31.4]], INK).ball(12, 30, 5.4, 1.8, R.pink);
    p.box(4.6, 25.4, 3, 3.6, '#fff').box(14.4, 25.4, 3, 3.6, '#fff');
    p.eye(7, 11.6, { size: 4.4, look: -1 }).eye(15, 11.6, { size: 4.4, look: -1 }).box(6.4, 10.8, 5, 1.4, C.hippo[0]).box(15, 10.8, 5, 1.4, C.hippo[0]);
  }],
  squink: [32, 32, (p) => {
    for (const [x, d] of [[9, -3], [13, 0], [18, 1], [22, 4]]) p.tube([[x, 22], [x + d, 27], [x + d + 2, 30]], 1.6, C.squid);
    p.poly([[15.6, 0], [25, 9], [6, 9]], (x) => (x < 12 ? C.squid[3] : x < 18 ? C.squid[2] : C.squid[1])).ball(15.6, 14, 8.4, 9.6, C.squid);
    p.eye(8.4, 14, { size: 4.8, look: -1 }).eye(16, 14, { size: 4.8, look: -1 }).box(12, 20.6, 4, 1.2, INK);
    p.box(19, 7, 2, 2, C.squid[3]).box(21, 11, 1.4, 1.4, C.squid[3]).ball(3, 21, 1.8, 1.8, ink).ball(1.6, 16.6, 1, 1, ink);
  }],
  inkraken: [48, 44, (p) => {
    for (const [a, b, c] of [[[12, 29], [4, 33], [2, 27]], [[15, 31], [9, 40], [3, 39]], [[20, 32], [18, 42], [13, 42]], [[26, 32], [29, 42], [34, 42]], [[31, 31], [38, 39], [44, 38]], [[34, 28], [43, 31], [45, 24]]]) p.tube([a, b, c], 2.4, C.squid);
    p.poly([[24, 0], [38, 13], [35, 15], [12, 15], [9, 13]], (x) => (x < 19 ? C.squid[3] : x < 28 ? C.squid[2] : C.squid[1])).ball(23.6, 20, 12.6, 13, C.squid);
    p.eye(11.6, 18, { size: 7, look: -1, white: '#ffe27a' }).eye(23, 18, { size: 7, look: -1, white: '#ffe27a' });
    p.poly([[10.6, 15.6], [19, 18.4], [19, 20], [10.6, 17.6]], INK).poly([[31, 15.6], [22.6, 18.4], [22.6, 20], [31, 17.6]], INK);
    p.box(17, 28, 7, 2, INK).box(28, 9, 3, 2.6, C.squid[3]).box(31.6, 14, 2, 2, C.squid[3]).box(25, 6, 2, 2, C.squid[3]);
    p.box(0, 21, 6, 5.4, R.cream[2]).box(0, 25, 6, 1.6, R.cream[0]).box(42, 18, 6, 5.4, R.cream[2]).box(42, 22, 6, 1.6, R.cream[0]); // a keycap in each of its best arms
  }],
  hedgling: [32, 32, (p) => {
    p.box(10, 26, 3, 4.6, C.hog[1]).box(21, 26, 3, 4.6, C.hog[0]);
    p.ball(19, 17, 11.4, 11, C.hedge, { rough: 0.34 });
    for (const [x, y] of [[14, 8], [20, 6], [26, 11], [28, 18], [22, 14], [24, 24]]) leafAt(p, x, y, 2.6, 1.8);
    p.ball(9.6, 20.4, 7, 6.4, C.hog).poly([[4, 19], [-1, 21.6], [4.4, 24]], C.hog[2]).box(-1, 20.4, 2.2, 2.2, INK);
    p.eye(5, 16.6, { size: 3.4, look: -1 }).eye(10.4, 16.6, { size: 3.4, look: -1 }).box(5, 23.8, 5, 1, C.hog[0]).box(18, 9.6, 2.2, 2.2, '#f194b2').box(25.4, 14.6, 2, 2, '#fff');
  }],
  hedgehulk: [48, 44, (p) => {
    p.box(13, 35, 6, 8, C.hog[1]).box(33, 35, 6, 8, C.hog[0]);
    p.ball(28, 22, 18.4, 18.6, C.hedge, { rough: 0.3 });
    for (const [x, y] of [[20, 7], [29, 5], [38, 9], [44, 18], [44, 28], [32, 14], [38, 22], [30, 30], [40, 36], [25, 20]]) leafAt(p, x, y, 3.6, 2.4);
    p.tube([[14, 32], [6, 36]], 3, C.hog).ball(5, 36.4, 3.4, 3.2, C.hog);
    p.ball(14, 25, 9.6, 9, C.hog).poly([[6, 23], [-1, 27], [7, 30.6]], C.hog[2]).ball(0.6, 26.8, 1.8, 1.8, ink);
    p.poly([[6, 18.4], [12, 21], [12, 22.6], [6, 20]], INK).poly([[21, 18.4], [15, 21], [15, 22.6], [21, 20]], INK);
    p.eye(7.4, 20.6, { size: 4, look: -1 }).eye(15, 20.6, { size: 4, look: -1 }).box(6, 30, 8, 1.4, INK).box(7.4, 28.6, 1.8, 1.8, '#fff');
    for (const [x, y, c] of [[24, 10, '#f194b2'], [36, 16, '#fff'], [34, 26, '#f8c93f'], [42, 23, '#f194b2']]) p.box(x, y, 3, 3, c).box(x + 1, y + 1, 1, 1, '#d79a1e');
    p.poly([[27, 1], [35, 1], [34, 5], [28, 5]], R.wood[1]).box(29, -1, 2, 2.4, '#b5defa').box(32, -1, 2, 2.4, '#b5defa'); // somebody nests up there
  }],
  mothyme: [32, 32, (p) => {
    const wing = (x, y) => (y < 9 ? C.thyme[3] : y < 15 ? C.thyme[2] : C.thyme[1]);
    p.poly([[15, 14], [21, 2], [31, 1], [31, 13], [23, 18]], wing).poly([[16, 17], [27, 18], [28, 26], [20, 27]], wing).poly([[12, 13], [7, 1], [1, 2], [1, 10], [8, 16]], wing);
    p.ball(26, 7, 2.6, 2.6, C.squid).ball(4.4, 6, 1.8, 1.8, C.squid);
    p.ball(16, 23, 4.4, 7, C.hog).box(12.4, 22, 7.4, 1.4, C.hog[0]).box(12.8, 25.4, 6.4, 1.4, C.hog[0]).ball(12.6, 15, 6.2, 5.6, C.hog, { rough: 0.2 });
    p.tube([[10, 10], [7, 5]], 0.7, C.hedge).tube([[14, 10], [15, 4]], 0.7, C.hedge); leafAt(p, 6.6, 4.6, 2, 1.4); leafAt(p, 15.4, 3.6, 2, 1.4);
    p.eye(7.6, 13, { size: 3.8, look: -1 }).eye(13, 13, { size: 3.8, look: -1 }).box(10, 18, 3.4, 1, INK);
  }],
  mothorn: [50, 44, (p) => {
    const wing = (x, y) => (y < 8 ? C.thyme[3] : y < 20 ? C.thyme[2] : C.thyme[1]);
    p.poly([[25, 20], [32, 3], [50, -2], [50, 16], [43, 25], [32, 25]], wing).poly([[26, 24], [42, 25], [46, 36], [36, 41], [28, 34]], wing).poly([[19, 18], [13, 2], [1, 0], [0, 14], [6, 22], [15, 23]], wing).poly([[18, 25], [7, 25], [5, 33], [13, 36]], wing);
    for (const [x, y, r] of [[42, 8, 4.4], [8, 9, 3.6], [38, 32, 3]]) p.ball(x, y, r, r, C.squid).ball(x, y, r * 0.45, r * 0.45, C.flame);
    p.ball(23, 32, 6, 10, C.hog); for (const y of [27, 31, 35]) p.box(17.6, y, 11, 1.6, C.hog[0]);
    p.ball(21, 19, 8.4, 7.4, C.hog, { rough: 0.2 }).ball(21, 25, 6.4, 3, R.wool, { rough: 0.3 });
    p.tube([[18, 12], [13, 6], [14, 1]], 1.5, R.wood).tube([[25, 12], [29, 6], [27, 1]], 1.5, R.wood).tube([[14, 7], [10, 5]], 1, R.wood).tube([[28, 7], [32, 5]], 1, R.wood);
    p.eye(14.6, 16.4, { size: 5, look: -1, white: '#ffe27a' }).eye(22, 16.4, { size: 5, look: -1, white: '#ffe27a' }).box(18, 23, 5, 1.2, INK);
  }],
  ampybara: [32, 32, (p) => {
    p.box(12, 25, 3.4, 5.4, C.capy[1]).box(23, 25, 3.4, 5.4, C.capy[0]).ball(20, 19.6, 10, 8.4, C.capy);
    p.box(4, 9, 12, 12.4, C.capy[2]).box(4, 9, 12, 1.6, C.capy[3]).box(14, 10, 2, 11, C.capy[1]).box(3, 14, 3, 7, C.capy[2]).ball(14, 8.4, 2.2, 2, C.capy);
    p.box(3, 14, 2, 1.8, INK).box(4, 19, 7, 1, C.capy[0]).eye(6.4, 10.6, { size: 3.4, look: -1 }).box(6.4, 10.6, 3.6, 1.2, C.capy[1]).box(11.4, 11.6, 2, 1.4, INK);
    p.ball(12, 17, 1.6, 1.4, C.volt); bolt(p, 21, 11, 1.5); bolt(p, 10, 0, 1); p.box(27, 8, 1.6, 3, C.volt[2]).box(29, 12, 2.4, 1.4, C.volt[2]);
  }],
  zapybara: [46, 42, (p) => {
    for (const [x, y, s] of [[24, 0, 1.5], [34, 1, 1.7], [42, 8, 1.4]]) bolt(p, x, y, s);
    p.box(17, 32, 5, 8.6, C.capy[1]).box(33, 32, 5, 8.6, C.capy[0]).ball(28, 25, 15.4, 11.6, C.capy);
    bolt(p, 30, 17, 2.2); p.poly([[20, 15], [38, 15], [40, 18], [18, 18]], C.volt[1]).box(20, 15, 18, 1.2, C.volt[3]);
    p.box(5, 10, 18, 17, C.capy[2]).box(5, 10, 18, 2.2, C.capy[3]).box(20, 12, 3, 15, C.capy[1]).box(3, 17, 5, 10, C.capy[2]).ball(20, 9, 3, 2.8, C.capy).ball(11, 9, 2.6, 2.2, C.capy);
    p.box(3, 17, 3, 2.6, INK).box(5, 24.4, 11, 1.4, C.capy[0]).eye(8.4, 13, { size: 4.4, look: -1 }).box(8.4, 13, 4.6, 1.8, C.capy[1]).eye(15, 13, { size: 4, look: -1 }).box(15, 13, 4.2, 1.8, C.capy[1]);
    p.ball(16, 21.6, 2.4, 2, C.volt).ball(13.6, 5.6, 3.2, 3, C.flame, { bias: 0.1 }).box(13.4, 1.6, 1.2, 2, C.hedge[1]); // and a mandarin, balanced
  }],
  filamite: [32, 32, (p) => {
    for (const x of [8, 12, 16]) p.tube([[x, 24], [x - 2, 30]], 0.9, C.bug);
    p.ball(22, 13, 9, 9.4, C.volt, { bias: 0.15 }).tube([[19, 16], [20, 10], [22, 13], [24, 10], [25, 16]], 0.6, C.flame);
    p.poly([[17, 20], [25, 22.4], [22, 28.6], [15, 26]], C.bug[2]).tube([[17, 22], [23, 24.4]], 0.7, C.bug).tube([[16, 24.6], [22, 26.8]], 0.7, C.bug);
    p.ball(9.6, 20, 6.4, 5.8, C.bug).tube([[7, 15], [4, 10]], 0.7, C.bug).tube([[11, 14.6], [11, 9]], 0.7, C.bug).ball(3.6, 9.4, 1.4, 1.4, C.volt).ball(11, 8.4, 1.4, 1.4, C.volt);
    p.eye(4.8, 17.4, { size: 3.8, look: -1 }).eye(10.4, 17.4, { size: 3.8, look: -1 }).box(6.4, 22.6, 4, 1, INK).box(25, 8, 2, 2.6, '#fff');
  }],
  filamantis: [48, 44, (p) => {
    p.tube([[25, 30], [20, 36], [18, 43]], 1.4, C.bug).tube([[29, 31], [31, 37], [29, 43]], 1.4, C.bug).tube([[34, 31], [40, 36], [42, 43]], 1.4, C.bug);
    p.ball(37, 24, 9.6, 8.4, C.volt, { bias: 0.15 }).tube([[32, 26], [35, 21], [37, 26], [40, 21], [42, 25]], 0.8, C.flame).box(42, 19, 2, 3, '#fff');
    p.tube([[31, 28], [24, 29]], 3, C.bug).tube([[24, 29], [18, 15]], 3, C.bug);
    p.tube([[20, 20], [10, 23], [7, 30]], 1.8, C.bug).poly([[8, 29], [2, 20], [0, 34], [5, 40], [6, 33]], (x, y) => (y < 28 ? C.volt[3] : C.volt[1]));
    p.tube([[21, 23], [15, 29], [14, 35]], 1.8, C.bug).poly([[15, 34], [10, 26], [8, 38], [12, 43], [13, 38]], (x, y) => (y < 33 ? C.volt[3] : C.volt[1]));
    p.poly([[5, 6], [27, 6], [18, 18], [13, 18]], (x) => (x < 12 ? C.bug[3] : x < 21 ? C.bug[2] : C.bug[1]));
    p.ball(7, 7, 4, 4.4, C.volt).ball(25, 7, 4, 4.4, C.volt).box(5.4, 6, 2, 3, INK).box(23, 6, 2, 3, INK).box(13, 13.4, 5, 1.2, INK);
    p.tube([[13, 6], [10, 1]], 0.8, C.bug).tube([[19, 6], [22, 1]], 0.8, C.bug).ball(9.6, 0, 1.8, 1.8, C.volt).ball(22.4, 0, 1.8, 1.8, C.volt);
  }],
  wombrick: [32, 32, (p) => {
    p.box(9, 25, 5, 5.6, C.wombat[1]).box(22, 25, 5, 5.6, C.wombat[0]).ball(19, 18, 11.4, 9.6, C.wombat);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = 15 + c * 5 + (r % 2) * 2 - r, y = 9 + r * 3.6; p.box(x, y, 4.4, 3, C.brick[2]).box(x, y, 4.4, 0.9, C.brick[3]).box(x + 3.6, y, 0.8, 3, C.brick[1]); }
    p.ball(13, 9, 2.2, 2.6, C.wombat).ball(5, 9.4, 2.2, 2.6, C.wombat).ball(9, 16, 7.4, 7, C.wombat).ball(6, 17.6, 3, 2.2, ink);
    p.eye(4, 11.8, { size: 3, look: -1 }).eye(10, 11.8, { size: 3, look: -1 }).box(5, 20.8, 5, 1, C.wombat[0]);
  }],
  wombastion: [48, 44, (p) => {
    p.box(12, 34, 8, 9, C.wombat[1]).box(34, 34, 8, 9, C.wombat[0]).ball(28, 28, 17, 12, C.wombat);
    p.box(16, 9, 28, 17, C.brick[1]); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const x = 16 + c * 6 - (r % 2) * 3, y = 10 + r * 4.2; if (x >= 15 && x < 43) p.box(Math.max(16, x), y, 5, 3.4, C.brick[2]).box(Math.max(16, x), y, 5, 1, C.brick[3]); }
    for (const x of [15, 24, 33, 41]) p.box(x, 3, 5, 7, C.brick[2]).box(x, 3, 5, 1.4, C.brick[3]).box(x + 4, 4, 1, 6, C.brick[1]);
    p.box(33, 16, 5, 7, INK).box(34, 17, 3, 5, '#ffcf5a').tube([[30, 9], [30, -4]], 0.7, R.wood).poly([[30, -4], [39, -1.6], [30, 1]], R.orange[2]);
    p.ball(17, 17, 3, 3.6, C.wombat).ball(5, 18, 3, 3.6, C.wombat).ball(11, 27, 10.6, 9.6, C.wombat).ball(6.6, 28.6, 4.4, 3.2, ink);
    p.poly([[2, 20], [8, 22.4], [8, 23.8], [2, 21.6]], INK).poly([[18, 20], [12, 22.4], [12, 23.8], [18, 21.6]], INK).eye(3.6, 22, { size: 3.8, look: -1 }).eye(12, 22, { size: 3.8, look: -1 }).box(5, 33, 8, 1.4, C.wombat[0]).box(6, 33, 1.6, 2, '#fff').box(10, 33, 1.6, 2, '#fff');
  }],
  geowlet: [32, 32, (p) => {
    p.box(11, 28, 3.4, 2.4, R.horn[1]).box(18, 28, 3.4, 2.4, R.horn[1]).ball(16, 17.4, 11, 11.6, C.geode, { rough: 0.16 });
    p.poly([[6, 9], [6, 2], [12, 7]], C.geode[2]).poly([[26, 9], [26, 2], [20, 7]], C.geode[1]);
    p.poly([[10, 20], [14, 18], [20, 19], [22, 24], [17, 28], [11, 26]], C.gem[1]); shard(p, [[11, 24], [13.4, 19], [15.6, 25]], C.gem); shard(p, [[16, 25], [18.4, 19.6], [21, 24.6]], C.gem);
    p.ball(10.6, 12.6, 4.6, 4.6, R.cream).ball(19.4, 12.6, 4.6, 4.6, R.cream).box(8.4, 11, 3, 3.6, INK).box(17.2, 11, 3, 3.6, INK).box(8.4, 11, 1.2, 1.2, '#fff').box(17.2, 11, 1.2, 1.2, '#fff').poly([[13, 14.6], [17, 14.6], [15, 18.4]], R.yellow[2]);
  }],
  geodowl: [48, 44, (p) => {
    p.poly([[12, 14], [0, 18], [-1, 33], [5, 31], [6, 36], [13, 33]], (x, y) => (x < 4 ? C.geode[3] : y > 28 ? C.geode[1] : C.geode[2])).poly([[34, 14], [47, 18], [48, 33], [42, 31], [40, 36], [33, 33]], (x, y) => (y > 28 ? C.geode[0] : C.geode[1]));
    p.box(16, 39, 5, 4, R.horn[1]).box(26, 39, 5, 4, R.horn[1]).ball(23.4, 24, 14, 16, C.geode, { rough: 0.12 });
    shard(p, [[8, 13], [8, 0], [16, 8]], C.gem); shard(p, [[39, 13], [39, 0], [31, 8]], C.gem); shard(p, [[20, 8], [23.6, -2], [27, 8]], C.gem);
    p.poly([[13, 26], [23, 23], [34, 26], [33, 35], [24, 40], [14, 35]], C.gem[0]); for (const [x, y] of [[14, 35], [19, 38], [24, 38], [29, 35], [21, 32], [26, 31]]) shard(p, [[x, y], [x + 2.4, y - 8], [x + 5, y]], C.gem);
    p.ball(16.4, 16.6, 6.4, 6.4, R.cream).ball(29, 16.6, 6.4, 6.4, R.cream).ball(15, 17, 3.2, 3.6, C.gem).ball(27.6, 17, 3.2, 3.6, C.gem).box(13.6, 15.4, 2, 3, INK).box(26.2, 15.4, 2, 3, INK);
    p.poly([[9, 9.6], [20.6, 14], [20.6, 15.8], [9, 12]], C.geode[0]).poly([[36.6, 9.6], [25, 14], [25, 15.8], [36.6, 12]], C.geode[0]).poly([[19.6, 19], [25.6, 19], [22.4, 25]], R.yellow[2]);
  }],
  frostoat: [32, 32, (p) => {
    p.tube([[23, 26], [29, 22], [29, 13]], 2.8, C.stoat).ball(29, 11.6, 2.4, 3, C.ice);
    p.tube([[13, 14], [14, 21], [22, 26]], 5, C.stoat).box(12, 26, 3.4, 4.6, C.stoat[2]).box(22, 27, 4, 3.4, C.stoat[1]);
    p.ball(15, 4.4, 2.2, 2.4, C.stoat).ball(6.4, 4.4, 2.2, 2.4, C.stoat).ball(10.4, 9.4, 6.6, 5.8, C.stoat).ball(7, 11.6, 3.4, 2.4, C.stoat, { bias: 0.4 });
    p.box(3.8, 10.4, 2, 1.8, R.pink[1]).eye(5.6, 6.6, { size: 3.4, look: -1 }).eye(11, 6.6, { size: 3.4, look: -1 }).box(6, 13.2, 4, 0.9, C.stoat[0]);
    shard(p, [[17, 15], [20, 9], [21, 17]], C.ice); shard(p, [[21, 19], [25, 14], [25, 21]], C.ice);
  }],
  blizzermine: [48, 44, (p) => {
    p.tube([[34, 36], [43, 32], [45, 21], [41, 13]], 4, C.stoat).ball(40.6, 11, 3.4, 4.6, C.ice);
    p.tube([[18, 20], [20, 30], [32, 36]], 7.6, C.stoat).box(15, 36, 5, 7, C.stoat[2]).box(31, 38, 6, 5, C.stoat[1]).box(22, 37, 4, 6, C.stoat[1]);
    for (const [x, y, h] of [[25, 24, 10], [30, 28, 9], [35, 31, 8]]) shard(p, [[x - 3, y + 2], [x + 2, y - h], [x + 3.4, y + 3]], C.ice);
    p.ball(18, 23.6, 11, 5.4, R.wool, { rough: 0.3 }); for (const x of [10, 15, 20, 25]) p.box(x, 24, 1.6, 2.6, INK);
    p.ball(22.4, 6, 3, 3.6, C.stoat).ball(9, 6, 3, 3.6, C.stoat).ball(15.4, 13, 9.6, 8.4, C.stoat).ball(9.6, 16, 5, 3.6, C.stoat, { bias: 0.35 });
    p.box(4.8, 14, 2.8, 2.4, R.pink[1]).poly([[7, 8.6], [13, 11], [13, 12.4], [7, 10.4]], INK).poly([[22, 8.6], [16, 11], [16, 12.4], [22, 10.4]], INK).eye(8.6, 10.6, { size: 4, look: -1, white: C.ice[2] }).eye(16, 10.6, { size: 4, look: -1, white: C.ice[2] }).box(8, 18.4, 6, 1.2, INK).box(9, 18.4, 1.4, 2, '#fff');
    for (const x of [10, 15, 20]) shard(p, [[x - 2, 5.4], [x, -3 + Math.abs(x - 15) * 0.4], [x + 2.4, 5.4]], C.ice);
  }],
  yakicle: [32, 32, (p) => {
    p.box(11, 25, 3.6, 5.6, C.yak[0]).box(24, 25, 3.6, 5.6, C.yak[0]).ball(19.6, 17, 11, 9, C.yak, { rough: 0.2 });
    for (const x of [12, 16, 20, 24, 28]) p.poly([[x - 2, 22], [x + 2.4, 22], [x + 0.2, 29]], x % 8 ? C.yak[1] : C.yak[2]);
    p.tube([[5, 8], [1, 6], [1, 2]], 1.3, R.horn).tube([[14, 8], [18, 6], [18, 2]], 1.3, R.horn).ball(9.4, 14, 7, 7, C.yak);
    p.eye(4.6, 13.6, { size: 3.2, look: -1 }).eye(10.4, 13.6, { size: 3.2, look: -1 });
    for (const [x, h] of [[4, 5], [7, 7], [10, 5], [13, 7]]) shard(p, [[x - 1.8, 7.6], [x + 1.8, 7.6], [x, 8.6 + h]], C.ice);
    p.ball(8, 19, 4.4, 2.8, R.horn).box(5.6, 18, 1.2, 1.2, INK).box(9, 18, 1.2, 1.2, INK);
  }],
  yaklanche: [50, 44, (p) => {
    p.box(16, 35, 6, 8, C.yak[0]).box(37, 35, 6, 8, C.yak[0]).ball(30, 23, 18, 14, C.yak, { rough: 0.18 });
    p.poly([[14, 17], [21, 4], [26, 9], [32, -1], [38, 8], [43, 6], [49, 20], [40, 17], [34, 20], [27, 16], [21, 20]], (x, y) => (y < 7 ? '#fff' : y < 12 ? C.stoat[2] : C.stoat[1])); // a mountain it hasn't noticed
    for (const x of [18, 23, 28, 33, 38, 43]) p.poly([[x - 3, 31], [x + 3, 31], [x + 0.4, 41]], x % 2 ? C.yak[1] : C.yak[2]);
    p.tube([[8, 13], [1.6, 11], [0.6, 3]], 2, R.horn).tube([[20, 13], [26, 11], [27, 3]], 2, R.horn).ball(14, 21, 10.4, 10, C.yak);
    p.poly([[5, 17.4], [11, 20], [11, 21.6], [5, 19.6]], INK).poly([[22, 17.4], [16, 20], [16, 21.6], [22, 19.6]], INK).eye(6.6, 19.6, { size: 4, look: -1, white: C.ice[2] }).eye(16, 19.6, { size: 4, look: -1, white: C.ice[2] });
    for (const [x, h] of [[6, 7], [10, 10], [14, 7], [18, 10], [22, 7]]) shard(p, [[x - 2.4, 11.4], [x + 2.4, 11.4], [x, 12 + h * 0.7]], C.ice);
    p.ball(11.6, 28, 6.6, 4.4, R.horn).box(8, 26.6, 1.8, 1.8, INK).box(13, 26.6, 1.8, 1.8, INK).box(9, 30, 6, 1.2, INK);
  }],
  qwertyrant: [54, 48, (p) => {
    p.tube([[34, 33], [44, 37], [53, 33]], 4, R.dark);
    p.box(24, 38, 6, 8, R.dark[2]).box(35, 38, 6, 8, R.dark[1]).box(21, 44, 9, 3, R.dark[3]).box(33, 44, 9, 3, R.dark[2]).ball(32, 30, 11.6, 12, R.dark).ball(28, 33, 7, 8, R.lilac);
    p.tube([[24, 28], [18, 30], [17, 33]], 1.7, R.dark);
    for (const [x, y, r] of [[32, 13, R.orange], [38, 18, R.cream], [41, 25, R.cream], [45, 31, R.cream]]) cap(p, x, y, 7, 6, r);
    p.ball(21, 13, 13, 10, R.dark).box(3, 12, 20, 7, R.dark[2]).box(3, 12, 20, 1.4, R.dark[3]);
    p.poly([[4, 19], [23, 19], [22, 26], [8, 26]], INK).poly([[7, 24], [23, 23], [22, 28], [8, 28]], R.dark[1]);
    for (let i = 0; i < 5; i++) p.box(4.4 + i * 3.8, 18.4, 3, 3, R.cream[3]).box(4.4 + i * 3.8, 20.6, 3, 0.8, R.cream[1]); // teeth: the number row
    p.eye(14, 6.6, { size: 5.4, look: -1, white: '#ff9b5a' }).poly([[12, 4], [21, 6.6], [21, 8.4], [12, 6]], INK).box(5, 13.4, 1.8, 1.6, INK).box(24, 8, 2, 2, R.dark[3]).box(27, 12, 2, 2, R.dark[3]);
  }],
};
export const DRAWN = Object.keys(MONSTERS);

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

/** A monster facing left; `scale` 1 for battle. */
export const monsterArt = (kind, scale = 1) => cached(`${kind} ${scale}`, () => {
  const [w, h, draw] = MONSTERS[kind];
  const p = pad(w + 6, h + 6, scale, 3, 5);
  draw(p);
  return p.outline().done();
});

/** A blank keycap, for catching, with a light for each word typed so far. */
export const blankArt = (lit = 0) => cached(`blank ${lit}`, () => {
  const p = pad(24, 22);
  cap(p, 2, 2, 19, 17, R.cream, { top: 0.6 });
  for (let i = 0; i < 3; i++) p.box(6.4 + i * 4, 14, 2.6, 2.6, i < lit ? '#5ecb6b' : R.cream[0]);
  return p.outline().done();
});

/** Tall grass, one tile; `step` ruffles it when somebody walks through. */
export const grassArt = (theme, n, step = 0) => cached(`grass ${theme} ${n} ${step}`, () => {
  const p = pad(16, 16);
  const tone = { meadow: C.hedge, coast: C.thyme, quarry: THEMES.quarry.tree, crater: C.flame, snow: C.yak, keep: C.gem }[theme] ?? C.hedge;
  const lean = step ? 1.6 : 0;
  for (let i = 0; i < 7; i++) {
    const x = 1.6 + i * 2.2 + (n % 2) * 0.6, h = 8 + ((i * 5 + n * 3) % 5), s = i % 2 ? lean : -lean;
    p.poly([[x - 1.5, 16], [x + s + ((i + n) % 3) - 1, 16 - h], [x + 1.5, 16]], theme === 'crater' ? [C.char[1], C.char[3], tone[1]][i % 3] : tone[1 + (i % 3)]);
  }
  return p.done();
});

// ---------------------------------------------------------------- hits

const SPLASH = { fire: C.flame, frost: C.ice, leaf: C.hedge, spark: C.volt, water: C.hippo, stone: C.hog, plain: R.cream };
/** Bits of an element flying about x, y; `k` runs 0 to 1. */
export function burst(ctx, el, x, y, k, big = false) {
  const tone = SPLASH[el] ?? SPLASH.plain, count = big ? 26 : 13, reach = big ? 34 : 22;
  for (let i = 0; i < count; i++) {
    const a = i * 2.399, far = reach * (0.35 + ((i * 7) % 10) / 15) * Math.sqrt(k);
    let bx = x + Math.cos(a) * far, by = y + Math.sin(a) * far * 0.8;
    if (el === 'fire') by -= k * 16;
    if (el === 'water' || el === 'stone') by += k * k * 22;
    if (el === 'leaf') bx += Math.sin(k * 9 + i) * 3;
    const s = Math.max(1, Math.round((big ? 5 : 4) * (1 - k) + (i % 2)));
    ctx.fillStyle = tone[3 - (i % 3)];
    if (el === 'spark') { ctx.fillRect(Math.round(bx), Math.round(by), 1, s + 2); ctx.fillRect(Math.round(bx) + 1, Math.round(by) - s, 1, s + 1); }
    else if (el === 'frost') { ctx.fillRect(Math.round(bx) - 1, Math.round(by), 3, 1); ctx.fillRect(Math.round(bx), Math.round(by) - 1, 1, 3); }
    else ctx.fillRect(Math.round(bx), Math.round(by), s, el === 'leaf' ? Math.max(1, s - 1) : s);
  }
}
