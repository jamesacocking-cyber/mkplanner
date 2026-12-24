// Sprites the way the old shooters made theirs: a little clay model, photographed. Models are balls,
// limbs and blocks in 3D; this lights them and turns them into palette pictures with a dark outline.
// x goes right, y up, z towards the viewer, in pixels, with 0, 0 at the bottom middle.
import { R, hash, ink } from './palette.js';

/** How a surface looks: its ramp, and its shade in the dark and in full light. */
export const mat = (ramp, dark, light, more = {}) => ({ ramp, dark, light, ...more });

const mul = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
const apply = (m, [x, y, z]) => m.map((r) => r[0] * x + r[1] * y + r[2] * z);
const FLAT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Turn about x, then y, then z, in degrees. */
export function turn(x = 0, y = 0, z = 0) {
  const [a, b, c] = [x, y, z].map((d) => d * Math.PI / 180);
  const X = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
  const Y = [[Math.cos(b), 0, Math.sin(b)], [0, 1, 0], [-Math.sin(b), 0, Math.cos(b)]];
  const Z = [[Math.cos(c), -Math.sin(c), 0], [Math.sin(c), Math.cos(c), 0], [0, 0, 1]];
  return mul(Z, mul(Y, X));
}

export const ball = (at, size, m, rot) => ({ kind: 'ball', at, size: typeof size === 'number' ? [size, size, size] : size, m, rot });
/** A block of half-sizes `half`; `taper` shrinks its top, which makes a keycap. */
export const block = (at, half, m, rot, taper = 1) => ({ kind: 'block', at, half, m, rot, taper });
/** A rounded rod from a to b, r1 thick at a and r2 at b. */
export function limb(a, b, r1, r2, m) {
  const long = Math.hypot(...a.map((v, i) => v - b[i]));
  const n = Math.max(1, Math.ceil(long / Math.max(0.7, Math.min(r1, r2) * 0.5)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return ball(a.map((v, j) => v + (b[j] - v) * t), r1 + (r2 - r1) * t, m);
  });
}

const LIGHT = [-0.42, 0.66, 0.62];
const NONE = -1e9; // depth where there's no model

/** Photograph a model, turned by `view` and then raised `lift` pixels. Returns { w, h, data } with data in palette indices. */
export function sculpt(w, h, parts, { view = FLAT, outline = true, lift = 0 } = {}) {
  const depth = new Float32Array(w * h).fill(NONE);
  const shade = new Float32Array(w * h);
  const ramp = new Uint8Array(w * h);
  const glow = new Uint8Array(w * h);
  const plot = (px, py, z, nx, ny, nz, m) => {
    const i = py * w + px;
    if (z <= depth[i]) return;
    depth[i] = z;
    let lit = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    lit = lit * 0.85 + 0.15 * Math.max(0, nz);
    if (m.shiny && lit > 0.88) lit += (lit - 0.88) * 4;
    if (m.rough) lit += (hash(px, py, 77) - 0.5) * m.rough;
    ramp[i] = m.ramp;
    shade[i] = m.dark + (m.light - m.dark) * lit;
    glow[i] = m.ramp === R.HOT || m.ramp === R.GLOW ? 1 : 0;
  };

  for (const p of parts.flat(3)) {
    const c = apply(view, p.at);
    c[1] += lift;
    const rot = mul(view, p.rot ?? FLAT);
    const reach = p.kind === 'ball' ? Math.max(...p.size) : Math.hypot(...p.half);
    const x0 = Math.max(0, Math.floor(w / 2 + c[0] - reach)), x1 = Math.min(w - 1, Math.ceil(w / 2 + c[0] + reach));
    const y0 = Math.max(0, Math.floor(h - c[1] - reach)), y1 = Math.min(h - 1, Math.ceil(h - c[1] + reach));
    const planes = p.kind === 'block' ? blockPlanes(p, rot) : null;
    const [rx, ry, rz] = p.size ?? [];
    // most are upright, or round so that it makes no difference, which is far quicker to work out
    const upright = !planes && ((view === FLAT && !p.rot) || (rx === ry && ry === rz));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const x = px + 0.5 - w / 2 - c[0], y = h - py - 0.5 - c[1];
      if (upright) {
        const inside = 1 - (x / rx) ** 2 - (y / ry) ** 2;
        if (inside < 0) continue;
        const z = Math.sqrt(inside) * rz;
        if (c[2] + z <= depth[py * w + px]) continue;
        const nx = x / (rx * rx), ny = y / (ry * ry), nz = z / (rz * rz);
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        plot(px, py, c[2] + z, nx / len, ny / len, nz / len, p.m);
      } else if (planes) {
        let near = 1e9, far = -1e9, front = null;
        for (const s of planes) {
          const rest = s.d - s.n[0] * x - s.n[1] * y;
          if (Math.abs(s.n[2]) < 1e-6) {
            if (rest < 0) { near = -1e9; break; }
          } else if (s.n[2] < 0) far = Math.max(far, rest / s.n[2]);
          else if (rest / s.n[2] < near) { near = rest / s.n[2]; front = s.n; }
        }
        if (front && near >= far) plot(px, py, c[2] + near, ...front, p.m);
      } else {
        // the ball in its own frame: a point k is (k turned back) / size, and inside when that's under 1 long
        const own = (k) => [0, 1, 2].map((j) => (rot[0][j] * k[0] + rot[1][j] * k[1] + rot[2][j] * k[2]) / p.size[j]);
        const o = own([x, y, 0]), d = own([0, 0, 1]);
        const a = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], e = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1;
        const root = b * b - a * e;
        if (root < 0) continue;
        const z = (-b + Math.sqrt(root)) / a;
        const n = apply(rot, o.map((v, j) => (v + d[j] * z) / p.size[j]));
        const len = Math.hypot(...n);
        plot(px, py, c[2] + z, n[0] / len, n[1] / len, n[2] / len, p.m);
      }
    }
  }

  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const here = depth[i];
    if (here === NONE) continue;
    let level = shade[i];
    if (outline && !glow[i]) {
      const left = x ? depth[i - 1] : NONE, right = x < w - 1 ? depth[i + 1] : NONE;
      const above = y ? depth[i - w] : NONE, below = y < h - 1 ? depth[i + w] : NONE;
      const step = Math.max(left, right, above, below) - here;
      if (Math.min(left, right, above, below) === NONE) level *= 0.35;
      else if (step > 3) level -= Math.min(5, step * 0.7); // tucked behind something
    }
    data[i] = ink(ramp[i], level, x, y);
  }
  return { w, h, data };
}

function blockPlanes({ half: [hx, hy, hz], taper }, rot) {
  const lean = (h) => h * (1 - taper) / (2 * hy);
  const side = (n, d) => { const l = Math.hypot(...n); return { n: apply(rot, n.map((v) => v / l)), d: d / l }; };
  const mx = hx * (1 + taper) / 2, mz = hz * (1 + taper) / 2; // half-size at mid height
  return [
    side([0, 1, 0], hy), side([0, -1, 0], hy), side([1, lean(hx), 0], mx), side([-1, lean(hx), 0], mx), side([0, lean(hz), 1], mz), side([0, lean(hz), -1], mz),
  ];
}

/** A picture falling apart: squashed towards the floor with bits missing. k from 0 to 1. */
export function crumble({ w, h, data }, k, seed = 0) {
  const out = new Uint8Array(w * h);
  const tall = 1 - k * 0.72, wide = 1 + k * 0.25;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.floor((x - w / 2) / wide + w / 2), sy = Math.floor(h - (h - y) / tall);
    if (sy < 0 || sx < 0 || sx >= w) continue;
    if (hash(sx >> 1, sy >> 1, seed) < k * 0.85) continue;
    out[y * w + x] = data[sy * w + sx];
  }
  return { w, h, data: out };
}
