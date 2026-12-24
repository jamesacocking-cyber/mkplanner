// Wall, floor and ceiling pictures for the shooter, all worked out in code.
import { R, hash, ink } from './palette.js';

export const TW = 64, TH = 88; // walls are taller than wide; floors and ceilings use 64 x 64

// 3 x 5 capitals, a row per digit (4 = left dot, 2 = middle, 1 = right)
const FONT = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152',
  K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222',
  U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 6: '34752', 5: '74616', ' ': '00000', 1: '26227',
};
/** Is there ink at (x, y) of a line of text whose top left is 0, 0, each dot being `size` pixels? */
export function letterAt(text, x, y, size = 1) {
  const cx = Math.floor(x / size), cy = Math.floor(y / size);
  if (cx < 0 || cy < 0 || cy > 4) return false;
  const glyph = FONT[text[Math.floor(cx / 4)]];
  return Boolean(glyph && cx % 4 < 3 && (Number(glyph[cy]) >> (2 - (cx % 4))) & 1);
}

function smooth(x, y, size, wrapX, wrapY, seed) {
  const gx = Math.floor(x / size), gy = Math.floor(y / size);
  const nx = Math.ceil(wrapX / size), ny = Math.ceil(wrapY / size);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x / size - gx), v = f(y / size - gy);
  const at = (i, j) => hash(i % nx, j % ny, seed);
  return (at(gx, gy) * (1 - u) + at(gx + 1, gy) * u) * (1 - v) + (at(gx, gy + 1) * (1 - u) + at(gx + 1, gy + 1) * u) * v;
}
const grime = (x, y, seed, h = TH) => smooth(x, y, 16, TW, h, seed) * 0.6 + smooth(x, y, 8, TW, h, seed + 1) * 0.4 - 0.5;

function paint(h, at) {
  const out = new Uint8Array(TW * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < TW; x++) {
    const [ramp, level] = at(x, y);
    out[y * TW + x] = ink(ramp, level, x, y);
  }
  return out;
}
/** Light on the top left edges of a w x h tile, dark on the bottom right. */
const bevel = (x, y, w, h, by = 2) => (x === 0 || y === 0 ? by : x === w - 1 || y === h - 1 ? -by * 1.4 : 0);

const blocks = (ramp, base, seed) => (x, y) => {
  const row = Math.floor(y / 11), bx = (x + (row % 2) * 16) % 64, by = y % 11;
  const wide = bx % 32;
  if (by === 10 || wide === 31) return [ramp, base - 4 + grime(x, y, seed) * 2];
  const drip = y > 40 ? 0 : Math.max(0, smooth(x, 1, 4, TW, 8, seed + 9) - 0.6) * 9;
  return [ramp, base + bevel(wide, by, 31, 10, 1.4) + (hash(Math.floor(bx / 32), row, seed) - 0.5) * 2.2 + grime(x, y, seed) * 5 + (hash(x, y, seed) - 0.5) * 1.3 - drip - (y > 78 ? 1.5 : 0)];
};

const panels = (ramp, base, stripe, seed) => (x, y) => {
  const py = y % 44, px = x % 32;
  if (y >= 40 && y < 48 && stripe != null) {
    if (y === 40 || y === 47) return [R.GREY, 2];
    return Math.floor((x + y) / 8) % 2 ? [stripe, 9 + grime(x, y, seed) * 5] : [R.GREY, 2.5];
  }
  const rivet = [[3, 3], [28, 3], [3, 40], [28, 40]].find(([rx, ry]) => Math.hypot(px - rx, py - ry) < 1.6);
  if (rivet) return [ramp, base + (px + py < rivet[0] + rivet[1] ? 4 : -2)];
  const scratch = hash(Math.floor((x * 3 + y) / 5), y >> 2, seed) > 0.985 ? 2.5 : 0;
  return [ramp, base + bevel(px, py, 32, 44, 2.5) + grime(x, y, seed) * 4.5 + scratch - Math.max(0, y - 74) * 0.18];
};

/** A wall of keycaps, a few in accent colours, lettered. */
const keywall = (body, accent, seed) => (x, y) => {
  const kx = Math.floor(x / 16), ky = Math.floor(y / 17.6);
  const px = x % 16, py = Math.floor(y - ky * 17.6);
  const pick = hash(kx, ky, seed);
  const ramp = pick > 0.86 ? accent : pick > 0.72 ? R.GREY : body;
  const base = ramp === R.GREY ? 4.5 : ramp === accent ? 8 : 10;
  if (px === 0 || px === 15 || py === 0 || py >= 16) return [R.GREY, 1.5];
  const top = px > 2 && px < 13 && py > 1 && py < 12;
  if (!top) return [ramp, base + (py >= 12 ? -4 : px <= 2 ? 0.5 : px >= 13 ? -2.4 : 2)];
  if (letterAt('QWERTYUIOPASDFGHJKLZXCVBNM'[Math.floor(hash(kx, ky, seed + 5) * 26)], px - 4, py - 3)) return [ramp === R.GREY ? R.BONE : R.GREY, ramp === R.GREY ? 11 : 2.5];
  return [ramp, base + 0.8 - Math.abs(px - 7.5) * 0.18 + grime(x, y, seed) * 2];
};

const pipes = (ramp, seed) => (x, y) => {
  const widths = [18, 10, 22, 14];
  let i = 0, px = x;
  while (px >= widths[i]) px -= widths[i++];
  const u = (px + 0.5) / widths[i] * 2 - 1;
  if (Math.abs(u) > 0.93) return [R.GREY, 1.4];
  const joint = (y + i * 23) % 44 < 5;
  const r = i === 1 ? R.ORANGE : ramp;
  return [r, 3 + 9.5 * Math.sqrt(1 - ((u + 0.35) / 1.4) ** 2) - 4 * Math.max(0, u) + (joint ? 1.6 : 0) - ((y + i * 23) % 44 === 5 ? 3 : 0) + grime(x, y, seed) * 3];
};

const rack = (seed) => (x, y) => {
  const px = x % 32, py = y % 22;
  if (px < 2 || px > 29 || py < 1) return [R.STEEL, 3 + (px === 1 || py === 0 ? 2 : 0)];
  if (px > 4 && px < 27 && py > 3 && py < 8) { // lights
    const on = hash(Math.floor(px / 3), Math.floor(y / 22) * 7 + (x >> 5), seed);
    if (px % 3 === 2 || py === 4 || py === 7) return [R.GREY, 1.5];
    return on > 0.72 ? [R.HOT, 9] : on > 0.4 ? [R.GLOW, 8] : [R.TEAL, 3];
  }
  if (py > 10 && py < 19 && px > 4 && px < 27) return [R.GREY, py % 2 ? 1.2 : 4.5];
  return [R.STEEL, 5.5 + grime(x, y, seed) * 3];
};

/** A lit window onto something hot, or a tank of something glowing. */
const window_ = (frame, light, seed) => (x, y) => {
  const px = x % 64;
  const inside = px > 7 && px < 56 && y > 14 && y < 66;
  if (!inside) {
    const edge = px >= 5 && px <= 58 && y >= 12 && y <= 68;
    return [frame, edge ? 8 - (px > 56 || y > 66 ? 4 : 0) : 5 + bevel(px, y % 88, 64, 88, 2) + grime(x, y, seed) * 4];
  }
  if (px === 31 || px === 32) return [R.GREY, 2.5];
  const swirl = smooth(x, y, 16, 64, 88, seed) * 0.6 + smooth(x, y, 8, 64, 88, seed + 3) * 0.4;
  const bubble = hash(x >> 1, y >> 1, seed) > 0.975 ? 3 : 0;
  return [light, 2.5 + swirl * 9 + bubble + (y - 14) * 0.05];
};

const crate = (seed) => (x, y) => {
  const py = y % 44, px = x % 64;
  if (px < 1 || py < 1) return [R.BROWN, 2];
  const tape = Math.abs(px - 32) < 4 || (py > 18 && py < 24);
  const text = letterAt(y < 44 ? 'KEYCAPS' : 'FRAGILE', px - 5, py - 29, 2);
  if (text) return [R.BROWN, 3.5];
  return [R.BROWN, 9.5 + bevel(px - 1, py - 1, 63, 43, 1.6) + (tape ? 1.6 : 0) + (hash(0, py >> 1, seed) - 0.5) + grime(x, y, seed) * 3.5];
};

const sign = (accent) => {
  const back = blocks(R.CONCRETE, 6.5, 41);
  return (x, y) => {
    if (x < 2 || x > 61 || y < 22 || y > 60) return back(x, y);
    if (x < 4 || x > 59 || y < 24 || y > 58) return [R.GREY, 2];
    if (letterAt('NO', x - 21, y - 26, 3) || letterAt('EXIT', x - 9, y - 43, 3)) return [R.GREY, 1.5];
    return [accent, 10 + grime(x, y, 5) * 3];
  };
};

/** A door leaf; the pair of leaves meet in the middle. */
const door = (accent) => (x, y) => {
  if (x < 2 || x > 61) return [R.GREY, 2];
  if (y > 60 || y < 12) return Math.floor((x + (y < 12 ? y : -y + 200)) / 9) % 2 ? [R.YELLOW, 8.5 + grime(x, y, 3) * 5] : [R.GREY, 2];
  const px = x - 14, py = y - 20; // a keycap embossed on each leaf
  if (px >= 0 && px < 36 && py >= 0 && py < 32) {
    if (px < 2 || px > 33 || py < 1 || py > 30) return [R.GREY, 2.5];
    const top = px > 6 && px < 29 && py > 3 && py < 23;
    return [accent, top ? 9.5 - Math.abs(px - 17.5) * 0.12 : py >= 23 ? 5 : px <= 6 ? 8.5 : px >= 29 ? 6.5 : 11];
  }
  return [R.STEEL, 6.5 + bevel(x - 2, y - 12, 60, 49, 2) + grime(x, y, 7) * 4];
};

const tiles = (ramp, base, size, seed) => (x, y) => {
  const px = x % size, py = y % size;
  return [ramp, base + bevel(px, py, size, size, 1.5) + (hash(Math.floor(x / size), Math.floor(y / size), seed) - 0.5) * 2 + grime(x, y, seed, 64) * 5 + (hash(x, y, seed) - 0.5)];
};
const grate = (ramp, under) => (x, y) => {
  const px = x % 8, py = y % 8;
  if (px < 2 || py < 2) return [ramp, 6 + (px === 0 || py === 0 ? 2 : -1) + grime(x, y, 11, 64) * 3];
  // embers a long way down, brighter in the middle of each hole
  if (under === R.HOT || under === R.GLOW) return [under, smooth(x, y, 16, 64, 64, 4) ** 2 * 6.5 - 0.6 - (px === 2 || py === 2 ? 1.4 : 0)];
  return [under, 1.5];
};
const lamp = (ramp) => (x, y) => {
  if (y > 22 && y < 41 && x > 5 && x < 58) return [R.HOT, y > 25 && y < 38 && x > 8 && x < 55 ? 15 : 11];
  return tiles(ramp, 4.5, 32, 21)(x, y);
};

/** Every texture by name. */
export const TEXTURES = {
  blocks: paint(TH, blocks(R.CONCRETE, 7.5, 1)), bricks: paint(TH, blocks(R.RED, 5.5, 2)), slab: paint(TH, blocks(R.STEEL, 7, 3)),
  panel: paint(TH, panels(R.STEEL, 7.5, R.YELLOW, 4)), panelRed: paint(TH, panels(R.CONCRETE, 6.5, R.RED, 5)), panelTeal: paint(TH, panels(R.TEAL, 6, null, 6)),
  keys: paint(TH, keywall(R.BONE, R.ORANGE, 7)), keysBlue: paint(TH, keywall(R.STEEL, R.PINK, 8)), keysTeal: paint(TH, keywall(R.BONE, R.TEAL, 9)),
  pipes: paint(TH, pipes(R.STEEL, 10)), pipesTeal: paint(TH, pipes(R.TEAL, 12)), rack: paint(TH, rack(13)), crate: paint(TH, crate(14)),
  furnace: paint(TH, window_(R.CONCRETE, R.HOT, 15)), tank: paint(TH, window_(R.STEEL, R.GLOW, 16)), sign: paint(TH, sign(R.ORANGE)),
  door: paint(TH, door(R.ORANGE)), doorTeal: paint(TH, door(R.TEAL)), doorRed: paint(TH, door(R.RED)),
  concrete: paint(64, tiles(R.CONCRETE, 6, 32, 17)), plates: paint(64, tiles(R.STEEL, 5.5, 32, 18)), tilesTeal: paint(64, tiles(R.TEAL, 3.8, 16, 19)),
  grate: paint(64, grate(R.STEEL, R.GREY)), grateHot: paint(64, grate(R.CONCRETE, R.HOT)), grateGlow: paint(64, grate(R.STEEL, R.GLOW)),
  ceiling: paint(64, tiles(R.GREY, 3.5, 32, 20)), ceilingWarm: paint(64, tiles(R.BROWN, 3, 32, 22)), lamp: paint(64, lamp(R.GREY)),
};
