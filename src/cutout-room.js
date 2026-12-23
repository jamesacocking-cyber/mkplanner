// A photo with room around it, for the cut-out model. In a close-up, where the board runs off the photo on
// several sides, the model often finds nothing at all: it looks for a thing on a background. So it also gets
// the photo with the desk going on past the edges and the board ending there. Used by src/cutout-worker.js.
import { boxBlur, clamp, count, shrink } from './cutout-tools.js';

// Which stretches of the photo's edge are desk: long calm ones, or calm ones around a corner. (Keys along the
// edge change colour all the time.) Goes around clockwise from the top left corner.
export function rimDesk(photo, w, h) { // photo: RGBA
  const at = [], into = [];
  for (let x = 0; x < w; x++) { at.push([x, 0]); into.push([0, 1]); }
  for (let y = 1; y < h; y++) { at.push([w - 1, y]); into.push([-1, 0]); }
  for (let x = w - 2; x >= 0; x--) { at.push([x, h - 1]); into.push([0, -1]); }
  for (let y = h - 2; y > 0; y--) { at.push([0, y]); into.push([1, 0]); }
  const n = at.length, deep = Math.max(4, Math.round(Math.min(w, h) * 0.025)), colour = [], calm = new Uint8Array(n), desk = new Uint8Array(n), rough = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = [0, 0, 0], px = [];
    for (let d = 0; d < deep; d++) {
      const x = Math.min(w - 1, Math.max(0, at[i][0] + into[i][0] * d)), y = Math.min(h - 1, Math.max(0, at[i][1] + into[i][1] * d)), v = [0, 0, 0]; let m = 0;
      for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++, m++) for (let k = 0; k < 3; k++) v[k] += photo[(b * w + a) * 4 + k];
      for (let k = 0; k < 3; k++) { v[k] /= m; c[k] += v[k] / deep; } px.push(v);
    }
    colour.push(c); for (const v of px) for (let k = 0; k < 3; k++) rough[i] = Math.max(rough[i], Math.abs(v[k] - c[k]));
  }
  for (let i = 0; i < n; i++) { const a = colour[(i + n - 3) % n], b = colour[(i + 3) % n]; calm[i] = Math.max(rough[i], 0.7 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])) < 14 ? 1 : 0; }
  const corners = [0, w - 1, w + h - 2, 2 * w + h - 3], start = calm.indexOf(0);
  if (start < 0) desk.fill(1);
  else for (let i = 0; i < n;) {
    const j = (start + i) % n; if (!calm[j]) { i++; continue; }
    let m = 0, corner = false; while (i + m < n && calm[(start + i + m) % n]) { corner ||= corners.includes((start + i + m) % n); m++; }
    if (m >= n * (corner ? 0.03 : 0.08)) for (let q = 0; q < m; q++) desk[(start + i + q) % n] = 1;
    i += m;
  }
  return { at, colour, desk, share: count(desk) / n };
}

// The photo (RGBA, stretched to s × s, really `shape` times as wide as high) in the middle of a picture of
// size × size. Every colour of its edge goes straight on outwards, softly blurred: the desk's own where it's
// desk, and where the board runs off, a mix of the desk on both sides of it.
export function addRoom(photo, s, size, shape) {
  const k = Math.min(256, s) / Math.max(1, shape), w = Math.max(8, Math.round(k * shape)), h = Math.max(8, Math.round(k));
  const { colour, desk, share } = rimDesk(shrink(photo, s, s, w, h), w, h), n = colour.length, at = (size - s) >> 1;
  const dark = colour.reduce((t, c) => t + c[0] + c[1] + c[2], 0) / (3 * n) < 140, plain = dark ? [242, 242, 240] : [38, 38, 40]; // for nothing but board: a plain backdrop it stands out from
  const on = colour.map((c, i) => {
    if (share < 0.08) return plain; if (desk[i]) return c;
    let a = 1, b = 1; while (!desk[(i + n - a) % n]) a++; while (!desk[(i + b) % n]) b++;
    const p = colour[(i + n - a) % n], q = colour[(i + b) % n], t = a / (a + b); return p.map((v, j) => v + (q[j] - v) * t);
  });
  const spot = (len) => Int32Array.from({ length: size }, (_, i) => clamp(Math.floor(((i - at + 0.5) * len) / s), 0, len - 1)), X = spot(w), Y = spot(h);
  const room = new Float32Array(size * size), part = [0, 1, 2].map(() => new Float32Array(size * size)), out = new Uint8ClampedArray(size * size * 4), r = Math.round(s * 0.02);
  const inside = (x, y) => x >= at && x < at + s && y >= at && y < at + s;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    if (inside(x, y)) continue;
    const c = on[y < at ? X[x] : y >= at + s ? 2 * w + h - 3 - X[x] : x < at ? (n - Y[y]) % n : w - 1 + Y[y]];
    room[i] = 1; for (let j = 0; j < 3; j++) part[j][i] = c[j];
  }
  const soft = (v) => boxBlur(boxBlur(v, size, size, r), size, size, r), much = soft(room), [R, G, B] = part.map(soft);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    if (inside(x, y)) { const j = ((y - at) * s + x - at) * 4; for (let q = 0; q < 3; q++) out[i * 4 + q] = photo[j + q]; }
    else { const m = much[i]; out[i * 4] = R[i] / m; out[i * 4 + 1] = G[i] / m; out[i * 4 + 2] = B[i] / m; }
    out[i * 4 + 3] = 255;
  }
  return out;
}
// The middle of a look at such a picture: the look at the photo itself, s × s.
export function middle(data, size, s) {
  const at = (size - s) >> 1, out = new Float32Array(s * s);
  for (let y = 0; y < s; y++) out.set(data.subarray((y + at) * size + at, (y + at) * size + at + s), y * s);
  return out;
}
