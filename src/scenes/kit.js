// Drawing kit shared by the wallpaper scene styles (src/scenes/*.js).
//
// A style module exports { id, name, icon, layouts }. Each layout is one composition:
//   defaults  parameters a version can override (data/wallpaper/editions/<month>.json)
//   frame(a)  optional: plans the composition before anything is drawn and returns
//             { board: { x, y, w, h } } (pixels), the box the boards are fitted into, plus
//             anything draw() needs. Without it the boards sit in the middle.
//   draw(a)   draws the background, calls a.boards(effects) once, then draws what sits in front.
// The api `a`: ctx, W, H, u (1/1000 of the short side), wide, phone, r (seeded random 0..1),
// v (version parameters over the layout's defaults), cols(list) (a version's colours, or the board's
// hues when "From my board" is picked), pal (board palette) and accent, title, sub, opt(k),
// dense (decoration amount, 1 = default), kb (the boards' box) and boxes, frame, fonts,
// boards(fx), blurLayer(draw, amount, alpha), bloom(amount), img (preloaded pictures),
// t(label, default) and list(label, defaults): every word or number a layout draws goes through one of
// these, so it can be changed on the page ("Words in this version"). See docs/wallpaper-editions.md.

export const TAU = Math.PI * 2;
export const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
export const hex = (c) => '#' + rgb(c).map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const css = (c, a = 1) => { const [r, g, b] = rgb(c); return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`; };
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return A.map((v, i) => v + (B[i] - v) * t); };
export const lum = (c) => { const [r, g, b] = rgb(c); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
export function sat(c) { const [r, g, b] = rgb(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }
export const shade = (c, t) => (t < 0 ? mix(c, [0, 0, 0], -t) : mix(c, [255, 255, 255], t));
export const inkOn = (bg, dark = [20, 20, 20], light = [255, 255, 255]) => (lum(bg) > 0.55 ? dark : light); // readable text on bg
export const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
export const range = (r, a, b) => a + (b - a) * r();
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const shuffle = (r, a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const ids = (r, k, chars = '0123456789ABCDEF') => Array.from({ length: k }, () => chars[Math.floor(r() * chars.length)]).join('');

export function toHsl(c) {
  const [r, g, b] = rgb(c).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
export function fromHsl([h, s, l]) {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

// The board's own strong colours, most saturated first.
export function boardColours(pal, accent, n) {
  const p = [...pal].sort((x, y) => sat(y) - sat(x));
  const out = [accent, ...p.filter((c) => sat(c) > 0.2)].slice(0, n);
  while (out.length < n) out.push(mix(accent, out.length % 2 ? [255, 255, 255] : [0, 0, 0], 0.2 + 0.15 * out.length));
  return out;
}
// "From my board": each colourful colour of a version takes a hue from the board, keeping its
// own lightness and strength, so dark scenes stay dark and pastels stay pastel. Greys stay.
export function recolour(list, pal, accent) {
  const hues = boardColours(pal, accent, 4).map(toHsl);
  let k = 0;
  return list.map((c) => {
    const [, s, l] = toHsl(c);
    if (s < 0.14 || l < 0.06 || l > 0.97) return rgb(c);
    const [h, hs] = hues[k++ % hues.length];
    return fromHsl([h, hs < 0.12 ? s * 0.35 : s, l]);
  });
}

// ---------- paths ----------
export function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  const rr = Array.isArray(r) ? r : Math.max(0, Math.min(r, w / 2, h / 2));
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, rr); else ctx.rect(x, y, w, h);
}
export function star(ctx, x, y, r1, r2, n, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const t = rot + (i * Math.PI) / n, rr = i % 2 ? r2 : r1; ctx.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); }
  ctx.closePath();
}
export function sparkle(ctx, x, y, r) {
  ctx.beginPath(); ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.closePath();
}
export function heart(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.1, y + s * 0.1, x - s * 0.5, y + s * 0.05, x - s * 0.5, y - s * 0.2);
  ctx.bezierCurveTo(x - s * 0.5, y - s * 0.45, x - s * 0.15, y - s * 0.5, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.15, y - s * 0.5, x + s * 0.5, y - s * 0.45, x + s * 0.5, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.5, y + s * 0.05, x + s * 0.1, y + s * 0.1, x, y + s * 0.35); ctx.closePath();
}
// A smooth closed blob through n wobbly points.
export function blob(ctx, x, y, R, r, wobble = 0.25, n = 8, sy = 1) {
  const pts = Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, k = 1 + (r() - 0.5) * 2 * wobble; return [x + Math.cos(t) * R * k, y + Math.sin(t) * R * k * sy]; });
  ctx.beginPath();
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]); ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], m = mid(p, pts[(i + 1) % n]); ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
  ctx.closePath();
}
export function arrow(ctx, x0, y0, x1, y1, head) {
  const t = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.moveTo(x1 - Math.cos(t - 0.5) * head, y1 - Math.sin(t - 0.5) * head); ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(t + 0.5) * head, y1 - Math.sin(t + 0.5) * head); ctx.stroke();
}
export function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
export function circle(ctx, x, y, R) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, R), 0, TAU); }

// ---------- fills ----------
// stops: colours spread evenly, or [t, colour, alpha] triples
function addStops(g, stops) {
  stops.forEach((s, i) => {
    if (Array.isArray(s) && typeof s[0] === 'number' && s.length >= 2 && (typeof s[1] === 'string' || Array.isArray(s[1]))) g.addColorStop(s[0], css(s[1], s[2] ?? 1));
    else g.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, css(s));
  });
  return g;
}
export const linear = (ctx, x0, y0, x1, y1, stops) => addStops(ctx.createLinearGradient(x0, y0, x1, y1), stops);
export const radial = (ctx, x, y, r0, r1, stops, x0 = x, y0 = y) => addStops(ctx.createRadialGradient(x0, y0, r0, x, y, r1), stops);
export function fill(ctx, style, W, H) { ctx.fillStyle = style; ctx.fillRect(0, 0, W, H); }
export function glow(ctx, x, y, R, c, alpha = 0.6) { if (R <= 0) return; ctx.fillStyle = radial(ctx, x, y, 0, R, [[0, c, alpha], [1, c, 0]]); ctx.fillRect(x - R, y - R, R * 2, R * 2); }

const noiseCache = new Map();
export function noise(ctx, alpha = 0.08, seed = 1, size = 200, colour = false) {
  const key = `${alpha}:${seed}:${size}:${colour}`;
  let c = noiseCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'), d = x.createImageData(size, size); let s = seed * 9301 + 49297;
    const next = () => { s = (s * 9301 + 49297) % 233280; return (s / 233280) * 255; };
    for (let i = 0; i < d.data.length; i += 4) { const v = next(); d.data[i] = v; d.data[i + 1] = colour ? next() : v; d.data[i + 2] = colour ? next() : v; d.data[i + 3] = alpha * 255; }
    x.putImageData(d, 0, 0); noiseCache.set(key, c);
  }
  return ctx.createPattern(c, 'repeat');
}
export function grain(ctx, W, H, alpha = 0.08, mode = 'overlay', seed = 3) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = mode; ctx.fillStyle = noise(ctx, alpha, seed); ctx.fillRect(0, 0, W, H); ctx.restore();
}
export function scanlines(ctx, W, H, step, alpha = 0.15, col = [0, 0, 0]) {
  ctx.save(); ctx.fillStyle = css(col, alpha); for (let y = 0; y < H; y += step) ctx.fillRect(0, y, W, Math.max(1, step * 0.4)); ctx.restore();
}
export function vignette(ctx, W, H, alpha = 0.5, inner = 0.35, col = [0, 0, 0]) {
  ctx.fillStyle = radial(ctx, W / 2, H / 2, Math.min(W, H) * inner, Math.hypot(W, H) * 0.6, [[0, col, 0], [1, col, alpha]]);
  ctx.fillRect(0, 0, W, H);
}
export function dots(ctx, x, y, w, h, step, col, radius = () => 0.3, stagger = false) {
  ctx.fillStyle = css(col); ctx.beginPath();
  for (let j = 0, yy = y + step / 2; yy < y + h + step; yy += step, j++) for (let xx = x + step / 2 + (stagger && j % 2 ? step / 2 : 0); xx < x + w + step; xx += step) {
    const rr = radius(xx, yy) * step * 0.5; if (rr <= 0.2) continue;
    ctx.moveTo(xx + rr, yy); ctx.arc(xx, yy, rr, 0, TAU);
  }
  ctx.fill();
}
export function stripes(ctx, x, y, w, h, step, col, angle = Math.PI / 4, frac = 0.5) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(angle); ctx.fillStyle = css(col);
  const R = Math.hypot(w, h);
  for (let k = -R; k < R; k += step) ctx.fillRect(k, -R, step * frac, R * 2);
  ctx.restore();
}
export function checker(ctx, x, y, w, h, s, col) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = css(col);
  for (let j = 0, yy = y; yy < y + h; yy += s, j++) for (let xx = x + (j % 2) * s; xx < x + w; xx += s * 2) ctx.fillRect(xx, yy, s, s);
  ctx.restore();
}
export function grid(ctx, x, y, w, h, step, col, width = 1, major = 0, majorCol = col) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let i = 0, xx = x; xx <= x + w + 0.5; xx += step, i++) { ctx.strokeStyle = css(major && i % major === 0 ? majorCol : col); ctx.lineWidth = width * (major && i % major === 0 ? 2 : 1); line(ctx, xx, y, xx, y + h); }
  for (let i = 0, yy = y; yy <= y + h + 0.5; yy += step, i++) { ctx.strokeStyle = css(major && i % major === 0 ? majorCol : col); ctx.lineWidth = width * (major && i % major === 0 ? 2 : 1); line(ctx, x, yy, x + w, yy); }
  ctx.restore();
}
export function hazard(ctx, x, y, w, h, a, b, step) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = css(a); ctx.fillRect(x, y, w, h);
  ctx.fillStyle = css(b);
  for (let k = -h; k < w + h; k += step * 2) { poly(ctx, [[x + k, y + h], [x + k + step, y + h], [x + k + step + h, y], [x + k + h, y]]); ctx.fill(); }
  ctx.restore();
}
export function barcode(ctx, x, y, w, h, r, col) {
  ctx.fillStyle = css(col); let xx = x; const unit = w / 95;
  while (xx < x + w - unit * 2) { const bw = pick(r, [1, 1, 2, 3]) * unit; ctx.fillRect(xx, y, bw, h); xx += bw + pick(r, [1, 1, 2, 3]) * unit; }
}
// Pixel bitmaps: rows of '#'
export function sprite(ctx, rows, x, y, px, col) {
  ctx.fillStyle = css(col);
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(x + i * px, y + j * px, px + 0.5, px + 0.5); });
}
export const PIX = {
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  star: ['..#..', '..#..', '#####', '.###.', '##.##'],
  spark: ['..#..', '.###.', '#####', '.###.', '..#..'],
  flower: ['.#.#.', '#####', '.#o#.', '#####', '.#.#.'],
};

// ---------- type ----------
export const font = (size, family, weight = 400, style = 'normal') => `${style === 'italic' ? 'italic ' : ''}${weight} ${Math.max(1, size)}px ${family}`;
export function setSpacing(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`; }
// The largest size (up to maxH) at which text fits maxW.
export function fit(ctx, str, family, maxW, maxH, weight = 400, style = 'normal', spacing = 0) {
  ctx.save();
  ctx.font = font(maxH, family, weight, style); setSpacing(ctx, spacing * maxH);
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w > maxW ? (maxH * maxW) / w : maxH;
}
export function measure(ctx, str, size, family, weight = 400, style = 'normal', spacing = 0) {
  ctx.save(); ctx.font = font(size, family, weight, style); setSpacing(ctx, spacing * size);
  const w = ctx.measureText(str).width; ctx.restore(); return w;
}
// Draw text. o: { size, family, weight, style, colour, align, baseline, spacing (em), alpha, stroke,
// strokeWidth, maxW (shrink to fit), shadow: { colour, blur, x, y }, rotate }
export function text(ctx, str, x, y, o = {}) {
  if (!str) return 0;
  ctx.save();
  let size = o.size ?? 20;
  if (o.maxW) size = Math.min(size, fit(ctx, str, o.family, o.maxW, size, o.weight, o.style, o.spacing ?? 0));
  ctx.font = font(size, o.family, o.weight ?? 400, o.style);
  setSpacing(ctx, (o.spacing ?? 0) * size);
  ctx.textAlign = o.align ?? 'left'; ctx.textBaseline = o.baseline ?? 'alphabetic';
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  let X = x, Y = y; // a gradient colour is in page coordinates, or in the text's own when it is turned
  if (o.rotate) { ctx.translate(x, y); ctx.rotate(o.rotate); X = 0; Y = 0; }
  if (o.shadow) { ctx.shadowColor = css(o.shadow.colour ?? [0, 0, 0], o.shadow.alpha ?? 0.35); ctx.shadowBlur = o.shadow.blur ?? 10; ctx.shadowOffsetX = o.shadow.x ?? 0; ctx.shadowOffsetY = o.shadow.y ?? 0; }
  if (o.stroke && o.strokeUnder) { ctx.lineJoin = 'round'; ctx.lineWidth = o.strokeWidth ?? 2; ctx.strokeStyle = css(o.stroke); ctx.strokeText(str, X, Y); ctx.shadowColor = 'transparent'; }
  if (o.colour !== undefined && o.colour !== null) { ctx.fillStyle = typeof o.colour === 'object' && !Array.isArray(o.colour) ? o.colour : css(o.colour); ctx.fillText(str, X, Y); }
  if (o.stroke && !o.strokeUnder) { ctx.shadowColor = 'transparent'; ctx.lineJoin = 'round'; ctx.lineWidth = o.strokeWidth ?? 2; ctx.strokeStyle = css(o.stroke); ctx.strokeText(str, X, Y); }
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}
// Words broken into lines no wider than maxW.
export function wrap(ctx, str, maxW, size, family, weight = 400, style = 'normal') {
  ctx.save(); ctx.font = font(size, family, weight, style);
  const lines = [];
  for (const para of String(str).split('\n')) {
    let ln = '';
    for (const w of para.split(/\s+/).filter(Boolean)) { const t = ln ? `${ln} ${w}` : w; if (ctx.measureText(t).width > maxW && ln) { lines.push(ln); ln = w; } else ln = t; }
    lines.push(ln);
  }
  ctx.restore();
  return lines;
}
export function paragraph(ctx, str, x, y, maxW, o) {
  const lines = wrap(ctx, str, maxW, o.size, o.family, o.weight, o.style), lh = (o.lineHeight ?? 1.35) * o.size;
  lines.forEach((l, i) => text(ctx, l, x, y + i * lh, o));
  return lines.length * lh;
}
export const upper = (s) => String(s ?? '').toUpperCase();

// ---------- layout ----------
// The space a layout may use for the boards: on a phone, below the lock screen clock.
export const clockLine = (a) => (a.phone ? a.H * 0.27 : 0);
export function box(x, y, w, h) { return { x, y, w, h }; }
export const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
export const grow = (b, d, dy = d) => ({ x: b.x - d, y: b.y - dy, w: b.w + 2 * d, h: b.h + 2 * dy });
export const overlaps = (p, q, pad = 0) => p.x < q.x + q.w + pad && q.x < p.x + p.w + pad && p.y < q.y + q.h + pad && q.y < p.y + p.h + pad;
// A random point at least `pad` away from the boards (and anything in `avoid`), below the phone clock.
export function freeSpot(a, pad = 0, avoid = [], tries = 60) {
  const { W, H, kb, r } = a;
  let best = null, bd = -1;
  for (let i = 0; i < tries; i++) {
    const x = range(r, -0.02, 1.02) * W, y = range(r, -0.02, 1.02) * H;
    if (a.phone && y < H * 0.27 && i < tries - 1) continue;
    let d = Infinity;
    for (const b of [kb, ...avoid]) {
      const dx = Math.max(b.x - pad - x, 0, x - (b.x + b.w + pad)), dy = Math.max(b.y - pad - y, 0, y - (b.y + b.h + pad));
      d = Math.min(d, Math.hypot(dx, dy));
    }
    if (d > 0) return [x, y];
    if (d > bd) { bd = d; best = [x, y]; }
  }
  return best ?? [r() * W, r() * H];
}
// Place n boxes of size w×h away from the boards and from each other.
export function scatterBoxes(a, n, size, pad, avoid = []) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const [w, h] = typeof size === 'function' ? size(i) : size;
    let best = null;
    for (let t = 0; t < 30; t++) {
      const x = range(a.r, 0, a.W - w), y = range(a.r, clockLine(a), a.H - h), b = { x, y, w, h };
      if (![a.kb, ...avoid, ...out].some((q) => overlaps(b, q, pad))) { best = b; break; }
    }
    if (best) out.push(best);
  }
  return out;
}

// ---------- UI pieces ----------
export function panel(ctx, b, o = {}) {
  ctx.save();
  if (o.hard) { ctx.fillStyle = css(o.hard.colour ?? [0, 0, 0]); rrect(ctx, b.x + o.hard.dx, b.y + o.hard.dy, b.w, b.h, o.radius ?? 0); ctx.fill(); }
  if (o.shadow) { ctx.shadowColor = css(o.shadow.colour ?? [0, 0, 0], o.shadow.alpha ?? 0.25); ctx.shadowBlur = o.shadow.blur ?? 20; ctx.shadowOffsetX = o.shadow.x ?? 0; ctx.shadowOffsetY = o.shadow.y ?? 8; }
  rrect(ctx, b.x, b.y, b.w, b.h, o.radius ?? 0);
  if (o.fill) { ctx.fillStyle = Array.isArray(o.fill) || typeof o.fill === 'string' ? css(o.fill, o.alpha ?? 1) : o.fill; ctx.fill(); }
  ctx.shadowColor = 'transparent';
  if (o.stroke) { ctx.lineWidth = o.width ?? 2; ctx.strokeStyle = css(o.stroke, o.strokeAlpha ?? 1); ctx.stroke(); }
  ctx.restore();
}
// The largest box of aspect ar that fits in b, centred.
export function fitBox(b, ar, k = 1) {
  let w = b.w * k, h = w / ar;
  if (h > b.h * k) { h = b.h * k; w = h * ar; }
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
}
