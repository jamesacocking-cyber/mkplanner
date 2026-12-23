// Checks for the wallpaper creator's cut-out: from the model's answers to a clean board. The model itself doesn't
// run here, and no photos are used: boards, desks and the model's answers are all drawn.
import assert from 'node:assert/strict';
import { boxBlur, count, distanceTo, resizeMap, shrink } from '../src/cutout-tools.js';
import { addRoom, middle, rimDesk } from '../src/cutout-room.js';
import { boardLike, fillGaps, outline } from '../src/cutout-mask.js';
import { boxOf, cover, finish, finishByHand, paths } from '../src/cutout-edge.js';
import { addDot, fourCorners, lineOf, loopFrom, moveDot, removeDot, settle } from '../src/outline-path.js';
import { setPictureSize } from '../src/onnx-size.js';

// ---- drawing: a shape is a function of x, y that says whether a spot is in it
const W = 512, H = 384;
const each = (w, h, f) => { for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) f(x + 0.5, y + 0.5, i); };
const mask = (shape, w = W, h = H) => { const m = new Uint8Array(w * h); each(w, h, (x, y, i) => { m[i] = shape(x, y) ? 1 : 0; }); return m; };
const look = (shape) => boxBlur(Float32Array.from(mask(shape)), W, H, 1); // an answer of the model: 1 on the board, soft at its edge
const paint = (colour, w = W, h = H) => { const p = new Uint8ClampedArray(w * h * 4); each(w, h, (x, y, i) => { p.set(colour(x, y), i * 4); p[i * 4 + 3] = 255; }); return p; };
const block = (cx, cy, w, h, deg = 0, r = 0) => { // a tilted rectangle with round corners; also gives the spot in the rectangle's own terms
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return (x, y) => {
    const u = (x - cx) * c + (y - cy) * s + w / 2, v = (y - cy) * c - (x - cx) * s + h / 2; if (u < 0 || v < 0 || u > w || v > h) return null;
    return Math.hypot(Math.max(0, r - Math.min(u, w - u)), Math.max(0, r - Math.min(v, h - v))) > r ? null : [u, v];
  };
};
const CASE = [58, 60, 66], KEY = [226, 224, 216], DESK = [150, 128, 104];
const keys = (at) => { const u = (at[0] - 9) % 24, v = (at[1] - 9) % 24; return at[0] > 9 && at[1] > 9 && u > 2 && v > 2 && u < 22 && v < 22; };
const scene = (board, extra = () => null) => (x, y) => { const at = board(x, y); return at ? (keys(at) ? KEY : CASE) : extra(x, y) ?? DESK.map((v) => v + x / 40); };
const same = (a, b) => { let both = 0, any = 0; for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; any += a[i] | b[i]; } return both / any; };
const is = (got, shape, name, least = 0.985) => { const s = same(got, mask(shape)); assert.ok(s > least, `${name}: ${(s * 100).toFixed(1)}% the same`); };

// ---- the small tools
{
  const dot = new Uint8Array(100); dot[55] = 1; const d = distanceTo(dot, 1, 10, 10);
  assert.equal(d[55], 0); assert.equal(d[58], 3); assert.ok(Math.abs(d[0] - Math.hypot(5, 5)) < 1e-4, 'distance across the diagonal');
  assert.deepEqual([...resizeMap(Float32Array.from([0, 1]), 2, 1, 4, 1)], [0, 0.25, 0.75, 1]);
  assert.deepEqual([...shrink(Uint8ClampedArray.from([0, 0, 0, 255, 100, 50, 20, 255]), 2, 1, 1, 1)], [50, 25, 10, 255]);
  const ring = mask((x, y) => Math.abs(Math.hypot(x - 20, y - 20) - 12) < 2, 40, 40); assert.equal(fillGaps(ring, 40, 40)[20 * 40 + 20], 1, 'closed in');
  const bay = mask((x, y) => x > 20 && !(x > 30 && y > 15 && y < 25), 40, 40); assert.equal(fillGaps(bay, 40, 40)[20 * 40 + 39], 1, 'closed in by the edge of the photo');
  assert.ok(boardLike(mask(block(256, 190, 380, 150, 8)), W, H) > 0.98, 'a rectangle is shaped like a board');
  assert.ok(boardLike(mask((x, y) => x + y < 500 && !(x > 60 && y > 60)), W, H) < 0.6, 'an L is not');
}

// ---- a space bar that some of the looks lose, a cable that some of them keep
{
  const board = block(256, 200, 380, 150, 8), bar = (x, y) => { const at = board(x, y); return at && at[1] > 118 && at[0] > 105 && at[0] < 250; };
  const cable = (x, y) => y < 140 && Math.abs(x - 300 - Math.sin(y / 20) * 8) < 3, photo = paint(scene(board));
  const lost = look((x, y) => board(x, y) && !bar(x, y)), whole = look((x, y) => board(x, y) || cable(x, y));
  is(outline([lost, whole, lost], W, H, photo), board, 'space bar back, cable gone');
  const holes = look((x, y) => { const at = board(x, y); return at && !(at[1] > 40 && at[1] < 70 && at[0] > 60 && at[0] < 360 && at[0] % 60 < 30); });
  is(outline([holes, holes], W, H, photo), board, 'dropped keys filled in');
}

// ---- a board that runs off the photo, with keys missing right at the photo's edge
{
  const board = block(430, 190, 460, 170), photo = paint(scene(board));
  is(outline([look((x, y) => board(x, y) && !(x > 440 && y > 150 && y < 220))], W, H, photo), board, 'half a board');
}

// ---- flat coloured circles on a desk mat, taken for a part of the board
{
  const board = block(256, 200, 360, 150), circle = (x, y) => Math.hypot(x - 120, y - 120) < 62 || Math.hypot(x - 390, y - 290) < 58;
  const photo = paint(scene(board, (x, y) => (circle(x, y) ? [212, 60, 48] : null)));
  is(outline([look((x, y) => board(x, y) || circle(x, y))], W, H, photo), board, 'circles dropped');
}

// ---- the photo with room around it
{
  const board = block(420, 190, 400, 560), photo = paint(scene(board)), rim = rimDesk(shrink(photo, W, H, 256, 192), 256, 192); // desk on the left, keys to the right
  assert.ok(rim.share > 0.4 && rim.share < 0.65, `desk along ${(rim.share * 100).toFixed(0)}% of the photo's edge`);
  assert.equal(rim.desk[10], 1); assert.equal(rim.desk[230], 0);
  const s = 120, size = 200, small = shrink(photo, W, H, s, s), roomy = addRoom(small, s, size, W / H), px = (x, y) => [...roomy.subarray((y * size + x) * 4, (y * size + x) * 4 + 3)];
  for (let y = 0; y < s; y += 17) for (let x = 0; x < s; x += 13) assert.ok(px(x + 40, y + 40).every((v, k) => Math.abs(v - small[(y * s + x) * 4 + k]) <= 1), 'the photo itself is untouched');
  for (const [x, y] of [[3, 100], [60, 3], [196, 100], [150, 197]]) assert.ok(px(x, y).every((v, k) => Math.abs(v - DESK[k]) < 16), `desk goes on at ${x}, ${y}: ${px(x, y)}`);
  const n = Float32Array.from({ length: size * size }, (_, i) => i), mid = middle(n, size, s); assert.equal(mid[0], 40 * size + 40); assert.equal(mid.at(-1), 159 * size + 159);

  // a close-up: the normal looks see next to nothing, the roomy one finds the board
  const none = look((x, y) => Math.hypot(x - 300, y - 100) < 12), found = look(board);
  is(outline([none, none], W, H, photo, [found]), board, 'close-up');
  // a busy desk: the roomy look takes the whole photo for the board
  const full = block(256, 190, 330, 130, 5), all = look(() => true); is(outline([look(full)], W, H, paint(scene(full)), [all]), full, 'busy desk');
}

// ---- the final edge: right on the photo's own, with none of the desk's colour left
{
  const square = [[[2, 2], [8, 2], [8, 8], [2, 8]]]; assert.ok(Math.abs(cover(square, 1, 1, 10, 0, 10).reduce((a, b) => a + b, 0) - 36) < 1e-3, 'exact area');
  const disc = Float32Array.from(mask((x, y) => Math.hypot(x - 50, y - 50) < 30, 100, 100)), area = cover(paths(boxBlur(disc, 100, 100, 1), 100, 100), 2, 2, 200, 0, 200).reduce((a, b) => a + b, 0) / 4;
  assert.ok(Math.abs(area / (Math.PI * 900) - 1) < 0.01, `a circle's path: ${area.toFixed(0)} of ${(Math.PI * 900).toFixed(0)}`);

  const k = 3, w = W * k, h = H * k, big = block(256 * k, 200 * k, 380 * k, 150 * k, 8, 8 * k), size = (380 * 150 - (4 - Math.PI) * 64) * k * k, photo = paint((x, y) => (big(x, y) ? CASE : DESK), w, h), board = block(256, 200, 380, 150, 8, 8), rough = block(257.5, 199, 384, 147, 8, 6);
  const looks = [{ size: 256, data: resizeMap(look(rough), W, H, 256, 256) }]; finish(outline([look(rough)], W, H, paint(scene(board))), W, H, looks, photo, w, h);
  let sum = 0, off = 0, wrong = 0; each(w, h, (x, y, i) => { const a = photo[i * 4 + 3], inside = big(x, y); sum += a / 255; if ((a > 127) !== !!inside) off++; if (a > 20 && Math.abs(photo[i * 4] - CASE[0]) > 14) wrong++; });
  assert.ok(Math.abs(sum / size - 1) < 0.004, `the cut-out has the board's size (${(sum / size).toFixed(4)})`);
  assert.ok(off < 0.004 * sum, `${off} pixels on the wrong side of the edge`); assert.ok(wrong < 40, `${wrong} pixels still have the desk's colour`);
  const b = boxOf(photo, w, h); assert.ok(b.x > 100 && b.w < w - 200, 'cropped to the board');
}

// ---- the outline fitted by hand
{
  const corners = (cx, cy, w, h, deg, r) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { // the middles of the round corners
    const a = (deg * Math.PI) / 180, x = u * (w / 2 - r * (1 - Math.SQRT1_2)), y = v * (h / 2 - r * (1 - Math.SQRT1_2)); return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
  });
  const by = (dots, off, slack = 4) => ({ dots: dots.map(([x, y], i) => [x + off[i][0], y + off[i][1], slack]), lines: dots.map(() => null) }); // points placed by hand, each a bit off
  const filled = (line, w = W, h = H) => Uint8Array.from(cover([line.points], 1, 1, w, 0, h), (v) => (v > 0.5 ? 1 : 0)), text = (points) => points.map(String).sort();
  const size = [256, 200, 380, 150, 8, 8], board = block(...size), photo = paint(scene(board)), path = paths(look(board), W, H)[0], auto = loopFrom(path, W, H), n = auto.dots.length;

  assert.ok(n >= 4 && n <= 8, `${n} points on a plain board`);
  assert.deepEqual(text(lineOf(auto, 8, W, H).points), text(path), 'an outline nobody touched is the automatic one');
  const line = auto.lines[0], half = line[Math.floor(line.length / 2)], more = addDot(auto, 0, [...half, 4]);
  assert.equal(more.dots.length, n + 1); assert.deepEqual(text(lineOf(more, 8, W, H).points), text(path), 'another point on the line leaves it as it is');
  const moved = moveDot(auto, 1, [300, 90, 4]); assert.deepEqual(moved.lines.map((l, i) => l === auto.lines[i]), auto.lines.map((_, i) => i > 1), 'only the lines next to a moved point change');
  assert.ok(auto.lines.every(Boolean) && auto.dots.length === n, 'and the outline from before is still there, to undo it');
  assert.deepEqual(removeDot(more, 1).lines.map(Boolean), auto.lines.map((_, i) => i > 0), 'a straight line where a point was taken away');

  const rough = by(corners(...size), [[3, -2], [-2, 3], [2, 3], [-3, -3]]), raw = lineOf(rough, 8, W, H), done = settle(raw, photo, W, H);
  assert.ok(same(filled(raw), mask(board)) < 0.98, 'points placed roughly …'); is(filled(done), board, '… and the lines find the edge', 0.99);
  assert.ok(done.points.every((p, i) => Math.hypot(p[0] - raw.points[i][0], p[1] - raw.points[i][1]) <= raw.free[i] * 1.5 + 0.5), 'without going far');
  const lit = paint((x, y) => { const at = board(x, y); return at ? (at[0] < 5 ? [186, 188, 184] : CASE) : [238, 236, 232]; }); // a bright desk, and light on the left bevel
  const m = filled(settle(lineOf(by(corners(...size), [[3, 0], [0, 0], [0, 0], [3, 0]]), 8, W, H), lit, W, H)); let kept = 0, whole = 0; each(W, H, (x, y, q) => { const at = board(x, y); if (at && at[0] < 5) { whole++; kept += m[q]; } });
  assert.ok(kept / whole > 0.95, `the bevel is a part of the board, even if the points sit nearer to its inner edge: ${((100 * kept) / whole).toFixed(0)}% of it kept`);
  const four = fourCorners(path, 8, W, H); assert.equal(four.dots.length, 4); is(filled(settle(lineOf(four, 8, W, H), photo, W, H)), board, 'four corners from the automatic outline', 0.99);
  const start = fourCorners(null, 8, W, H), first = lineOf(start, 8, W, H); assert.ok(start.dots.every(([x, y]) => x > 0 && y > 0 && x < W && y < H)); assert.deepEqual(settle(first, photo, W, H).points, first.points, 'the first rectangle waits to be moved');

  const off = block(430, 190, 460, 170), some = by([[200, 105], [W, 105], [W, 275], [200, 275]], [[3, 2], [0, -3], [0, 3], [-2, -3]]), end = settle(lineOf(some, 0, W, H), paint(scene(off)), W, H);
  is(filled(end), off, 'half a board, by hand', 0.99); assert.ok(end.points.filter((p) => p[0] === W).length > 150, 'it still ends at the edge of the photo');

  const k = 3, w = W * k, h = H * k, times = (m) => size.map((v, i) => (i === 4 ? v : v * m)), big = block(...times(k)), large = paint((x, y) => (big(x, y) ? CASE : DESK), w, h), all = (380 * 150 - (4 - Math.PI) * 64) * k * k;
  const close = settle(lineOf(by(corners(...times(2)), [[5, -4], [-4, 5], [4, 5], [-5, -5]], 8), 16, W * 2, H * 2), shrink(large, w, h, W * 2, H * 2), W * 2, H * 2);
  finishByHand([{ points: close.points.map(([x, y]) => [x / W / 2, y / H / 2]), free: close.free }], 1, large, w, h);
  let sum = 0, wrong = 0; each(w, h, (x, y, i) => { sum += large[i * 4 + 3] / 255; if (large[i * 4 + 3] > 20 && Math.abs(large[i * 4] - CASE[0]) > 14) wrong++; });
  assert.ok(Math.abs(sum / all - 1) < 0.006, `cut along the line: ${(sum / all).toFixed(4)} of the board`); assert.ok(wrong < 60, `${wrong} pixels still have the desk's colour`);
}

// ---- the model file, rewritten for another picture size: a tiny file with the same parts
{
  const num = (v) => { const o = []; do { o.push((v % 128) | (v > 127 ? 128 : 0)); v = Math.floor(v / 128); } while (v); return o; };
  const int = (no, v) => [...num(no * 8), ...num(v)], part = (no, b) => [...num(no * 8 + 2), ...num(b.length), ...b], text = (no, s) => part(no, [...Buffer.from(s)]);
  const longs = (...v) => [...new Uint8Array(new BigInt64Array(v.map(BigInt)).buffer)];
  const port = (name, ...dims) => [...text(1, name), ...part(2, part(1, [...int(1, 1), ...part(2, dims.flatMap((d) => part(1, int(1, d))))]))];
  const node = (op, ins, out, ...more) => part(1, [...ins.flatMap((n) => text(1, n)), ...text(2, out), ...text(4, op), ...more.flat()]);
  const file = Uint8Array.from([...int(1, 8), ...part(7, [
    ...node('Constant', [], 'c', part(5, [...text(1, 'value'), ...part(5, [...int(1, 2), ...part(9, longs(512, 256))])])), ...node('Concat', ['a', 'c'], 'joined'),
    ...node('Resize', ['x', '', '', 'fixed'], 'r1'), ...node('Resize', ['x', '', '', 'joined'], 'r2'),
    ...part(5, [...int(1, 4), ...part(7, [1, 64, ...num(1024), ...num(1024)]), ...text(8, 'fixed')]),
    ...part(11, port('input', 1, 3, 1024, 1024)), ...part(12, port('output', 1, 1, 1024, 1024)), ...part(12, port('spare', 1, 1, 512, 512)), ...part(13, port('r1', 1, 64, 1024, 1024))])]);
  const before = file.length; setPictureSize(file, 576); assert.equal(file.length, before);
  const read = (b, at = 0, end = b.length) => { const out = []; const n = () => { let v = 0, m = 1, c; do { c = b[at++]; v += (c & 127) * m; m *= 128; } while (c & 128); return v; }; while (at < end) { const tag = n(); if ((tag & 7) === 0) out.push([tag >> 3, n()]); else { const l = n(); out.push([tag >> 3, b.slice(at, at + l)]); at += l; } } return out; };
  const all = (b, no) => read(b).filter((e) => e[0] === no).map((e) => e[1]), graph = all(file, 7)[0], name = (b) => Buffer.from(all(b, 1)[0]).toString();
  const dims = (p) => all(all(all(all(p, 2)[0], 1)[0], 2)[0], 1).map((d) => all(d, 1)[0]);
  assert.deepEqual(dims(all(graph, 11)[0]), [1, 3, 576, 576]); assert.deepEqual(all(graph, 12).map(name), ['output'], 'one output left'); assert.deepEqual(dims(all(graph, 12)[0]), [1, 1, 576, 576]);
  assert.equal(all(graph, 13).length, 0, 'old in-between sizes are gone');
  const sizes = [...all(all(graph, 5)[0], 7)[0]]; assert.deepEqual(sizes, [1, 64, ...num(576), ...num(576)]);
  const constant = all(all(all(graph, 1)[0], 5)[0], 5)[0]; assert.deepEqual([...new BigInt64Array(Uint8Array.from(all(constant, 9)[0]).buffer)], [288n, 144n]);
}

console.log('Cut-out: all checks passed');
