// Hyper individualism: loud, personal, clashing; collage, stickers, DIY type.
import { TAU, css, rgb, mix, lum, shade, pick, range, clamp, shuffle, poly, rrect, star, heart, blob, linear, radial, glow, grain, noise, dots, stripes, checker, text, fit, measure, freeSpot, circle, line, upper, clockLine, inkOn, wrap, sparkle } from './kit.js';

function patternPanel(ctx, kind, w, h, s, c1, c2) {
  ctx.fillStyle = css(c2); ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = css(c1);
  if (kind === 0) for (let k = -w; k < w; k += s * 2) { poly(ctx, [[k, -h], [k + s, -h], [k + s + h * 2, h], [k + h * 2, h]]); ctx.fill(); }
  else if (kind === 1) for (let yy = -h / 2, j = 0; yy < h / 2; yy += s, j++) for (let xx = -w / 2 + (j % 2) * s; xx < w / 2; xx += s * 2) ctx.fillRect(xx, yy, s, s);
  else for (let yy = -h / 2; yy < h / 2; yy += s) for (let xx = -w / 2; xx < w / 2; xx += s) { circle(ctx, xx + s / 2, yy + s / 2, s * 0.28); ctx.fill(); }
}
// A die-cut sticker. kinds: burst circle pill heart bolt smiley square flower arrow star
export function sticker(ctx, x, y, R, kind, col, o) {
  const { ink, word, rot = 0, u, family, cut = 6 } = o;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const shape = () => {
    if (kind === 'burst') star(ctx, 0, 0, R, R * 0.78, 16);
    else if (kind === 'circle') circle(ctx, 0, 0, R * 0.85);
    else if (kind === 'pill') rrect(ctx, -R * 1.15, -R * 0.45, R * 2.3, R * 0.9, R * 0.45);
    else if (kind === 'heart') heart(ctx, 0, R * 0.05, R * 2);
    else if (kind === 'bolt') poly(ctx, [[R * 0.15, -R], [-R * 0.55, R * 0.12], [-R * 0.05, R * 0.12], [-R * 0.3, R], [R * 0.6, -R * 0.2], [R * 0.08, -R * 0.2]]);
    else if (kind === 'square') rrect(ctx, -R * 0.8, -R * 0.8, R * 1.6, R * 1.6, R * 0.28);
    else if (kind === 'star') star(ctx, 0, 0, R, R * 0.45, 5);
    else if (kind === 'arrow') poly(ctx, [[-R, -R * 0.3], [R * 0.2, -R * 0.3], [R * 0.2, -R * 0.7], [R, 0], [R * 0.2, R * 0.7], [R * 0.2, R * 0.3], [-R, R * 0.3]]);
    else if (kind === 'flower') { ctx.beginPath(); for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; ctx.moveTo(Math.cos(t) * R * 0.5 + R * 0.42, Math.sin(t) * R * 0.5); ctx.arc(Math.cos(t) * R * 0.5, Math.sin(t) * R * 0.5, R * 0.42, 0, TAU); } }
    else circle(ctx, 0, 0, R * 0.85); // smiley
  };
  ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 8 * u; ctx.shadowOffsetY = 4 * u;
  if (cut) { shape(); ctx.lineJoin = 'round'; ctx.lineWidth = cut * 2 * u; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill(); }
  ctx.shadowColor = 'transparent';
  shape(); ctx.fillStyle = css(col); ctx.fill(); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); ctx.stroke();
  const fg = inkOn(col, ink, [255, 255, 255]);
  if (kind === 'smiley') {
    ctx.fillStyle = css(fg); for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.28, -R * 0.18, R * 0.08, R * 0.16, 0, 0, TAU); ctx.fill(); }
    ctx.lineWidth = R * 0.09; ctx.strokeStyle = css(fg); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, R * 0.05, R * 0.45, 0.35, Math.PI - 0.35); ctx.stroke();
  } else if (kind === 'flower') { ctx.fillStyle = css(fg); circle(ctx, 0, 0, R * 0.3); ctx.fill(); }
  else if (word && kind !== 'bolt' && kind !== 'arrow') {
    const size = fit(ctx, word, family, kind === 'pill' ? R * 2 : R * 1.25, R * (kind === 'star' ? 0.32 : 0.5), 900);
    text(ctx, word, 0, R * (kind === 'heart' ? -0.05 : 0.02), { size, family, weight: 900, colour: fg, align: 'center', baseline: 'middle' });
  }
  ctx.restore();
}
const KINDS = ['burst', 'circle', 'pill', 'heart', 'bolt', 'smiley', 'square', 'flower', 'star', 'arrow'];

// 1. Clash: colour fields, giant type, patterns, notes and scribbles all at once.
const clash = {
  name: 'Clash', blurb: 'Clashing colour fields, giant type, torn notes and scribbles.',
  defaults: {
    base: 'fields', colours: ['#ff3b30', '#0047ff', '#ffe600', '#00c853', '#ff4fd8', '#ff7a00'], ink: '#111111', paper: '#f4efe6',
    type: 'giant', word: 'ONE OF ONE', patterns: 2, notes: 2, scribbles: 3, stars: 2, tape: true, arrow: true,
    phrases: ['NO TWO ALIKE', 'BUILT MY WAY', 'LOUD BY DESIGN', 'MY RULES', 'CUSTOM / 001', 'NOT FOR SALE'], starWords: ['1/1', 'ME!', 'MINE', 'WOW', '100%'],
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H), n = (k) => Math.max(0, Math.round(k * a.dense)), sans = a.fonts.sans;
    const cols = shuffle(r, a.cols(v.colours)), ink = rgb(v.ink), paper = rgb(v.paper);
    if (v.base === 'quadrants') {
      const qx = W * range(r, 0.4, 0.6), qy = H * range(r, 0.4, 0.6);
      [[0, 0, qx, qy], [qx, 0, W - qx, qy], [0, qy, qx, H - qy], [qx, qy, W - qx, H - qy]].forEach(([x, y, w, h], i) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x + w / 2, y + h / 2); if (i === 3) { ctx.fillStyle = css(cols[i]); ctx.fillRect(-w / 2, -h / 2, w, h); } else patternPanel(ctx, i, w, h, 30 * u + i * 10 * u, i % 2 ? ink : paper, cols[i]); ctx.restore(); });
    } else {
      ctx.fillStyle = css(cols[0]); ctx.fillRect(0, 0, W, H);
      const p = range(r, 0.3, 0.6), q = range(r, 0.4, 0.7);
      ctx.fillStyle = css(cols[1]); poly(ctx, [[W * p, 0], [W, 0], [W, H], [W * q, H]]); ctx.fill();
      ctx.fillStyle = css(cols[2]); poly(ctx, [[0, H * range(r, 0.6, 0.8)], [W * range(r, 0.3, 0.5), H], [0, H]]); ctx.fill();
    }
    for (let i = 0; i < n(v.patterns); i++) {
      const [x, y] = freeSpot(a, 0), w = m * range(r, 0.25, 0.5), h = m * range(r, 0.2, 0.4);
      ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.2, 0.2)); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
      patternPanel(ctx, i % 3, w, h, 22 * u, pick(r, [ink, paper]), cols[3 + (i % 3)] ?? cols[i % cols.length]); ctx.restore();
    }
    const word = upper(a.t('Big word', a.title || v.word));
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(range(r, -0.12, -0.04));
    const size = fit(ctx, word, sans, W * 1.1, H * 0.42, 900, 'normal', -0.04);
    text(ctx, word, 0, -size * 0.55, { size, family: sans, weight: 900, spacing: -0.04, align: 'center', baseline: 'middle', colour: v.type === 'outline' ? null : ink, stroke: v.type === 'outline' ? ink : null, strokeWidth: 5 * u });
    text(ctx, word, 0, size * 0.5, { size, family: sans, weight: 900, spacing: -0.04, align: 'center', baseline: 'middle', colour: null, stroke: paper, strokeWidth: 4 * u });
    ctx.restore();
    for (let i = 0; i < n(v.notes); i++) {
      const [x, y] = freeSpot(a, 20 * u), w = range(r, 200, 340) * u, h = range(r, 90, 140) * u;
      ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.15, 0.15));
      ctx.fillStyle = css(paper); ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2);
      for (let k = 0; k <= 20; k++) ctx.lineTo(-w / 2 + (w * k) / 20, -h / 2 + range(r, -5, 5) * u);
      for (let k = 0; k <= 20; k++) ctx.lineTo(w / 2 - (w * k) / 20, h / 2 + range(r, -5, 5) * u);
      ctx.closePath(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10 * u; ctx.shadowOffsetY = 4 * u; ctx.fill(); ctx.shadowColor = 'transparent';
      text(ctx, pick(r, a.list('Note phrases', v.phrases)), 0, 0, { size: 18 * u, family: a.fonts.mono, weight: 600, colour: ink, align: 'center', baseline: 'middle' });
      ctx.restore();
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < n(v.scribbles); i++) {
      ctx.strokeStyle = css(pick(r, [ink, paper, cols[4] ?? cols[0]])); ctx.lineWidth = range(r, 8, 16) * u;
      let [x, y] = freeSpot(a, 0); ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { const nx = x + range(r, -1, 1) * m * 0.12, ny = y + range(r, -1, 1) * m * 0.12; ctx.quadraticCurveTo(x + range(r, -1, 1) * m * 0.1, y + range(r, -1, 1) * m * 0.1, nx, ny); x = nx; y = ny; }
      ctx.stroke();
    }
    a.boards({ outline: { colour: [255, 255, 255], width: 14 * u }, hard: { colour: ink, dx: 18 * u, dy: 18 * u } });
    for (let i = 0; i < n(v.stars); i++) {
      const [x, y] = i === 0 ? [kb.x + kb.w * 0.95, kb.y + kb.h * 0.05] : freeSpot(a, 30 * u);
      sticker(ctx, x, y, range(r, 70, 110) * u, pick(r, ['burst', 'circle', 'pill']), cols[(i * 3 + 2) % cols.length], { ink, word: pick(r, a.list('Sticker words', v.starWords)), rot: range(r, -0.4, 0.4), u, family: sans, cut: 0 });
    }
    if (v.tape) { ctx.fillStyle = 'rgba(240,228,190,.82)'; for (const [x, y] of [[kb.x + 10 * u, kb.y + 10 * u], [kb.x + kb.w - 10 * u, kb.y + kb.h - 10 * u]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(-0.7); ctx.fillRect(-70 * u, -18 * u, 140 * u, 36 * u); ctx.restore(); } }
    if (v.arrow) {
      const label2 = upper(a.t('Arrow note', a.sub || 'this one is mine')), ax = kb.x + kb.w * 0.15, ay = Math.min(H - 110 * u, kb.y + kb.h + 90 * u);
      ctx.strokeStyle = css(ink); ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.moveTo(ax - 120 * u, ay + 30 * u); ctx.quadraticCurveTo(ax - 140 * u, ay - 40 * u, ax - 20 * u, ay - 70 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax - 50 * u, ay - 90 * u); ctx.lineTo(ax - 20 * u, ay - 70 * u); ctx.lineTo(ax - 52 * u, ay - 48 * u); ctx.stroke();
      const w = measure(ctx, label2, 30 * u, a.fonts.mono, 800);
      text(ctx, label2, clamp(ax - 200 * u, 40 * u, W - 40 * u - w), ay + 70 * u, { size: 30 * u, family: a.fonts.mono, weight: 800, colour: ink });
    }
  },
};

// 2. Zine: a photocopied black and white page with one fluoro spot colour.
const zine = {
  name: 'Zine', blurb: 'A photocopied zine page: ransom-note headline, halftone, staples and one fluoro colour.',
  defaults: { paper: '#efece4', ink: '#141414', spot: '#ff2fa0', word: 'MY BOARD', issue: 'ISSUE #07', note: "this one's mine" },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.08, y: H * 0.36, w: W * 0.5, h: H * 0.56 } : { x: W * 0.06, y: H * 0.47, w: W * 0.88, h: H * 0.26 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H);
    const [paper, ink, spot] = a.cols([v.paper, v.ink, v.spot]);
    ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = radial(ctx, W / 2, H / 2, m * 0.3, Math.hypot(W, H) * 0.6, [[0, [0, 0, 0], 0], [1, [0, 0, 0], 0.22]]); ctx.fillRect(0, 0, W, H);
    // copier toner: specks and streaks
    ctx.fillStyle = css(ink, 0.5);
    for (let i = 0; i < 900; i++) { const s = range(r, 0.5, 2.2) * u; ctx.fillRect(r() * W, r() * H, s, s); }
    ctx.fillStyle = css(ink, 0.05); for (let i = 0; i < 6; i++) ctx.fillRect(r() * W, 0, range(r, 1, 5) * u, H);
    // halftone corner
    const cx0 = a.wide ? W : W * 1.05, cy0 = a.wide ? 0 : H;
    dots(ctx, cx0 - m * 0.9, cy0 - m * 0.9, m * 1.8, m * 1.8, 26 * u, ink, (x, y) => clamp(1 - Math.hypot(x - cx0, y - cy0) / (m * 0.85), 0, 1) * 0.9);
    // body copy as grey text lines
    const col = a.wide ? { x: W * 0.64, y: H * 0.38, w: W * 0.3, h: H * 0.5 } : { x: W * 0.08, y: H * 0.77, w: W * 0.84, h: H * 0.14 };
    const cw = a.wide ? (col.w - 40 * u) / 2 : col.w, ncols = a.wide ? 2 : 1;
    for (let c = 0; c < ncols; c++) {
      let y = col.y; const x = col.x + c * (cw + 40 * u);
      text(ctx, c ? a.t('Column 2 heading', 'THE SOUND') : a.t('Column 1 heading', 'WHY THIS ONE'), x, y, { size: 22 * u, family: a.fonts.mono, weight: 800, colour: ink, spacing: 0.08 }); y += 34 * u;
      while (y < col.y + col.h) { const para = 3 + Math.floor(r() * 4); for (let k = 0; k < para && y < col.y + col.h; k++, y += 20 * u) { ctx.fillStyle = css(ink, 0.55); ctx.fillRect(x, y, cw * (k === para - 1 ? range(r, 0.3, 0.7) : range(r, 0.9, 1)), 8 * u); } y += 14 * u; }
    }
    // ransom-note headline
    const word = upper(a.t('Headline', a.title || v.word)), letters = [...word];
    const hx = a.wide ? W * 0.06 : W * 0.06, hy = a.wide ? H * 0.17 : clockLine(a) + H * 0.06, maxW = a.wide ? W * 0.55 : W * 0.88;
    const size = Math.min(maxW / (letters.length * 0.9), a.wide ? H * 0.22 : H * 0.07);
    let x = hx + size / 2;
    letters.forEach((ch, i) => {
      if (ch !== ' ') {
        ctx.save(); ctx.translate(x, hy + range(r, -0.08, 0.08) * size); ctx.rotate(range(r, -0.14, 0.14));
        const box = i % 5 === 2 ? spot : r() < 0.5 ? ink : paper, fg = box === ink ? paper : ink;
        ctx.fillStyle = css(box); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 4 * u; ctx.shadowOffsetY = 2 * u;
        ctx.fillRect(-size * 0.44, -size * 0.52, size * 0.88, size * 1.02); ctx.shadowColor = 'transparent';
        if (box === paper) { ctx.strokeStyle = css(ink, 0.3); ctx.lineWidth = 1 * u; ctx.strokeRect(-size * 0.44, -size * 0.52, size * 0.88, size * 1.02); }
        text(ctx, ch, 0, size * 0.06, { size: size * range(r, 0.66, 0.84), family: pick(r, [a.fonts.sans, a.fonts.serif, a.fonts.mono, a.fonts.grotesk]), weight: pick(r, [900, 400, 700]), style: r() < 0.3 ? 'italic' : 'normal', colour: fg, align: 'center', baseline: 'middle' });
        ctx.restore();
      }
      x += size * 0.9;
    });
    // highlighter swipe and the issue line
    const iy = hy + size * 0.95;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = css(spot, 0.8);
    poly(ctx, [[hx - 10 * u, iy - 26 * u], [hx + 420 * u, iy - 32 * u], [hx + 432 * u, iy + 10 * u], [hx - 4 * u, iy + 14 * u]]); ctx.fill(); ctx.restore();
    text(ctx, upper(a.t('Issue line', a.sub || `${v.issue} · CUT · COPY · STAPLE`)), hx + 8 * u, iy, { size: 22 * u, family: a.fonts.mono, weight: 700, colour: ink, spacing: 0.1 });
    a.boards({ look: { kind: 'photocopy', colours: [ink, paper], contrast: 1.2 }, outline: { colour: paper, width: 10 * u }, shadow: { alpha: 0.3, blur: 10 * u, dy: 6 * u } });
    // tape on two corners
    ctx.fillStyle = 'rgba(232,224,200,.75)';
    for (const [tx, ty, t] of [[kb.x + 30 * u, kb.y + 10 * u, -0.6], [kb.x + kb.w - 30 * u, kb.y + kb.h - 10 * u, -0.6]]) { ctx.save(); ctx.translate(tx, ty); ctx.rotate(t); ctx.fillRect(-60 * u, -16 * u, 120 * u, 32 * u); ctx.restore(); }
    // a marker loop round the board, in the spot colour
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = css(spot, 0.85); ctx.lineWidth = 9 * u; ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.ellipse(kb.x + kb.w / 2 + k * 8 * u, kb.y + kb.h / 2 - k * 6 * u, kb.w * 0.58 + k * 14 * u, kb.h * 0.62, range(r, -0.05, 0.05), 0.2 + k * 0.4, TAU * 0.96 + k * 0.4); ctx.stroke(); }
    ctx.restore();
    sticker(ctx, kb.x + kb.w * 0.96, kb.y + kb.h * 0.02, 70 * u, 'burst', spot, { ink, word: a.t('Sticker', '1/1'), rot: 0.3, u, family: a.fonts.sans, cut: 0 });
    text(ctx, a.t('Note', `${v.note} →`), kb.x - 10 * u, kb.y - 26 * u, { size: 30 * u, family: a.fonts.serif, style: 'italic', weight: 500, colour: ink, rotate: -0.06 });
    for (const sx of [W * 0.3, W * 0.7]) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(sx - 40 * u + 2 * u, (a.phone ? clockLine(a) - 30 * u : 22 * u) + 3 * u, 80 * u, 7 * u); ctx.fillStyle = linear(ctx, 0, 0, 0, 7 * u, ['#d8d8d8', '#8a8a8a']); ctx.fillRect(sx - 40 * u, a.phone ? clockLine(a) - 30 * u : 22 * u, 80 * u, 7 * u); }
    text(ctx, a.t('Page number', `— ${String(2 + Math.floor(r() * 30)).padStart(2, '0')} —`), W / 2, H - (a.phone ? H * 0.04 : 34 * u), { size: 20 * u, family: a.fonts.mono, colour: ink, align: 'center' });
    grain(ctx, W, H, 0.12, 'multiply', 9);
  },
};

// 3. Sticker bomb: every inch covered in overlapping stickers, the board slapped on top.
const bomb = {
  name: 'Sticker bomb', blurb: 'Edge-to-edge overlapping stickers with the board slapped on top. No headline.',
  defaults: { bg: '#1b1b1b', colours: ['#ff3b30', '#ffe600', '#00c2ff', '#ff4fd8', '#7cff4f', '#ff8a00', '#ffffff', '#8f6bff'], ink: '#111111', words: ['THOCK', 'CLACK', '1/1', 'LUBED', 'TACTILE', 'GG', 'ME!', '100%', 'KEEB', 'MINE', 'WOW', 'NO. 1'], size: 0.12, tilt: -6 },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, m = Math.min(W, H), cols = a.cols(v.colours), ink = rgb(v.ink);
    ctx.fillStyle = css(a.cols([v.bg])[0]); ctx.fillRect(0, 0, W, H);
    const cell = m * v.size * 1.25, list = [];
    for (let y = -cell * 0.3; y < H + cell; y += cell * 0.8) for (let x = -cell * 0.3; x < W + cell; x += cell * 0.85) list.push([x + range(r, -0.35, 0.35) * cell, y + range(r, -0.35, 0.35) * cell]);
    for (const [x, y] of shuffle(r, list)) {
      const kind = pick(r, KINDS);
      sticker(ctx, x, y, cell * range(r, 0.55, 0.85), kind, pick(r, cols), { ink, word: pick(r, a.list('Sticker words', v.words)), rot: range(r, -0.6, 0.6), u, family: pick(r, [a.fonts.sans, a.fonts.grotesk]), cut: 5 });
    }
    a.boards({ outline: { colour: [255, 255, 255], width: 18 * u }, shadow: { alpha: 0.55, blur: 30 * u, dy: 16 * u } });
    // a few slapped over the board's edges
    for (let i = 0; i < Math.round(5 * a.dense); i++) {
      const side = i % 4, t = range(r, 0.1, 0.9);
      const [x, y] = side === 0 ? [kb.x + kb.w * t, kb.y] : side === 1 ? [kb.x + kb.w, kb.y + kb.h * t] : side === 2 ? [kb.x + kb.w * t, kb.y + kb.h] : [kb.x, kb.y + kb.h * t];
      sticker(ctx, x, y, cell * range(r, 0.45, 0.6), pick(r, ['burst', 'circle', 'pill', 'star', 'heart']), pick(r, cols), { ink, word: pick(r, a.list('Sticker words', v.words)), rot: range(r, -0.5, 0.5), u, family: a.fonts.sans, cut: 5 });
    }
  },
};

// 4. Trading card: the board as a rare holo collectible with stats.
const card = {
  name: 'Trading card', blurb: 'The board as a rare holo collectible card, with stats, an ability and a card number.',
  defaults: { rays: ['#ff3d6e', '#ffb13d'], card: '#14162b', band: '#ffd23f', ink: '#ffffff', stats: [['THOCK', 98], ['CLACK', 81], ['TACTILITY', 92]], ability: 'Thock Wave', power: 90, flavour: 'Everyone in the room hears it. Nobody minds.', number: '001/100' },
  frame(a) {
    const { W, H, u } = a;
    let c;
    if (a.wide) { const h = H * 0.86, w = Math.min(W * 0.66, h * 1.5); c = { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
    else { const w = W * 0.86, top = clockLine(a) + 10 * u, h = Math.min(w * 1.45, H * 0.94 - top); c = { x: (W - w) / 2, y: top, w, h }; }
    const pad = c.w * 0.035, inner = { x: c.x + pad, y: c.y + pad, w: c.w - 2 * pad, h: c.h - 2 * pad };
    const art = a.wide ? { x: inner.x + inner.w * 0.03, y: inner.y + inner.h * 0.15, w: inner.w * 0.56, h: inner.h * 0.72 } : { x: inner.x + inner.w * 0.05, y: inner.y + inner.h * 0.11, w: inner.w * 0.9, h: inner.h * 0.38 };
    return { c, inner, art, board: { x: art.x + art.w * 0.05, y: art.y + art.h * 0.12, w: art.w * 0.9, h: art.h * 0.76 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { c, inner, art } } = a, sans = a.fonts.sans;
    const [ray0, ray1] = a.cols(v.rays), [cardC, band] = a.cols([v.card, v.band]), ink = rgb(v.ink);
    ctx.fillStyle = css(ray0); ctx.fillRect(0, 0, W, H);
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2, R = Math.hypot(W, H);
    ctx.fillStyle = css(ray1);
    for (let i = 0; i < 24; i += 2) { const t0 = (i / 24) * TAU, t1 = ((i + 1) / 24) * TAU; poly(ctx, [[cx, cy], [cx + Math.cos(t0) * R, cy + Math.sin(t0) * R], [cx + Math.cos(t1) * R, cy + Math.sin(t1) * R]]); ctx.fill(); }
    glow(ctx, cx, cy, R * 0.5, [255, 255, 255], 0.45);
    for (let i = 0; i < 30 * a.dense; i++) { const [x, y] = freeSpot(a, 10 * u, [c]); ctx.fillStyle = 'rgba(255,255,255,.9)'; sparkle(ctx, x, y, range(r, 6, 20) * u); ctx.fill(); }
    // holo foil border
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 50 * u; ctx.shadowOffsetY = 24 * u;
    rrect(ctx, c.x, c.y, c.w, c.h, c.w * 0.04); ctx.fillStyle = linear(ctx, c.x, c.y, c.x + c.w, c.y + c.h, ['#ffb3f0', '#b3fff5', '#fff7b3', '#b3c6ff', '#ffb3c8', '#c2ffb3']); ctx.fill(); ctx.restore();
    ctx.save(); rrect(ctx, c.x, c.y, c.w, c.h, c.w * 0.04); ctx.clip();
    ctx.globalCompositeOperation = 'soft-light'; stripes(ctx, c.x, c.y, c.w, c.h, 60 * u, [255, 255, 255], -0.9, 0.35); ctx.restore();
    rrect(ctx, inner.x, inner.y, inner.w, inner.h, c.w * 0.025); ctx.fillStyle = css(cardC); ctx.fill();
    // name band
    const nb = { x: inner.x, y: inner.y, w: inner.w, h: inner.h * (a.wide ? 0.12 : 0.085) };
    ctx.save(); rrect(ctx, inner.x, inner.y, inner.w, inner.h, c.w * 0.025); ctx.clip(); ctx.fillStyle = css(band); ctx.fillRect(nb.x, nb.y, nb.w, nb.h); ctx.restore();
    const bandInk = inkOn(band, [20, 20, 30]);
    text(ctx, upper(a.t('Name', a.title || 'PANGEA')), nb.x + 30 * u, nb.y + nb.h * 0.68, { size: nb.h * 0.55, maxW: nb.w * 0.6, family: sans, weight: 900, colour: bandInk, spacing: 0.02 });
    text(ctx, a.t('HP label', 'HP'), nb.x + nb.w - 240 * u * (a.wide ? 1 : 0.9), nb.y + nb.h * 0.66, { size: nb.h * 0.22, family: sans, weight: 800, colour: bandInk });
    text(ctx, a.t('HP', '104'), nb.x + nb.w - 100 * u, nb.y + nb.h * 0.7, { size: nb.h * 0.5, family: sans, weight: 900, colour: bandInk, align: 'right' });
    ctx.fillStyle = css(bandInk); circle(ctx, nb.x + nb.w - 55 * u, nb.y + nb.h / 2, nb.h * 0.3); ctx.fill();
    ctx.fillStyle = css(band); rrect(ctx, nb.x + nb.w - 55 * u - nb.h * 0.15, nb.y + nb.h / 2 - nb.h * 0.13, nb.h * 0.3, nb.h * 0.26, nb.h * 0.05); ctx.fill();
    // art window
    ctx.save(); rrect(ctx, art.x, art.y, art.w, art.h, 14 * u); ctx.fillStyle = linear(ctx, art.x, art.y, art.x + art.w, art.y + art.h, [shade(ray1, 0.4), shade(ray0, 0.2), shade(band, 0.3)]); ctx.fill();
    ctx.clip(); glow(ctx, art.x + art.w / 2, art.y + art.h / 2, art.w * 0.5, [255, 255, 255], 0.6); ctx.restore();
    ctx.lineWidth = 6 * u; ctx.strokeStyle = css(band); rrect(ctx, art.x, art.y, art.w, art.h, 14 * u); ctx.stroke();
    a.boards({ clip: { ...art, r: 14 * u }, shadow: { alpha: 0.4, blur: 26 * u, dy: 16 * u } });
    // info, ability, stats
    const info = a.wide ? { x: art.x + art.w + inner.w * 0.04, y: art.y, w: inner.x + inner.w - (art.x + art.w) - inner.w * 0.07 } : { x: art.x, y: art.y + art.h + 30 * u, w: art.w };
    let y = info.y + (a.wide ? 10 * u : 0);
    text(ctx, a.t('Type line', 'Full-size keyboard · 104 keys · 2.4 kg'), info.x, y + 22 * u, { size: 22 * u, maxW: info.w, family: a.fonts.serif, style: 'italic', colour: ink, alpha: 0.75 }); y += 70 * u;
    text(ctx, a.t('Ability', `⚡ ${v.ability}`), info.x, y + 40 * u, { size: 44 * u, maxW: info.w * 0.75, family: sans, weight: 800, colour: ink });
    text(ctx, a.t('Power', String(v.power)), info.x + info.w, y + 40 * u, { size: 54 * u, family: sans, weight: 900, colour: band, align: 'right' }); y += 70 * u;
    const fl = wrap(ctx, a.t('Flavour text', v.flavour), info.w, 24 * u, sans, 400);
    fl.forEach((t, i) => text(ctx, t, info.x, y + 24 * u + i * 32 * u, { size: 24 * u, family: sans, colour: ink, alpha: 0.85 })); y += fl.length * 32 * u + 40 * u;
    for (const [i, [k0, v0]] of v.stats.entries()) {
      const k = a.t(`Stat ${i + 1}`, k0), val = a.t(`Stat ${i + 1} value`, String(v0)), num = clamp((parseFloat(val) || 0) / 100, 0, 1);
      text(ctx, k, info.x, y + 18 * u, { size: 18 * u, family: a.fonts.mono, weight: 700, colour: ink, spacing: 0.14, alpha: 0.85 });
      text(ctx, val, info.x + info.w, y + 18 * u, { size: 18 * u, family: a.fonts.mono, weight: 700, colour: ink, align: 'right' });
      rrect(ctx, info.x, y + 28 * u, info.w, 14 * u, 7 * u); ctx.fillStyle = css(ink, 0.15); ctx.fill();
      rrect(ctx, info.x, y + 28 * u, info.w * num, 14 * u, 7 * u); ctx.fillStyle = linear(ctx, info.x, 0, info.x + info.w, 0, [band, ray0]); ctx.fill();
      y += 66 * u;
    }
    const fy = inner.y + inner.h - 34 * u;
    text(ctx, a.t('Rarity', '★★★'), inner.x + 30 * u, fy, { size: 26 * u, family: sans, colour: band });
    text(ctx, a.t('Card number', `${v.number} · ${a.sub || 'illus. by me'}`), inner.x + inner.w - 30 * u, fy, { size: 20 * u, family: a.fonts.mono, colour: ink, alpha: 0.7, align: 'right' });
    ctx.save(); rrect(ctx, c.x, c.y, c.w, c.h, c.w * 0.04); ctx.clip(); ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = linear(ctx, c.x, c.y, c.x + c.w, c.y + c.h, [[0, [255, 255, 255], 0], [0.45, [255, 255, 255], 0], [0.5, [255, 255, 255], 0.35], [0.55, [255, 255, 255], 0], [1, [255, 255, 255], 0]]); ctx.fillRect(c.x, c.y, c.w, c.h); ctx.restore();
  },
};

// 5. Self portrait: bands of colour, each shouting the name in a different typeface.
const portrait = {
  name: 'Self portrait', blurb: 'Stacked bands of colour, each repeating the name in a different typeface.',
  defaults: { colours: ['#111111', '#ff4fd8', '#ffe600', '#0047ff', '#f4efe6', '#ff3b30', '#00c853'], words: ['ME', 'MINE', 'MY BOARD', 'ONE OF ONE', 'ALL MINE'], ink: '#111111', paper: '#f4efe6' },
  frame(a) {
    const { W, H } = a, n = a.wide ? 6 : 10, mid = a.wide ? 3 : 6, weights = Array.from({ length: n }, (_, i) => (i === mid ? (a.wide ? 3.2 : 3.6) : 1 + (i % 3) * 0.25));
    const sum = weights.reduce((s, w) => s + w, 0); let y = 0;
    const bands = weights.map((w) => { const b = { y, h: (w / sum) * H }; y += b.h; return b; });
    const bb = bands[mid];
    return { bands, mid, board: a.wide ? { x: W * 0.2, y: bb.y - bb.h * 0.08, w: W * 0.6, h: bb.h * 1.16 } : { x: W * 0.05, y: bb.y, w: W * 0.9, h: bb.h } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { bands, mid } } = a, f = a.fonts;
    const cols = a.cols(v.colours), ink = rgb(v.ink), paper = rgb(v.paper);
    const styles = [
      { family: f.sans, weight: 900, spacing: -0.04 }, { family: f.serif, weight: 400, style: 'italic' }, { family: f.pixel, weight: 400 }, { family: f.mono, weight: 700, spacing: 0.2 },
      { family: f.sans, weight: 900, outline: true }, { family: f.soft, weight: 800 }, { family: f.grotesk, weight: 700 }, { family: f.wide, weight: 400 },
    ];
    const name = a.list('Words', a.title ? [upper(a.title)] : v.words);
    bands.forEach((b, i) => {
      const bg = cols[i % cols.length];
      ctx.fillStyle = css(bg); ctx.fillRect(0, b.y, W, b.h);
      if (i === mid) { checker(ctx, 0, b.y, W, b.h, b.h / 6, mix(bg, [255, 255, 255], 0.12)); return; }
      if (a.phone && b.y + b.h < clockLine(a)) return; // keep the clock clear
      const st = styles[i % styles.length], word = `${pick(r, name)} `, fg = inkOn(bg, ink, paper);
      const size = b.h * (st.family === f.pixel || st.family === f.wide ? 0.62 : 0.86);
      ctx.save(); ctx.beginPath(); ctx.rect(0, b.y, W, b.h); ctx.clip();
      const w = measure(ctx, word, size, st.family, st.weight, st.style, st.spacing ?? 0);
      for (let x = -range(r, 0, w); x < W; x += w) text(ctx, word, x, b.y + b.h * 0.5, { size, family: st.family, weight: st.weight, style: st.style, spacing: st.spacing ?? 0, baseline: 'middle', colour: st.outline ? null : fg, stroke: st.outline ? fg : null, strokeWidth: 3 * u });
      ctx.restore();
    });
    a.boards({ outline: { colour: [255, 255, 255], width: 12 * u }, hard: { colour: ink, dx: 16 * u, dy: 16 * u } });
    const cap = a.t('Caption', a.sub);
    if (cap) text(ctx, upper(cap), W - 40 * u, bands[mid].y + bands[mid].h - 24 * u, { size: 22 * u, family: f.mono, weight: 700, colour: inkOn(cols[mid % cols.length], ink, paper), align: 'right', spacing: 0.15 });
  },
};

export default {
  id: 'individual', name: 'Hyper individualism',
  icon: '<rect width="64" height="30" fill="#ffe600"/><path d="M30 0h34v30H22z" fill="#0047ff"/><text x="32" y="15" font-size="11" font-weight="900" text-anchor="middle" fill="#111" font-family="sans-serif">ME!</text><rect x="20" y="16" width="24" height="9" rx="1.5" fill="#ddd" stroke="#fff" stroke-width="1.5"/>',
  layouts: { clash, zine, bomb, card, portrait },
};
