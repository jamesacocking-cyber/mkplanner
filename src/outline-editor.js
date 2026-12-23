// Fitting a board's outline by hand: the photo fills a window, with the outline on it as points to drag. This is only
// the window. The outline's geometry is in src/outline-path.js, the final cut in src/cutout-worker.js.
import { clamp } from './cutout-tools.js';
import { paths, pathSize } from './cutout-edge.js';
import { cutAlong } from './cutout.js';
import { addDot, fourCorners, lineOf, loopFrom, moveDot, reachOf, removeDot, settle } from './outline-path.js';

const $ = (id) => document.getElementById(id), box = $('fit'), view = $('fitView'), ctx = view.getContext('2d');
const ORANGE = '#f26b1d', ROUND = 12, CALM = matchMedia('(prefers-reduced-motion: reduce)');
let E = null; // the photo that's open, its outline, and how it's shown
// E.now is { loops, round, snap } and never changes in place, so E.past and E.future are simply lists of those.
// Positions on the photo are in pixels of a copy that's at most 1024 px long (E.w × E.h), shown E.s times as big, from E.x, E.y.

// Opens the window. Gives null if nothing was changed, or else the new cut-out, and in `hand` all it takes to go on
// from there another time (null if it's the automatic outline again). { again: true } asks for an automatic one, if
// there never was any.
export function fitOutline({ img, cut, hand, light }) {
  if (E) return Promise.resolve(null);
  const { w, h } = pathSize(img.width, img.height), unit = Math.max(w, h) / 1024, copy = Math.min(1, (light ? 1400 : 2200) / Math.max(img.width, img.height));
  const auto = hand ? hand.auto : cut && traced(cut, w, h), own = auto?.length ? auto.map((p) => loopFrom(p, w, h)) : null;
  const now = hand ? { loops: hand.loops, round: hand.round, snap: hand.snap } : { loops: own ?? [fourCorners(null, 0, w, h)], round: ROUND, snap: true };
  return new Promise((done) => {
    E = { img, w, h, unit, light, auto, own, now, done, fresh: !cut, past: [], future: [], sel: null, lines: new WeakMap(), pts: new Map(), touch: matchMedia('(pointer: coarse)').matches,
      pic: picture(img, img.width * copy, img.height * copy), small: picture(img, w, h).getContext('2d').getImageData(0, 0, w, h).data };
    say(''); $('fitAsk').hidden = true; busy(false); sync(); box.showModal(); measure(true); view.focus();
  });
}
function picture(img, w, h) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c;
}
function traced(cut, w, h) { // the automatic outline, read from the cut-out's own edge
  const r = cut.rect ?? { x: 0, y: 0, W: cut.width, H: cut.height }, kx = w / r.W, ky = h / r.H, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cut, r.x * kx, r.y * ky, cut.width * kx, cut.height * ky);
  const d = x.getImageData(0, 0, w, h).data; return paths(Float32Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] / 255), w, h);
}

// ---------- the outline ----------
const round = () => E.now.round * E.unit;
function lineFor(loop) { // the finished line of a loop, worked out once
  const { snap } = E.now, had = E.lines.get(loop); if (had?.snap === snap && had.round === E.now.round) return had.line;
  const line = lineOf(loop, round(), E.w, E.h), done = snap ? settle(line, E.small, E.w, E.h) : line; E.lines.set(loop, { snap, round: E.now.round, line: done }); return done;
}
const swap = (loops, k, loop) => loops.map((l, q) => (q === k ? loop : l));
const bent = () => E.now.loops.some(({ lines }) => lines.some((l, i) => !l && !lines.at(i - 1))); // is there a corner that was made by hand?
const removable = () => E.sel && (E.now.loops[E.sel.k].dots.length > 3 || E.now.loops.length > 1);
function change(next, before = E.now) { E.past.push(before); E.future = []; E.now = { ...E.now, ...next }; sync(); redraw(); }
function step(from, to) { if (!from.length) return; to.push(E.now); E.now = from.pop(); E.sel = null; E.glide = null; sync(); redraw(); }
function remove(goOn) {
  if (!removable()) return; const { k, i } = E.sel, { loops } = E.now, n = loops[k].dots.length;
  E.sel = goOn && n > 3 ? { k, i: i % (n - 1) } : null; // three points are the least: one less, and that part of the outline goes
  change({ loops: n > 3 ? swap(loops, k, removeDot(loops[k], i)) : loops.filter((_, q) => q !== k) });
}
function place([x, y]) { // a point stays on the photo, and holds on to its edge a little
  const near = 3 / E.s, put = (v, m) => (v < near ? 0 : v > m - near ? m : v);
  return [put(x, E.w), put(y, E.h), clamp(6 / E.s, E.unit, reachOf(E.w, E.h))]; // the closer the look, the closer the line stays to the point
}

// ---------- drawing ----------
const redraw = () => { if (E && !E.due) { E.due = true; requestAnimationFrame(paint); } };
function measure(fresh) { // the window's size, and on opening the whole photo in it
  if (!E) return; const r = view.parentElement.getBoundingClientRect(); if (!r.width) return;
  const whole = fresh || E.s <= E.least * 1.001; Object.assign(E, { cw: r.width, ch: r.height, dpr: Math.min(3, devicePixelRatio || 1) });
  view.width = Math.round(E.cw * E.dpr); view.height = Math.round(E.ch * E.dpr);
  E.pad = E.touch ? 30 : 36; E.foot = 64; // room at the sides, where a phone's own back gesture starts, and below, for the zoom buttons
  E.least = Math.min((E.cw - 2 * E.pad) / E.w, (E.ch - E.pad - E.foot) / E.h);
  if (whole) E.s = E.least; zoom(1, E.cw / 2, E.ch / 2);
}
function zoom(by, cx, cy) { // around a spot on the screen
  const s = clamp(E.s * by, E.least, Math.max(6 / E.unit, E.least * 4)); E.x = cx - ((cx - (E.x ?? 0)) * s) / E.s; E.y = cy - ((cy - (E.y ?? 0)) * s) / E.s; E.s = s; hold();
}
function hold() { // the photo can't be moved out of sight
  const put = (v, size, room, end) => (size + E.pad + end <= room ? Math.min((room - size) / 2, room - end - size) : clamp(v, room - end - size, E.pad));
  E.x = put(E.x, E.w * E.s, E.cw, E.pad); E.y = put(E.y, E.h * E.s, E.ch, E.foot); redraw();
}
function shown(k, t) { // a loop's line as it's drawn right now
  const loop = E.now.loops[k]; if (E.drag?.line && E.drag.k === k) return E.drag.line;
  const line = lineFor(loop), g = E.glide; if (g?.loop !== loop) return line;
  const f = 1 - (1 - clamp((t - g.t0) / 160, 0, 1)) ** 3; if (f >= 1) { E.glide = null; return line; }
  redraw(); return { ...line, points: line.points.map((p, i) => { const q = g.from[i]; return q ? [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f] : p; }) };
}
function scene(x, y, s, path) { // the photo, dark outside the outline
  const pic = E.w * s * E.dpr > E.pic.width * 1.2 ? E.img : E.pic; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pic, 0, 0, E.w, E.h); ctx.fillStyle = 'rgba(14,14,16,.7)'; ctx.fillRect(0, 0, E.w, E.h);
  ctx.save(); ctx.clip(path); ctx.drawImage(pic, 0, 0, E.w, E.h); ctx.restore();
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3.6 / s; ctx.stroke(path); ctx.strokeStyle = ORANGE; ctx.lineWidth = 1.8 / s; ctx.stroke(path); ctx.restore();
}
function paint(t) {
  if (!E) return; E.due = false; const { s, x, y, sel } = E, path = new Path2D(); E.at = [];
  E.now.loops.forEach((_, k) => { const l = shown(k, t); l.points.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); path.closePath(); E.at.push(l); });
  ctx.setTransform(E.dpr, 0, 0, E.dpr, 0, 0); ctx.clearRect(0, 0, E.cw, E.ch); scene(x, y, s, path);
  const spot = (p, on) => { ctx.beginPath(); ctx.arc(x + p[0] * s, y + p[1] * s, E.touch ? 8 : 6.5, 0, 7); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 4 * E.dpr; ctx.fillStyle = on ? ORANGE : '#fff'; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 2.5; ctx.strokeStyle = on ? '#fff' : ORANGE; ctx.stroke(); };
  E.at.forEach((l, k) => l.starts.forEach((i, q) => { if (!(sel?.k === k && sel.i === q)) spot(l.points[i], false); }));
  if (sel) spot(E.at[sel.k].points[E.at[sel.k].starts[sel.i]], true);
  if (E.drag?.line) glass(E.drag, path);
}
function glass({ dot, px, py }, path) { // a magnifier next to the finger, on the point that's being moved
  const r = E.touch ? 64 : 58, off = E.touch ? 104 : 88, s = Math.max(E.s * 2.5, 2.4 / E.unit), up = py - off - r > 4;
  const cx = up ? clamp(px, r + 4, E.cw - r - 4) : px > E.cw / 2 ? px - off : px + off, cy = up ? py - off : Math.max(r + 4, py - 20);
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = '#26262a'; ctx.fill(); ctx.save(); ctx.clip(); scene(cx - dot[0] * s, cy - dot[1] * s, s, path); ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
}

// ---------- mouse and fingers ----------
const spotOf = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function under([px, py], touch) { // the point under the pointer, or else the line
  let dot = null, line = null, a = touch ? 28 : 13, b = touch ? 20 : 9; const far = (p) => Math.hypot(E.x + p[0] * E.s - px, E.y + p[1] * E.s - py);
  E.at.forEach(({ points, starts }, k) => {
    starts.forEach((i, q) => { const d = far(points[i]); if (d < a) { a = d; dot = { k, i: q }; } });
    points.forEach((p, at) => { const d = far(p); if (d < b) { b = d; line = { k, at }; } });
  });
  if (!dot && line) line.i = E.at[line.k].starts.findLastIndex((i) => i <= line.at);
  return { dot, line: dot ? null : line };
}
function add({ k, i, at }) { // a point on the line; the line itself stays as it is
  const loop = E.now.loops[k], line = lineFor(loop), dot = place(line.points[at]); if (at === line.starts[i]) at++;
  return { loop: addDot(loop, i, dot), line: { ...line, starts: [...line.starts.slice(0, i + 1), at, ...line.starts.slice(i + 1)] } };
}
function drag(d, x, y) { // moves a point: its two lines are straight while it moves, the others stay
  d.dot = place([x, y]); d.px = E.x + d.dot[0] * E.s; d.py = E.y + d.dot[1] * E.s;
  const loop = moveDot(d.loop, d.i, d.dot), n = loop.dots.length, raw = lineOf(loop, round(), E.w, E.h), points = [], starts = [];
  for (let q = 0; q < n; q++) { const l = q === d.i || q === (d.i + n - 1) % n ? raw : d.base; starts.push(points.length); for (const p of l.points.slice(l.starts[q], l.starts[q + 1])) points.push(p); }
  d.line = { points, starts }; E.now = { ...E.now, loops: swap(E.now.loops, d.k, loop) }; redraw();
}
function drop(d) { // it's let go: the line slides onto the board's edge
  const loop = E.now.loops[d.k], raw = lineOf(loop, round(), E.w, E.h), n = loop.dots.length, two = [d.i, (d.i + n - 1) % n];
  E.drag = null; if (!CALM.matches) E.glide = { loop, t0: performance.now(), from: raw.points.map((p, i) => (two.some((q) => i >= raw.starts[q] && i < (raw.starts[q + 1] ?? Infinity)) ? p : null)) };
  E.past.push(d.before); E.future = []; sync(); redraw();
}
const letGo = () => { if (E.drag?.before) { E.now = E.drag.before; } E.drag = null; sync(); redraw(); }; // as if it hadn't been touched

view.addEventListener('pointerdown', (e) => {
  if (!E || E.busy || !E.at || (e.pointerType === 'mouse' && e.button > 1)) return;
  const p = spotOf(e), touch = e.pointerType !== 'mouse'; view.setPointerCapture(e.pointerId); E.pts.set(e.pointerId, p);
  if (E.pts.size > 1) { letGo(); E.pinch = null; return; } // two fingers: zoom
  const { dot, line } = e.button === 1 ? {} : under(p, touch); E.glide = null; E.touch = touch;
  if (dot) { const at = E.at[dot.k].points[E.at[dot.k].starts[dot.i]]; E.sel = dot; E.drag = { kind: 'dot', ...dot, p, off: [at[0] - (p[0] - E.x) / E.s, at[1] - (p[1] - E.y) / E.s] }; } else E.drag = line ? { kind: 'line', line0: line, p } : { kind: 'pan', p, x: E.x, y: E.y };
  sync(); redraw();
});
view.addEventListener('pointermove', (e) => {
  if (!E?.at) return; const p = spotOf(e), d = E.drag;
  if (!E.pts.has(e.pointerId)) { if (!E.busy) { const { dot, line } = under(p, false); view.style.cursor = dot ? 'grab' : line ? 'copy' : E.s > E.least * 1.01 ? 'move' : 'default'; } return; }
  E.pts.set(e.pointerId, p);
  if (E.pts.size === 2) {
    const [a, b] = [...E.pts.values()], now = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }, was = E.pinch; E.pinch = now;
    if (was) { E.x += now.x - was.x; E.y += now.y - was.y; zoom(now.d / Math.max(1, was.d), now.x, now.y); } return;
  }
  if (!d || (!d.moved && Math.hypot(p[0] - d.p[0], p[1] - d.p[1]) < (E.touch ? 6 : 3))) return;
  if (!d.moved) {
    d.moved = true; view.style.cursor = d.kind === 'pan' ? 'move' : 'grabbing'; if (d.kind !== 'pan') d.before = E.now;
    if (d.kind === 'line') { const { loop, line } = add(d.line0), at = line.points[line.starts[d.line0.i + 1]]; Object.assign(d, { kind: 'dot', k: d.line0.k, i: d.line0.i + 1, loop, base: line, off: [at[0] - (d.p[0] - E.x) / E.s, at[1] - (d.p[1] - E.y) / E.s] }); E.sel = { k: d.k, i: d.i }; } else if (d.kind === 'dot') { d.loop = E.now.loops[d.k]; d.base = lineFor(d.loop); }
  }
  if (d.kind === 'pan') { E.x = d.x + p[0] - d.p[0]; E.y = d.y + p[1] - d.p[1]; hold(); } else drag(d, (p[0] - E.x) / E.s + d.off[0], (p[1] - E.y) / E.s + d.off[1]);
});
view.addEventListener('pointerup', (e) => {
  if (!E?.pts.delete(e.pointerId)) return; E.pinch = null; view.style.cursor = ''; const d = E.drag; if (!d) return;
  if (d.kind === 'pan') { E.drag = null; if (!d.moved) { E.sel = null; sync(); redraw(); } return; }
  if (d.moved) { E.tap = null; drop(d); return; }
  E.drag = null; const t = e.timeStamp, twice = d.kind === 'dot' && E.tap && t - E.tap.t < 400 && E.tap.k === d.k && E.tap.i === d.i; E.tap = d.kind === 'dot' && !twice ? { t, k: d.k, i: d.i } : null;
  if (twice) remove(false); else if (d.kind === 'line') { const { loop } = add(d.line0); change({ loops: swap(E.now.loops, d.line0.k, loop) }); E.sel = { k: d.line0.k, i: d.line0.i + 1 }; sync(); }
});
view.addEventListener('pointercancel', (e) => { if (E?.pts.delete(e.pointerId)) { E.pinch = null; letGo(); } });
view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('wheel', (e) => { e.preventDefault(); if (E && !E.drag) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015) * (e.deltaMode ? 20 : 1)), ...spotOf(e)); }, { passive: false });
new ResizeObserver(() => measure(false)).observe(view.parentElement);

// ---------- buttons and keys ----------
function sync() {
  $('fitUndo').disabled = !E.past.length; $('fitRemove').disabled = !removable(); $('fitSnap').checked = E.now.snap; $('fitRound').value = E.now.round; $('fitRound').disabled = !bent();
  $('fitAuto').hidden = !E.own && E.fresh; $('fitAuto').disabled = E.now.loops === E.own;
}
function busy(on) { E.busy = on; $('fitSave').textContent = on ? 'Cutting…' : 'Save'; for (const el of box.querySelectorAll('button, input')) el.disabled = on; if (!on) sync(); }
const say = (t) => { $('fitSay').textContent = t; $('fitSay').hidden = !t; };
function close(out) { const { done } = E; E = null; if (box.open) box.close(); done(out); }
function ask(question, yes, go) { $('fitAsk').firstElementChild.textContent = question; $('fitLeave').textContent = yes; $('fitLeave').onclick = go; $('fitAsk').hidden = false; $('fitStay').focus(); }
const leave = () => { if (E.busy) return; if (E.past.length) ask('Leave without saving your outline?', 'Leave', () => close(null)); else close(null); };
async function save() {
  if (E.busy) return; const { loops, snap } = E.now, me = E; if (!E.past.length && !E.fresh) { close(null); return; }
  say(''); busy(true); E.glide = null; await new Promise((r) => setTimeout(r, 30));
  try {
    const lines = loops.map(lineFor).map(({ points, free }) => ({ points: points.map(([x, y]) => [x / me.w, y / me.h]), free: free.map((f) => (snap ? f : 0)) }));
    const cut = await cutAlong(me.img, lines, { light: me.light });
    if (E === me) close({ cut, hand: loops === me.own ? null : { ...me.now, auto: me.auto } });
  } catch (e) { console.error(e); if (E === me) { busy(false); say(e.plain ? e.message : `That didn't work (${e.message}). Closing other tabs and apps can help.`); } }
}
$('fitUndo').onclick = () => step(E.past, E.future);
$('fitRemove').onclick = () => remove(true);
$('fitAuto').onclick = () => { if (E.own) { E.sel = null; change({ loops: E.own }); } else ask('Swap your outline for the automatic one?', 'Swap', () => close({ again: true })); };
$('fitCorners').onclick = () => { // the largest part of the outline, or of the automatic one, says roughly where the board is
  const all = (E.auto ?? []).slice().sort((a, b) => b.length - a.length); E.sel = null; change({ loops: [fourCorners(all[0] ?? null, round(), E.w, E.h)] });
};
$('fitSnap').onchange = () => change({ snap: $('fitSnap').checked });
let before = null, wait = 0;
$('fitRound').oninput = () => { before ??= E.now; E.now = { ...E.now, round: Number($('fitRound').value) }; clearTimeout(wait); wait = setTimeout(redraw, 40); };
$('fitRound').onchange = () => { if (before) { E.past.push(before); E.future = []; before = null; sync(); redraw(); } };
$('fitIn').onclick = () => zoom(1.5, E.cw / 2, E.ch / 2); $('fitOut').onclick = () => zoom(1 / 1.5, E.cw / 2, E.ch / 2); $('fitWhole').onclick = () => zoom(0, 0, 0);
$('fitCancel').onclick = leave; $('fitSave').onclick = save;
$('fitStay').onclick = () => { $('fitAsk').hidden = true; view.focus(); };
box.addEventListener('cancel', (e) => { e.preventDefault(); if (E) leave(); }); // Esc, or a phone's back button
box.addEventListener('close', () => { if (E) close(null); });
box.addEventListener('keydown', (e) => {
  if (!E || E.busy) return; const cmd = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(), go = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
  if (cmd && key === 'z') { if (e.shiftKey) step(E.future, E.past); else step(E.past, E.future); } else if (cmd && key === 'y') step(E.future, E.past);
  else if (e.target !== view || cmd) return;
  else if (key === 'delete' || key === 'backspace') remove(true);
  else if (key === '+' || key === '=') $('fitIn').onclick(); else if (key === '-') $('fitOut').onclick(); else if (key === '0') $('fitWhole').onclick();
  else if (go && E.sel) { // a hair to the side
    const { k, i } = E.sel, loop = E.now.loops[k], l = lineFor(loop), at = E.nudge === loop ? loop.dots[i] : l.points[l.starts[i]], by = (e.shiftKey ? 8 : 1) / E.s;
    const next = moveDot(loop, i, place([at[0] + go[0] * by, at[1] + go[1] * by])), loops = swap(E.now.loops, k, next); if (E.nudge === loop) { E.now = { ...E.now, loops }; redraw(); } else change({ loops }); E.nudge = next;
  } else return;
  e.preventDefault();
});
window.__fit = () => E?.at && { dots: E.at.flatMap((l) => l.starts.map((i) => [E.x + l.points[i][0] * E.s, E.y + l.points[i][1] * E.s])), view: [E.x, E.y, E.s], size: [E.w, E.h], now: E.now, line: E.at, undo: E.past.length, redo: E.future.length, sel: E.sel }; // for tests, like __wp
