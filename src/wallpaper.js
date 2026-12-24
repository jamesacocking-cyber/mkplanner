// Wallpaper creator: turns photos of my keyboards into desktop and phone wallpapers.
// Everything happens in the browser. Photos are kept on this device in IndexedDB and
// the settings in localStorage, so a reload brings the last wallpaper back.

import { SCENES, SCENE_COMMON, FONTS, IMG, preloadScenes, loadSceneFonts } from './scenes/index.js';
import { recolour, boardColours } from './scenes/kit.js';
import { cutOut } from './cutout.js';
import { boxOf } from './cutout-edge.js';
import { choice, el, redraw, tabs } from './page.js';

// ---------- screens ----------
const PRESETS = [
  { group: 'Desktop', id: 'uw3440', label: 'Ultrawide 21:9 · 3440 × 1440', w: 3440, h: 1440 },
  { group: 'Desktop', id: 'uw2560', label: 'Ultrawide 21:9 · 2560 × 1080', w: 2560, h: 1080 },
  { group: 'Desktop', id: 'suw5120', label: 'Super ultrawide 32:9 · 5120 × 1440', w: 5120, h: 1440 },
  { group: 'Desktop', id: 'uhd', label: '4K 16:9 · 3840 × 2160', w: 3840, h: 2160 },
  { group: 'Desktop', id: 'qhd', label: 'QHD 16:9 · 2560 × 1440', w: 2560, h: 1440 },
  { group: 'Desktop', id: '5k', label: '5K 16:9 · 5120 × 2880', w: 5120, h: 2880 },
  { group: 'Desktop', id: 'mbp14', label: 'MacBook Pro 14" · 3024 × 1964', w: 3024, h: 1964 },
  { group: 'Phone', id: 'ip-promax', label: 'iPhone 16 / 17 Pro Max · 1320 × 2868', w: 1320, h: 2868, phone: true },
  { group: 'Phone', id: 'ip-pro', label: 'iPhone 16 Pro, 17, 17 Pro · 1206 × 2622', w: 1206, h: 2622, phone: true },
  { group: 'Phone', id: 'ip-std', label: 'iPhone 15, 16 · 1179 × 2556', w: 1179, h: 2556, phone: true },
  { group: 'Phone', id: 'pixel-xl', label: 'Pixel 9 / 10 Pro XL · 1344 × 2992', w: 1344, h: 2992, phone: true },
  { group: 'Phone', id: 's25u', label: 'Galaxy S25 Ultra · 1440 × 3120', w: 1440, h: 3120, phone: true },
  { group: 'Phone', id: 'android', label: 'Other Android phones · 1080 × 2400', w: 1080, h: 2400, phone: true },
  { group: 'Other', id: 'custom', label: 'Custom size…' },
];

// ---------- styles and their options ----------
const BACKDROPS = [['blur', 'Blurred photo'], ['glow', 'Palette glow'], ['accent', 'Accent colour'], ['dark', 'Dark'], ['light', 'Light']];
const STYLES = {
  hero: { name: 'Full bleed', opts: [] },
  float: {
    name: 'Floating',
    opts: [
      { k: 'scale', label: 'Size', type: 'range', min: 0.35, max: 0.95, step: 0.01, def: 0.74 },
      { k: 'bg', label: 'Backdrop', type: 'select', options: BACKDROPS, def: 'blur' },
      { k: 'radius', label: 'Corners', type: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
      { k: 'shadow', label: 'Shadow', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    ],
  },
  collage: {
    name: 'Collage',
    opts: [
      { k: 'gap', label: 'Gap', type: 'range', min: 0, max: 80, step: 1, def: 18 },
      { k: 'radius', label: 'Corners', type: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
      { k: 'bg', label: 'Backdrop', type: 'select', options: BACKDROPS, def: 'dark' },
    ],
  },
  prints: {
    name: 'Prints',
    opts: [
      { k: 'size', label: 'Size', type: 'range', min: 0.3, max: 0.8, step: 0.01, def: 0.5 },
      { k: 'tilt', label: 'Tilt', type: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
      { k: 'bg', label: 'Backdrop', type: 'select', options: BACKDROPS, def: 'blur' },
      { k: 'seed', label: '', type: 'button', text: 'Shuffle the prints', def: 1 },
    ],
  },
  mosaic: {
    name: 'Keycap mosaic',
    opts: [
      { k: 'tile', label: 'Key size', type: 'range', min: 10, max: 90, step: 1, def: 30 },
      { k: 'shape', label: 'Shape', type: 'select', options: [['cap', 'Keycaps'], ['flat', 'Flat squares'], ['dot', 'Round dots']], def: 'cap' },
      { k: 'gaps', label: 'Gaps', type: 'select', options: [['dark', 'Dark'], ['light', 'Light'], ['accent', 'Accent colour']], def: 'dark' },
    ],
  },
  halftone: {
    name: 'Halftone',
    opts: [
      { k: 'dot', label: 'Dot size', type: 'range', min: 4, max: 40, step: 1, def: 12 },
      { k: 'ink', label: 'Ink', type: 'select', options: [['palette', 'Palette ink on paper'], ['colour', 'Photo colours on dark'], ['black', 'Black on white'], ['accent', 'Accent on dark']], def: 'palette' },
    ],
  },
  card: {
    name: 'Palette card',
    opts: [
      { k: 'count', label: 'Swatches', type: 'range', min: 3, max: 6, step: 1, def: 5 },
      { k: 'tone', label: 'Card', type: 'select', options: [['light', 'Light'], ['dark', 'Dark'], ['accent', 'Accent colour']], def: 'light' },
      { k: 'hex', label: 'Hex codes', type: 'check', def: true },
    ],
  },
};
for (const [id, sc] of Object.entries(SCENES)) STYLES[id] = { name: sc.name, scene: true, opts: SCENE_COMMON };
const isScene = (id = S.style) => !!STYLES[id]?.scene;
const DEFAULTS = {
  preset: 'uw3440', cw: 3440, ch: 1440, guides: true, style: 'bloom', v: 2,
  grade: 'none', duoA: '#1d2340', duoB: '#f3c9a6', vignette: 0.25, grain: 0.15,
  title: '', subtitle: '', font: 'helvetica', textPos: 'bl', textSize: 1, textColor: 'white', accent: null,
  opts: {}, upscale: true, texts: {}, format: 'png', tab: null, // tab: the settings last looked at
};
const STORE_KEY = 'mkplanner-wallpaper';
let S = load();
if (S.v !== 2) { S.style = 'bloom'; S.v = 2; } // the cut-out scenes came later: open on them once
function load() {
  try { return { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') }; } catch { return structuredClone(DEFAULTS); }
}
const save = debounce(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch { /* storage full or off */ } }, 300);
const opt = (style, k) => S.opts[style]?.[k] ?? STYLES[style].opts.find((o) => o.k === k)?.def;

// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hex = (c) => (typeof c === 'string' ? c : '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const shade = (c, t) => (t < 0 ? mix(c, [0, 0, 0], -t) : mix(c, [255, 255, 255], t));
const css = (c, a = 1) => `rgba(${(typeof c === 'string' ? rgb(c) : c).map(Math.round).join(',')},${a})`;
function sat([r, g, b]) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
const FILTER_OK = (() => { const c = canvas(2, 2).getContext('2d'); if (!('filter' in c)) return false; c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; })();

// ---------- photos (IndexedDB) ----------
let photos = []; // { id, name, blob, img, w, h, url, palette, on, fx, fy, zoom }
const LIGHT = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) < 4; // phones and tablets: smaller pictures and a smaller cut-out model
const DB = new Promise((res) => {
  try {
    const r = indexedDB.open('mkplanner-wallpaper', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  } catch { res(null); }
});
async function dbAll() {
  const db = await DB; if (!db) return [];
  return new Promise((res) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
}
async function dbPut(p) {
  const db = await DB; if (!db) return;
  const { id, name, blob, on, fx, fy, zoom, order, cutBlob, cutInfo, hand, upBlob, places, turn } = p;
  db.transaction('photos', 'readwrite').objectStore('photos').put({ id, name, blob, on, fx, fy, zoom, order, cutBlob, cutInfo, hand, upBlob, places, turn });
}
async function dbDel(id) { const db = await DB; if (db) db.transaction('photos', 'readwrite').objectStore('photos').delete(id); }
const persistPhotos = debounce(() => photos.forEach((p, i) => { p.order = i; dbPut(p); }), 400);

async function decode(blob, max = LIGHT ? 3000 : 6000) {
  let img;
  try { img = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch {
    img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(blob); });
  }
  const w = img.width, h = img.height;
  if (Math.max(w, h) > max) { // very large photos: keep a smaller copy, so exports stay quick and a phone's memory doesn't fill up
    const k = max / Math.max(w, h), c = canvas(w * k, h * k), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
    img.close?.(); img = c;
  }
  return img;
}

async function addPhoto(blob, name, rec = {}) {
  const img = await decode(blob);
  const p = {
    id: rec.id ?? (crypto.randomUUID?.() ?? String(Math.random()).slice(2)), name, blob, img, w: img.width, h: img.height,
    url: URL.createObjectURL(blob), palette: paletteOf(img), on: rec.on ?? true, fx: rec.fx ?? 0.5, fy: rec.fy ?? 0.5, zoom: rec.zoom ?? 1, order: rec.order ?? photos.length,
    cutBlob: rec.cutBlob ?? null, cutInfo: rec.cutInfo ?? null, cut: null, hand: rec.hand ?? null, // hand: the outline, if it was fitted by hand
    upBlob: rec.upBlob ?? null, up: null, // up: the AI-upscaled cut-out
    // where the board sits in each scene version (per screen shape), and how it's turned (degrees)
    places: rec.places ?? {}, turn: rec.turn ?? (rec.place?.r ? rec.place.r : undefined),
  };
  if (p.cutBlob) { try { setCut(p, restoreCut(await decode(p.cutBlob, Infinity), p.cutInfo)); p.cutOld = !p.hand && p.cutInfo?.v !== CUT_VERSION; } catch { p.cutBlob = p.hand = null; } }
  if (p.cut && p.upBlob) { try { p.up = await decode(p.upBlob); } catch { p.upBlob = null; } }
  photos.push(p);
  return p;
}
async function addFiles(files) {
  const first = !photos.length;
  const list = [...files].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|avif)$/i.test(f.name));
  for (const f of list) {
    try { const p = await addPhoto(f, f.name); dbPut(p); } catch { alert(`Couldn't open ${f.name}. Try a JPEG or PNG.`); }
  }
  photos.forEach((p, i) => { p.order = i; });
  refreshPhotos();
  if (first) openTab();
}

// k-means palette of a photo, most common colour first
function paletteOf(img, k = 6) {
  const n = 48, c = canvas(n, n), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 160) px.push([d[i], d[i + 1], d[i + 2]]); // a cut-out: only the board
  if (px.length < k * 4) return [[40, 44, 52], [120, 128, 140], [220, 222, 226], [214, 74, 60], [60, 130, 200], [240, 190, 60]];
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const centres = [px.reduce((s, p) => s.map((v, i) => v + p[i] / px.length), [0, 0, 0])];
  while (centres.length < k) { // farthest-point seeding keeps small bright accents
    let best = px[0], bd = -1;
    for (const p of px) { const m = Math.min(...centres.map((c2) => dist(p, c2))); if (m > bd) { bd = m; best = p; } }
    centres.push([...best]);
  }
  let counts;
  for (let it = 0; it < 10; it++) {
    const sums = centres.map(() => [0, 0, 0]); counts = centres.map(() => 0);
    for (const p of px) {
      let bi = 0, bd = Infinity;
      centres.forEach((c2, i) => { const dd = dist(p, c2); if (dd < bd) { bd = dd; bi = i; } });
      sums[bi][0] += p[0]; sums[bi][1] += p[1]; sums[bi][2] += p[2]; counts[bi]++;
    }
    centres.forEach((c2, i) => { if (counts[i]) centres[i] = sums[i].map((v) => v / counts[i]); });
  }
  return centres.map((c2, i) => ({ c: c2, n: counts[i] })).filter((e) => e.n > 0).sort((a, b) => b.n - a.n).map((e) => e.c.map(Math.round));
}

const used = () => photos.filter((p) => p.on);
const primary = () => used()[0];
function palette() { return primary()?.palette ?? [[40, 44, 52], [120, 128, 140], [220, 222, 226], [214, 74, 60], [60, 130, 200], [240, 190, 60]]; }
const accentOf = (p) => [...p].sort((a, b) => (sat(b) * (1 - Math.abs(lum(b) - 0.55))) - (sat(a) * (1 - Math.abs(lum(a) - 0.55))))[0];
function accent() { return S.accent ? rgb(S.accent) : accentOf(palette()); }
const darkest = () => [...palette()].sort((a, b) => lum(a) - lum(b))[0];
const lightest = () => [...palette()].sort((a, b) => lum(b) - lum(a))[0];

// ---------- drawing ----------
let hits = [];

// Draw a photo to fill a box, cropped around its focus point; remembered for drag and zoom.
function drawCover(ctx, p, x, y, w, h, hit = {}) {
  const s = Math.max(w / p.w, h / p.h) * p.zoom;
  const sw = w / s, sh = h / s;
  const sx = (p.w - sw) * p.fx, sy = (p.h - sh) * p.fy;
  ctx.drawImage(p.img, sx, sy, sw, sh, x, y, w, h);
  hits.push({ p, x, y, w, h, s, sw, sh, rot: 0, ...hit });
}

const blurCache = new Map();
function blurred(p, W, H) {
  const key = `${p.id}:${W}x${H}`;
  if (blurCache.has(key)) return blurCache.get(key);
  const out = canvas(W, H), o = out.getContext('2d');
  const small = canvas(Math.max(8, W / 24), Math.max(8, H / 24)), sx = small.getContext('2d');
  const s = Math.max(small.width / p.w, small.height / p.h) * 1.15;
  sx.drawImage(p.img, (small.width - p.w * s) / 2, (small.height - p.h * s) / 2, p.w * s, p.h * s);
  const pad = Math.max(W, H) * 0.06;
  if (FILTER_OK) {
    o.filter = `blur(${Math.max(W, H) / 90}px) saturate(1.15)`;
    o.drawImage(small, -pad, -pad, W + 2 * pad, H + 2 * pad);
    o.filter = 'none';
  } else {
    const mid = canvas(W / 6, H / 6); mid.getContext('2d').drawImage(small, 0, 0, mid.width, mid.height);
    o.drawImage(mid, -pad, -pad, W + 2 * pad, H + 2 * pad);
  }
  o.fillStyle = 'rgba(0,0,0,.12)'; o.fillRect(0, 0, W, H);
  if (blurCache.size > 12) blurCache.delete(blurCache.keys().next().value);
  blurCache.set(key, out);
  return out;
}

function backdrop(ctx, W, H, kind) {
  const p = primary();
  if (kind === 'blur' && p) { ctx.drawImage(blurred(p, W, H), 0, 0); return; }
  if (kind === 'glow') {
    const pal = palette(), r = rng(7);
    ctx.fillStyle = css(shade(darkest(), -0.35)); ctx.fillRect(0, 0, W, H);
    const R = Math.max(W, H);
    [...pal.slice(0, 5), accent()].forEach((c, i) => {
      const x = W * (0.1 + 0.8 * r()), y = H * (0.1 + 0.8 * r()), rad = R * (0.35 + 0.3 * r());
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, css(c, i === 5 ? 0.75 : 0.55)); g.addColorStop(1, css(c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });
    return;
  }
  const fill = kind === 'accent' ? accent() : kind === 'light' ? [236, 235, 232] : [22, 23, 26];
  ctx.fillStyle = css(fill); ctx.fillRect(0, 0, W, H);
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
}

function shadowed(ctx, u, amount, fn) {
  ctx.save();
  ctx.shadowColor = `rgba(0,0,0,${0.55 * amount})`; ctx.shadowBlur = 70 * u * amount; ctx.shadowOffsetY = 26 * u * amount;
  fn(); ctx.restore();
}

const DRAW = {
  hero(ctx, W, H) { const p = primary(); if (p) drawCover(ctx, p, 0, 0, W, H); },

  float(ctx, W, H, u) {
    const p = primary(); if (!p) return;
    backdrop(ctx, W, H, opt('float', 'bg'));
    const k = opt('float', 'scale'), a = p.w / p.h;
    let w = W * k, h = w / a;
    if (h > H * k) { h = H * k; w = h * a; }
    const x = (W - w) / 2, y = (H - h) / 2, r = opt('float', 'radius') * 60 * u;
    shadowed(ctx, u, opt('float', 'shadow'), () => { roundRect(ctx, x, y, w, h, r); ctx.fillStyle = '#000'; ctx.fill(); });
    ctx.save(); roundRect(ctx, x, y, w, h, r); ctx.clip(); drawCover(ctx, p, x, y, w, h); ctx.restore();
  },

  collage(ctx, W, H, u) {
    const list = used().slice(0, 9); if (!list.length) return;
    backdrop(ctx, W, H, opt('collage', 'bg'));
    const g = opt('collage', 'gap') * u, r = opt('collage', 'radius') * 50 * u, n = list.length;
    let best = null;
    for (let rows = 1; rows <= n; rows++) { // split into rows, then score how well each cell fits its photo
      const per = Array.from({ length: rows }, (_, i) => Math.floor(n / rows) + (i < n % rows ? 1 : 0));
      const ch = (H - g * (rows + 1)) / rows;
      let i = 0, score = 0;
      for (const c of per) {
        const cw = (W - g * (c + 1)) / c;
        for (let j = 0; j < c; j++, i++) score += Math.abs(Math.log((cw / ch) / (list[i].w / list[i].h)));
      }
      if (!best || score < best.score) best = { score, per, ch };
    }
    let i = 0, y = g;
    for (const c of best.per) {
      const cw = (W - g * (c + 1)) / c;
      for (let j = 0; j < c; j++, i++) {
        const x = g + j * (cw + g);
        ctx.save(); roundRect(ctx, x, y, cw, best.ch, r); ctx.clip(); drawCover(ctx, list[i], x, y, cw, best.ch); ctx.restore();
      }
      y += best.ch + g;
    }
  },

  prints(ctx, W, H, u) {
    const list = used().slice(0, 6); if (!list.length) return;
    backdrop(ctx, W, H, opt('prints', 'bg'));
    const r = rng(opt('prints', 'seed')), n = list.length, wide = W >= H;
    const size = Math.min(W, H) * opt('prints', 'size') * (n > 3 ? 0.85 : 1);
    const pw = size, border = pw * 0.055, photo = pw - 2 * border, ph = photo + border + pw * 0.2;
    const long = wide ? W : H, item = wide ? pw : ph;
    const span = Math.min(long * 0.72, Math.max(0, long - item * 1.6), item * 1.05 * (n - 1)); // keep the outer prints on screen
    list.forEach((p, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      let along = long / 2 + span * (t - 0.5);
      let across = ((wide ? H : W) / 2) + (r() - 0.5) * (wide ? H : W) * 0.14;
      if (!wide) { // phone: zigzag down the screen, below the lock screen clock
        const top = H * 0.3 + ph / 2, bottom = Math.max(top, H * 0.9 - ph / 2);
        along = n === 1 ? (top + bottom) / 2 : top + (bottom - top) * t;
        if (n > 1) across += (i % 2 ? 1 : -1) * W * 0.16;
      }
      const cx = wide ? along : across, cy = wide ? across : along;
      const rot = (r() - 0.5) * 0.36 * opt('prints', 'tilt');
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      shadowed(ctx, u, 0.55, () => { ctx.fillStyle = '#fbfaf6'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph); });
      const x = -pw / 2 + border, y = -ph / 2 + border;
      drawCover(ctx, p, x, y, photo, photo, { rot, cx, cy });
      ctx.restore();
    });
  },

  mosaic(ctx, W, H, u) {
    const p = primary(); if (!p) return;
    const t = opt('mosaic', 'tile') * u, cols = Math.ceil(W / t), rows = Math.ceil(H / t), shape = opt('mosaic', 'shape');
    const ox = (W - cols * t) / 2, oy = (H - rows * t) / 2;
    const small = sample(p, cols, rows, W, H);
    const gaps = opt('mosaic', 'gaps');
    ctx.fillStyle = css(gaps === 'accent' ? shade(accent(), -0.2) : gaps === 'light' ? [232, 230, 226] : [16, 16, 18]);
    ctx.fillRect(0, 0, W, H);
    const gp = t * 0.06;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = (j * cols + i) * 4, c = [small[k], small[k + 1], small[k + 2]];
      const x = ox + i * t, y = oy + j * t;
      if (shape === 'dot') {
        ctx.fillStyle = css(c); ctx.beginPath(); ctx.arc(x + t / 2, y + t / 2, t * 0.44, 0, Math.PI * 2); ctx.fill();
      } else if (shape === 'flat') {
        ctx.fillStyle = css(c); roundRect(ctx, x + gp, y + gp, t - 2 * gp, t - 2 * gp, t * 0.08); ctx.fill();
      } else { // a keycap from above: darker skirt, lighter top set back toward the top edge
        ctx.fillStyle = css(shade(c, -0.22)); roundRect(ctx, x + gp, y + gp, t - 2 * gp, t - 2 * gp, t * 0.12); ctx.fill();
        ctx.fillStyle = css(shade(c, 0.06)); roundRect(ctx, x + t * 0.17, y + t * 0.11, t * 0.66, t * 0.62, t * 0.1); ctx.fill();
      }
    }
    hits.push(coverHit(p, 0, 0, W, H));
  },

  halftone(ctx, W, H, u) {
    const p = primary(); if (!p) return;
    const ink = opt('halftone', 'ink'), d = opt('halftone', 'dot') * u;
    const cols = Math.ceil(W / d) + 1, rows = Math.ceil(H / (d * 0.866)) + 1;
    const small = sample(p, cols, rows, W, H);
    const paper = ink === 'palette' ? shade(lightest(), 0.55) : ink === 'black' ? [244, 241, 234] : [18, 18, 22];
    const inkC = ink === 'palette' ? shade(darkest(), -0.3) : ink === 'black' ? [20, 20, 22] : accent();
    ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
    const light = lum(paper) > 0.5;
    if (ink !== 'colour') { ctx.fillStyle = css(inkC); ctx.beginPath(); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = (j * cols + i) * 4, c = [small[k], small[k + 1], small[k + 2]];
      const L = lum(c), v = light ? 1 - L : L;
      const rad = Math.pow(v, 0.85) * d * 0.62;
      if (rad < d * 0.04) continue;
      const x = i * d + (j % 2) * d / 2, y = j * d * 0.866;
      if (ink === 'colour') { ctx.fillStyle = css(shade(c, 0.1)); ctx.beginPath(); ctx.arc(x, y, Math.max(rad, d * 0.18), 0, Math.PI * 2); ctx.fill(); } else { ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2); }
    }
    if (ink !== 'colour') ctx.fill();
    hits.push(coverHit(p, 0, 0, W, H));
  },

  card(ctx, W, H, u) {
    const p = primary(); if (!p) return;
    const tone = opt('card', 'tone');
    const bg = tone === 'dark' ? [24, 24, 27] : tone === 'accent' ? accent() : [242, 240, 235];
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    const fg = lum(bg) > 0.55 ? [28, 28, 30] : [245, 245, 245];
    const m = 70 * u, wide = W / H > 1.2, n = opt('card', 'count');
    const pal = palette().slice(0, n);
    let px, py, pw, ph, sw;
    if (wide) { sw = W * 0.2; px = m; py = m; pw = W - 3 * m - sw; ph = H - 2 * m; } else { px = m; py = H * 0.29; pw = W - 2 * m; ph = H * 0.42; } // below the lock screen clock
    ctx.save(); roundRect(ctx, px, py, pw, ph, 14 * u); ctx.clip(); drawCover(ctx, p, px, py, pw, ph); ctx.restore();
    const font = fontFamily();
    ctx.textBaseline = 'alphabetic';
    pal.forEach((c, i) => {
      let x, y, w, h;
      if (wide) { const gap = 18 * u; h = (ph - gap * (n - 1)) / n; w = sw; x = W - m - sw; y = py + i * (h + gap); } else { const gap = 14 * u; w = (pw - gap * (n - 1)) / n; h = w * 1.35; x = px + i * (w + gap); y = py + ph + 40 * u; }
      roundRect(ctx, x, y, w, h, 10 * u); ctx.fillStyle = css(c); ctx.fill();
      if (opt('card', 'hex')) {
        ctx.fillStyle = css(lum(c) > 0.55 ? [20, 20, 22] : [250, 250, 250], 0.9);
        ctx.font = `600 ${Math.round((wide ? 26 : 22) * u)}px ${font}`;
        ctx.fillText(hex(c).toUpperCase(), x + 14 * u, y + h - 16 * u);
      }
    });
    ctx.fillStyle = css(fg, 0.07); // a little ruled line, like a colour reference card
    if (!wide) ctx.fillRect(px, py - m * 0.9, pw, 2 * u);
  },
};

// Sample a photo's crop (with its focus and zoom) down to one pixel per tile or dot.
function sample(p, cols, rows, W, H) {
  const c = canvas(cols, rows), x = c.getContext('2d', { willReadFrequently: true });
  const s = Math.max(W / p.w, H / p.h) * p.zoom, sw = W / s, sh = H / s;
  x.imageSmoothingQuality = 'high';
  x.drawImage(p.img, (p.w - sw) * p.fx, (p.h - sh) * p.fy, sw, sh, 0, 0, cols, rows);
  return x.getImageData(0, 0, cols, rows).data;
}
function coverHit(p, x, y, w, h) { const s = Math.max(w / p.w, h / p.h) * p.zoom; return { p, x, y, w, h, s, sw: w / s, sh: h / s, rot: 0 }; }

function fontFamily() {
  return S.font === 'cherry' ? 'OpenCherry, "Helvetica Neue", Helvetica, Arial, sans-serif'
    : S.font === 'mono' ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      : '"Helvetica Neue", Helvetica, Arial, sans-serif';
}

// Colour grade, vignette and grain in one pass over the pixels.
function finish(ctx, W, H, u) {
  const g = S.grade, v = S.vignette, gr = S.grain;
  if (g === 'none' && v < 0.005 && gr < 0.005) return;
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  const A = rgb(S.duoA), B = rgb(S.duoB);
  const cx = W / 2, cy = H / 2, inv = 1 / Math.hypot(cx, cy);
  const noise = rng(3), amp = gr * 34;
  // grain is sized to the output, so it reads the same in the preview and the file
  const gs = Math.max(1, Math.round(u * 1.4));
  for (let y = 0; y < H; y++) {
    const dy2 = (y - cy) ** 2;
    let n = 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r = d[i], gg = d[i + 1], b = d[i + 2];
      if (g !== 'none') {
        const L = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
        if (g === 'vivid') { r = L + (r - L) * 1.35; gg = L + (gg - L) * 1.35; b = L + (b - L) * 1.35; r = (r - 128) * 1.08 + 128; gg = (gg - 128) * 1.08 + 128; b = (b - 128) * 1.08 + 128; }
        else if (g === 'film') { r = L + (r - L) * 0.78; gg = L + (gg - L) * 0.78; b = L + (b - L) * 0.78; r = 22 + r * 0.86 + 6; gg = 20 + gg * 0.85; b = 26 + b * 0.8; }
        else if (g === 'warm') { r = r * 1.07 + 4; gg *= 1.0; b = b * 0.88; }
        else if (g === 'cool') { r *= 0.9; gg *= 0.99; b = b * 1.06 + 6; }
        else if (g === 'mono') { const m = (L - 128) * 1.12 + 128; r = gg = b = m; }
        else if (g === 'duotone') { const t = L / 255; r = A[0] + (B[0] - A[0]) * t; gg = A[1] + (B[1] - A[1]) * t; b = A[2] + (B[2] - A[2]) * t; }
      }
      if (v > 0.005) {
        const dd = Math.sqrt((x - cx) ** 2 + dy2) * inv; // 0 centre .. 1 corner
        const f = 1 - v * 0.85 * Math.max(0, Math.min(1, (dd - 0.35) / 0.65)) ** 1.6;
        r *= f; gg *= f; b *= f;
      }
      if (amp > 0.1) { if (x % gs === 0) n = (noise() - 0.5) * amp; r += n; gg += n; b += n; }
      d[i] = r; d[i + 1] = gg; d[i + 2] = b;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawText(ctx, W, H, u) {
  if (isScene()) return; // scenes set the title into their own design
  const t = S.title.trim(), s = S.subtitle.trim();
  if (!t && !s) return;
  const size = 64 * u * S.textSize, sub = size * 0.46, phone = H > W;
  const m = (phone ? 80 : 90) * u, font = fontFamily();
  const pos = S.textPos;
  const align = pos.endsWith('l') ? 'left' : pos.endsWith('r') ? 'right' : 'center';
  const x = align === 'left' ? m : align === 'right' ? W - m : W / 2;
  const block = (t ? size : 0) + (s ? sub * 1.5 : 0);
  let y = pos.startsWith('t') ? m + (phone ? H * 0.28 : 0) : pos === 'c' ? H / 2 - block / 2 : H - m - block - (phone ? H * 0.08 : 0);
  let col = S.textColor === 'black' ? [18, 18, 20] : S.textColor === 'accent' ? accent() : [255, 255, 255];
  if (S.style === 'card' && S.textColor === 'white' && opt('card', 'tone') === 'light') col = [28, 28, 30]; // white on the light card can't be read
  ctx.save();
  ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = css(col);
  if (lum(col) > 0.5) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24 * u; ctx.shadowOffsetY = 3 * u; }
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(S.font === 'helvetica' ? -0.01 : 0.02) * size}px`;
  if (t) { ctx.font = `${S.font === 'helvetica' ? 700 : 400} ${size}px ${font}`; ctx.fillText(t, x, y); y += size * 1.18; }
  if (s) {
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${0.12 * sub}px`;
    ctx.font = `500 ${sub}px ${font}`; ctx.globalAlpha = 0.82; ctx.fillText(S.font === 'helvetica' ? s.toUpperCase() : s, x, y);
  }
  ctx.restore();
}

function drawGuides(ctx, W, H, u) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 12 * u;
  const now = new Date();
  ctx.font = `600 ${44 * u}px -apple-system, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.fillText(now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, H * 0.085);
  ctx.font = `700 ${230 * u}px -apple-system, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.fillText(now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: false }), W / 2, H * 0.085 + 230 * u);
  ctx.shadowBlur = 0;
  roundRect(ctx, W / 2 - 140 * u, H - 30 * u, 280 * u, 10 * u, 5 * u); ctx.fill();
  ctx.restore();
}

function render(cv, W, H, preview) {
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const u = Math.min(W, H) / 1000;
  hits = [];
  ctx.save(); ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#16171a'; ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingQuality = 'high';
  if (isScene()) drawScene(ctx, W, H, u); else DRAW[S.style](ctx, W, H, u);
  if (isScene() && preview && (W !== render.lastW || H !== render.lastH)) { render.lastW = W; render.lastH = H; thumbs(); }
  ctx.restore();
  finish(ctx, W, H, u);
  drawText(ctx, W, H, u);
  if (preview && S.guides && size().phone) drawGuides(ctx, W, H, u);
  if (preview && isScene()) drawHandles(ctx);
}

// Resize and rotate handles around the selected board (preview only).
const cssPx = () => view.width / Math.max(1, view.clientWidth); // canvas pixels per screen pixel
function handleSpots() {
  const id = selected === undefined ? lastPl[0]?.p.id : selected;
  const b = lastPl.find((q) => q.p.id === id);
  if (!b) return null;
  const k = cssPx(), { x, y, w, h } = b.box, m = 9 * k;
  const inside = ([px, py]) => [clamp(px, m, view.width - m), clamp(py, m, view.height - m)]; // keep handles grabbable when the board runs off the edge
  const above = y - 34 * k >= m; // the turn handle goes below the board if there's no room above
  const top = inside([x + w / 2, above ? y : y + h]);
  return { b, corners: [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(inside), rotate: inside([x + w / 2, above ? y - 34 * k : y + h + 34 * k]), top };
}
function drawHandles(ctx) {
  const hs = handleSpots(); if (!hs) return;
  const k = cssPx(), { x, y, w, h } = hs.b.box;
  ctx.save();
  ctx.lineWidth = 1.5 * k; ctx.setLineDash([6 * k, 4 * k]);
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeRect(x + k, y + k, w, h);
  ctx.strokeStyle = '#fff'; ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(...hs.top); ctx.lineTo(...hs.rotate); ctx.stroke();
  for (const [cx, cy] of [...hs.corners, hs.rotate]) {
    ctx.beginPath(); ctx.arc(cx, cy, 7 * k, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 4 * k; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 2.5 * k; ctx.strokeStyle = '#f26b1d'; ctx.stroke();
  }
  ctx.fillStyle = '#f26b1d'; ctx.font = `${11 * k}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('⟳', hs.rotate[0], hs.rotate[1] + 0.5 * k);
  ctx.restore();
}
function handleAt(px, py) {
  const hs = handleSpots(); if (!hs) return null;
  const R = 18 * cssPx(), near = ([x, y]) => Math.hypot(px - x, py - y) <= R;
  if (near(hs.rotate)) return { kind: 'rotate', b: hs.b };
  if (hs.corners.some(near)) return { kind: 'corner', b: hs.b };
  return null;
}


// ---------- cut-outs (deep etch) ----------
// src/cutout.js cuts the boards out, in the browser: a photo never leaves the device. The model (88 MB, or 44 MB
// on a phone) downloads once and is cached.
const CUT_VERSION = 2; // boards cut out by an older version of the page are cut out again, unless their outline was fitted by hand
let cutQueue = Promise.resolve(), doing = '';
// A saved cut-out, ready to draw. `rect` says where it sits in the photo.
function restoreCut(img, info) {
  const c = canvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: !info });
  x.drawImage(img, 0, 0); img.close?.();
  if (info) { c.rect = { x: info.x, y: info.y, W: info.W, H: info.H }; return c; }
  // from before the cut-outs were cropped when saved: still the whole photo's size, with a faint haze of desk shadow
  const px = x.getImageData(0, 0, c.width, c.height), d = px.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] < 70 ? 0 : d[i] > 190 ? 255 : Math.round(((d[i] - 70) / 120) * 255);
  x.putImageData(px, 0, 0);
  const b = boxOf(d, c.width, c.height); if (!b) return c;
  const out = canvas(b.w, b.h);
  out.getContext('2d').drawImage(c, -b.x, -b.y);
  out.rect = { x: b.x, y: b.y, W: c.width, H: c.height };
  return out;
}
function setStatus(t) { doing = t || ''; showStatus(); }
function showStatus() { // what's being worked on, or else which photo couldn't be cut out, until it's tried again
  const el = $('cutStatus'), bad = doing || !isScene() ? null : used().find((p) => p.cutFailed && !p.cutting);
  const t = !isScene() ? '' : doing || (bad ? `Couldn't cut out ${bad.name}, so the scene shows ${bad.cut ? 'the earlier cut-out' : 'the whole photo'}. ${bad.cutFailed}` : '');
  if (el.firstElementChild.textContent !== t) el.firstElementChild.textContent = t;
  el.hidden = !t; el.classList.toggle('bad', !!bad); $('cutRetry').hidden = $('cutByHand').hidden = !bad;
  $('fixOutline').hidden = !isScene() || !primary();
}
const cutProblem = (e) => (e.plain ? e.message : /memory|alloc|RangeError|out of bounds|^\d+$/i.test(e.message) // the model reports a full memory as a bare number
  ? 'This device ran out of memory. Closing other tabs and apps can help.' : `(${e.message})`);
function ensureCuts() {
  if (!isScene()) return;
  const todo = used().filter((p) => (!p.cut || p.cutOld) && !p.cutting && !p.cutFailed);
  if (!todo.length) { showStatus(); return; }
  todo.forEach((p) => { p.cutting = true; });
  cutQueue = cutQueue.then(async () => {
    for (const [i, p] of todo.entries()) {
      if (!photos.includes(p) || (p.hand && !p.cutOld)) { p.cutting = false; continue; } // removed, or cut out by hand, while it waited
      const label = `Cutting out ${todo.length > 1 ? `photo ${i + 1} of ${todo.length}` : 'your board'}`;
      setStatus(`${label}…`);
      try {
        const cut = await cutOut(p.img, { light: LIGHT, say: (t) => setStatus(`${label}: ${t}${LIGHT ? '. Keep this page open.' : ''}`) });
        if (!p.hand || p.cutOld) await keepCut(p, cut); // or else somebody was quicker by hand
      } catch (e) { console.error(e); if (!p.hand || p.cutOld) p.cutFailed = cutProblem(e); }
      p.cutting = false; draw(); thumbs();
    }
    setStatus('');
  });
}
async function keepCut(p, cut, hand = null) { // a new cut-out, used from now on and saved with the photo
  setCut(p, cut); p.hand = hand; p.cutOld = false; p.cutFailed = null; p.cutInfo = { v: CUT_VERSION, ...cut.rect };
  p.up = p.upBlob = null; p.upFailed = false; draw();
  const blob = await new Promise((r) => cut.toBlob(r, 'image/png'));
  if (p.cut === cut) { p.cutBlob = blob; if (photos.includes(p)) dbPut(p); }
}

// The outline can also be fitted by hand (src/outline-editor.js), when the automatic one isn't right.
let editor = null;
async function fixOutline(p) {
  if (!p) return;
  try { editor ??= await import('./outline-editor.js'); } catch (e) { console.error(e); alert("The outline tool didn't load. Check the connection and try again."); return; }
  const out = await editor.fitOutline({ img: p.img, cut: p.cut, hand: p.hand, light: LIGHT }); if (!out || !photos.includes(p)) return;
  if (out.again) { p.cutOld = true; p.cutFailed = null; draw(); return; } // the automatic one, please: what was made by hand stays until it's there
  await keepCut(p, out.cut, out.hand); thumbs();
}

// ---------- AI upscaling of small cut-outs ----------
// A board from a small photo (a copy saved from a chat, say) would be stretched and soft on a big screen.
// Real-ESRGAN's compact model (src/upscale.js) redraws it 4× bigger on the graphics card, once, and the
// result is kept with the photo. The colours come from the photo itself, so the model sees the board's real
// surroundings, and the cut-out's edge is enlarged smoothly and laid over it.
const UPSCALE_BELOW = LIGHT ? 1400 : 2000, UPSCALE_TO = LIGHT ? 2800 : 4000; // cut-outs with a shorter long side get upscaled, to this size at most
let upscaler = null;
const srcOf = (p) => (S.upscale && p.up) || p.cut || p.img; // what a scene draws for a photo
const srcTag = (p) => `${S.upscale && p.up ? 'up' : p.cut ? 'cut' : 'photo'}${p.cutNo ?? 0}`;
const needsUpscale = (p) => p.cut && !p.cutOld && Math.max(p.cut.width, p.cut.height) < UPSCALE_BELOW;
async function upscaleCut(p, progress) {
  const cut = p.cut, R = cut.rect;
  let rgbSrc = cut;
  const kx = R ? p.img.width / R.W : 0, ky = R ? p.img.height / R.H : 0;
  if (R && Math.abs(kx - ky) < 0.02 * Math.max(kx, ky)) { // the photo and the cut-out line up (not turned by EXIF)
    rgbSrc = canvas(cut.width, cut.height);
    const x = rgbSrc.getContext('2d'); x.drawImage(p.img, R.x * kx, R.y * ky, cut.width * kx, cut.height * ky, 0, 0, cut.width, cut.height);
    // the board's own colours, spread two pixels past its edge, so none of the desk ends up in the enlarged edge
    for (const r of [2, 1]) for (let i = 0; i < 8; i++) x.drawImage(cut, Math.round(Math.cos((i * Math.PI) / 4) * r), Math.round(Math.sin((i * Math.PI) / 4) * r));
    x.drawImage(cut, 0, 0);
  }
  const up = await upscaler.upscale(rgbSrc, { target: UPSCALE_TO, progress });
  // the edge: the cut-out's alpha enlarged smoothly, then tightened so it isn't blurry at the new size
  const a = canvas(up.width, up.height), ax = a.getContext('2d', { willReadFrequently: true });
  ax.imageSmoothingQuality = 'high'; ax.drawImage(cut, 0, 0, a.width, a.height);
  const im = ax.getImageData(0, 0, a.width, a.height), d = im.data;
  for (let i = 3; i < d.length; i += 4) { const t = Math.min(1, Math.max(0, (d[i] / 255 - 0.12) / 0.76)); d[i] = Math.round(t * t * (3 - 2 * t) * 255); }
  ax.putImageData(im, 0, 0);
  const ux = up.getContext('2d'); ux.globalCompositeOperation = 'destination-in'; ux.drawImage(a, 0, 0);
  return up;
}
function ensureUpscales() {
  if (!isScene() || !S.upscale) return;
  const todo = used().slice(0, 4).filter((p) => needsUpscale(p) && !p.up && !p.upping && !p.upFailed);
  if (!todo.length) return;
  todo.forEach((p) => { p.upping = true; });
  cutQueue = cutQueue.then(async () => {
    for (const [i, p] of todo.entries()) {
      if (!photos.includes(p)) { p.upping = false; continue; } // removed while it waited
      const label = `Sharpening ${todo.length > 1 ? `board ${i + 1} of ${todo.length}` : 'your board'} with AI`;
      setStatus(`${label}…`);
      try {
        upscaler ??= await import('./upscale.js');
        setStatus(`${label}: loading the upscaler (2.4 MB, first time only)…`);
        await upscaler.load();
        const { cut } = p, up = await upscaleCut(p, (f) => setStatus(`${label}: ${Math.round(f * 100)}%`)), blob = await new Promise((r) => up.toBlob(r, 'image/png'));
        if (p.cut === cut) { p.up = up; p.upBlob = blob; if (photos.includes(p)) dbPut(p); } // unless its outline was changed meanwhile
      } catch (e) {
        p.upFailed = true; console.error(e);
        setStatus(`Couldn't upscale ${p.name}: ${e.message ?? e}. The scene uses the cut-out as it is.`);
        await new Promise((r) => setTimeout(r, 4000));
      }
      p.upping = false; draw(); thumbs();
    }
    setStatus('');
  });
}

// Pictures made from a cut-out are kept while there's room: about 200 MB of them, or 50 MB on a phone.
function keep(cache, key, c) {
  cache.set(key, c);
  let n = 0; for (const v of cache.values()) n += v.width * v.height;
  for (const [k, v] of cache) { if (n <= (LIGHT ? 6e6 : 25e6) || v === c) break; cache.delete(k); n -= v.width * v.height; }
  return c;
}
const silCache = new Map();
function silhouette(p, col) { // the cut-out filled with one colour
  const key = `${p.id}:${srcTag(p)}:${col}`;
  if (silCache.has(key)) return silCache.get(key);
  const src = srcOf(p), k = Math.min(1, (LIGHT ? 1500 : 2400) / Math.max(src.width, src.height)), c = canvas(src.width * k, src.height * k), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  return keep(silCache, key, c);
}

// Board looks a scene can ask for, made with plain pixel maths so they work in every browser:
// mono, duotone (colours a → b), tritone (a → b → c), photocopy (hard black and white), poster
// (a few flat colours). Made once per photo and look, then kept.
const lookCache = new Map();
function boardLook(p, look) {
  const src = srcOf(p), cols = (look.colours ?? []).map((c) => (typeof c === 'string' ? rgb(c) : c));
  const key = `${p.id}:${srcTag(p)}:${look.kind}:${cols.map(hex).join(',')}:${look.contrast ?? 1}`;
  if (lookCache.has(key)) return lookCache.get(key);
  const k = Math.min(1, (LIGHT ? 1500 : 2400) / Math.max(src.width, src.height)), c = canvas(src.width * k, src.height * k);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  const hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { hist[Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])]++; n++; }
  let lo = 0, hi = 255;
  for (let i = 0, acc = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.02) { lo = i; break; } }
  for (let i = 255, acc = 0; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.02) { hi = i; break; } }
  const ramp = look.kind === 'mono' ? [[18, 18, 20], [245, 245, 242]] : look.kind === 'photocopy' ? [cols[0] ?? [20, 20, 20], cols[1] ?? [250, 248, 240]] : cols.length ? cols : [[0, 0, 0], [255, 255, 255]];
  const contrast = look.contrast ?? 1;
  let seed = 7;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    let t = clamp((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] - lo) / Math.max(1, hi - lo), 0, 1);
    t = clamp(0.5 + (t - 0.5) * contrast, 0, 1);
    if (look.kind === 'photocopy') { seed = (seed * 9301 + 49297) % 233280; t = clamp((t + (seed / 233280 - 0.5) * 0.14 - 0.28) / 0.4, 0, 1); t = t * t * (3 - 2 * t); } // hard, but keys still read
    let col;
    if (look.kind === 'poster') col = ramp[Math.min(ramp.length - 1, Math.floor(t * ramp.length))];
    else { const f = t * (ramp.length - 1), j = Math.min(ramp.length - 2, Math.floor(f)); col = mix(ramp[j], ramp[j + 1], f - j); }
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
  }
  x.putImageData(im, 0, 0);
  return keep(lookCache, key, c);
}

// Opaque points of a cut-out (on a coarse grid), so a turned board's real extent can be measured.
const ptsCache = new WeakMap();
function opaquePoints(src) {
  if (ptsCache.has(src)) return ptsCache.get(src);
  const n = 64, c = canvas(n, n), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, pts = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (d[(j * n + i) * 4 + 3] > 100) pts.push([((i + 0.5) / n - 0.5) * src.width, ((j + 0.5) / n - 0.5) * src.height]);
  if (!pts.length) pts.push([-src.width / 2, -src.height / 2], [src.width / 2, src.height / 2]);
  ptsCache.set(src, pts);
  return pts;
}
function turnedBox(src, rot) { // extent of the opaque part, turned by rot, around the image centre
  const c = Math.cos(rot), s = Math.sin(rot);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of opaquePoints(src)) { const X = x * c - y * s, Y = x * s + y * c; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}
// The turn (degrees) that lays a cut-out board level: the long axis of its shape.
function straighten(src) {
  const pts = opaquePoints(src);
  let mx = 0, my = 0;
  for (const [x, y] of pts) { mx += x; my += y; }
  mx /= pts.length; my /= pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const half = (sxx + syy) / 2, root = Math.sqrt(((sxx - syy) / 2) ** 2 + sxy ** 2);
  if (half + root < (half - root) * 2.2) return 0; // too square to tell which way is long
  const deg = (-0.5 * Math.atan2(2 * sxy, sxx - syy) * 180) / Math.PI;
  return Math.abs(deg) < 1.5 ? 0 : Math.round(deg * 10) / 10;
}
function setCut(p, cut) { p.cut = cut; p.cutNo = (p.cutNo ?? 0) + 1; p.autoTurn = straighten(cut); p.boardPal = paletteOf(cut); }
const turnOf = (p) => p.turn ?? p.autoTurn ?? 0;

// ---------- monthly editions: five versions of each scene style ----------
let editions = { latest: null, list: [] }, edition = null;
// Without an edition file (offline, say) each layout is a version with its own defaults.
const versionList = (style = S.style) => edition?.styles?.[style] ?? Object.entries(SCENES[style]?.layouts ?? {}).map(([id, l]) => ({ id, layout: id, name: l.name, blurb: l.blurb }));
const versionIdx = (style = S.style) => clamp(S.versions?.[style] ?? 0, 0, Math.max(0, versionList(style).length - 1));
function sceneVersion(style, vIdx) {
  const sc = SCENES[style], ver = versionList(style)[vIdx] ?? {}, names = Object.keys(sc.layouts);
  const layout = sc.layouts[ver.layout] ?? sc.layouts[names[vIdx % names.length]];
  return { sc, layout, v: { ...layout.defaults, ...ver }, id: ver.id ?? String(vIdx) };
}
const placeKey = (style, id, W, H) => `${style}:${id}:${H > W ? 'tall' : 'wide'}`;
function currentKey() { const { w, h } = size(); return placeKey(S.style, sceneVersion(S.style, versionIdx()).id, w, h); }
function placeOf(p, b) { return ((p.places ??= {})[currentKey()] ??= { x: b.cx / view.width, y: b.cy / view.height, s: 1 }); }
async function loadEditions() {
  try {
    const idx = await (await fetch('data/wallpaper/editions/index.json', { cache: 'no-cache' })).json();
    editions = { latest: idx.latest, list: idx.editions ?? [] };
    if (S.edition && !editions.list.some((e) => e.id === S.edition)) S.edition = null;
    await loadEdition(S.edition ?? editions.latest);
  } catch (e) { console.warn('No wallpaper editions', e); }
}
async function loadEdition(id) {
  edition = await (await fetch(`data/wallpaper/editions/${id}.json`, { cache: 'no-cache' })).json();
  buildStyleOpts(); draw();
}

// Where each board sits: fitted into the layout's board area (several boards in a row or a column,
// whichever lets them be bigger), then moved, resized and turned by hand.
function placements(W, H, area, key, vTilt = 0) {
  const list = used().slice(0, 4), n = list.length;
  const size = opt(S.style, 'boardSize'), tilt = opt(S.style, 'boardTilt') + vTilt;
  const A = area ?? (W >= H ? { x: W * 0.13, y: H * 0.24, w: W * 0.74, h: H * 0.6 } : { x: W * 0.07, y: H * 0.35, w: W * 0.86, h: H * 0.52 });
  const items = list.map((p) => { const src = srcOf(p), rot = ((turnOf(p) + tilt) * Math.PI) / 180; return { p, src, rot, tb: turnedBox(src, rot) }; });
  const fitIn = (cw, ch) => items.map((it) => Math.min(cw / it.tb.w, ch / it.tb.h));
  const rowFit = fitIn(A.w / n, A.h), colFit = fitIn(A.w, A.h / n);
  const area2 = (f) => f.reduce((s, k, i) => s + k * k * items[i].tb.w * items[i].tb.h, 0);
  const row = area2(rowFit) >= area2(colFit), fits = row ? rowFit : colFit;
  return items.map((it, k) => {
    const pl = it.p.places?.[key] ?? {};
    const s = fits[k] * (pl.s ?? 1) * size, { tb } = it;
    const mx = row ? A.x + (A.w / n) * (k + 0.5) : A.x + A.w / 2, my = row ? A.y + A.h / 2 : A.y + (A.h / n) * (k + 0.5);
    const cx = pl.x !== undefined ? pl.x * W : mx - (tb.x0 + tb.w / 2) * s, cy = pl.y !== undefined ? pl.y * H : my - (tb.y0 + tb.h / 2) * s;
    return { p: it.p, src: it.src, s, rot: it.rot, cx, cy, w: it.src.width * s, h: it.src.height * s, box: { x: cx + tb.x0 * s, y: cy + tb.y0 * s, w: tb.w * s, h: tb.h * s } };
  });
}

function drawBoards(ctx, W, H, pl, fx = {}) {
  const at = (b, img, dx = 0, dy = 0, scale = 1) => {
    ctx.save(); ctx.translate(b.cx + dx, b.cy + dy); ctx.rotate(b.rot);
    ctx.drawImage(img, (-b.w / 2) * scale, (-b.h / 2) * scale, b.w * scale, b.h * scale); ctx.restore();
  };
  const blurred2 = (px, fn) => { ctx.save(); if (FILTER_OK) ctx.filter = `blur(${Math.max(0, px)}px)`; fn(); ctx.restore(); };
  ctx.save();
  if (fx.clip) { const c = fx.clip; roundRect(ctx, c.x, c.y, c.w, c.h, c.r ?? 0); ctx.clip(); }
  if (fx.reflection) {
    const t = canvas(W, H), x = t.getContext('2d');
    for (const b of pl) {
      const bottom = b.box.y + b.box.h;
      x.save(); x.translate(b.cx, 2 * bottom - b.cy); x.scale(1, -1); x.rotate(b.rot);
      x.drawImage(b.src, -b.w / 2, -b.h / 2, b.w, b.h); x.restore();
      x.globalCompositeOperation = 'destination-out';
      const g = x.createLinearGradient(0, bottom, 0, bottom + b.box.h * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      x.fillStyle = g; x.fillRect(b.box.x - 10, bottom, b.box.w + 20, H); x.globalCompositeOperation = 'source-over';
    }
    ctx.save(); ctx.globalAlpha = fx.reflection.alpha; ctx.drawImage(t, 0, 0); ctx.restore();
  }
  const look = fx.look ?? (fx.mono ? { kind: 'mono' } : null);
  for (const b of pl) {
    if (fx.contact) { // a soft pool of shadow right under the board, as if it rests on a surface
      const f = fx.contact, ex = b.box.x + b.box.w / 2, ey = b.box.y + b.box.h * (f.at ?? 0.97), rx = b.box.w * (f.spread ?? 0.55), ry = Math.max(4, b.box.h * (f.height ?? 0.12));
      ctx.save(); ctx.translate(ex, ey); ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, css(f.colour ?? [0, 0, 0], f.alpha ?? 0.45)); g.addColorStop(1, css(f.colour ?? [0, 0, 0], 0));
      ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
    }
    if (fx.cast) { // a long shadow thrown across the floor, away from the light
      const f = fx.cast, bottom = b.box.y + b.box.h, sil = silhouette(b.p, hex(f.colour ?? [0, 0, 0]));
      blurred2(f.blur ?? 0, () => {
        ctx.globalAlpha = f.alpha ?? 0.3;
        ctx.translate(b.cx, bottom); ctx.transform(1, 0, -(f.skew ?? 1.2), f.flat ?? 0.35, 0, 0); ctx.translate(-b.cx, -bottom);
        at(b, sil);
      });
    }
    if (fx.shadow) {
      const f = fx.shadow, col = hex(f.colour ?? [0, 0, 0]);
      blurred2(f.blur, () => { ctx.globalAlpha = f.alpha; at(b, silhouette(b.p, col), f.dx ?? 0, f.dy ?? 0, 1.0); });
    }
    if (fx.glow) { const f = fx.glow; blurred2(f.size, () => { ctx.globalAlpha = f.alpha; at(b, silhouette(b.p, hex(f.colour)), 0, 0, 1.04); }); }
    if (fx.rim) {
      const f = fx.rim, sil = silhouette(b.p, hex(f.colour));
      blurred2(f.size, () => { ctx.globalAlpha = f.alpha; at(b, sil, 0, 0, 1.02); at(b, sil, 0, 0, 1.02); });
      ctx.save(); ctx.globalAlpha = 0.9; at(b, sil, 0, -2 * (f.size / 34), 1.0); ctx.restore();
    }
    if (fx.hard || fx.outline) {
      const rings = [].concat(fx.outline ?? []).sort((p, q) => q.width - p.width), ow = rings[0]?.width ?? 0;
      const ring = (dx, dy, col, w) => { const sil = silhouette(b.p, col); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; at(b, sil, dx + Math.cos(a) * w, dy + Math.sin(a) * w); } if (!w) at(b, sil, dx, dy); };
      if (fx.hard) ring(fx.hard.dx, fx.hard.dy, hex(fx.hard.colour), ow);
      for (const o of rings) ring(0, 0, hex(o.colour), o.width);
    }
    ctx.save();
    if (fx.blend) ctx.globalCompositeOperation = fx.blend;
    if (fx.alpha !== undefined) ctx.globalAlpha = fx.alpha;
    at(b, look ? boardLook(b.p, look) : b.src);
    ctx.restore();
    if (fx.tint) { // a colour wash over the board only (for graded scenes)
      const f = fx.tint, t = canvas(b.src.width, b.src.height), x = t.getContext('2d');
      x.drawImage(b.src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = css(rgb(hex(f.colour)), 1); x.fillRect(0, 0, t.width, t.height);
      ctx.save(); ctx.globalCompositeOperation = f.blend ?? 'soft-light'; ctx.globalAlpha = f.alpha ?? 0.5; at(b, t); ctx.restore();
    }
    hits.push({ kind: 'place', p: b.p, x: -b.w / 2, y: -b.h / 2, w: b.w, h: b.h, rot: b.rot, cx: b.cx, cy: b.cy, W, H });
  }
  // magnified insets of the first board: { x, y, R (circle) or w, h (box), zoom, fx, fy (the spot on the board, 0..1), bg }
  for (const d of [].concat(fx.detail ?? [])) {
    const b = pl[0], img = look ? boardLook(b.p, look) : b.src, px = b.box.x + b.box.w * d.fx, py = b.box.y + b.box.h * d.fy;
    ctx.save(); ctx.beginPath();
    if (d.R) ctx.arc(d.x, d.y, d.R, 0, Math.PI * 2); else ctx.rect(d.x - d.w / 2, d.y - d.h / 2, d.w, d.h);
    ctx.clip();
    if (d.bg) { ctx.fillStyle = css(d.bg); ctx.fill(); }
    ctx.translate(d.x, d.y); ctx.scale(d.zoom, d.zoom); ctx.translate(-px, -py);
    ctx.translate(b.cx, b.cy); ctx.rotate(b.rot); ctx.drawImage(img, -b.w / 2, -b.h / 2, b.w, b.h);
    ctx.restore();
  }
  ctx.restore();
}

let lastPl = [], selected; // the boards as last drawn in the preview, and the one with handles (undefined: the first)
const sceneFonts = {
  sans: '"Geist", "Helvetica Neue", Helvetica, Arial, sans-serif', mono: '"Geist Mono", ui-monospace, Menlo, Consolas, monospace',
  pixel: '"Geist Pixel", "Geist Mono", ui-monospace, monospace', ...FONTS,
};
function drawScene(ctx, W, H, u, vIdx = versionIdx()) {
  if (!primary()) return;
  ensureCuts(); ensureUpscales();
  const { layout, v, id } = sceneVersion(S.style, vIdx), seed = opt(S.style, 'seed') * 31 + 7;
  const pal = primary().boardPal ?? palette(), acc = S.accent ? rgb(S.accent) : accentOf(pal);
  const board = opt(S.style, 'colours') === 'board';
  // Every word and number a layout draws goes through t(label, default) or list(label, defaults), so it
  // can be changed on the page. Changes are kept per style and version; the preview lists the boxes.
  const said = S.texts?.[S.style]?.[id] ?? {}, fields = ctx.canvas === view ? [] : null;
  const field = (key, def, list) => { if (fields && !fields.some((f) => f.key === key)) fields.push({ key, def, list }); };
  const a = {
    ctx, W, H, u, wide: W >= H, phone: H > W, v, pal, accent: acc,
    t: (key, def = '') => { const d = String(def ?? ''); field(key, d, false); return said[key] ?? d; },
    list: (key, defs = []) => {
      const d = defs.map(String).join('\n'); field(key, d, true);
      const items = (said[key] ?? d).split('\n').map((x) => x.trim()).filter(Boolean);
      return items.length ? items : [''];
    },
    title: S.title.trim(), sub: S.subtitle.trim(), opt: (k) => opt(S.style, k), dense: opt(S.style, 'amount') / 0.6,
    cols: (list) => (board ? recolour(list, pal, acc) : list.map((c) => (typeof c === 'string' ? rgb(c) : c))),
    boardCols: (n) => boardColours(pal, acc, n), fonts: sceneFonts, img: IMG,
    blurLayer: (fn, amount, alpha = 1) => { // draw at quarter size, then blur up: cheap soft focus
      const q = 0.25, c = canvas(W * q, H * q), x = c.getContext('2d');
      x.scale(q, q); fn(x);
      ctx.save(); ctx.globalAlpha = alpha; if (FILTER_OK) ctx.filter = `blur(${amount * Math.max(W, H)}px)`;
      ctx.drawImage(c, 0, 0, W, H); ctx.restore();
    },
    blurBehind: (b, amount, radius = 0) => { // frosted glass: the picture so far, blurred, inside a box
      const q = 0.25, c = canvas(W * q, H * q), x = c.getContext('2d');
      if (FILTER_OK) x.filter = `blur(${amount * Math.max(W, H) * q}px)`;
      x.drawImage(ctx.canvas, 0, 0, c.width, c.height);
      ctx.save(); roundRect(ctx, b.x, b.y, b.w, b.h, radius); ctx.clip(); ctx.drawImage(c, 0, 0, W, H); ctx.restore();
    },
    bloom: (amount) => { // glow: a blurred copy of the picture, screened back over it
      const c = canvas(W / 8, H / 8), x = c.getContext('2d');
      if (FILTER_OK) x.filter = `blur(${Math.max(2, W / 400)}px)`;
      x.drawImage(ctx.canvas, 0, 0, c.width, c.height);
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = amount; ctx.drawImage(c, 0, 0, W, H); ctx.restore();
    },
  };
  a.r = rng(seed);
  a.frame = layout.frame?.(a) ?? {};
  const pl = placements(W, H, a.frame.board, placeKey(S.style, id, W, H), v.tilt ?? 0);
  if (ctx.canvas === view) lastPl = pl;
  a.boxes = pl.map((b) => b.box);
  a.kb = pl.reduce((k, b) => {
    const x0 = Math.min(k.x, b.box.x), y0 = Math.min(k.y, b.box.y);
    return { x: x0, y: y0, w: Math.max(k.x + k.w, b.box.x + b.box.w) - x0, h: Math.max(k.y + k.h, b.box.y + b.box.h) - y0 };
  }, { ...pl[0].box });
  a.boards = (fx) => drawBoards(ctx, W, H, pl, fx);
  a.r = rng(seed + 1);
  ctx.save(); layout.draw(a); ctx.restore();
  if (fields) { sceneFields = { style: S.style, id, fields }; syncSceneText(); }
}

// Small previews of each version on the current screen shape and photos.
const thumbs = debounce(() => {
  const cs = $('styleOpts').querySelectorAll('canvas');
  if (!cs.length || !primary()) return;
  const { w, h } = size(), k = h > w ? 85 / w : Math.min(150 / w, 84 / h);
  const keepHits = hits;
  for (const c of cs) {
    c.width = Math.round(w * k * 2); c.height = Math.round(h * k * 2);
    const x = c.getContext('2d'), W = c.width, H = c.height;
    x.fillStyle = '#16171a'; x.fillRect(0, 0, W, H);
    try { drawScene(x, W, H, Math.min(W, H) / 1000, Number(c.dataset.v)); } catch (e) { console.warn(e); }
  }
  hits = keepHits;
}, 350);

// ---------- page ----------
const view = $('view'), box = $('canvasBox'), stage = box.parentElement;
const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

// This device's own screen: the size the page opens at, until another one is picked.
function ownScreen() {
  const [a, b] = [screen.width, screen.height].map((v) => Math.round(v * devicePixelRatio));
  const [w, h] = PHONE ? [Math.min(a, b), Math.max(a, b)] : [a, b]; // a phone may be on its side
  const listed = PRESETS.find((p) => !!p.phone === PHONE && Math.abs(p.w - w) < w * 0.01 && Math.abs(p.h - h) < h * 0.01);
  if (listed || !PHONE) return listed;
  const own = { group: 'Phone', id: 'own', label: `This phone · ${w} × ${h}`, w, h, phone: true };
  PRESETS.splice(PRESETS.findIndex((p) => p.phone), 0, own);
  return own;
}
const own = ownScreen();
if (own && !S.sized && S.preset === DEFAULTS.preset) setSize(own.id);

function size() {
  if (S.preset === 'custom') return { w: clamp(Math.round(S.cw) || 1920, 320, 8000), h: clamp(Math.round(S.ch) || 1080, 320, 8000), phone: S.ch > S.cw };
  return PRESETS.find((p) => p.id === S.preset) ?? own ?? PRESETS[0];
}
function setSize(id) {
  const before = size();
  S.preset = id;
  if (id === 'custom') { S.cw = before.w; S.ch = before.h; }
  // moving between a wide screen and a phone: a fresh focus point suits the new crop better
  if (!!before.phone !== !!size().phone) photos.forEach((p) => { p.zoom = 1; });
  if (size().phone && S.textPos === 'bl') S.textPos = 'bc';
}

// The picture as big as it goes, between the buttons on it or below them. Small screens try the buttons in columns and in a row.
const sizeBox = stage.querySelector('.wp-on.size'), fileBox = stage.querySelector('.wp-on.file');
const compact = matchMedia('(max-width: 1279px), (max-height: 600px) and (orientation: landscape)'); // as in wallpaper.css
function fitView() {
  const { w, h, phone } = size(), W = box.clientWidth, H = box.clientHeight;
  box.style.paddingTop = '';
  const cs = getComputedStyle(box), [top, side, foot] = [cs.paddingTop, cs.paddingLeft, cs.paddingBottom].map(parseFloat);
  const at = (t, inset) => ({ t, rows: stage.classList.contains('rows'), k: Math.max(0.01, Math.min((W - 2 * inset) / w, (H - t - foot) / h)) });
  let best = null;
  for (const rows of [false, true]) {
    stage.classList.toggle('rows', rows);
    const left = sizeBox.offsetLeft + sizeBox.offsetWidth, right = fileBox.offsetLeft;
    if (left + 8 > right) continue; // they'd run into each other
    const under = Math.max(...[sizeBox, fileBox].map((b) => b.offsetTop + b.offsetHeight)) + 10;
    for (const c of [at(top, Math.max(side, left + 8, W - right + 8)), at(Math.max(top, under), side)]) if (c.k > (best?.k ?? 0) * 1.01) best = c;
  }
  best ??= at(top, side);
  stage.classList.toggle('rows', best.rows);
  box.style.paddingTop = `${best.t}px`;
  view.style.width = `${Math.round(w * best.k)}px`; view.style.height = `${Math.round(h * best.k)}px`;
  view.classList.toggle('phone', !!phone);
  draw();
}

let queued = false;
function draw() {
  if (queued) return; queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const { w, h } = size(), q = Math.min(1, ((view.offsetWidth / w) * devicePixelRatio) || 1);
    const W = Math.max(1, Math.round(w * q)), H = Math.max(1, Math.round(h * q));
    if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
    render(view, W, H, true);
  });
}

function refreshPhotos() {
  let n = 0;
  const again = (fn) => () => { fn(); persistPhotos(); refreshPhotos(); };
  redraw(() => $('thumbs').replaceChildren(...photos.map((p, i) => el('li', { class: p.on && 'on' },
    choice(`photo-${p.id}`, p.on, 'pick', again(() => { p.on = !p.on; }), el('img', { src: p.url, alt: p.name, title: p.on ? 'Leave out' : 'Use' })),
    p.on && el('span', { class: 'n', 'aria-hidden': 'true' }, String(++n)),
    el('button', { type: 'button', class: 'x', 'aria-label': `Remove ${p.name}`, title: 'Remove', onclick: again(() => { photos.splice(i, 1); dbDel(p.id); URL.revokeObjectURL(p.url); }) }, '×'),
    i > 0 && el('button', { type: 'button', class: 'first', title: 'Move to the front', onclick: again(() => { photos.splice(i, 1); photos.unshift(p); p.on = true; }) }, 'First')))));
  $('thumbNote').hidden = photos.length < 2;
  $('drop').hidden = !!primary();
  $('dropSay').hidden = photos.length > 0; $('dropOff').hidden = !photos.length;
  $('hint').hidden = $('download').disabled = $('share').disabled = !primary();
  refreshPalette(); showStatus();
  draw(); thumbs();
}

function refreshPalette() {
  const swatch = (id, title, background, pick) => {
    const b = choice(`accent-${id ?? 'auto'}`, S.accent === id, '', () => { S.accent = pick; changed(); refreshPalette(); });
    b.title = title; b.setAttribute('aria-label', title); b.style.background = background;
    return b;
  };
  redraw(() => $('palette').replaceChildren(
    swatch(null, 'Automatic accent', `linear-gradient(135deg, ${hex(S.accent ? accentOf(palette()) : accent())} 50%, transparent 50%)`, null),
    ...palette().map((c) => swatch(hex(c), `Use ${hex(c)} as the accent`, hex(c), hex(c)))));
}

const openTab = () => showTab(photos.length ? S.tab ?? 'paneStyle' : 'panePhotos'); // the settings start with the photos while there are none
function changed() { save(); draw(); if (isScene()) thumbs(); }

// ---------- the words in the current scene version ----------
let sceneFields = null, sceneTextKey = '';
function syncSceneText() {
  const box2 = $('sceneText'), f = sceneFields;
  const show = isScene() && !!primary() && !!f?.fields.length && f.style === S.style;
  box2.hidden = !show;
  if (!show) { sceneTextKey = ''; return; }
  const store = () => (((S.texts ??= {})[f.style] ??= {})[f.id] ??= {});
  const said = S.texts?.[f.style]?.[f.id] ?? {};
  const key = `${f.style}:${f.id}:${f.fields.map((x) => x.key).join('|')}`;
  if (key !== sceneTextKey) { // a different version or set of words: build the boxes again
    sceneTextKey = key; box2.textContent = '';
    const head = document.createElement('div'); head.className = 'wp-line';
    const h = document.createElement('h2'); h.className = 'pg-lab'; h.textContent = 'Words in this version';
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'pg-link'; reset.textContent = 'Reset';
    reset.title = 'Put back all the original words of this version';
    reset.onclick = () => { if (S.texts?.[f.style]) delete S.texts[f.style][f.id]; sceneTextKey = ''; changed(); };
    head.append(h, reset); box2.append(head);
    for (const fd of f.fields) {
      const row = document.createElement('label'); row.className = 'st-field'; row.dataset.key = fd.key;
      const lab = document.createElement('span'); lab.textContent = fd.key;
      const long = fd.list || fd.def.length > 34 || fd.def.includes('\n');
      const el = document.createElement(long ? 'textarea' : 'input');
      if (long) el.rows = fd.list ? Math.min(8, Math.max(2, fd.def.split('\n').length)) : 2; else el.type = 'text';
      el.autocomplete = 'off'; el.spellcheck = false;
      if (fd.list) el.placeholder = 'One per line';
      const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'st-undo'; undo.textContent = '↺';
      undo.title = 'Put back the original'; undo.setAttribute('aria-label', `Put back the original ${fd.key}`);
      el.oninput = () => {
        const cur = sceneFields?.fields.find((x) => x.key === fd.key)?.def ?? fd.def;
        if (el.value === cur) delete store()[fd.key]; else store()[fd.key] = el.value;
        changed();
      };
      undo.onclick = (e) => { e.preventDefault(); delete store()[fd.key]; changed(); };
      row.append(lab, el, undo); box2.append(row);
    }
  }
  for (const row of box2.querySelectorAll('.st-field')) { // fill in the current words (defaults can follow the title)
    const fd = f.fields.find((x) => x.key === row.dataset.key), el = row.querySelector('input, textarea');
    const changedHere = fd.key in said;
    if (document.activeElement !== el) el.value = changedHere ? said[fd.key] : fd.def;
    row.classList.toggle('changed', changedHere);
    row.querySelector('.st-undo').hidden = !changedHere;
  }
}

// The styles: scenes as cards, photo styles as buttons. The one in use has its options under its group.
const SHORT = { noir: 'Neo noir', individual: 'Individualism', bento: 'Bento' }; // names that don't fit on a card
function buildStyles() {
  for (const [id, st] of Object.entries(STYLES)) {
    const pick = () => { S.style = id; syncStyles(); buildStyleOpts(); changed(); };
    if (st.scene) {
      const b = choice(id, false, 'wp-card', pick);
      b.innerHTML = `<svg viewBox="0 0 64 30" aria-hidden="true">${SCENES[id].icon}</svg><span>${SHORT[id] ?? st.name}</span>`;
      b.title = st.name;
      $('scenes').append(b);
    } else $('plain').append(choice(id, false, 'pg-chip', pick, st.name));
  }
  syncStyles();
}
function syncStyles() {
  for (const b of document.querySelectorAll('#scenes button, #plain button')) b.setAttribute('aria-pressed', String(b.dataset.pick === S.style));
  $(isScene() ? 'scenes' : 'plain').after($('styleOpts'));
  for (const e of document.querySelectorAll('.overlay-only')) e.hidden = isScene();
  for (const e of document.querySelectorAll('.scene-only')) e.hidden = !isScene();
  $('sceneNote').hidden = !isScene();
  syncSceneText();
  $('hint').textContent = isScene() ? 'Drag the board to move it, a corner to resize it, the round handle to turn it' : 'Drag the picture to move it, scroll to zoom';
  showStatus();
}
function buildStyleOpts() {
  const rows = STYLES[S.style].opts.map((o) => {
    const v = opt(S.style, o.k), set = (to) => { (S.opts[S.style] ??= {})[o.k] = to; changed(); };
    if (o.type === 'button') return el('button', { type: 'button', class: 'pg-chip', onclick: () => set((opt(S.style, o.k) || 1) + 1) }, o.text);
    const input = o.type === 'range' ? el('input', { type: 'range', min: o.min, max: o.max, step: o.step, value: v, oninput: () => set(Number(input.value)) })
      : o.type === 'select' ? el('select', { onchange: () => set(input.value) }, o.options.map(([id, name]) => el('option', { value: id, selected: id === v }, name)))
        : el('input', { type: 'checkbox', checked: !!v, onchange: () => set(input.checked) });
    return el('label', { class: 'row' }, el('span', {}, o.label), input);
  });
  const colours = STYLES[S.style].opts.findIndex((o) => o.k === 'colours'); // a scene's colours go with the other colours
  $('colourOpts').replaceChildren(...(colours < 0 ? [] : rows.splice(colours, 1)));
  redraw(() => $('styleOpts').replaceChildren(...(isScene() && versionList().length ? versionCards() : []), ...rows));
  thumbs();
}
// The versions of a scene in the chosen monthly edition, each with a small picture of it.
function versionCards() {
  const month = editions.list.length > 1
    ? el('select', { 'aria-label': 'Edition', 'data-pick': 'edition', onchange: (e) => { const id = e.target.value; S.edition = id === editions.latest ? null : id; save(); loadEdition(id); } },
      editions.list.map((e) => el('option', { value: e.id, selected: e.id === edition?.edition }, e.title)))
    : el('span', { class: 'pg-sub' }, editions.list[0]?.title);
  const { w, h } = size(), cards = el('div', { class: `wp-cards v${h > w ? ' tall' : ''}`, role: 'group', 'aria-label': 'Version' });
  cards.append(...versionList().map((v, i) => {
    const b = choice(`version-${i}`, i === versionIdx(), 'wp-card', () => {
      (S.versions ??= {})[S.style] = i;
      for (const o of cards.children) o.setAttribute('aria-pressed', String(o === b));
      changed();
    }, el('canvas', { 'data-v': i, width: 170, height: h > w ? 170 : Math.round((170 * h) / w) }), el('span', {}, v.name));
    b.title = v.blurb ?? v.name;
    return b;
  }));
  return [el('div', { class: 'wp-line' }, el('h2', { class: 'pg-lab' }, 'Version'), month), cards];
}

let showTab = null;
function bindControls() {
  $('cutRetry').onclick = () => { for (const p of photos) p.cutFailed = null; draw(); };
  $('cutByHand').onclick = () => fixOutline(used().find((p) => p.cutFailed && !p.cutting));
  $('fixOutline').onclick = () => fixOutline(lastPl.find((b) => b.p.id === selected)?.p ?? primary()); // the board with the handles
  const sel = $('preset');
  let group;
  for (const p of PRESETS) {
    if (p.group !== group?.label) { group = document.createElement('optgroup'); group.label = p.group; sel.append(group); }
    group.append(new Option(p.label, p.id, false, p.id === S.preset));
  }
  const syncSize = () => {
    const s = size(), custom = S.preset === 'custom';
    $('custom').hidden = !custom;
    $('cw').value = S.cw; $('ch').value = S.ch;
    $('sizeName').textContent = custom ? 'Custom size' : s.label; $('sizeKind').textContent = custom ? 'Custom' : s.group;
    $('sizeLabel').textContent = custom ? '' : `${s.w} × ${s.h}`;
    $('guides').closest('label').hidden = !s.phone;
    $('textPos').value = S.textPos;
    $('styleOpts').querySelector('.wp-cards.v')?.classList.toggle('tall', s.h > s.w);
    fitView();
  };
  sel.onchange = () => { setSize(sel.value); S.sized = true; syncSize(); changed(); persistPhotos(); };
  for (const id of ['cw', 'ch']) $(id).oninput = () => { S[id] = Number($(id).value); syncSize(); changed(); };
  syncSize();
  const watch = new ResizeObserver(() => requestAnimationFrame(fitView)); // the window, or the buttons, changed size
  for (const e of [stage, sizeBox, fileBox]) watch.observe(e);
  const foot = stage.querySelector('.wp-on.foot'), place = () => (compact.matches ? sizeBox : foot).append($('fixOutline')); // under the picture, or with the other buttons
  compact.addEventListener('change', place); place();

  showTab = tabs($('tabs'), (id) => { S.tab = id; save(); showTab(id); });
  const showFormat = () => { $('formatName').textContent = $('format').selectedOptions[0].textContent; };
  $('format').value = S.format; $('format').onchange = () => { S.format = $('format').value; save(); showFormat(); };
  showFormat();

  $('guides').checked = S.guides; $('guides').onchange = () => { S.guides = $('guides').checked; changed(); };
  $('upscale').checked = S.upscale; $('upscale').onchange = () => { S.upscale = $('upscale').checked; changed(); };
  const simple = { grade: 'value', vignette: 'value', grain: 'value', title: 'value', subtitle: 'value', font: 'value', textPos: 'value', textSize: 'value', duoA: 'value', duoB: 'value' };
  for (const [id, prop] of Object.entries(simple)) {
    const el = $(id); el[prop] = S[id];
    el.addEventListener('input', () => {
      S[id] = el.type === 'range' ? Number(el.value) : el.value;
      $('duoRow').hidden = S.grade !== 'duotone';
      changed();
    });
  }
  $('duoRow').hidden = S.grade !== 'duotone';
  $('grade').addEventListener('change', () => { // seed the duotone from the photo the first time
    if (S.grade === 'duotone' && primary()) { S.duoA = hex(shade(darkest(), -0.4)); S.duoB = hex(shade(accent(), 0.35)); $('duoA').value = S.duoA; $('duoB').value = S.duoB; changed(); }
  });
  const tc = $('textColor');
  const syncTc = () => { for (const b of tc.children) b.setAttribute('aria-pressed', String(b.dataset.v === S.textColor)); };
  for (const b of tc.children) b.onclick = () => { S.textColor = b.dataset.v; syncTc(); changed(); };
  syncTc();

  $('reset').onclick = () => {
    const { preset, sized, cw, ch, title, subtitle, upscale, texts, format, tab } = S;
    const keep = { preset, sized, cw, ch, title, subtitle, upscale, texts, format, tab };
    S = { ...structuredClone(DEFAULTS), ...keep };
    photos.forEach((p) => { p.fx = 0.5; p.fy = 0.5; p.zoom = 1; p.places = {}; p.turn = undefined; });
    for (const [id, prop] of Object.entries(simple)) $(id)[prop] = S[id];
    $('duoRow').hidden = true; syncTc(); syncStyles(); buildStyleOpts(); refreshPalette(); persistPhotos(); changed();
  };

  for (const input of document.querySelectorAll('[data-add]')) input.onchange = () => { addFiles(input.files); input.value = ''; };
  $('samples').onclick = async () => {
    for (const [f, n] of [['pangea-glacier.jpg', 'Pangea, Glacier'], ['constellation-lilac.jpg', 'Constellation, lilac'], ['neo65-black.jpg', 'Neo65, black']]) {
      try { const b = await (await fetch(`src/img/wallpaper-samples/${f}`)).blob(); const p = await addPhoto(b, n, { on: !photos.length }); dbPut(p); } catch { /* sample missing */ } // the first in use, the others there to tap
    }
    refreshPhotos(); openTab();
  };

  // drop and paste
  for (const ev of ['dragenter', 'dragover']) box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) box.addEventListener(ev, () => box.classList.remove('over'));
  box.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files); });
  document.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) addFiles(f); });

  // an iPhone or iPad saves a picture to its photos from the share sheet; elsewhere sharing has its own button
  const shares = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] });
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('download').onclick = () => exportImage($('download'), shares && apple);
  $('share').hidden = !shares || apple;
  $('share').onclick = () => exportImage($('share'), true);
}

// ---------- drag to move, wheel or pinch to zoom ----------
function hitAt(px, py) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    let x = px, y = py;
    if (h.cx !== undefined) { const c = Math.cos(-h.rot), s = Math.sin(-h.rot), dx = px - h.cx, dy = py - h.cy; x = dx * c - dy * s; y = dx * s + dy * c; }
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}
function bindDrag() {
  const pts = new Map(); let target = null, pinch = 0;
  const toCanvas = (e) => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]; };
  view.addEventListener('pointerdown', (e) => {
    const [x, y] = toCanvas(e);
    if (!pts.size) {
      const hd = isScene() ? handleAt(x, y) : null;
      if (hd) { // grab a handle: scale from the board's centre, or turn around it
        const p = hd.b.p, pp = placeOf(p, hd.b);
        target = { kind: hd.kind, p, pp, cx: hd.b.cx, cy: hd.b.cy, d0: Math.hypot(x - hd.b.cx, y - hd.b.cy), s0: pp.s, a0: Math.atan2(y - hd.b.cy, x - hd.b.cx), r0: turnOf(p) };
      } else {
        target = hitAt(x, y);
        if (isScene()) { selected = target?.kind === 'place' ? target.p.id : null; draw(); }
      }
    }
    pts.set(e.pointerId, [x, y]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    if (target) { view.setPointerCapture(e.pointerId); view.classList.add('dragging'); }
  });
  view.addEventListener('pointermove', (e) => {
    if (!target && e.pointerType === 'mouse' && isScene()) { // show what a press would grab
      const [x, y] = toCanvas(e), hd = handleAt(x, y), h = hd ? null : hitAt(x, y);
      view.style.cursor = hd ? (hd.kind === 'rotate' ? 'alias' : 'nwse-resize') : h ? 'grab' : 'default';
    }
    if (!target || !pts.has(e.pointerId)) return;
    const [x, y] = toCanvas(e), [lx, ly] = pts.get(e.pointerId);
    pts.set(e.pointerId, [x, y]);
    const p = target.p;
    if (target.kind === 'corner') { target.pp.s = clamp(target.s0 * Math.hypot(x - target.cx, y - target.cy) / Math.max(1, target.d0), 0.1, 5); draw(); return; }
    if (target.kind === 'rotate') {
      let r = target.r0 + ((Math.atan2(y - target.cy, x - target.cx) - target.a0) * 180) / Math.PI;
      if (!e.shiftKey) { const snap = Math.round(r / 15) * 15; if (Math.abs(r - snap) < 3) r = snap; } // gentle snap to 15°
      p.turn = ((r + 540) % 360) - 180; draw(); return;
    }
    if (target.kind === 'place') { // a cut-out board: move it, pinch to resize
      const pp = placeOf(p, target);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) pp.s = clamp(pp.s * d / pinch, 0.15, 4);
        pinch = d;
      } else { pp.x += (x - lx) / view.width; pp.y += (y - ly) / view.height; }
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) p.zoom = clamp(p.zoom * d / pinch, 1, 5);
      pinch = d;
    } else {
      const s = Math.max(target.w / p.w, target.h / p.h) * p.zoom, sw = target.w / s, sh = target.h / s;
      if (p.w - sw > 0.5) p.fx = clamp(p.fx - (x - lx) / s / (p.w - sw), 0, 1);
      if (p.h - sh > 0.5) p.fy = clamp(p.fy - (y - ly) / s / (p.h - sh), 0, 1);
    }
    draw();
  });
  const end = (e) => { pts.delete(e.pointerId); if (!pts.size) { if (target) persistPhotos(); target = null; view.classList.remove('dragging'); } pinch = 0; };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  view.addEventListener('wheel', (e) => {
    const [x, y] = toCanvas(e), h = hitAt(x, y); if (!h) return;
    e.preventDefault();
    if (h.kind === 'place') {
      const p = h.p, pp = placeOf(p, h);
      selected = p.id;
      if (e.shiftKey) p.turn = clamp(turnOf(p) + Math.sign(e.deltaY || e.deltaX) * 2, -180, 180); // shift + scroll tilts
      else pp.s = clamp(pp.s * Math.exp(-e.deltaY * 0.0015), 0.15, 4);
    } else h.p.zoom = clamp(h.p.zoom * Math.exp(-e.deltaY * 0.0015), 1, 5);
    draw(); persistPhotos();
  }, { passive: false });
}

// ---------- export ----------
async function exportImage(btn, share) {
  const { w, h } = size(), label = [...btn.childNodes];
  btn.replaceChildren('Making…'); btn.disabled = true;
  await new Promise((r) => setTimeout(r, 30));
  try {
    const c = canvas(w, h);
    render(c, w, h, false);
    draw(); // put the preview's hit areas back
    const type = S.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((r) => c.toBlob(r, type, 0.93));
    const name = `mkplanner-${S.style}-${w}x${h}.${type === 'image/png' ? 'png' : 'jpg'}`;
    if (share) {
      try { await navigator.share({ files: [new File([blob], name, { type })], title: 'Wallpaper' }); return; } catch (e) { if (e.name === 'AbortError') return; } // closed without sharing, or else it isn't allowed here: download it
    }
    const a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } finally { btn.replaceChildren(...label); btn.disabled = false; }
}

// ---------- start ----------
bindControls(); buildStyles(); buildStyleOpts(); bindDrag();
preloadScenes().then(() => { draw(); thumbs(); });
loadSceneFonts().then(() => { draw(); thumbs(); });
loadEditions().finally(() => requestAnimationFrame(() => document.querySelector('.filling')?.classList.remove('filling'))); // once the first draw has sized the preview
Promise.all(['Geist', 'Geist Mono', 'Geist Pixel'].map((f) => document.fonts.load(`20px "${f}"`).catch(() => {}))).then(draw);
try { const f = new FontFace('OpenCherry', 'url(fonts/OpenCherry-Regular.otf)'); document.fonts.add(f); f.load().then(draw, () => {}); } catch { /* no FontFace */ }
for (const r of (await dbAll()).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
  try { await addPhoto(r.blob, r.name, r); } catch { dbDel(r.id); }
}
refreshPhotos(); openTab();
window.__wp = { get S() { return S; }, handles: () => { const h = handleSpots(); return h && { corners: h.corners, rotate: h.rotate }; }, photos: () => photos, render, size, addFiles, versions: (st) => versionList(st), fields: () => sceneFields };
