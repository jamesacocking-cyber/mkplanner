// Rounded UI / bento grids: soft rounded tiles, frosted glass, clay toys, app cards and dashboards.
import { TAU, css, mix, shade, range, clamp, rrect, poly, linear, radial, glow, grain, text, fit, measure, circle, line, clockLine, inkOn, wrap, heart, sparkle } from './kit.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WHITE = [255, 255, 255];

// A grid of cols × rows cells in box b with gap g: cell(col, row, colSpan, rowSpan) gives a box.
function bentoGrid(b, cols, rows, g) {
  const cw = (b.w - g * (cols - 1)) / cols, rh = (b.h - g * (rows - 1)) / rows;
  return (c, r, cs = 1, rs = 1) => ({ x: b.x + c * (cw + g), y: b.y + r * (rh + g), w: cs * cw + (cs - 1) * g, h: rs * rh + (rs - 1) * g });
}
const inset = (b, fx, fy = fx) => ({ x: b.x + b.w * fx, y: b.y + b.h * fy, w: b.w * (1 - 2 * fx), h: b.h * (1 - 2 * fy) });
const pad = (b, d) => ({ x: b.x + d, y: b.y + d, w: b.w - 2 * d, h: b.h - 2 * d });
const paint = (f, alpha = 1) => (Array.isArray(f) || typeof f === 'string' ? css(f, alpha) : f);

// A rounded tile with a soft shadow. o: r (px), alpha, shadowAlpha, blur and dy (u), stroke, width
function tile(ctx, b, fill, u, o = {}) {
  const R = o.r ?? 34 * u;
  ctx.save();
  if (o.shadowAlpha !== 0) { ctx.shadowColor = css(o.shade ?? [0, 0, 0], o.shadowAlpha ?? 0.07); ctx.shadowBlur = (o.blur ?? 34) * u; ctx.shadowOffsetY = (o.dy ?? 12) * u; }
  rrect(ctx, b.x, b.y, b.w, b.h, R); ctx.fillStyle = paint(fill, o.alpha); ctx.fill();
  ctx.restore();
  if (o.stroke) { rrect(ctx, b.x, b.y, b.w, b.h, R); ctx.lineWidth = o.width ?? 1.5 * u; ctx.strokeStyle = paint(o.stroke, o.strokeAlpha); ctx.stroke(); }
}
// A rounded label (right-aligned to x with o.align 'right'); returns its width.
function pill(ctx, x, y, label, size, family, fill, ink, o = {}) {
  const h = size * 2.05, dot = o.dot ? size * 1.05 : 0, w = measure(ctx, label, size, family, o.weight ?? 600) + size * 1.8 + dot;
  const X = o.align === 'right' ? x - w : x;
  rrect(ctx, X, y, w, h, h / 2); ctx.fillStyle = paint(fill, o.alpha); ctx.fill();
  if (o.dot) { circle(ctx, X + size * 1.2, y + h / 2, size * 0.32); ctx.fillStyle = css(o.dot); ctx.fill(); }
  text(ctx, label, X + size * 0.9 + dot, y + h / 2 + size * 0.04, { size, family, weight: o.weight ?? 600, colour: ink, baseline: 'middle', alpha: o.inkAlpha });
  return w;
}
function toggle(ctx, x, y, w, on, col, off = [120, 120, 128]) {
  const h = w * 0.6, p = h * 0.08;
  rrect(ctx, x, y, w, h, h / 2); ctx.fillStyle = on ? css(col) : css(off, 0.3); ctx.fill();
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = h * 0.18; ctx.shadowOffsetY = h * 0.06;
  circle(ctx, on ? x + w - h / 2 : x + h / 2, y + h / 2, h / 2 - p); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
}
// Line icons, centred on x, y, about s across.
function icon(ctx, kind, x, y, s, col, lw) {
  const h = s / 2;
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = css(col); ctx.fillStyle = css(col); ctx.lineWidth = lw ?? s * 0.09; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (kind) {
    case 'home': ctx.moveTo(-h * 0.85, -h * 0.05); ctx.lineTo(0, -h * 0.82); ctx.lineTo(h * 0.85, -h * 0.05); ctx.moveTo(-h * 0.62, -h * 0.25); ctx.lineTo(-h * 0.62, h * 0.78); ctx.lineTo(h * 0.62, h * 0.78); ctx.lineTo(h * 0.62, -h * 0.25); ctx.stroke(); break;
    case 'keyboard': {
      rrect(ctx, -h * 0.95, -h * 0.6, h * 1.9, h * 1.2, h * 0.22); ctx.stroke();
      const k = Math.max(1, ctx.lineWidth * 0.9);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) ctx.fillRect(-h * 0.6 + i * h * 0.3 - k / 2, -h * 0.28 + j * h * 0.27 - k / 2, k, k);
      line(ctx, -h * 0.38, h * 0.3, h * 0.38, h * 0.3); break;
    }
    case 'chart': for (const [i, k] of [[-0.55, 0.45], [0, 0.95], [0.55, 0.7]]) { ctx.moveTo(h * i, h * 0.75); ctx.lineTo(h * i, h * 0.75 - h * 1.5 * k); } ctx.stroke(); break;
    case 'bell': ctx.moveTo(-h * 0.7, h * 0.45); ctx.quadraticCurveTo(-h * 0.52, h * 0.25, -h * 0.52, -h * 0.12); ctx.arc(0, -h * 0.12, h * 0.52, Math.PI, 0); ctx.quadraticCurveTo(h * 0.52, h * 0.25, h * 0.7, h * 0.45); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, h * 0.62, h * 0.17, 0, Math.PI); ctx.stroke(); break;
    case 'gear': circle(ctx, 0, 0, h * 0.32); ctx.stroke(); ctx.beginPath(); for (let i = 0; i < 8; i++) { const t = (i * TAU) / 8; ctx.moveTo(Math.cos(t) * h * 0.58, Math.sin(t) * h * 0.58); ctx.lineTo(Math.cos(t) * h * 0.86, Math.sin(t) * h * 0.86); } ctx.stroke(); break;
    case 'search': circle(ctx, -h * 0.15, -h * 0.15, h * 0.52); ctx.stroke(); line(ctx, h * 0.24, h * 0.24, h * 0.78, h * 0.78); break;
    case 'user': circle(ctx, 0, -h * 0.28, h * 0.34); ctx.stroke(); ctx.beginPath(); ctx.arc(0, h * 0.95, h * 0.78, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); break;
    case 'music': ctx.ellipse(-h * 0.3, h * 0.48, h * 0.3, h * 0.23, -0.35, 0, TAU); ctx.fill(); line(ctx, -h * 0.02, h * 0.42, -h * 0.02, -h * 0.78); ctx.beginPath(); ctx.moveTo(-h * 0.02, -h * 0.78); ctx.quadraticCurveTo(h * 0.42, -h * 0.62, h * 0.6, -h * 0.2); ctx.stroke(); break;
    case 'bolt': poly(ctx, [[h * 0.15, -h * 0.9], [-h * 0.55, h * 0.12], [-h * 0.02, h * 0.12], [-h * 0.2, h * 0.9], [h * 0.55, -h * 0.15], [h * 0.02, -h * 0.15]]); ctx.fill(); break;
    case 'play': poly(ctx, [[-h * 0.4, -h * 0.62], [h * 0.65, 0], [-h * 0.4, h * 0.62]]); ctx.fill(); break;
    case 'pause': rrect(ctx, -h * 0.5, -h * 0.65, h * 0.36, h * 1.3, h * 0.1); ctx.fill(); rrect(ctx, h * 0.14, -h * 0.65, h * 0.36, h * 1.3, h * 0.1); ctx.fill(); break;
    case 'prev': ctx.scale(-1, 1); // falls through: next, mirrored
    case 'next': poly(ctx, [[-h * 0.7, -h * 0.6], [h * 0.3, 0], [-h * 0.7, h * 0.6]]); ctx.fill(); ctx.fillRect(h * 0.36, -h * 0.6, h * 0.22, h * 1.2); break;
    case 'drop': ctx.moveTo(0, -h * 0.85); ctx.bezierCurveTo(h * 0.2, -h * 0.45, h * 0.62, -h * 0.05, h * 0.62, h * 0.3); ctx.arc(0, h * 0.3, h * 0.62, 0, Math.PI); ctx.bezierCurveTo(-h * 0.62, -h * 0.05, -h * 0.2, -h * 0.45, 0, -h * 0.85); ctx.fill(); break;
    case 'layers': [0.38, 0, -0.38].forEach((dy, i) => { poly(ctx, [[-h * 0.82, dy * h], [0, dy * h - h * 0.4], [h * 0.82, dy * h], [0, dy * h + h * 0.4]]); ctx.globalAlpha = [0.45, 0.7, 1][i]; ctx.fill(); }); break;
    case 'bag': rrect(ctx, -h * 0.7, -h * 0.32, h * 1.4, h * 1.12, h * 0.18); ctx.fill(); ctx.beginPath(); ctx.arc(0, -h * 0.32, h * 0.36, Math.PI, 0); ctx.stroke(); break;
    case 'heart': heart(ctx, 0, h * 0.08, s * 0.95); ctx.fill(); break;
    default: circle(ctx, 0, 0, h * 0.6); ctx.stroke();
  }
  ctx.restore();
}
// A smooth line through points (Catmull-Rom as Béziers).
function smooth(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
}
function lineChart(ctx, b, vals, col, u, o = {}) {
  const lo = o.lo ?? Math.min(...vals), hi = o.hi ?? Math.max(...vals);
  const pts = vals.map((v, i) => [b.x + (b.w * i) / (vals.length - 1), b.y + b.h - ((v - lo) / (hi - lo || 1)) * b.h]);
  smooth(ctx, pts); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, b.y, 0, b.y + b.h, [[0, col, o.areaAlpha ?? 0.3], [1, col, 0]]); ctx.fill();
  smooth(ctx, pts); ctx.lineWidth = o.width ?? 3 * u; ctx.strokeStyle = css(col); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  return pts;
}
function ring(ctx, x, y, R, w, frac, col, track) {
  ctx.save(); ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.strokeStyle = css(track[0], track[1]); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.strokeStyle = css(col); ctx.stroke();
  ctx.restore();
}
function donut(ctx, x, y, R, w, parts, cols, gap) {
  const total = parts.reduce((s, p) => s + p, 0);
  let t = -Math.PI / 2;
  ctx.save(); ctx.lineWidth = w;
  parts.forEach((p, i) => { const span = (p / total) * TAU, g = gap / R; ctx.beginPath(); ctx.arc(x, y, R, t + g / 2, t + span - g / 2); ctx.strokeStyle = css(cols[i]); ctx.stroke(); t += span; });
  ctx.restore();
}
// A 60% board as a heatmap: how often each key is pressed, roughly (English letter frequency).
const ROWS60 = [
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['bs', 2]],
  [['tab', 1.5], ['q', 1], ['w', 1], ['e', 1], ['r', 1], ['t', 1], ['y', 1], ['u', 1], ['i', 1], ['o', 1], ['p', 1], ['[', 1], [']', 1], ['\\', 1.5]],
  [['caps', 1.75], ['a', 1], ['s', 1], ['d', 1], ['f', 1], ['g', 1], ['h', 1], ['j', 1], ['k', 1], ['l', 1], [';', 1], ["'", 1], ['enter', 2.25]],
  [['shift', 2.25], ['z', 1], ['x', 1], ['c', 1], ['v', 1], ['b', 1], ['n', 1], ['m', 1], [',', 1], ['.', 1], ['/', 1], ['shift', 2.75]],
  [['ctrl', 1.25], ['win', 1.25], ['alt', 1.25], ['space', 6.25], ['alt', 1.25], ['fn', 1.25], ['menu', 1.25], ['ctrl', 1.25]],
];
const HEAT = { space: 1, e: 0.72, t: 0.55, a: 0.5, o: 0.47, i: 0.45, n: 0.43, s: 0.4, h: 0.38, r: 0.37, d: 0.27, l: 0.25, c: 0.2, u: 0.18, m: 0.16, w: 0.15, f: 0.14, g: 0.13, y: 0.13, p: 0.12, b: 0.09, v: 0.06, k: 0.05, bs: 0.62, enter: 0.3, shift: 0.28, ',': 0.12, '.': 0.14 };
function heatmap(ctx, b, lo, hi, r) {
  const unit = Math.min(b.w / 15, b.h / 5), g = unit * 0.12, x0 = b.x, y0 = b.y + (b.h - unit * 5) / 2;
  ROWS60.forEach((row, j) => {
    let x = x0;
    for (const [k, w] of row) {
      const t = clamp((HEAT[k] ?? 0.04) + (r() - 0.5) * 0.06, 0, 1);
      rrect(ctx, x + g / 2, y0 + j * unit + g / 2, w * unit - g, unit - g, unit * 0.2); ctx.fillStyle = css(mix(lo, hi, Math.sqrt(t))); ctx.fill();
      x += w * unit;
    }
  });
  return unit;
}

// 1. Bento grid: the board as the hero tile of a light bento grid.
const light = {
  name: 'Bento grid', blurb: 'The board as the hero tile of a bento grid, with tiles for its name, keys, switches, colours and sound.',
  defaults: { bg: '#ebeae5', tile: '#ffffff', ink: '#1d1d1f', hero: '#d9e4ef', colours: ['#ff9f0a', '#5e5ce6', '#34c759', '#ff7a9a'], kind: 'Keyboard', keys: '104', switch: 'Tactile', travel: '4.0 mm', sound: 'Thock', tag: 'My board' },
  frame(a) {
    const { W, H, u } = a, g = 22 * u;
    let t;
    if (a.wide) {
      const M = 64 * u, w = Math.min(W - 2 * M, (H - 2 * M) * 2.9), cell = bentoGrid({ x: (W - w) / 2, y: M, w, h: H - 2 * M }, 6, 3, g);
      t = { hero: cell(0, 0, 4, 2), title: cell(4, 0, 2, 1), keys: cell(4, 1), toggle: cell(5, 1), palette: cell(0, 2, 2, 1), travel: cell(2, 2), mascot: cell(3, 2), sound: cell(4, 2, 2, 1) };
    } else {
      const M = 54 * u, top = clockLine(a) + 30 * u, cell = bentoGrid({ x: M, y: top, w: W - 2 * M, h: H * 0.925 - top }, 4, 5, g);
      t = { hero: cell(0, 0, 4, 2), title: cell(0, 2, 4, 1), keys: cell(0, 3, 2, 1), toggle: cell(2, 3, 2, 1), palette: cell(0, 4, 2, 1), travel: cell(2, 4), mascot: cell(3, 4) };
    }
    return { t, board: inset(t.hero, 0.07, 0.15) };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { t } } = a, sans = a.fonts.sans, R = 34 * u, P = 30 * u;
    const [bg, tl, ink, hero, c0, c1, c2, c3] = a.cols([v.bg, v.tile, v.ink, v.hero, ...v.colours]);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    const cap = (b, s, col, alpha = 0.55) => text(ctx, s, b.x + P, b.y + P + 20 * u, { size: 21 * u, maxW: b.w - 2 * P, family: sans, weight: 600, colour: col, alpha });
    const big = (b, s, col, maxH) => { const q = pad(b, P), size = fit(ctx, s, sans, q.w, maxH, 700, 'normal', -0.03); text(ctx, s, q.x - size * 0.03, q.y + q.h, { size, family: sans, weight: 700, colour: col, spacing: -0.03 }); };
    // the hero tile
    const h = t.hero;
    tile(ctx, h, linear(ctx, h.x, h.y, h.x + h.w, h.y + h.h, [shade(hero, 0.4), hero, shade(hero, -0.06)]), u, { r: R });
    ctx.save(); rrect(ctx, h.x, h.y, h.w, h.h, R); ctx.clip(); glow(ctx, h.x + h.w * 0.5, h.y + h.h * 0.45, Math.max(h.w, h.h) * 0.5, WHITE, 0.6); ctx.restore();
    pill(ctx, h.x + P, h.y + P, a.t('Tag', a.sub || v.tag), 20 * u, sans, WHITE, ink, { alpha: 0.8, dot: c2 });
    a.boards({ shadow: { alpha: 0.2, blur: 26 * u, dy: 18 * u }, contact: { alpha: 0.16, spread: 0.5, height: 0.08 } });
    // name
    tile(ctx, t.title, ink, u, { r: R });
    cap(t.title, a.t('Kind', v.kind), inkOn(ink), 0.55);
    big(t.title, a.t('Name', a.title || 'Pangea'), inkOn(ink), Math.min(t.title.h - 2 * P - 50 * u, 150 * u));
    // keys
    tile(ctx, t.keys, c0, u, { r: R });
    cap(t.keys, a.t('Keys label', 'Keys'), inkOn(c0), 0.75);
    big(t.keys, a.t('Keys', v.keys), inkOn(c0), (t.keys.h - 2 * P) * 0.62);
    // switches
    tile(ctx, t.toggle, tl, u, { r: R });
    cap(t.toggle, a.t('Switches label', 'Switches'), ink);
    { const b = pad(t.toggle, P), tw = Math.min(b.w * 0.62, (b.h * 0.4) / 0.6); text(ctx, a.t('Switches', v.switch), b.x, b.y + 62 * u, { size: 34 * u, maxW: b.w, family: sans, weight: 700, colour: ink }); toggle(ctx, b.x, b.y + b.h - tw * 0.6, tw, true, c2); }
    // the board's own colours
    tile(ctx, t.palette, tl, u, { r: R });
    cap(t.palette, a.t('Colourway label', 'Colourway'), ink);
    { const b = pad(t.palette, P), cs = a.pal.slice(0, 5), rr = Math.min(b.h * 0.3, b.w / (cs.length * 1.75 + 0.3));
      cs.forEach((c, i) => { const x = b.x + rr + i * rr * 1.75, y = b.y + b.h - rr; circle(ctx, x, y, rr + 4 * u); ctx.fillStyle = css(tl); ctx.fill(); circle(ctx, x, y, rr); ctx.fillStyle = css(c); ctx.fill(); ctx.lineWidth = 1.5 * u; ctx.strokeStyle = css(ink, 0.1); ctx.stroke(); }); }
    // travel
    tile(ctx, t.travel, c1, u, { r: R });
    cap(t.travel, a.t('Travel label', 'Travel'), inkOn(c1), 0.75);
    { const b = pad(t.travel, P), i2 = inkOn(c1), bh = 16 * u; text(ctx, a.t('Travel', v.travel), b.x, b.y + 68 * u, { size: 40 * u, maxW: b.w, family: sans, weight: 700, colour: i2 });
      rrect(ctx, b.x, b.y + b.h - bh, b.w, bh, bh / 2); ctx.fillStyle = css(i2, 0.25); ctx.fill(); rrect(ctx, b.x, b.y + b.h - bh, b.w * 0.8, bh, bh / 2); ctx.fillStyle = css(i2, 0.95); ctx.fill(); }
    // mascot
    tile(ctx, t.mascot, mix(c3, WHITE, 0.72), u, { r: R });
    { const b = pad(t.mascot, P * 0.6), im = a.img.chomp;
      if (im) { const k = Math.min(b.w / 300, b.h / 250); ctx.drawImage(im, b.x + (b.w - 300 * k) / 2, b.y + (b.h - 250 * k) / 2, 300 * k, 250 * k); }
      else { const R2 = Math.min(b.w, b.h) * 0.38, x = b.x + b.w / 2, y = b.y + b.h / 2; circle(ctx, x, y, R2); ctx.fillStyle = css(c3); ctx.fill(); ctx.fillStyle = css(ink); circle(ctx, x - R2 * 0.35, y - R2 * 0.15, R2 * 0.1); ctx.fill(); circle(ctx, x + R2 * 0.35, y - R2 * 0.15, R2 * 0.1); ctx.fill(); ctx.lineWidth = R2 * 0.09; ctx.strokeStyle = css(ink); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y + R2 * 0.1, R2 * 0.38, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } }
    // sound
    if (t.sound) {
      tile(ctx, t.sound, tl, u, { r: R });
      cap(t.sound, a.t('Sound label', 'Sound'), ink);
      const b = pad(t.sound, P), n = Math.max(8, Math.floor(b.w / (22 * u))), bw = b.w / n, maxH = b.h - 96 * u;
      text(ctx, a.t('Sound', v.sound), b.x, b.y + 68 * u, { size: 40 * u, maxW: b.w, family: sans, weight: 700, colour: ink });
      icon(ctx, 'music', b.x + b.w - 18 * u, b.y + 16 * u, 36 * u, ink, 3.5 * u);
      for (let i = 0; i < n; i++) {
        const hh = Math.max(bw * 0.64, maxH * (0.25 + 0.75 * Math.abs(Math.sin(i * 0.9 + r() * 0.6)) * range(r, 0.55, 1)));
        rrect(ctx, b.x + i * bw + bw * 0.18, b.y + b.h - hh, bw * 0.64, hh, bw * 0.32); ctx.fillStyle = css(c2, i / n < 0.45 ? 1 : 0.35); ctx.fill();
      }
    }
  },
};

// Frosted glass: the picture behind, blurred, with a milky fill, a top sheen and a fine bright edge.
function frost(a, b, R, o = {}) {
  const { ctx, W, H, u } = a;
  if (ctx.roundRect) { // a soft shadow outside the pane only
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.roundRect(b.x, b.y, b.w, b.h, R); ctx.clip('evenodd');
    ctx.shadowColor = css([0, 0, 0], o.shadow ?? 0.35); ctx.shadowBlur = 60 * u; ctx.shadowOffsetY = 26 * u;
    rrect(ctx, b.x, b.y, b.w, b.h, R); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
  }
  a.blurBehind(b, o.blur ?? 0.02, R);
  ctx.save(); rrect(ctx, b.x, b.y, b.w, b.h, R); ctx.clip();
  ctx.fillStyle = css(o.tint ?? WHITE, o.milk ?? 0.08); ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = linear(ctx, 0, b.y, 0, b.y + b.h * 0.5, [[0, WHITE, 0.14], [1, WHITE, 0]]); ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.restore();
  rrect(ctx, b.x, b.y, b.w, b.h, R); ctx.lineWidth = 1.6 * u;
  ctx.strokeStyle = linear(ctx, b.x, b.y, b.x + b.w * 0.6, b.y + b.h, [[0, WHITE, 0.55], [0.5, WHITE, 0.12], [1, WHITE, 0.28]]); ctx.stroke();
}
function nowPlaying(ctx, b, u, sans, ink, art, v, t = (k, d) => d) {
  const P = 32 * u, tall = b.h > b.w * 0.55, s = tall ? Math.min(b.w * 0.34, b.h * 0.42) : b.h - 2 * P, ax = b.x + P, ay = b.y + P;
  ctx.save(); rrect(ctx, ax, ay, s, s, s * 0.16); ctx.clip();
  ctx.fillStyle = linear(ctx, ax, ay, ax + s, ay + s, [art[0], art[1]]); ctx.fillRect(ax, ay, s, s);
  const k = s * 0.46, kx = ax + s / 2, ky = ay + s / 2; // a keycap on the cover
  ctx.fillStyle = css(WHITE, 0.92); rrect(ctx, kx - k / 2, ky - k / 2, k, k, k * 0.18); ctx.fill();
  ctx.fillStyle = css(art[0], 0.3); rrect(ctx, kx - k * 0.34, ky - k * 0.4, k * 0.68, k * 0.62, k * 0.14); ctx.fill();
  ctx.restore();
  const tx = ax + s + 26 * u, tw = b.x + b.w - P - tx;
  text(ctx, t('Station', v.station), tx, ay + 20 * u, { size: 16 * u, maxW: tw, family: sans, weight: 600, colour: ink, alpha: 0.6, spacing: 0.18 });
  text(ctx, t('Track', v.track), tx, ay + 60 * u, { size: 30 * u, maxW: tw, family: sans, weight: 600, colour: ink });
  text(ctx, t('Artist', v.artist), tx, ay + 92 * u, { size: 22 * u, maxW: tw, family: sans, colour: ink, alpha: 0.65 });
  const bx = tall ? b.x + P : tx, bw = tall ? b.w - 2 * P : tw, by = b.y + b.h - P - (tall ? 100 : 74) * u;
  rrect(ctx, bx, by, bw, 7 * u, 3.5 * u); ctx.fillStyle = css(ink, 0.22); ctx.fill();
  rrect(ctx, bx, by, bw * 0.38, 7 * u, 3.5 * u); ctx.fillStyle = css(ink, 0.95); ctx.fill();
  text(ctx, t('Time played', '1:24'), bx, by + 30 * u, { size: 15 * u, family: sans, colour: ink, alpha: 0.55 });
  text(ctx, t('Time left', '-2:17'), bx + bw, by + 30 * u, { size: 15 * u, family: sans, colour: ink, alpha: 0.55, align: 'right' });
  const cy = b.y + b.h - P - 24 * u, cx = bx + bw / 2;
  icon(ctx, 'prev', cx - 90 * u, cy, 30 * u, ink); icon(ctx, 'pause', cx, cy, 42 * u, ink); icon(ctx, 'next', cx + 90 * u, cy, 30 * u, ink);
}
function batteryWidget(ctx, b, u, sans, ink, col, label, name) { // label: "86%"; the ring follows its number
  const pct = clamp(parseFloat(label) || 0, 0, 100);
  const P = 30 * u, tall = b.h > b.w * 0.6, R = tall ? Math.min(b.w * 0.24, b.h * 0.22) : Math.min(b.h * 0.3, b.w * 0.16);
  const cx = b.x + P + R, cy = tall ? b.y + P + R : b.y + b.h / 2;
  ring(ctx, cx, cy, R, R * 0.24, pct / 100, col, [ink, 0.15]);
  icon(ctx, 'bolt', cx, cy, R * 0.75, ink);
  const tx = tall ? b.x + P : cx + R + 30 * u, ty = tall ? cy + R + 64 * u : cy + 4 * u;
  text(ctx, label, tx, ty, { size: 46 * u, maxW: b.x + b.w - P - tx, family: sans, weight: 600, colour: ink });
  text(ctx, name, tx, ty + 34 * u, { size: 20 * u, maxW: b.x + b.w - P - tx, family: sans, colour: ink, alpha: 0.65 });
}
function speedWidget(ctx, b, u, sans, ink, col, wpm0, r, t = (k, d) => d) {
  const P = 30 * u;
  const spd = t('Speed', `${wpm0}`), wpm = parseFloat(spd) || wpm0;
  text(ctx, t('Speed label', 'Typing speed'), b.x + P, b.y + P + 18 * u, { size: 20 * u, maxW: b.w - 2 * P, family: sans, colour: ink, alpha: 0.65 });
  const wv = text(ctx, spd, b.x + P, b.y + P + 76 * u, { size: 54 * u, maxW: b.w * 0.55, family: sans, weight: 600, colour: ink });
  text(ctx, t('Speed unit', 'wpm'), b.x + P + wv + 10 * u, b.y + P + 76 * u, { size: 22 * u, family: sans, colour: ink, alpha: 0.65 });
  const vals = Array.from({ length: 12 }, (_, i) => wpm * (0.8 + 0.2 * (i / 11)) + range(r, -6, 6));
  const cb = { x: b.x + P, y: b.y + P + 104 * u, w: b.w - 2 * P, h: b.h - 2 * P - 104 * u };
  if (cb.h > 30 * u) lineChart(ctx, cb, vals, col, u, { width: 3.5 * u });
}
function sphere(ctx, x, y, R, col) {
  ctx.fillStyle = radial(ctx, x, y, R * 0.05, R, [[0, shade(col, 0.6)], [0.45, col], [1, shade(col, -0.45)]], x - R * 0.35, y - R * 0.4);
  circle(ctx, x, y, R); ctx.fill();
}

// 2. Frosted glass: vivid colour behind frosted panes, with widgets.
const glass = {
  name: 'Frosted glass', blurb: 'Vivid colour orbs behind frosted glass: the board on a big pane, with music, battery and typing widgets.',
  defaults: { bg: '#07060d', orbs: ['#7c3aed', '#ec4899', '#06b6d4', '#f59e0b'], good: '#34d399', label: 'MY BOARD', subline: 'Full size · 104 keys', station: 'THOCK FM', track: 'Tactile Dreams', artist: 'The Switches', battery: 86, wpm: 112 },
  frame(a) {
    const { W, H, u } = a;
    if (a.wide) {
      const M = 70 * u, total = Math.min(W - 2 * M, H * 2.7), x0 = (W - total) / 2, colW = clamp(total * 0.25, 400 * u, 600 * u), g = 40 * u;
      const main = { x: x0, y: M, w: total - colW - g, h: H - 2 * M }, cx = x0 + total - colW, h = H - 2 * M, gy = 30 * u, h1 = h * 0.4, h2 = (h - h1 - 2 * gy) * 0.45;
      const w = { music: { x: cx, y: M, w: colW, h: h1 }, battery: { x: cx, y: M + h1 + gy, w: colW, h: h2 }, wpm: { x: cx, y: M + h1 + h2 + 2 * gy, w: colW, h: h - h1 - h2 - 2 * gy } };
      return { main, w, board: { x: main.x + main.w * 0.08, y: main.y + main.h * 0.27, w: main.w * 0.84, h: main.h * 0.6 } };
    }
    const M = 56 * u, gy = 30 * u, main = { x: M, y: clockLine(a) + 24 * u, w: W - 2 * M, h: H * 0.33 };
    const music = { x: M, y: main.y + main.h + gy, w: W - 2 * M, h: H * 0.135 }, half = (W - 2 * M - gy) / 2, y3 = music.y + music.h + gy, h3 = H * 0.925 - y3;
    return { main, w: { music, battery: { x: M, y: y3, w: half, h: h3 }, wpm: { x: M + half + gy, y: y3, w: half, h: h3 } }, board: { x: main.x + main.w * 0.06, y: main.y + main.h * 0.3, w: main.w * 0.88, h: main.h * 0.58 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { main, w } } = a, sans = a.fonts.sans, ink = WHITE;
    const [bg, o0, o1, o2, o3, good] = a.cols([v.bg, ...v.orbs, v.good]), orbs = [o0, o1, o2, o3];
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    const spots = a.wide
      ? [[main.x + main.w * 0.16, main.y + main.h * 0.15, H * 0.42], [main.x + main.w * 0.82, main.y + main.h * 0.95, H * 0.42], [w.music.x + w.music.w * 0.6, w.music.y + w.music.h * 0.3, H * 0.3], [main.x + main.w * 0.5, main.y + main.h * 0.55, H * 0.2]]
      : [[W * 0.15, main.y + main.h * 0.15, W * 0.45], [W * 0.92, main.y + main.h * 0.85, W * 0.42], [W * 0.25, w.battery.y + w.battery.h * 0.6, W * 0.4], [W * 0.78, w.music.y + w.music.h * 0.4, W * 0.3]];
    a.blurLayer((x) => spots.forEach(([sx, sy, R], i) => { x.fillStyle = css(orbs[i % 4]); circle(x, sx + range(r, -0.03, 0.03) * W, sy + range(r, -0.03, 0.03) * H, R * range(r, 0.85, 1.1)); x.fill(); }), 0.045, 1);
    // a couple of crisp glossy spheres, half behind the glass
    const balls = a.wide ? [[main.x + main.w * 0.94, main.y + main.h * 0.06, 100 * u, o3], [w.wpm.x - 10 * u, w.wpm.y + w.wpm.h * 0.75, 64 * u, o2], [main.x + main.w * 0.04, main.y + main.h * 0.9, 50 * u, o1]]
      : [[W * 0.86, main.y + 20 * u, 84 * u, o3], [W * 0.1, w.music.y + w.music.h, 56 * u, o2], [W * 0.62, w.battery.y + w.battery.h, 44 * u, o1]];
    balls.slice(0, Math.round(3 * Math.min(1, a.dense))).forEach(([x, y, R, c]) => sphere(ctx, x, y, R, c));
    grain(ctx, W, H, 0.05, 'overlay', 8);
    frost(a, main, 44 * u);
    const P = 48 * u;
    text(ctx, a.t('Label', v.label), main.x + P, main.y + P + 14 * u, { size: 18 * u, maxW: main.w - 2 * P, family: sans, weight: 600, colour: ink, alpha: 0.6, spacing: 0.2 });
    text(ctx, a.t('Name', a.title || 'Pangea'), main.x + P, main.y + P + 86 * u, { size: 64 * u, maxW: main.w - 2 * P, family: sans, weight: 600, colour: ink, spacing: -0.02 });
    text(ctx, a.t('Subline', a.sub || v.subline), main.x + P, main.y + P + 126 * u, { size: 24 * u, maxW: main.w - 2 * P, family: sans, colour: ink, alpha: 0.65 });
    for (let i = 0; i < 3; i++) { circle(ctx, main.x + main.w / 2 + (i - 1) * 26 * u, main.y + main.h - 34 * u, 6 * u); ctx.fillStyle = css(ink, i ? 0.3 : 0.9); ctx.fill(); }
    a.boards({ shadow: { alpha: 0.45, blur: 40 * u, dy: 30 * u } });
    frost(a, w.music, 36 * u); nowPlaying(ctx, w.music, u, sans, ink, [o1, o0], v, a.t);
    frost(a, w.battery, 36 * u); batteryWidget(ctx, w.battery, u, sans, ink, good, a.t('Battery', `${v.battery}%`), a.t('Battery label', `${a.title || 'Pangea'} battery`));
    frost(a, w.wpm, 36 * u); speedWidget(ctx, w.wpm, u, sans, ink, o2, v.wpm, a.r, a.t);
  },
};

// Claymorphism: a puffy shape with a soft drop shadow, a light inner edge (top left) and a dark one (bottom right).
const P2 = {
  rr: (x, y, w, h, r) => { const p = new Path2D(); if (p.roundRect) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h); return p; },
  circle: (x, y, R) => { const p = new Path2D(); p.arc(x, y, R, 0, TAU); return p; },
  ring: (x, y, R, r) => { const p = new Path2D(); p.arc(x, y, R, 0, TAU); p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU, true); return p; },
  heart: (x, y, s) => {
    const p = new Path2D(); p.moveTo(x, y + s * 0.35);
    p.bezierCurveTo(x - s * 0.1, y + s * 0.1, x - s * 0.5, y + s * 0.05, x - s * 0.5, y - s * 0.2);
    p.bezierCurveTo(x - s * 0.5, y - s * 0.45, x - s * 0.15, y - s * 0.5, x, y - s * 0.25);
    p.bezierCurveTo(x + s * 0.15, y - s * 0.5, x + s * 0.5, y - s * 0.45, x + s * 0.5, y - s * 0.2);
    p.bezierCurveTo(x + s * 0.5, y + s * 0.05, x + s * 0.1, y + s * 0.1, x, y + s * 0.35); p.closePath(); return p;
  },
  poly: (pts, rad) => { // rounded corners
    const p = new Path2D(), n = pts.length, mid = (q, s) => [(q[0] + s[0]) / 2, (q[1] + s[1]) / 2], m0 = mid(pts[n - 1], pts[0]);
    p.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const c = pts[i], m = mid(c, pts[(i + 1) % n]); p.arcTo(c[0], c[1], m[0], m[1], rad); }
    p.closePath(); return p;
  },
  star: (x, y, R, r, n, rad) => P2.poly(Array.from({ length: n * 2 }, (_, i) => { const t = -Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? r : R; return [x + Math.cos(t) * k, y + Math.sin(t) * k]; }), rad),
};
const bx = (x, y, w, h) => ({ x, y, w, h }), around = (x, y, R) => bx(x - R, y - R, 2 * R, 2 * R);
function clay(ctx, p, b, col, u, o = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height, e = Math.min(b.w, b.h), big = Math.min(e, 260 * u);
  ctx.save();
  if (o.shadowAlpha !== 0) { ctx.shadowColor = css(o.shadow ?? shade(col, -0.5), o.shadowAlpha ?? 0.32); ctx.shadowBlur = big * 0.35; ctx.shadowOffsetX = big * 0.06; ctx.shadowOffsetY = big * 0.16; }
  ctx.fillStyle = css(col); ctx.fill(p);
  ctx.restore();
  ctx.save(); ctx.clip(p);
  ctx.fillStyle = linear(ctx, b.x, b.y, b.x + b.w * 0.5, b.y + b.h, [[0, shade(col, 0.3)], [0.55, col], [1, shade(col, -0.08)]]); ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
  const out = new Path2D(); out.rect(-W, -H, 3 * W, 3 * H); out.addPath(p); // the shape's outside casts shadows inward
  ctx.fillStyle = '#000';
  ctx.shadowColor = css(shade(col, -0.42), 0.55); ctx.shadowBlur = big * 0.16; ctx.shadowOffsetX = -big * 0.06; ctx.shadowOffsetY = -big * 0.09; ctx.fill(out, 'evenodd');
  ctx.shadowColor = css(WHITE, 0.9); ctx.shadowBlur = big * 0.1; ctx.shadowOffsetX = big * 0.04; ctx.shadowOffsetY = big * 0.06; ctx.fill(out, 'evenodd');
  ctx.shadowColor = 'transparent';
  if (o.gloss !== false) { ctx.fillStyle = radial(ctx, b.x + b.w * 0.3, b.y + b.h * 0.25, 0, e * 0.5, [[0, WHITE, 0.42], [1, WHITE, 0]]); ctx.fillRect(b.x, b.y, b.w, b.h); }
  ctx.restore();
}
const TOYS = {
  toggle(ctx, x, y, s, c, u) { const w = s, h = w * 0.52; x -= w / 2; y -= h / 2; clay(ctx, P2.rr(x, y, w, h, h / 2), bx(x, y, w, h), c.a, u); const R = h * 0.38, kx = x + w - h / 2; clay(ctx, P2.circle(kx, y + h / 2, R), around(kx, y + h / 2, R), WHITE, u, { shadow: shade(c.a, -0.6) }); },
  slider(ctx, x, y, s, c, u) {
    const w = s, h = w * 0.15; x -= w / 2; y -= h / 2;
    clay(ctx, P2.rr(x, y, w, h, h / 2), bx(x, y, w, h), mix(c.bg, WHITE, 0.4), u, { gloss: false, shadow: shade(c.bg, -0.4) });
    const fw = w * 0.62; clay(ctx, P2.rr(x, y, fw, h, h / 2), bx(x, y, fw, h), c.a, u, { shadowAlpha: 0 });
    const R = h * 0.9; clay(ctx, P2.circle(x + fw, y + h / 2, R), around(x + fw, y + h / 2, R), WHITE, u, { shadow: shade(c.a, -0.6) });
  },
  play(ctx, x, y, s, c, u) { const R = s / 2; clay(ctx, P2.circle(x, y, R), around(x, y, R), c.a, u); const t = R * 0.42; clay(ctx, P2.poly([[x - t * 0.55, y - t], [x + t * 1.05, y], [x - t * 0.55, y + t]], t * 0.28), bx(x - t * 0.55, y - t, t * 1.6, 2 * t), WHITE, u, { shadowAlpha: 0.12, gloss: false }); },
  bubble(ctx, x, y, s, c, u) {
    const w = s, h = w * 0.58; x -= w / 2; y -= h / 2;
    clay(ctx, P2.circle(x + w * 0.1, y + h * 1.32, h * 0.08), around(x + w * 0.1, y + h * 1.32, h * 0.08), WHITE, u, { shadow: shade(c.bg, -0.5) });
    clay(ctx, P2.circle(x + w * 0.18, y + h * 1.1, h * 0.13), around(x + w * 0.18, y + h * 1.1, h * 0.13), WHITE, u, { shadow: shade(c.bg, -0.5) });
    clay(ctx, P2.rr(x, y, w, h, h * 0.42), bx(x, y, w, h), WHITE, u, { shadow: shade(c.bg, -0.5) });
    for (let i = 0; i < 3; i++) { circle(ctx, x + w / 2 + (i - 1) * h * 0.28, y + h / 2, h * 0.085); ctx.fillStyle = css(c.a); ctx.fill(); }
  },
  heart(ctx, x, y, s, c, u) { clay(ctx, P2.heart(x, y + s * 0.06, s), bx(x - s / 2, y - s * 0.44, s, s * 0.85), c.a, u); },
  star(ctx, x, y, s, c, u) { const R = s / 2; clay(ctx, P2.star(x, y, R, R * 0.52, 5, R * 0.14), around(x, y, R), c.a, u); },
  donut(ctx, x, y, s, c, u, r) {
    const R = s / 2;
    clay(ctx, P2.ring(x, y, R, R * 0.4), around(x, y, R), mix(c.a, [214, 160, 102], 0.75), u);
    clay(ctx, P2.ring(x, y - R * 0.05, R * 0.86, R * 0.5), around(x, y - R * 0.05, R * 0.86), c.a, u, { shadowAlpha: 0.12 });
    const sp = [[255, 255, 255], [255, 214, 110], [143, 208, 255], [147, 227, 192]];
    for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU + r() * 0.3, d = R * range(r, 0.56, 0.8); ctx.save(); ctx.translate(x + Math.cos(t) * d, y - R * 0.05 + Math.sin(t) * d); ctx.rotate(r() * TAU); rrect(ctx, -R * 0.07, -R * 0.022, R * 0.14, R * 0.044, R * 0.022); ctx.fillStyle = css(sp[i % 4]); ctx.fill(); ctx.restore(); }
  },
  ball(ctx, x, y, s, c, u) { const R = s / 2; clay(ctx, P2.circle(x, y, R), around(x, y, R), c.a, u); },
};

// 3. Clay toys: the board on a puffy clay card among squishy UI toys.
const clayToys = {
  name: 'Clay toys', blurb: 'Claymorphism: the board on a puffy clay card among squishy toggles, sliders, bubbles, hearts and a donut.',
  defaults: { bg: '#efe6ff', colours: ['#b9a3ff', '#ff9ec4', '#8fd0ff', '#ffd36e', '#93e3c0'], ink: '#3a2a5c', word: 'soft & squishy' },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.33, y: H * 0.31, w: W * 0.34, h: H * 0.4 } : { x: W * 0.12, y: H * 0.45, w: W * 0.76, h: H * 0.19 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a;
    const [bg, c0, c1, c2, c3, c4, ink] = a.cols([v.bg, ...v.colours, v.ink]);
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [shade(bg, 0.35), bg, shade(bg, -0.04)]); ctx.fillRect(0, 0, W, H);
    glow(ctx, W * 0.2, H * 0.15, Math.max(W, H) * 0.45, WHITE, 0.4);
    glow(ctx, W * 0.85, H * 0.9, Math.max(W, H) * 0.4, c1, 0.12);
    const card = { x: kb.x - 60 * u, y: kb.y - 56 * u, w: kb.w + 120 * u, h: kb.h + 112 * u };
    clay(ctx, P2.rr(card.x, card.y, card.w, card.h, 72 * u), card, c0, u, { shadow: shade(c0, -0.55), shadowAlpha: 0.38 });
    a.boards({ shadow: { alpha: 0.28, blur: 22 * u, dy: 16 * u, colour: shade(c0, -0.7) } });
    // toys around the card
    const pal = [c1, c2, c3, c4, c0], col = (i) => ({ bg, a: pal[i % pal.length] });
    let toys;
    if (a.wide) {
      const L = card.x, Rz = W - (card.x + card.w), lx = L / 2, rx = card.x + card.w + Rz / 2;
      toys = [['toggle', lx + L * 0.06, H * 0.22, Math.min(250 * u, L * 0.55), col(2)], ['play', rx + Rz * 0.12, H * 0.24, Math.min(200 * u, Rz * 0.4), col(0)], ['bubble', lx - L * 0.02, H * 0.6, Math.min(330 * u, L * 0.68), col(4)],
        ['slider', rx - Rz * 0.04, H * 0.56, Math.min(380 * u, Rz * 0.72), col(1)], ['heart', lx + L * 0.24, H * 0.87, Math.min(170 * u, L * 0.36), col(0)], ['donut', rx + Rz * 0.14, H * 0.84, Math.min(190 * u, Rz * 0.38), col(0)],
        ['star', lx + L * 0.3, H * 0.09, Math.min(130 * u, L * 0.28), col(2)], ['ball', rx - Rz * 0.3, H * 0.1, 70 * u, col(1)], ['ball', lx - L * 0.32, H * 0.84, 56 * u, col(3)], ['star', rx + Rz * 0.38, H * 0.6, 80 * u, col(3)]];
    } else {
      toys = [['toggle', W * 0.26, H * 0.735, 230 * u, col(2)], ['play', W * 0.77, H * 0.735, 180 * u, col(0)], ['bubble', W * 0.33, H * 0.85, 300 * u, col(4)], ['heart', W * 0.75, H * 0.86, 160 * u, col(0)],
        ['star', W * 0.14, H * 0.335, 120 * u, col(2)], ['donut', W * 0.86, H * 0.35, 150 * u, col(0)], ['ball', W * 0.55, H * 0.69, 50 * u, col(3)], ['ball', W * 0.08, H * 0.6, 44 * u, col(1)]];
    }
    const n = Math.round(toys.length * Math.min(1, 0.35 + 0.65 * a.dense));
    toys.slice(0, n).forEach(([k, x, y, s, c]) => TOYS[k](ctx, x + range(r, -8, 8) * u, y + range(r, -8, 8) * u, s, c, u, r));
    for (let i = 0; i < Math.round(5 * a.dense); i++) { const x = card.x + card.w * range(r, -0.1, 1.1), y = i % 2 ? card.y - range(r, 20, 60) * u : card.y + card.h + range(r, 30, 70) * u; ctx.fillStyle = css(i % 3 ? WHITE : c3, 0.9); sparkle(ctx, x, y, range(r, 10, 20) * u); ctx.fill(); }
    // puffy title over the card
    const word = a.t('Word', a.title || v.word), size = fit(ctx, word, a.fonts.soft, a.wide ? W * 0.5 : W * 0.84, a.wide ? 110 * u : 96 * u, 800), ty = card.y - 44 * u;
    text(ctx, word, W / 2, ty, { size, family: a.fonts.soft, weight: 800, colour: shade(ink, -0.1), align: 'center', shadow: { colour: shade(ink, -0.5), alpha: 0.28, blur: size * 0.25, y: size * 0.12 } });
    text(ctx, word, W / 2 - size * 0.015, ty - size * 0.03, { size, family: a.fonts.soft, weight: 800, colour: linear(ctx, 0, ty - size, 0, ty, [shade(ink, 0.45), ink]), align: 'center' });
    const s2 = a.t('Second line', a.sub);
    if (s2) text(ctx, s2, W / 2, card.y + card.h + 70 * u, { size: 26 * u, family: a.fonts.sans, weight: 600, colour: ink, alpha: 0.7, align: 'center' });
  },
};

// 4. App of the day: an app store "Today" page with a story card for the board.
const today = {
  name: 'App of the day', blurb: 'An app store “Today” page: the date, a big story card with the board, an app strip and a list of typing essentials.',
  defaults: { bg: '#f2f2f7', card: ['#14213d', '#3d5a80'], ink: '#111111', link: '#007aff', eyebrow: 'BOARD OF THE DAY', headline: 'Meet the board everyone is typing about', app: 'MK Planner', tagline: 'Plan your next build', listTitle: 'Typing essentials', listSub: 'Apps for people who love keyboards', list: [['Thock FM', 'Sound tests, all day'], ['Lube Lab', 'Switch care made easy'], ['Layers', 'Keymaps without tears'], ['Group Buy', 'Never miss a drop']], icons: ['music', 'drop', 'layers', 'bag'], iconCols: ['#ff9f0a', '#30b0c7', '#5e5ce6', '#ff375f'] },
  frame(a) {
    const { W, H, u } = a;
    if (a.wide) {
      const M = 70 * u, top = M + 160 * u, ch = H - M - top, cw = Math.min(W * 0.6, ch * 2.3), lw = Math.min(W - 2 * M - cw - 70 * u, 760 * u), x0 = (W - (cw + 70 * u + lw)) / 2;
      const card = { x: x0, y: top, w: cw, h: ch };
      return { M, x0, card, list: { x: x0 + cw + 70 * u, y: top, w: lw, h: ch }, board: { x: card.x + card.w * 0.1, y: card.y + card.h * 0.35, w: card.w * 0.8, h: card.h * 0.41 } };
    }
    const M = 54 * u, top = clockLine(a) + 170 * u, card = { x: M, y: top, w: W - 2 * M, h: H * 0.925 - top };
    return { M, x0: M, card, board: { x: card.x + card.w * 0.07, y: card.y + card.h * 0.33, w: card.w * 0.86, h: card.h * 0.38 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, kb, frame: { M, x0, card, list } } = a, sans = a.fonts.sans;
    const [bg, k0, k1, ink, link, ...icols] = a.cols([v.bg, ...v.card, v.ink, v.link, ...v.iconCols]);
    const grey = mix(ink, bg, 0.55);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    // header: date, "Today" and an avatar
    const d = new Date(), date = d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '').toUpperCase();
    const hy = a.wide ? M : clockLine(a) + 10 * u;
    const hw0 = card.x + card.w - 110 * u - x0; // clear of the avatar
    text(ctx, a.t('Date', date), x0, hy + 40 * u, { size: 22 * u, maxW: hw0, family: sans, weight: 600, colour: grey, spacing: 0.03 });
    text(ctx, a.t('Heading', 'Today'), x0 - 3 * u, hy + 124 * u, { size: 86 * u, maxW: hw0, family: sans, weight: 800, colour: ink, spacing: -0.02 });
    const avx = card.x + card.w - 40 * u, avy = hy + 96 * u;
    circle(ctx, avx, avy, 40 * u); ctx.fillStyle = linear(ctx, avx - 40 * u, avy - 40 * u, avx + 40 * u, avy + 40 * u, [shade(k1, 0.3), k0]); ctx.fill();
    icon(ctx, 'user', avx, avy + 4 * u, 44 * u, WHITE, 4 * u);
    // the story card
    tile(ctx, card, linear(ctx, 0, card.y, 0, card.y + card.h, [k0, k1]), u, { r: 40 * u, shadowAlpha: 0.22, blur: 50, dy: 24 });
    ctx.save(); rrect(ctx, card.x, card.y, card.w, card.h, 40 * u); ctx.clip();
    glow(ctx, kb.x + kb.w / 2, kb.y + kb.h * 0.55, Math.max(kb.w, kb.h) * 0.75, shade(k1, 0.5), 0.5);
    ctx.fillStyle = linear(ctx, 0, card.y, 0, card.y + card.h, [[0, WHITE, 0.08], [1, WHITE, 0]]); // soft light beams from above
    for (let i = -3; i <= 3; i++) { const cx = kb.x + kb.w / 2; ctx.beginPath(); ctx.moveTo(cx + i * 30 * u, card.y); ctx.lineTo(cx + i * 260 * u - 70 * u, card.y + card.h); ctx.lineTo(cx + i * 260 * u + 70 * u, card.y + card.h); ctx.closePath(); ctx.fill(); }
    grain(ctx, W, H, 0.05, 'overlay', 9);
    ctx.restore();
    const P = 56 * u, hw = a.wide ? Math.max(card.w * 0.6, Math.min(card.w - 2 * P, 1000 * u)) : card.w - 2 * P, head = a.t('Headline', a.title || v.headline);
    let hs = a.wide ? 54 * u : 60 * u, lines = wrap(ctx, head, hw, hs, sans, 800);
    while (lines.length > 2 && hs > 30 * u) { hs *= 0.92; lines = wrap(ctx, head, hw, hs, sans, 800); } // two lines at most, above the board
    let bw = hw; while (bw > hw * 0.5 && wrap(ctx, head, bw * 0.95, hs, sans, 800).length <= lines.length) bw *= 0.95; // even line lengths
    lines = wrap(ctx, head, bw, hs, sans, 800);
    text(ctx, a.t('Eyebrow', v.eyebrow), card.x + P, card.y + 66 * u, { size: 20 * u, maxW: hw, family: sans, weight: 700, colour: WHITE, alpha: 0.72, spacing: 0.1 });
    lines.slice(0, 2).forEach((l, i) => text(ctx, l, card.x + P, card.y + 66 * u + hs * 1.25 + i * hs * 1.08, { size: hs, family: sans, weight: 800, colour: WHITE, spacing: -0.015 }));
    a.boards({ shadow: { alpha: 0.45, blur: 34 * u, dy: 26 * u } });
    // the app strip along the card's foot
    const sh = a.wide ? 128 * u : 150 * u, strip = { x: card.x, y: card.y + card.h - sh, w: card.w, h: sh };
    ctx.save(); rrect(ctx, card.x, card.y, card.w, card.h, 40 * u); ctx.clip(); a.blurBehind(strip, 0.015, 0); ctx.fillStyle = css(shade(k1, -0.5), 0.35); ctx.fillRect(strip.x, strip.y, strip.w, strip.h); ctx.restore();
    const is = sh - 48 * u, ix = strip.x + 30 * u, iy = strip.y + 24 * u;
    appIcon(ctx, ix, iy, is, link, 'keyboard');
    const aw = strip.x + strip.w - 180 * u - (ix + is + 24 * u); // clear of the button
    text(ctx, a.t('App name', v.app), ix + is + 24 * u, iy + is * 0.45, { size: 26 * u, maxW: aw, family: sans, weight: 600, colour: WHITE });
    text(ctx, a.t('App tagline', a.sub || v.tagline), ix + is + 24 * u, iy + is * 0.45 + 32 * u, { size: 20 * u, maxW: aw, family: sans, colour: WHITE, alpha: 0.72 });
    getButton(ctx, strip.x + strip.w - 30 * u, strip.y + sh / 2 - 22 * u, a.t('Button', 'GET'), sans, u, WHITE, 0.25, WHITE);
    // the list beside it
    if (list) {
      text(ctx, a.t('List title', v.listTitle), list.x, list.y + 40 * u, { size: 40 * u, maxW: list.w - 120 * u, family: sans, weight: 800, colour: ink, spacing: -0.01 });
      text(ctx, a.t('List link', 'See All'), list.x + list.w, list.y + 40 * u, { size: 22 * u, family: sans, colour: link, align: 'right' });
      text(ctx, a.t('List subtitle', v.listSub), list.x, list.y + 78 * u, { size: 22 * u, maxW: list.w, family: sans, colour: grey });
      const rows = v.list.slice(0, Math.max(1, Math.floor((list.h - 120 * u) / (130 * u)))), rh = Math.min(150 * u, (list.h - 120 * u) / rows.length);
      rows.forEach(([name, desc], i) => {
        const y = list.y + 120 * u + i * rh, s = rh * 0.66, ty = y + rh / 2;
        appIcon(ctx, list.x, ty - s / 2, s, icols[i % icols.length], v.icons[i % v.icons.length]);
        const tx = list.x + s + 22 * u, gw = 110 * u, tw = list.w - s - 22 * u - gw - 20 * u;
        text(ctx, a.t(`App ${i + 1}`, name), tx, ty - 4 * u, { size: 27 * u, maxW: tw, family: sans, weight: 600, colour: ink });
        text(ctx, a.t(`App ${i + 1} text`, desc), tx, ty + 28 * u, { size: 21 * u, maxW: tw, family: sans, colour: grey });
        getButton(ctx, list.x + list.w, ty - 22 * u, a.t('Button', 'GET'), sans, u, mix(bg, ink, 0.07), 1, link);
        if (i < rows.length - 1) { ctx.fillStyle = css(ink, 0.1); ctx.fillRect(tx, y + rh - 1 * u, list.x + list.w - tx, Math.max(1, 1.2 * u)); }
      });
    }
  },
};
function appIcon(ctx, x, y, s, col, kind) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.15)'; ctx.shadowBlur = s * 0.12; ctx.shadowOffsetY = s * 0.04;
  rrect(ctx, x, y, s, s, s * 0.225); ctx.fillStyle = linear(ctx, x, y, x, y + s, [shade(col, 0.22), shade(col, -0.08)]); ctx.fill(); ctx.restore();
  icon(ctx, kind, x + s / 2, y + s / 2, s * 0.5, WHITE, s * 0.055);
}
function getButton(ctx, right, y, label, family, u, fill, alpha, ink) {
  const w = 104 * u, h = 44 * u;
  rrect(ctx, right - w, y, w, h, h / 2); ctx.fillStyle = css(fill, alpha); ctx.fill();
  text(ctx, label, right - w / 2, y + h / 2 + 1 * u, { size: 21 * u, family, weight: 700, colour: ink, align: 'center', baseline: 'middle', spacing: 0.03 });
}

// 5. Dashboard: dark rounded widgets around the connected board.
const dash = {
  name: 'Dashboard', blurb: 'A dark dashboard of rounded widgets: the board connected, a typing speed chart, a key heatmap and a usage donut.',
  defaults: { bg: '#0d0f13', panel: '#171a20', ink: '#eef1f6', colours: ['#338ced', '#e76624', '#00a888'], heat: '#f26b1d', good: '#30d158', greeting: 'Good evening', heading: 'Typing overview', subline: 'Wired · USB-C', wpm: 104, battery: 86 },
  frame(a) {
    const { W, H, u } = a, g = 24 * u;
    const inner = (b) => ({ x: b.x + 40 * u, y: b.y + 128 * u, w: b.w - 80 * u, h: b.h - 236 * u });
    if (a.wide) {
      const M = 56 * u, total = Math.min(W - 2 * M, H * 2.9), x0 = (W - total) / 2, rail = { x: x0, y: M, w: 104 * u, h: H - 2 * M };
      const gx = rail.x + rail.w + g, top = M + 130 * u, cell = bentoGrid({ x: gx, y: top, w: x0 + total - gx, h: H - M - top }, 4, 2, g);
      const t = { board: cell(0, 0, 2, 2), line: cell(2, 0, 2, 1), donut: cell(2, 1), heat: cell(3, 1), rail, head: { x: gx, y: M, w: x0 + total - gx, h: 100 * u } };
      return { t, board: inner(t.board) };
    }
    const M = 50 * u, top = clockLine(a) + 24 * u, w = W - 2 * M, half = (w - g) / 2;
    const b1 = { x: M, y: top, w, h: H * 0.23 }, b2 = { x: M, y: b1.y + b1.h + g, w, h: H * 0.15 }, y3 = b2.y + b2.h + g;
    const t = { board: b1, line: b2, donut: { x: M, y: y3, w: half, h: H * 0.17 }, heat: { x: M + half + g, y: y3, w: half, h: H * 0.17 }, bar: { x: W * 0.17, y: H * 0.89, w: W * 0.66, h: 116 * u } };
    return { t, board: inner(b1) };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { t } } = a, sans = a.fonts.sans, mono = a.fonts.mono, R = 30 * u, P = 34 * u;
    const [bg, panel, ink, c0, c1, c2, heat, good] = a.cols([v.bg, v.panel, v.ink, ...v.colours, v.heat, v.good]);
    const grey = mix(ink, panel, 0.45);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    glow(ctx, W * 0.5, -H * 0.1, Math.max(W, H) * 0.6, c0, 0.08);
    const title = (b, s) => text(ctx, s, b.x + P, b.y + P + 22 * u, { size: 22 * u, maxW: b.w - 2 * P, family: sans, weight: 500, colour: grey });
    // rail or tab bar
    const nav = ['home', 'keyboard', 'chart', 'bell'];
    if (t.rail) {
      tile(ctx, t.rail, panel, u, { r: 36 * u, shadowAlpha: 0 });
      const cx = t.rail.x + t.rail.w / 2;
      rrect(ctx, cx - 32 * u, t.rail.y + 26 * u, 64 * u, 64 * u, 18 * u); ctx.fillStyle = css(heat); ctx.fill(); icon(ctx, 'keyboard', cx, t.rail.y + 58 * u, 38 * u, WHITE, 3.5 * u);
      nav.forEach((k, i) => { const y = t.rail.y + 170 * u + i * 96 * u; if (i === 1) { rrect(ctx, cx - 34 * u, y - 34 * u, 68 * u, 68 * u, 20 * u); ctx.fillStyle = css(c0, 0.18); ctx.fill(); } icon(ctx, k, cx, y, 38 * u, i === 1 ? c0 : grey, 3.5 * u); });
      icon(ctx, 'gear', cx, t.rail.y + t.rail.h - 60 * u, 40 * u, grey, 3.5 * u);
      const hd = t.head, hw0 = hd.w - 200 * u - Math.min(380 * u, hd.w * 0.3); // clear of the search box
      text(ctx, a.t('Greeting', v.greeting), hd.x, hd.y + 30 * u, { size: 22 * u, maxW: hw0, family: sans, colour: grey });
      text(ctx, a.t('Heading', v.heading), hd.x - 2 * u, hd.y + 88 * u, { size: 50 * u, maxW: hw0, family: sans, weight: 600, colour: ink, spacing: -0.02 });
      const ar = hd.x + hd.w; circle(ctx, ar - 34 * u, hd.y + 56 * u, 34 * u); ctx.fillStyle = linear(ctx, ar - 68 * u, hd.y + 22 * u, ar, hd.y + 90 * u, [c0, c2]); ctx.fill(); icon(ctx, 'user', ar - 34 * u, hd.y + 60 * u, 36 * u, WHITE, 3.5 * u);
      circle(ctx, ar - 120 * u, hd.y + 56 * u, 34 * u); ctx.fillStyle = css(panel); ctx.fill(); icon(ctx, 'bell', ar - 120 * u, hd.y + 56 * u, 32 * u, grey, 3 * u);
      circle(ctx, ar - 106 * u, hd.y + 36 * u, 7 * u); ctx.fillStyle = css(heat); ctx.fill();
      const sw = Math.min(380 * u, hd.w * 0.3); rrect(ctx, ar - 170 * u - sw, hd.y + 22 * u, sw, 68 * u, 34 * u); ctx.fillStyle = css(panel); ctx.fill();
      icon(ctx, 'search', ar - 170 * u - sw + 40 * u, hd.y + 56 * u, 26 * u, grey, 3 * u); text(ctx, a.t('Search box', 'Search'), ar - 170 * u - sw + 70 * u, hd.y + 64 * u, { size: 22 * u, maxW: sw - 100 * u, family: sans, colour: grey });
    } else {
      const b = t.bar; tile(ctx, b, panel, u, { r: b.h / 2, shadowAlpha: 0.4, blur: 30, dy: 10 });
      nav.forEach((k, i) => { const x = b.x + (b.w / 4) * (i + 0.5), y = b.y + b.h / 2; if (i === 1) { circle(ctx, x, y, 40 * u); ctx.fillStyle = css(c0, 0.2); ctx.fill(); } icon(ctx, k, x, y, 40 * u, i === 1 ? c0 : grey, 3.5 * u); });
    }
    // the board widget
    const b = t.board;
    tile(ctx, b, panel, u, { r: R, shadowAlpha: 0 });
    text(ctx, a.t('Name', a.title || 'Pangea'), b.x + P, b.y + P + 34 * u, { size: 36 * u, maxW: b.w - 2 * P - 220 * u, family: sans, weight: 600, colour: ink });
    text(ctx, a.t('Subline', a.sub || v.subline), b.x + P, b.y + P + 70 * u, { size: 20 * u, maxW: b.w - 2 * P - 220 * u, family: sans, colour: grey });
    pill(ctx, b.x + b.w - P, b.y + P, a.t('Status', 'Connected'), 19 * u, sans, good, ink, { alpha: 0.14, dot: good, align: 'right' });
    a.boards({ shadow: { alpha: 0.55, blur: 30 * u, dy: 22 * u } });
    let x = b.x + P;
    for (const s of a.list('Board details', [`Battery ${v.battery}%`, '1000 Hz', 'Layer 0'])) x += pill(ctx, x, b.y + b.h - P - 42 * u, s, 19 * u, mono, ink, ink, { alpha: 0.07, weight: 500, inkAlpha: 0.85 }) + 12 * u;
    // typing speed
    const l = t.line;
    tile(ctx, l, panel, u, { r: R, shadowAlpha: 0 });
    title(l, a.t('Speed title', 'Typing speed'));
    const spd = a.t('Speed', `${v.wpm}`), wpm = parseFloat(spd) || v.wpm;
    const wv = text(ctx, spd, l.x + P, l.y + P + 80 * u, { size: 50 * u, maxW: l.w * 0.5, family: sans, weight: 600, colour: ink });
    text(ctx, a.t('Speed unit', 'wpm avg'), l.x + P + wv + 10 * u, l.y + P + 80 * u, { size: 20 * u, family: sans, colour: grey });
    pill(ctx, l.x + l.w - P, l.y + P, a.t('Speed period', 'This week'), 18 * u, sans, ink, grey, { alpha: 0.07, align: 'right', weight: 500 });
    const shape = [0.86, 0.9, 0.88, 0.97, 0.93, 1.04, 1], vals = shape.map((k) => wpm * k + range(r, -3, 3));
    const lo = Math.floor((Math.min(...vals) - 8) / 10) * 10, hi = Math.ceil((Math.max(...vals) + 8) / 10) * 10;
    const cb = { x: l.x + P + 48 * u, y: l.y + P + 116 * u, w: l.w - 2 * P - 48 * u, h: l.h - 2 * P - 116 * u - 34 * u };
    if (cb.h > 30 * u) {
      for (const g of [lo, (lo + hi) / 2, hi]) { const y = cb.y + cb.h - ((g - lo) / (hi - lo)) * cb.h; ctx.fillStyle = css(ink, 0.07); ctx.fillRect(cb.x, y, cb.w, Math.max(1, u)); text(ctx, String(Math.round(g)), cb.x - 14 * u, y + 6 * u, { size: 16 * u, family: mono, colour: grey, align: 'right' }); }
      const pts = lineChart(ctx, cb, vals, c0, u, { lo, hi, width: 3 * u, areaAlpha: 0.22 });
      const days = a.list('Day labels', DAYS);
      DAYS.forEach((d, i) => text(ctx, days[i] ?? '', pts[i][0], cb.y + cb.h + 30 * u, { size: 16 * u, family: sans, colour: grey, align: 'center' }));
      const [px, py] = pts[pts.length - 1]; circle(ctx, px, py, 9 * u); ctx.fillStyle = css(c0); ctx.fill(); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(panel); ctx.stroke();
    }
    // key usage donut
    const dn = t.donut;
    tile(ctx, dn, panel, u, { r: R, shadowAlpha: 0 });
    title(dn, a.t('Donut title', 'Key usage'));
    const seg = [['Letters', 62], ['Modifiers', 23], ['Space', 15]].map(([s, p], i) => [a.t(`Segment ${i + 1}`, s), a.t(`Segment ${i + 1} share`, `${p}%`)]);
    const names = seg.map((x) => x[0]), shares = seg.map((x) => x[1]);
    const parts0 = shares.map((s) => Math.max(0, parseFloat(s) || 0)), parts = parts0.some((p) => p > 0) ? parts0 : [1, 1, 1], dc = [c0, c1, c2], side = dn.w > dn.h * 1.25;
    const dR = side ? Math.min((dn.h - 2 * P - 50 * u) * 0.5, dn.w * 0.2) : Math.min((dn.h - 2 * P - 160 * u) * 0.5, dn.w * 0.3);
    const dcx = side ? dn.x + P + dR + 10 * u : dn.x + dn.w / 2, dcy = side ? dn.y + P + 50 * u + (dn.h - 2 * P - 50 * u) / 2 : dn.y + P + 50 * u + dR;
    if (dR > 20 * u) {
      donut(ctx, dcx, dcy, dR * 0.84, dR * 0.32, parts, dc, 5 * u);
      text(ctx, a.t('Donut number', '12.4k'), dcx, dcy + 2 * u, { size: dR * 0.34, maxW: dR * 1.25, family: sans, weight: 600, colour: ink, align: 'center', baseline: 'middle' });
      text(ctx, a.t('Donut label', 'keys today'), dcx, dcy + dR * 0.3, { size: Math.max(12 * u, dR * 0.13), maxW: dR * 1.25, family: sans, colour: grey, align: 'center', baseline: 'middle' });
    }
    names.forEach((nm, i) => {
      const lx = side ? dcx + dR + 40 * u : dn.x + P, ly = side ? dcy - 34 * u + i * 40 * u : dcy + dR + 40 * u + i * 30 * u, lw = side ? dn.x + dn.w - P - lx : dn.w - 2 * P;
      rrect(ctx, lx, ly - 13 * u, 16 * u, 16 * u, 4 * u); ctx.fillStyle = css(dc[i]); ctx.fill();
      text(ctx, nm, lx + 28 * u, ly, { size: 19 * u, maxW: lw - 110 * u, family: sans, colour: ink, alpha: 0.85 });
      text(ctx, shares[i], lx + lw, ly, { size: 19 * u, family: mono, colour: grey, align: 'right' });
    });
    // key heatmap
    const hm = t.heat;
    tile(ctx, hm, panel, u, { r: R, shadowAlpha: 0 });
    title(hm, a.t('Heatmap title', 'Key heatmap'));
    const lo2 = mix(panel, heat, 0.1), area = { x: hm.x + P, y: hm.y + P + 50 * u, w: hm.w - 2 * P, h: hm.h - 2 * P - 100 * u };
    const unit = heatmap(ctx, area, lo2, heat, r);
    const ly = hm.y + hm.h - P - 8 * u, sw = unit * 0.7;
    text(ctx, a.t('Scale low', 'Less'), hm.x + P, ly, { size: 16 * u, family: sans, colour: grey });
    for (let i = 0; i < 5; i++) { rrect(ctx, hm.x + P + 52 * u + i * (sw + 6 * u), ly - sw + 2 * u, sw, sw, sw * 0.22); ctx.fillStyle = css(mix(lo2, heat, Math.sqrt(i / 4))); ctx.fill(); }
    text(ctx, a.t('Scale high', 'More'), hm.x + P + 52 * u + 5 * (sw + 6 * u) + 6 * u, ly, { size: 16 * u, family: sans, colour: grey });
  },
};

// 6. Home hub: a smart-home panel made only of circles and capsules, in earthy colours with one bright accent.
const hub = {
  name: 'Home hub', blurb: 'A smart-home panel of circles and capsules: a big temperature dial, light switches, tall sliders and the board in the widest capsule.',
  defaults: { bg: '#d9cbb8', tile: '#f3ebdf', ink: '#2d2620', accent: '#ff5722', clay: '#b9714f', sage: '#8c9b7a', dark: '#38302a', board: '#c9b49a', room: 'The study', temp: '24°', tempLabel: 'Fan until 9 pm', time: '7:37', day: '', sliders: [['Lamp', '70%'], ['Fan', '45%'], ['Clack', '90%']], sun: '31°', sunLabel: 'Sunny' },
  frame(a) {
    const { W, H, u } = a, g = 26 * u;
    if (a.wide) {
      const M = 72 * u, I = Math.min(W - 2 * M, H * 2.75), x0 = (W - I) / 2, h1 = H * 0.52, h2 = H - 2 * M - g - h1, y2 = M + h1 + g, d = (h2 - g) / 2, sw = h2 * 0.4;
      const cap = { x: x0, y: M, w: I - h1 - g, h: h1 }, dial = { x: x0 + I - h1, y: M, w: h1, h: h1 }; let x = x0 + I;
      const sun = { x: (x -= h2), y: y2, w: h2, h: h2 }; x -= g; const sl = []; for (let i = 2; i >= 0; i--) { x -= sw; sl[i] = { x, y: y2, w: sw, h: h2 }; x -= g; }
      const tg = [0, 1, 2, 3].map((i) => ({ x: x - 2 * d - g + (i % 2) * (d + g), y: y2 + Math.floor(i / 2) * (d + g), w: d, h: d })); x -= 2 * d + 2 * g;
      return { t: { cap, dial, sun, sl, tg, clock: { x: x0, y: y2, w: x - x0, h: h2 } }, board: { x: cap.x + cap.w * 0.13, y: cap.y + cap.h * 0.21, w: cap.w * 0.74, h: cap.h * 0.66 } };
    }
    const M = 54 * u, y = clockLine(a) + 24 * u, w = W - 2 * M, half = (w - g) / 2, cap = { x: M, y, w, h: 410 * u }, y2 = y + cap.h + g, d = (half - g) / 2, y3 = y2 + half + g, sh = 96 * u;
    return { t: { cap, dial: { x: M, y: y2, w: half, h: half }, tg: [0, 1, 2, 3].map((i) => ({ x: M + half + g + (i % 2) * (d + g), y: y2 + Math.floor(i / 2) * (d + g), w: d, h: d })), clock: { x: M, y: y3, w, h: 190 * u }, sl: [0, 1, 2].map((i) => ({ x: M, y: y3 + 190 * u + g + i * (sh + g * 0.7), w, h: sh })) }, board: { x: cap.x + cap.w * 0.08, y: cap.y + cap.h * 0.25, w: cap.w * 0.84, h: cap.h * 0.62 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, frame: { t } } = a, sans = a.fonts.sans;
    const [bg, tl, ink, acc, clayC, sage, dark, bc] = a.cols([v.bg, v.tile, v.ink, v.accent, v.clay, v.sage, v.dark, v.board]);
    ctx.fillStyle = linear(ctx, 0, 0, W, H, [shade(bg, 0.14), bg, shade(bg, -0.1)]); ctx.fillRect(0, 0, W, H); glow(ctx, W * 0.8, H * 0.1, Math.max(W, H) * 0.4, shade(acc, 0.55), 0.28);
    const cap = (b, fill, o = {}) => tile(ctx, b, fill, u, { r: Math.min(b.w, b.h) / 2, shade: shade(ink, -0.4), shadowAlpha: 0.16, blur: 40, dy: 16, ...o }), mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
    // the board's capsule
    const c = t.cap, R = Math.min(c.w, c.h) / 2; cap(c, linear(ctx, c.x, c.y, c.x + c.w, c.y + c.h, [shade(bc, 0.3), bc]));
    ctx.save(); rrect(ctx, c.x, c.y, c.w, c.h, R); ctx.clip(); glow(ctx, ...mid(c), c.w * 0.45, WHITE, 0.45); ctx.restore();
    const py = c.y + (a.wide ? 34 : 30) * u, pcx = c.x + c.w / 2, room = a.t('Room', a.title || v.room); const rw = measure(ctx, room, 26 * u, sans, 600);
    if (room.trim()) pill(ctx, pcx - (rw + 26 * 1.8 * u + 26 * 1.05 * u) / 2, py, room, 26 * u, sans, tl, ink, { dot: acc, alpha: 0.9 });
    a.boards({ shadow: { colour: shade(bc, -0.7), alpha: 0.38, blur: 28 * u, dy: 22 * u }, contact: { alpha: 0.16, spread: 0.5, height: 0.08 } });
    // the temperature dial: ticks and an arc that follow the number, 10° to 40°
    const q = t.dial, [dx, dy] = mid(q), dr = q.w / 2; cap(q, dark); const temp = a.t('Temperature', v.temp), f = clamp(((parseFloat(temp) || 0) - 10) / 30, 0, 1), a0 = Math.PI * 0.75, sp = Math.PI * 1.5;
    ctx.lineCap = 'round'; for (let i = 0; i <= 48; i++) { const s = i / 48, th = a0 + sp * s, on = s <= f; ctx.lineWidth = dr * 0.024; ctx.strokeStyle = on ? css(acc) : css(tl, 0.22); line(ctx, dx + Math.cos(th) * dr * 0.76, dy + Math.sin(th) * dr * 0.76, dx + Math.cos(th) * dr * 0.88, dy + Math.sin(th) * dr * 0.88); }
    circle(ctx, dx, dy, dr * 0.64); ctx.fillStyle = linear(ctx, dx - dr * 0.5, dy - dr * 0.6, dx + dr * 0.4, dy + dr * 0.6, [shade(dark, 0.18), shade(dark, -0.12)]); ctx.fill();
    { const th = a0 + sp * f; circle(ctx, dx + Math.cos(th) * dr * 0.53, dy + Math.sin(th) * dr * 0.53, dr * 0.045); ctx.fillStyle = css(acc); ctx.fill(); }
    text(ctx, temp, dx + dr * 0.03, dy + dr * 0.12, { size: dr * 0.44, maxW: dr * 0.86, family: sans, weight: 600, colour: tl, align: 'center', spacing: -0.03 }); text(ctx, a.t('Temperature label', v.tempLabel), dx, dy + dr * 0.31, { size: dr * 0.092, maxW: dr * 0.84, family: sans, weight: 500, colour: tl, alpha: 0.7, align: 'center' });
    // the clock
    const k = t.clock, tall = k.h > k.w * 0.8, kp = tall ? k.w * 0.14 : k.h * 0.36; cap(k, tl); const kw = k.w - (k.w > k.h * 1.9 ? kp + k.h : 2 * kp);
    if (k.w > k.h * 1.9) { // room for a clock face, its hands set to the time
      const [hh, mm] = a.t('Time', v.time).split(/\D+/).map((n) => parseFloat(n) || 0), cr = k.h * 0.38, x = k.x + k.w - k.h / 2, y = k.y + k.h / 2; circle(ctx, x, y, cr); ctx.fillStyle = css(shade(bg, 0.12)); ctx.fill(); ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const th = (i / 12) * TAU; ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink, i % 3 ? 0.25 : 0.7); line(ctx, x + Math.cos(th) * cr * 0.8, y + Math.sin(th) * cr * 0.8, x + Math.cos(th) * cr * 0.88, y + Math.sin(th) * cr * 0.88); }
      for (const [f1, l, w, col] of [[((hh % 12) + mm / 60) / 12, 0.46, 11, ink], [mm / 60, 0.68, 7, acc]]) { const th = f1 * TAU - Math.PI / 2; ctx.lineWidth = w * u; ctx.strokeStyle = css(col); line(ctx, x, y, x + Math.cos(th) * cr * l, y + Math.sin(th) * cr * l); } circle(ctx, x, y, 9 * u); ctx.fillStyle = css(ink); ctx.fill();
    }
    text(ctx, a.t('Time', v.time), k.x + kp, k.y + k.h * 0.56, { size: k.h * 0.46, maxW: kw, family: sans, weight: 600, colour: ink, spacing: -0.04 }); text(ctx, a.t('Day', a.sub || v.day || new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')), k.x + kp + 4 * u, k.y + k.h * 0.78, { size: Math.min(28 * u, k.h * 0.15), maxW: kw, family: sans, weight: 500, colour: ink, alpha: 0.65 });
    // four round buttons, two of them on
    ['bolt', 'music', 'drop', 'keyboard'].forEach((ic, i) => { const b = t.tg[i], on = i === 0 || i === 3; cap(b, i === 0 ? acc : i === 3 ? sage : tl); icon(ctx, ic, ...mid(b), b.w * 0.42, on ? WHITE : ink, b.w * 0.032); });
    // sliders: capsules filled to their number
    const fills = [acc, sage, clayC]; v.sliders.forEach(([n0, v0], i) => {
      const b = t.sl[i], val = a.t(`Slider ${i + 1} value`, v0), pct = clamp((parseFloat(val) || 0) / 100, 0, 1), name = a.t(`Slider ${i + 1}`, n0), r0 = Math.min(b.w, b.h) / 2; cap(b, shade(bg, -0.14), { shadowAlpha: 0.08 });
      ctx.save(); rrect(ctx, b.x, b.y, b.w, b.h, r0); ctx.clip(); ctx.fillStyle = css(fills[i % 3]);
      if (a.wide) { const h = b.h * (0.2 + 0.8 * pct); ctx.fillRect(b.x, b.y + b.h - h, b.w, h); ctx.fillStyle = css(WHITE, 0.85); rrect(ctx, b.x + b.w * 0.36, b.y + b.h - h + 14 * u, b.w * 0.28, 7 * u, 4 * u); ctx.fill(); } else { const w = b.w * (0.12 + 0.88 * pct); ctx.fillRect(b.x, b.y, w, b.h); ctx.fillStyle = css(WHITE, 0.85); rrect(ctx, b.x + w - 22 * u, b.y + b.h * 0.34, 7 * u, b.h * 0.32, 4 * u); ctx.fill(); } ctx.restore();
      if (a.wide) { const fg = WHITE; text(ctx, val, b.x + b.w / 2, b.y + b.h - b.w * 0.62, { size: 33 * u, maxW: b.w * 0.76, family: sans, weight: 700, colour: fg, align: 'center' }); text(ctx, name, b.x + b.w / 2, b.y + b.h - b.w * 0.36, { size: 21 * u, maxW: b.w * 0.64, family: sans, weight: 500, colour: fg, align: 'center' }); }
      else { text(ctx, name, b.x + 44 * u, b.y + b.h / 2 + 2 * u, { size: 32 * u, maxW: b.w * 0.2, family: sans, weight: 600, colour: WHITE, baseline: 'middle' }); text(ctx, val, b.x + b.w * 0.36, b.y + b.h / 2 + 2 * u, { size: 32 * u, maxW: b.w * 0.2, family: sans, weight: 700, colour: WHITE, baseline: 'middle', align: 'right', alpha: 0.92 }); }
    });
    // the sun, low over a hill, in a circle
    if (t.sun) { const b = t.sun, [x, y] = mid(b), sr = b.w / 2; cap(b, linear(ctx, 0, b.y, 0, b.y + b.h, [shade(acc, 0.62), shade(acc, 0.28)])); ctx.save(); circle(ctx, x, y, sr); ctx.clip(); ctx.fillStyle = css(acc); circle(ctx, x + sr * 0.3, y + sr * 0.12, sr * 0.36); ctx.fill(); ctx.fillStyle = css(clayC); circle(ctx, x - sr * 0.4, y + sr * 1.42, sr * 1.1); ctx.fill(); ctx.fillStyle = css(shade(clayC, -0.28)); circle(ctx, x + sr * 0.75, y + sr * 1.62, sr * 1.1); ctx.fill(); ctx.restore();
      text(ctx, a.t('Outside', v.sun), x, y - sr * 0.4, { size: sr * 0.42, maxW: sr * 1.1, family: sans, weight: 600, colour: ink, align: 'center', spacing: -0.02 }); text(ctx, a.t('Weather', v.sunLabel), x, y + sr * 0.72, { size: sr * 0.15, maxW: sr * 1.1, family: sans, weight: 600, colour: WHITE, align: 'center' }); }
    grain(ctx, W, H, 0.035, 'multiply', 7);
  },
};

export default {
  id: 'bento', name: 'Rounded UI / bento',
  icon: '<rect width="64" height="30" fill="#ebeae5"/><rect x="3" y="3" width="34" height="16" rx="3" fill="#d9e4ef"/><rect x="39" y="3" width="22" height="8" rx="2.5" fill="#1d1d1f"/><rect x="39" y="13" width="10" height="6" rx="2" fill="#ff9f0a"/><rect x="51" y="13" width="10" height="6" rx="2" fill="#fff"/><rect x="3" y="21" width="16" height="6" rx="2" fill="#fff"/><rect x="21" y="21" width="16" height="6" rx="2" fill="#5e5ce6"/><rect x="39" y="21" width="22" height="6" rx="2" fill="#fff"/><rect x="9" y="8" width="22" height="7" rx="1.5" fill="#8a96a3"/>',
  layouts: { light, glass, clay: clayToys, today, dash, hub },
};
