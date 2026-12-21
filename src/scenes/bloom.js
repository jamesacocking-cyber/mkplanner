// Hyper bloom: saturated, glowing, dreamy florals.
import { TAU, css, rgb, mix, shade, pick, range, clamp, sparkle, blob, radial, linear, glow, grain, text, fit, freeSpot, circle, rrect, clockLine } from './kit.js';

function petalPath(ctx, rr, w, shape) {
  ctx.beginPath(); ctx.moveTo(0, 0);
  if (shape === 'pointed') {
    ctx.bezierCurveTo(w * 1.05, -rr * 0.3, w * 0.55, -rr * 0.8, 0, -rr);
    ctx.bezierCurveTo(-w * 0.55, -rr * 0.8, -w * 1.05, -rr * 0.3, 0, 0);
  } else if (shape === 'heart') {
    ctx.bezierCurveTo(w * 1.1, -rr * 0.3, w * 1.0, -rr * 1.0, w * 0.35, -rr * 1.0);
    ctx.quadraticCurveTo(0, -rr * 1.0, 0, -rr * 0.88);
    ctx.quadraticCurveTo(0, -rr * 1.0, -w * 0.35, -rr * 1.0);
    ctx.bezierCurveTo(-w * 1.0, -rr * 1.0, -w * 1.1, -rr * 0.3, 0, 0);
  } else {
    ctx.bezierCurveTo(w, -rr * 0.25, w * 0.95, -rr * 0.85, 0, -rr);
    ctx.bezierCurveTo(-w * 0.95, -rr * 0.85, -w, -rr * 0.25, 0, 0);
  }
}
// A soft-shaded flower: two rings of gradient petals and a seeded centre.
export function flower(ctx, x, y, R, petals, outer, inner, rot, centre, shape = 'round') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const layers = shape === 'daisy' ? [[1, 0, outer, inner]] : [[1, 0, outer, inner], [0.62, 0.5, mix(outer, [255, 255, 255], 0.25), mix(inner, [255, 255, 255], 0.35)]];
  for (const [scale, off, colO, colI] of layers) {
    const rr = R * scale, w = rr * (shape === 'daisy' ? 0.16 : petals > 6 ? 0.42 : 0.6);
    const g = ctx.createRadialGradient(0, 0, rr * 0.05, 0, 0, rr);
    g.addColorStop(0, css(colI)); g.addColorStop(0.55, css(mix(colI, colO, 0.6))); g.addColorStop(1, css(colO));
    for (let i = 0; i < petals; i++) {
      ctx.save(); ctx.rotate(((i + off) * TAU) / petals);
      petalPath(ctx, rr, w, shape);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = Math.max(1, rr * 0.012);
      ctx.beginPath(); ctx.moveTo(0, -rr * 0.15); ctx.lineTo(0, -rr * 0.85); ctx.stroke();
      ctx.restore();
    }
  }
  const cr = R * (shape === 'daisy' ? 0.22 : 0.16);
  ctx.fillStyle = radial(ctx, 0, 0, 0, cr * 1.05, [[0, mix(centre, [255, 255, 255], 0.5)], [1, centre]], -R * 0.04, -R * 0.04);
  circle(ctx, 0, 0, cr); ctx.fill();
  ctx.fillStyle = css(mix(centre, [80, 20, 0], 0.4));
  for (let i = 0; i < 14; i++) { const t = (i * TAU) / 14; circle(ctx, Math.cos(t) * cr * 0.68, Math.sin(t) * cr * 0.68, R * 0.018); ctx.fill(); }
  ctx.restore();
}
function bokeh(a, n, cols, size = [0.004, 0.03]) {
  const { ctx, W, H, r } = a, m = Math.min(W, H);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, rad = m * range(r, size[0], size[1]);
    ctx.fillStyle = radial(ctx, x, y, 0, rad, [[0, [255, 255, 255], 0.7], [0.6, pick(r, cols), 0.35], [1, [255, 255, 255], 0]]);
    circle(ctx, x, y, rad); ctx.fill();
  }
  ctx.restore();
}
function sparkles(a, n, box, col = [255, 255, 255]) {
  const { ctx, r } = a, m = Math.min(a.W, a.H);
  ctx.save(); ctx.fillStyle = css(col, 0.9);
  for (let i = 0; i < n; i++) { sparkle(ctx, box.x + range(r, -0.1, 1.1) * box.w, box.y + range(r, -0.2, 1.2) * box.h, m * range(r, 0.006, 0.018)); ctx.fill(); }
  ctx.restore();
}
function caption(a, colour, family, weight, style, shadow) {
  const { ctx, W, H, u } = a, title = a.t('Title', a.title), sub = a.t('Second line', a.sub);
  if (!title && !sub) return;
  const y = a.phone ? H * 0.9 : H - 80 * u, x = a.phone ? W / 2 : 80 * u, align = a.phone ? 'center' : 'left';
  if (title) text(ctx, title, x, y - (sub ? 46 * u : 0), { size: 130 * u, maxW: W * (a.phone ? 0.86 : 0.6), family, weight, style, colour, align, shadow });
  if (sub) text(ctx, sub.toUpperCase(), x + (a.phone ? 0 : 4 * u), y, { size: 30 * u, family: a.fonts.sans, weight: 500, spacing: 0.2, colour, align, shadow });
}

// 1. Petal storm: flowers everywhere, near and far, in a sunset haze.
const storm = {
  name: 'Petal storm', blurb: 'Flowers in every layer, from soft-focus far away to sharp up close.',
  defaults: {
    bg: ['#2b0638', '#ff2e88', '#ff8a1f'], bgDir: 'diag', glows: 5, petals: ['#ff2e88', '#ff5e3a', '#ffb31f', '#c13cff', '#ff7ad9'],
    inner: '#fff1c2', shape: 'round', counts: [5, 6, 8, 12], arrange: 'scatter', near: 5, far: 8, front: 3, size: [0.12, 0.3],
    bokeh: 1, halo: '#fff5fa', haloAlpha: 0.55, bloom: 0.35, titleFont: 'serif', text: '#ffffff',
  },
  draw(a) {
    const { ctx, W, H, u, r, kb, v } = a, m = Math.min(W, H), n = (k) => Math.max(0, Math.round(k * a.dense));
    const bg = a.cols(v.bg), petals = a.cols(v.petals), inner = rgb(v.inner);
    ctx.fillStyle = v.bgDir === 'radial' ? radial(ctx, W / 2, H / 2, 0, Math.hypot(W, H) / 2, [[0, bg[0]], [0.55, bg[1]], [1, bg[2]]])
      : linear(ctx, 0, 0, v.bgDir === 'vertical' ? 0 : W, H, [[0, bg[0]], [0.55, bg[1]], [1, bg[2]]]);
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < v.glows; i++) glow(ctx, range(r, 0, W), range(r, 0, H), Math.max(W, H) * range(r, 0.2, 0.45), pick(r, petals), 0.55);
    const fl = (c, x, y, size) => flower(c, x, y, size, pick(r, v.counts), pick(r, petals), inner, r() * TAU, pick(r, petals), v.shape);
    a.blurLayer((c) => { for (let i = 0; i < n(v.far); i++) fl(c, range(r, -0.05, 1.05) * W, range(r, -0.05, 1.05) * H, m * range(r, 0.18, 0.4)); }, 0.012);
    const cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2, near = n(v.near);
    for (let i = 0; i < near; i++) {
      let x, y;
      if (v.arrange === 'ring') { const t = (i / near) * TAU + range(r, -0.2, 0.2); x = cx + Math.cos(t) * (kb.w * 0.62 + m * 0.1); y = cy + Math.sin(t) * (kb.h * 0.62 + m * 0.12); }
      else if (v.arrange === 'cascade') { const t = i / Math.max(1, near - 1), c0 = i % 2 ? [W, H] : [0, 0]; x = c0[0] + (cx - c0[0]) * t * 0.55 + range(r, -1, 1) * m * 0.08; y = c0[1] + (cy - c0[1]) * t * 0.55 + range(r, -1, 1) * m * 0.08; }
      else [x, y] = freeSpot(a, m * 0.08);
      fl(ctx, x, y, v.arrange === 'cascade' ? m * (v.size[1] - (v.size[1] - v.size[0]) * (i / Math.max(1, near))) : m * range(r, v.size[0], v.size[1]));
    }
    glow(ctx, cx, cy, Math.max(kb.w, kb.h) * 0.75, rgb(v.halo), v.haloAlpha);
    a.boards({ glow: { colour: rgb(v.halo), size: 60 * u, alpha: 0.9 }, shadow: { alpha: 0.35, blur: 50 * u, dy: 30 * u } });
    a.blurLayer((c) => {
      for (let i = 0; i < n(v.front); i++) { const e = pick(r, [[0, range(r, 0, H)], [W, range(r, 0, H)], [range(r, 0, W), 0], [range(r, 0, W), H]]); fl(c, e[0], e[1], m * range(r, 0.22, 0.38)); }
    }, 0.02, 0.9);
    bokeh(a, (18 + a.dense * 18) * v.bokeh, petals);
    sparkles(a, 6 + a.dense * 5, kb);
    caption(a, rgb(v.text), v.titleFont === 'sans' ? a.fonts.sans : a.fonts.serif, v.titleFont === 'sans' ? 800 : 500, v.titleFont === 'sans' ? 'normal' : 'italic', { colour: [40, 0, 40], alpha: 0.35, blur: 30 * u });
    a.bloom(v.bloom);
  },
};

// 2. Macro bloom: one enormous flower, cropped by the screen, shot up close.
const macro = {
  name: 'Macro bloom', blurb: 'One giant flower filling the screen, petals soft at the edges like a macro lens.',
  defaults: { bg: ['#ffd9c9', '#ff7a9a'], petals: ['#ff3d7f', '#ff8fb1', '#ffd1dc'], centre: '#ffb31f', rings: [11, 9, 7], dew: 14, text: '#5a0f2e' },
  frame(a) {
    const { W, H } = a;
    // the flower's heart sits off to one side; the board takes the other side
    const f = a.wide ? { x: W * 0.7, y: H * 0.56, R: Math.max(H * 0.95, W * 0.36) } : { x: W * 0.62, y: H * 0.44, R: H * 0.42 };
    const board = a.wide ? { x: W * 0.05, y: H * 0.2, w: W * 0.52, h: H * 0.62 } : { x: W * 0.06, y: H * 0.56, w: W * 0.88, h: H * 0.3 };
    return { f, board };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { f } } = a;
    const [b0, b1] = a.cols(v.bg), [p0, p1, p2] = a.cols(v.petals), cen = a.cols([v.centre])[0];
    ctx.fillStyle = radial(ctx, f.x, f.y, 0, Math.hypot(W, H), [[0, b0], [1, b1]]); ctx.fillRect(0, 0, W, H);
    // petals: lighter at the heart, saturated at the tip, with an edge, a crease and a soft shadow underneath
    const petal = (c, R, count, i, off, curl, jit) => {
      const t = ((i + off) / count) * TAU + jit[0], len = R * jit[1], w = len * (TAU / count) * 0.78;
      c.translate(f.x, f.y); c.rotate(t);
      c.beginPath(); c.moveTo(0, 0);
      c.bezierCurveTo(w * 1.15, -len * 0.22, w * (1.05 + curl), -len * 0.92, 0, -len);
      c.bezierCurveTo(-w * (1.05 - curl), -len * 0.92, -w * 1.15, -len * 0.22, 0, 0);
      return { len, w };
    };
    const ring = (R, count, col, base, off, curl) => {
      const jit = Array.from({ length: count }, () => [range(r, -0.05, 0.05), range(r, 0.9, 1.05)]);
      a.blurLayer((c) => { for (let i = 0; i < count; i++) { c.save(); petal(c, R * 1.04, count, i, off, curl, jit[i]); c.fillStyle = css(shade(col, -0.65), 0.55); c.fill(); c.restore(); } }, 0.006, 0.9);
      for (let i = 0; i < count; i++) {
        ctx.save();
        const { len, w } = petal(ctx, R, count, i, off, curl, jit[i]);
        ctx.fillStyle = linear(ctx, 0, 0, 0, -len, [[0, base], [0.5, mix(base, col, 0.65)], [1, col]]); ctx.fill();
        ctx.fillStyle = linear(ctx, -w, 0, w, 0, [[0, [255, 255, 255], 0], [0.32, [255, 255, 255], 0.2], [0.62, [255, 255, 255], 0]]); ctx.fill();
        ctx.strokeStyle = css(shade(col, -0.35), 0.5); ctx.lineWidth = Math.max(1, len * 0.005); ctx.stroke();
        ctx.strokeStyle = css(shade(col, -0.3), 0.28); ctx.lineWidth = Math.max(1, len * 0.003);
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(0, -len * 0.1); ctx.quadraticCurveTo(k * w * 0.32, -len * 0.55, k * w * 0.46, -len * 0.9); ctx.stroke(); }
        ctx.restore();
      }
    };
    // the outermost petals fall out of focus
    a.blurLayer((c) => { for (let i = 0; i < v.rings[0]; i++) { c.save(); petal(c, f.R * 1.3, v.rings[0], i, 0.5, 0.1, [0, 1]); c.fillStyle = css(shade(p0, -0.15)); c.fill(); c.restore(); } }, 0.012);
    ring(f.R, v.rings[0], p0, mix(p2, p0, 0.25), 0, 0.15);
    ring(f.R * 0.7, v.rings[1], mix(p0, p1, 0.55), p2, 0.5, -0.12);
    ring(f.R * 0.42, v.rings[2], p1, [255, 246, 242], 0.25, 0.2);
    const cr = f.R * 0.13;
    ctx.fillStyle = radial(ctx, f.x, f.y, 0, cr, [[0, shade(cen, 0.5)], [0.7, cen], [1, shade(cen, -0.3)]]); circle(ctx, f.x, f.y, cr); ctx.fill();
    for (let i = 0; i < 90; i++) { // stamens
      const t = i * 2.39996, d = Math.sqrt(i / 90) * cr * 0.95;
      ctx.fillStyle = css(i % 3 ? shade(cen, -0.35) : shade(cen, 0.6)); circle(ctx, f.x + Math.cos(t) * d, f.y + Math.sin(t) * d, cr * 0.045); ctx.fill();
    }
    for (let i = 0; i < v.dew * a.dense; i++) { // dew drops on the petals
      const t = r() * TAU, d = f.R * range(r, 0.3, 0.95), x = f.x + Math.cos(t) * d, y = f.y + Math.sin(t) * d, R = range(r, 6, 16) * u;
      ctx.fillStyle = css([255, 255, 255], 0.25); circle(ctx, x, y, R); ctx.fill();
      ctx.strokeStyle = css(shade(p0, -0.4), 0.25); ctx.lineWidth = 1.5 * u; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; circle(ctx, x - R * 0.35, y - R * 0.35, R * 0.28); ctx.fill();
    }
    glow(ctx, kb.x + kb.w / 2, kb.y + kb.h / 2, Math.max(kb.w, kb.h) * 0.7, [255, 255, 255], 0.35);
    a.boards({ glow: { colour: [255, 240, 245], size: 50 * u, alpha: 0.8 }, shadow: { colour: shade(p0, -0.6), alpha: 0.4, blur: 40 * u, dy: 34 * u } });
    sparkles(a, 5 * a.dense, kb);
    const col = a.cols([v.text])[0];
    if (a.t('Title', a.title) || a.t('Second line', a.sub)) caption(a, col, a.fonts.serif, 400, 'italic');
    else text(ctx, a.t('Corner label', 'macro / no. 1'), a.phone ? W / 2 : 80 * u, a.phone ? H * 0.93 : H - 70 * u, { size: 26 * u, family: a.fonts.mono, colour: col, alpha: 0.7, spacing: 0.1, align: a.phone ? 'center' : 'left' });
    a.bloom(0.2);
  },
};

// 3. Aura glow: no flowers, just blurred colour auras and grain, like a mood board.
const aura = {
  name: 'Aura glow', blurb: 'Soft colour auras with heavy grain and a thin halo ring. Not a petal in sight.',
  defaults: { base: '#f2ede6', colours: ['#ff6fb5', '#ffb36b', '#9b7bff', '#6fd3ff', '#ffe36b'], orbs: 6, ring: '#1a1a1a', ink: '#1a1a1a', grain: 0.16, word: 'aura' },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, cols = a.cols(v.colours), base = a.cols([v.base])[0], ink = a.cols([v.ink])[0];
    ctx.fillStyle = css(base); ctx.fillRect(0, 0, W, H);
    const cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2, R = Math.max(W, H);
    a.blurLayer((c) => {
      for (let i = 0; i < v.orbs; i++) {
        const t = (i / v.orbs) * TAU + range(r, -0.4, 0.4), d = R * range(r, 0.12, 0.38);
        c.fillStyle = css(cols[i % cols.length], 0.85); blob(c, cx + Math.cos(t) * d, cy + Math.sin(t) * d * 0.7, R * range(r, 0.14, 0.26), r, 0.35, 7); c.fill();
      }
      c.fillStyle = css(cols[0], 0.9); circle(c, cx, cy, Math.max(kb.w, kb.h) * 0.42); c.fill();
    }, 0.05);
    grain(ctx, W, H, v.grain, 'overlay', 5); grain(ctx, W, H, v.grain * 0.5, 'multiply', 8);
    const ringR = Math.max(kb.w * 0.62, kb.h * 0.9);
    ctx.strokeStyle = css(a.cols([v.ring])[0], 0.55); ctx.lineWidth = 1.5 * u; circle(ctx, cx, cy, ringR); ctx.stroke();
    ctx.setLineDash([2 * u, 10 * u]); circle(ctx, cx, cy, ringR * 1.12); ctx.stroke(); ctx.setLineDash([]);
    a.boards({ shadow: { colour: shade(cols[2], -0.3), alpha: 0.45, blur: 60 * u, dy: 40 * u }, glow: { colour: [255, 255, 255], size: 30 * u, alpha: 0.45 } });
    const top = clockLine(a) + 70 * u, pad = 70 * u, small = { size: 22 * u, family: a.fonts.mono, colour: ink, spacing: 0.18, alpha: 0.75 };
    text(ctx, a.t('Top left', `${(a.title || v.word).toUpperCase()} — 0${1 + Math.floor(r() * 9)}`), pad, top, small);
    text(ctx, a.t('Top right', 'SOFT FOCUS / WARM FIELD'), W - pad, top, { ...small, align: 'right' });
    text(ctx, a.t('Bottom left', a.sub ? a.sub.toUpperCase() : 'FEEL THE GLOW'), pad, H - pad - (a.phone ? H * 0.05 : 0), small);
    ctx.fillStyle = css(ink, 0.6); ctx.fillRect(W - pad - 160 * u, H - pad - 8 * u - (a.phone ? H * 0.05 : 0), 160 * u, 1.5 * u);
    if (a.wide) text(ctx, a.t('Word', (a.title || v.word).toLowerCase()), cx, kb.y + kb.h + (H - kb.y - kb.h) * 0.55, { size: 54 * u, family: a.fonts.serif, style: 'italic', weight: 300, colour: ink, align: 'center', alpha: 0.85 });
  },
};

// 4. Flower field: a flat, graphic repeat of bold flowers with an arched window for the board.
function flatFlower(ctx, x, y, R, petals, col, centre, rot, leaf) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (leaf) { ctx.fillStyle = css(leaf); for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s * 0.9 + Math.PI); ctx.beginPath(); ctx.ellipse(0, -R * 1.25, R * 0.28, R * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
  ctx.fillStyle = css(col);
  for (let i = 0; i < petals; i++) { ctx.save(); ctx.rotate((i / petals) * TAU); ctx.beginPath(); ctx.ellipse(0, -R * 0.55, R * (2.4 / petals), R * 0.5, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = css(centre); circle(ctx, 0, 0, R * 0.28); ctx.fill();
  ctx.restore();
}
const field = {
  name: 'Flower field', blurb: 'A flat graphic flower repeat with an arched window for the board.',
  defaults: { bg: '#ff5a36', flowers: ['#ffd23f', '#ffb3c7', '#fff4e0'], centre: '#2b1a4a', leaf: '#1f8a5b', window: ['#ffe9d6', '#ffc2a8'], frameCol: '#2b1a4a', scale: 0.13 },
  frame(a) {
    const { W, H } = a;
    const win = a.wide ? { x: W * 0.22, y: H * 0.14, w: W * 0.56, h: H * 0.74, arch: false } : { x: W * 0.09, y: H * 0.31, w: W * 0.82, h: H * 0.58, arch: true };
    return { win, board: { x: win.x + win.w * 0.08, y: win.y + win.h * (win.arch ? 0.34 : 0.14), w: win.w * 0.84, h: win.h * (win.arch ? 0.56 : 0.72) } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { win } } = a, m = Math.min(W, H);
    const bg = a.cols([v.bg])[0], fls = a.cols(v.flowers), cen = a.cols([v.centre])[0], leaf = a.cols([v.leaf])[0], wc = a.cols(v.window), fc = a.cols([v.frameCol])[0];
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    const s = m * v.scale * 2.2;
    for (let j = 0, y = -s / 2; y < H + s; y += s * 0.86, j++) for (let i = 0, x = (j % 2) * s / 2 - s / 2; x < W + s; x += s, i++) {
      flatFlower(ctx, x + range(r, -0.1, 0.1) * s, y + range(r, -0.1, 0.1) * s, s * range(r, 0.3, 0.42), pick(r, [5, 6, 8]), fls[(i + j) % fls.length], cen, r() * TAU, (i + j) % 3 === 0 ? leaf : null);
    }
    const path = (c, k = 0) => {
      const x = win.x - k, y = win.y - k, w = win.w + 2 * k, h = win.h + 2 * k;
      c.beginPath();
      if (win.arch) { c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath(); }
      else rrect(c, x, y, w, h, h / 2);
    };
    ctx.fillStyle = css(fc); path(ctx, 16 * u); ctx.fill();
    ctx.fillStyle = linear(ctx, 0, win.y, 0, win.y + win.h, wc); path(ctx); ctx.fill();
    ctx.save(); path(ctx); ctx.clip();
    glow(ctx, win.x + win.w / 2, win.y + win.h * 0.45, win.w * 0.5, [255, 255, 255], 0.5);
    ctx.restore();
    a.boards({ shadow: { colour: shade(wc[1], -0.5), alpha: 0.45, blur: 30 * u, dy: 24 * u } });
    for (let i = 0; i < 4 * a.dense; i++) { // a few blooms spill over the window's edge
      const t = range(r, 0, 1), side = i % 2, x = side ? win.x + win.w : win.x, y = win.y + win.h * (0.55 + t * 0.4);
      flatFlower(ctx, x + range(r, -20, 20) * u, y, s * range(r, 0.3, 0.4), 6, fls[i % fls.length], cen, r() * TAU, leaf);
    }
    const t1 = a.t('Title', a.title);
    if (t1) text(ctx, t1, W / 2, a.wide ? H - 30 * u : H * 0.955, { size: 64 * u, maxW: W * 0.8, family: a.fonts.soft, weight: 800, colour: fc, align: 'center', stroke: [255, 255, 255], strokeWidth: 10 * u, strokeUnder: true });
  },
};

// 5. Neon garden: line-drawn flowers glowing in the dark.
function neonFlower(ctx, x, y, R, petals, col, rot, u) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.strokeStyle = css(mix(col, [255, 255, 255], 0.35)); ctx.lineWidth = Math.max(2, 4 * u); ctx.shadowColor = css(col); ctx.shadowBlur = 24 * u; ctx.lineJoin = 'round';
  for (let i = 0; i < petals; i++) { ctx.save(); ctx.rotate((i / petals) * TAU); petalPath(ctx, R, R * 0.42, 'pointed'); ctx.stroke(); ctx.restore(); }
  circle(ctx, 0, 0, R * 0.14); ctx.stroke();
  ctx.restore();
}
const neon = {
  name: 'Neon garden', blurb: 'A night garden drawn in glowing neon lines, with a neon sign word.',
  defaults: { bg: ['#07020f', '#1a0730'], colours: ['#ff2bd6', '#2bf0ff', '#b6ff3b', '#9a5bff'], flowers: 9, word: 'night bloom', sign: '#ff2bd6' },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H), cols = a.cols(v.colours), [g0, g1] = a.cols(v.bg);
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [g0, g1]); ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) glow(ctx, range(r, 0, W), range(r, 0.4, 1) * H, m * 0.6, cols[i % cols.length], 0.12);
    // stems grow up from the bottom edge
    const n = Math.round(v.flowers * a.dense);
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0, x0 = left ? range(r, 0, kb.x) : range(r, kb.x + kb.w, W), top = range(r, a.phone ? 0.3 : 0.15, 0.75) * H;
      const col = cols[i % cols.length], R = m * range(r, 0.05, 0.11), sway = range(r, -1, 1) * m * 0.12;
      ctx.save(); ctx.strokeStyle = css(mix(col, [255, 255, 255], 0.2)); ctx.lineWidth = Math.max(2, 3 * u); ctx.shadowColor = css(col); ctx.shadowBlur = 18 * u;
      ctx.beginPath(); ctx.moveTo(x0, H + 10 * u); ctx.quadraticCurveTo(x0 + sway, (H + top) / 2, x0 + sway * 0.5, top + R); ctx.stroke();
      const ly = (H + top) / 2 + range(r, -0.1, 0.1) * H, lx = x0 + sway * 0.55;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx + R * 1.2, ly - R * 0.9, lx + R * 1.6, ly - R * 0.2); ctx.quadraticCurveTo(lx + R * 0.8, ly + R * 0.2, lx, ly); ctx.stroke();
      ctx.restore();
      neonFlower(ctx, x0 + sway * 0.5, top, R, pick(r, [5, 6, 8]), col, r() * TAU, u);
    }
    for (let i = 0; i < 60 * a.dense; i++) { const [x, y] = freeSpot(a, 10 * u); ctx.fillStyle = css(pick(r, cols), range(r, 0.3, 0.9)); circle(ctx, x, y, range(r, 1, 3) * u); ctx.fill(); }
    a.boards({ rim: { colour: cols[1], size: 30 * u, alpha: 0.7 }, shadow: { colour: [0, 0, 0], alpha: 0.7, blur: 30 * u, dy: 20 * u }, reflection: { alpha: 0.18 } });
    const word = a.t('Sign', a.title || v.word), sign = a.cols([v.sign])[0];
    const wy = a.wide ? Math.max(clockLine(a) + 150 * u, kb.y - 60 * u) : Math.min(H * 0.92, kb.y + kb.h + 170 * u);
    const sz = Math.min(fit(ctx, word, a.fonts.serif, W * 0.8, 150 * u, 400, 'italic'), 150 * u);
    text(ctx, word, W / 2, wy, { size: sz, family: a.fonts.serif, style: 'italic', weight: 400, colour: [255, 240, 250], align: 'center', shadow: { colour: sign, alpha: 1, blur: 40 * u } });
    text(ctx, word, W / 2, wy, { size: sz, family: a.fonts.serif, style: 'italic', weight: 400, colour: null, stroke: sign, strokeWidth: 2 * u, align: 'center' });
    const s2 = a.t('Second line', a.sub);
    if (s2) text(ctx, s2.toUpperCase(), W / 2, wy + 60 * u, { size: 24 * u, family: a.fonts.mono, colour: cols[1], spacing: 0.3, align: 'center', shadow: { colour: cols[1], alpha: 1, blur: 14 * u } });
    a.bloom(0.45);
  },
};

export default {
  id: 'bloom', name: 'Hyper bloom',
  icon: '<rect width="64" height="30" fill="#ff2e88"/><g fill="#ffb31f"><circle cx="12" cy="10" r="7"/><circle cx="52" cy="22" r="9"/></g><circle cx="12" cy="10" r="2.5" fill="#fff1c2"/><circle cx="52" cy="22" r="3" fill="#fff1c2"/><rect x="20" y="11" width="24" height="9" rx="1.5" fill="#eee"/>',
  layouts: { storm, macro, aura, field, neon },
};
