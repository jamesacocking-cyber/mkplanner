// Scene backgrounds for cut-out keyboards, one per graphic design trend:
// Hyper individualism, Hyper bloom, Neo noir micro industrial and Digi-cute.
// Each scene draws behind the boards, asks for the boards with its own effects
// (sticker edge, glow, reflection...), then draws what sits in front of them.
// Everything is generated on the canvas from a seed, so Shuffle gives a new layout.
//
// api: { ctx, W, H, u, r (seeded random 0..1), pal (board palette, [[r,g,b]]), accent,
//        title, sub, opt(k), kb (boards' bounding box), boards(fx), blurLayer(draw, amount),
//        fonts: { sans, mono, pixel } }

const TAU = Math.PI * 2;
const css = (c, a = 1) => (typeof c === 'string' ? c : `rgba(${c.map(Math.round).join(',')},${a})`);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
function sat([r, g, b]) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const range = (r, a, b) => a + (b - a) * r();

// Strong colours from the board's own palette, for the "From my board" colour option.
function boardColours(api, n) {
  const p = [...api.pal].sort((a, b) => sat(b) - sat(a));
  const out = [api.accent, ...p.filter((c) => sat(c) > 0.25)].slice(0, n);
  while (out.length < n) out.push(mix(api.accent, out.length % 2 ? [255, 255, 255] : [0, 0, 0], 0.25 + 0.15 * out.length));
  return out;
}

// A point away from the boards, so decoration doesn't sit on top of them.
function freeSpot(api, pad = 0, tries = 40) {
  const { W, H, kb, r } = api;
  let best = null, bd = -1;
  for (let i = 0; i < tries; i++) {
    const x = range(r, -0.02, 1.02) * W, y = range(r, -0.02, 1.02) * H;
    const dx = Math.max(kb.x - pad - x, 0, x - (kb.x + kb.w + pad)), dy = Math.max(kb.y - pad - y, 0, y - (kb.y + kb.h + pad));
    const d = Math.hypot(dx, dy);
    if (H > W && y < H * 0.27 && i < tries - 1) continue; // keep the phone's lock screen clock clear
    if (d > 0) return [x, y];
    if (d > bd) { bd = d; best = [x, y]; }
  }
  return best;
}

function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
function star(ctx, x, y, r1, r2, n, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, rr = i % 2 ? r2 : r1; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
function sparkle(ctx, x, y, r) { // four-point twinkle
  ctx.beginPath(); ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.closePath();
}
function heart(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.1, y + s * 0.1, x - s * 0.5, y + s * 0.05, x - s * 0.5, y - s * 0.2);
  ctx.bezierCurveTo(x - s * 0.5, y - s * 0.45, x - s * 0.15, y - s * 0.5, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.15, y - s * 0.5, x + s * 0.5, y - s * 0.45, x + s * 0.5, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.5, y + s * 0.05, x + s * 0.1, y + s * 0.1, x, y + s * 0.35); ctx.closePath();
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)) : ctx.rect(x, y, w, h); }
function sprite(ctx, rows, x, y, px, col) { // little pixel-art bitmaps
  ctx.fillStyle = css(col);
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(x + i * px, y + j * px, px + 0.5, px + 0.5); });
}
const PIX_HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const PIX_STAR = ['..#..', '..#..', '#####', '.###.', '##.##'];
const PIX_SPARK = ['..#..', '.###.', '#####', '.###.', '..#..'];

function noisePattern(ctx, alpha, seed = 1) {
  const n = 160, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), d = x.createImageData(n, n); let s = seed * 9301 + 49297;
  for (let i = 0; i < d.data.length; i += 4) { s = (s * 9301 + 49297) % 233280; const v = (s / 233280) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = alpha * 255; }
  x.putImageData(d, 0, 0);
  return ctx.createPattern(c, 'repeat');
}

function fitText(ctx, text, font, maxW, maxH) {
  ctx.font = `${maxH}px ${font}`;
  const w = ctx.measureText(text).width;
  return w > maxW ? (maxH * maxW) / w : maxH;
}

// ---------------------------------------------------------------- Hyper bloom
function flower(ctx, x, y, R, petals, outer, inner, rot, centre) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  for (const [scale, off, colO, colI] of [[1, 0, outer, inner], [0.62, 0.5, mix(outer, [255, 255, 255], 0.25), mix(inner, [255, 255, 255], 0.35)]]) {
    const rr = R * scale, w = rr * (petals > 6 ? 0.42 : 0.6);
    const g = ctx.createRadialGradient(0, 0, rr * 0.05, 0, 0, rr);
    g.addColorStop(0, css(colI)); g.addColorStop(0.55, css(mix(colI, colO, 0.6))); g.addColorStop(1, css(colO));
    ctx.fillStyle = g;
    for (let i = 0; i < petals; i++) {
      ctx.save(); ctx.rotate(((i + off) * TAU) / petals);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(w, -rr * 0.25, w * 0.95, -rr * 0.85, 0, -rr);
      ctx.bezierCurveTo(-w * 0.95, -rr * 0.85, -w, -rr * 0.25, 0, 0);
      ctx.fill();
      ctx.strokeStyle = css([255, 255, 255], 0.18); ctx.lineWidth = Math.max(1, rr * 0.012);
      ctx.beginPath(); ctx.moveTo(0, -rr * 0.15); ctx.lineTo(0, -rr * 0.85); ctx.stroke();
      ctx.restore();
    }
  }
  const c = ctx.createRadialGradient(-R * 0.04, -R * 0.04, 0, 0, 0, R * 0.17);
  c.addColorStop(0, css(mix(centre, [255, 255, 255], 0.5))); c.addColorStop(1, css(centre));
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, TAU); ctx.fill();
  ctx.fillStyle = css(mix(centre, [80, 20, 0], 0.4));
  for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.11, Math.sin(a) * R * 0.11, R * 0.018, 0, TAU); ctx.fill(); }
  ctx.restore();
}

const BLOOM_SETS = {
  sunset: { bg: ['#2b0638', '#ff2e88', '#ff8a1f'], petals: ['#ff2e88', '#ff5e3a', '#ffb31f', '#c13cff', '#ff7ad9'], inner: '#fff1c2' },
  orchid: { bg: ['#12002e', '#6a00ff', '#ff4fd8'], petals: ['#b14dff', '#ff4fd8', '#7c5cff', '#ff9ef0', '#4d7cff'], inner: '#ffe3fb' },
  citrus: { bg: ['#003b2f', '#00b37a', '#e6ff3d'], petals: ['#ff7a1a', '#ffd23f', '#ff3d6e', '#b6ff3d', '#ff9f1c'], inner: '#fffbe0' },
};

function drawBloom(api) {
  const { ctx, W, H, u, r, opt, kb } = api;
  const set = BLOOM_SETS[opt('mood')] ?? BLOOM_SETS.sunset;
  let bg = set.bg.map(rgb), petals = set.petals.map(rgb);
  if (opt('colours') === 'board') {
    const b = boardColours(api, 5);
    petals = b; bg = [mix(b[0], [0, 0, 0], 0.8), mix(b[0], [0, 0, 0], 0.2), mix(b[1] ?? b[0], [255, 255, 255], 0.2)];
  }
  const inner = rgb(set.inner), dense = opt('amount');
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, css(bg[0])); g.addColorStop(0.55, css(bg[1])); g.addColorStop(1, css(bg[2]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const R = Math.max(W, H);
  for (let i = 0; i < 5; i++) { // bloom light pools
    const x = range(r, 0, W), y = range(r, 0, H), rad = R * range(r, 0.2, 0.45);
    const gg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    gg.addColorStop(0, css(pick(r, petals), 0.55)); gg.addColorStop(1, css(pick(r, petals), 0));
    ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
  }
  const m = Math.min(W, H);
  // far flowers, soft focus
  api.blurLayer((c) => {
    for (let i = 0; i < 5 + Math.round(dense * 6); i++) {
      const [x, y] = [range(r, -0.05, 1.05) * W, range(r, -0.05, 1.05) * H];
      flower(c, x, y, m * range(r, 0.18, 0.4), pick(r, [5, 6, 8, 12]), pick(r, petals), inner, r() * TAU, pick(r, petals));
    }
  }, 0.012);
  // near flowers, sharp, around the boards
  for (let i = 0; i < 3 + Math.round(dense * 5); i++) {
    const [x, y] = freeSpot(api, m * 0.08);
    flower(ctx, x, y, m * range(r, 0.12, 0.3), pick(r, [5, 6, 7, 10]), pick(r, petals), inner, r() * TAU, pick(r, petals));
  }
  // a light bloom behind the boards
  const cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2;
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(kb.w, kb.h) * 0.75);
  halo.addColorStop(0, 'rgba(255,245,250,.55)'); halo.addColorStop(1, 'rgba(255,245,250,0)');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);

  api.boards({ glow: { colour: [255, 240, 248], size: 60 * u, alpha: 0.9 }, shadow: { alpha: 0.35, blur: 50 * u, dy: 30 * u } });

  // out-of-focus petals and bokeh in front
  api.blurLayer((c) => {
    for (let i = 0; i < 2 + Math.round(dense * 2); i++) {
      const edge = pick(r, [[0, range(r, 0, H)], [W, range(r, 0, H)], [range(r, 0, W), 0], [range(r, 0, W), H]]);
      flower(c, edge[0], edge[1], m * range(r, 0.22, 0.38), 6, pick(r, petals), inner, r() * TAU, pick(r, petals));
    }
  }, 0.02, 0.9);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 18 + dense * 30; i++) {
    const x = r() * W, y = r() * H, rad = m * range(r, 0.004, 0.03);
    const b = ctx.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, 'rgba(255,255,255,.7)'); b.addColorStop(0.6, css(pick(r, petals), 0.35)); b.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 6 + dense * 8; i++) { const [x, y] = [kb.x + range(r, -0.1, 1.1) * kb.w, kb.y + range(r, -0.2, 1.2) * kb.h]; sparkle(ctx, x, y, m * range(r, 0.006, 0.018)); ctx.fill(); }
  ctx.restore();
  if (api.title || api.sub) {
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(80,0,60,.35)'; ctx.shadowBlur = 30 * u;
    const big = fitText(ctx, api.title, `italic 600 ${api.fonts.serif}`, W * 0.6, 130 * u);
    ctx.font = `italic 600 ${big}px ${api.fonts.serif}`;
    const y = H > W ? H * 0.9 : H - 80 * u;
    ctx.fillText(api.title, 80 * u, y - (api.sub ? 46 * u : 0));
    if (api.sub) { ctx.font = `500 ${30 * u}px ${api.fonts.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${6 * u}px`; ctx.fillText(api.sub.toUpperCase(), 84 * u, y); }
    ctx.restore();
  }
  api.bloom(0.35);
}

// ---------------------------------------------- Neo noir micro industrial
const NEON = { red: '#ff2a3d', cyan: '#00e1ff', acid: '#c8ff00', amber: '#ffaa00' };
function drawNoir(api) {
  const { ctx, W, H, u, r, opt, kb, fonts } = api;
  const neon = opt('neon') === 'board' ? api.accent : rgb(NEON[opt('neon')] ?? NEON.red);
  const dense = opt('amount'), mono = fonts.mono, m = Math.min(W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d0f13'); bg.addColorStop(0.6, '#141820'); bg.addColorStop(1, '#07080a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = noisePattern(ctx, 0.07, 3); ctx.fillRect(0, 0, W, H);

  // floor with a vanishing grid
  const horizon = Math.min(H * 0.72, kb.y + kb.h * 0.75), vx = kb.x + kb.w / 2;
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, '#1a1e26'); floor.addColorStop(1, '#090a0d');
  ctx.fillStyle = floor; ctx.fillRect(0, horizon, W, H - horizon);
  ctx.strokeStyle = css(neon, 0.13); ctx.lineWidth = Math.max(1, 1.2 * u);
  for (let i = -24; i <= 24; i++) { ctx.beginPath(); ctx.moveTo(vx + i * W * 0.012, horizon); ctx.lineTo(vx + i * W * 0.16, H); ctx.stroke(); }
  for (let k = 1; k < 12; k++) { const y = horizon + (H - horizon) * (k / 12) ** 1.8; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = css(neon, 0.55); ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(W, horizon); ctx.stroke();

  // fine drafting grid and rulers
  ctx.strokeStyle = 'rgba(255,255,255,.035)'; ctx.lineWidth = 1;
  const step = 40 * u;
  for (let x = 0; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, horizon); ctx.stroke(); }
  for (let y = 0; y < horizon; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = `${11 * u}px ${mono}`;
  for (let x = 0, i = 0; x < W; x += step / 2, i++) { const t = i % 10 === 0 ? 14 : i % 2 ? 5 : 9; ctx.fillRect(x, 24 * u, Math.max(1, u), t * u); if (i % 10 === 0) ctx.fillText(String(i * 5).padStart(3, '0'), x + 3 * u, 50 * u); }

  // spotlight from above
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const cone = ctx.createLinearGradient(0, 0, 0, kb.y + kb.h);
  cone.addColorStop(0, 'rgba(255,255,255,.12)'); cone.addColorStop(1, 'rgba(255,255,255,0.02)');
  ctx.fillStyle = cone; poly(ctx, [[vx - kb.w * 0.12, 0], [vx + kb.w * 0.12, 0], [kb.x + kb.w * 1.1, kb.y + kb.h * 1.1], [kb.x - kb.w * 0.1, kb.y + kb.h * 1.1]]); ctx.fill();
  const pool = ctx.createRadialGradient(vx, kb.y + kb.h, 0, vx, kb.y + kb.h, kb.w * 0.8);
  pool.addColorStop(0, css(neon, 0.28)); pool.addColorStop(1, css(neon, 0));
  ctx.fillStyle = pool; ctx.fillRect(0, 0, W, H);
  ctx.restore();

  if (opt('rain')) {
    ctx.strokeStyle = 'rgba(200,220,255,.06)'; ctx.lineWidth = Math.max(1, 1.2 * u);
    for (let i = 0; i < 500; i++) { const x = r() * W * 1.2, y = r() * H, l = range(r, 20, 70) * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l * 0.25, y + l); ctx.stroke(); }
  }

  api.boards({ reflection: { alpha: 0.22 }, rim: { colour: neon, size: 34 * u, alpha: 0.85 }, shadow: { alpha: 0.8, blur: 40 * u, dy: 14 * u } });

  // registration marks and frame brackets around the boards
  ctx.strokeStyle = css(neon, 0.9); ctx.lineWidth = 2 * u;
  const pad = 30 * u, L = 34 * u, bx = kb.x - pad, by = kb.y - pad, bw = kb.w + pad * 2, bh = kb.h + pad * 2;
  for (const [x, y, sx, sy] of [[bx, by, 1, 1], [bx + bw, by, -1, 1], [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2 * u;
  for (const [x, y] of [[60 * u, 90 * u], [W - 60 * u, 90 * u], [60 * u, H - 60 * u], [W - 60 * u, H - 60 * u]]) {
    ctx.beginPath(); ctx.arc(x, y, 12 * u, 0, TAU); ctx.moveTo(x - 20 * u, y); ctx.lineTo(x + 20 * u, y); ctx.moveTo(x, y - 20 * u); ctx.lineTo(x, y + 20 * u); ctx.stroke();
  }

  // micro typography: spec block, callouts, barcode, hazard tape
  const id = (n) => Array.from({ length: n }, () => '0123456789ABCDEF'[Math.floor(r() * 16)]).join('');
  const title = (api.title || 'UNIT 01').toUpperCase();
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.textBaseline = 'top';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${3 * u}px`;
  ctx.font = `600 ${26 * u}px ${mono}`; ctx.fillText(title, 100 * u, 110 * u);
  ctx.font = `${12 * u}px ${mono}`; ctx.fillStyle = 'rgba(255,255,255,.55)';
  const lines = [`REF. MKP-${id(4)}`, `SERIAL ${String(Math.floor(r() * 99999)).padStart(5, '0')}`, `BATCH ${id(2)}/${new Date().getFullYear()}`, 'SPEC SHEET 01/04', api.sub ? api.sub.toUpperCase() : 'HAND ASSEMBLED'];
  lines.forEach((t, i) => ctx.fillText(t, 100 * u, 148 * u + i * 19 * u));
  ctx.fillStyle = css(neon); ctx.fillRect(100 * u, 148 * u + lines.length * 19 * u + 8 * u, 46 * u, 4 * u);

  const tags = [api.sub ? api.sub.toUpperCase() : 'KEYCAPS / ABS DOUBLESHOT', 'SWITCH / TACTILE', `CASE / ${id(3)}-${id(2)}`, 'STAB / PLATE MOUNT', `LAYOUT / ${pick(r, ['FULL SIZE', 'TKL', '65%', 'ALICE'])}`];
  const n = 2 + Math.round(dense * 2);
  for (let i = 0; i < n; i++) {
    const bb = api.boxes[i % api.boxes.length], right = bb.x + bb.w / 2 > W / 2 ? true : i % 2 === 0;
    const ax = bb.x + bb.w * range(r, 0.35, 0.65), ay = bb.y + bb.h * range(r, 0.35, 0.65);
    const lx = right ? Math.min(W - 260 * u, kb.x + kb.w + 70 * u) : Math.max(40 * u, kb.x - 300 * u);
    const ly = clampY(kb.y + kb.h * (i / Math.max(1, n - 1)) - 20 * u, 120 * u, horizon - 40 * u);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(right ? lx - 14 * u : lx + 240 * u, ly + 8 * u); ctx.lineTo(right ? lx - 2 * u : lx + 228 * u, ly + 8 * u); ctx.stroke();
    ctx.fillStyle = css(neon); ctx.beginPath(); ctx.arc(ax, ay, 4 * u, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = `${12 * u}px ${mono}`; ctx.textAlign = right ? 'left' : 'right';
    ctx.fillText(tags[i % tags.length], right ? lx : lx + 226 * u, ly);
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillText(`0${i + 1} · ${id(6)}`, right ? lx : lx + 226 * u, ly + 16 * u);
    ctx.textAlign = 'left';
  }
  // barcode
  let x = W - 300 * u; const y = H - 150 * u;
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  while (x < W - 100 * u) { const w = pick(r, [1, 1, 2, 3]) * 2 * u; ctx.fillRect(x, y, w, 44 * u); x += w + pick(r, [1, 2, 3]) * 2 * u; }
  ctx.font = `${11 * u}px ${mono}`; ctx.fillText(`${id(4)} ${id(4)} ${id(4)}`, W - 300 * u, y + 52 * u);
  // hazard tape
  ctx.save(); const hx = 100 * u, hy = H - 120 * u, hw = 180 * u, hh = 18 * u;
  ctx.beginPath(); ctx.rect(hx, hy, hw, hh); ctx.clip(); ctx.fillStyle = '#f2c200'; ctx.fillRect(hx, hy, hw, hh);
  ctx.fillStyle = '#0d0f13'; for (let i = -2; i < 14; i++) { poly(ctx, [[hx + i * 22 * u, hy + hh], [hx + i * 22 * u + 11 * u, hy + hh], [hx + i * 22 * u + 11 * u + hh, hy], [hx + i * 22 * u + hh, hy]]); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = `${11 * u}px ${mono}`; ctx.fillText('CAUTION · HIGH CLACK', hx, hy + hh + 8 * u);
  // little status lights
  for (let i = 0; i < 3; i++) { ctx.fillStyle = i === 0 ? css(neon) : 'rgba(255,255,255,.2)'; ctx.fillRect(W - 100 * u - i * 16 * u, 110 * u, 9 * u, 9 * u); }
  // vignette and scanlines
  const v = ctx.createRadialGradient(W / 2, H / 2, m * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let yy = 0; yy < H; yy += 4 * u) ctx.fillRect(0, yy, W, Math.max(1, u));
  ctx.textBaseline = 'alphabetic'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
const clampY = (v, a, b) => Math.min(b, Math.max(a, v));

// ------------------------------------------------------- Hyper individualism
const LOUD = ['#ff3b30', '#0047ff', '#ffe600', '#00c853', '#ff4fd8', '#ff7a00'].map(rgb);
function drawIndividual(api) {
  const { ctx, W, H, u, r, opt, kb, fonts } = api;
  const dense = opt('amount'), m = Math.min(W, H);
  let cols = [...LOUD].sort(() => r() - 0.5);
  if (opt('colours') === 'board') cols = [...boardColours(api, 3), ...cols].slice(0, 6);
  const ink = [17, 17, 17], paper = [244, 239, 230];
  // colour fields
  ctx.fillStyle = css(cols[0]); ctx.fillRect(0, 0, W, H);
  const a = range(r, 0.3, 0.6), b = range(r, 0.4, 0.7);
  ctx.fillStyle = css(cols[1]); poly(ctx, [[W * a, 0], [W, 0], [W, H], [W * b, H]]); ctx.fill();
  ctx.fillStyle = css(cols[2]); poly(ctx, [[0, H * range(r, 0.6, 0.8)], [W * range(r, 0.3, 0.5), H], [0, H]]); ctx.fill();
  // pattern panels: stripes, checker, dots
  const panels = 1 + Math.round(dense * 2);
  for (let i = 0; i < panels; i++) {
    const [x, y] = freeSpot(api, 0), w = m * range(r, 0.25, 0.5), h = m * range(r, 0.2, 0.4);
    ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.2, 0.2)); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
    const kind = i % 3, c1 = pick(r, [ink, paper]), c2 = cols[3 + (i % 3)];
    ctx.fillStyle = css(c2); ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = css(c1);
    const s = 22 * u;
    if (kind === 0) for (let k = -w; k < w; k += s * 2) { poly(ctx, [[k, -h], [k + s, -h], [k + s + h * 2, h], [k + h * 2, h]]); ctx.fill(); }
    else if (kind === 1) for (let yy = -h / 2; yy < h / 2; yy += s) for (let xx = -w / 2 + (((yy + h / 2) / s) % 2) * s; xx < w / 2; xx += s * 2) ctx.fillRect(xx, yy, s, s);
    else for (let yy = -h / 2; yy < h / 2; yy += s) for (let xx = -w / 2; xx < w / 2; xx += s) { ctx.beginPath(); ctx.arc(xx + s / 2, yy + s / 2, s * 0.28, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // giant type
  const word = (api.title || 'ONE OF ONE').toUpperCase();
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(range(r, -0.12, -0.04));
  const size = fitText(ctx, word, `900 ${fonts.sans}`, W * 1.1, H * 0.42);
  ctx.font = `900 ${size}px ${fonts.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.04}px`;
  ctx.fillStyle = css(ink); ctx.fillText(word, 0, -size * 0.55);
  ctx.lineWidth = 4 * u; ctx.strokeStyle = css(paper); ctx.strokeText(word, 0, size * 0.5);
  ctx.restore();
  // torn paper notes
  for (let i = 0; i < 1 + Math.round(dense * 2); i++) {
    const [x, y] = freeSpot(api, 20 * u), w = range(r, 200, 340) * u, h = range(r, 90, 140) * u;
    ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.15, 0.15));
    ctx.fillStyle = css(paper); ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2);
    for (let k = 0; k <= 20; k++) ctx.lineTo(-w / 2 + (w * k) / 20, -h / 2 + range(r, -5, 5) * u);
    for (let k = 0; k <= 20; k++) ctx.lineTo(w / 2 - (w * k) / 20, h / 2 + range(r, -5, 5) * u);
    ctx.closePath(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10 * u; ctx.shadowOffsetY = 4 * u; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.fillStyle = css(ink); ctx.font = `600 ${18 * u}px ${fonts.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pick(r, ['NO TWO ALIKE', 'BUILT MY WAY', 'LOUD BY DESIGN', 'MY RULES', 'CUSTOM / 001', 'NOT FOR SALE']), 0, 0);
    ctx.restore();
  }
  // marker scribbles
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < 2 + Math.round(dense * 2); i++) {
    ctx.strokeStyle = css(pick(r, [ink, paper, cols[4]])); ctx.lineWidth = range(r, 8, 16) * u;
    let [x, y] = freeSpot(api, 0); ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) { const nx = x + range(r, -1, 1) * m * 0.12, ny = y + range(r, -1, 1) * m * 0.12; ctx.quadraticCurveTo(x + range(r, -1, 1) * m * 0.1, y + range(r, -1, 1) * m * 0.1, nx, ny); x = nx; y = ny; }
    ctx.stroke();
  }

  api.boards({ outline: { colour: [255, 255, 255], width: 14 * u }, hard: { colour: ink, dx: 18 * u, dy: 18 * u } });

  // starbursts, tape and an arrow
  for (let i = 0; i < 1 + Math.round(dense * 2); i++) {
    const [x, y] = i === 0 ? [kb.x + kb.w * 0.95, kb.y + kb.h * 0.05] : freeSpot(api, 30 * u), R = range(r, 70, 110) * u;
    ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.3, 0.3));
    star(ctx, 0, 0, R, R * 0.74, 14); ctx.fillStyle = css(cols[2 + (i % 3)] ?? LOUD[2]); ctx.fill(); ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); ctx.stroke();
    ctx.fillStyle = css(ink); ctx.font = `900 ${R * 0.42}px ${fonts.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pick(r, ['1/1', 'ME!', 'MINE', 'WOW', '100%']), 0, 0);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(240,228,190,.82)';
  for (const [x, y, a2] of [[kb.x + 10 * u, kb.y + 10 * u, -0.7], [kb.x + kb.w - 10 * u, kb.y + kb.h - 10 * u, -0.7]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a2); ctx.fillRect(-70 * u, -18 * u, 140 * u, 36 * u); ctx.restore();
  }
  const label = (api.sub || 'this one is mine').toUpperCase();
  const ax = kb.x + kb.w * 0.15, ay = Math.min(H - 110 * u, kb.y + kb.h + 90 * u);
  ctx.strokeStyle = css(ink); ctx.lineWidth = 6 * u;
  ctx.beginPath(); ctx.moveTo(ax - 120 * u, ay + 30 * u); ctx.quadraticCurveTo(ax - 140 * u, ay - 40 * u, ax - 20 * u, ay - 70 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax - 50 * u, ay - 90 * u); ctx.lineTo(ax - 20 * u, ay - 70 * u); ctx.lineTo(ax - 52 * u, ay - 48 * u); ctx.stroke();
  ctx.fillStyle = css(ink); ctx.font = `800 ${30 * u}px ${fonts.mono}`; ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left'; ctx.fillText(label, Math.max(40 * u, Math.min(W - 40 * u - ctx.measureText(label).width, ax - 200 * u)), ay + 70 * u);
}

// ----------------------------------------------------------------- Digi-cute
const PASTEL = ['#ffd1e8', '#cdb4ff', '#b8f2e6', '#bde0fe', '#fff3b0', '#ffc8a2'].map(rgb);
let chompImg = null;
export function preloadScenes() {
  if (chompImg) return Promise.resolve();
  return new Promise((res) => { chompImg = new Image(); chompImg.onload = res; chompImg.onerror = res; chompImg.src = 'src/img/chomp.svg'; });
}
function cuteWindow(ctx, x, y, w, h, title, bar, u, pixel) {
  const ink = [59, 43, 54];
  ctx.save();
  ctx.fillStyle = 'rgba(80,40,90,.18)'; rrect(ctx, x + 10 * u, y + 12 * u, w, h, 16 * u); ctx.fill();
  ctx.fillStyle = '#fffafd'; rrect(ctx, x, y, w, h, 16 * u); ctx.fill();
  ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); ctx.stroke();
  ctx.save(); rrect(ctx, x, y, w, 44 * u, 16 * u); ctx.clip(); ctx.fillStyle = css(bar); ctx.fillRect(x, y, w, 44 * u); ctx.restore();
  ctx.beginPath(); ctx.moveTo(x, y + 44 * u); ctx.lineTo(x + w, y + 44 * u); ctx.stroke();
  ctx.fillStyle = css(ink); ctx.font = `${20 * u}px ${pixel}`; ctx.textBaseline = 'middle'; ctx.fillText(title, x + 18 * u, y + 23 * u);
  for (let i = 0; i < 3; i++) { const bx = x + w - 30 * u - i * 30 * u; rrect(ctx, bx - 9 * u, y + 13 * u, 18 * u, 18 * u, 4 * u); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3 * u; ctx.stroke(); }
  ctx.font = `${16 * u}px ${pixel}`; ctx.fillStyle = css(ink); ctx.fillText(['x', '□', '_'][0], x + w - 35 * u, y + 23 * u);
  ctx.restore();
}
function blobFace(ctx, x, y, R, col, u) {
  const ink = '#3b2b36';
  ctx.save(); ctx.fillStyle = css(col); ctx.strokeStyle = ink; ctx.lineWidth = 4 * u;
  ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.86, 0, Math.PI, 0); ctx.lineTo(x + R, y + R); ctx.lineTo(x - R, y + R); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * R * 0.32, y - R * 0.2, R * 0.07, R * 0.1, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,120,160,.6)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * R * 0.5, y - R * 0.02, R * 0.12, R * 0.07, 0, 0, TAU); ctx.fill(); }
  ctx.beginPath(); ctx.strokeStyle = ink; ctx.lineWidth = 3 * u; ctx.arc(x - R * 0.06, y - R * 0.05, R * 0.06, 0.1, Math.PI - 0.1); ctx.arc(x + R * 0.06, y - R * 0.05, R * 0.06, 0.1, Math.PI - 0.1); ctx.stroke();
  ctx.restore();
}
function drawCute(api) {
  const { ctx, W, H, u, r, opt, kb, fonts } = api;
  const dense = opt('amount'), m = Math.min(W, H), ink = [59, 43, 54];
  let cols = PASTEL;
  if (opt('colours') === 'board') cols = boardColours(api, 6).map((c) => mix(c, [255, 255, 255], 0.6));
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, css(cols[0])); g.addColorStop(0.5, css(cols[1])); g.addColorStop(1, css(cols[3]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const pattern = opt('pattern'), s = 46 * u;
  ctx.save();
  if (pattern === 'checker') { ctx.fillStyle = 'rgba(255,255,255,.22)'; for (let y = 0, j = 0; y < H; y += s, j++) for (let x = (j % 2) * s; x < W; x += s * 2) ctx.fillRect(x, y, s, s); }
  else if (pattern === 'dots') { ctx.fillStyle = 'rgba(255,255,255,.4)'; for (let y = s / 2, j = 0; y < H; y += s, j++) for (let x = (j % 2) * s / 2; x < W; x += s) { ctx.beginPath(); ctx.arc(x, y, 5 * u, 0, TAU); ctx.fill(); } }
  else { ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2 * u; for (let x = 0; x < W; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y < H; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
  ctx.restore();
  // chrome bubbles
  for (let i = 0; i < 4 + dense * 6; i++) {
    const [x, y] = freeSpot(api, 0), R = m * range(r, 0.02, 0.07);
    const b = ctx.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.05, x, y, R);
    b.addColorStop(0, 'rgba(255,255,255,.95)'); b.addColorStop(0.35, 'rgba(255,255,255,.35)'); b.addColorStop(0.85, css(cols[(i % 4) + 1], 0.5)); b.addColorStop(1, 'rgba(255,255,255,.8)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  }
  // side windows
  const placed = [];
  const names = ['clack_clack.exe', 'my_board ♡', 'thocc.png', 'keeb_diary.txt', 'loading...'];
  for (let i = 0; i < 1 + Math.round(dense * 2); i++) {
    const w = range(r, 260, 380) * u, h = range(r, 160, 240) * u;
    let x, y;
    for (let t = 0; t < 12; t++) { // keep the little windows apart
      const [cx, cy] = freeSpot(api, Math.max(w, h) * 0.6);
      x = Math.min(W - w - 30 * u, Math.max(30 * u, cx - w / 2)); y = Math.min(H - h - 30 * u, Math.max(30 * u, cy - h / 2));
      if (!placed.some((q) => x < q.x + q.w + 20 * u && q.x < x + w + 20 * u && y < q.y + q.h + 20 * u && q.y < y + h + 20 * u)) break;
    }
    placed.push({ x, y, w, h });
    cuteWindow(ctx, x, y, w, h, names[i % names.length], cols[(i + 2) % cols.length], u, fonts.pixel);
    if (i % 2 === 0) { // progress bar
      ctx.fillStyle = css(ink); ctx.font = `${18 * u}px ${fonts.pixel}`; ctx.textBaseline = 'alphabetic';
      ctx.fillText('loading cuteness...', x + 22 * u, y + 90 * u);
      rrect(ctx, x + 22 * u, y + 108 * u, w - 44 * u, 28 * u, 8 * u); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); ctx.stroke();
      for (let k = 0; k < Math.floor((w - 60 * u) / (18 * u)); k++) { ctx.fillStyle = css(cols[0]); ctx.fillRect(x + 30 * u + k * 18 * u, y + 114 * u, 12 * u, 16 * u); }
      ctx.fillStyle = css(ink); ctx.fillText('99%', x + w - 80 * u, y + 90 * u);
    } else {
      for (let k = 0; k < 3; k++) sprite(ctx, PIX_HEART, x + 30 * u + k * 80 * u, y + 80 * u, 8 * u, [255, 110, 160]);
    }
  }
  // a big window behind the boards, the boards pop out of it
  const pw = kb.w * 0.92, ph = kb.h * 0.9;
  cuteWindow(ctx, kb.x + (kb.w - pw) / 2, kb.y + (kb.h - ph) / 2 - 20 * u, pw, ph, (api.title || 'my_board.png').toLowerCase(), cols[1], u, fonts.pixel);
  // blobs peeking from the bottom
  for (let i = 0; i < 1 + Math.round(dense * 2); i++) blobFace(ctx, range(r, 0.1, 0.9) * W, H - m * 0.04, m * range(r, 0.06, 0.09), cols[(i + 3) % cols.length], u);

  api.boards({ outline: { colour: [255, 255, 255], width: 12 * u }, shadow: { colour: [120, 80, 200], alpha: 0.45, blur: 40 * u, dy: 20 * u } });

  // mascot, speech bubble, sparkles and pixel hearts
  if (chompImg?.complete && chompImg.naturalWidth) {
    const w = Math.min(kb.w * 0.28, m * 0.3), h = (w * 250) / 300;
    ctx.drawImage(chompImg, Math.min(W - w, kb.x + kb.w - w * 0.55), Math.max(0, kb.y - h * 0.62), w, h);
  }
  const bx = kb.x - 40 * u, by = Math.max(40 * u, kb.y - 120 * u), text = api.sub || 'click clack ♡';
  ctx.font = `${26 * u}px ${fonts.pixel}`; const tw = ctx.measureText(text).width + 44 * u;
  const bxx = Math.max(20 * u, bx);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = css(ink); ctx.lineWidth = 4 * u;
  rrect(ctx, bxx, by, tw, 60 * u, 30 * u); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bxx + 50 * u, by + 58 * u); ctx.lineTo(bxx + 70 * u, by + 86 * u); ctx.lineTo(bxx + 82 * u, by + 58 * u); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillRect(bxx + 48 * u, by + 54 * u, 38 * u, 6 * u);
  ctx.fillStyle = css(ink); ctx.textBaseline = 'middle'; ctx.fillText(text, bxx + 22 * u, by + 31 * u);
  for (let i = 0; i < 10 + dense * 14; i++) {
    const k = r();
    const [x, y] = k < 0.4 && r() < 0.6 ? [kb.x + range(r, -0.08, 1.08) * kb.w, kb.y + range(r, -0.15, 1.15) * kb.h] : freeSpot(api, 10 * u);
    if (k < 0.4) { ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 14 * u; ctx.fillStyle = '#fff'; sparkle(ctx, x, y, m * range(r, 0.008, 0.022)); ctx.fill(); ctx.restore(); }
    else if (k < 0.7) sprite(ctx, pick(r, [PIX_HEART, PIX_STAR, PIX_SPARK]), x, y, range(r, 4, 8) * u, pick(r, [[255, 110, 160], [255, 255, 255], [160, 120, 255], [255, 200, 60]]));
    else { ctx.fillStyle = css([255, 130, 180]); heart(ctx, x, y, m * range(r, 0.015, 0.03)); ctx.fill(); }
  }
}

export const SCENES = {
  bloom: {
    name: 'Hyper bloom',
    draw: drawBloom,
    opts: [
      { k: 'mood', label: 'Mood', type: 'select', options: [['sunset', 'Sunset magenta'], ['orchid', 'Electric orchid'], ['citrus', 'Citrus jungle']], def: 'sunset' },
    ],
  },
  noir: {
    name: 'Neo noir micro industrial',
    draw: drawNoir,
    opts: [
      { k: 'neon', label: 'Neon', type: 'select', options: [['red', 'Signal red'], ['cyan', 'Cyan'], ['acid', 'Acid green'], ['amber', 'Amber'], ['board', 'From my board']], def: 'red' },
      { k: 'rain', label: 'Rain', type: 'check', def: true },
    ],
  },
  individual: { name: 'Hyper individualism', draw: drawIndividual, opts: [] },
  cute: {
    name: 'Digi-cute',
    draw: drawCute,
    opts: [{ k: 'pattern', label: 'Pattern', type: 'select', options: [['grid', 'Pixel grid'], ['checker', 'Checker'], ['dots', 'Polka dots']], def: 'grid' }],
  },
};
// Options every scene has, after its own.
export const SCENE_COMMON = [
  { k: 'colours', label: 'Colours', type: 'select', options: [['theme', 'Trend colours'], ['board', 'From my board']], def: 'theme' },
  { k: 'amount', label: 'Decoration', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
  { k: 'boardSize', label: 'Board size', type: 'range', min: 0.3, max: 1.6, step: 0.01, def: 1, board: true },
  { k: 'boardTilt', label: 'Board tilt', type: 'range', min: -90, max: 90, step: 1, def: 0, board: true },
  { k: 'seed', label: '', type: 'button', text: 'Shuffle the design', def: 1 },
];
export const SCENE_ICONS = {
  bloom: '<rect width="64" height="30" fill="#ff2e88"/><g fill="#ffb31f"><circle cx="12" cy="10" r="7"/><circle cx="52" cy="22" r="9"/></g><circle cx="12" cy="10" r="2.5" fill="#fff1c2"/><circle cx="52" cy="22" r="3" fill="#fff1c2"/><rect x="20" y="11" width="24" height="9" rx="1.5" fill="#eee"/>',
  noir: '<rect width="64" height="30" fill="#111419"/><path d="M0 22h64" stroke="#ff2a3d" stroke-width=".8"/><path d="M32 22L10 30M32 22l22 8M32 22v8" stroke="#ff2a3d" stroke-opacity=".4" stroke-width=".5"/><rect x="20" y="12" width="24" height="8" rx="1" fill="#555" stroke="#ff2a3d" stroke-width=".6"/><path d="M4 4h12M4 6h8" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/>',
  individual: '<rect width="64" height="30" fill="#ffe600"/><path d="M30 0h34v30H22z" fill="#0047ff"/><text x="32" y="15" font-size="11" font-weight="900" text-anchor="middle" fill="#111" font-family="sans-serif">ME!</text><rect x="20" y="16" width="24" height="9" rx="1.5" fill="#ddd" stroke="#fff" stroke-width="1.5"/>',
  cute: '<rect width="64" height="30" fill="#ffd1e8"/><rect x="14" y="5" width="36" height="22" rx="3" fill="#fffafd" stroke="#3b2b36"/><rect x="14" y="5" width="36" height="5" fill="#cdb4ff" stroke="#3b2b36"/><rect x="20" y="15" width="24" height="8" rx="1.5" fill="#ccc" stroke="#fff" stroke-width="1.2"/><path d="M6 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fff"/>',
};
