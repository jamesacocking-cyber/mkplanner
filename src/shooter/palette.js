// The shooter's 256 colours: 16 ramps of 16 shades, dark to light, as old games had to do it.
// Everything drawn is a palette index; index 0 is see-through. Distance and gloom are a lookup
// (`shades`) from an index and a darkness to a colour on screen.

/** Ramp numbers. HOT and GLOW are lit from inside, so darkness doesn't touch them. */
export const R = {
  GREY: 0, CONCRETE: 1, BROWN: 2, ORANGE: 3, RED: 4, YELLOW: 5, GREEN: 6, TEAL: 7,
  BLUE: 8, PURPLE: 9, PINK: 10, BONE: 11, STEEL: 12, HOT: 13, DUST: 14, GLOW: 15,
};
const KEYS = [ // dark, middle, light
  ['#0b0b0d', '#6a6a6e', '#f4f4f2'], ['#14110f', '#6d645a', '#cfc4b2'], ['#140a06', '#6b3f22', '#d39a62'],
  ['#2a0d02', '#d2560f', '#ffc38a'], ['#1c0304', '#a81f1c', '#ff8f7a'], ['#241803', '#c08a16', '#ffeb9a'],
  ['#071406', '#3f7d2c', '#bdf08a'], ['#03171a', '#1f7f7c', '#a5f3e2'], ['#050b22', '#2b53a8', '#a9cdff'],
  ['#0f0720', '#5f3b9c', '#d3b4ff'], ['#240815', '#b8447c', '#ffc2dc'], ['#1d1710', '#a8987a', '#fff6de'],
  ['#080c12', '#51606f', '#cfdfea'], ['#5a0f02', '#ff7a12', '#fffbd0'], ['#120d16', '#6c5f74', '#cdbfd0'],
  ['#04343c', '#22c7d6', '#f0ffff'],
];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export const PALETTE = KEYS.flatMap((keys) => {
  const [a, b, c] = keys.map(rgb);
  return Array.from({ length: 16 }, (_, i) => {
    const t = i / 15;
    const [from, to, k] = t < 0.5 ? [a, b, t * 2] : [b, c, t * 2 - 1];
    return from.map((v, j) => Math.round(v + (to[j] - v) * k));
  });
});

export const DARKS = 32;
const pack = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;

/** Colour of palette index i at darkness d: shades[d * 256 + i], fading into `fog`. */
export function makeShades(fog) {
  const out = new Uint32Array(DARKS * 256);
  for (let d = 0; d < DARKS; d++) {
    const keep = (1 - d / (DARKS - 1)) ** 1.25;
    PALETTE.forEach((c, i) => {
      const lit = i >> 4 === R.HOT || i >> 4 === R.GLOW ? 0.45 + 0.55 * keep : keep;
      out[d * 256 + i] = pack(c.map((v, j) => Math.round(fog[j] + (v - fog[j]) * lit)));
    });
  }
  return out;
}
export const plainShades = makeShades([0, 0, 0]);

/** 4 x 4 ordered dither, from -0.5 to 0.5. */
export const BAYER = Float32Array.from([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], (v) => v / 16 - 0.47);

/** The palette index nearest a shade between 0 and 15 on a ramp, dithered by where it is. */
export function ink(ramp, level, x, y) {
  const l = Math.round(level + BAYER[(y & 3) * 4 + (x & 3)] * 0.9);
  return ramp * 16 + Math.max(ramp ? 0 : 1, Math.min(15, l));
}

export function hash(x, y = 0, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
