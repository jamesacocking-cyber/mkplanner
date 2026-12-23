// The last step of a cut-out: from the board's rough outline (src/cutout-mask.js) to the photo's own pixels
// with a clean, sharp edge. It works like a designer's deep etch: draw a path around the board, pull it onto
// the real edge in the photo, and cut along it. Plain arrays only; used by src/cutout-worker.js.
import { boxBlur, clamp, distanceTo, over, resizeMap, shrink } from './cutout-tools.js';

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// Where the edge runs, as a map that crosses 0.5 on it. The outline says what belongs to the board, the looks
// say where its edge is: the average of all that agree with the outline there. A look that lost a space bar or
// took the desk mat for the case doesn't count around that spot, and if none is left, the outline itself does.
function edgeMap(body, gw, gh, looks, w, h) {
  const n = w * h, on = over(resizeMap(boxBlur(body, gw, gh, 1), gw, gh, w, h)), toOut = distanceTo(on, 0, w, h), toIn = distanceTo(on, 1, w, h);
  const deep = Float32Array.from(on, (v, i) => (v ? Math.min(99, toOut[i]) - 0.5 : 0.5 - Math.min(99, toIn[i]))); // how far inside (+) or outside (−)
  const edge = new Float32Array(n), sum = new Float32Array(n);
  for (const { data, size } of looks) {
    const l = resizeMap(data, size, size, w, h), off = new Uint8Array(n); let any = false;
    for (let i = 0; i < n; i++) if ((l[i] > 0.5) !== (deep[i] > 0) && Math.abs(deep[i]) > 2.4) { off[i] = 1; any = true; }
    const far = any ? distanceTo(off, 1, w, h) : null;
    for (let i = 0; i < n; i++) { const t = (far ? smooth((far[i] - 3) / 6) : 1) * (size / 1024); edge[i] += t * l[i]; sum[i] += t; }
  }
  for (let i = 0; i < n; i++) {
    const t = Math.min(1, sum[i] * 4), own = smooth(0.5 + deep[i] / 3);
    edge[i] = deep[i] > 4.5 ? 1 : deep[i] < -4.5 ? 0 : t ? own + (edge[i] / sum[i] - own) * t : own;
  }
  return edge;
}

// The closed paths along which a map crosses 0.5, with the board on the right-hand side. Points are in pixels
// ([0,0] is the picture's corner), and a board that runs off the photo gets a path along the photo's edge.
export function paths(map, w, h) {
  const W = w + 2, H = h + 2, v = new Float32Array(W * H), next = new Int32Array(W * H * 2).fill(-1), out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[(y + 1) * W + x + 1] = map[y * w + x];
  const TURN = [[], ['tl'], ['rt'], ['rl'], ['br'], ['tl', 'br'], ['bt'], ['bl'], ['lb'], ['tb'], ['rt', 'lb'], ['rb'], ['lr'], ['tr'], ['lt'], []];
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, code = (v[a] > 0.5) | ((v[a + 1] > 0.5) << 1) | ((v[a + W + 1] > 0.5) << 2) | ((v[a + W] > 0.5) << 3);
    if (code === 0 || code === 15) continue;
    const id = { t: a * 2, r: (a + 1) * 2 + 1, b: (a + W) * 2, l: a * 2 + 1 };
    for (const [from, to] of TURN[code]) next[id[from]] = id[to];
  }
  for (let s = 0; s < next.length; s++) {
    if (next[s] < 0) continue;
    const p = [];
    for (let e = s; next[e] >= 0;) {
      const a = e >> 1, b = e & 1 ? a + W : a + 1, t = (0.5 - v[a]) / (v[b] - v[a]), x = a % W, y = (a - x) / W;
      p.push([x - 0.5 + (e & 1 ? 0 : t), y - 0.5 + (e & 1 ? t : 0)]);
      const f = next[e]; next[e] = -1; e = f;
    }
    out.push(p);
  }
  const size = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }; // holes come out negative
  const sizes = out.map(size), most = Math.max(0, ...sizes);
  return out.filter((_, i) => sizes[i] > 0.02 * most);
}

function evenly(p) { // the same path with a point every pixel or so
  const len = [0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const n = Math.max(8, Math.round(len.at(-1))), out = [];
  for (let k = 0, i = 0; k < n; k++) {
    const s = (k / n) * len.at(-1); while (len[i + 1] < s) i++;
    const a = p[i], b = p[(i + 1) % p.length], t = (s - len[i]) / Math.max(1e-6, len[i + 1] - len[i]);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// Pull a path onto the nearest clear edge in a photo (RGBA, sx × sy times as big as the path's own scale), at
// most `reach` to either side, as one smooth line: of all ways to run along the path, the one that follows the
// photo's edges best. `step` is how finely it looks, `span` how wide an edge it looks for, and the more `stiff` the
// line, the less it wavers. An edge is clear if it has a share of the strongest one's contrast, or else just a lot of
// it: that's `clear`. With `out` it prefers what's to the left of the path, outside one that runs clockwise. A path
// that already has a point every pixel or so can say how far each of them may move, with `free` (0: stays put).
export function snap(path, photo, sx, sy, W, H, { reach = 7, step = 0.5, span = 1, stiff = 0.12, clear = [0.5, 30], out = 0, free = null } = {}) {
  const p = free ? path : evenly(path), n = p.length, at = (i) => p[((i % n) + n) % n], w = W / sx, h = H / sy;
  const mid = Math.round(reach / step), steps = mid * 2 + 1, wide = Math.max(1, Math.round(span / step));
  const rim = p.map(([x, y], i) => x < 0.75 || y < 0.75 || x > w - 0.75 || y > h - 0.75 || free?.[i] <= 0); // on the photo's own edge: stays put
  const inward = p.map((_, i) => { const a = at(i - 3), b = at(i + 3), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const colour = (x, y, o) => {
    const u = clamp(x * sx - 0.5, 0, W - 1), v = clamp(y * sy - 0.5, 0, H - 1), x0 = Math.floor(u), y0 = Math.floor(v), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), tx = u - x0, ty = v - y0;
    const a = (y0 * W + x0) * 4, b = (y0 * W + x1) * 4, c = (y1 * W + x0) * 4, d = (y1 * W + x1) * 4;
    for (let k = 0; k < 3; k++) o[k] = (photo[a + k] * (1 - tx) + photo[b + k] * tx) * (1 - ty) + (photo[c + k] * (1 - tx) + photo[d + k] * tx) * ty;
  };
  const change = new Float32Array(n * steps * 3), col = Array.from({ length: steps + 2 * wide }, () => [0, 0, 0]); // how the colour changes across the path at each spot
  for (let i = 0; i < n; i++) {
    if (rim[i]) continue;
    for (let d = 0; d < col.length; d++) { const o = (d - wide - mid) * step; colour(p[i][0] + inward[i][0] * o, p[i][1] + inward[i][1] * o, col[d]); }
    for (let d = 0, o = i * steps * 3; d < steps; d++) for (let k = 0; k < 3; k++) change[o++] = col[d + 2 * wide][k] - col[d][k];
  }
  const move = new Float32Array(n), run = (first, count, keep) => { // points first … first + count, may wrap around
    const idx = (k) => (((first + k) % n) + n) % n, best = new Float32Array(count * steps), back = new Int8Array(count * steps), g = new Float32Array(steps), sum = new Float32Array(steps * 3);
    for (let k = 0; k < count; k++) {
      let top = 0, m = 0; sum.fill(0); // a real edge changes the same way all along the path, grain and dust don't
      for (let e = Math.max(0, k - 4); e <= Math.min(count - 1, k + 4); e++, m++) for (let d = 0, o = idx(e) * steps * 3; d < sum.length; d++) sum[d] += change[o + d];
      for (let d = 0; d < steps; d++) { g[d] = Math.hypot(sum[d * 3], sum[d * 3 + 1], sum[d * 3 + 2]) / m; if (g[d] > top) top = g[d]; }
      const enough = clamp(top * clear[0], 8, clear[1]); // it needn't be the strongest: of the clear ones, the nearest wins
      for (let d = 0; d < steps; d++) {
        let peak = 1e-6; for (let q = Math.max(0, d - wide); q <= Math.min(steps - 1, d + wide); q++) if (g[q] > peak) peak = g[q];
        const off = (d - mid) / mid, here = Math.min(1, g[d] / enough) * (g[d] / peak) ** 2 - 0.5 * off * off - out * off - (free && Math.abs(d - mid) * step > free[idx(k)] ? 9 : 0);
        let b = 0, from = 0;
        if (k) { b = -1e9; for (let t = -1; t <= 1; t++) { const q = d + t; if (q < 0 || q >= steps) continue; const v = best[(k - 1) * steps + q] - (t ? stiff : 0); if (v > b) { b = v; from = t; } } }
        best[k * steps + d] = b + here; back[k * steps + d] = from;
      }
    }
    let d = 0; for (let q = 1; q < steps; q++) if (best[(count - 1) * steps + q] > best[(count - 1) * steps + d]) d = q;
    for (let k = count - 1; k >= 0; k--) { if (keep(k)) move[idx(k)] = (d - mid) * step; d += back[k * steps + d]; }
  };
  const start = rim.indexOf(true);
  if (start < 0) { const extra = Math.min(60, n >> 1); run(-extra, n + 2 * extra, (k) => k >= extra && k < n + extra); }
  else for (let k = 0; k < n;) { // one stretch at a time, between the places where the board runs off the photo
    if (rim[(start + k) % n]) { k++; continue; }
    let c = 0; while (k + c < n && !rim[(start + k + c) % n]) c++;
    run(start + k, c, () => true); k += c;
  }
  return p.map((q, i) => {
    if (rim[i]) return q;
    let s = 0, m = 0; for (let e = -4; e <= 4; e++) { const j = (((i + e) % n) + n) % n; if (rim[j]) continue; const k = 5 - Math.abs(e); s += move[j] * k; m += k; }
    return [q[0] + (inward[i][0] * s) / m, q[1] + (inward[i][1] * s) / m];
  });
}

// How much of each pixel lies inside the paths (0..1), for the rows y0 … y1 of a picture sx, sy times as big.
// Exact areas, added up per row (the way font renderers do it).
export function cover(list, sx, sy, W, y0, y1) {
  const rows = y1 - y0, row = W + 3, acc = new Float32Array(row * rows), out = new Float32Array(W * rows);
  for (const p of list) for (let i = 0; i < p.length; i++) {
    let a = p[i], b = p[(i + 1) % p.length], dir = -1; if (a[1] === b[1]) continue;
    if (a[1] > b[1]) { [a, b] = [b, a]; dir = 1; }
    const ax = a[0] * sx, ay = a[1] * sy - y0, by = b[1] * sy - y0, slope = (b[0] * sx - ax) / (by - ay);
    for (let y = Math.max(0, Math.floor(ay)); y < Math.min(rows, Math.ceil(by)); y++) {
      const t0 = Math.max(ay, y), t1 = Math.min(by, y + 1), d = (t1 - t0) * dir, o = y * row; if (t1 <= t0) continue;
      let l = clamp(ax + (t0 - ay) * slope, 0, W), r = clamp(ax + (t1 - ay) * slope, 0, W); if (l > r) [l, r] = [r, l];
      const c0 = Math.floor(l), c1 = Math.ceil(r);
      if (c1 <= c0 + 1) { const m = (l + r) / 2 - c0; acc[o + c0] += d * (1 - m); acc[o + c0 + 1] += d * m; continue; }
      let before = 0; // the line crosses several pixels of this row: share it out
      for (let c = c0; c < c1; c++) {
        const u = Math.max(l, c), v = Math.min(r, c + 1), upto = (Math.max(0, c - l) + (v - u) * (c + 1 - (u + v) / 2)) / (r - l);
        acc[o + c] += d * (upto - before); before = upto;
      }
      acc[o + c1] += d * (1 - before);
    }
  }
  for (let y = 0; y < rows; y++) { let s = 0; for (let x = 0; x < W; x++) { s += acc[y * row + x]; out[y * W + x] = Math.min(1, Math.abs(s)); } } // either way round
  return out;
}

// The size paths are drawn at: a photo's own, but at most 1024 px long.
export function pathSize(W, H) { const m = Math.min(1, 1024 / Math.max(W, H)), w = Math.max(1, Math.round(W * m)), h = Math.max(1, Math.round(H * m)); return { w, h, sx: W / w, sy: H / h }; }
const FINE = { reach: 1.5, step: 0.25, span: 0.5 }; // the last bit, on a large photo: it shows finer edges

// Cut the board out of the full-size photo (RGBA bytes, changed in place), from its rough outline.
export function finish(body, gw, gh, looks, photo, W, H) {
  const { w, h, sx, sy } = pathSize(W, H), near = paths(edgeMap(body, gw, gh, looks, w, h), w, h), small = sx < 1.5 ? shrink(photo, W, H, w, h) : null;
  return cutAlong(near.map((p) => (small ? snap(p, small, 1, 1, w, h) : snap(snap(p, photo, sx, sy, W, H, { span: 0.5 }), photo, sx, sy, W, H, FINE))), photo, W, H);
}

// The same with an outline fitted by hand (src/outline-path.js). Its lines have a point every pixel or so of a copy
// of the photo, in shares of this picture's width and height, and `free` says how far each may still move. This
// picture is `grow` times closer to the board than that copy.
export function finishByHand(lines, grow, photo, W, H) {
  const { w, h, sx, sy } = pathSize(W, H);
  return cutAlong(lines.map(({ points, free }) => {
    const p = points.map(([x, y]) => [x * w, y * h]); if (sx * grow < 1.5) return p; // the copy was as sharp as the photo
    return snap(p, photo, sx, sy, W, H, { ...FINE, reach: FINE.reach * grow, free: free.map((f) => f * grow) });
  }), photo, W, H);
}

// Cut along paths. The outermost pixels always hold some of the desk's colour, which would follow the board as a
// thin line onto another background, so they take the colour found just inside.
function cutAlong(list, photo, W, H) {
  const { w, h, sx, sy } = pathSize(W, H), RIM = (1.7 + 0.8 * (sx - 1)) / sx; // about 1.7 pixels of a small photo, 4 of a large one
  const on = cover(list, 1, 1, w, 0, h), soft = boxBlur(boxBlur(on, w, h, 1), w, h, 2), toOut = distanceTo(over(on), 0, w, h), toIn = distanceTo(over(on), 1, w, h);
  const deep = Float32Array.from(on, (v, i) => (v > 0 && v < 1 ? v - 0.5 : v ? Math.min(99, toOut[i]) - 0.5 : 0.5 - Math.min(99, toIn[i])));
  const alpha = new Uint8Array(W * H), rimAt = [], rimCol = [];
  for (let y0 = 0; y0 < H; y0 += 256) { const y1 = Math.min(H, y0 + 256), c = cover(list, sx, sy, W, y0, y1); for (let i = 0, o = y0 * W; i < c.length; i++) alpha[o + i] = c[i] * 255 + 0.5; }
  for (let y = 0, i = 0; y < H; y++) {
    const v = clamp((y + 0.5) / sy - 0.5, 0, h - 1), r0 = Math.floor(v), r1 = Math.min(h - 1, r0 + 1), ty = v - r0, a = r0 * w, b = r1 * w;
    for (let x = 0; x < W; x++, i++) {
      if (!alpha[i]) continue;
      const u = clamp((x + 0.5) / sx - 0.5, 0, w - 1), c0 = Math.floor(u); if (deep[a + c0] > RIM + 1.5) continue;
      const c1 = Math.min(w - 1, c0 + 1), tx = u - c0, at = (k) => (k[a + c0] * (1 - tx) + k[a + c1] * tx) * (1 - ty) + (k[b + c0] * (1 - tx) + k[b + c1] * tx) * ty, D = at(deep);
      if (D >= RIM) continue;
      const L = Math.max(0, c0 - 1), R = Math.min(w - 1, c0 + 2), T = Math.max(0, r0 - 1) * w, B = Math.min(h - 1, r0 + 2) * w; // the way in: uphill on the softened shape
      const gx = soft[a + R] + soft[b + R] - soft[a + L] - soft[b + L], gy = soft[B + c0] + soft[B + c1] - soft[T + c0] - soft[T + c1], g = Math.hypot(gx, gy); if (g < 1e-4) continue;
      const go = RIM - D, fx = clamp(x + (gx / g) * go * sx, 0, W - 1), fy = clamp(y + (gy / g) * go * sy, 0, H - 1), X = Math.floor(fx), Y = Math.floor(fy), X1 = Math.min(W - 1, X + 1), Y1 = Math.min(H - 1, Y + 1), p = fx - X, q = fy - Y;
      const much = smooth((RIM - D) / 0.8), o = i * 4; let c = 0;
      for (let k = 2; k >= 0; k--) {
        const from = (photo[(Y * W + X) * 4 + k] * (1 - p) + photo[(Y * W + X1) * 4 + k] * p) * (1 - q) + (photo[(Y1 * W + X) * 4 + k] * (1 - p) + photo[(Y1 * W + X1) * 4 + k] * p) * q;
        c = c * 256 + Math.round(photo[o + k] + (from - photo[o + k]) * much);
      }
      rimAt.push(i); rimCol.push(c);
    }
  }
  rimAt.forEach((i, k) => { const c = rimCol[k]; photo[i * 4] = c & 255; photo[i * 4 + 1] = (c >> 8) & 255; photo[i * 4 + 2] = c >> 16; });
  const blur = Math.round((Math.max(sx, sy) - 1) / 3); // a big photo's edges are a few pixels soft themselves
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    let v = alpha[i];
    if (blur && x >= blur && y >= blur && x < W - blur && y < H - blur && !(v === alpha[i - blur * W] && v === alpha[i + blur * W] && v === alpha[i - blur] && v === alpha[i + blur])) {
      v = 0; for (let q = -blur; q <= blur; q++) for (let p = -blur; p <= blur; p++) v += alpha[i + q * W + p];
      v = Math.round(v / (2 * blur + 1) ** 2);
    }
    photo[i * 4 + 3] = v;
  }
  return photo;
}

// The part of a cut-out that isn't empty, with a small margin.
export function boxOf(photo, W, H, pad = 2) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0, i = 3; y < H; y++) for (let x = 0; x < W; x++, i += 4) if (photo[i] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 1 + pad * 2, h: y1 - y0 + 1 + pad * 2 };
}
