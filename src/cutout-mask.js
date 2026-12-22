// Turns the cut-out model's answers into one clean outline of a keyboard. Plain arrays only (no page,
// no canvas), so tools/test-cutout.mjs can check it in Node. Used by src/cutout-worker.js.
//
// The model (ISNet) looks at the photo at two or three sizes. At any one size it now and then drops keys, a
// space bar or part of the case that it keeps at the others. So: join the looks, drop cables and other thin
// things, keep the board, and fill every gap a solid keyboard can't have, also where the board runs off the
// edge of the photo.
import { areas, count, distanceTo, over } from './cutout-tools.js';
import { rimDesk } from './cutout-room.js';

// Fill gaps a keyboard can't have: anything the board closes in, and anything it closes in together with
// the edge of the photo (between two places on one side where the board runs off it).
// `most`: gaps bigger than this many pixels stay open.
export function fillGaps(m, w, h, most = Infinity) {
  const wall = new Uint8Array(w * h); // photo edge between the board's first and last contact on that side
  const side = (len, at) => { let a = -1, b = -1; for (let i = 0; i < len; i++) if (m[at(i)]) { if (a < 0) a = i; b = i; } for (let i = a + 1; i < b; i++) wall[at(i)] = 1; };
  side(w, (i) => i); side(w, (i) => (h - 1) * w + i); side(h, (i) => i * w); side(h, (i) => i * w + w - 1);
  const { lab, list } = areas((i) => !m[i], w, h), open = new Uint8Array(list.length);
  for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) if (lab[i] && !wall[i]) open[lab[i]] = 1;
  for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) if (lab[i] && !wall[i]) open[lab[i]] = 1;
  const out = Uint8Array.from(m);
  for (let i = 0; i < out.length; i++) if (lab[i] && !open[lab[i]] && list[lab[i]].n <= most) out[i] = 1;
  return out;
}

// ---------- the outline ----------

// One look (or the average of several) as a solid shape.
export function solidShape(a, w, h, fillFirst = true) {
  const m = over(a);
  if (fillFirst) { // seal hairline breaks so dropped keycaps count as closed in, then fill the small gaps
    const gap = Math.max(1, Math.round(Math.max(w, h) / 340)), near = distanceTo(m, 1, w, h);
    const sealed = Uint8Array.from(near, (d) => (d <= gap ? 1 : 0)), filled = fillGaps(sealed, w, h, 0.04 * count(m));
    for (let i = 0; i < m.length; i++) if (filled[i] && !sealed[i]) m[i] = 1;
  }
  const solid = fillFirst ? fillGaps(m, w, h, 0.04 * count(m)) : m, inside = distanceTo(solid, 0, w, h);
  let half = 0;
  for (let i = 0; i < solid.length; i++) if (solid[i] && inside[i] > half && inside[i] < 1e5) half = inside[i];
  const body = thickParts(solid, w, h, Math.max(2, half * 0.09));
  return fillGaps(body, w, h, 0.5 * count(body));
}

// Is this extra piece part of the board? Real parts end in a crisp edge and keep the outline
// keyboard-shaped. Shadows fade out, and things behind the board spoil its shape. `wary`: for a look that
// sometimes takes everything for the board, so a big piece can't mostly end at the edge of the photo.
function belongs(piece, body, max, w, h, before, wary) {
  const both = body.map((v, i) => v | piece[i]), change = boardLike(both, w, h) - before, size = count(piece) / count(body);
  const toPiece = distanceTo(piece, 1, w, h), toBody = distanceTo(body, 1, w, h), inside = distanceTo(both, 0, w, h);
  let a = 0, na = 0, b = 0, nb = 0, cut = 0, ends = 0;
  for (let i = 0; i < piece.length; i++) {
    if (wary && piece[i]) { const x = i % w; if (x === 0 || x === w - 1 || i < w || i >= piece.length - w) cut++; else if (inside[i] <= 1) ends++; }
    if (toBody[i] <= 4) continue;
    if (piece[i]) { if (inside[i] > 2 && inside[i] < 4) { a += max[i]; na++; } } else if (toPiece[i] > 2 && toPiece[i] < 4) { b += max[i]; nb++; }
  }
  if (wary) {
    if (change < -0.002 || (size > 0.06 && cut > ends)) return false;
    if (change > 0.004 && size > 0.03 && size < 0.6 && cut < ends / 2) return true; // it makes the board more complete
  }
  if (na < 6 || nb < 6) return change > -0.005 && size < 0.02; // a sliver along the edge
  return a / na - b / nb > 0.6 && change > -0.03;
}

// Drop cables, plugs and loose lines: keep only what a disc of radius r fits in, then give back the small
// leftovers (sharp corners), but not the big ones (a cable). Keep the largest piece, and any other piece
// nearly as big (a split keyboard).
export function thickParts(m, w, h, r) {
  const inside = distanceTo(m, 0, w, h), core = new Uint8Array(w * h);
  for (let i = 0; i < core.length; i++) core[i] = m[i] && inside[i] > r ? 1 : 0;
  const { lab, list } = areas((i) => core[i], w, h);
  if (list.length < 2) return m;
  const toCore = distanceTo(core, 1, w, h), body = new Uint8Array(w * h);
  for (let i = 0; i < body.length; i++) body[i] = m[i] && toCore[i] <= r + 0.5 ? 1 : 0;
  const near = distanceTo(body, 1, w, h), left = areas((i) => m[i] && !body[i] && near[i] > 1.01, w, h);
  for (let i = 0; i < body.length; i++) if (m[i] && !body[i] && (near[i] <= 1.01 || left.list[left.lab[i]].n <= 1.2 * r * r)) body[i] = 1;
  const parts = areas((i) => body[i], w, h), big = Math.max(...parts.list.slice(1).map((a) => a.n));
  for (let i = 0; i < body.length; i++) if (body[i] && parts.list[parts.lab[i]].n < 0.35 * big) body[i] = 0;
  return body;
}

// One set of looks as an outline. `spare`: the outline from another look, and that look, for missing pieces.
function shapeOf(looks, w, h, photo, spare) {
  const n = w * h, mean = new Float32Array(n), max = new Float32Array(n);
  for (const l of looks) for (let i = 0; i < n; i++) { mean[i] += l[i] / looks.length; if (l[i] > max[i]) max[i] = l[i]; }
  let body = solidShape(mean, w, h), like = boardLike(body, w, h);
  if (like < 0.95) { // drawings or a lead beside the board that filled up? then thin them out before filling
    const other = solidShape(mean, w, h, false), l2 = boardLike(other, w, h);
    if (l2 > like + 0.04 && count(other) > 0.4 * count(body)) { body = other; like = l2; }
  }
  const add = (shape, sure, wary) => { // pieces some looks have and others don't
    const { lab, list } = areas((i) => shape[i] && !body[i], w, h);
    for (const a of list.slice(1).sort((p, q) => q.n - p.n)) {
      if (a.n < 0.002 * count(body)) break;
      const piece = Uint8Array.from(lab, (v) => (v === a.id ? 1 : 0));
      if (!belongs(piece, body, sure, w, h, like, wary)) continue;
      for (let i = 0; i < n; i++) if (piece[i]) body[i] = 1;
      like = boardLike(body, w, h);
    }
  };
  for (const look of [max, ...looks]) add(solidShape(look, w, h), max);
  if (spare) for (const l of spare.looks) { add(spare.shape, l, true); add(solidShape(l, w, h), l, true); }
  if (photo && like < 0.95) body = peel(body, photo, w, h, like) ?? body;
  return fillGaps(body, w, h, 0.5 * count(body));
}

// The board as 0/1 per pixel on a small grid, from the model's looks at the photo (each w × h, 0..1).
// `roomy`: looks at the photo with room around it. They find the board in a close-up, where the normal ones
// see nothing but keys, but on a busy desk they sometimes take the whole photo for the board.
export function outline(looks, w, h, photo, roomy = []) {
  if (!roomy.length) return shapeOf(looks, w, h, photo);
  const wide = shapeOf(roomy, w, h, photo); if (!looks.length) return wide;
  const near = shapeOf(looks, w, h, photo, { shape: wide, looks: roomy }), n = w * h, a = count(near), b = count(wide), la = boardLike(near, w, h), lb = boardLike(wide, w, h);
  if ((a < FOUND * n || la < 0.82) && b > a) return wide; // the normal looks found next to nothing, or only scraps
  const rim = rimDesk(photo, w, h), desk = rim.at.filter((_, i) => rim.desk[i]), onDesk = (m) => desk.reduce((s, [x, y]) => s + m[y * w + x], 0) / Math.max(1, desk.length);
  let both = 0; for (let i = 0; i < n; i++) both += near[i] & wide[i];
  if (onDesk(near) > onDesk(wide) + 0.08 && both > 0.97 * b && lb > 0.96) return wide; // they took a part of the desk along
  if (la < 0.95 && lb > la + 0.025 && both > 0.97 * a && b < 0.95 * n && b < 1.7 * a && onDesk(wide) < onDesk(near) + 0.1) return wide; // they lost a part of the board
  return near;
}
export const FOUND = 0.15; // a board takes up at least this much of a photo (src/cutout.js goes closer if it doesn't)

// Flat coloured shapes the board lies on (a desk mat with circles, say) can look like part of it. Find flat
// areas at the rim whose outer edge is curved, and drop those that keep the rest from being keyboard-shaped.
export function peel(body, photo, w, h, like) {
  const n = w * h, inside = distanceTo(body, 0, w, h), c = [0, 1, 2].map((k) => {
    const src = Float32Array.from({ length: n }, (_, i) => photo[i * 4 + k]), out = new Float32Array(n); // a light 3 × 3 blur
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, m = 0;
      for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) { s += src[v * w + u]; m++; }
      out[y * w + x] = s / m;
    }
    return out;
  });
  const lab = new Int32Array(n), stack = new Int32Array(n), flats = [], total = count(body), far = (i, j) => Math.max(Math.abs(c[0][i] - c[0][j]), Math.abs(c[1][i] - c[1][j]), Math.abs(c[2][i] - c[2][j]));
  let id = 0;
  for (let s = 0; s < n; s++) { // grow a flat area from every spot just inside the rim
    if (!body[s] || lab[s] || inside[s] < 2 || inside[s] > 4) continue;
    id++;
    const f = { id, n: 0, sum: [0, 0, 0] }; let top = 0; stack[top++] = s; lab[s] = id;
    while (top) {
      const i = stack[--top], x = i % w; f.n++; for (let k = 0; k < 3; k++) f.sum[k] += c[k][i];
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= n || lab[j] || !body[j] || far(i, j) > 9) continue;
        if (f.n > 30 && Math.max(...f.sum.map((v, k) => Math.abs(v / f.n - c[k][j]))) > 48) continue;
        lab[j] = id; stack[top++] = j;
      }
    }
    if (f.n > 0.006 * total) flats.push(f);
  }
  const rims = new Map(flats.map((f) => [f.id, new Uint8Array(n)]));
  for (let i = 0; i < n; i++) if (inside[i] <= 4 && rims.has(lab[i])) rims.get(lab[i])[i] = 1;
  const curved = flats.filter((f) => { // straight-edged areas are the board's own case
    const hl = hull(rims.get(f.id), w, h), a = areaOf(hl); if (hl.length < 3) return false;
    let long = 0; for (const p of hl) for (const q of hl) long = Math.max(long, Math.hypot(p[0] - q[0], p[1] - q[1]));
    f.shape = [a / long / long, a / areaOf(straighten(hl, 3)), a / areaOf(straighten(hl, 4))];
    return a / long > Math.max(5, 0.05 * long) && f.shape[1] < 0.93 && f.shape[2] < 0.965;
  });
  if (!curved.length) return null;
  const drop = new Set(curved.map((f) => f.id));
  const rest = () => trimSides(solidShape(Float32Array.from(body, (v, i) => (v && !drop.has(lab[i]) ? 1 : 0)), w, h, false), w, h);
  let left = rest(), after = boardLike(left, w, h);
  for (const f of curved.sort((a, b) => b.n - a.n)) { // give back only what makes the shape better
    drop.delete(f.id);
    const more = rest(), l = boardLike(more, w, h);
    if (l > after + 0.004) { left = more; after = l; } else drop.add(f.id);
  }
  return drop.size && after > 0.955 && after > like + 0.03 && count(left) > 0.35 * total ? left : null;
}

// ---------- is it shaped like a keyboard? ----------
function hull(m, w, h) { // convex hull of the pixels (their corners), clockwise on screen
  const pts = [];
  for (let y = 0; y < h; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (m[y * w + x]) { if (a < 0) a = x; b = x; }
    if (a >= 0) pts.push([a, y], [a, y + 1], [b + 1, y], [b + 1, y + 1]);
  }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list) => { const s = []; for (const p of list) { while (s.length > 1 && cross(s.at(-2), s.at(-1), p) <= 0) s.pop(); s.push(p); } s.pop(); return s; };
  return pts.length ? [...half(pts), ...half(pts.reverse())] : [];
}
const areaOf = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
// The tightest outline with at most `sides` straight sides around a hull: drop the side that costs least, again and again.
function straighten(poly, sides) {
  let p = poly.map((v) => [...v]);
  while (p.length > sides) {
    let best = null;
    for (let i = 0; i < p.length; i++) { // side i runs from p[i] to p[i+1]; its neighbours grow until they meet
      const n = p.length, a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - d[0], c[1] - d[1]], det = u[0] * v[1] - u[1] * v[0];
      if (Math.abs(det) < 1e-9) continue;
      const t = ((c[0] - b[0]) * v[1] - (c[1] - b[1]) * v[0]) / det, s = ((c[0] - b[0]) * u[1] - (c[1] - b[1]) * u[0]) / det;
      if (t < 0 || s < 0) continue; // they meet on the wrong side
      const q = [b[0] + u[0] * t, b[1] + u[1] * t], cost = areaOf([b, q, c]);
      if (!best || cost < best.cost) best = { cost, i, q };
    }
    if (!best) break;
    const j = (best.i + 1) % p.length; p[best.i] = best.q; p.splice(j, 1);
  }
  return p;
}
function clip(poly, w, h) { // the part inside the photo
  let p = poly;
  for (const [ax, lim, sg] of [[0, 0, 1], [0, w, -1], [1, 0, 1], [1, h, -1]]) {
    const q = [], d = (v) => (v[ax] - lim) * sg;
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], da = d(a), db = d(b); if (da >= 0) q.push(a); if (da * db < 0) { const t = da / (da - db); q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
    p = q;
  }
  return p;
}
// Cut off what sticks out past the board's four straight sides. Each side is the line most of its rim lies on.
function trimSides(m, w, h) {
  const hl = hull(m, w, h); if (hl.length < 4) return m;
  const q = straighten(hl, 4), out = Uint8Array.from(m), mid = q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[1] / q.length], [0, 0]);
  q.forEach((a, k) => {
    const b = q[(k + 1) % q.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 12) return;
    const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; let v = [-u[1], u[0]];
    if ((mid[0] - a[0]) * v[0] + (mid[1] - a[1]) * v[1] < 0) v = [-v[0], -v[1]]; // v points into the board
    const rim = [];
    for (let s = len * 0.03; s < len * 0.97; s++) for (let d = 0; d < len; d += 0.5) { // walk in from the side until the board starts
      const x = Math.floor(a[0] + u[0] * s + v[0] * d), y = Math.floor(a[1] + u[1] * s + v[1] * d);
      if (x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]) { rim.push([s, d]); break; }
    }
    let best = null; const pick = rim.filter((_, i) => i % Math.max(1, Math.floor(rim.length / 28)) === 0);
    for (const p of pick) for (const r of pick) {
      if (r[0] - p[0] < len * 0.2) continue;
      const g = (r[1] - p[1]) / (r[0] - p[0]), c = p[1] - g * p[0]; let on = 0;
      for (const e of rim) if (Math.abs(e[1] - g * e[0] - c) <= 1) on++;
      if (!best || on > best.on) best = { on, g, c };
    }
    if (!best || best.on < rim.length * 0.4) return;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (out[i]) {
      const dx = x + 0.5 - a[0], dy = y + 0.5 - a[1];
      if (dx * v[0] + dy * v[1] < best.g * (dx * u[0] + dy * u[1]) + best.c - 0.75) out[i] = 0;
    }
  });
  return out;
}
// How much of the tightest straight-sided outline the shape fills: near 1 for a keyboard, whole or cropped.
export function boardLike(m, w, h, sides = 6) {
  const hl = hull(m, w, h);
  return hl.length < 3 ? 0 : count(m) / areaOf(clip(straighten(hl, sides), w, h));
}
