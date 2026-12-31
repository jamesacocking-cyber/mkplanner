// Digi-cute: kawaii, pastel, pixel and Y2K; cute UI, stickers and little friends.
import { TAU, css, rgb, mix, shade, pick, range, clamp, shuffle, poly, rrect, star, sparkle, heart, blob, linear, radial, glow, text, fit, measure, freeSpot, scatterBoxes, overlaps, circle, sprite, PIX, clockLine, inkOn, line } from './kit.js';

function cuteWindow(ctx, x, y, w, h, title, bar, u, pixel, ink) {
  ctx.save();
  ctx.fillStyle = 'rgba(80,40,90,.18)'; rrect(ctx, x + 10 * u, y + 12 * u, w, h, 16 * u); ctx.fill();
  ctx.fillStyle = '#fffafd'; rrect(ctx, x, y, w, h, 16 * u); ctx.fill();
  ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); ctx.stroke();
  ctx.save(); rrect(ctx, x, y, w, 44 * u, 16 * u); ctx.clip(); ctx.fillStyle = css(bar); ctx.fillRect(x, y, w, 44 * u); ctx.restore();
  ctx.beginPath(); ctx.moveTo(x, y + 44 * u); ctx.lineTo(x + w, y + 44 * u); ctx.stroke();
  text(ctx, title, x + 18 * u, y + 23 * u, { size: 20 * u, family: pixel, colour: ink, baseline: 'middle', maxW: w - 130 * u });
  for (let i = 0; i < 3; i++) { const bx = x + w - 30 * u - i * 30 * u; rrect(ctx, bx - 9 * u, y + 13 * u, 18 * u, 18 * u, 4 * u); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3 * u; ctx.stroke(); }
  ctx.restore();
}
// A little friend: a blob body with ears and a face. kind: cat bunny bear antenna ghost plain
export function critter(ctx, x, y, R, col, kind, ink, u, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = css(col); ctx.strokeStyle = css(ink); ctx.lineWidth = Math.max(2, R * 0.07); ctx.lineJoin = 'round';
  const ears = () => {
    if (kind === 'cat') for (const s of [-1, 1]) { poly(ctx, [[s * R * 0.75, -R * 0.45], [s * R * 0.6, -R * 1.2], [s * R * 0.15, -R * 0.8]]); ctx.fill(); ctx.stroke(); }
    else if (kind === 'bunny') for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.38, -R * 1.25, R * 0.2, R * 0.55, s * 0.15, 0, TAU); ctx.fill(); ctx.stroke(); }
    else if (kind === 'bear') for (const s of [-1, 1]) { circle(ctx, s * R * 0.62, -R * 0.72, R * 0.26); ctx.fill(); ctx.stroke(); }
    else if (kind === 'antenna') { ctx.beginPath(); ctx.moveTo(0, -R * 0.9); ctx.quadraticCurveTo(R * 0.15, -R * 1.3, R * 0.3, -R * 1.45); ctx.stroke(); circle(ctx, R * 0.3, -R * 1.45, R * 0.12); ctx.fill(); ctx.stroke(); }
  };
  ears();
  ctx.beginPath();
  if (kind === 'ghost') { ctx.moveTo(-R, R); ctx.lineTo(-R, -R * 0.1); ctx.arc(0, -R * 0.1, R, Math.PI, 0); ctx.lineTo(R, R); for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(R - (i + 0.5) * R / 2, R * (i % 2 ? 1.25 : 0.8), R - (i + 1) * R / 2, R); }
  else { ctx.moveTo(-R, R * (o.long ?? 1.4)); ctx.lineTo(-R, 0); ctx.bezierCurveTo(-R, -R * 1.2, R, -R * 1.2, R, 0); ctx.lineTo(R, R * (o.long ?? 1.4)); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = css(ink);
  for (const s of [-1, 1]) {
    if (o.happy) { ctx.lineWidth = R * 0.08; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(s * R * 0.32, -R * 0.1, R * 0.1, Math.PI + 0.3, -0.3); ctx.stroke(); }
    else { ctx.beginPath(); ctx.ellipse(s * R * 0.32, -R * 0.12, R * 0.08, R * 0.12, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; circle(ctx, s * R * 0.32 + R * 0.03, -R * 0.17, R * 0.03); ctx.fill(); ctx.fillStyle = css(ink); }
  }
  ctx.fillStyle = 'rgba(255,110,150,.55)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.52, R * 0.08, R * 0.13, R * 0.08, 0, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = css(ink); ctx.lineWidth = R * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-R * 0.07, R * 0.02, R * 0.07, 0.2, Math.PI - 0.2); ctx.arc(R * 0.07, R * 0.02, R * 0.07, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.restore();
}
function bow(ctx, x, y, s, col, ink, u) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = css(col); ctx.strokeStyle = css(ink); ctx.lineWidth = 3.5 * u;
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(k * s * 0.9, -s * 0.7, k * s * 1.1, s * 0.6, 0, 0); ctx.fill(); ctx.stroke(); }
  for (const k of [-1, 1]) { poly(ctx, [[0, 0], [k * s * 0.45, s * 0.9], [k * s * 0.2, s * 0.85]]); ctx.fill(); ctx.stroke(); }
  circle(ctx, 0, 0, s * 0.18); ctx.fill(); ctx.stroke(); ctx.restore();
}
function bubble(ctx, x, y, str, u, ink, family, size = 26, tail = 'left') {
  const w = measure(ctx, str, size * u, family) + 44 * u, h = size * 2.3 * u;
  const bx = x, by = y;
  ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = css(ink); ctx.lineWidth = 4 * u;
  rrect(ctx, bx, by, w, h, h / 2); ctx.fill(); ctx.stroke();
  const tx = tail === 'left' ? bx + 50 * u : bx + w - 70 * u;
  poly(ctx, [[tx, by + h - 2 * u], [tx + 20 * u, by + h + 26 * u], [tx + 32 * u, by + h - 2 * u]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(tx - 2 * u, by + h - 6 * u, 38 * u, 6 * u);
  text(ctx, str, bx + 22 * u, by + h / 2 + 1 * u, { size: size * u, family, colour: ink, baseline: 'middle' });
  ctx.restore();
  return { x: bx, y: by, w, h };
}
function twinkles(a, n, cols, near = 0.4) {
  const { ctx, r, kb, u } = a, m = Math.min(a.W, a.H);
  for (let i = 0; i < n; i++) {
    const k = r();
    const [x, y] = k < near && r() < 0.6 ? [kb.x + range(r, -0.08, 1.08) * kb.w, kb.y + range(r, -0.15, 1.15) * kb.h] : freeSpot(a, 10 * u);
    if (k < near) { ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 14 * u; ctx.fillStyle = '#fff'; sparkle(ctx, x, y, m * range(r, 0.008, 0.022)); ctx.fill(); ctx.restore(); }
    else if (k < 0.7) sprite(ctx, pick(r, [PIX.heart, PIX.star, PIX.spark]), x, y, range(r, 4, 8) * u, pick(r, cols));
    else { ctx.fillStyle = css([255, 130, 180]); heart(ctx, x, y, m * range(r, 0.015, 0.03)); ctx.fill(); }
  }
}

// 1. Desktop: a pastel computer desktop full of cute windows, the board in its own window.
const desktop = {
  name: 'Desktop', blurb: 'A pastel desktop of cute pop-up windows, bubbles and a chomping mascot.',
  defaults: {
    bg: ['#ffd1e8', '#cdb4ff', '#bde0fe'], colours: ['#ffd1e8', '#cdb4ff', '#b8f2e6', '#bde0fe', '#fff3b0', '#ffc8a2'], pattern: 'grid', patternAlpha: 0.45,
    windows: 2, bubbles: 6, critters: 2, mascot: true, bubbleText: 'click clack ♡', windowNames: ['clack_clack.exe', 'my_board ♡', 'thocc.png', 'keeb_diary.txt'], ink: '#3b2b36',
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H), n = (k) => Math.max(0, Math.round(k * a.dense)), px = a.fonts.pixel;
    const ink = rgb(v.ink), cols = a.cols(v.colours), bg = a.cols(v.bg);
    ctx.fillStyle = linear(ctx, 0, 0, W * 0.4, H, bg); ctx.fillRect(0, 0, W, H);
    const s = 46 * u;
    ctx.strokeStyle = `rgba(255,255,255,${v.patternAlpha})`; ctx.lineWidth = 2 * u;
    if (v.pattern === 'grid') { for (let x = 0; x < W; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y < H; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
    for (let i = 0; i < n(v.bubbles); i++) {
      const [x, y] = freeSpot(a, 0), R = m * range(r, 0.02, 0.08);
      ctx.fillStyle = radial(ctx, x, y, R * 0.05, R, [[0, [255, 255, 255], 0.95], [0.35, [255, 255, 255], 0.35], [0.85, cols[(i % 4) + 1], 0.5], [1, [255, 255, 255], 0.8]], x - R * 0.35, y - R * 0.35);
      circle(ctx, x, y, R); ctx.fill();
    }
    const placed = scatterBoxes(a, n(v.windows), () => [range(r, 260, 380) * u, range(r, 160, 240) * u], 30 * u);
    const names = a.list('Window names', v.windowNames);
    placed.forEach((q, i) => {
      cuteWindow(ctx, q.x, q.y, q.w, q.h, names[i % names.length], cols[(i + 2) % cols.length], u, px, ink);
      if (i % 2 === 0) {
        text(ctx, a.t('Loading text', 'loading cuteness...'), q.x + 22 * u, q.y + 90 * u, { size: 18 * u, family: px, colour: ink });
        rrect(ctx, q.x + 22 * u, q.y + 108 * u, q.w - 44 * u, 28 * u, 8 * u); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); ctx.stroke();
        for (let k = 0; k < Math.floor((q.w - 60 * u) / (18 * u)); k++) { ctx.fillStyle = css(cols[0]); ctx.fillRect(q.x + 30 * u + k * 18 * u, q.y + 114 * u, 12 * u, 16 * u); }
      } else for (let k = 0; k < 3; k++) sprite(ctx, PIX.heart, q.x + 30 * u + k * 80 * u, q.y + 80 * u, 8 * u, [255, 110, 160]);
    });
    const pw = kb.w * 1.06, ph = kb.h * 1.1 + 44 * u;
    cuteWindow(ctx, kb.x + (kb.w - pw) / 2, kb.y - 44 * u - kb.h * 0.05, pw, ph, a.t('Board window', (a.title || 'my_board.png').toLowerCase()), cols[1], u, px, ink);
    for (let i = 0; i < n(v.critters); i++) critter(ctx, range(r, 0.1, 0.9) * W, H - m * 0.06, m * range(r, 0.06, 0.08), cols[(i + 3) % cols.length], pick(r, ['cat', 'bear', 'plain']), ink, u);
    a.boards({ outline: { colour: [255, 255, 255], width: 12 * u }, shadow: { colour: [120, 80, 200], alpha: 0.45, blur: 40 * u, dy: 20 * u } });
    if (v.mascot && a.img.chomp) { const w = Math.min(kb.w * 0.28, m * 0.3), h = (w * 250) / 300; ctx.drawImage(a.img.chomp, Math.min(W - w, kb.x + kb.w - w * 0.55), Math.max(clockLine(a), kb.y - h * 0.62 - 40 * u), w, h); }
    const t = a.t('Speech bubble', a.sub || v.bubbleText);
    if (t) bubble(ctx, clamp(kb.x - 40 * u, 20 * u, W - 400 * u), Math.max(clockLine(a) + 20 * u, kb.y - 170 * u), t, u, ink, px);
    twinkles(a, 10 + a.dense * 8, [[255, 110, 160], [255, 255, 255], [160, 120, 255], [255, 200, 60]]);
  },
};

// 2. Pixel world: an 8-bit landscape, the board floating like a found item, with an RPG text box.
const pixel = {
  name: 'Pixel world', blurb: 'An 8-bit landscape with the board floating like a found treasure and an RPG text box.',
  defaults: { sky: ['#7fc8ff', '#ffd6f0'], hills: ['#7ee0a0', '#4fbf7f'], sun: '#ffe36e', flowers: ['#ff7ab8', '#fff3a0', '#ffffff'], ink: '#2b2140', line: 'Your typing feels 200% cuter.' },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.2, y: H * 0.14, w: W * 0.6, h: H * 0.56 } : { x: W * 0.07, y: H * 0.4, w: W * 0.86, h: H * 0.3 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H), px = Math.max(4, Math.round(10 * u)), pf = a.fonts.pixel;
    const [s0, s1] = a.cols(v.sky), hills = a.cols(v.hills), sunC = a.cols([v.sun])[0], fls = a.cols(v.flowers), ink = rgb(v.ink);
    const bands = 9, skyH = H * 0.78;
    for (let i = 0; i < bands; i++) { ctx.fillStyle = css(mix(s0, s1, i / (bands - 1))); const y = Math.round((i * skyH) / bands / px) * px; ctx.fillRect(0, y, W, Math.ceil(skyH / bands / px + 1) * px); }
    ctx.fillStyle = css(s1); ctx.fillRect(0, skyH, W, H - skyH);
    const sunX = a.wide ? W * 0.85 : W * 0.78, sunY = a.wide ? H * 0.24 : clockLine(a) + H * 0.06, sr = m * 0.1;
    ctx.fillStyle = css(sunC);
    for (let y = -sr; y <= sr; y += px) for (let x = -sr; x <= sr; x += px) if (x * x + y * y <= sr * sr) ctx.fillRect(Math.round((sunX + x) / px) * px, Math.round((sunY + y) / px) * px, px, px);
    ctx.fillStyle = css(ink); ctx.fillRect(Math.round((sunX - sr * 0.35) / px) * px, Math.round((sunY - sr * 0.15) / px) * px, px, px * 2); ctx.fillRect(Math.round((sunX + sr * 0.3) / px) * px, Math.round((sunY - sr * 0.15) / px) * px, px, px * 2);
    ctx.fillStyle = 'rgba(255,120,160,.75)'; ctx.fillRect(Math.round((sunX - sr * 0.62) / px) * px, Math.round((sunY + sr * 0.12) / px) * px, px * 2, px); ctx.fillRect(Math.round((sunX + sr * 0.45) / px) * px, Math.round((sunY + sr * 0.12) / px) * px, px * 2, px);
    for (let c = 0; c < 3 + Math.round(2 * a.dense); c++) {
      const [cx, cy] = freeSpot(a, px * 4), w = Math.round(range(r, 10, 18)) * px, x0 = Math.round(cx / px) * px, y0 = Math.round(Math.min(cy, H * 0.55) / px) * px;
      ctx.fillStyle = '#fff'; ctx.fillRect(x0, y0, w, px * 2); ctx.fillRect(x0 + px * 2, y0 - px, w - px * 4, px); ctx.fillRect(x0 + px * 3, y0 - px * 2, w - px * 7, px);
      ctx.fillStyle = 'rgba(180,200,255,.6)'; ctx.fillRect(x0, y0 + px * 2, w, px);
    }
    const ground = [];
    [[0.74, 0.05, hills[0], 0], [0.82, 0.045, hills[1], 3.1]].forEach(([base, amp, col, ph], k) => {
      ctx.fillStyle = css(col);
      for (let x = 0; x < W; x += px) { const y = Math.round((H * base + Math.sin(x / (W * 0.13) + ph) * H * amp) / px) * px; ctx.fillRect(x, y, px, H); if (k) ground.push([x, y]); }
      ctx.fillStyle = css(shade(col, 0.25)); for (let x = 0; x < W; x += px) { const y = Math.round((H * base + Math.sin(x / (W * 0.13) + ph) * H * amp) / px) * px; ctx.fillRect(x, y, px, px); }
    });
    for (let i = 0; i < 40 * a.dense; i++) { const [x, y] = pick(r, ground); sprite(ctx, ['.#.', '###', '.#.'], x, y + px * range(r, 1, 8), px * 0.6, pick(r, fls)); }
    // the item's shadow on the grass, then the floating board with sparkles
    ctx.fillStyle = 'rgba(30,60,40,.25)';
    const shY = Math.round((H * 0.84) / px) * px;
    for (let x = -kb.w * 0.4; x <= kb.w * 0.4; x += px) { const hh = Math.round((Math.sqrt(1 - (x / (kb.w * 0.4)) ** 2) * kb.h * 0.06) / px) * px; ctx.fillRect(Math.round((kb.x + kb.w / 2 + x) / px) * px, shY - hh / 2, px, Math.max(px, hh)); }
    a.boards({ outline: { colour: [255, 255, 255], width: 8 * u }, shadow: { colour: ink, alpha: 0.25, blur: 0, dy: 18 * u } });
    for (let i = 0; i < 8 * a.dense; i++) { const t = r() * TAU; sprite(ctx, PIX.spark, kb.x + kb.w / 2 + Math.cos(t) * kb.w * range(r, 0.52, 0.62), kb.y + kb.h / 2 + Math.sin(t) * kb.h * range(r, 0.6, 0.8), px * 0.8, [255, 255, 255]); }
    // HUD
    const hy = clockLine(a) + 30 * u;
    for (let i = 0; i < 5; i++) sprite(ctx, PIX.heart, 40 * u + i * px * 9, hy, px, i < 4 ? [255, 90, 140] : [255, 255, 255]);
    text(ctx, a.t('Level', 'LV 99'), 40 * u, hy + px * 11, { size: 30 * u, family: pf, colour: ink, baseline: 'top' });
    ctx.fillStyle = css(sunC); circle(ctx, W - 200 * u, hy + px * 3, px * 3); ctx.fill(); ctx.strokeStyle = css(ink); ctx.lineWidth = px * 0.6; ctx.stroke();
    text(ctx, a.t('Coins', '× 104'), W - 40 * u, hy + px * 3, { size: 34 * u, family: pf, colour: ink, align: 'right', baseline: 'middle' });
    // the text box
    const bw = a.wide ? Math.min(W * 0.6, 1500 * u) : W * 0.9, bh = 170 * u, bx = (W - bw) / 2, by = H - bh - (a.phone ? H * 0.07 : 40 * u);
    ctx.fillStyle = css(ink); ctx.fillRect(bx - px, by - px, bw + px * 2, bh + px * 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = css(ink); ctx.fillRect(bx + px, by + px, bw - px * 2, bh - px * 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(bx + px * 2, by + px * 2, bw - px * 4, bh - px * 4); ctx.fillStyle = css(mix(ink, [255, 255, 255], 0.1)); ctx.fillRect(bx + px * 3, by + px * 3, bw - px * 6, bh - px * 6);
    text(ctx, a.t('Message', `★ You found ${a.title || 'a new keyboard'}!`), bx + px * 6, by + bh * 0.38, { size: 34 * u, maxW: bw - px * 14, family: pf, colour: [255, 255, 255], baseline: 'middle' });
    text(ctx, a.t('Message line 2', a.sub || v.line), bx + px * 6, by + bh * 0.7, { size: 28 * u, maxW: bw - px * 14, family: pf, colour: [255, 230, 120], baseline: 'middle' });
    ctx.fillStyle = '#fff'; poly(ctx, [[bx + bw - px * 7, by + bh - px * 7], [bx + bw - px * 3, by + bh - px * 7], [bx + bw - px * 5, by + bh - px * 4]]); ctx.fill();
  },
};

// 3. Sticker sheet: a kiss-cut sheet of cute stickers on a cutting mat, the board as the big one.
function cuteSticker(ctx, x, y, R, kind, col, o) {
  const { ink, u, family, word } = o;
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot ?? 0);
  const shape = () => {
    if (kind === 'heart') heart(ctx, 0, R * 0.08, R * 2.1);
    else if (kind === 'star') star(ctx, 0, 0, R, R * 0.5, 5);
    else if (kind === 'word') rrect(ctx, -R * 1.4, -R * 0.45, R * 2.8, R * 0.9, R * 0.45);
    else if (kind === 'sparkle') sparkle(ctx, 0, 0, R * 1.05);
    else if (kind === 'key') rrect(ctx, -R * 0.75, -R * 0.75, R * 1.5, R * 1.5, R * 0.3);
    else circle(ctx, 0, 0, R * 0.85);
  };
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(90,60,120,.22)'; ctx.shadowBlur = 6 * u; ctx.shadowOffsetY = 3 * u;
  shape(); ctx.lineWidth = 16 * u; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.shadowColor = 'transparent';
  shape(); ctx.lineWidth = 17.5 * u; ctx.strokeStyle = 'rgba(120,100,140,.25)'; ctx.setLineDash([2 * u, 5 * u]); ctx.stroke(); ctx.setLineDash([]);
  shape(); ctx.lineWidth = 16 * u; ctx.strokeStyle = '#fff'; ctx.stroke();
  shape(); ctx.fillStyle = css(col); ctx.fill(); ctx.lineWidth = 3.5 * u; ctx.strokeStyle = css(ink); ctx.stroke();
  if (kind === 'face') { ctx.restore(); critter(ctx, x, y + R * 0.25, R * 0.6, col, pick(o.r, ['cat', 'bear', 'bunny']), ink, u, { long: 0.6, happy: o.r() < 0.5 }); return; }
  if (kind === 'word') text(ctx, word, 0, R * 0.02, { size: fit(ctx, word, family, R * 2.4, R * 0.5), family, colour: ink, align: 'center', baseline: 'middle' });
  if (kind === 'key') { rrect(ctx, -R * 0.52, -R * 0.62, R * 1.04, R * 1.0, R * 0.2); ctx.fillStyle = css(shade(col, 0.35)); ctx.fill(); text(ctx, word[0] ?? 'K', 0, -R * 0.1, { size: R * 0.7, family, colour: ink, align: 'center', baseline: 'middle' }); }
  if (kind === 'star' || kind === 'sparkle') { ctx.fillStyle = css(ink); for (const s of [-1, 1]) { circle(ctx, s * R * 0.16, 0, R * 0.06); ctx.fill(); } }
  if (kind === 'bow') bow(ctx, 0, -R * 0.05, R * 0.55, shade(col, -0.25), ink, u);
  ctx.restore();
}
const sheet = {
  name: 'Sticker sheet', blurb: 'A kiss-cut sticker sheet on a cutting mat, with the board as the biggest sticker.',
  defaults: { mat: '#2f6b5a', sheet: '#fff4fa', colours: ['#ffb8d9', '#cdb4ff', '#b8f2e6', '#fff3b0', '#bde0fe', '#ffc8a2'], ink: '#3b2b36', words: ['thocc', 'clack ♡', 'ur keeb is cute', 'lubed!', 'tactile', 'mine ♡'], header: 'KAWAII KEEB CLUB · STICKER SHEET No.04' },
  frame(a) {
    const { W, H, u } = a;
    const s = a.wide ? { x: W * 0.12, y: H * 0.07, w: W * 0.76, h: H * 0.86 } : { x: W * 0.06, y: clockLine(a), w: W * 0.88, h: H * 0.94 - clockLine(a) };
    return { s, board: a.wide ? { x: s.x + s.w * 0.22, y: s.y + s.h * 0.2, w: s.w * 0.56, h: s.h * 0.56 } : { x: s.x + s.w * 0.08, y: s.y + s.h * 0.3, w: s.w * 0.84, h: s.h * 0.3 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { s } } = a, pf = a.fonts.pixel;
    const mat = a.cols([v.mat])[0], sh = a.cols([v.sheet])[0], cols = a.cols(v.colours), ink = rgb(v.ink), line2 = mix(mat, [255, 255, 255], 0.35);
    ctx.fillStyle = css(mat); ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = css(line2, 0.5); ctx.lineWidth = 1 * u;
    for (let x = 0, i = 0; x < W; x += 40 * u, i++) { ctx.lineWidth = i % 5 ? 1 * u : 2 * u; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0, i = 0; y < H; y += 40 * u, i++) { ctx.lineWidth = i % 5 ? 1 * u : 2 * u; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(H, 0); ctx.moveTo(W, H); ctx.lineTo(W - H, 0); ctx.stroke();
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.arc(0, H, i * 200 * u, -Math.PI / 2, 0); ctx.stroke(); }
    for (let x = 200 * u, i = 1; x < W; x += 200 * u, i++) text(ctx, String(i * 5), x + 4 * u, 18 * u, { size: 14 * u, family: a.fonts.mono, colour: line2 });
    ctx.save(); ctx.translate(s.x + s.w / 2, s.y + s.h / 2); ctx.rotate(-0.012); ctx.translate(-(s.x + s.w / 2), -(s.y + s.h / 2));
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 30 * u; ctx.shadowOffsetY = 12 * u;
    rrect(ctx, s.x, s.y, s.w, s.h, 30 * u); ctx.fillStyle = css(sh); ctx.fill(); ctx.restore();
    text(ctx, a.t('Header', v.header), s.x + 50 * u, s.y + 60 * u, { size: 24 * u, maxW: s.w - 260 * u, family: pf, colour: ink });
    for (let i = 0; i < 3; i++) sprite(ctx, PIX.heart, s.x + s.w - 150 * u + i * 40 * u, s.y + 42 * u, 4 * u, [255, 110, 160]);
    // small stickers in the space around the board, one already peeled off
    const slots = [], cell = Math.min(s.w, s.h) * (a.wide ? 0.2 : 0.17);
    for (let y = s.y + 90 * u + cell / 2; y < s.y + s.h - cell * 0.4; y += cell) for (let x = s.x + cell * 0.6; x < s.x + s.w - cell * 0.4; x += cell * 1.05) {
      const b = { x: x - cell * 0.45, y: y - cell * 0.45, w: cell * 0.9, h: cell * 0.9 };
      if (!overlaps(b, kb, 30 * u)) slots.push([x, y]);
    }
    const kinds = ['heart', 'star', 'word', 'face', 'sparkle', 'key', 'bow', 'face'];
    shuffle(r, slots).forEach(([x, y], i) => {
      const kind = kinds[i % kinds.length], col = cols[i % cols.length], R = cell * (kind === 'word' ? 0.3 : 0.4);
      if (i === 3) { ctx.save(); ctx.translate(x, y); heart(ctx, 0, R * 0.08, R * 2.1); ctx.fillStyle = css(shade(sh, -0.06)); ctx.fill(); ctx.setLineDash([4 * u, 6 * u]); ctx.lineWidth = 2 * u; ctx.strokeStyle = css(ink, 0.25); ctx.stroke(); ctx.restore(); return; }
      cuteSticker(ctx, x, y, R, kind, col, { ink, u, family: pf, word: pick(r, a.list('Sticker words', v.words)), rot: range(r, -0.2, 0.2), r });
    });
    a.boards({ outline: [{ colour: [255, 255, 255], width: 16 * u }, { colour: [150, 130, 170], width: 17.5 * u }], shadow: { colour: [90, 60, 120], alpha: 0.25, blur: 10 * u, dy: 5 * u } });
    // the board sticker's corner lifts
    const cx = kb.x + kb.w * 0.97, cy = kb.y + kb.h * 0.92, f = 50 * u;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 8 * u; ctx.shadowOffsetX = -4 * u; ctx.shadowOffsetY = -4 * u;
    ctx.fillStyle = linear(ctx, cx, cy, cx - f, cy - f, ['#ffffff', '#e8e0f0']); poly(ctx, [[cx, cy - f], [cx - f, cy], [cx - f * 0.15, cy - f * 0.15]]); ctx.fill(); ctx.restore();
  },
};

// 4. Y2K chrome: holo gradients, liquid chrome blobs and bubbly chrome lettering.
function chromeFill(ctx, y0, y1, tint) { return linear(ctx, 0, y0, 0, y1, [[0, [255, 255, 255]], [0.3, mix([150, 160, 180], tint, 0.3)], [0.5, [250, 250, 255]], [0.62, mix([70, 78, 96], tint, 0.25)], [0.85, [230, 235, 245]], [1, [160, 168, 186]]]); }
const chrome = {
  name: 'Y2K chrome', blurb: 'Holographic gradients, liquid chrome blobs and bubbly chrome lettering.',
  defaults: { holo: ['#c9b6ff', '#9ef3ff', '#ffb8e6', '#b8ffd9', '#fff6b8'], tint: '#ff9ad5', word: 'cyber cutie', ink: '#2a2340', blobs: 5 },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.2, y: H * 0.36, w: W * 0.6, h: H * 0.54 } : { x: W * 0.07, y: H * 0.48, w: W * 0.86, h: H * 0.28 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H);
    const holo = a.cols(v.holo), tint = a.cols([v.tint])[0], ink = rgb(v.ink);
    ctx.fillStyle = linear(ctx, 0, H, W, 0, holo); ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = linear(ctx, 0, 0, W, H, [holo[2], holo[0], holo[3], holo[1]]); ctx.fillRect(0, 0, W, H); ctx.restore();
    for (let i = 0; i < 4; i++) glow(ctx, r() * W, r() * H, m * 0.5, [255, 255, 255], 0.35);
    // liquid chrome blobs round the edges
    for (let i = 0; i < Math.round(v.blobs * a.dense); i++) {
      const edge = i % 4, t = range(r, 0.1, 0.9), R = m * range(r, 0.12, 0.22);
      const [x, y] = edge === 0 ? [W * t, R * 0.2] : edge === 1 ? [W - R * 0.2, H * t] : edge === 2 ? [W * t, H - R * 0.2] : [R * 0.2, H * t];
      ctx.save(); ctx.shadowColor = css(ink, 0.25); ctx.shadowBlur = 20 * u; ctx.shadowOffsetY = 10 * u;
      blob(ctx, x, y, R, r, 0.35, 7, 0.8); ctx.fillStyle = chromeFill(ctx, y - R, y + R, tint); ctx.fill(); ctx.restore();
      ctx.strokeStyle = css(ink, 0.5); ctx.lineWidth = 2 * u; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = R * 0.06; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x - R * 0.1, y - R * 0.1, R * 0.55, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
    }
    // a soap bubble ring behind the board
    const bx = kb.x + kb.w / 2, by = kb.y + kb.h / 2, br = Math.max(kb.w * 0.58, kb.h * 0.75);
    ctx.save(); ctx.lineWidth = 10 * u; ctx.strokeStyle = linear(ctx, bx - br, by - br, bx + br, by + br, holo.map((c) => shade(c, -0.1))); ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.ellipse(bx, by, br, br * 0.72, 0, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(bx, by, br, br * 0.72, 0, 0, TAU); ctx.fill();
    a.boards({ glow: { colour: [255, 255, 255], size: 40 * u, alpha: 0.8 }, shadow: { colour: ink, alpha: 0.3, blur: 40 * u, dy: 30 * u } });
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 8 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(bx, by, br * 0.92, br * 0.64, 0, Math.PI * 1.15, Math.PI * 1.4); ctx.stroke();
    // chrome lettering
    const word = a.t('Word', a.title || v.word), ty = a.wide ? kb.y - 40 * u : clockLine(a) + H * 0.12;
    const size = Math.min(fit(ctx, word, a.fonts.soft, W * 0.84, a.wide ? H * 0.2 : H * 0.075, 900), a.wide ? (ty - 50 * u) * 0.9 : H);
    const o = { size, family: a.fonts.soft, weight: 900, align: 'center', baseline: 'alphabetic' };
    text(ctx, word, W / 2 + 6 * u, ty + 10 * u, { ...o, colour: tint, stroke: ink, strokeWidth: 10 * u, strokeUnder: true });
    text(ctx, word, W / 2, ty, { ...o, colour: chromeFill(ctx, ty - size * 0.8, ty + size * 0.1, tint), stroke: ink, strokeWidth: 3 * u });
    const s2 = a.t('Second line', a.sub);
    if (s2) text(ctx, s2, W / 2, ty + size * 0.45, { size: 30 * u, family: a.fonts.pixel, colour: ink, align: 'center' });
    for (let i = 0; i < 14 * a.dense; i++) { const [x, y] = freeSpot(a, 20 * u); ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 12 * u; ctx.fillStyle = '#fff'; sparkle(ctx, x, y, range(r, 10, 30) * u); ctx.fill(); ctx.restore(); }
    for (let i = 0; i < 3; i++) { // butterflies
      const [x, y] = freeSpot(a, 40 * u), s = range(r, 30, 50) * u;
      ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.4, 0.4)); ctx.fillStyle = linear(ctx, -s, -s, s, s, holo); ctx.strokeStyle = css(ink); ctx.lineWidth = 2.5 * u;
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(k * s * 0.55, -s * 0.3, s * 0.55, s * 0.42, k * 0.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(k * s * 0.4, s * 0.35, s * 0.35, s * 0.28, -k * 0.5, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = css(ink); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.08, s * 0.5, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  },
};

// 5. Kawaii crew: a gang of little friends holding the board up.
const crew = {
  name: 'Kawaii crew', blurb: 'A gang of little friends peeking over and holding up the board.',
  defaults: { bg: '#ffe3ec', dot: '#ffffff', colours: ['#ffb8d9', '#cdb4ff', '#b8f2e6', '#fff3b0', '#bde0fe', '#ffc8a2'], ink: '#3b2b36', says: ['so clacky!', 'mine!!', '♡ ♡ ♡'], friends: 6 },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.2, y: H * 0.4, w: W * 0.6, h: H * 0.42 } : { x: W * 0.07, y: H * 0.5, w: W * 0.86, h: H * 0.24 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H), pf = a.fonts.pixel;
    const bg = a.cols([v.bg])[0], cols = a.cols(v.colours), ink = rgb(v.ink);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    const s = m * 0.09;
    ctx.fillStyle = css(a.cols([v.dot])[0], 0.6);
    for (let y = 0, j = 0; y < H + s; y += s, j++) for (let x = (j % 2) * s; x < W + s; x += s * 2) { circle(ctx, x, y, s * 0.22); ctx.fill(); }
    const n = Math.max(3, Math.round(v.friends * Math.min(1.3, a.dense))), R = Math.min(kb.w / (n * 2.1), m * 0.13);
    const kinds = shuffle(r, ['cat', 'bunny', 'bear', 'antenna', 'ghost', 'plain', 'cat', 'bear']);
    const spots = Array.from({ length: n }, (_, i) => kb.x + kb.w * ((i + 0.5) / n) + range(r, -0.15, 0.15) * (kb.w / n));
    spots.forEach((x, i) => critter(ctx, x, kb.y + R * range(r, 0.15, 0.4), R, cols[i % cols.length], kinds[i % kinds.length], ink, u, { happy: i % 3 === 1 }));
    a.boards({ outline: { colour: [255, 255, 255], width: 12 * u }, shadow: { colour: shade(bg, -0.4), alpha: 0.4, blur: 30 * u, dy: 22 * u } });
    // little paws on the board's top edge
    spots.forEach((x, i) => { for (const sx of [-1, 1]) { ctx.fillStyle = css(cols[i % cols.length]); ctx.strokeStyle = css(ink); ctx.lineWidth = R * 0.07; ctx.beginPath(); ctx.ellipse(x + sx * R * 0.55, kb.y + R * 0.35, R * 0.22, R * 0.16, 0, 0, TAU); ctx.fill(); ctx.stroke(); } });
    // two friends standing at the sides, one waving
    const big = Math.min(R * 1.5, m * 0.15), gy = Math.min(H - big * 1.5 - (a.phone ? H * 0.06 : 0), kb.y + kb.h + big * 0.4);
    const sides = a.wide ? [kb.x - big * 1.4, kb.x + kb.w + big * 1.4] : [W * 0.25, W * 0.75];
    sides.forEach((x, k) => {
      const col = cols[(k + 3) % cols.length];
      critter(ctx, x, a.wide ? kb.y + kb.h - big * 1.2 : gy + big * 0.2, big, col, k ? 'bunny' : 'cat', ink, u, { long: 1.2, happy: !!k });
      ctx.fillStyle = css(col); ctx.strokeStyle = css(ink); ctx.lineWidth = big * 0.07; ctx.beginPath(); ctx.ellipse(x + (k ? -1 : 1) * big * 1.05, (a.wide ? kb.y + kb.h - big * 1.2 : gy + big * 0.2) - big * 0.35, big * 0.18, big * 0.3, (k ? 1 : -1) * 0.6, 0, TAU); ctx.fill(); ctx.stroke();
    });
    const says = a.list('Speech bubbles', a.sub ? [a.sub, ...v.says.slice(1)] : v.says);
    const b1y = Math.max(clockLine(a) + 30 * u, kb.y - R * 2.6 - 70 * u);
    bubble(ctx, clamp(spots[0] - 40 * u, 20 * u, W - 420 * u), b1y, says[0], u, ink, pf, 28);
    if (spots.length > 2) bubble(ctx, clamp(spots[spots.length - 1] - 260 * u, 20 * u, W - 320 * u), b1y + 40 * u, says[1 % says.length], u, ink, pf, 28, 'right');
    const t1 = a.t('Title', a.title);
    if (t1) text(ctx, t1, W / 2, Math.min(H - 60 * u - (a.phone ? H * 0.05 : 0), kb.y + kb.h + 120 * u), { size: 56 * u, maxW: W * 0.8, family: a.fonts.soft, weight: 800, colour: ink, align: 'center' });
    twinkles(a, 10 + 8 * a.dense, [[255, 110, 160], [255, 255, 255], [160, 120, 255]], 0.3);
  },
};

// 6. Pocket pet: a jelly-plastic virtual pet toy, the board on its little screen.
const PETS = {
  happy: ['..#......#..', '.###....###.', '.##########.', '############', '##.##..##.##', '##.##..##.##', '############', '###.#..#.###', '####.##.####', '.##########.', '..##....##..'],
  egg: ['...####...', '..######..', '.##.####.#', '##########', '####.#####', '#######.##', '##.#######', '.########.', '..######..'],
  food: ['....##....', '...#..#...', '..######..', '.########.', '.########.', '..######..', '...####...'],
  bed: ['#.........', '#..#######', '##########', '##########', '#........#'],
  game: ['.########.', '##########', '#.#####..#', '...####.##', '#.#####..#', '##########', '.##....##.'],
  bath: ['..#..#..#.', '...#..#...', '..........', '##########', '#.######.#', '.########.', '..######..'],
};
function jellyButton(ctx, x, y, R, col, ink, u) {
  ctx.save(); ctx.shadowColor = css(shade(col, -0.7), 0.5); ctx.shadowBlur = 14 * u; ctx.shadowOffsetY = 8 * u; circle(ctx, x, y, R); ctx.fillStyle = css(shade(col, -0.2)); ctx.fill(); ctx.restore();
  circle(ctx, x, y - R * 0.06, R * 0.92); ctx.fillStyle = radial(ctx, x, y, 0, R, [[0, shade(col, 0.5)], [0.6, col], [1, shade(col, -0.12)]], x - R * 0.2, y - R * 0.4); ctx.fill();
  ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); circle(ctx, x, y, R); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(x - R * 0.28, y - R * 0.48, R * 0.3, R * 0.15, -0.5, 0, TAU); ctx.fill();
}
const pet = {
  name: 'Pocket pet', blurb: 'A jelly-plastic virtual pet toy on a bead chain, with the board living on its little screen.',
  defaults: { bg: ['#bfe3ff', '#ffd9ef'], check: '#ffffff', shell: '#ff8cc6', rim: '#fff0a8', lcd: ['#e6f2c4', '#c4dc9c'], pix: '#3d4f34', buttons: ['#ffe066', '#7fe3d0', '#a99bff'], ink: '#46284a', toy: 'KEEBOTCHI', says: 'feed me switches!', stats: ['HUNGRY', 'HAPPY'] },
  frame(a) {
    const { W, H, u } = a;
    if (a.wide) {
      const h = H * 0.88, w = Math.min(W * 0.9, h * 1.95), d = { x: (W - w) / 2, y: (H - h) / 2 + 8 * u, w, h }, s = { x: d.x + w * 0.165, y: d.y + h * 0.19, w: w * 0.63, h: h * 0.64 };
      return { d, s, board: { x: s.x + s.w * 0.04, y: s.y + s.h * 0.2, w: s.w * 0.92, h: s.h * 0.52 } };
    }
    const y0 = clockLine(a) + 30 * u, d = { x: 45 * u, y: y0, w: W - 90 * u, h: H * 0.925 - y0 }, s = { x: d.x + d.w * 0.11, y: d.y + d.h * 0.2, w: d.w * 0.78, h: d.h * 0.48 };
    return { d, s, board: { x: s.x + s.w * 0.03, y: s.y + s.h * 0.24, w: s.w * 0.94, h: s.h * 0.42 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { d, s } } = a, pf = a.fonts.pixel;
    const [b0, b1, ck, shell, rim, l0, l1] = a.cols([...v.bg, v.check, v.shell, v.rim, ...v.lcd]), pix = rgb(v.pix), btn = a.cols(v.buttons), ink = rgb(v.ink);
    ctx.fillStyle = linear(ctx, 0, 0, W * 0.3, H, [b0, b1]); ctx.fillRect(0, 0, W, H);
    const q = 125 * u; ctx.fillStyle = css(ck, 0.34); // gingham, with a heart in every other square
    for (let y = 0; y < H; y += q * 2) ctx.fillRect(0, y, W, q); for (let x = 0; x < W; x += q * 2) ctx.fillRect(x, 0, q, H);
    for (let y = 0, j = 0; y < H; y += q, j++) for (let x = 0, i = 0; x < W; x += q, i++) if (i % 2 && j % 2) { ctx.fillStyle = css(shell, 0.35); heart(ctx, x + q / 2, y + q * 0.55, q * 0.3); ctx.fill(); }
    // the bead chain
    const cx0 = d.x + d.w * (a.wide ? 0.1 : 0.5), cy0 = d.y + d.h * (a.wide ? 0.1 : 0);
    const chain = a.wide ? Array.from({ length: 30 }, (_, i) => { const t = i / 29; return [cx0 - t * (cx0 + 40 * u) * 1.02, cy0 - Math.sin(t * Math.PI) * -70 * u - t * cy0 * 0.7]; }) : [];
    const pal = [...btn, rim, shell]; const body = () => { ctx.beginPath(); for (let i = 0; i <= 160; i++) { const t = (i / 160) * TAU, n = a.wide ? 2.7 : 2.5, c = Math.cos(t), sn = Math.sin(t), kx = a.wide ? 1 : 1 + 0.05 * sn; ctx.lineTo(d.x + d.w / 2 + Math.sign(c) * Math.abs(c) ** (2 / n) * (d.w / 2) * kx, d.y + d.h / 2 + Math.sign(sn) * Math.abs(sn) ** (2 / n) * (d.h / 2)); } ctx.closePath(); };
    chain.forEach(([x, y], i) => { const R = (i % 5 === 4 ? 25 : 17) * u; ctx.save(); ctx.shadowColor = css(ink, 0.3); ctx.shadowBlur = 8 * u; ctx.shadowOffsetY = 6 * u; circle(ctx, x, y, R); ctx.fillStyle = radial(ctx, x, y, 0, R, [[0, shade(pal[i % 5], 0.7)], [1, pal[i % 5]]], x - R * 0.3, y - R * 0.35); ctx.fill(); ctx.restore(); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); circle(ctx, x, y, R); ctx.stroke(); });
    // see-through jelly shell, with glitter inside
    ctx.save(); ctx.shadowColor = css(shade(shell, -0.6), 0.45); ctx.shadowBlur = 60 * u; ctx.shadowOffsetY = 34 * u; body(); ctx.fillStyle = css(shell); ctx.fill(); ctx.restore();
    ctx.save(); body(); ctx.clip(); ctx.fillStyle = linear(ctx, d.x, d.y, d.x + d.w * 0.3, d.y + d.h, [shade(shell, 0.42), shell, shade(shell, -0.16)]); ctx.fillRect(d.x - 60 * u, d.y, d.w + 120 * u, d.h);
    glow(ctx, d.x + d.w * 0.82, d.y + d.h * 0.95, d.w * 0.4, rim, 0.55); glow(ctx, d.x + d.w * 0.08, d.y + d.h * 0.8, d.w * 0.25, b0, 0.55);
    for (let i = 0; i < 90 * a.dense; i++) { const x = d.x + r() * d.w, y = d.y + r() * d.h; ctx.fillStyle = css(pick(r, [[255, 255, 255], rim, btn[2]]), range(r, 0.5, 0.95)); if (i % 4) { circle(ctx, x, y, range(r, 2, 5) * u); ctx.fill(); } else { star(ctx, x, y, range(r, 8, 15) * u, 5 * u, 5, r() * TAU); ctx.fill(); } }
    body(); ctx.lineWidth = 34 * u; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.stroke(); ctx.restore();
    ctx.lineWidth = 7 * u; ctx.strokeStyle = css(ink); body(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 17 * u; ctx.lineCap = 'round'; ctx.beginPath(); if (a.wide) { ctx.moveTo(d.x + d.w * 0.2, d.y + 38 * u); ctx.quadraticCurveTo(d.x + d.w * 0.09, d.y + 46 * u, d.x + d.w * 0.058, d.y + d.h * 0.2); } else { ctx.moveTo(d.x + d.w * 0.3, d.y + 40 * u); ctx.quadraticCurveTo(d.x + d.w * 0.11, d.y + 80 * u, d.x + d.w * 0.06, d.y + d.h * 0.24); } ctx.stroke();
    // the name, puffy, on the shell
    const name = a.t('Toy name', a.title || v.toy), ny = d.y + (s.y - d.y) * (a.wide ? 0.6 : 0.62), ns = fit(ctx, name, a.fonts.soft, d.w * (a.wide ? 0.42 : 0.62), (s.y - d.y) * (a.wide ? 0.5 : 0.4), 900, 'normal', 0.02);
    text(ctx, name, d.x + d.w / 2, ny + ns * 0.3, { size: ns, family: a.fonts.soft, weight: 900, colour: rim, align: 'center', spacing: 0.02, stroke: ink, strokeWidth: 13 * u, strokeUnder: true });
    // the screen
    const bz = 26 * u; rrect(ctx, s.x - bz, s.y - bz, s.w + 2 * bz, s.h + 2 * bz, 58 * u); ctx.fillStyle = linear(ctx, 0, s.y - bz, 0, s.y + s.h + bz, [shade(rim, -0.1), shade(rim, 0.35)]); ctx.fill(); ctx.lineWidth = 6 * u; ctx.strokeStyle = css(ink); ctx.stroke();
    ctx.save(); rrect(ctx, s.x, s.y, s.w, s.h, 34 * u); ctx.fillStyle = linear(ctx, 0, s.y, 0, s.y + s.h, [l0, l1]); ctx.fill(); ctx.clip();
    const p = 7 * u; ctx.strokeStyle = css(pix, 0.07); ctx.lineWidth = 1.2 * u; for (let x = s.x; x < s.x + s.w; x += p) line(ctx, x, s.y, x, s.y + s.h); for (let y = s.y; y < s.y + s.h; y += p) line(ctx, s.x, y, s.x + s.w, y);
    ctx.shadowColor = css(pix, 0.55); ctx.shadowBlur = 22 * u; ctx.shadowOffsetY = 10 * u; ctx.lineWidth = 8 * u; ctx.strokeStyle = css(pix, 0.5); rrect(ctx, s.x - 4 * u, s.y - 4 * u, s.w + 8 * u, s.h + 8 * u, 38 * u); ctx.stroke(); ctx.restore();
    // icons along the top, one picked
    const icons = ['food', 'bed', 'game', 'bath', 'egg'], ip = 5 * u, iy = s.y + 26 * u, step = s.w / icons.length;
    icons.forEach((k, i) => sprite(ctx, PETS[k], s.x + step * (i + 0.5) - (PETS[k][0].length * ip) / 2, iy, ip, i === 2 ? pix : mix(pix, l0, 0.55)));
    ctx.fillStyle = css(pix); ctx.fillRect(s.x + 22 * u, iy + 62 * u, s.w - 44 * u, p * 0.7);
    a.boards({ outline: [{ colour: l0, width: 5 * u }, { colour: pix, width: 11 * u }], shadow: { colour: pix, alpha: 0.35, blur: 0, dx: 12 * u, dy: 16 * u } });
    // the pet and its stats along the bottom
    const by = s.y + s.h - 26 * u, pp = (a.wide ? 7.5 : 10) * u, stats = a.list('Stats', v.stats), hy = by - 62 * u;
    sprite(ctx, PETS.happy, s.x + 30 * u, by - PETS.happy.length * pp, pp, pix);
    const say = a.t('Pet says', a.sub || v.says), sx = s.x + 30 * u + 12 * pp + 26 * u, sw = a.wide ? s.w * 0.44 : s.w - (sx - s.x) - 30 * u;
    const sz = Math.min(30 * u, fit(ctx, say, pf, sw - 40 * u, 30 * u)), bw = measure(ctx, say, sz, pf) + 40 * u;
    if (say.trim()) { ctx.fillStyle = css(pix); ctx.fillRect(sx, hy, bw, 54 * u); ctx.fillRect(sx - p * 1.5, hy + 18 * u, p * 1.5, p * 1.5); text(ctx, say, sx + 20 * u, hy + 28 * u, { size: sz, family: pf, colour: l0, baseline: 'middle' }); }
    stats.slice(0, 2).forEach((t, i) => { const yy = by - (a.wide ? 58 : 142) * u + i * 34 * u, x1 = s.x + s.w - 30 * u, full = 4 - i; text(ctx, t, x1 - 172 * u, yy + 12 * u, { size: 20 * u, maxW: s.w * (a.wide ? 0.16 : 0.3), family: pf, colour: pix, align: 'right', baseline: 'middle' }); for (let k = 0; k < 4; k++) sprite(ctx, PIX.heart, x1 - 160 * u + k * 42 * u, yy, 4 * u, k < full ? pix : mix(pix, l1, 0.72)); });
    ctx.save(); rrect(ctx, s.x, s.y, s.w, s.h, 34 * u); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.13)'; poly(ctx, [[s.x + s.w * 0.62, s.y], [s.x + s.w * 0.8, s.y], [s.x + s.w * 0.62, s.y + s.h], [s.x + s.w * 0.44, s.y + s.h]]); ctx.fill(); ctx.restore();
    // three jelly buttons
    const lab = a.list('Button labels', ['A', 'B', 'C']);
    const rad = a.wide ? Math.min(d.w * 0.044, d.h * 0.09) : 72 * u, places = a.wide ? [0.27, 0.5, 0.73].map((t) => [s.x + s.w + bz + (d.x + d.w - s.x - s.w - bz) * 0.47, d.y + d.h * t]) : [-1, 0, 1].map((k) => [d.x + d.w / 2 + k * 215 * u, s.y + s.h + bz + (d.y + d.h - s.y - s.h - bz) * (k ? 0.36 : 0.5)]);
    places.forEach(([x, y], i) => { jellyButton(ctx, x, y, rad, btn[i % btn.length], ink, u); text(ctx, lab[i % lab.length], x, y + rad * 0.12, { size: rad * 0.8, maxW: rad * 1.4, family: pf, colour: ink, align: 'center', baseline: 'middle' }); });
    if (a.wide) { // speaker holes and a heart on the left
      const lx = d.x + (s.x - bz - d.x) * 0.53, ly = d.y + d.h * 0.5; ctx.fillStyle = css(ink); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 4) { circle(ctx, lx + i * 24 * u, ly + j * 24 * u, 6 * u); ctx.fill(); }
      heart(ctx, lx, ly + 135 * u, 72 * u); ctx.fillStyle = css(btn[0]); ctx.fill(); ctx.lineWidth = 5 * u; ctx.strokeStyle = css(ink); ctx.stroke();
    }
    for (let i = 0; i < 8 * a.dense; i++) { const [x, y] = freeSpot(a, 24 * u, [d]); sprite(ctx, pick(r, [PIX.heart, PIX.star, PIX.spark]), x, y, range(r, 4, 8) * u, pick(r, [[255, 255, 255], shell, btn[2]])); }
  },
};

export default {
  id: 'cute', name: 'Digi-cute',
  icon: '<rect width="64" height="30" fill="#ffd1e8"/><rect x="14" y="5" width="36" height="22" rx="3" fill="#fffafd" stroke="#3b2b36"/><rect x="14" y="5" width="36" height="5" fill="#cdb4ff" stroke="#3b2b36"/><rect x="20" y="15" width="24" height="8" rx="1.5" fill="#ccc" stroke="#fff" stroke-width="1.2"/><path d="M6 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fff"/>',
  layouts: { desktop, pixel, sheet, chrome, crew, pet },
};
