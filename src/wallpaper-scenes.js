// Scene backgrounds for cut-out keyboards, one per graphic design trend:
// Hyper individualism, Hyper bloom, Neo noir micro industrial and Digi-cute.
// Each scene draws behind the boards, asks for the boards with its own effects
// (sticker edge, glow, reflection...), then draws what sits in front of them.
// Everything is generated on the canvas from a seed, so Shuffle gives a new layout. Each style
// has five versions per monthly edition (data/wallpaper/editions/), which set its parameters.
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

function fitText(ctx, text, font, maxW, maxH) { // font may start with a style and weight: "italic 600 Georgia"
  const [, pre, fam] = font.match(/^((?:italic |\d{3} )*)(.*)$/);
  ctx.font = `${pre}${maxH}px ${fam}`;
  const w = ctx.measureText(text).width;
  return w > maxW ? (maxH * maxW) / w : maxH;
}

// ---------------------------------------------------------------- Hyper bloom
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

// Versions: each style's look comes from a version's parameters (data/wallpaper/editions/<month>.json,
// five per style, refreshed monthly). Anything a version leaves out falls back to DEFAULTS below.
// Colours in a version are hex strings; the "From my board" option swaps in the board's colours.
const hexes = (a) => a.map((c) => (typeof c === 'string' ? rgb(c) : c));

// ---------------------------------------------------------------- Hyper bloom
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
  } else { // round and daisy (daisy just uses a narrow width)
    ctx.bezierCurveTo(w, -rr * 0.25, w * 0.95, -rr * 0.85, 0, -rr);
    ctx.bezierCurveTo(-w * 0.95, -rr * 0.85, -w, -rr * 0.25, 0, 0);
  }
}
function flower(ctx, x, y, R, petals, outer, inner, rot, centre, shape = 'round', neon = null) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const layers = shape === 'daisy' ? [[1, 0, outer, inner]] : [[1, 0, outer, inner], [0.62, 0.5, mix(outer, [255, 255, 255], 0.25), mix(inner, [255, 255, 255], 0.35)]];
  for (const [scale, off, colO, colI] of layers) {
    const rr = R * scale, w = rr * (shape === 'daisy' ? 0.16 : petals > 6 ? 0.42 : 0.6);
    const g = ctx.createRadialGradient(0, 0, rr * 0.05, 0, 0, rr);
    g.addColorStop(0, css(colI)); g.addColorStop(0.55, css(mix(colI, colO, 0.6))); g.addColorStop(1, css(colO));
    for (let i = 0; i < petals; i++) {
      ctx.save(); ctx.rotate(((i + off) * TAU) / petals);
      petalPath(ctx, rr, w, shape);
      if (neon) { ctx.fillStyle = css(colO, 0.18); ctx.fill(); ctx.shadowColor = css(colO); ctx.shadowBlur = rr * 0.12; ctx.strokeStyle = css(mix(colO, [255, 255, 255], 0.3)); ctx.lineWidth = Math.max(1.5, rr * 0.025); ctx.stroke(); ctx.shadowBlur = 0; }
      else {
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = css([255, 255, 255], 0.18); ctx.lineWidth = Math.max(1, rr * 0.012);
        ctx.beginPath(); ctx.moveTo(0, -rr * 0.15); ctx.lineTo(0, -rr * 0.85); ctx.stroke();
      }
      ctx.restore();
    }
  }
  const cr = R * (shape === 'daisy' ? 0.22 : 0.16);
  const c = ctx.createRadialGradient(-R * 0.04, -R * 0.04, 0, 0, 0, cr * 1.05);
  c.addColorStop(0, css(mix(centre, [255, 255, 255], 0.5))); c.addColorStop(1, css(centre));
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, cr, 0, TAU); ctx.fill();
  ctx.fillStyle = css(mix(centre, [80, 20, 0], 0.4));
  for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14; ctx.beginPath(); ctx.arc(Math.cos(a) * cr * 0.68, Math.sin(a) * cr * 0.68, R * 0.018, 0, TAU); ctx.fill(); }
  ctx.restore();
}

const BLOOM = {
  bg: ['#2b0638', '#ff2e88', '#ff8a1f'], bgDir: 'diag', glows: 5, petals: ['#ff2e88', '#ff5e3a', '#ffb31f', '#c13cff', '#ff7ad9'],
  inner: '#fff1c2', shape: 'round', counts: [5, 6, 8, 12], layout: 'scatter', near: 5, far: 8, front: 3, size: [0.12, 0.3],
  bokeh: 1, halo: '#fff5fa', haloAlpha: 0.55, bloom: 0.35, neon: false, titleFont: 'serif', text: '#ffffff',
};
function drawBloom(api) {
  const { ctx, W, H, u, r, opt, kb } = api;
  const v = { ...BLOOM, ...api.v }, dense = opt('amount') / 0.6;
  let bg = hexes(v.bg), petals = hexes(v.petals);
  if (opt('colours') === 'board') {
    const b = boardColours(api, 5);
    petals = b; bg = [mix(b[0], [0, 0, 0], 0.8), mix(b[0], [0, 0, 0], 0.2), mix(b[1] ?? b[0], [255, 255, 255], 0.2)];
  }
  const inner = rgb(v.inner), m = Math.min(W, H), n = (k) => Math.max(0, Math.round(k * dense));
  const g = v.bgDir === 'radial' ? ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2)
    : v.bgDir === 'vertical' ? ctx.createLinearGradient(0, 0, 0, H) : ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, css(bg[0])); g.addColorStop(0.55, css(bg[1])); g.addColorStop(1, css(bg[2]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const R = Math.max(W, H);
  for (let i = 0; i < v.glows; i++) { // light pools
    const x = range(r, 0, W), y = range(r, 0, H), rad = R * range(r, 0.2, 0.45);
    const gg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    gg.addColorStop(0, css(pick(r, petals), v.neon ? 0.25 : 0.55)); gg.addColorStop(1, css(pick(r, petals), 0));
    ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
  }
  const fl = (c, x, y, size) => flower(c, x, y, size, pick(r, v.counts), pick(r, petals), inner, r() * TAU, pick(r, petals), v.shape, v.neon);
  api.blurLayer((c) => { for (let i = 0; i < n(v.far); i++) fl(c, range(r, -0.05, 1.05) * W, range(r, -0.05, 1.05) * H, m * range(r, 0.18, 0.4)); }, 0.012);
  const cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2;
  if (v.layout === 'giant') fl(ctx, cx, cy, Math.max(kb.w, kb.h) * 0.95);
  const near = n(v.near);
  for (let i = 0; i < near; i++) {
    let x, y;
    if (v.layout === 'ring') { const a = (i / near) * TAU + range(r, -0.2, 0.2); x = cx + Math.cos(a) * (kb.w * 0.62 + m * 0.1); y = cy + Math.sin(a) * (kb.h * 0.62 + m * 0.12); }
    else if (v.layout === 'cascade') { const t = i / Math.max(1, near - 1); const corner = i % 2 ? [W, H] : [0, 0]; x = corner[0] + (cx - corner[0]) * t * 0.55 + range(r, -1, 1) * m * 0.08; y = corner[1] + (cy - corner[1]) * t * 0.55 + range(r, -1, 1) * m * 0.08; }
    else if (v.layout === 'sparse') { [x, y] = [[0.08, 0.15], [0.92, 0.85], [0.9, 0.12], [0.1, 0.88]][i % 4].map((f, k) => f * (k ? H : W)); }
    else [x, y] = freeSpot(api, m * 0.08);
    const sz = v.layout === 'cascade' ? m * (v.size[1] - (v.size[1] - v.size[0]) * (i / Math.max(1, near))) : m * range(r, v.size[0], v.size[1]);
    fl(ctx, x, y, sz);
  }
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(kb.w, kb.h) * 0.75);
  halo.addColorStop(0, css(rgb(v.halo), v.haloAlpha)); halo.addColorStop(1, css(rgb(v.halo), 0));
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);

  api.boards({ glow: { colour: rgb(v.halo), size: 60 * u, alpha: v.neon ? 0.6 : 0.9 }, shadow: { alpha: 0.35, blur: 50 * u, dy: 30 * u } });

  api.blurLayer((c) => {
    for (let i = 0; i < n(v.front); i++) {
      const edge = pick(r, [[0, range(r, 0, H)], [W, range(r, 0, H)], [range(r, 0, W), 0], [range(r, 0, W), H]]);
      fl(c, edge[0], edge[1], m * range(r, 0.22, 0.38));
    }
  }, 0.02, 0.9);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < (18 + dense * 18) * v.bokeh; i++) {
    const x = r() * W, y = r() * H, rad = m * range(r, 0.004, 0.03);
    const b = ctx.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, 'rgba(255,255,255,.7)'); b.addColorStop(0.6, css(pick(r, petals), 0.35)); b.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 6 + dense * 5; i++) { const [x, y] = [kb.x + range(r, -0.1, 1.1) * kb.w, kb.y + range(r, -0.2, 1.2) * kb.h]; sparkle(ctx, x, y, m * range(r, 0.006, 0.018)); ctx.fill(); }
  ctx.restore();
  if (api.title || api.sub) {
    ctx.save(); ctx.fillStyle = v.text; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(40,0,40,.35)'; ctx.shadowBlur = 30 * u;
    const weight = v.titleFont === 'sans' ? '800' : 'italic 600', fam = v.titleFont === 'sans' ? api.fonts.sans : api.fonts.serif;
    const big = fitText(ctx, api.title, `${weight} ${fam}`, W * 0.6, 130 * u);
    ctx.font = `${weight} ${big}px ${fam}`;
    const y = H > W ? H * 0.9 : H - 80 * u;
    ctx.fillText(api.title, 80 * u, y - (api.sub ? 46 * u : 0));
    if (api.sub) { ctx.font = `500 ${30 * u}px ${api.fonts.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${6 * u}px`; ctx.fillText(api.sub.toUpperCase(), 84 * u, y); }
    ctx.restore();
  }
  api.bloom(v.bloom);
}

// ---------------------------------------------- Neo noir micro industrial
const NOIR = {
  neon: '#ff2a3d', bg: ['#0d0f13', '#141820', '#07080a'], floor: true, grid: 'drafting', rulers: true, cone: 1, coneColour: '#ffffff',
  rain: 0.5, reflection: 0.22, rim: 0.85, dims: false, specBlock: true, bigTitle: false, vertical: false, callouts: 3,
  tags: ['KEYCAPS / ABS DOUBLESHOT', 'SWITCH / TACTILE', 'CASE / {id3}-{id2}', 'STAB / PLATE MOUNT'], hazard: 1, barcode: true,
  scan: 0.12, vignette: 0.6, streetlight: false, mono: false, frame: true,
};
function drawNoir(api) {
  const { ctx, W, H, u, r, opt, kb, fonts } = api;
  const v = { ...NOIR, ...api.v };
  const neon = opt('colours') === 'board' ? api.accent : rgb(v.neon);
  const dense = opt('amount') / 0.6, mono = fonts.mono, m = Math.min(W, H);
  const bgc = hexes(v.bg);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, css(bgc[0])); bg.addColorStop(0.6, css(bgc[1])); bg.addColorStop(1, css(bgc[2]));
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = noisePattern(ctx, 0.07, 3); ctx.fillRect(0, 0, W, H);
  const id = (k) => Array.from({ length: k }, () => '0123456789ABCDEF'[Math.floor(r() * 16)]).join('');
  const fill = (t) => t.replace('{id3}', id(3)).replace('{id2}', id(2)).replace('{id4}', id(4));

  const horizon = v.floor ? Math.min(H * 0.72, kb.y + kb.h * 0.75) : H, vx = kb.x + kb.w / 2;
  if (v.floor) {
    const floor = ctx.createLinearGradient(0, horizon, 0, H);
    floor.addColorStop(0, css(mix(bgc[1], [255, 255, 255], 0.04))); floor.addColorStop(1, css(bgc[2]));
    ctx.fillStyle = floor; ctx.fillRect(0, horizon, W, H - horizon);
    ctx.strokeStyle = css(neon, 0.13); ctx.lineWidth = Math.max(1, 1.2 * u);
    for (let i = -24; i <= 24; i++) { ctx.beginPath(); ctx.moveTo(vx + i * W * 0.012, horizon); ctx.lineTo(vx + i * W * 0.16, H); ctx.stroke(); }
    for (let k = 1; k < 12; k++) { const y = horizon + (H - horizon) * (k / 12) ** 1.8; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = css(neon, 0.55); ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(W, horizon); ctx.stroke();
  }
  if (v.grid !== 'none') {
    const step = 40 * u, bp = v.grid === 'blueprint';
    for (let x = 0, i = 0; x < W; x += step, i++) { ctx.strokeStyle = bp ? css(neon, i % 5 ? 0.07 : 0.16) : 'rgba(255,255,255,.035)'; ctx.lineWidth = bp && !(i % 5) ? 1.5 : 1; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, horizon); ctx.stroke(); }
    for (let y = 0, i = 0; y < horizon; y += step, i++) { ctx.strokeStyle = bp ? css(neon, i % 5 ? 0.07 : 0.16) : 'rgba(255,255,255,.035)'; ctx.lineWidth = bp && !(i % 5) ? 1.5 : 1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }
  if (v.rulers) {
    const step = 40 * u;
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = `${11 * u}px ${mono}`;
    for (let x = 0, i = 0; x < W; x += step / 2, i++) { const t = i % 10 === 0 ? 14 : i % 2 ? 5 : 9; ctx.fillRect(x, 24 * u, Math.max(1, u), t * u); if (i % 10 === 0) ctx.fillText(String(i * 5).padStart(3, '0'), x + 3 * u, 50 * u); }
  }
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  if (v.cone > 0) {
    const cc = rgb(v.coneColour), cone = ctx.createLinearGradient(0, 0, 0, kb.y + kb.h);
    cone.addColorStop(0, css(cc, 0.12 * v.cone)); cone.addColorStop(1, css(cc, 0.02 * v.cone));
    ctx.fillStyle = cone; poly(ctx, [[vx - kb.w * 0.12, 0], [vx + kb.w * 0.12, 0], [kb.x + kb.w * 1.1, kb.y + kb.h * 1.1], [kb.x - kb.w * 0.1, kb.y + kb.h * 1.1]]); ctx.fill();
  }
  const pool = ctx.createRadialGradient(vx, kb.y + kb.h, 0, vx, kb.y + kb.h, kb.w * 0.8);
  pool.addColorStop(0, css(neon, 0.28)); pool.addColorStop(1, css(neon, 0));
  ctx.fillStyle = pool; ctx.fillRect(0, 0, W, H);
  if (v.streetlight) {
    const sx = W * 0.85, sy = -H * 0.05, sl = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * 0.6);
    sl.addColorStop(0, css(neon, 0.45)); sl.addColorStop(1, css(neon, 0)); ctx.fillStyle = sl; ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  if (v.rain > 0) {
    ctx.strokeStyle = 'rgba(200,220,255,.07)'; ctx.lineWidth = Math.max(1, 1.2 * u);
    for (let i = 0; i < 900 * v.rain; i++) { const x = r() * W * 1.2, y = r() * H, l = range(r, 20, 70) * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l * 0.25, y + l); ctx.stroke(); }
  }
  if (v.bigTitle) { // huge condensed title, mostly in shadow
    const t = (api.title || 'UNIT 01').toUpperCase();
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.textBaseline = 'alphabetic';
    const sz = fitText(ctx, t, `800 ${fonts.sans}`, W * 0.96, H * 0.4);
    ctx.font = `800 ${sz}px ${fonts.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${-sz * 0.03}px`;
    ctx.fillText(t, W * 0.02, H * 0.96); ctx.restore();
  }

  api.boards({ reflection: v.reflection ? { alpha: v.reflection } : null, rim: v.rim ? { colour: neon, size: 34 * u, alpha: v.rim } : null, shadow: { alpha: 0.8, blur: 40 * u, dy: 14 * u }, mono: v.mono });

  if (v.frame) {
    ctx.strokeStyle = css(neon, 0.9); ctx.lineWidth = 2 * u;
    const pad = 30 * u, L = 34 * u, bx = kb.x - pad, by = kb.y - pad, bw = kb.w + pad * 2, bh = kb.h + pad * 2;
    for (const [x, y, sx, sy] of [[bx, by, 1, 1], [bx + bw, by, -1, 1], [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke(); }
  }
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2 * u;
  for (const [x, y] of [[60 * u, 90 * u], [W - 60 * u, 90 * u], [60 * u, H - 60 * u], [W - 60 * u, H - 60 * u]]) { ctx.beginPath(); ctx.arc(x, y, 12 * u, 0, TAU); ctx.moveTo(x - 20 * u, y); ctx.lineTo(x + 20 * u, y); ctx.moveTo(x, y - 20 * u); ctx.lineTo(x, y + 20 * u); ctx.stroke(); }

  if (v.dims) { // dimension lines measuring the board
    const mm = (px) => (px / (kb.w || 1)) * 448; // scaled so the board reads as a full-size board
    ctx.strokeStyle = css(neon, 0.9); ctx.fillStyle = css(neon); ctx.lineWidth = 1.5 * u; ctx.font = `${13 * u}px ${mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const y0 = kb.y - 60 * u, x0 = kb.x + kb.w + 60 * u;
    ctx.beginPath(); ctx.moveTo(kb.x, y0); ctx.lineTo(kb.x + kb.w, y0); ctx.moveTo(kb.x, y0 - 10 * u); ctx.lineTo(kb.x, y0 + 10 * u); ctx.moveTo(kb.x + kb.w, y0 - 10 * u); ctx.lineTo(kb.x + kb.w, y0 + 10 * u); ctx.stroke();
    ctx.fillText(`${mm(kb.w).toFixed(1)} MM`, kb.x + kb.w / 2, y0 - 8 * u);
    ctx.beginPath(); ctx.moveTo(x0, kb.y); ctx.lineTo(x0, kb.y + kb.h); ctx.moveTo(x0 - 10 * u, kb.y); ctx.lineTo(x0 + 10 * u, kb.y); ctx.moveTo(x0 - 10 * u, kb.y + kb.h); ctx.lineTo(x0 + 10 * u, kb.y + kb.h); ctx.stroke();
    ctx.save(); ctx.translate(x0 + 22 * u, kb.y + kb.h / 2); ctx.rotate(Math.PI / 2); ctx.fillText(`${mm(kb.h).toFixed(1)} MM`, 0, 0); ctx.restore();
    ctx.textAlign = 'left';
  }
  ctx.textBaseline = 'top';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${3 * u}px`;
  const title = (api.title || 'UNIT 01').toUpperCase();
  if (v.specBlock) {
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = `600 ${26 * u}px ${mono}`; ctx.fillText(title, 100 * u, 110 * u);
    ctx.font = `${12 * u}px ${mono}`; ctx.fillStyle = 'rgba(255,255,255,.55)';
    const lines = [`REF. MKP-${id(4)}`, `SERIAL ${String(Math.floor(r() * 99999)).padStart(5, '0')}`, `BATCH ${id(2)}/${new Date().getFullYear()}`, 'SPEC SHEET 01/04', api.sub ? api.sub.toUpperCase() : 'HAND ASSEMBLED'];
    lines.forEach((t, i) => ctx.fillText(t, 100 * u, 148 * u + i * 19 * u));
    ctx.fillStyle = css(neon); ctx.fillRect(100 * u, 148 * u + lines.length * 19 * u + 8 * u, 46 * u, 4 * u);
  }
  if (v.vertical) { // a vertical strip of type down the right edge
    ctx.save(); ctx.translate(W - 70 * u, 120 * u); ctx.rotate(Math.PI / 2); ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.font = `600 ${18 * u}px ${mono}`; ctx.fillText(`${title} — ${api.sub ? api.sub.toUpperCase() : 'SPECIMEN'} — ${id(6)}`, 0, 0);
    ctx.fillStyle = css(neon); ctx.fillRect(0, 30 * u, 120 * u, 4 * u); ctx.restore();
  }
  const tags = [api.sub ? api.sub.toUpperCase() : fill(v.tags[0]), ...v.tags.slice(1).map(fill)];
  const n = Math.round(v.callouts * Math.min(1.4, dense));
  for (let i = 0; i < n; i++) {
    const bb = api.boxes[i % api.boxes.length], right = bb.x + bb.w / 2 > W / 2 ? true : i % 2 === 0;
    const ax = bb.x + bb.w * range(r, 0.35, 0.65), ay = bb.y + bb.h * range(r, 0.35, 0.65);
    const lx = right ? Math.min(W - 260 * u, kb.x + kb.w + 70 * u) : Math.max(40 * u, kb.x - 300 * u);
    const ly = Math.min(horizon - 40 * u, Math.max(120 * u, kb.y + kb.h * (i / Math.max(1, n - 1)) - 20 * u));
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(right ? lx - 14 * u : lx + 240 * u, ly + 8 * u); ctx.lineTo(right ? lx - 2 * u : lx + 228 * u, ly + 8 * u); ctx.stroke();
    ctx.fillStyle = css(neon); ctx.beginPath(); ctx.arc(ax, ay, 4 * u, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = `${12 * u}px ${mono}`; ctx.textAlign = right ? 'left' : 'right';
    ctx.fillText(tags[i % tags.length], right ? lx : lx + 226 * u, ly);
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillText(`0${i + 1} · ${id(6)}`, right ? lx : lx + 226 * u, ly + 16 * u);
    ctx.textAlign = 'left';
  }
  if (v.barcode) {
    let x = W - 300 * u; const y = H - 150 * u;
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    while (x < W - 100 * u) { const w = pick(r, [1, 1, 2, 3]) * 2 * u; ctx.fillRect(x, y, w, 44 * u); x += w + pick(r, [1, 2, 3]) * 2 * u; }
    ctx.font = `${11 * u}px ${mono}`; ctx.fillText(`${id(4)} ${id(4)} ${id(4)}`, W - 300 * u, y + 52 * u);
  }
  for (let k = 0; k < v.hazard; k++) {
    ctx.save(); const hx = 100 * u, hy = H - 120 * u - k * 60 * u, hw = 180 * u + k * 60 * u, hh = 18 * u;
    ctx.beginPath(); ctx.rect(hx, hy, hw, hh); ctx.clip(); ctx.fillStyle = k % 2 ? css(neon) : '#f2c200'; ctx.fillRect(hx, hy, hw, hh);
    ctx.fillStyle = '#0d0f13'; for (let i = -2; i < 20; i++) { poly(ctx, [[hx + i * 22 * u, hy + hh], [hx + i * 22 * u + 11 * u, hy + hh], [hx + i * 22 * u + 11 * u + hh, hy], [hx + i * 22 * u + hh, hy]]); ctx.fill(); }
    ctx.restore();
    if (k === 0) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = `${11 * u}px ${mono}`; ctx.fillText('CAUTION · HIGH CLACK', hx, hy + hh + 8 * u); }
  }
  for (let i = 0; i < 3; i++) { ctx.fillStyle = i === 0 ? css(neon) : 'rgba(255,255,255,.2)'; ctx.fillRect(W - 100 * u - i * 16 * u, 110 * u, 9 * u, 9 * u); }
  const vg = ctx.createRadialGradient(W / 2, H / 2, m * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${v.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (v.scan > 0) { ctx.fillStyle = `rgba(0,0,0,${v.scan})`; for (let yy = 0; yy < H; yy += 4 * u) ctx.fillRect(0, yy, W, Math.max(1, u)); }
  ctx.textBaseline = 'alphabetic'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

// ------------------------------------------------------- Hyper individualism
const INDIVIDUAL = {
  base: 'fields', colours: ['#ff3b30', '#0047ff', '#ffe600', '#00c853', '#ff4fd8', '#ff7a00'], ink: '#111111', paper: '#f4efe6',
  type: 'giant', word: 'ONE OF ONE', patterns: 2, notes: 2, scribbles: 3, stars: 2, stickers: 0, tape: true, arrow: true, grain: 0,
  phrases: ['NO TWO ALIKE', 'BUILT MY WAY', 'LOUD BY DESIGN', 'MY RULES', 'CUSTOM / 001', 'NOT FOR SALE'],
  starWords: ['1/1', 'ME!', 'MINE', 'WOW', '100%'], boardFx: 'both', shuffleColours: true,
};
function patternPanel(ctx, kind, w, h, s, c1, c2) {
  ctx.fillStyle = css(c2); ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = css(c1);
  if (kind === 0) for (let k = -w; k < w; k += s * 2) { poly(ctx, [[k, -h], [k + s, -h], [k + s + h * 2, h], [k + h * 2, h]]); ctx.fill(); }
  else if (kind === 1) for (let yy = -h / 2, j = 0; yy < h / 2; yy += s, j++) for (let xx = -w / 2 + (j % 2) * s; xx < w / 2; xx += s * 2) ctx.fillRect(xx, yy, s, s);
  else if (kind === 2) for (let yy = -h / 2; yy < h / 2; yy += s) for (let xx = -w / 2; xx < w / 2; xx += s) { ctx.beginPath(); ctx.arc(xx + s / 2, yy + s / 2, s * 0.28, 0, TAU); ctx.fill(); }
}
function drawIndividual(api) {
  const { ctx, W, H, u, r, opt, kb, fonts } = api;
  const v = { ...INDIVIDUAL, ...api.v }, dense = opt('amount') / 0.6, m = Math.min(W, H), n = (k) => Math.max(0, Math.round(k * dense));
  let cols = hexes(v.colours);
  if (v.shuffleColours) cols = [...cols].sort(() => r() - 0.5);
  if (opt('colours') === 'board') cols = [...boardColours(api, 3), ...cols].slice(0, 6);
  const ink = rgb(v.ink), paper = rgb(v.paper);
  // base
  if (v.base === 'paper') {
    ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = css(ink, 0.06); ctx.font = `${16 * u}px ${fonts.mono}`; ctx.textBaseline = 'top';
    for (let y = 30 * u; y < H; y += 30 * u) ctx.fillText(Array.from({ length: 30 }, () => pick(r, v.phrases)).join(' · '), -r() * 400 * u, y);
  } else if (v.base === 'solid') { ctx.fillStyle = css(cols[0]); ctx.fillRect(0, 0, W, H); }
  else if (v.base === 'gradient') { const g = ctx.createLinearGradient(0, H, W, 0); g.addColorStop(0, css(cols[0])); g.addColorStop(1, css(cols[1])); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  else if (v.base === 'quadrants') {
    const qx = W * range(r, 0.4, 0.6), qy = H * range(r, 0.4, 0.6), q = [[0, 0, qx, qy], [qx, 0, W - qx, qy], [0, qy, qx, H - qy], [qx, qy, W - qx, H - qy]];
    q.forEach(([x, y, w, h], i) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x + w / 2, y + h / 2); if (i === 3) { ctx.fillStyle = css(cols[i]); ctx.fillRect(-w / 2, -h / 2, w, h); } else patternPanel(ctx, i, w, h, 30 * u + i * 10 * u, i % 2 ? ink : paper, cols[i]); ctx.restore(); });
  } else {
    ctx.fillStyle = css(cols[0]); ctx.fillRect(0, 0, W, H);
    const a = range(r, 0.3, 0.6), b = range(r, 0.4, 0.7);
    ctx.fillStyle = css(cols[1]); poly(ctx, [[W * a, 0], [W, 0], [W, H], [W * b, H]]); ctx.fill();
    ctx.fillStyle = css(cols[2]); poly(ctx, [[0, H * range(r, 0.6, 0.8)], [W * range(r, 0.3, 0.5), H], [0, H]]); ctx.fill();
  }
  for (let i = 0; i < n(v.patterns); i++) {
    const [x, y] = freeSpot(api, 0), w = m * range(r, 0.25, 0.5), h = m * range(r, 0.2, 0.4);
    ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.2, 0.2)); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
    patternPanel(ctx, i % 3, w, h, 22 * u, pick(r, [ink, paper]), cols[3 + (i % 3)] ?? cols[i % cols.length]); ctx.restore();
  }
  // type
  const word = (api.title || v.word).toUpperCase();
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (v.type === 'giant' || v.type === 'outline') {
    ctx.translate(W / 2, H / 2); ctx.rotate(range(r, -0.12, -0.04));
    const size = fitText(ctx, word, `900 ${fonts.sans}`, W * 1.1, H * 0.42);
    ctx.font = `900 ${size}px ${fonts.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.04}px`;
    if (v.type === 'giant') { ctx.fillStyle = css(ink); ctx.fillText(word, 0, -size * 0.55); }
    else { ctx.lineWidth = 5 * u; ctx.strokeStyle = css(ink); ctx.strokeText(word, 0, -size * 0.55); }
    ctx.lineWidth = 4 * u; ctx.strokeStyle = css(paper); ctx.strokeText(word, 0, size * 0.5);
  } else if (v.type === 'stack') {
    const size = fitText(ctx, word, `900 ${fonts.sans}`, W * 0.95, H * 0.2);
    ctx.font = `900 ${size}px ${fonts.sans}`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.04}px`;
    for (let i = 0, y = size * 0.55; y < H + size; i++, y += size * 0.92) {
      if (i % 2) { ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); ctx.strokeText(word, W / 2, y); } else { ctx.fillStyle = css(i % 4 ? paper : ink); ctx.fillText(word, W / 2, y); }
    }
  } else if (v.type === 'ransom') { // cut-out magazine letters
    const letters = [...word], size = Math.min((W * 0.85) / letters.length, H * 0.3);
    let x = W / 2 - (letters.length * size * 0.92) / 2 + size / 2; const y0 = H * (H > W ? 0.2 : 0.24);
    for (const ch of letters) {
      if (ch !== ' ') {
        ctx.save(); ctx.translate(x, y0 + range(r, -0.08, 0.08) * size); ctx.rotate(range(r, -0.15, 0.15));
        const boxc = pick(r, [paper, ink, ...cols.slice(0, 4)]), fg = lum(boxc) > 0.5 ? ink : paper;
        ctx.fillStyle = css(boxc); ctx.fillRect(-size * 0.45, -size * 0.5, size * 0.9, size);
        ctx.fillStyle = css(fg); ctx.font = `${pick(r, ['900', 'italic 700', '400'])} ${size * range(r, 0.7, 0.85)}px ${pick(r, [fonts.sans, fonts.serif, fonts.mono])}`;
        ctx.fillText(ch, 0, size * 0.04); ctx.restore();
      }
      x += size * 0.92;
    }
  }
  ctx.restore();
  // torn notes
  for (let i = 0; i < n(v.notes); i++) {
    const [x, y] = freeSpot(api, 20 * u), w = range(r, 200, 340) * u, h = range(r, 90, 140) * u;
    ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.15, 0.15));
    ctx.fillStyle = css(paper); ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2);
    for (let k = 0; k <= 20; k++) ctx.lineTo(-w / 2 + (w * k) / 20, -h / 2 + range(r, -5, 5) * u);
    for (let k = 0; k <= 20; k++) ctx.lineTo(w / 2 - (w * k) / 20, h / 2 + range(r, -5, 5) * u);
    ctx.closePath(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10 * u; ctx.shadowOffsetY = 4 * u; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.fillStyle = css(ink); ctx.font = `600 ${18 * u}px ${fonts.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pick(r, v.phrases), 0, 0); ctx.restore();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < n(v.scribbles); i++) {
    ctx.strokeStyle = css(pick(r, [ink, paper, cols[4] ?? cols[0]])); ctx.lineWidth = range(r, 8, 16) * u;
    let [x, y] = freeSpot(api, 0); ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) { const nx = x + range(r, -1, 1) * m * 0.12, ny = y + range(r, -1, 1) * m * 0.12; ctx.quadraticCurveTo(x + range(r, -1, 1) * m * 0.1, y + range(r, -1, 1) * m * 0.1, nx, ny); x = nx; y = ny; }
    ctx.stroke();
  }
  const fx = {};
  if (v.boardFx !== 'hard') fx.outline = { colour: [255, 255, 255], width: 14 * u };
  if (v.boardFx !== 'sticker') fx.hard = { colour: ink, dx: 18 * u, dy: 18 * u };
  api.boards(fx);

  const sticker = (x, y, R, i) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(range(r, -0.4, 0.4));
    const c = cols[(i + 2) % cols.length], fg = lum(c) > 0.55 ? ink : paper, t = pick(r, v.starWords);
    const kind = i % 3;
    ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink);
    if (kind === 0) { star(ctx, 0, 0, R, R * 0.74, 14); ctx.fillStyle = css(c); ctx.fill(); ctx.stroke(); }
    else if (kind === 1) { ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, TAU); ctx.fillStyle = css(c); ctx.fill(); ctx.lineWidth = 6 * u; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    else { rrect(ctx, -R * 1.1, -R * 0.45, R * 2.2, R * 0.9, R * 0.45); ctx.fillStyle = css(c); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = css(fg); ctx.font = `900 ${R * (kind === 2 ? 0.4 : 0.42)}px ${fonts.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t, 0, 0); ctx.restore();
  };
  for (let i = 0; i < n(v.stars); i++) {
    const [x, y] = i === 0 ? [kb.x + kb.w * 0.95, kb.y + kb.h * 0.05] : freeSpot(api, 30 * u);
    sticker(x, y, range(r, 70, 110) * u, i * 3);
  }
  for (let i = 0; i < n(v.stickers); i++) { // sticker bomb: some overlap the board's edges
    const edge = r() < 0.35, [x, y] = edge ? [kb.x + (r() < 0.5 ? 0 : kb.w) + range(r, -30, 30) * u, kb.y + range(r, 0, 1) * kb.h] : freeSpot(api, 10 * u);
    sticker(x, y, range(r, 40, 90) * u, i);
  }
  if (v.tape) {
    ctx.fillStyle = 'rgba(240,228,190,.82)';
    for (const [x, y, a2] of [[kb.x + 10 * u, kb.y + 10 * u, -0.7], [kb.x + kb.w - 10 * u, kb.y + kb.h - 10 * u, -0.7]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a2); ctx.fillRect(-70 * u, -18 * u, 140 * u, 36 * u); ctx.restore(); }
  }
  if (v.arrow) {
    const label = (api.sub || 'this one is mine').toUpperCase();
    const ax = kb.x + kb.w * 0.15, ay = Math.min(H - 110 * u, kb.y + kb.h + 90 * u);
    ctx.strokeStyle = css(ink); ctx.lineWidth = 6 * u;
    ctx.beginPath(); ctx.moveTo(ax - 120 * u, ay + 30 * u); ctx.quadraticCurveTo(ax - 140 * u, ay - 40 * u, ax - 20 * u, ay - 70 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax - 50 * u, ay - 90 * u); ctx.lineTo(ax - 20 * u, ay - 70 * u); ctx.lineTo(ax - 52 * u, ay - 48 * u); ctx.stroke();
    ctx.fillStyle = css(ink); ctx.font = `800 ${30 * u}px ${fonts.mono}`; ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; ctx.fillText(label, Math.max(40 * u, Math.min(W - 40 * u - ctx.measureText(label).width, ax - 200 * u)), ay + 70 * u);
  }
  if (v.grain > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = noisePattern(ctx, v.grain, 9); ctx.fillRect(0, 0, W, H); ctx.restore(); }
}

// ----------------------------------------------------------------- Digi-cute
let chompImg = null;
export function preloadScenes() {
  if (chompImg) return Promise.resolve();
  return new Promise((res) => { chompImg = new Image(); chompImg.onload = res; chompImg.onerror = res; chompImg.src = 'src/img/chomp.svg'; });
}
const CUTE = {
  bg: ['#ffd1e8', '#cdb4ff', '#bde0fe'], colours: ['#ffd1e8', '#cdb4ff', '#b8f2e6', '#bde0fe', '#fff3b0', '#ffc8a2'], pattern: 'grid', patternAlpha: 0.45,
  windows: 2, mainWindow: true, bubbles: 6, holo: false, blobs: 2, crowd: false, pixelLand: false, bows: 0, stars: 0, hearts: 1, mascot: true,
  bubbleText: 'click clack ♡', windowNames: ['clack_clack.exe', 'my_board ♡', 'thocc.png', 'keeb_diary.txt'], outline: '#ffffff', shadow: '#7850c8', ink: '#3b2b36',
};
function bow(ctx, x, y, s, col, ink, u) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = css(col); ctx.strokeStyle = css(ink); ctx.lineWidth = 3.5 * u;
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(k * s * 0.9, -s * 0.7, k * s * 1.1, s * 0.6, 0, 0); ctx.fill(); ctx.stroke(); }
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(k * s * 0.45, s * 0.9); ctx.lineTo(k * s * 0.2, s * 0.85); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
}
function drawCute(api) {
  const { ctx, W, H, u, r, opt, kb, fonts } = api;
  const v = { ...CUTE, ...api.v }, dense = opt('amount') / 0.6, m = Math.min(W, H), n = (k) => Math.max(0, Math.round(k * dense));
  const ink = rgb(v.ink);
  let cols = hexes(v.colours), bg = hexes(v.bg);
  if (opt('colours') === 'board') { cols = boardColours(api, 6).map((c) => mix(c, [255, 255, 255], 0.6)); bg = [cols[0], cols[1], cols[3]]; }
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, css(bg[0])); g.addColorStop(0.5, css(bg[1])); g.addColorStop(1, css(bg[2]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (v.holo) { // iridescent sheen
    ctx.save(); ctx.globalCompositeOperation = 'soft-light';
    const h = ctx.createLinearGradient(0, H, W, 0);
    ['#ff9ad5', '#9ae6ff', '#c6ff9a', '#ffe59a', '#c69aff'].forEach((c, i, a) => h.addColorStop(i / (a.length - 1), c));
    ctx.fillStyle = h; ctx.globalAlpha = 0.8; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  const s = 46 * u, pa = v.patternAlpha;
  ctx.save();
  if (v.pattern === 'checker') { ctx.fillStyle = css(mix(bg[0], [255, 80, 150], 0.25), pa * 0.6); for (let y = 0, j = 0; y < H; y += s * 1.4, j++) for (let x = (j % 2) * s * 1.4; x < W; x += s * 2.8) ctx.fillRect(x, y, s * 1.4, s * 1.4); }
  else if (v.pattern === 'dots') { ctx.fillStyle = `rgba(255,255,255,${pa})`; for (let y = s / 2, j = 0; y < H; y += s, j++) for (let x = (j % 2) * s / 2; x < W; x += s) { ctx.beginPath(); ctx.arc(x, y, 5 * u, 0, TAU); ctx.fill(); } }
  else if (v.pattern === 'stripes') { ctx.fillStyle = `rgba(255,255,255,${pa * 0.6})`; for (let x = -H; x < W; x += s * 1.6) { poly(ctx, [[x, H], [x + s * 0.8, H], [x + s * 0.8 + H, 0], [x + H, 0]]); ctx.fill(); } }
  else if (v.pattern === 'grid') { ctx.strokeStyle = `rgba(255,255,255,${pa})`; ctx.lineWidth = 2 * u; for (let x = 0; x < W; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y < H; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
  ctx.restore();
  if (v.pixelLand) { // pixel sun, clouds and rolling hills
    const px = 12 * u;
    const sunX = W * 0.82, sunY = H * (H > W ? 0.34 : 0.22), sr = m * 0.12;
    ctx.fillStyle = '#ffe36e';
    for (let y = -sr; y <= sr; y += px) for (let x = -sr; x <= sr; x += px) if (x * x + y * y <= sr * sr) ctx.fillRect(Math.round((sunX + x) / px) * px, Math.round((sunY + y) / px) * px, px, px);
    ctx.fillStyle = css(ink); ctx.fillRect(sunX - sr * 0.35, sunY - sr * 0.15, px, px * 2); ctx.fillRect(sunX + sr * 0.3, sunY - sr * 0.15, px, px * 2);
    ctx.fillStyle = 'rgba(255,120,160,.7)'; ctx.fillRect(sunX - sr * 0.6, sunY + sr * 0.15, px * 2, px); ctx.fillRect(sunX + sr * 0.45, sunY + sr * 0.15, px * 2, px);
    for (let c = 0; c < 3 + n(2); c++) {
      const [cx, cy] = freeSpot(api, 0), w = Math.round(range(r, 10, 18)) * px;
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx, cy, w, px * 2); ctx.fillRect(cx + px * 2, cy - px, w - px * 4, px); ctx.fillRect(cx + px * 3, cy - px * 2, w - px * 7, px);
    }
    for (const [base, amp, col] of [[0.8, 0.06, cols[2]], [0.88, 0.05, mix(cols[2], [60, 140, 90], 0.3)]]) {
      ctx.fillStyle = css(col);
      for (let x = 0; x < W; x += px) { const y = H * base + Math.sin(x / (W * 0.12) + base * 9) * H * amp; ctx.fillRect(x, Math.round(y / px) * px, px, H); }
    }
  }
  for (let i = 0; i < n(v.bubbles); i++) {
    const [x, y] = freeSpot(api, 0), R = m * range(r, 0.02, 0.08);
    const b = ctx.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.05, x, y, R);
    b.addColorStop(0, 'rgba(255,255,255,.95)'); b.addColorStop(0.35, 'rgba(255,255,255,.35)'); b.addColorStop(0.85, css(cols[(i % 4) + 1], 0.5)); b.addColorStop(1, 'rgba(255,255,255,.8)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  }
  const placed = [];
  for (let i = 0; i < n(v.windows); i++) {
    const w = range(r, 260, 380) * u, h = range(r, 160, 240) * u;
    let x, y;
    for (let t = 0; t < 12; t++) {
      const [cx, cy] = freeSpot(api, Math.max(w, h) * 0.6);
      x = Math.min(W - w - 30 * u, Math.max(30 * u, cx - w / 2)); y = Math.min(H - h - 30 * u, Math.max(30 * u, cy - h / 2));
      if (!placed.some((q) => x < q.x + q.w + 20 * u && q.x < x + w + 20 * u && y < q.y + q.h + 20 * u && q.y < y + h + 20 * u)) break;
    }
    placed.push({ x, y, w, h });
    cuteWindow(ctx, x, y, w, h, v.windowNames[i % v.windowNames.length], cols[(i + 2) % cols.length], u, fonts.pixel);
    if (i % 2 === 0) {
      ctx.fillStyle = css(ink); ctx.font = `${18 * u}px ${fonts.pixel}`; ctx.textBaseline = 'alphabetic';
      ctx.fillText('loading cuteness...', x + 22 * u, y + 90 * u);
      rrect(ctx, x + 22 * u, y + 108 * u, w - 44 * u, 28 * u, 8 * u); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); ctx.stroke();
      for (let k = 0; k < Math.floor((w - 60 * u) / (18 * u)); k++) { ctx.fillStyle = css(cols[0]); ctx.fillRect(x + 30 * u + k * 18 * u, y + 114 * u, 12 * u, 16 * u); }
      ctx.fillStyle = css(ink); ctx.fillText('99%', x + w - 80 * u, y + 90 * u);
    } else for (let k = 0; k < 3; k++) sprite(ctx, PIX_HEART, x + 30 * u + k * 80 * u, y + 80 * u, 8 * u, [255, 110, 160]);
  }
  if (v.mainWindow) {
    const pw = kb.w * 0.92, ph = kb.h * 0.9;
    cuteWindow(ctx, kb.x + (kb.w - pw) / 2, kb.y + (kb.h - ph) / 2 - 20 * u, pw, ph, (api.title || 'my_board.png').toLowerCase(), cols[1], u, fonts.pixel);
  }
  if (v.crowd) { // a little crowd of blobs cheering along the bottom
    const k = Math.max(5, Math.round(W / (m * 0.16)));
    for (let i = 0; i < k; i++) blobFace(ctx, ((i + 0.5) / k) * W + range(r, -0.2, 0.2) * (W / k), H - m * range(r, 0.02, 0.07), m * range(r, 0.06, 0.09), cols[i % cols.length], u);
  } else for (let i = 0; i < n(v.blobs); i++) blobFace(ctx, range(r, 0.1, 0.9) * W, H - m * 0.04, m * range(r, 0.06, 0.09), cols[(i + 3) % cols.length], u);

  api.boards({ outline: { colour: rgb(v.outline), width: 12 * u }, shadow: { colour: rgb(v.shadow), alpha: 0.45, blur: 40 * u, dy: 20 * u } });

  for (let i = 0; i < n(v.bows); i++) {
    const [x, y] = i < 2 ? [i ? kb.x + kb.w * 0.92 : kb.x + kb.w * 0.08, i ? kb.y + kb.h * 0.9 : kb.y + kb.h * 0.1] : freeSpot(api, 20 * u);
    bow(ctx, x, y, range(r, 60, 100) * u, pick(r, [[255, 120, 170], [255, 170, 200], cols[1]]), ink, u);
  }
  for (let i = 0; i < n(v.stars); i++) { // chunky candy stars
    const [x, y] = freeSpot(api, 10 * u), R = range(r, 30, 60) * u;
    star(ctx, x, y, R, R * 0.5, 5, -Math.PI / 2 + range(r, -0.3, 0.3)); ctx.fillStyle = css(pick(r, [[255, 220, 90], cols[0], cols[3]])); ctx.fill(); ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); ctx.stroke();
  }
  if (v.mascot && chompImg?.complete && chompImg.naturalWidth) {
    const w = Math.min(kb.w * 0.28, m * 0.3), h = (w * 250) / 300;
    ctx.drawImage(chompImg, Math.min(W - w, kb.x + kb.w - w * 0.55), Math.max(0, kb.y - h * 0.62), w, h);
  }
  const text = api.sub || v.bubbleText;
  if (text) {
    const by = Math.max(40 * u, kb.y - 120 * u);
    ctx.font = `${26 * u}px ${fonts.pixel}`; const tw = ctx.measureText(text).width + 44 * u;
    const bxx = Math.max(20 * u, Math.min(W - tw - 20 * u, kb.x - 40 * u));
    ctx.fillStyle = '#fff'; ctx.strokeStyle = css(ink); ctx.lineWidth = 4 * u;
    rrect(ctx, bxx, by, tw, 60 * u, 30 * u); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bxx + 50 * u, by + 58 * u); ctx.lineTo(bxx + 70 * u, by + 86 * u); ctx.lineTo(bxx + 82 * u, by + 58 * u); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(bxx + 48 * u, by + 54 * u, 38 * u, 6 * u);
    ctx.fillStyle = css(ink); ctx.textBaseline = 'middle'; ctx.fillText(text, bxx + 22 * u, by + 31 * u);
  }
  for (let i = 0; i < (10 + dense * 8) * v.hearts; i++) {
    const k = r();
    const [x, y] = k < 0.4 && r() < 0.6 ? [kb.x + range(r, -0.08, 1.08) * kb.w, kb.y + range(r, -0.15, 1.15) * kb.h] : freeSpot(api, 10 * u);
    if (k < 0.4) { ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 14 * u; ctx.fillStyle = '#fff'; sparkle(ctx, x, y, m * range(r, 0.008, 0.022)); ctx.fill(); ctx.restore(); }
    else if (k < 0.7) sprite(ctx, pick(r, [PIX_HEART, PIX_STAR, PIX_SPARK]), x, y, range(r, 4, 8) * u, pick(r, [[255, 110, 160], [255, 255, 255], [160, 120, 255], [255, 200, 60]]));
    else { ctx.fillStyle = css([255, 130, 180]); heart(ctx, x, y, m * range(r, 0.015, 0.03)); ctx.fill(); }
  }
}

export const SCENES = {
  bloom: { name: 'Hyper bloom', draw: drawBloom, opts: [] },
  noir: { name: 'Neo noir micro industrial', draw: drawNoir, opts: [] },
  individual: { name: 'Hyper individualism', draw: drawIndividual, opts: [] },
  cute: { name: 'Digi-cute', draw: drawCute, opts: [] },
};
// Options every scene has. Board size first: it's the one people reach for most.
export const SCENE_COMMON = [
  { k: 'boardSize', label: 'Board size', type: 'range', min: 0.3, max: 2, step: 0.01, def: 1 },
  { k: 'boardTilt', label: 'Board tilt', type: 'range', min: -90, max: 90, step: 1, def: 0 },
  { k: 'colours', label: 'Colours', type: 'select', options: [['theme', 'This version'], ['board', 'From my board']], def: 'theme' },
  { k: 'amount', label: 'Decoration', type: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
  { k: 'seed', label: '', type: 'button', text: 'Shuffle the layout', def: 1 },
];
export const SCENE_ICONS = {
  bloom: '<rect width="64" height="30" fill="#ff2e88"/><g fill="#ffb31f"><circle cx="12" cy="10" r="7"/><circle cx="52" cy="22" r="9"/></g><circle cx="12" cy="10" r="2.5" fill="#fff1c2"/><circle cx="52" cy="22" r="3" fill="#fff1c2"/><rect x="20" y="11" width="24" height="9" rx="1.5" fill="#eee"/>',
  noir: '<rect width="64" height="30" fill="#111419"/><path d="M0 22h64" stroke="#ff2a3d" stroke-width=".8"/><path d="M32 22L10 30M32 22l22 8M32 22v8" stroke="#ff2a3d" stroke-opacity=".4" stroke-width=".5"/><rect x="20" y="12" width="24" height="8" rx="1" fill="#555" stroke="#ff2a3d" stroke-width=".6"/><path d="M4 4h12M4 6h8" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/>',
  individual: '<rect width="64" height="30" fill="#ffe600"/><path d="M30 0h34v30H22z" fill="#0047ff"/><text x="32" y="15" font-size="11" font-weight="900" text-anchor="middle" fill="#111" font-family="sans-serif">ME!</text><rect x="20" y="16" width="24" height="9" rx="1.5" fill="#ddd" stroke="#fff" stroke-width="1.5"/>',
  cute: '<rect width="64" height="30" fill="#ffd1e8"/><rect x="14" y="5" width="36" height="22" rx="3" fill="#fffafd" stroke="#3b2b36"/><rect x="14" y="5" width="36" height="5" fill="#cdb4ff" stroke="#3b2b36"/><rect x="20" y="15" width="24" height="8" rx="1.5" fill="#ccc" stroke="#fff" stroke-width="1.2"/><path d="M6 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fff"/>',
};
