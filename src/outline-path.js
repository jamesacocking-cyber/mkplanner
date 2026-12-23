// The outline that's fitted by hand (src/outline-editor.js), as plain geometry. It's a list of loops, mostly one:
// dots [x, y, slack], and the line from each dot to the next. A line is either a piece of the automatic outline,
// kept exactly as it was, or null: straight, made by hand. Straight lines get a round corner where they meet and are
// pulled onto the board's edge in the photo, near a dot not much further than its `slack`. Everything is in the
// pixels of a copy of the photo that's at most 1024 px long (w × h, see pathSize). Loops never change, every edit
// makes a new one, so undoing is going back to the one before.
import { clamp } from './cutout-tools.js';
import { snap } from './cutout-edge.js';

export const reachOf = (w, h) => Math.max(4, Math.max(w, h) / 100); // how far a straight line may be off and still find the board's edge
const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const atRim = ([x, y], w, h) => x < 0.75 || y < 0.75 || x > w - 0.75 || y > h - 0.75; // on the photo's own edge
const next = (i, n) => (i + 1) % n, prev = (i, n) => (i + n - 1) % n;

// Which points of a closed path to keep, so that straight lines between them are nowhere more than `off` away from
// it: the fewer the better, but at most `most` (then the lines may be further off).
function bends(p, off, must = [], most = Infinity) {
  const n = p.length, keep = new Set(must), furthest = (q) => p.reduce((at, r, i) => (gap(q, r) > gap(q, p[at]) ? i : at), 0);
  const worst = (i, j) => { // the spot between two points that's furthest from the straight line between them
    const a = p[i % n], b = p[j % n], l = gap(a, b), ux = (b[0] - a[0]) / (l || 1), uy = (b[1] - a[1]) / (l || 1); let d = 0, at = -1;
    for (let k = i + 1; k < j; k++) { const x = p[k % n][0] - a[0], y = p[k % n][1] - a[1], t = clamp(x * ux + y * uy, 0, l), e = Math.hypot(x - t * ux, y - t * uy); if (e > d) { d = e; at = k; } }
    return { d, at };
  };
  if (keep.size < 2) { const a = must[0] ?? furthest([0, 0]); keep.add(a); keep.add(furthest(p[a])); }
  const split = (i, j) => { const { d, at } = worst(i, j); if (d > off / 6) { keep.add(at % n); split(i, at); split(at, j); } }; // plenty of points first …
  [...keep].sort((a, b) => a - b).forEach((a, k, s) => split(a, k + 1 < s.length ? s[k + 1] : s[0] + n));
  const ids = [...keep].sort((a, b) => a - b), id = (k) => ids[((k % ids.length) + ids.length) % ids.length], from = (i, j) => worst(i, j > i ? j : j + n).d;
  const cost = (k) => (must.includes(ids[k]) ? Infinity : from(id(k - 1), id(k + 1)));
  for (const c = ids.map((_, k) => cost(k)); ids.length > 4;) { // … then the one that's missed the least goes, again and again …
    let k = 0; for (let q = 1; q < c.length; q++) if (c[q] < c[k]) k = q;
    if (c[k] === Infinity || (c[k] > off && ids.length <= most)) break;
    ids.splice(k, 1); c.splice(k, 1); for (const q of [(k + ids.length - 1) % ids.length, k % ids.length]) c[q] = cost(q);
  }
  for (let k = 0; k < ids.length && ids.length > 4; k++) { // … and two that one in the middle can stand for become that one
    const i = id(k), j = id(k + 1), mid = Math.round((i + (j > i ? j : j + n)) / 2) % n;
    if (must.includes(i) || must.includes(j) || from(id(k - 1), mid) > off || from(mid, id(k + 2)) > off) continue;
    ids.splice(k, 1); ids[ids.indexOf(j)] = mid; ids.sort((a, b) => a - b); k = -1;
  }
  return ids;
}

// A loop from the automatic outline: a few dots, where it bends, and every line kept.
export function loopFrom(path, w, h, most = 16) {
  const p = path.map(([x, y]) => [x < 0.75 ? 0 : x > w - 0.75 ? w : x, y < 0.75 ? 0 : y > h - 0.75 ? h : y]), n = p.length;
  const must = [...new Set(p.flatMap((q, i) => { const j = next(i, n), a = atRim(q, w, h); return a === atRim(p[j], w, h) ? [] : [a ? i : j]; }))]; // where the board leaves the photo
  const ids = bends(p, Math.max(w, h) * 0.008, must, most + must.length);
  const lines = ids.map((a, k) => Array.from({ length: (k + 1 < ids.length ? ids[k + 1] : ids[0] + n) - a + 1 }, (_, i) => p[(a + i) % n]));
  return { dots: ids.map((i) => [...p[i], reachOf(w, h)]), lines };
}

export const moveDot = ({ dots, lines }, i, dot) => { const l = [...lines]; l[i] = l[prev(i, l.length)] = null; return { dots: dots.map((d, k) => (k === i ? dot : d)), lines: l }; };
export const removeDot = ({ dots, lines }, i) => { const l = [...lines]; l[prev(i, l.length)] = null; return { dots: dots.filter((_, k) => k !== i), lines: l.filter((_, k) => k !== i) }; };
export function addDot({ dots, lines }, i, dot) { // on the line that starts at dot i; its shape stays the same
  const kept = lines[i]; let two = [null, null];
  if (kept) {
    let at = 1; for (let k = 1; k < kept.length - 1; k++) if (gap(kept[k], dot) < gap(kept[at], dot)) at = k;
    const here = [dot[0], dot[1]]; two = [[...kept.slice(0, at), here], [here, ...kept.slice(Math.min(at + 1, kept.length - 1))]]; // in place of the nearest point
  }
  return { dots: [...dots.slice(0, i + 1), dot, ...dots.slice(i + 1)], lines: [...lines.slice(0, i), ...two, ...lines.slice(i + 1)] };
}

// Where straight lines have to meet so that the round corner between them runs through the dot itself. Per dot: that
// spot, the corner's radius, and how far from the spot it starts.
function corners({ dots, lines }, round, w, h) {
  const n = dots.length, at = dots.map((d) => ({ x: d[0], y: d[1], r: 0, t: 0 }));
  const bends = dots.map((d, i) => !lines[i] && !lines[prev(i, n)] && !atRim(d, w, h));
  for (let turn = 0; turn < 6; turn++) for (let i = 0; i < n; i++) {
    if (!bends[i]) continue;
    const v = at[i], a = at[prev(i, n)], b = at[next(i, n)], la = Math.hypot(a.x - v.x, a.y - v.y) || 1, lb = Math.hypot(b.x - v.x, b.y - v.y) || 1;
    const ax = (a.x - v.x) / la, ay = (a.y - v.y) / la, bx = (b.x - v.x) / lb, by = (b.y - v.y) / lb, half = Math.acos(clamp(ax * bx + ay * by, -1, 1)) / 2;
    const mx = ax + bx, my = ay + by, m = Math.hypot(mx, my); if (m < 1e-3 || half < 0.05) { Object.assign(v, { x: dots[i][0], y: dots[i][1], r: 0, t: 0 }); continue; }
    v.r = Math.min(round, 0.45 * Math.min(la, lb) * Math.tan(half)); v.t = v.r / Math.tan(half); v.mid = v.r / Math.sin(half); // mid: from the spot to the circle's centre
    v.x = dots[i][0] - (mx / m) * (v.mid - v.r); v.y = dots[i][1] - (my / m) * (v.mid - v.r); v.mx = mx / m; v.my = my / m;
  }
  return at;
}

// The whole line of a loop, with a point every pixel or so: { points, free, starts }. `free` says how far each point
// may move to find the board's edge, and point `starts[i]` is where dot i sits.
export function lineOf(loop, round, w, h) {
  const { dots, lines } = loop, n = dots.length, at = corners(loop, round, w, h), reach = reachOf(w, h), points = [], free = [], starts = [];
  for (let i = 0; i < n; i++) {
    const j = next(i, n), a = at[i], b = at[j]; starts.push(points.length);
    if (lines[i]) { for (const q of lines[i].slice(0, -1)) { points.push(q); free.push(0); } continue; }
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, way = [];
    const arc = (v, dx, dy) => { // half a round corner, from its middle to where the straight part starts
      if (!v.r) return [];
      const cx = v.x + v.mx * v.mid, cy = v.y + v.my * v.mid, ex = v.x + dx * v.t - cx, ey = v.y + dy * v.t - cy, sx = -v.mx * v.r, sy = -v.my * v.r;
      const turn = Math.atan2(sx * ey - sy * ex, sx * ex + sy * ey), k = Math.max(1, Math.ceil(Math.abs(turn) * v.r));
      return Array.from({ length: k }, (_, q) => { const c = Math.cos((turn * q) / k), s = Math.sin((turn * q) / k); return [cx + sx * c - sy * s, cy + sx * s + sy * c]; });
    };
    way.push(...arc(a, ux, uy), [a.x + ux * a.t, a.y + uy * a.t], [b.x - ux * b.t, b.y - uy * b.t], ...arc(b, -ux, -uy).reverse());
    const upto = [0]; for (let k = 1; k < way.length; k++) upto.push(upto[k - 1] + gap(way[k - 1], way[k]));
    const all = upto.at(-1), count = Math.max(1, Math.round(all));
    // near a dot that was placed with care the line stays close to it; where it joins a kept line it starts right on that
    const room = (k, s) => (atRim(dots[k], w, h) ? reach : lines[k === i ? prev(i, n) : j] ? 0.5 * s : dots[k][2] + 0.15 * s), still = !dots[i][2] && !dots[j][2];
    for (let q = 0, k = 1; q < count; q++) {
      const s = (q / count) * all; while (k < way.length - 1 && upto[k] < s) k++;
      const t = clamp((s - upto[k - 1]) / Math.max(1e-6, upto[k] - upto[k - 1]), 0, 1);
      points.push([way[k - 1][0] + (way[k][0] - way[k - 1][0]) * t, way[k - 1][1] + (way[k][1] - way[k - 1][1]) * t]);
      free.push(still ? 0 : Math.min(reach, room(i, s), room(j, all - s)));
    }
  }
  return { points, free, starts };
}

// The same line, pulled onto the board's edge in the photo (RGBA, w × h), and then once more for the round corners. A
// case has bevels, and they may be easier to see than its outer edge, so of two edges it's rather the outer one.
export function settle(line, photo, w, h) {
  const area = line.points.reduce((sum, [x, y], i, all) => { const q = all[next(i, all.length)]; return sum + x * q[1] - q[0] * y; }, 0), out = 0.4 * Math.sign(area);
  const pull = (points, share, stiff) => snap(points, photo, 1, 1, w, h, { reach: reachOf(w, h) * share, stiff, clear: [0.65, 45], out, free: line.free.map((f) => f * share) });
  return { ...line, points: pull(pull(line.points, 1, 0.5), 0.4, 0.3) };
}

// Four dots to start from: the four-sided shape around the automatic outline, or else one a bit inside the photo.
export function fourCorners(path, round, w, h) {
  let p = path && hull(path); if (p) p = bends(p, 1).map((i) => p[i]);
  const inside = [[0.1, 0.2], [0.9, 0.2], [0.9, 0.8], [0.1, 0.8]].map(([x, y]) => [x * w, y * h]), slack = p ? reachOf(w, h) : 0;
  while (p && p.length > 4) { // take the side away that adds the least when its neighbours are drawn on until they meet
    let best = null; const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[prev(i, n)], b = p[i], c = p[next(i, n)], d = p[next(next(i, n), n)], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - d[0], vy = c[1] - d[1], cross = ux * vy - uy * vx;
      if (Math.abs(cross) < 1e-9) continue;
      const s = ((c[0] - b[0]) * vy - (c[1] - b[1]) * vx) / cross, t = ((c[0] - b[0]) * uy - (c[1] - b[1]) * ux) / cross; if (s < 0 || t < 0) continue;
      const q = [b[0] + ux * s, b[1] + uy * s]; if (gap(q, b) > Math.max(w, h)) continue;
      const more = Math.abs((c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0])) / 2; if (!best || more < best.more) best = { more, i, q };
    }
    if (!best) p = null; else { const j = next(best.i, n); p = p.map((q, i) => (i === best.i ? best.q : q)).filter((_, i) => i !== j); }
  }
  const dots = (p?.length === 4 ? p : inside).map(([x, y]) => [clamp(x, 0, w), clamp(y, 0, h)]);
  if (!p) return { dots: dots.map((d) => [...d, slack]), lines: [null, null, null, null] };
  return { lines: [null, null, null, null], dots: dots.map((d, i) => { // the corners are round, and the dots sit on the line
    if (atRim(d, w, h)) return [...d, slack];
    const a = dots[prev(i, 4)], b = dots[next(i, 4)], la = gap(d, a) || 1, lb = gap(d, b) || 1, mx = (a[0] - d[0]) / la + (b[0] - d[0]) / lb, my = (a[1] - d[1]) / la + (b[1] - d[1]) / lb, m = Math.hypot(mx, my) || 1, sin = Math.sqrt(Math.max(0.05, 1 - (m * m) / 4));
    return [d[0] + (mx / m) * round * (1 / sin - 1), d[1] + (my / m) * round * (1 / sin - 1), slack];
  }) };
}
function hull(path) { // the tightest shape around the points without any dents
  const p = [...path].sort((a, b) => a[0] - b[0] || a[1] - b[1]), side = (list) => { const o = []; for (const q of list) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
  return [...side(p), ...side(p.reverse())];
}
