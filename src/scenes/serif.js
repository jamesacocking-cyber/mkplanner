// Retro serif: warm editorial and print nostalgia; big soft serifs, 70s colour, letterpress.
import { TAU, css, rgb, mix, shade, pick, range, clamp, poly, rrect, star, linear, radial, glow, grain, noise, text, fit, measure, circle, line, upper, clockLine, inkOn, wrap, barcode, paragraph } from './kit.js';

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
function ornament(ctx, cx, y, w, col, u) {
  ctx.strokeStyle = css(col); ctx.lineWidth = 1.5 * u;
  line(ctx, cx - w / 2, y, cx - 14 * u, y); line(ctx, cx + 14 * u, y, cx + w / 2, y);
  ctx.fillStyle = css(col); poly(ctx, [[cx, y - 8 * u], [cx + 8 * u, y], [cx, y + 8 * u], [cx - 8 * u, y]]); ctx.fill();
}
function paperTexture(a, paper, ink, seed = 4) {
  const { ctx, W, H, r } = a, m = Math.min(W, H);
  ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) { const x = r() * W, y = r() * H; ctx.fillStyle = radial(ctx, x, y, 0, m * range(r, 0.1, 0.35), [[0, shade(paper, -0.25), 0.07], [1, shade(paper, -0.25), 0]]); ctx.fillRect(0, 0, W, H); }
  grain(ctx, W, H, 0.09, 'multiply', seed);
  ctx.fillStyle = radial(ctx, W / 2, H / 2, m * 0.4, Math.hypot(W, H) * 0.6, [[0, shade(paper, -0.4), 0], [1, shade(paper, -0.4), 0.25]]); ctx.fillRect(0, 0, W, H);
}

// 1. Magazine cover: a huge serif masthead, cover lines, the board as the cover star.
const magazine = {
  name: 'Magazine cover', blurb: 'An editorial cover: a huge serif masthead the board overlaps, cover lines and a barcode.',
  defaults: { bg: ['#de4a2c', '#9e2d18'], mast: '#fff3e0', accent: '#ffd23f', masthead: 'THOCK', issue: "THE COLLECTOR'S ISSUE", lines: [['104', 'keys that changed everything'], ['The thock report', 'WE LUBED 1,000 SWITCHES'], ['Inside:', 'love, lube & tactility']], price: '$12.95' },
  frame(a) {
    const { W, H, u } = a;
    const mtop = a.wide ? 70 * u : clockLine(a), msize = a.wide ? H * 0.34 : W * 0.3;
    return { mtop, msize, board: a.wide ? { x: W * 0.3, y: mtop + msize * 0.62, w: W * 0.62, h: H - mtop - msize * 0.62 - 50 * u } : { x: W * 0.06, y: mtop + msize * 0.9, w: W * 0.88, h: H * 0.24 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { mtop, msize } } = a, serif = a.fonts.serif, sans = a.fonts.sans;
    const [b0, b1] = a.cols(v.bg), mast = a.cols([v.mast])[0], acc = a.cols([v.accent])[0];
    ctx.fillStyle = radial(ctx, kb.x + kb.w / 2, kb.y + kb.h * 0.4, 0, Math.hypot(W, H) * 0.7, [[0, shade(b0, 0.12)], [0.5, b0], [1, b1]]); ctx.fillRect(0, 0, W, H);
    const word = upper(a.t('Masthead', a.title || v.masthead)), size = fit(ctx, word, serif, W * 0.94, msize, 900, 'normal', -0.03);
    text(ctx, word, W / 2, mtop + size * 0.8, { size, family: serif, weight: 900, colour: mast, align: 'center', spacing: -0.03 });
    const d = new Date(), il = a.t('Issue line', `NO. ${String(d.getMonth() + 1).padStart(2, '0')}  —  ${MONTHS[d.getMonth()]} ${d.getFullYear()}  —  ${v.issue}`);
    const iy = a.wide ? 52 * u : mtop + size * 0.97, iw = measure(ctx, il, 18 * u, sans, 600, 'normal', 0.2); // under the masthead, or above it where the board covers its foot
    text(ctx, il, W / 2, iy, { size: 18 * u, family: sans, weight: 600, colour: mast, align: 'center', spacing: 0.2 });
    ctx.fillStyle = css(mast); ctx.fillRect(W / 2 - iw / 2 - 160 * u, iy - 7 * u, 130 * u, 2 * u); ctx.fillRect(W / 2 + iw / 2 + 30 * u, iy - 7 * u, 130 * u, 2 * u);
    a.boards({ shadow: { colour: shade(b1, -0.6), alpha: 0.5, blur: 40 * u, dy: 30 * u } });
    const names = [['Big number', 'Cover line 1'], ['Cover line 2', 'Cover line 2 small'], ['Cover line 3 lead', 'Cover line 3']];
    const L = (i, j) => a.t(names[i][j], i === 2 && j === 1 ? a.sub || v.lines[2][1] : v.lines[i][j]);
    if (a.wide) {
      let y = mtop + size + 100 * u; const x = 60 * u, cw = Math.max(kb.x - 120 * u, W * 0.2);
      text(ctx, L(0, 0), x, y + 110 * u, { size: 170 * u, family: serif, weight: 900, style: 'italic', colour: acc });
      text(ctx, L(0, 1), x, y + 160 * u, { size: 34 * u, maxW: cw, family: serif, style: 'italic', weight: 500, colour: mast }); y += 250 * u;
      text(ctx, L(1, 0), x, y + 40 * u, { size: 56 * u, maxW: cw, family: serif, weight: 800, colour: mast });
      text(ctx, L(1, 1), x, y + 80 * u, { size: 17 * u, maxW: cw, family: sans, weight: 600, colour: mast, spacing: 0.15 }); y += 140 * u;
      text(ctx, `${L(2, 0)} ${L(2, 1)}`, x, y + 30 * u, { size: 32 * u, maxW: cw, family: serif, style: 'italic', weight: 400, colour: mast });
    } else {
      const y = kb.y + kb.h + 90 * u;
      text(ctx, `${L(0, 0)} ${L(0, 1)}`, W / 2, y, { size: 40 * u, maxW: W * 0.86, family: serif, weight: 800, style: 'italic', colour: acc, align: 'center' });
      text(ctx, L(1, 0), W / 2, y + 62 * u, { size: 34 * u, maxW: W * 0.86, family: serif, weight: 800, colour: mast, align: 'center' });
      text(ctx, `${L(2, 0)} ${L(2, 1)}`, W / 2, y + 108 * u, { size: 26 * u, maxW: W * 0.86, family: serif, style: 'italic', colour: mast, align: 'center' });
    }
    const bw = 220 * u, bh = 130 * u, bx = W - bw - 50 * u, by = H - bh - (a.phone ? H * 0.06 : 40 * u);
    ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, bw, bh); barcode(ctx, bx + 14 * u, by + 14 * u, bw - 28 * u, bh * 0.6, r, [0, 0, 0]);
    text(ctx, a.t('Price', v.price), bx + 14 * u, by + bh - 14 * u, { size: 20 * u, maxW: bw * 0.6 - 14 * u, family: sans, weight: 700, colour: [0, 0, 0] });
    text(ctx, a.t('Issue number', String(d.getMonth() + 1).padStart(2, '0')), bx + bw - 14 * u, by + bh - 14 * u, { size: 20 * u, maxW: bw * 0.3, family: sans, weight: 700, colour: [0, 0, 0], align: 'right' });
    grain(ctx, W, H, 0.06, 'overlay', 2);
  },
};

// 2. Groovy sunset: 70s rainbow arcs, wonky soft serif lettering with a drop shade, daisies.
function daisy(ctx, x, y, R, petal, centre, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = css(petal);
  for (let i = 0; i < 10; i++) { ctx.save(); ctx.rotate((i / 10) * TAU); ctx.beginPath(); ctx.ellipse(0, -R * 0.55, R * 0.17, R * 0.45, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = css(centre); circle(ctx, 0, 0, R * 0.25); ctx.fill(); ctx.restore();
}
const groovy = {
  name: 'Groovy sunset', blurb: 'Seventies rainbow arcs, wonky soft serif lettering with a drop shade, and daisies.',
  defaults: { bg: '#f4e4c1', arcs: ['#5b2a1a', '#a8401c', '#d8661f', '#eca13a', '#f3c860'], letter: '#f7e9cf', shade: '#5b2a1a', word: 'Far out', daisies: 9 },
  frame(a) { const { W, H } = a; return { board: a.wide ? { x: W * 0.27, y: H * 0.4, w: W * 0.46, h: H * 0.46 } : { x: W * 0.07, y: H * 0.52, w: W * 0.86, h: H * 0.24 } }; },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, soft = a.fonts.soft;
    const bg = a.cols([v.bg])[0], arcs = a.cols(v.arcs), [letter, sh] = a.cols([v.letter, v.shade]);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = a.wide ? H * 1.08 : H * 1.02, R1 = a.wide ? Math.min(W * 0.48, H * 1.02) : H * 0.62, R0 = R1 * 0.36, n = arcs.length, step = (R1 - R0) / n;
    for (let i = 0; i < n; i++) { ctx.fillStyle = css(arcs[i]); circle(ctx, cx, cy, R1 - i * step); ctx.fill(); }
    ctx.fillStyle = css(bg); circle(ctx, cx, cy, R0); ctx.fill();
    if (a.wide) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { ctx.fillStyle = css(arcs[i]); const x0 = s < 0 ? 0 : W, w = W * 0.14; ctx.fillRect(s < 0 ? x0 : x0 - w, H * 0.62 + i * H * 0.075, w, H * 0.075); }
    for (let i = 0; i < v.daisies * a.dense; i++) { const t = range(r, 0, 1), x = t * W, y = range(r, a.phone ? clockLine(a) : 0.05 * H, (a.wide ? 0.45 : 0.5) * H); if (Math.hypot(x - cx, y - cy) < R1 + 40 * u) continue; daisy(ctx, x, y, range(r, 26, 52) * u, [255, 252, 245], arcs[3], r() * TAU); }
    a.boards({ shadow: { colour: arcs[0], alpha: 0.4, blur: 30 * u, dy: 22 * u } });
    const word = a.t('Word', a.title || v.word), top = a.wide ? 80 * u : clockLine(a) + 40 * u;
    const size = fit(ctx, word, soft, W * (a.wide ? 0.62 : 0.86), a.wide ? Math.min(H * 0.26, kb.y - top - 20 * u) : H * 0.1, 900, 'normal', -0.02);
    const ty = top + size * 0.8;
    for (let k = 14; k > 0; k--) text(ctx, word, W / 2 + k * 0.9 * u, ty + k * 0.9 * u, { size, family: soft, weight: 900, colour: sh, align: 'center', spacing: -0.02 });
    text(ctx, word, W / 2, ty, { size, family: soft, weight: 900, colour: letter, align: 'center', spacing: -0.02, stroke: sh, strokeWidth: 4 * u });
    const sub2 = a.t('Second line', a.sub);
    if (sub2) text(ctx, sub2, W / 2, ty + size * 0.4, { size: 34 * u, family: a.fonts.serif, style: 'italic', colour: sh, align: 'center' });
  },
};

// 3. Letterpress ad: a vintage newspaper advertisement, the board printed in ink like an engraving.
const ad = {
  name: 'Letterpress ad', blurb: 'A vintage print advertisement: ornate rules, the board inked like an engraving, a coupon.',
  defaults: { paper: '#efe4cc', ink: '#2b1d14', spot: '#b3261e', kicker: 'Introducing the', headline: 'Typing Machine', tagline: 'Precision built. Hand assembled. Yours alone.', copy: 'Every key is weighted, lubed and tuned by hand, so each press lands with the same deep, satisfying note. Built to outlast the desk it sits on.', burst: 'NEW!' },
  frame(a) {
    const { W, H, u } = a;
    return { board: a.wide ? { x: W * 0.1, y: H * 0.4, w: W * 0.5, h: H * 0.44 } : { x: W * 0.08, y: H * 0.5, w: W * 0.84, h: H * 0.22 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, serif = a.fonts.serif;
    const [paper, ink, spot] = a.cols([v.paper, v.ink, v.spot]);
    paperTexture(a, paper, ink, 4);
    const top = a.phone ? clockLine(a) : 40 * u, M = 40 * u;
    ctx.strokeStyle = css(ink); ctx.lineWidth = 6 * u; ctx.strokeRect(M, top, W - 2 * M, H - top - M);
    ctx.lineWidth = 1.5 * u; ctx.strokeRect(M + 14 * u, top + 14 * u, W - 2 * M - 28 * u, H - top - M - 28 * u);
    for (const [x, y] of [[M + 7 * u, top + 7 * u], [W - M - 7 * u, top + 7 * u], [M + 7 * u, H - M - 7 * u], [W - M - 7 * u, H - M - 7 * u]]) { ctx.fillStyle = css(paper); circle(ctx, x, y, 14 * u); ctx.fill(); ctx.fillStyle = css(ink); poly(ctx, [[x, y - 11 * u], [x + 11 * u, y], [x, y + 11 * u], [x - 11 * u, y]]); ctx.fill(); }
    const hx = a.wide ? M + 70 * u : W / 2, align = a.wide ? 'left' : 'center', hw = a.wide ? W * 0.55 : W - 2 * M - 80 * u;
    let y = top + 110 * u;
    text(ctx, a.t('Kicker', v.kicker), hx, y, { size: 44 * u, maxW: hw, family: serif, style: 'italic', weight: 500, colour: ink, align }); y += 20 * u;
    const head = upper(a.t('Headline', a.title || v.headline)), hs = fit(ctx, head, serif, hw, a.wide ? H * 0.17 : H * 0.06, 900, 'normal', -0.01);
    text(ctx, head, hx, y + hs * 0.82, { size: hs, family: serif, weight: 900, colour: ink, align, spacing: -0.01 }); y += hs * 0.82 + 56 * u;
    text(ctx, a.t('Tagline', a.sub || v.tagline), hx, y, { size: 34 * u, maxW: hw, family: serif, style: 'italic', colour: ink, align });
    a.boards({ look: { kind: 'duotone', colours: [ink, paper], contrast: 1.35 }, blend: 'multiply' });
    const bx = kb.x + kb.w * 0.93, by = kb.y + kb.h * 0.05;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(0.2); star(ctx, 0, 0, 90 * u, 70 * u, 18); ctx.fillStyle = css(spot); ctx.fill();
    text(ctx, a.t('Badge', v.burst), 0, 12 * u, { size: 42 * u, maxW: 140 * u, family: serif, weight: 900, colour: paper, align: 'center' }); ctx.restore();
    // copy and coupon
    const col = a.wide ? { x: W * 0.66, y: top + 120 * u, w: W * 0.28 } : { x: M + 50 * u, y: kb.y + kb.h + 70 * u, w: W - 2 * M - 100 * u };
    let cy = col.y;
    ornament(ctx, col.x + col.w / 2, cy, col.w * 0.7, ink, u); cy += 50 * u;
    cy += paragraph(ctx, a.t('Copy', v.copy), col.x, cy, col.w, { size: 26 * u, family: serif, colour: ink, lineHeight: 1.45 }) + 20 * u;
    if (a.wide || H - cy > 360 * u) {
      const ch = 220 * u;
      ctx.setLineDash([10 * u, 8 * u]); ctx.lineWidth = 2 * u; ctx.strokeRect(col.x, cy, col.w, ch); ctx.setLineDash([]);
      text(ctx, a.t('Coupon top', '✂  CUT HERE'), col.x + 10 * u, cy - 10 * u, { size: 16 * u, maxW: col.w - 20 * u, family: a.fonts.sans, weight: 600, colour: ink, spacing: 0.2 });
      text(ctx, a.t('Coupon', 'Send for our free catalogue'), col.x + col.w / 2, cy + 50 * u, { size: 28 * u, maxW: col.w - 40 * u, family: serif, weight: 700, colour: ink, align: 'center' });
      for (const [i, lab] of a.list('Coupon fields', ['Name', 'Address']).entries()) { text(ctx, lab, col.x + 24 * u, cy + 110 * u + i * 56 * u, { size: 20 * u, family: serif, style: 'italic', colour: ink }); ctx.fillStyle = css(ink); ctx.fillRect(col.x + 120 * u, cy + 112 * u + i * 56 * u, col.w - 150 * u, 1.5 * u); }
      cy += ch + 40 * u;
    }
    text(ctx, a.t('Sign-off', 'Ask for it by name.'), a.wide ? col.x + col.w / 2 : W / 2, a.wide ? Math.min(cy + 30 * u, H - M - 60 * u) : H - M - 50 * u, { size: 36 * u, maxW: a.wide ? col.w : W - 2 * M - 80 * u, family: serif, style: 'italic', weight: 700, colour: spot, align: 'center' });
  },
};

// 4. Paperback: a worn vintage book cover with a title label, the board as its picture.
const paperback = {
  name: 'Paperback', blurb: 'A worn vintage book cover: title label, ornaments, a price roundel and creased edges.',
  defaults: { cover: '#e8763a', label: '#f6efe2', ink: '#2a1a12', author: 'J. Q. TYPIST', title: 'The Last Keyboard', kind: 'A NOVEL', price: '95¢', series: 'No. 104' },
  frame(a) {
    const { W, H, u } = a;
    const lab = a.wide ? { x: W * 0.08, y: H * 0.12, w: W * 0.32, h: H * 0.76 } : { x: W * 0.1, y: clockLine(a) + 10 * u, w: W * 0.8, h: H * 0.25 };
    return { lab, board: a.wide ? { x: W * 0.46, y: H * 0.16, w: W * 0.48, h: H * 0.68 } : { x: W * 0.07, y: H * 0.56, w: W * 0.86, h: H * 0.26 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { lab } } = a, serif = a.fonts.serif;
    const [cover, label, ink] = a.cols([v.cover, v.label, v.ink]);
    ctx.fillStyle = css(cover); ctx.fillRect(0, 0, W, H);
    grain(ctx, W, H, 0.12, 'multiply', 7); grain(ctx, W, H, 0.08, 'screen', 8);
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineCap = 'round';
    for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, l = range(r, 20, 120) * u, t = range(r, -0.5, 0.5); ctx.lineWidth = range(r, 1, 3) * u; line(ctx, x, y, x + Math.cos(t) * l, y + Math.sin(t) * l); }
    const sw = a.wide ? W * 0.025 : W * 0.04;
    ctx.fillStyle = linear(ctx, 0, 0, sw * 1.6, 0, [[0, [0, 0, 0], 0.35], [0.6, [0, 0, 0], 0.12], [0.62, [255, 255, 255], 0.18], [1, [255, 255, 255], 0]]); ctx.fillRect(0, 0, sw * 1.6, H);
    ctx.fillStyle = radial(ctx, W / 2, H / 2, Math.min(W, H) * 0.35, Math.hypot(W, H) * 0.6, [[0, [40, 20, 10], 0], [1, [40, 20, 10], 0.35]]); ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10 * u; ctx.shadowOffsetY = 4 * u;
    rrect(ctx, lab.x, lab.y, lab.w, lab.h, 14 * u); ctx.fillStyle = css(label); ctx.fill(); ctx.restore();
    ctx.strokeStyle = css(ink); ctx.lineWidth = 2 * u; rrect(ctx, lab.x + 14 * u, lab.y + 14 * u, lab.w - 28 * u, lab.h - 28 * u, 8 * u); ctx.stroke();
    const cx = lab.x + lab.w / 2, title = a.t('Book title', a.title || v.title), lines = wrap(ctx, title, lab.w * 0.8, a.wide ? 96 * u : 64 * u, serif, 600, 'italic');
    const ts = Math.min(a.wide ? 96 * u : 64 * u, ...lines.map((t) => fit(ctx, t, serif, lab.w * 0.84, a.wide ? 96 * u : 64 * u, 600, 'italic')));
    const blockH = 30 * u + 50 * u + lines.length * ts * 1.08 + 50 * u + 30 * u, y0 = lab.y + (lab.h - blockH) / 2;
    text(ctx, upper(a.t('Author', a.sub || v.author)), cx, y0 + 24 * u, { size: 22 * u, maxW: lab.w * 0.8, family: a.fonts.sans, weight: 600, colour: ink, align: 'center', spacing: 0.3 });
    ornament(ctx, cx, y0 + 56 * u, lab.w * 0.5, ink, u);
    lines.forEach((t, i) => text(ctx, t, cx, y0 + 80 * u + ts * 0.85 + i * ts * 1.08, { size: ts, family: serif, weight: 600, style: 'italic', colour: ink, align: 'center' }));
    const oy = y0 + 80 * u + lines.length * ts * 1.08 + 30 * u;
    ornament(ctx, cx, oy, lab.w * 0.5, ink, u);
    text(ctx, a.t('Kind', v.kind), cx, oy + 44 * u, { size: 18 * u, maxW: lab.w * 0.9, family: a.fonts.sans, weight: 600, colour: ink, align: 'center', spacing: 0.4 });
    a.boards({ contact: { alpha: 0.4, spread: 0.5, height: 0.08, colour: shade(cover, -0.7) }, shadow: { colour: shade(cover, -0.7), alpha: 0.35, blur: 20 * u, dy: 18 * u } });
    const px = W - 130 * u, py = H - 130 * u - (a.phone ? H * 0.05 : 0);
    ctx.fillStyle = css(label); circle(ctx, px, py, 70 * u); ctx.fill(); ctx.strokeStyle = css(ink); ctx.lineWidth = 2 * u; circle(ctx, px, py, 60 * u); ctx.stroke();
    text(ctx, a.t('Price', v.price), px, py + 12 * u, { size: 40 * u, maxW: 110 * u, family: serif, weight: 700, colour: ink, align: 'center' });
    text(ctx, upper(a.t('Series', v.series)), W - 60 * u, a.phone ? clockLine(a) - 20 * u : 60 * u, { size: 20 * u, family: a.fonts.sans, weight: 600, colour: label, align: 'right', spacing: 0.3 });
  },
};

// 5. Monogram: one giant ornamental initial in gold on a rich ground, the board across it.
const monogram = {
  name: 'Monogram', blurb: 'One giant gilded initial on a rich ground, flourishes round it and the board across its foot.',
  defaults: { bg: '#5a1220', gold: ['#f6dc98', '#b8863b', '#f9e7b2', '#8a5f22'], letter: 'K', est: 'EST.', collection: 'COLLECTION · NO. 01' },
  frame(a) { const { W, H } = a; return { board: a.wide ? { x: W * 0.28, y: H * 0.5, w: W * 0.44, h: H * 0.42 } : { x: W * 0.07, y: H * 0.6, w: W * 0.86, h: H * 0.2 } }; },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, serif = a.fonts.serif;
    const bg = a.cols([v.bg])[0], gold = a.cols(v.gold);
    ctx.fillStyle = radial(ctx, W / 2, H * 0.45, 0, Math.hypot(W, H) * 0.6, [[0, shade(bg, 0.18)], [1, shade(bg, -0.45)]]); ctx.fillRect(0, 0, W, H);
    grain(ctx, W, H, 0.07, 'overlay', 3);
    const L = upper(a.t('Letter', (a.title || v.letter).trim().slice(0, 1) || 'K').trim().slice(0, 1)), size = a.wide ? H * 1.05 : W * 1.05, base = a.wide ? H * 0.9 : clockLine(a) + size * 0.82;
    const gfill = linear(ctx, 0, base - size * 0.75, 0, base, [gold[0], gold[1], gold[2], gold[3]]);
    ctx.strokeStyle = css(gold[1], 0.45); ctx.lineWidth = 2 * u; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) { // flourishes
      const s = i % 2 ? 1 : -1, x0 = W / 2 + s * size * range(r, 0.3, 0.45), y0 = base - size * range(r, 0.1, 0.7), R = size * range(r, 0.12, 0.22);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + s * R, y0 - R, x0 + s * R * 1.8, y0 + R * 0.4, x0 + s * R * 0.9, y0 + R * 0.6); ctx.bezierCurveTo(x0 + s * R * 0.4, y0 + R * 0.7, x0 + s * R * 0.5, y0 + R * 0.25, x0 + s * R * 0.8, y0 + R * 0.3); ctx.stroke();
      ctx.fillStyle = css(gold[0], 0.7); circle(ctx, x0, y0, 5 * u); ctx.fill();
    }
    text(ctx, L, W / 2, base, { size, family: serif, weight: 800, colour: gfill, align: 'center', shadow: { colour: [0, 0, 0], alpha: 0.45, blur: 30 * u, y: 16 * u } });
    text(ctx, L, W / 2, base, { size, family: serif, weight: 800, colour: null, stroke: gold[3], strokeWidth: 3 * u, align: 'center' });
    a.boards({ glow: { colour: gold[0], size: 40 * u, alpha: 0.35 }, shadow: { alpha: 0.6, blur: 40 * u, dy: 26 * u } });
    const y = H - (a.phone ? H * 0.06 : 60 * u), o = { size: 18 * u, family: a.fonts.sans, weight: 600, colour: gold[0], spacing: 0.35 };
    text(ctx, a.t('Established', `${v.est} ${new Date().getFullYear()}`), 70 * u, y, o);
    text(ctx, upper(a.t('Collection', a.sub || v.collection)), W - 70 * u, y, { ...o, align: 'right' });
    ctx.fillStyle = css(gold[0], 0.6); ctx.fillRect(70 * u, y - 34 * u, W - 140 * u, 1.2 * u);
  },
};

// 6. First day cover: an airmail envelope with one big engraved stamp, a postmark and an address.
function perforated(ctx, b, rad) { // a stamp's outline: half-round bites all the way round
  const nx = Math.round(b.w / (rad * 3.1)), ny = Math.round(b.h / (rad * 3.1)), sx = b.w / nx, sy = b.h / ny;
  ctx.beginPath(); ctx.moveTo(b.x, b.y);
  for (let i = 0; i < nx; i++) { const x = b.x + (i + 0.5) * sx; ctx.lineTo(x - rad, b.y); ctx.arc(x, b.y, rad, Math.PI, 0, true); } ctx.lineTo(b.x + b.w, b.y);
  for (let i = 0; i < ny; i++) { const y = b.y + (i + 0.5) * sy; ctx.lineTo(b.x + b.w, y - rad); ctx.arc(b.x + b.w, y, rad, -Math.PI / 2, Math.PI / 2, true); } ctx.lineTo(b.x + b.w, b.y + b.h);
  for (let i = nx - 1; i >= 0; i--) { const x = b.x + (i + 0.5) * sx; ctx.lineTo(x + rad, b.y + b.h); ctx.arc(x, b.y + b.h, rad, 0, Math.PI, true); } ctx.lineTo(b.x, b.y + b.h);
  for (let i = ny - 1; i >= 0; i--) { const y = b.y + (i + 0.5) * sy; ctx.lineTo(b.x, y + rad); ctx.arc(b.x, y, rad, Math.PI / 2, -Math.PI / 2, true); } ctx.closePath();
}
function ringText(ctx, str, x, y, R, size, family, col, bottom) { // capitals round a postmark
  const w = [...str].map((ch) => measure(ctx, ch, size, family, 700) + size * 0.16), total = w.reduce((s, q) => s + q, 0), k = Math.min(1, (Math.PI * R * 0.92) / total); let t = (bottom ? Math.PI / 2 : -Math.PI / 2) + ((bottom ? 1 : -1) * total * k) / 2 / R;
  [...str].forEach((ch, i) => { const d = (w[i] * k) / R, q = t + ((bottom ? -1 : 1) * d) / 2; ctx.save(); ctx.translate(x + Math.cos(q) * R, y + Math.sin(q) * R); ctx.rotate(q + (bottom ? -Math.PI / 2 : Math.PI / 2)); text(ctx, ch, 0, 0, { size: size * k, family, weight: 700, colour: col, align: 'center', baseline: 'middle' }); ctx.restore(); t += bottom ? -d : d; });
}
const stamp = {
  name: 'First day cover', blurb: 'An airmail envelope: the board on one big perforated stamp, with a postmark, a handwritten address and striped edges.',
  defaults: { paper: '#efe3cb', stripes: ['#c8352b', '#22457a'], stamp: '#fbf4e4', sky: ['#f6c667', '#ef7d4f'], sea: ['#1f6f7a', '#2f98a0'], ink: '#2b1c16', mark: '#2a2a3c', country: 'AUSTRALASIA', value: '27c', issue: 'High Summer', address: ['To whoever', 'types the loudest,', '104 Tactile Terrace', 'Thockville'], mail: 'PAR AVION', mailSub: 'BY AIR MAIL', post: ['THOCKVILLE', 'FIRST DAY OF ISSUE'] },
  frame(a) {
    const { W, H, u } = a;
    if (a.wide) { const h = H - 250 * u, w = Math.min(h * 1.62, W * 0.56), s = { x: W - 130 * u - w, y: 116 * u, w, h }; return { s, board: { x: s.x + w * 0.09, y: s.y + h * 0.29, w: w * 0.82, h: h * 0.42 } }; }
    const y = clockLine(a) + 60 * u, s = { x: 90 * u, y, w: W - 180 * u, h: 700 * u }; return { s, board: { x: s.x + s.w * 0.08, y: s.y + s.h * 0.29, w: s.w * 0.84, h: s.h * 0.4 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { s } } = a, serif = a.fonts.serif, sans = a.fonts.sans;
    const [paper, s0, s1, st, k0, k1, e0, e1, ink, mark] = a.cols([v.paper, ...v.stripes, v.stamp, ...v.sky, ...v.sea, v.ink, v.mark]);
    paperTexture(a, paper, ink, 6);
    // airmail stripes round the edge
    const bw = 46 * u, pitch = 74 * u; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(bw, bw, W - 2 * bw, H - 2 * bw); ctx.clip('evenodd');
    for (let k = -H, i = 0; k < W + H; k += pitch, i++) { if (i % 4 === 1 || i % 4 === 3) { ctx.fillStyle = css(i % 4 === 1 ? s0 : s1, 0.9); poly(ctx, [[k, H], [k + pitch, H], [k + pitch + H * 0.6, 0], [k + H * 0.6, 0]]); ctx.fill(); } } ctx.restore();
    // the stamp
    ctx.save(); ctx.shadowColor = 'rgba(50,30,10,.45)'; ctx.shadowBlur = 16 * u; ctx.shadowOffsetX = 4 * u; ctx.shadowOffsetY = 8 * u; perforated(ctx, s, 13 * u); ctx.fillStyle = css(st); ctx.fill(); ctx.restore();
    const M = 40 * u, p = { x: s.x + M, y: s.y + M, w: s.w - 2 * M, h: s.h - 2 * M }, hz = kb.y + kb.h * 0.62, sx = p.x + p.w * 0.5;
    ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
    ctx.fillStyle = linear(ctx, 0, p.y, 0, hz, [k1, k0]); ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = css(shade(k0, 0.35), 0.4); for (let i = 0; i < 32; i += 2) { const t0 = Math.PI + (i / 32) * Math.PI, t1 = Math.PI + ((i + 1) / 32) * Math.PI, L = p.w; poly(ctx, [[sx, hz], [sx + Math.cos(t0) * L, hz + Math.sin(t0) * L], [sx + Math.cos(t1) * L, hz + Math.sin(t1) * L]]); ctx.fill(); }
    const sr = p.h * 0.4; ctx.fillStyle = css(shade(k0, 0.6)); circle(ctx, sx, hz, sr); ctx.fill();
    ctx.strokeStyle = css(k1, 0.4); ctx.lineWidth = 2 * u; for (let y = hz - sr; y < hz; y += 9 * u) { const x = Math.sqrt(Math.max(0, sr * sr - (y - hz) ** 2)); line(ctx, sx - x, y, sx + x, y); } // engraved lines
    ctx.fillStyle = linear(ctx, 0, hz, 0, p.y + p.h, [e1, e0]); ctx.fillRect(p.x, hz, p.w, p.h);
    for (let j = 0, y = hz + 10 * u; y < p.y + p.h; j++, y += (11 + j * 2.4) * u) { ctx.beginPath(); ctx.lineWidth = (1.6 + j * 0.35) * u; ctx.strokeStyle = css(shade(e1, 0.55), 0.5); const wl = (30 + j * 9) * u; for (let x = p.x - wl; x < p.x + p.w + wl; x += 6 * u) ctx.lineTo(x, y + Math.sin((x / wl) * TAU + j * 1.7) * (1.5 + j * 0.7) * u); ctx.stroke(); }
    ctx.restore(); ctx.strokeStyle = css(ink); ctx.lineWidth = 3 * u; ctx.strokeRect(p.x, p.y, p.w, p.h); ctx.lineWidth = 1.2 * u; ctx.strokeRect(p.x + 9 * u, p.y + 9 * u, p.w - 18 * u, p.h - 18 * u);
    a.boards({ shadow: { colour: shade(e0, -0.6), alpha: 0.5, blur: 18 * u, dy: 18 * u } });
    const lh = p.h * 0.17;
    text(ctx, upper(a.t('Country', a.title || v.country)), p.x + 34 * u, p.y + lh * 0.92, { size: lh * 0.72, maxW: p.w * 0.6, family: serif, weight: 800, colour: st, spacing: 0.04, shadow: { colour: ink, alpha: 0.4, blur: 3 * u, y: 3 * u } });
    text(ctx, a.t('Value', v.value), p.x + p.w - 34 * u, p.y + lh * 1.16, { size: lh * 1.12, maxW: p.w * 0.27, family: serif, weight: 900, colour: st, align: 'right', shadow: { colour: ink, alpha: 0.4, blur: 3 * u, y: 3 * u } });
    text(ctx, a.t('Issue', a.sub || v.issue), a.wide ? p.x + p.w - 34 * u : p.x + p.w / 2, p.y + p.h - 34 * u, { size: lh * 0.44, maxW: p.w * (a.wide ? 0.6 : 0.8), family: serif, style: 'italic', weight: 500, colour: st, align: a.wide ? 'right' : 'center' });
    // the postmark: a dated ring and wavy killer lines, inked over the stamp's corner
    const pr = 128 * u, pmx = a.wide ? s.x - 46 * u : s.x + 128 * u, pmy = a.wide ? s.y + s.h * 0.86 : s.y + s.h + 60 * u, [c0, c1] = v.post, d = new Date(), MON = MONTHS[d.getMonth()].slice(0, 3);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.86; ctx.translate(pmx, pmy); ctx.rotate(-0.12); ctx.strokeStyle = css(mark); ctx.lineWidth = 5 * u; circle(ctx, 0, 0, pr); ctx.stroke(); ctx.lineWidth = 3 * u; circle(ctx, 0, 0, pr * 0.64); ctx.stroke();
    ringText(ctx, upper(a.t('Postmark town', c0)), 0, 0, pr * 0.82, 25 * u, sans, mark); ringText(ctx, upper(a.t('Postmark note', c1)), 0, 0, pr * 0.82, 18 * u, sans, mark, true);
    text(ctx, a.t('Postmark day', `${d.getDate()} ${MON}`), 0, -6 * u, { size: 38 * u, maxW: pr * 1.08, family: sans, weight: 700, colour: mark, align: 'center' }); text(ctx, a.t('Postmark year', String(d.getFullYear())), 0, 34 * u, { size: 32 * u, maxW: pr, family: sans, weight: 700, colour: mark, align: 'center' });
    ctx.lineWidth = 5 * u; for (let k = -3; k <= 3; k++) { ctx.beginPath(); for (let x = 0; x <= (a.wide ? 270 : 200) * u; x += 6 * u) ctx.lineTo(pr + 14 * u + x, k * 27 * u + Math.sin(x / (22 * u)) * 7 * u); ctx.stroke(); } ctx.restore();
    // address in ink, on ruled lines, and the airmail label
    const ax = a.wide ? Math.max(130 * u, s.x - 1080 * u) : 130 * u, aw = a.wide ? s.x - ax - 110 * u : W - 260 * u, lines = a.list('Address', v.address).slice(0, 4), step = a.wide ? 92 * u : 78 * u, ay = a.wide ? 350 * u : s.y + s.h + 290 * u;
    lines.forEach((t, i) => { const y = ay + i * step, ind = a.wide ? i * 16 * u : 0; text(ctx, t, ax + ind, y, { size: a.wide ? 62 * u : 54 * u, maxW: aw - ind, family: serif, style: 'italic', weight: 400, colour: s1 }); ctx.fillStyle = css(ink, 0.35); ctx.fillRect(ax, y + 16 * u, aw, 1.6 * u); });
    const lb = a.wide ? { x: ax, y: 120 * u, w: Math.min(330 * u, aw * 0.72), h: 116 * u } : { x: W - 130 * u - 290 * u, y: s.y + s.h + 70 * u, w: 290 * u, h: 104 * u };
    ctx.save(); ctx.translate(lb.x + lb.w / 2, lb.y + lb.h / 2); ctx.rotate(a.wide ? -0.035 : 0.03); ctx.fillStyle = css(s1); ctx.shadowColor = 'rgba(40,30,10,.3)'; ctx.shadowBlur = 6 * u; ctx.shadowOffsetY = 3 * u; ctx.fillRect(-lb.w / 2, -lb.h / 2, lb.w, lb.h); ctx.shadowColor = 'transparent'; ctx.strokeStyle = css(st); ctx.lineWidth = 2.5 * u; ctx.strokeRect(-lb.w / 2 + 8 * u, -lb.h / 2 + 8 * u, lb.w - 16 * u, lb.h - 16 * u);
    text(ctx, a.t('Label', v.mail), 0, 8 * u, { size: 46 * u, maxW: lb.w - 44 * u, family: serif, weight: 800, style: 'italic', colour: st, align: 'center' }); text(ctx, a.t('Label small', v.mailSub), 0, 36 * u, { size: 17 * u, maxW: lb.w - 44 * u, family: sans, weight: 600, colour: st, align: 'center', spacing: 0.1 }); ctx.restore();
    grain(ctx, W, H, 0.06, 'multiply', 3);
  },
};

export default {
  id: 'serif', name: 'Retro serif',
  icon: '<rect width="64" height="30" fill="#e8763a"/><text x="32" y="16" font-size="15" font-weight="900" text-anchor="middle" fill="#f6efe2" font-family="Georgia, serif" font-style="italic">Aa</text><rect x="20" y="19" width="24" height="7" rx="1" fill="#2a1a12" opacity=".8"/>',
  layouts: { magazine, groovy, ad, paperback, monogram, stamp },
};
