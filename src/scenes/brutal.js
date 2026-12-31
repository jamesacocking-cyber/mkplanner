// Neo-brutalism: flat loud colour, thick black outlines, hard offset shadows and chunky UI.
import { TAU, css, rgb, mix, shade, pick, range, clamp, shuffle, poly, rrect, star, linear, text, fit, measure, circle, line, upper, clockLine, inkOn, dots, hazard, checker, wrap } from './kit.js';

// A box with a thick outline and a hard shadow.
function slab(ctx, b, fill, ink, u, o = {}) {
  const bw = (o.bw ?? 5) * u, sh = (o.sh ?? 12) * u, r = (o.r ?? 0) * u;
  if (sh) { ctx.fillStyle = css(o.shadow ?? ink); rrect(ctx, b.x + sh, b.y + sh, b.w, b.h, r); ctx.fill(); }
  rrect(ctx, b.x, b.y, b.w, b.h, r); ctx.fillStyle = css(fill); ctx.fill();
  ctx.lineWidth = bw; ctx.strokeStyle = css(ink); ctx.stroke();
}
function chip(ctx, x, y, label, fill, ink, u, family, size = 20) {
  const w = measure(ctx, label, size * u, family, 700, 'normal', 0.06) + 34 * u, h = size * 1.9 * u;
  slab(ctx, { x, y, w, h }, fill, ink, u, { bw: 3.5, sh: 4, r: h / 2 / u });
  text(ctx, label, x + w / 2, y + h / 2 + 1 * u, { size: size * u, family, weight: 700, colour: inkOn(fill, ink), align: 'center', baseline: 'middle', spacing: 0.06 });
  return w;
}
function button(ctx, b, label, fill, ink, u, family, shadow) {
  slab(ctx, b, fill, ink, u, { bw: 5, sh: 9, r: 14, shadow });
  text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 2 * u, { size: b.h * 0.38, maxW: b.w - 30 * u, family, weight: 700, colour: inkOn(fill, ink), align: 'center', baseline: 'middle' });
}
function cursor(ctx, x, y, s, ink) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fff'; ctx.strokeStyle = css(ink); ctx.lineWidth = s * 0.08; ctx.lineJoin = 'round';
  poly(ctx, [[0, 0], [0, s], [s * 0.28, s * 0.74], [s * 0.48, s * 1.12], [s * 0.64, s * 1.04], [s * 0.44, s * 0.68], [s * 0.78, s * 0.66]]); ctx.fill(); ctx.stroke(); ctx.restore();
}
function burst(ctx, x, y, R, fill, ink, u, word, family, rot = -0.2) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = css(ink); star(ctx, 6 * u, 6 * u, R, R * 0.78, 14); ctx.fill();
  star(ctx, 0, 0, R, R * 0.78, 14); ctx.fillStyle = css(fill); ctx.fill(); ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); ctx.stroke();
  text(ctx, word, 0, 2 * u, { size: fit(ctx, word, family, R * 1.3, R * 0.5, 700), family, weight: 700, colour: ink, align: 'center', baseline: 'middle' });
  ctx.restore();
}

// 1. Product card: the board as a shop listing, with chips, rating, price and a big button.
const product = {
  name: 'Product card', blurb: 'The board as a chunky shop listing: chips, rating, price tag and a big button.',
  defaults: { bg: '#fef3c7', colours: ['#a5f3fc', '#bef264', '#f9a8d4', '#fde047', '#c4b5fd'], ink: '#111111', chips: ['FULL SIZE', 'TACTILE', '● IN STOCK'], blurb2: 'Glacier colourway · 104 keys', price: 'PRICELESS', cta: 'ADD TO DESK →' },
  frame(a) {
    const { W, H, u } = a;
    const c = a.wide ? { x: W * 0.09, y: H * 0.1, w: W * 0.8, h: H * 0.76 } : { x: W * 0.06, y: clockLine(a) + 20 * u, w: W * 0.86, h: H * 0.9 - clockLine(a) - 20 * u };
    const img = a.wide ? { x: c.x, y: c.y, w: c.w * 0.56, h: c.h } : { x: c.x, y: c.y, w: c.w, h: c.h * 0.42 };
    return { c, img, board: { x: img.x + img.w * 0.07, y: img.y + img.h * 0.12, w: img.w * 0.86, h: img.h * 0.76 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, frame: { c, img } } = a, g = a.fonts.grotesk;
    const bg = a.cols([v.bg])[0], cols = a.cols(v.colours), ink = rgb(v.ink);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    dots(ctx, 0, 0, W, H, 40 * u, mix(bg, ink, 0.22), () => 0.12);
    slab(ctx, c, [255, 255, 255], ink, u, { bw: 6, sh: 18, r: 18 });
    ctx.save(); rrect(ctx, c.x, c.y, c.w, c.h, 18 * u); ctx.clip(); ctx.fillStyle = css(cols[0]); ctx.fillRect(img.x, img.y, img.w, img.h); ctx.restore();
    ctx.fillStyle = css(ink); if (a.wide) ctx.fillRect(img.x + img.w - 3 * u, img.y, 6 * u, img.h); else ctx.fillRect(img.x, img.y + img.h - 3 * u, img.w, 6 * u);
    rrect(ctx, c.x, c.y, c.w, c.h, 18 * u); ctx.lineWidth = 6 * u; ctx.strokeStyle = css(ink); ctx.stroke();
    a.boards({ hard: { colour: ink, dx: 14 * u, dy: 14 * u } });
    burst(ctx, img.x + 90 * u, img.y + 90 * u, 70 * u, cols[3], ink, u, a.t('Badge', 'NEW!'), g);
    const info = a.wide ? { x: img.x + img.w + 50 * u, y: c.y + 50 * u, w: c.w - img.w - 100 * u } : { x: c.x + 40 * u, y: img.y + img.h + 40 * u, w: c.w - 80 * u };
    let x = info.x, y = info.y;
    a.list('Chips', v.chips).forEach((t, i) => { x += chip(ctx, x, y, t, [cols[1], cols[2], [255, 255, 255]][i % 3], ink, u, g) + 14 * u; });
    y += 90 * u;
    const name = a.t('Name', a.title || 'Pangea'), ns = fit(ctx, name, g, info.w, a.wide ? 150 * u : 120 * u, 700, 'normal', -0.03);
    text(ctx, name, info.x - 4 * u, y + ns * 0.8, { size: ns, family: g, weight: 700, colour: ink, spacing: -0.03 }); y += ns * 0.95;
    text(ctx, a.t('Description', a.sub || v.blurb2), info.x, y + 30 * u, { size: 30 * u, maxW: info.w, family: g, weight: 500, colour: ink, alpha: 0.8 }); y += 70 * u;
    for (let i = 0; i < 5; i++) { ctx.fillStyle = css(cols[3]); star(ctx, info.x + 20 * u + i * 46 * u, y + 18 * u, 20 * u, 9 * u, 5); ctx.fill(); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); ctx.stroke(); }
    text(ctx, a.t('Rating', '4.9 (1,024)'), info.x + 250 * u, y + 28 * u, { size: 24 * u, maxW: info.w - 250 * u, family: g, weight: 700, colour: ink }); y += 80 * u;
    const price = a.t('Price', v.price), pw = measure(ctx, price, 64 * u, g, 700) + 30 * u;
    ctx.fillStyle = css(cols[2]); ctx.fillRect(info.x - 10 * u, y + 2 * u, pw, 62 * u);
    text(ctx, price, info.x + 5 * u, y + 56 * u, { size: 64 * u, family: g, weight: 700, colour: ink }); y += 100 * u;
    const bh = 96 * u, bwid = Math.min(info.w - bh - 30 * u, 560 * u);
    button(ctx, { x: info.x, y, w: bwid, h: bh }, a.t('Button', v.cta), cols[3], ink, u, g);
    button(ctx, { x: info.x + bwid + 26 * u, y, w: bh, h: bh }, a.t('Small button', '♡'), [255, 255, 255], ink, u, g);
    cursor(ctx, info.x + bwid * 0.78, y + bh * 0.55, 64 * u, ink);
  },
};

// 2. Website hero: a landing page with a nav bar, a huge headline, buttons and a marquee.
const hero = {
  name: 'Website hero', blurb: 'A landing page: nav bar, huge headline, buttons, the board in a block and a marquee.',
  defaults: { bg: '#f5f0e6', colours: ['#3a86ff', '#ff6b9d', '#fde047', '#bef264'], ink: '#111111', logo: 'KEEB/CO', links: ['Shop', 'Builds', 'Switches', 'Journal'], headline: ['Type', 'loud.'], para: 'Hand-built boards for people who like to be heard.', marquee: ['NEW DROP', 'FULL SIZE', 'TACTILE', 'HAND BUILT'] },
  frame(a) {
    const { W, H, u } = a;
    const blk = a.wide ? { x: W * 0.47, y: H * 0.22, w: W * 0.47, h: H * 0.56 } : { x: W * 0.07, y: H * 0.5, w: W * 0.86, h: H * 0.25 };
    return { blk, board: { x: blk.x + blk.w * 0.06, y: blk.y + blk.h * 0.1, w: blk.w * 0.88, h: blk.h * 0.8 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { blk } } = a, g = a.fonts.grotesk;
    const bg = a.cols([v.bg])[0], cols = a.cols(v.colours), ink = rgb(v.ink);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    const M = 60 * u, ny = a.phone ? clockLine(a) : 40 * u, nh = 96 * u;
    ctx.fillStyle = css(ink); ctx.fillRect(0, ny + nh, W, 5 * u);
    const logo = a.t('Logo', v.logo), lw = measure(ctx, logo, 34 * u, g, 700) + 40 * u;
    ctx.fillRect(M, ny + 18 * u, lw, nh - 36 * u);
    text(ctx, logo, M + 20 * u, ny + nh / 2 + 2 * u, { size: 34 * u, family: g, weight: 700, colour: bg, baseline: 'middle' });
    if (a.wide) {
      a.list('Menu', v.links).forEach((t, i) => text(ctx, t, M + lw + 80 * u + i * 160 * u, ny + nh / 2 + 2 * u, { size: 26 * u, family: g, weight: 500, colour: ink, baseline: 'middle' }));
      button(ctx, { x: W - M - 220 * u, y: ny + 16 * u, w: 210 * u, h: nh - 40 * u }, a.t('Sign-up button', 'Sign up'), cols[1], ink, u, g);
    } else {
      slab(ctx, { x: W - M - 70 * u, y: ny + 16 * u, w: 64 * u, h: 64 * u }, [255, 255, 255], ink, u, { bw: 4, sh: 5, r: 10 });
      ctx.fillStyle = css(ink); for (let i = 0; i < 3; i++) ctx.fillRect(W - M - 54 * u, ny + 32 * u + i * 13 * u, 32 * u, 5 * u);
    }
    slab(ctx, blk, cols[0], ink, u, { bw: 6, sh: 20, r: 20 });
    a.boards({ hard: { colour: ink, dx: 12 * u, dy: 12 * u }, outline: { colour: ink, width: 3 * u } });
    burst(ctx, blk.x + blk.w - 40 * u, blk.y + 30 * u, 74 * u, cols[2], ink, u, a.t('Badge', '★ 4.9'), g, 0.2);
    cursor(ctx, kb.x + kb.w * 0.7, kb.y + kb.h * 0.62, 70 * u, ink);
    const words = a.list('Headline', a.title ? [a.title] : v.headline);
    const hx = M, hs = a.wide ? Math.min(fit(ctx, words.join(' '), g, W * 0.4, H * 0.2, 700, 'normal', -0.04), H * 0.2) : Math.min(H * 0.07, fit(ctx, words.join(' '), g, W - 2 * M, H * 0.07, 700));
    let hy = a.wide ? H * 0.22 + hs * 0.85 : ny + nh + 50 * u + hs * 0.85;
    const lines2 = a.wide ? words : [words.join(' ')];
    lines2.forEach((t, i) => {
      const w = measure(ctx, t, hs, g, 700, 'normal', -0.04);
      if (i === lines2.length - 1) { ctx.fillStyle = css(cols[2]); ctx.fillRect(hx - 10 * u, hy - hs * 0.62, w + 20 * u, hs * 0.66); }
      text(ctx, t, hx, hy, { size: hs, family: g, weight: 700, colour: ink, spacing: -0.04 }); hy += hs * 0.95;
    });
    const base = hy - hs * 0.95 + 80 * u, pl = wrap(ctx, a.t('Paragraph', a.sub || v.para), a.wide ? W * 0.32 : W - 2 * M, 30 * u, g, 500);
    pl.forEach((t, i) => text(ctx, t, hx, base + i * 40 * u, { size: 30 * u, family: g, weight: 500, colour: ink, alpha: 0.8 }));
    const by = a.wide ? base + 40 * u + pl.length * 40 * u : blk.y + blk.h + 50 * u;
    button(ctx, { x: hx, y: by, w: 300 * u, h: 90 * u }, a.t('Main button', 'Shop now →'), ink, ink, u, g, cols[1]);
    button(ctx, { x: hx + 330 * u, y: by, w: 280 * u, h: 90 * u }, a.t('Second button', 'Learn more'), [255, 255, 255], ink, u, g);
    // marquee band
    const mh = 86 * u, my = H - mh - (a.phone ? H * 0.06 : 40 * u);
    ctx.save(); ctx.translate(W / 2, my + mh / 2); ctx.rotate(-0.02);
    ctx.fillStyle = css(ink); ctx.fillRect(-W, -mh / 2, W * 2, mh);
    const t = a.list('Ticker', v.marquee).map((s) => `${s}  ✶  `).join(''), tw = measure(ctx, t, mh * 0.42, g, 700, 'normal', 0.04);
    for (let x = -W * 0.6 - range(r, 0, tw); x < W * 0.6; x += tw) text(ctx, t, x, 3 * u, { size: mh * 0.42, family: g, weight: 700, colour: cols[2], baseline: 'middle', spacing: 0.04 });
    ctx.restore();
  },
};

// 3. Shapes playground: big flat shapes with thick outlines and hard shadows around the board.
function shape(ctx, kind, x, y, R, fill, ink, u, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const path = () => {
    if (kind === 'circle') circle(ctx, 0, 0, R);
    else if (kind === 'burst') star(ctx, 0, 0, R, R * 0.72, 12);
    else if (kind === 'half') { ctx.beginPath(); ctx.arc(0, 0, R, Math.PI, 0); ctx.closePath(); }
    else if (kind === 'tri') poly(ctx, [[0, -R], [R * 0.95, R * 0.7], [-R * 0.95, R * 0.7]]);
    else if (kind === 'pill') rrect(ctx, -R * 1.3, -R * 0.45, R * 2.6, R * 0.9, R * 0.45);
    else if (kind === 'flower') { ctx.beginPath(); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU; ctx.moveTo(Math.cos(t) * R * 0.55 + R * 0.45, Math.sin(t) * R * 0.55); ctx.arc(Math.cos(t) * R * 0.55, Math.sin(t) * R * 0.55, R * 0.45, 0, TAU); } }
    else if (kind === 'square') rrect(ctx, -R * 0.8, -R * 0.8, R * 1.6, R * 1.6, R * 0.15);
    else star(ctx, 0, 0, R, R * 0.42, 4);
  };
  ctx.fillStyle = css(ink); ctx.save(); ctx.translate(10 * u, 10 * u); path(); ctx.fill(); ctx.restore();
  path(); ctx.fillStyle = css(fill); ctx.fill(); ctx.lineWidth = 5 * u; ctx.strokeStyle = css(ink); ctx.lineJoin = 'round'; ctx.stroke();
  if (kind === 'circle' && R > 60 * u) { ctx.fillStyle = css(ink); for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.3, -R * 0.15, R * 0.07, R * 0.14, 0, 0, TAU); ctx.fill(); } ctx.lineWidth = R * 0.07; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, R * 0.05, R * 0.45, 0.4, Math.PI - 0.4); ctx.stroke(); }
  ctx.restore();
}
const shapes = {
  name: 'Shapes playground', blurb: 'Big flat shapes with thick outlines and hard shadows tumbling round the board.',
  defaults: { bg: '#fff8e7', colours: ['#fde047', '#f472b6', '#60a5fa', '#a3e635', '#fb923c', '#c4b5fd'], ink: '#111111' },
  frame(a) { const { W, H } = a; return { board: a.wide ? { x: W * 0.27, y: H * 0.26, w: W * 0.46, h: H * 0.5 } : { x: W * 0.08, y: H * 0.46, w: W * 0.84, h: H * 0.24 } }; },
  draw(a) {
    const { ctx, W, H, u, r, v } = a, m = Math.min(W, H);
    const bg = a.cols([v.bg])[0], cols = shuffle(r, a.cols(v.colours)), ink = rgb(v.ink);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = css(ink, 0.08); ctx.lineWidth = 2 * u;
    for (let x = 0; x < W; x += 60 * u) line(ctx, x, 0, x, H); for (let y = 0; y < H; y += 60 * u) line(ctx, 0, y, W, y);
    const spots = a.wide
      ? [['circle', 0.09, 0.2, 0.24], ['burst', 0.86, 0.22, 0.17], ['half', 0.78, 1.0, 0.24], ['tri', 0.15, 0.78, 0.13], ['pill', 0.5, 0.1, 0.09], ['flower', 0.95, 0.66, 0.11], ['spark', 0.32, 0.9, 0.08], ['square', 0.66, 0.84, 0.08]]
      : [['circle', 0.2, 0.36, 0.17], ['burst', 0.82, 0.33, 0.14], ['half', 0.7, 1.0, 0.22], ['tri', 0.18, 0.82, 0.12], ['flower', 0.86, 0.78, 0.1], ['spark', 0.5, 0.9, 0.06], ['pill', 0.62, 0.42, 0.06]];
    spots.forEach(([k, fx, fy, fr], i) => shape(ctx, k, fx * W, fy * H, fr * m * (a.wide ? 1 : 1.6), cols[i % cols.length], ink, u, range(r, -0.3, 0.3)));
    // a thick squiggle
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const sq = (c, w) => { ctx.strokeStyle = css(c); ctx.lineWidth = w; ctx.beginPath(); const x0 = a.wide ? W * 0.02 : W * 0.05, y0 = a.wide ? H * 0.52 : H * 0.95; for (let k = 0; k <= 60; k++) { const t = k / 60; ctx.lineTo(x0 + t * (a.wide ? W * 0.18 : W * 0.5), y0 + Math.sin(t * TAU * 2.5) * m * 0.03); } ctx.stroke(); };
    sq(ink, 34 * u); sq(cols[2], 22 * u);
    a.boards({ outline: { colour: ink, width: 5 * u }, hard: { colour: ink, dx: 16 * u, dy: 16 * u } });
    const cap = a.t('Caption', a.title);
    if (cap) text(ctx, upper(cap), W / 2, a.wide ? H * 0.95 : H * 0.42, { size: 48 * u, maxW: W * 0.7, family: a.fonts.grotesk, weight: 700, colour: ink, align: 'center' });
  },
};

// 4. Grid poster: a poster ruled into thick-bordered cells of flat colour, numbers and signs.
const gridPoster = {
  name: 'Grid poster', blurb: 'A poster ruled into thick-bordered cells: big numbers, signs, swatches and the board.',
  defaults: { colours: ['#fde047', '#f472b6', '#60a5fa', '#a3e635', '#ffffff', '#111111', '#fb923c'], ink: '#111111', number: '104', word: 'CLACK', side: 'TACTILE', para: 'Full size. Hand lubed. Doubleshot keycaps. Loud on purpose.' },
  frame(a) {
    const { W, H } = a;
    let cells;
    if (a.wide) {
      const cw = W / 6, rh = H / 3, c = (x, y, w, h, k) => ({ x: x * cw, y: y * rh, w: w * cw, h: h * rh, k });
      cells = [c(0, 0, 1, 1, 'number'), c(1, 0, 3, 2, 'board'), c(4, 0, 2, 1, 'word'), c(0, 1, 1, 2, 'side'), c(4, 1, 1, 1, 'circle'), c(5, 1, 1, 1, 'arrow'), c(1, 2, 1, 1, 'hazard'), c(2, 2, 2, 1, 'text'), c(4, 2, 2, 1, 'swatch')];
    } else {
      const top = clockLine(a), rh = (H - top) / 5, cw = W / 2, c = (x, y, w, h, k) => ({ x: x * cw, y: top + y * rh, w: w * cw, h: h * rh, k });
      cells = [{ x: 0, y: 0, w: W, h: top, k: 'plain' }, c(0, 0, 2, 2, 'board'), c(0, 2, 1, 1, 'word'), c(1, 2, 1, 1, 'circle'), c(0, 3, 1, 1, 'arrow'), c(1, 3, 1, 1, 'number'), c(0, 4, 2, 1, 'text')];
    }
    const b = cells.find((q) => q.k === 'board');
    return { cells, board: { x: b.x + b.w * 0.06, y: b.y + b.h * 0.1, w: b.w * 0.88, h: b.h * 0.8 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { cells } } = a, g = a.fonts.grotesk;
    const cols = a.cols(v.colours), ink = rgb(v.ink), lw = 7 * u;
    const order = shuffle(r, cols.filter((c) => c !== cols[5]));
    cells.forEach((c, i) => {
      const fill = c.k === 'board' ? cols[2] : c.k === 'text' ? [255, 255, 255] : c.k === 'number' ? cols[5] : order[i % order.length];
      ctx.fillStyle = css(fill); ctx.fillRect(c.x, c.y, c.w, c.h);
      const fg = inkOn(fill, ink, [255, 255, 255]), cx = c.x + c.w / 2, cy = c.y + c.h / 2, m = Math.min(c.w, c.h);
      if (c.k === 'number') text(ctx, a.t('Number', v.number), cx, cy + m * 0.04, { size: fit(ctx, a.t('Number', v.number), g, c.w * 0.84, m * 0.7, 700, 'normal', -0.05), family: g, weight: 700, colour: fg, align: 'center', baseline: 'middle', spacing: -0.05 });
      else if (c.k === 'word') text(ctx, upper(a.t('Word', a.title || v.word)), cx, cy + m * 0.04, { size: fit(ctx, upper(a.t('Word', a.title || v.word)), g, c.w * 0.88, m * 0.62, 700, 'normal', -0.03), family: g, weight: 700, colour: fg, align: 'center', baseline: 'middle', spacing: -0.03 });
      else if (c.k === 'side') text(ctx, a.t('Side word', v.side), cx, cy, { size: fit(ctx, a.t('Side word', v.side), g, c.h * 0.86, c.w * 0.62, 700), family: g, weight: 700, colour: fg, align: 'center', baseline: 'middle', rotate: -Math.PI / 2 });
      else if (c.k === 'circle') { ctx.fillStyle = css(fg); circle(ctx, cx, cy, m * 0.32); ctx.fill(); ctx.fillStyle = css(fill); circle(ctx, cx, cy, m * 0.14); ctx.fill(); }
      else if (c.k === 'arrow') { ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 4); ctx.fillStyle = css(fg); poly(ctx, [[-m * 0.34, -m * 0.09], [m * 0.08, -m * 0.09], [m * 0.08, -m * 0.24], [m * 0.36, 0], [m * 0.08, m * 0.24], [m * 0.08, m * 0.09], [-m * 0.34, m * 0.09]]); ctx.fill(); ctx.restore(); }
      else if (c.k === 'hazard') hazard(ctx, c.x, c.y, c.w, c.h, cols[0], ink, 30 * u);
      else if (c.k === 'swatch') { const sw = a.boardCols(5); sw.forEach((s, k) => { ctx.fillStyle = css(s); ctx.fillRect(c.x + (c.w / 5) * k, c.y, c.w / 5 + 1, c.h); }); text(ctx, a.t('Swatch label', 'FROM THE BOARD'), c.x + 24 * u, c.y + c.h - 24 * u, { size: 18 * u, family: g, weight: 700, colour: inkOn(sw[0], ink, [255, 255, 255]), spacing: 0.08 }); }
      else if (c.k === 'text') {
        text(ctx, upper(a.t('Heading', a.sub || 'No. 01 — Keyboard')), c.x + 30 * u, c.y + 54 * u, { size: 30 * u, maxW: c.w - 60 * u, family: g, weight: 700, colour: ink });
        wrap(ctx, a.t('Paragraph', v.para), c.w - 60 * u, 24 * u, g, 500).slice(0, 4).forEach((t, k) => text(ctx, t, c.x + 30 * u, c.y + 100 * u + k * 32 * u, { size: 24 * u, family: g, weight: 500, colour: ink, alpha: 0.85 }));
      } else if (c.k === 'board') checker(ctx, c.x, c.y, c.w, c.h, 40 * u, mix(fill, [255, 255, 255], 0.12));
    });
    a.boards({ hard: { colour: ink, dx: 14 * u, dy: 14 * u } });
    ctx.fillStyle = css(ink);
    for (const c of cells) { ctx.fillRect(c.x - lw / 2, c.y - lw / 2, c.w + lw, lw); ctx.fillRect(c.x - lw / 2, c.y - lw / 2, lw, c.h + lw); }
    ctx.fillRect(0, 0, W, lw); ctx.fillRect(0, H - lw, W, lw); ctx.fillRect(0, 0, lw, H); ctx.fillRect(W - lw, 0, lw, H);
  },
};

// 5. Ticker tape: crossing bands of loud repeated words, some behind the board, some in front.
const tape = {
  name: 'Ticker tape', blurb: 'Crossing bands of loud repeated words, some behind the board and some across it.',
  defaults: { bg: '#3a86ff', colours: ['#fde047', '#ffffff', '#f472b6', '#111111', '#a3e635'], ink: '#111111', words: ['THOCK', 'CLACK', 'TYPE LOUD', 'FULL SIZE', 'TACTILE'] },
  frame(a) { const { W, H } = a; return { board: a.wide ? { x: W * 0.26, y: H * 0.25, w: W * 0.48, h: H * 0.5 } : { x: W * 0.08, y: H * 0.46, w: W * 0.84, h: H * 0.22 } }; },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, g = a.fonts.grotesk;
    const bg = a.cols([v.bg])[0], cols = a.cols(v.colours), ink = rgb(v.ink);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    dots(ctx, 0, 0, W, H, 34 * u, mix(bg, [255, 255, 255], 0.25), () => 0.14);
    const bh = (a.wide ? 96 : 84) * u, words = a.list('Words', a.title ? [upper(a.title), ...v.words.slice(1)] : v.words);
    const band = (cx, cy, ang, fill, k) => {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      const L = Math.hypot(W, H) * 1.2;
      ctx.fillStyle = css(ink); ctx.fillRect(-L / 2 + 10 * u, -bh / 2 + 10 * u, L, bh);
      ctx.fillStyle = css(fill); ctx.fillRect(-L / 2, -bh / 2, L, bh);
      ctx.fillStyle = css(ink); ctx.fillRect(-L / 2, -bh / 2, L, 5 * u); ctx.fillRect(-L / 2, bh / 2 - 5 * u, L, 5 * u);
      const t = words.map((w, i) => `${words[(i + k) % words.length]}  ✶  `).join(''), tw = measure(ctx, t, bh * 0.52, g, 700, 'normal', 0.02);
      for (let x = -L / 2 - range(r, 0, tw); x < L / 2; x += tw) text(ctx, t, x, 3 * u, { size: bh * 0.52, family: g, weight: 700, colour: inkOn(fill, ink, [255, 255, 255]), baseline: 'middle', spacing: 0.02 });
      ctx.restore();
    };
    const back = a.wide ? [[W / 2, H * 0.2, -0.16], [W / 2, H * 0.55, 0.09], [W / 2, H * 0.86, -0.05]] : [[W / 2, H * 0.36, -0.22], [W / 2, H * 0.6, 0.18], [W / 2, H * 0.8, -0.1]];
    back.forEach(([x, y, t], i) => band(x, y, t, cols[i % cols.length], i));
    a.boards({ hard: { colour: ink, dx: 16 * u, dy: 16 * u }, outline: { colour: ink, width: 4 * u } });
    // two bands cross the board's corners
    band(kb.x, kb.y + kb.h, 0.38, cols[3], 3);
    band(kb.x + kb.w, kb.y, 0.32, cols[4] ?? cols[0], 1);
  },
};

// 6. Centre court: a tennis court from above, a chunky scoreboard and a ball on its way.
const court = {
  name: 'Centre court', blurb: 'A flat tennis court from above with thick lines, a chunky scoreboard, a bouncing ball and a shouted call.',
  defaults: { bg: '#8fe0c4', court: '#2f6bff', line: '#ffffff', ball: '#d9ff3f', colours: ['#ffde3b', '#ff7ab8', '#ff7a2f'], ink: '#111111', call: 'ACE!', headline: ['Game,', 'set,', 'thock.'], event: 'CENTRE COURT · DAY 1', players: [['THOCK', '6', '7', '40'], ['CLACK', '4', '6', '15']] },
  frame(a) {
    const { W, H, u } = a;
    if (a.wide) { const c = { x: 90 * u, y: 70 * u, w: W - 180 * u, h: H - 140 * u }; return { c, board: { x: W * 0.27, y: H * 0.14, w: W * 0.46, h: H * 0.46 } }; }
    const y = clockLine(a) + 20 * u, c = { x: 60 * u, y, w: W - 120 * u, h: H * 0.935 - y }; return { c, board: { x: W * 0.1, y: H * 0.46, w: W * 0.8, h: H * 0.19 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, kb, frame: { c } } = a, g = a.fonts.grotesk;
    const [bg, ct, ln, ball, y0, pk, or] = a.cols([v.bg, v.court, v.line, v.ball, ...v.colours]), ink = rgb(v.ink), white = [255, 255, 255];
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H); dots(ctx, 0, 0, W, H, 36 * u, mix(bg, ink, 0.3), () => 0.13);
    slab(ctx, c, ct, ink, u, { bw: 7, sh: 18 });
    // the lines, outlined in ink
    const L = [], lw = 10 * u, cx = c.x + c.w / 2, net = a.wide ? cx : kb.y + kb.h / 2;
    if (a.wide) { const m = 46 * u, t = c.h * 0.135, sv = Math.min(c.w * 0.27, 620 * u); L.push([c.x + m, c.y + m, c.x + c.w - m, c.y + m], [c.x + m, c.y + c.h - m, c.x + c.w - m, c.y + c.h - m], [c.x + m, c.y + m, c.x + m, c.y + c.h - m], [c.x + c.w - m, c.y + m, c.x + c.w - m, c.y + c.h - m], [c.x + m, c.y + m + t, c.x + c.w - m, c.y + m + t], [c.x + m, c.y + c.h - m - t, c.x + c.w - m, c.y + c.h - m - t], [cx - sv, c.y + m + t, cx - sv, c.y + c.h - m - t], [cx + sv, c.y + m + t, cx + sv, c.y + c.h - m - t], [cx - sv, c.y + c.h / 2, cx + sv, c.y + c.h / 2]); }
    else { const m = 40 * u, t = c.w * 0.12, sv = 330 * u; L.push([c.x + m, c.y + m, c.x + c.w - m, c.y + m], [c.x + m, c.y + c.h - m, c.x + c.w - m, c.y + c.h - m], [c.x + m, c.y + m, c.x + m, c.y + c.h - m], [c.x + c.w - m, c.y + m, c.x + c.w - m, c.y + c.h - m], [c.x + m + t, c.y + m, c.x + m + t, c.y + c.h - m], [c.x + c.w - m - t, c.y + m, c.x + c.w - m - t, c.y + c.h - m], [c.x + m + t, net - sv, c.x + c.w - m - t, net - sv], [c.x + m + t, net + sv, c.x + c.w - m - t, net + sv], [cx, net - sv, cx, net + sv]); }
    ctx.lineCap = 'square'; for (const [w, col] of [[lw + 7 * u, ink], [lw, ln]]) { ctx.lineWidth = w; ctx.strokeStyle = css(col); L.forEach((q) => line(ctx, ...q)); }
    // the net: a checked strip with posts
    const nw = 54 * u, N = a.wide ? { x: net - nw / 2, y: c.y - 34 * u, w: nw, h: c.h + 68 * u } : { x: c.x - 30 * u, y: net - nw / 2, w: c.w + 60 * u, h: nw };
    ctx.fillStyle = css(ink); ctx.fillRect(N.x + 14 * u, N.y + 14 * u, N.w, N.h); ctx.fillStyle = css(white); ctx.fillRect(N.x, N.y, N.w, N.h); checker(ctx, N.x, N.y, N.w, N.h, nw / 4, ink); ctx.lineWidth = 6 * u; ctx.strokeStyle = css(ink); ctx.strokeRect(N.x, N.y, N.w, N.h);
    // the ball's path, dashed, then the ball
    const hit = a.wide ? [c.x + c.w * 0.92, c.y + c.h * 0.32] : [c.x + c.w * 0.8, c.y + 300 * u], from = a.wide ? [c.x + c.w * 0.06, c.y + c.h * 0.3] : [c.x + c.w * 0.16, c.y + c.h * 0.6], R = 62 * u;
    const mid = a.wide ? [cx, c.y - H * 0.24] : [c.x + c.w * 0.1, c.y + 120 * u];
    ctx.setLineDash([26 * u, 20 * u]); ctx.lineCap = 'butt'; for (const [w, col] of [[15 * u, ink], [8 * u, ball]]) { ctx.lineWidth = w; ctx.strokeStyle = css(col); ctx.beginPath(); ctx.moveTo(...from); ctx.quadraticCurveTo(...mid, hit[0], hit[1]); ctx.stroke(); } ctx.setLineDash([]);
    a.boards({ hard: { colour: ink, dx: 18 * u, dy: 18 * u }, outline: { colour: ink, width: 5 * u } });
    ctx.fillStyle = css(ink); circle(ctx, hit[0] + 12 * u, hit[1] + 14 * u, R); ctx.fill(); ctx.fillStyle = css(ball); circle(ctx, ...hit, R); ctx.fill(); ctx.lineWidth = 6 * u; ctx.strokeStyle = css(ink); ctx.stroke();
    ctx.save(); circle(ctx, ...hit, R - 3 * u); ctx.clip(); for (const [w, col] of [[14 * u, ink], [7 * u, white]]) { ctx.lineWidth = w; ctx.strokeStyle = css(col); for (const s of [-1, 1]) { circle(ctx, hit[0] + s * R * 1.25, hit[1] - s * R * 0.35, R * 0.95); ctx.stroke(); } } ctx.restore();
    const call = a.t('Call', v.call); burst(ctx, a.wide ? hit[0] - 165 * u : hit[0] - 210 * u, a.wide ? hit[1] - 120 * u : hit[1] - 80 * u, 112 * u, y0, ink, u, call, g, -0.16);
    // the scoreboard
    const P = v.players, rh = 82 * u, sw = a.wide ? 660 * u : W - 200 * u, S = { x: a.wide ? 150 * u : 100 * u, y: a.wide ? H - 128 * u - 2 * rh - 56 * u : kb.y + kb.h + 80 * u, w: sw, h: 2 * rh + 56 * u };
    slab(ctx, S, white, ink, u, { bw: 6, sh: 13 }); ctx.fillStyle = css(ink); ctx.fillRect(S.x, S.y, S.w, 56 * u);
    text(ctx, upper(a.t('Event', a.sub || v.event)), S.x + 24 * u, S.y + 30 * u, { size: 24 * u, maxW: S.w - 48 * u, family: g, weight: 700, colour: y0, baseline: 'middle', spacing: 0.06 });
    const cw = 100 * u;
    P.forEach((row, i) => {
      const y = S.y + 56 * u + i * rh, x1 = S.x + S.w; if (i) { ctx.fillStyle = css(ink); ctx.fillRect(S.x, y - 3 * u, S.w, 6 * u); }
      ctx.fillStyle = css(i ? pk : y0); ctx.fillRect(x1 - cw, y + (i ? 3 * u : 0), cw - 3 * u, rh - 3 * u);
      if (!i) { ctx.fillStyle = css(ball); circle(ctx, S.x + 36 * u, y + rh / 2, 13 * u); ctx.fill(); ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); ctx.stroke(); }
      text(ctx, upper(a.t(`Player ${i + 1}`, i === 0 && a.title ? a.title : row[0])), S.x + 66 * u, y + rh / 2 + 3 * u, { size: 46 * u, maxW: S.w - 3 * cw - 84 * u, family: g, weight: 700, colour: ink, baseline: 'middle' });
      const lab = ['set 1', 'set 2', 'points']; row.slice(1, 4).forEach((n, k) => { const bx = x1 - (3 - k) * cw; ctx.fillStyle = css(ink); ctx.fillRect(bx - 3 * u, y, 6 * u, rh); text(ctx, a.t(`Player ${i + 1} ${lab[k]}`, n), bx + cw / 2, y + rh / 2 + 3 * u, { size: 50 * u, maxW: cw - 18 * u, family: g, weight: 700, colour: ink, align: 'center', baseline: 'middle' }); });
    });
    // the headline, each line on its own label
    const words = a.list('Headline', v.headline).slice(0, 3), long = a.wide;
    const hs = long ? 112 * u : 92 * u, full = words.join(' '), maxW = long ? Math.min(W - S.x - S.w - 250 * u, 900 * u) : W - 220 * u, size = Math.min(hs, fit(ctx, full, g, maxW, hs, 700, 'normal', -0.03)), fw = measure(ctx, full, size, g, 700, 'normal', -0.03);
    const hb = { w: fw + 60 * u, h: size * 1.24 }; hb.x = long ? W - 150 * u - hb.w : (W - hb.w) / 2; hb.y = long ? H - 128 * u - hb.h : Math.min(S.y + S.h + 62 * u, c.y + c.h - hb.h - 50 * u);
    if (!full.trim()) return;
    slab(ctx, hb, or, ink, u, { bw: 6, sh: 13 }); text(ctx, full, hb.x + 30 * u, hb.y + hb.h / 2 + size * 0.04, { size, family: g, weight: 700, colour: ink, baseline: 'middle', spacing: -0.03 });
  },
};

export default {
  id: 'brutal', name: 'Neo-brutalism',
  icon: '<rect width="64" height="30" fill="#fde047"/><rect x="16" y="7" width="32" height="16" fill="#111"/><rect x="13" y="4" width="32" height="16" fill="#60a5fa" stroke="#111" stroke-width="1.5"/><circle cx="53" cy="8" r="5" fill="#f472b6" stroke="#111" stroke-width="1.2"/>',
  layouts: { product, hero, shapes, grid: gridPoster, tape, court },
};
