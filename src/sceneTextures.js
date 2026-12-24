import * as THREE from 'three';

// Procedural surfaces for the desk scenes: wood, plaster, woven cloth, the monitor's picture,
// the view from the window and soft contact shadows. Everything is drawn here, so the page
// needs no image files. Relief is baked to normal maps (not bump maps), because the path
// tracer in Photo mode only reads normal maps.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth value noise, 0..1, repeating every 256 cells. */
function noise2(seed) {
  const rand = rng(seed);
  const v = new Float32Array(65536);
  for (let i = 0; i < v.length; i++) v[i] = rand();
  return (x, y) => {
    const xf = Math.floor(x), yf = Math.floor(y);
    let u = x - xf, w = y - yf;
    u = u * u * (3 - 2 * u);
    w = w * w * (3 - 2 * w);
    const x0 = xf & 255, x1 = (xf + 1) & 255, y0 = (yf & 255) << 8, y1 = ((yf + 1) & 255) << 8;
    const a = v[y0 + x0], b = v[y0 + x1], c = v[y1 + x0], d = v[y1 + x1];
    return a + (b - a) * u + (c - a + (a - b - c + d) * u) * w;
  };
}

const canvas2d = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
const srgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

function finish(canvas, { colour = true, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Tangent-space normal map from a height field. `strength`: height units per pixel step. */
function normalMap(height, W, H, strength) {
  const [c, g] = canvas2d(W, H);
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const up = ((y + H - 1) % H) * W, dn = ((y + 1) % H) * W, row = y * W;
    for (let x = 0; x < W; x++) {
      const dx = (height[row + ((x + W - 1) % W)] - height[row + ((x + 1) % W)]) * strength;
      const dy = (height[dn + x] - height[up + x]) * strength; // canvas y runs down
      const l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const o = (row + x) * 4;
      img.data[o] = 127.5 + dx * l;
      img.data[o + 1] = 127.5 + dy * l;
      img.data[o + 2] = 127.5 + l;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return finish(c, { colour: false, repeat: true });
}

/**
 * Timber made of planks sawn from logs: each plank cuts the growth rings at its own depth and
 * angle, which gives cathedral arches on some boards and straight grain on others, with fibre
 * streaks and open pores on top. Grain runs along x.
 * mmW x mmH is the real size the picture covers.
 */
export function woodTextures({ base, grain, seed = 1, plank = 126, joints = false, contrast = 1 }, { mmW, mmH, W = 2048, H = 1024 }) {
  const rand = rng(seed);
  const n1 = noise2(seed * 7 + 1), n2 = noise2(seed * 7 + 2);
  const b = srgb(base), d = srgb(grain);
  const [c, g] = canvas2d(W, H);
  const img = g.createImageData(W, H);
  const height = new Float32Array(W * H);
  const rows = Math.max(1, Math.round(mmH / plank)), rowPx = H / rows;
  const boards = [];
  for (let r = 0; r < rows; r++) {
    // with joints: two boards per row, meeting at a staggered butt joint
    const cut = joints ? [rand() * 0.45 + 0.05, 0] : null;
    if (cut) cut[1] = cut[0] + 0.35 + rand() * 0.2;
    const make = () => ({
      centre: (rand() - 0.5) * plank * 1.2, depth: 4 + rand() * 46, slope: (rand() - 0.5) * 0.045,
      ring: 4.2 + rand() * 4.5, tone: (rand() - 0.5) * 0.3, off: rand() * 900,
    });
    boards.push({ cut, a: make(), b: make() });
  }
  for (let y = 0; y < H; y++) {
    const r = Math.min(rows - 1, Math.floor(y / rowPx));
    const v = ((y - r * rowPx) / rowPx - 0.5) * plank;
    const seamV = Math.min(y - r * rowPx, (r + 1) * rowPx - 1 - y);
    const row = boards[r];
    for (let x = 0; x < W; x++) {
      const fx = x / W;
      const p = row.cut && fx > row.cut[0] && fx < row.cut[1] ? row.b : row.a;
      const u = (x / W) * mmW + p.off;
      const wander = (n1(u / 260, p.off) - 0.5) * 34 + (n1(u / 90, v / 38 + p.off) - 0.5) * 9;
      const across = v - p.centre + wander * 0.5;
      const deep = p.depth + p.slope * u + wander;
      const q = Math.sqrt(across * across + deep * deep) / p.ring;
      const f = q - Math.floor(q);
      const late = f < 0.82 ? (f / 0.82) ** 2.6 : (1 - f) / 0.18; // slow summer growth, then a sharp edge
      const fibre = n2(u / 46, v * 2.6 + p.off);
      const fine = n1(u / 13, v * 6.1 + p.off);
      const pore = fine > 0.74 && f < 0.45 ? (fine - 0.74) * 3.2 : 0;
      let k = 0.1 + p.tone * 0.55 + contrast * (0.36 * late + 0.34 * (fibre - 0.4) + 0.65 * pore);
      let h = 0.25 * late + 0.25 * fibre - 1.6 * pore;
      let seam = seamV < 1 ? 0.5 : 0;
      if (row.cut && (Math.abs(fx - row.cut[0]) * W < 0.8 || Math.abs(fx - row.cut[1]) * W < 0.8)) seam = 0.5;
      k += seam * 0.8;
      h -= seam * 2;
      k = k < -0.2 ? -0.2 : k > 1.15 ? 1.15 : k;
      const i = y * W + x, o = i * 4;
      height[i] = h;
      img.data[o] = b[0] + (d[0] - b[0]) * k;
      img.data[o + 1] = b[1] + (d[1] - b[1]) * k;
      img.data[o + 2] = b[2] + (d[2] - b[2]) * k;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return { map: finish(c, { repeat: true }), normalMap: normalMap(height, W, H, 0.22) };
}

/** Painted plaster: a faint mottle and roller texture. Tileable. */
export function plasterTextures(colour, seed = 5, S = 512) {
  const n = noise2(seed);
  const wrap = (x, y, cells) => { // blend across the edges, so the tile repeats without a seam
    const a = x * cells, bb = y * cells;
    const s = (t) => t * t * (3 - 2 * t);
    const tx = s(x), ty = s(y);
    const l = n(a + cells, bb + cells) * (1 - tx) + n(a, bb + cells) * tx;
    const m = n(a + cells, bb) * (1 - tx) + n(a, bb) * tx;
    return l * (1 - ty) + m * ty;
  };
  const b = srgb(colour);
  const [c, g] = canvas2d(S, S);
  const img = g.createImageData(S, S);
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = x / S, py = y / S;
    const broad = wrap(px, py, 5), mid = wrap(px, py, 24), fine = wrap(px, py, 120);
    const k = 1 + (broad - 0.5) * 0.05 + (mid - 0.5) * 0.02;
    const i = y * S + x;
    height[i] = mid * 1.2 + fine;
    for (let q = 0; q < 3; q++) img.data[i * 4 + q] = b[q] * k;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { map: finish(c, { repeat: true }), normalMap: normalMap(height, S, S, 0.035) };
}

/** Fine woven cloth relief, one tile = 24 x 24 threads. */
export function weaveNormal(S = 384) {
  const n = noise2(9);
  const height = new Float32Array(S * S);
  const px = S / 24;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const tx = Math.floor(x / px), ty = Math.floor(y / px);
    const a = Math.sin(((x % px) / px) * Math.PI), b = Math.sin(((y % px) / px) * Math.PI);
    const over = (tx + ty) % 2 === 0;
    height[y * S + x] = (over ? a * (0.55 + 0.45 * b) : b * (0.55 + 0.45 * a)) + n(x / 3, y / 3) * 0.25;
  }
  return normalMap(height, S, S, 1.1);
}

/** The monitor's wallpaper: a calm sky over layered hills. */
export function screenTexture({ sky, hills, sun }, seed = 4) {
  const W = 1024, H = 598;
  const [c, g] = canvas2d(W, H);
  const n = noise2(seed);
  const grad = g.createLinearGradient(0, 0, 0, H * 0.8);
  sky.forEach((s, i) => grad.addColorStop(i / (sky.length - 1), s));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const halo = g.createRadialGradient(W * 0.68, H * 0.42, 8, W * 0.68, H * 0.42, 260);
  halo.addColorStop(0, sun);
  halo.addColorStop(0.12, `${sun}aa`);
  halo.addColorStop(1, `${sun}00`);
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);
  hills.forEach((col, i) => {
    const y0 = H * (0.52 + (i * 0.42) / hills.length), amp = 70 + i * 26;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) g.lineTo(x, y0 + (n(x / (230 - i * 24), i * 9.3) - 0.5) * amp + (n(x / 44, i * 5.1 + 40) - 0.5) * amp * 0.12);
    g.lineTo(W, H);
    g.fill();
  });
  return finish(c);
}

/** What the window looks out on: sky with an out-of-focus tree line. */
export function outlookTexture() {
  const W = 256, H = 256;
  const [c, g] = canvas2d(W, H);
  const n = noise2(21);
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const line = 0.66 + (n(x / 34, 3) - 0.5) * 0.2;
    const t = Math.min(1, Math.max(0, (y / H - line) / 0.09));
    const m = t * t * (3 - 2 * t) * (0.62 + 0.2 * n(x / 15, y / 15));
    const v = 255 * (0.84 + 0.16 * Math.min(1, y / H / 0.6)) * (1 - m);
    const o = (y * W + x) * 4;
    img.data[o] = v * (1 - 0.1 * m);
    img.data[o + 1] = v;
    img.data[o + 2] = v * (1 - 0.25 * m);
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return finish(c);
}

/** An abstract framed print. */
export function printTexture([paper, a, b2]) {
  const [c, g] = canvas2d(300, 420);
  g.fillStyle = paper;
  g.fillRect(0, 0, 300, 420);
  g.fillStyle = a;
  g.beginPath();
  g.arc(150, 165, 72, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = b2;
  g.beginPath();
  g.moveTo(45, 330);
  g.bezierCurveTo(100, 215, 175, 300, 255, 205);
  g.lineTo(255, 365);
  g.lineTo(45, 365);
  g.fill();
  return finish(c);
}

/**
 * Soft contact shadow for the live view: the darkening where an object meets the desk, which
 * a shadow map and small-scale ambient occlusion both miss. Photo mode gets it for real, so
 * these are hidden there (userData.liveOnly).
 */
export function contactShadow(w, d, { spread = 26, strength = 0.5, round = false } = {}) {
  const S = 96;
  const W = w + 2 * spread, D = d + 2 * spread;
  const [c, g] = canvas2d(S, S);
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = Math.abs((x + 0.5) / S - 0.5) * W, py = Math.abs((y + 0.5) / S - 0.5) * D;
    const e = round ? Math.max(0, Math.hypot(px, py) - w / 2) : Math.hypot(Math.max(0, px - w / 2), Math.max(0, py - d / 2));
    img.data[(y * S + x) * 4 + 3] = 255 * strength * Math.max(0, 1 - e / spread) ** 2.2;
  }
  g.putImageData(img, 0, 0);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshBasicMaterial({ map: finish(c), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03; // any higher and ambient occlusion outlines the patch
  m.userData.liveOnly = true;
  return m;
}

/** The twisted shielding inside a clear cable: soft grey streaks. One tile is one turn of the twist. */
export function cableTwist() {
  const W = 256, H = 128;
  const [c, g] = canvas2d(W, H);
  const img = g.createImageData(W, H);
  const wave = (turns) => Math.sin(turns * 2 * Math.PI);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, p = v - u; // every streak is a whole number of turns, so it tiles
    const strands = 0.5 * wave(4 * p) + 0.3 * wave(7 * p + 0.12 * wave(2 * u)) + 0.35 * wave(11 * p + 0.2 * wave(u + v));
    const shade = Math.max(0, strands + 0.1 + 0.25 * wave(2 * u + 0.3)) ** 1.3;
    const k = 1 - 0.22 * Math.min(1, shade), o = (y * W + x) * 4;
    img.data[o] = 246 * k; img.data[o + 1] = 244 * k; img.data[o + 2] = 247 * k;
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return finish(c, { repeat: true });
}

/** Light pool on the studio's seamless floor: brightest at the board, falling to `edge`. */
export function lightPoolTexture(edge, radiusShare) {
  const S = 1024;
  const [c, g] = canvas2d(S, S);
  const rand = rng(3);
  const img = g.createImageData(S, S);
  const enc = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let t = Math.min(1, Math.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5) / (S / 2) / radiusShare);
    t = t * t * (3 - 2 * t);
    const v = enc(1 + (edge - 1) * t) + (t > 0 && t < 1 ? rand() - 0.5 : 0); // dithered: no banding
    const o = (y * S + x) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return finish(c);
}
