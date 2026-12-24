// Pixel art for the typing racer, all drawn in code: the cars are small voxel models rendered from
// every side, the roadside things are painted with rectangles.

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export const rgb = (c) => `rgb(${c[0]} ${c[1]} ${c[2]})`;
export { hex };

/** Repeatable random numbers, so a track looks the same every time. */
export function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sheet(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const box = (x, y, bw, bh, colour) => { g.fillStyle = colour; g.fillRect(Math.round(x), Math.round(y), Math.round(bw), Math.round(bh)); };
  paint?.(box, g);
  return canvas;
}

// ---------------------------------------------------------------- cars

/** Each keyboard has a car in its colours, with a few of its keycaps on the engine cover. */
export const LIVERIES = {
  'pangea-fullsize': { body: '#dcecf4', stripe: '#1f4e79', keys: ['#1f4e79', '#e9eef0', '#c8412f'], css: '#a9d3e8' },
  neo65: { body: '#34363c', stripe: '#c9a24a', keys: ['#7fd0bd', '#e9e4d6', '#e77fa8'], css: '#c9a24a' },
  constellation: { body: '#b9a6e6', stripe: '#2f4fa8', keys: ['#2f4fa8', '#f2f0f7', '#e9a23b'], css: '#b9a6e6' },
  other: { body: '#f26b1d', stripe: '#fff3e6', keys: ['#1c1c1c', '#f6f3ee', '#e9a23b'], css: '#f26b1d' },
  pace: { body: '#e8c930', stripe: '#1c1c1c', keys: ['#1c1c1c', '#f6f3ee', '#1c1c1c'], css: '#e8c930' },
};

export const TURNS = 32; // views of each car, all the way round
export const CAR = { w: 132, h: 92, foot: 62, wide: 60 }; // sprite size, ground line, and the car's own width

/** What fills one voxel of the car: x across, y up, z from the back bumper to the nose. */
function voxel(x, y, z, c) {
  const side = Math.abs(x + 0.5);
  for (const axle of [11, 45]) {
    const r = Math.hypot(y - 5, z - axle);
    if (side > 10.5 && side < 15 && r < 5.6) return r < 2.6 ? c.hub : c.tyre;
    if (side > 10.5 && r < 6.7) return null; // wheel arch
  }
  const top = z < 40 ? 11 : 11 - (z - 40) * 0.24;
  const wide = 14.5 - (z > 50 ? (z - 50) * 0.35 : 0) - (y > 9 ? 1 : 0);
  if (y >= 3 && y <= top && side < wide) {
    if (z === 0) {
      if (y <= 4) return side > 8 && side < 11 ? c.chrome : c.dark;
      if (y >= 7 && y <= 9) return side > 5.5 && side < 13.6 ? (y === 8 ? c.lampHot : c.lamp) : c.dark;
      if ((y === 5 || y === 6) && side < 4) return c.plate;
    }
    if (z >= 56 && side > 7 && y > 4) return c.plate;
    if (y > top - 1) {
      if (z >= 3 && z <= 14 && side < 10.6) { // the keycaps
        const kx = (x + 12) % 4, kz = (z - 3) % 4;
        if (kx === 3 || kz === 3) return c.dark;
        return c.keys[(Math.floor((x + 12) / 4) * 5 + Math.floor((z - 3) / 4) * 3) % 7 === 0 ? 2 : Math.abs(x) > 7 ? 0 : 1];
      }
      if (z > 36 && side > 2 && side < 5) return c.stripe;
    }
    if (y === 6 && side > wide - 1.2) return c.stripe;
    return c.body;
  }
  // cabin
  const up = y - 11;
  if (up >= 0 && up <= 6) {
    const from = 13 + up * 1.4, to = 39 - up * 2.1, half = 11.5 - up * 0.55;
    if (z >= from && z <= to && side < half) {
      if (up === 6) return side > 2 && side < 5 ? c.stripe : c.body;
      return side > half - 1.4 && (z < from + 2 || z > to - 2) ? c.body : c.glass;
    }
  }
  return null;
}

/** A car seen from TURNS directions. View 0 is from straight behind. */
export function carViews(livery) {
  const c = {
    body: hex(livery.body), stripe: hex(livery.stripe), keys: livery.keys.map(hex), tyre: [24, 24, 28], hub: [170, 174, 184], dark: [22, 22, 26],
    chrome: [190, 194, 204], lamp: [214, 34, 40], lampHot: [255, 96, 80], plate: [250, 240, 200], glass: [38, 52, 78],
  };
  const X = 16, Y = 19, Z = 59;
  const at = new Map();
  const id = (x, y, z) => (x + X) * 10000 + y * 100 + z;
  for (let x = -X; x < X; x++) for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) { const v = voxel(x, y, z, c); if (v) at.set(id(x, y, z), v); }
  const faces = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
  const skin = []; // only voxels with an open side can be seen
  for (const [k, colour] of at) {
    const x = Math.floor(k / 10000) - X, y = Math.floor(k / 100) % 100, z = k % 100;
    const open = faces.filter(([a, b, d]) => x + a < -X || x + a >= X || z + d < 0 || !at.has(id(x + a, y + b, z + d)));
    if (open.length) skin.push({ x: x + 0.5, y, z: z - 29, colour, open });
  }
  const tilt = 0.36, up = Math.cos(tilt), over = Math.sin(tilt), S = 2;
  return Array.from({ length: TURNS }, (_, n) => {
    const yaw = (n / TURNS) * Math.PI * 2, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const image = new ImageData(CAR.w, CAR.h);
    const near = new Float32Array(CAR.w * CAR.h).fill(Infinity);
    for (const v of skin) {
      const x = v.x * cos + v.z * sin, z = -v.x * sin + v.z * cos;
      let light = 0, seen = -Infinity;
      for (const [a, b, d] of v.open) { // lit by the side that faces us most
        const facing = b * over + (a * sin - d * cos) * up;
        if (facing > seen) { seen = facing; light = b ? 1.12 : 0.78 + 0.16 * (a * cos + d * sin); }
      }
      if (seen <= 0) continue;
      const px = Math.round(CAR.w / 2 + x * S), py = Math.round(CAR.foot - (v.y * up + z * over) * S), depth = z * up - v.y * over;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const sx = px + i, sy = py + j, o = sy * CAR.w + sx;
        if (sx < 0 || sy < 0 || sx >= CAR.w || sy >= CAR.h || near[o] <= depth) continue;
        near[o] = depth;
        for (let k = 0; k < 3; k++) image.data[o * 4 + k] = Math.min(255, v.colour[k] * light);
        image.data[o * 4 + 3] = 255;
      }
    }
    return sheet(CAR.w, CAR.h, (_box, g) => g.putImageData(image, 0, 0));
  });
}

// ---------------------------------------------------------------- roadside things; `wide` is their width against half the road

const palm = () => sheet(72, 96, (box) => {
  for (let i = 0; i < 62; i++) { const x = 34 + Math.sin(i / 24) * 7; box(x, 95 - i, 5 - i / 26, 1, i % 6 < 2 ? '#5b3a2e' : '#7a4f3a'); }
  const cx = 38, cy = 33;
  for (const [dx, drop, c] of [[-34, 20, '#0f5c4a'], [-30, 2, '#13705a'], [-18, -14, '#1a8a6c'], [2, -20, '#22a07c'], [20, -14, '#1a8a6c'], [31, 2, '#13705a'], [30, 22, '#0f5c4a'], [-22, 30, '#0c4a3c'], [18, 31, '#0c4a3c']]) {
    for (let t = 0; t <= 1; t += 0.02) {
      const x = cx + dx * t, y = cy + drop * t * t - Math.sin(t * Math.PI) * 9;
      box(x - 1, y, 3, 2 + Math.sin(t * Math.PI) * 6 * ((Math.round(t * 50) % 3) / 3 + 0.4), c);
    }
  }
  box(35, 33, 4, 4, '#8a4a22'); box(40, 35, 4, 4, '#a05a2a');
});
const pine = () => sheet(56, 92, (box) => {
  box(25, 78, 6, 14, '#4a3326');
  for (let tier = 0; tier < 5; tier++) {
    for (let i = 0; i < 24; i++) {
      const y = 4 + tier * 13 + i, half = 2 + tier * 2.6 + i * 0.62;
      if (y > 82) break;
      box(28 - half, y, half * 2, 1, i > 19 ? '#123f3a' : '#1c5a4e');
      box(28 - half, y, half * (0.75 - i * 0.012), 1, i < 12 ? '#f4fbff' : i % 5 < 2 ? '#d5ebf5' : '#24705f');
    }
  }
});
const cactus = () => sheet(44, 64, (box) => {
  const limb = (x, y, w, h) => { box(x, y, w, h, '#2f7d4f'); box(x + 1, y - 1, w - 2, 1, '#2f7d4f'); box(x + 1, y, 2, h, '#54a86c'); box(x + w - 2, y, 2, h, '#1f5c3a'); };
  limb(17, 6, 10, 58); limb(4, 20, 7, 16); box(4, 34, 14, 6, '#2f7d4f'); limb(33, 14, 7, 18); box(26, 30, 14, 6, '#2f7d4f');
});
const rock = (a, b, c) => () => sheet(60, 30, (box) => {
  for (let y = 0; y < 30; y++) { const half = 8 + Math.sqrt(y) * 4; box(30 - half, y, half * 2, 1, b); box(30 - half, y, half * 0.8, 1, a); box(30 + half * 0.4, y, half * 0.6, 1, c); }
});
const rail = (post, light) => () => sheet(40, 110, (box) => { // street lamp, arm over the road to its left
  box(30, 10, 4, 100, post); box(6, 8, 28, 3, post); box(2, 9, 14, 4, light); box(4, 13, 10, 2, '#ffffff');
});
const tower = (seed) => () => sheet(70, 150, (box) => {
  const r = rng(seed), wall = ['#1b1442', '#141a45', '#241045'][seed % 3], lit = ['#ff4fa3', '#36e0ff', '#ffd166'];
  box(4, 10, 62, 140, wall); box(4, 10, 3, 140, '#3b2f86'); box(20, 2, 3, 8, wall);
  for (let y = 18; y < 144; y += 8) for (let x = 11; x < 60; x += 8) if (r() < 0.55) box(x, y, 5, 4, r() < 0.7 ? '#ffe9a8' : lit[Math.floor(r() * 3)]);
  box(4, 10, 62, 2, lit[seed % 3]);
});

const FONT = '"Geist Pixel", "Geist Mono", monospace';
const sign = (text, colour, back) => () => sheet(96, 72, (box, g) => {
  box(20, 40, 4, 32, '#3a3a44'); box(72, 40, 4, 32, '#3a3a44');
  box(0, 0, 96, 42, colour); box(3, 3, 90, 36, back);
  g.fillStyle = colour;
  g.font = `400 ${text.length > 5 ? 20 : 26}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 48, 22);
});
/** A keycap the size of a house, in Cherry's shape: a wide skirt with a smaller top. */
const keycap = (legend, side, top, ink) => () => sheet(80, 74, (box, g) => {
  const s = hex(side);
  for (let y = 0; y < 60; y++) {
    const half = 27 + (y / 59) * 12;
    box(40 - half, 14 + y, half * 2, 1, rgb(mix(s, [0, 0, 0], 0.14 + (y / 59) * 0.22)));
    box(40 - half, 14 + y, (half - 25) * 1.1, 1, rgb(mix(s, [255, 255, 255], 0.12)));
  }
  box(13, 3, 54, 42, top); box(15, 1, 50, 2, top); box(15, 45, 50, 2, side); box(13, 3, 2, 42, 'rgb(255 255 255 / .4)'); box(15, 1, 50, 1, 'rgb(255 255 255 / .5)');
  g.fillStyle = ink;
  g.font = `400 ${legend.length > 1 ? 18 : 30}px ${FONT}`;
  g.textAlign = legend.length > 1 ? 'center' : 'left';
  g.textBaseline = 'middle';
  g.fillText(legend, legend.length > 1 ? 40 : 20, 23);
});

const CAPS = [['#f1ede4', '#fffaf0', '#2b3a55'], ['#2b4d78', '#3a6398', '#f5efe2'], ['#c0392b', '#de5140', '#fff3e6'], ['#7fc9b5', '#98dcca', '#26443d'], ['#e8a33a', '#f7bb58', '#4a2d0a']];
const caps = (legends) => legends.map((l, i) => ({ make: keycap(l, ...CAPS[i % CAPS.length]), wide: 0.62, off: 1.5 }));

export const SCENERY = {
  coast: [{ make: palm, wide: 0.75, off: 1.35, often: 6 }, { make: rock('#c98a6a', '#9c5f56', '#6d3f4c'), wide: 0.45, off: 1.3 }, { make: sign('CLACK', '#ff5f8f', '#2b1055'), wide: 0.7, off: 1.45 }],
  city: [{ make: tower(1), wide: 1.1, off: 1.75, often: 2 }, { make: tower(2), wide: 1.2, off: 1.8, often: 2 }, { make: tower(3), wide: 1, off: 1.7, often: 2 },
    { make: sign('THOCK', '#36e0ff', '#120a33'), wide: 0.7, off: 1.4 }, { make: sign('GMK', '#ff4fa3', '#120a33'), wide: 0.7, off: 1.4 }, { make: sign('65%', '#ffd166', '#120a33'), wide: 0.7, off: 1.4 }],
  canyon: [...caps(['Q', 'W', 'Esc', 'E', 'Tab', 'K', 'Fn', 'M', 'Alt', 'G']), { make: cactus, wide: 0.32, off: 1.25, often: 5 }, { make: rock('#e39a63', '#c06a3f', '#8a4331'), wide: 0.5, off: 1.35, often: 4 }],
  snow: [{ make: pine, wide: 0.6, off: 1.3, often: 8 }, { make: rock('#ffffff', '#c9dbe8', '#8fa9be'), wide: 0.5, off: 1.35, often: 2 }, { make: sign('ISO?', '#c0392b', '#fffaf0'), wide: 0.7, off: 1.45 }],
};
export const LAMP = { city: rail('#3b3f66', '#8ff0ff') };

/** Banner over the road, `text` across it. */
export const gantry = (text, colour, ink) => sheet(260, 96, (box, g) => {
  box(4, 14, 6, 82, '#3a3a44'); box(250, 14, 6, 82, '#3a3a44');
  box(0, 0, 260, 34, colour);
  for (let i = 0; i < 65; i++) box(i * 4, 34 + (i % 2) * 4, 4, 4, '#ffffff'), box(i * 4, 38 - (i % 2) * 4, 4, 4, '#1c1c1c');
  g.fillStyle = ink;
  g.font = `400 27px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 130, 18);
});
