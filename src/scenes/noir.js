// Neo noir micro industrial: dark, technical, cinematic; tiny type, labels, grids and hard light.
import { TAU, css, rgb, mix, shade, pick, range, clamp, poly, rrect, linear, radial, glow, grain, noise, scanlines, vignette, text, fit, grid, hazard, barcode, line, circle, ids, upper, clockLine, wrap, measure } from './kit.js';

const month = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
function brackets(ctx, b, L, col, width) {
  ctx.strokeStyle = css(col); ctx.lineWidth = width;
  for (const [x, y, sx, sy] of [[b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1], [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke();
  }
}
function arrowHead(ctx, x, y, ang, s) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(ang - 0.35) * s, y - Math.sin(ang - 0.35) * s); ctx.lineTo(x - Math.cos(ang + 0.35) * s, y - Math.sin(ang + 0.35) * s); ctx.closePath(); ctx.fill(); }
function dimension(ctx, x0, y0, x1, y1, label, o) { // a dimension line with arrowheads and its measurement
  const { u, col, font } = o, ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = css(col); ctx.fillStyle = css(col); ctx.lineWidth = 1.4 * u;
  line(ctx, x0, y0, x1, y1); arrowHead(ctx, x1, y1, ang, 14 * u); arrowHead(ctx, x0, y0, ang + Math.PI, 14 * u);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  text(ctx, label, mx + (o.dx ?? 0), my + (o.dy ?? -10 * u), { size: 18 * u, family: font, colour: col, align: 'center', rotate: Math.abs(ang) > 1 ? -Math.PI / 2 : 0, spacing: 0.05 });
}

// 1. Spotlight stage: the board on a gridded floor under a spotlight, callouts and a spec sheet.
const stage = {
  name: 'Spotlight stage', blurb: 'Spotlit board on a gridded floor with rain, callouts and a spec sheet.',
  defaults: {
    neon: '#ff2a3d', bg: ['#0d0f13', '#141820', '#07080a'], grid: 'drafting', cone: 1, coneColour: '#ffffff', rain: 0.5, reflection: 0.22, rim: 0.85,
    callouts: 3, tags: ['KEYCAPS / ABS DOUBLESHOT', 'SWITCH / TACTILE', 'CASE / {id3}-{id2}', 'STAB / PLATE MOUNT'], hazard: 1, scan: 0.12, vignette: 0.6,
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, mono = a.fonts.mono, m = Math.min(W, H);
    const neon = a.cols([v.neon])[0], bgc = a.cols(v.bg);
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [[0, bgc[0]], [0.6, bgc[1]], [1, bgc[2]]]); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = noise(ctx, 0.07, 3); ctx.fillRect(0, 0, W, H);
    const fill = (t) => t.replace('{id3}', ids(r, 3)).replace('{id2}', ids(r, 2)).replace('{id4}', ids(r, 4));
    const horizon = Math.min(H * 0.72, kb.y + kb.h * 0.75), vx = kb.x + kb.w / 2;
    ctx.fillStyle = linear(ctx, 0, horizon, 0, H, [mix(bgc[1], [255, 255, 255], 0.04), bgc[2]]); ctx.fillRect(0, horizon, W, H - horizon);
    ctx.strokeStyle = css(neon, 0.13); ctx.lineWidth = Math.max(1, 1.2 * u);
    for (let i = -24; i <= 24; i++) line(ctx, vx + i * W * 0.012, horizon, vx + i * W * 0.16, H);
    for (let k = 1; k < 12; k++) { const y = horizon + (H - horizon) * (k / 12) ** 1.8; line(ctx, 0, y, W, y); }
    ctx.strokeStyle = css(neon, 0.55); ctx.lineWidth = 2 * u; line(ctx, 0, horizon, W, horizon);
    if (v.grid !== 'none') { ctx.save(); ctx.globalAlpha = v.grid === 'blueprint' ? 0.1 : 0.035; grid(ctx, 0, 0, W, horizon, 40 * u, v.grid === 'blueprint' ? neon : [255, 255, 255], Math.max(1, u), v.grid === 'blueprint' ? 5 : 0); ctx.restore(); }
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    for (let x = 0, i = 0; x < W; x += 20 * u, i++) { const t = i % 10 === 0 ? 14 : i % 2 ? 5 : 9; ctx.fillRect(x, clockLine(a) + 24 * u, Math.max(1, u), t * u); if (i % 10 === 0) text(ctx, String(i * 5).padStart(3, '0'), x + 3 * u, clockLine(a) + 52 * u, { size: 11 * u, family: mono, colour: [255, 255, 255], alpha: 0.45 }); }
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const cc = rgb(v.coneColour);
    ctx.fillStyle = linear(ctx, 0, 0, 0, kb.y + kb.h, [[0, cc, 0.12 * v.cone], [1, cc, 0.02 * v.cone]]);
    poly(ctx, [[vx - kb.w * 0.12, 0], [vx + kb.w * 0.12, 0], [kb.x + kb.w * 1.1, kb.y + kb.h * 1.1], [kb.x - kb.w * 0.1, kb.y + kb.h * 1.1]]); ctx.fill();
    glow(ctx, vx, kb.y + kb.h, kb.w * 0.8, neon, 0.28);
    ctx.restore();
    ctx.strokeStyle = 'rgba(200,220,255,.07)'; ctx.lineWidth = Math.max(1, 1.2 * u);
    for (let i = 0; i < 900 * v.rain; i++) { const x = r() * W * 1.2, y = r() * H, l = range(r, 20, 70) * u; line(ctx, x, y, x - l * 0.25, y + l); }
    a.boards({ reflection: v.reflection ? { alpha: v.reflection } : null, rim: v.rim ? { colour: neon, size: 34 * u, alpha: v.rim } : null, shadow: { alpha: 0.8, blur: 40 * u, dy: 14 * u } });
    brackets(ctx, { x: kb.x - 30 * u, y: kb.y - 30 * u, w: kb.w + 60 * u, h: kb.h + 60 * u }, 34 * u, neon, 2 * u);
    const title = upper(a.t('Title', a.title || 'UNIT 01')), tx = 100 * u, ty = clockLine(a) + 110 * u;
    text(ctx, title, tx, ty, { size: 26 * u, family: mono, weight: 600, colour: [255, 255, 255], alpha: 0.92, spacing: 0.12, baseline: 'top' });
    const lines = a.list('Spec lines', [`REF. MKP-${ids(r, 4)}`, `SERIAL ${String(Math.floor(r() * 99999)).padStart(5, '0')}`, `BATCH ${ids(r, 2)}/${new Date().getFullYear()}`, 'SPEC SHEET 01/04', a.sub ? upper(a.sub) : 'HAND ASSEMBLED']);
    lines.forEach((t, i) => text(ctx, t, tx, ty + 38 * u + i * 19 * u, { size: 12 * u, family: mono, colour: [255, 255, 255], alpha: 0.55, spacing: 0.15, baseline: 'top' }));
    ctx.fillStyle = css(neon); ctx.fillRect(tx, ty + 46 * u + lines.length * 19 * u, 46 * u, 4 * u);
    const tags = a.list('Callouts', [a.sub ? upper(a.sub) : fill(v.tags[0]), ...v.tags.slice(1).map(fill)]), n = Math.round(v.callouts * Math.min(1.4, a.dense));
    for (let i = 0; i < n; i++) {
      const bb = a.boxes[i % a.boxes.length], right = a.phone ? i % 2 === 0 : bb.x + bb.w / 2 > W / 2 ? true : i % 2 === 0;
      const ax = bb.x + bb.w * range(r, 0.35, 0.65), ay = bb.y + bb.h * range(r, 0.35, 0.65);
      const lx = right ? Math.min(W - 260 * u, kb.x + kb.w + 70 * u) : Math.max(40 * u, kb.x - 300 * u);
      const ly = a.phone ? (i % 2 ? kb.y - 90 * u - i * 26 * u : kb.y + kb.h + 60 * u + i * 26 * u) : Math.min(horizon - 40 * u, Math.max(120 * u, kb.y + kb.h * (i / Math.max(1, n - 1)) - 20 * u));
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.2 * u;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(right ? lx - 14 * u : lx + 240 * u, ly + 8 * u); ctx.lineTo(right ? lx - 2 * u : lx + 228 * u, ly + 8 * u); ctx.stroke();
      ctx.fillStyle = css(neon); circle(ctx, ax, ay, 4 * u); ctx.fill();
      const o = { size: 12 * u, family: mono, colour: [255, 255, 255], align: right ? 'left' : 'right', baseline: 'top' };
      text(ctx, tags[i % tags.length], right ? lx : lx + 226 * u, ly, { ...o, alpha: 0.8 });
      text(ctx, a.t(`Callout ${i + 1} code`, `0${i + 1} · ${ids(r, 6)}`), right ? lx : lx + 226 * u, ly + 16 * u, { ...o, alpha: 0.4 });
    }
    barcode(ctx, W - 300 * u, H - 150 * u - (a.phone ? H * 0.04 : 0), 200 * u, 44 * u, r, [255, 255, 255]);
    for (let k = 0; k < v.hazard; k++) hazard(ctx, 100 * u, H - 120 * u - k * 60 * u - (a.phone ? H * 0.04 : 0), 180 * u + k * 60 * u, 18 * u, k % 2 ? neon : [242, 194, 0], [13, 15, 19], 11 * u);
    if (v.hazard) text(ctx, a.t('Caution', 'CAUTION · HIGH CLACK'), 100 * u, H - 84 * u - (a.phone ? H * 0.04 : 0), { size: 11 * u, family: mono, colour: [255, 255, 255], alpha: 0.5, spacing: 0.15 });
    vignette(ctx, W, H, v.vignette, 0.3);
    if (v.scan > 0) scanlines(ctx, W, H, 4 * u, v.scan);
  },
};

// 2. Blueprint: a technical drawing sheet with dimensions, a detail view and a title block.
const blueprint = {
  name: 'Blueprint', blurb: 'A technical drawing: blueprint paper, dimensions, a magnified detail and a title block.',
  defaults: { paper: '#0f3d6e', ink: '#dcebff', zones: 8, scale: '1:2', notes: ['ALL DIMENSIONS IN MILLIMETRES', 'KEYCAPS: DOUBLESHOT ABS, CHERRY PROFILE', 'SWITCHES: TACTILE, HAND LUBED', 'DO NOT SCALE DRAWING'] },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.2, y: H * 0.2, w: W * 0.5, h: H * 0.5 } : { x: W * 0.1, y: H * 0.42, w: W * 0.8, h: H * 0.24 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, mono = a.fonts.mono;
    const paper = a.cols([v.paper])[0], ink = rgb(v.ink);
    ctx.fillStyle = radial(ctx, W / 2, H / 2, 0, Math.hypot(W, H) / 2, [[0, shade(paper, 0.08)], [1, shade(paper, -0.25)]]); ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.13; grid(ctx, 0, 0, W, H, 24 * u, ink, Math.max(1, 0.8 * u), 5); ctx.restore();
    grain(ctx, W, H, 0.08, 'overlay', 4);
    const m = 36 * u, top = a.phone ? clockLine(a) + 10 * u : m;
    ctx.strokeStyle = css(ink, 0.85); ctx.lineWidth = 3 * u; ctx.strokeRect(m, top, W - 2 * m, H - top - m);
    ctx.lineWidth = 1.2 * u; ctx.strokeRect(m + 22 * u, top + 22 * u, W - 2 * m - 44 * u, H - top - m - 44 * u);
    const zn = a.phone ? 4 : v.zones;
    for (let i = 0; i < zn; i++) {
      const x = m + 22 * u + ((W - 2 * m - 44 * u) * (i + 0.5)) / zn;
      for (const y of [top + 11 * u, H - m - 11 * u]) text(ctx, String(zn - i), x, y, { size: 12 * u, family: mono, colour: ink, align: 'center', baseline: 'middle', alpha: 0.8 });
      if (i) { const xx = m + 22 * u + ((W - 2 * m - 44 * u) * i) / zn; ctx.strokeStyle = css(ink, 0.8); line(ctx, xx, top, xx, top + 22 * u); line(ctx, xx, H - m - 22 * u, xx, H - m); }
    }
    for (let j = 0; j < 4; j++) { const y = top + 22 * u + ((H - top - m - 44 * u) * (j + 0.5)) / 4; for (const x of [m + 11 * u, W - m - 11 * u]) text(ctx, 'DCBA'[j], x, y, { size: 12 * u, family: mono, colour: ink, align: 'center', baseline: 'middle', alpha: 0.8 }); }
    // centre lines through the board
    const cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2;
    ctx.strokeStyle = css(ink, 0.6); ctx.lineWidth = 1 * u; ctx.setLineDash([28 * u, 6 * u, 4 * u, 6 * u]);
    line(ctx, kb.x - 70 * u, cy, kb.x + kb.w + 70 * u, cy); line(ctx, cx, kb.y - 70 * u, cx, kb.y + kb.h + 70 * u); ctx.setLineDash([]);
    text(ctx, 'CL', kb.x + kb.w + 76 * u, cy + 5 * u, { size: 13 * u, family: mono, colour: ink, alpha: 0.7 });
    const look = { kind: 'duotone', colours: [shade(paper, -0.35), ink], contrast: 1.25 };
    // detail circle: a magnified part of the board
    const dR = a.wide ? Math.min(H * 0.17, (kb.x - m - 60 * u) / 2.2) : W * 0.2;
    const dx = a.wide ? m + 60 * u + dR : m + 40 * u + dR, dy = a.wide ? top + 70 * u + dR : kb.y + kb.h + 120 * u + dR;
    const spot = { fx: 0.16, fy: 0.3 }, zoom = 2.2;
    a.boards({ look, shadow: { colour: [0, 0, 0], alpha: 0.35, blur: 24 * u, dy: 16 * u }, detail: dR > 40 * u ? { x: dx, y: dy, R: dR, zoom, ...spot, bg: shade(paper, -0.1) } : [] });
    if (dR > 40 * u) {
      const sx = kb.x + kb.w * spot.fx, sy = kb.y + kb.h * spot.fy, sR = dR / zoom;
      ctx.strokeStyle = css(ink); ctx.lineWidth = 1.5 * u; circle(ctx, sx, sy, sR); ctx.stroke(); circle(ctx, dx, dy, dR); ctx.stroke();
      ctx.setLineDash([10 * u, 6 * u]); const t = Math.atan2(dy - sy, dx - sx); line(ctx, sx + Math.cos(t) * sR, sy + Math.sin(t) * sR, dx - Math.cos(t) * dR, dy - Math.sin(t) * dR); ctx.setLineDash([]);
      text(ctx, 'A', sx + sR * 0.8, sy - sR * 0.8, { size: 20 * u, family: mono, weight: 700, colour: ink });
      text(ctx, a.t('Detail label', `DETAIL A  SCALE ${zoom.toFixed(1)}:1`), dx, dy + dR + 30 * u, { size: 15 * u, family: mono, colour: ink, align: 'center', spacing: 0.1 });
    }
    const mm = (px) => ((px / Math.max(1, kb.w)) * 448).toFixed(1);
    ctx.strokeStyle = css(ink, 0.6); ctx.lineWidth = 1 * u;
    line(ctx, kb.x, kb.y - 12 * u, kb.x, kb.y - 74 * u); line(ctx, kb.x + kb.w, kb.y - 12 * u, kb.x + kb.w, kb.y - 74 * u);
    dimension(ctx, kb.x, kb.y - 60 * u, kb.x + kb.w, kb.y - 60 * u, mm(kb.w), { u, col: ink, font: mono });
    const rx = kb.x + kb.w + (a.wide ? 130 * u : 40 * u);
    if (a.wide) {
      line(ctx, kb.x + kb.w + 12 * u, kb.y, rx + 14 * u, kb.y); line(ctx, kb.x + kb.w + 12 * u, kb.y + kb.h, rx + 14 * u, kb.y + kb.h);
      dimension(ctx, rx, kb.y, rx, kb.y + kb.h, mm(kb.h), { u, col: ink, font: mono, dx: -14 * u, dy: 0 });
    }
    // title block
    const tbw = a.wide ? 600 * u : W - 2 * m - 44 * u, tbh = 210 * u, tbx = W - m - 22 * u - tbw, tby = H - m - 22 * u - tbh;
    ctx.fillStyle = css(shade(paper, -0.12), 0.9); ctx.fillRect(tbx, tby, tbw, tbh);
    ctx.strokeStyle = css(ink); ctx.lineWidth = 2 * u; ctx.strokeRect(tbx, tby, tbw, tbh);
    const rows = [0.36, 0.22, 0.21, 0.21];
    let yy = tby;
    const cell = (x, y, w, h, lab, val, big) => {
      ctx.lineWidth = 1 * u; ctx.strokeRect(x, y, w, h);
      text(ctx, lab, x + 8 * u, y + 15 * u, { size: 10 * u, family: mono, colour: ink, alpha: 0.65, spacing: 0.12 });
      text(ctx, val, x + 8 * u, y + h - 10 * u, { size: big ? 30 * u : 16 * u, maxW: w - 16 * u, family: mono, weight: big ? 700 : 500, colour: ink, spacing: 0.06 });
    };
    cell(tbx, yy, tbw, tbh * rows[0], 'TITLE', upper(a.t('Drawing title', a.title || 'KEYBOARD ASSEMBLY')), true); yy += tbh * rows[0];
    cell(tbx, yy, tbw * 0.7, tbh * rows[1], 'DWG NO.', a.t('Drawing number', `MKP-${ids(r, 4)}-${ids(r, 2)}`)); cell(tbx + tbw * 0.7, yy, tbw * 0.3, tbh * rows[1], 'REV', a.t('Revision', pick(r, ['A', 'B', 'C']))); yy += tbh * rows[1];
    cell(tbx, yy, tbw / 3, tbh * rows[2], 'SCALE', a.t('Scale', v.scale)); cell(tbx + tbw / 3, yy, tbw / 3, tbh * rows[2], 'SHEET', a.t('Sheet', '1 OF 1')); cell(tbx + (2 * tbw) / 3, yy, tbw / 3, tbh * rows[2], 'DATE', a.t('Date', month())); yy += tbh * rows[2];
    cell(tbx, yy, tbw / 2, tbh * rows[3], 'DRAWN', upper(a.t('Drawn by', a.sub || 'BY HAND'))); cell(tbx + tbw / 2, yy, tbw / 2, tbh * rows[3], 'MATERIAL', a.t('Material', 'AL 6063 / PC'));
    if (a.wide) { // notes and revisions
      const notes = a.list('Notes', v.notes), nx = m + 50 * u, ny = H - m - 22 * u - 30 * u - notes.length * 24 * u;
      text(ctx, a.t('Notes heading', 'NOTES:'), nx, ny, { size: 15 * u, family: mono, weight: 700, colour: ink, spacing: 0.1 });
      notes.forEach((t, i) => text(ctx, `${i + 1}. ${t}`, nx, ny + 28 * u + i * 24 * u, { size: 13 * u, family: mono, colour: ink, alpha: 0.85, spacing: 0.06 }));
      const rw = 420 * u, rx2 = W - m - 22 * u - rw, ry2 = top + 22 * u;
      ctx.lineWidth = 1 * u; ctx.strokeStyle = css(ink);
      const date = a.t('Date', month());
      [['REV', 'DESCRIPTION', 'DATE'], ['A', a.t('Revision A', 'FIRST ISSUE'), date], ['B', a.t('Revision B', 'NEW KEYCAPS'), date]].forEach((row, i) => {
        [0, 0.15, 0.72].forEach((f, k) => { const w2 = [0.15, 0.57, 0.28][k] * rw; ctx.strokeRect(rx2 + f * rw, ry2 + i * 30 * u, w2, 30 * u); text(ctx, row[k], rx2 + f * rw + 8 * u, ry2 + i * 30 * u + 20 * u, { size: 12 * u, family: mono, colour: ink, alpha: i ? 0.85 : 0.6, spacing: 0.08 }); });
      });
    }
  },
};

// 3. Spec label: an industrial product label, ruled into cells, with warnings and codes.
const label = {
  name: 'Spec label', blurb: 'An industrial product label: ruled cells, spec rows, a warning panel and codes.',
  defaults: {
    paper: '#ece6d8', band: '#ff5a1f', ink: '#121212', base: '#151515', model: 'TYPE 104',
    specs: [['LAYOUT', 'ANSI / FULL SIZE'], ['SWITCH', 'TACTILE 67 G'], ['KEYCAPS', 'DOUBLESHOT ABS'], ['CASE', 'ALUMINIUM'], ['WEIGHT', '2.4 KG'], ['INPUT', '5 V DC / USB-C']],
    warning: 'CAUTION: HIGH CLACK OUTPUT. TYPE RESPONSIBLY.',
  },
  frame(a) {
    const { W, H, u } = a;
    const L = a.wide ? { x: W * 0.05, y: H * 0.09, w: W * 0.9, h: H * 0.82 } : { x: W * 0.06, y: clockLine(a) + 20 * u, w: W * 0.88, h: H * 0.94 - clockLine(a) - 20 * u };
    const head = L.h * (a.wide ? 0.17 : 0.1), foot = L.h * (a.wide ? 0.2 : 0.14);
    const main = a.wide ? { x: L.x, y: L.y + head, w: L.w * 0.64, h: L.h - head - foot } : { x: L.x, y: L.y + head, w: L.w, h: (L.h - head - foot) * 0.48 };
    return { L, head, foot, main, board: { x: main.x + main.w * 0.07, y: main.y + main.h * 0.1, w: main.w * 0.86, h: main.h * 0.8 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, frame: { L, head, foot, main } } = a, mono = a.fonts.mono, sans = a.fonts.sans;
    const [paper, band, ink, base] = a.cols([v.paper, v.band, v.ink, v.base]);
    ctx.fillStyle = css(base); ctx.fillRect(0, 0, W, H); grain(ctx, W, H, 0.1, 'overlay', 6);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 16 * u;
    ctx.fillStyle = css(paper); ctx.fillRect(L.x, L.y, L.w, L.h); ctx.restore();
    grain(ctx, W, H, 0.05, 'multiply', 2);
    const bw = 8 * u, rule = 4 * u;
    ctx.fillStyle = css(band); ctx.fillRect(L.x, L.y, L.w, head);
    const typeW = a.wide ? L.w * 0.22 : L.w * 0.34;
    ctx.fillStyle = css(ink); ctx.fillRect(L.x + L.w - typeW, L.y, typeW, head);
    text(ctx, a.t('Model', v.model), L.x + L.w - typeW / 2, L.y + head / 2, { size: head * 0.42, maxW: typeW * 0.84, family: sans, weight: 800, colour: paper, align: 'center', baseline: 'middle', spacing: 0.02 });
    text(ctx, upper(a.t('Product', a.title || 'MECHANICAL KEYBOARD')), L.x + 26 * u, L.y + head * 0.62, { size: head * 0.5, maxW: L.w - typeW - 52 * u, family: sans, weight: 800, colour: ink, baseline: 'middle', spacing: -0.01 });
    text(ctx, a.t('Small print', a.sub ? upper(a.sub) : `MODEL MKP-${ids(r, 3)} · MADE BY HAND`), L.x + 28 * u, L.y + head * 0.2, { size: Math.max(10 * u, head * 0.11), family: mono, colour: ink, baseline: 'middle', spacing: 0.15 });
    // the specs panel
    const sp = a.wide ? { x: main.x + main.w, y: main.y, w: L.w - main.w, h: main.h } : { x: L.x, y: main.y + main.h, w: L.w, h: L.h - head - foot - main.h };
    const rowsN = v.specs.length, rh = sp.h / (rowsN + 1);
    text(ctx, a.t('Spec heading', 'SPECIFICATION'), sp.x + 24 * u, sp.y + rh * 0.62, { size: Math.min(22 * u, rh * 0.38), family: mono, weight: 700, colour: ink, spacing: 0.2, baseline: 'middle' });
    v.specs.forEach(([k, val], i) => {
      const y = sp.y + rh * (i + 1);
      ctx.fillStyle = css(ink); ctx.fillRect(sp.x, y, sp.w, Math.max(1, 1.5 * u));
      const ts = Math.min(20 * u, rh * 0.36);
      text(ctx, a.t(`Spec ${i + 1}`, k), sp.x + 24 * u, y + rh / 2, { size: ts, family: mono, colour: ink, alpha: 0.7, spacing: 0.12, baseline: 'middle' });
      text(ctx, a.t(`Spec ${i + 1} value`, val), sp.x + sp.w - 24 * u, y + rh / 2, { size: ts, maxW: sp.w * 0.58, family: mono, weight: 700, colour: ink, spacing: 0.06, baseline: 'middle', align: 'right' });
    });
    // footer: hazard, warning, barcode, matrix
    const fy = L.y + L.h - foot, cells = a.wide ? [0.12, 0.44, 0.3, 0.14] : [0.18, 0.82];
    let fx = L.x;
    cells.forEach((f, i) => {
      const w = L.w * f;
      if (i === 0) hazard(ctx, fx, fy, w, foot, band, ink, 22 * u);
      else if (i === 1) {
        const s = Math.min(foot * 0.6, 120 * u), tx = fx + 30 * u, ty = fy + foot / 2;
        ctx.fillStyle = css(ink); poly(ctx, [[tx + s / 2, ty - s / 2], [tx + s, ty + s / 2], [tx, ty + s / 2]]); ctx.fill();
        ctx.fillStyle = css(band); poly(ctx, [[tx + s / 2, ty - s / 2 + s * 0.2], [tx + s - s * 0.13, ty + s / 2 - s * 0.08], [tx + s * 0.13, ty + s / 2 - s * 0.08]]); ctx.fill();
        text(ctx, '!', tx + s / 2, ty + s * 0.34, { size: s * 0.55, family: sans, weight: 900, colour: ink, align: 'center' });
        const lines = wrap(ctx, a.t('Warning', v.warning), w - s - 80 * u, Math.min(22 * u, foot * 0.16), mono, 700);
        lines.slice(0, 3).forEach((t, k) => text(ctx, t, tx + s + 26 * u, ty - (lines.length - 1) * foot * 0.11 + k * foot * 0.22, { size: Math.min(22 * u, foot * 0.16), family: mono, weight: 700, colour: ink, baseline: 'middle', spacing: 0.04 }));
      } else if (i === 2) {
        barcode(ctx, fx + 24 * u, fy + foot * 0.16, w - 48 * u, foot * 0.52, r, ink);
        text(ctx, a.t('Barcode number', `${ids(r, 4, '0123456789')} ${ids(r, 4, '0123456789')} ${ids(r, 4, '0123456789')}`), fx + w / 2, fy + foot * 0.86, { size: Math.min(18 * u, foot * 0.13), family: mono, colour: ink, align: 'center', spacing: 0.2 });
      } else {
        const s = Math.min(w, foot) * 0.7, n = 14, c = s / n, ox = fx + (w - s) / 2, oy = fy + (foot - s) / 2;
        ctx.fillStyle = css(ink);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (x === 0 || y === n - 1 || (y === 0 && x % 2 === 0) || (x === n - 1 && y % 2 === 1) || r() < 0.45) ctx.fillRect(ox + x * c, oy + y * c, c + 0.5, c + 0.5);
      }
      fx += w;
    });
    // rules
    ctx.fillStyle = css(ink);
    ctx.fillRect(L.x, L.y + head - rule / 2, L.w, rule); ctx.fillRect(L.x, fy - rule / 2, L.w, rule);
    if (a.wide) ctx.fillRect(main.x + main.w - rule / 2, main.y, rule, main.h); else ctx.fillRect(L.x, main.y + main.h - rule / 2, L.w, rule);
    let x2 = L.x; for (const f of cells.slice(0, -1)) { x2 += L.w * f; ctx.fillRect(x2 - rule / 2, fy, rule, foot); }
    ctx.lineWidth = bw; ctx.strokeStyle = css(ink); ctx.strokeRect(L.x + bw / 2, L.y + bw / 2, L.w - bw, L.h - bw);
    text(ctx, a.t('Lot', `LOT ${ids(r, 4, '0123456789')}`), main.x + 24 * u, main.y + 34 * u, { size: 14 * u, maxW: main.w * 0.45, family: mono, colour: ink, alpha: 0.6, spacing: 0.15 });
    text(ctx, a.t('Handling mark', '▲ THIS SIDE UP'), main.x + main.w - 24 * u, main.y + 34 * u, { size: 14 * u, maxW: main.w * 0.45, family: mono, colour: ink, alpha: 0.6, spacing: 0.15, align: 'right' });
    a.boards({ contact: { alpha: 0.35, spread: 0.52, height: 0.1 }, shadow: { alpha: 0.25, blur: 20 * u, dy: 12 * u } });
    text(ctx, a.t('Footer', `PRINTED ${month()} · KEEP DRY · DO NOT DROP`), L.x, L.y + L.h + 30 * u, { size: 12 * u, maxW: L.w, family: mono, colour: [255, 255, 255], alpha: 0.4, spacing: 0.2 });
  },
};

// 4. CCTV feed: grainy night footage from a security camera that has spotted the board.
const cctv = {
  name: 'CCTV feed', blurb: 'Security camera footage: green-grey night vision, tracking boxes and a timestamp.',
  defaults: { tone: ['#0a0f0b', '#7d977f', '#eef7ee'], room: ['#1d2621', '#0b0e0c'], box: '#f4ff6a', cam: 'CAM 04 · DESK', glitch: 1 },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, mono = a.fonts.mono;
    const tone = a.cols(v.tone), room = a.cols(v.room), bx = a.cols([v.box])[0], white = [235, 245, 235];
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, room); ctx.fillRect(0, 0, W, H);
    const desk = kb.y + kb.h * 0.7;
    ctx.fillStyle = css(shade(room[0], 0.1)); poly(ctx, [[0, desk], [W, desk - H * 0.04], [W, H], [0, H]]); ctx.fill();
    ctx.strokeStyle = css(white, 0.06); ctx.lineWidth = 1.5 * u;
    for (let i = -10; i <= 10; i++) line(ctx, W / 2 + i * W * 0.05, desk, W / 2 + i * W * 0.2, H);
    glow(ctx, kb.x + kb.w * 0.5, kb.y, Math.max(kb.w, kb.h) * 0.9, tone[1], 0.25);
    // picture in picture: a second camera close on the keys
    const pw = a.wide ? W * 0.17 : W * 0.42, ph = pw * 0.62, px = W - pw / 2 - 60 * u, py = H - ph / 2 - (a.phone ? H * 0.1 : 70 * u);
    a.boards({ look: { kind: 'tritone', colours: tone, contrast: 1.15 }, shadow: { alpha: 0.6, blur: 26 * u, dy: 18 * u }, detail: { x: px, y: py, w: pw, h: ph, zoom: 2.6, fx: 0.55, fy: 0.5, bg: room[1] } });
    ctx.strokeStyle = css(white, 0.85); ctx.lineWidth = 3 * u; ctx.strokeRect(px - pw / 2, py - ph / 2, pw, ph);
    text(ctx, a.t('Inset camera', 'CAM 02'), px - pw / 2 + 12 * u, py - ph / 2 + 28 * u, { size: 18 * u, maxW: pw - 24 * u, family: mono, colour: white, spacing: 0.1, shadow: { colour: [0, 0, 0], alpha: 0.8, blur: 4 * u } });
    // motion grid over the board
    const cell = 46 * u;
    ctx.strokeStyle = css(white, 0.12); ctx.lineWidth = 1 * u;
    for (let y = Math.floor((kb.y - cell) / cell) * cell; y < kb.y + kb.h + cell; y += cell) for (let x = Math.floor((kb.x - cell) / cell) * cell; x < kb.x + kb.w + cell; x += cell) {
      ctx.strokeRect(x, y, cell, cell);
      if (x > kb.x && x + cell < kb.x + kb.w && y > kb.y && y + cell < kb.y + kb.h && r() < 0.18) { ctx.fillStyle = css(bx, 0.12); ctx.fillRect(x, y, cell, cell); }
    }
    a.boxes.forEach((b, i) => {
      const g = { x: b.x - 18 * u, y: b.y - 18 * u, w: b.w + 36 * u, h: b.h + 36 * u };
      brackets(ctx, g, 40 * u, bx, 3 * u);
      ctx.fillStyle = css(bx); ctx.fillRect(g.x, g.y - 34 * u, 330 * u, 30 * u);
      text(ctx, a.t(`Tracking label ${i + 1}`, `OBJ-0${i + 1}  KEYBOARD  ${(95 + r() * 4.9).toFixed(1)}%`), g.x + 10 * u, g.y - 13 * u, { size: 16 * u, family: mono, weight: 700, colour: [10, 12, 10], spacing: 0.06 });
    });
    const cx = W / 2, cy = H / 2;
    ctx.strokeStyle = css(white, 0.7); ctx.lineWidth = 1.5 * u; circle(ctx, cx, cy, 22 * u); ctx.stroke();
    line(ctx, cx - 40 * u, cy, cx - 12 * u, cy); line(ctx, cx + 12 * u, cy, cx + 40 * u, cy); line(ctx, cx, cy - 40 * u, cx, cy - 12 * u); line(ctx, cx, cy + 12 * u, cx, cy + 40 * u);
    noiseOver(a, 0.2);
    scanlines(ctx, W, H, 3 * u, 0.25);
    if (v.glitch) for (let k = 0; k < 2; k++) { // a tracking glitch band
      const gy = range(r, 0.3, 0.85) * H, gh = range(r, 3, 9) * u;
      ctx.drawImage(ctx.canvas, 0, gy, W, gh, range(r, 6, 14) * u * (k ? -1 : 1), gy, W, gh);
      ctx.fillStyle = css(white, 0.1); ctx.fillRect(0, gy, W, gh);
    }
    vignette(ctx, W, H, 0.75, 0.25);
    const t0 = clockLine(a) + 70 * u, o = { size: 26 * u, family: mono, colour: white, spacing: 0.08, shadow: { colour: [0, 0, 0], alpha: 0.6, blur: 6 * u } };
    const now = new Date(), ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}  03:${String(Math.floor(r() * 60)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}`;
    text(ctx, a.t('Camera', upper(a.title) || v.cam), 60 * u, t0, o);
    text(ctx, a.t('Timestamp', ts), 60 * u, t0 + 36 * u, { ...o, size: 22 * u });
    ctx.fillStyle = css([255, 50, 50]); circle(ctx, W - 160 * u, t0 - 9 * u, 11 * u); ctx.fill();
    text(ctx, a.t('Recording', 'REC'), W - 60 * u, t0, { ...o, align: 'right' });
    text(ctx, a.t('Mode', a.sub ? upper(a.sub) : 'IR ON · 1080P'), W - 60 * u, t0 + 36 * u, { ...o, size: 18 * u, align: 'right', alpha: 0.75 });
    text(ctx, a.t('Lens', 'ZOOM 2.4X   F1.8   ISO 3200'), 60 * u, H - (a.phone ? H * 0.06 : 60 * u), { ...o, size: 18 * u, alpha: 0.75 });
  },
};
function noiseOver(a, alpha) { const { ctx, W, H } = a; ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = noise(ctx, alpha, 11, 240); ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = noise(ctx, alpha * 0.35, 12, 200); ctx.fillRect(0, 0, W, H); ctx.restore(); }

// 5. Film still: a letterboxed night scene, city lights out of focus, rain on the glass and a subtitle.
const film = {
  name: 'Film still', blurb: 'A letterboxed movie frame: city lights out of focus, rain on the glass, a subtitle.',
  defaults: { night: ['#041018', '#0b2a36'], lights: ['#ffb347', '#ff6a3d', '#ff3d6e', '#3ddcff', '#7affd8'], grade: '#1fb5c9', rim: '#ffb347', line: "— Keep it. It's the last one they made.", subtitle: '#ffe9a8', rain: 1 },
  frame(a) {
    const { W, H } = a;
    let bh = a.wide ? Math.min(H, W / 2.76) : W * 1.25;
    if (a.wide && W / H < 2) bh = W / 2.39;
    const by = a.wide ? (H - bh) / 2 : H * 0.56 - bh / 2;
    const band = { x: 0, y: by, w: W, h: bh };
    return { band, board: a.wide ? { x: W * 0.28, y: by + bh * 0.3, w: W * 0.44, h: bh * 0.5 } : { x: W * 0.08, y: by + bh * 0.42, w: W * 0.84, h: bh * 0.3 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { band } } = a, m = Math.min(W, H);
    const night = a.cols(v.night), lights = a.cols(v.lights), grade = a.cols([v.grade])[0], rim = a.cols([v.rim])[0];
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(band.x, band.y, band.w, band.h); ctx.clip();
    ctx.fillStyle = linear(ctx, 0, band.y, 0, band.y + band.h, night); ctx.fillRect(0, band.y, W, band.h);
    a.blurLayer((c) => {
      for (let i = 0; i < 70; i++) {
        const x = r() * W, y = band.y + band.h * range(r, -0.05, 0.75), R = m * range(r, 0.01, 0.06);
        c.fillStyle = css(pick(r, lights), range(r, 0.35, 0.9)); circle(c, x, y, R); c.fill();
      }
      for (let i = 0; i < 4; i++) { c.fillStyle = css(pick(r, lights), 0.8); rrect(c, r() * W, band.y + band.h * range(r, 0.05, 0.3), m * 0.03, m * range(r, 0.15, 0.3), m * 0.015); c.fill(); }
    }, 0.006);
    ctx.fillStyle = linear(ctx, 0, band.y + band.h * 0.55, 0, band.y + band.h, [[0, [0, 0, 0], 0], [1, [0, 0, 0], 0.75]]); ctx.fillRect(0, band.y, W, band.h);
    glow(ctx, kb.x + kb.w * 0.8, kb.y, kb.w * 0.6, rim, 0.18);
    a.boards({ tint: { colour: grade, alpha: 0.45, blend: 'soft-light' }, rim: { colour: rim, size: 26 * u, alpha: 0.55 }, shadow: { alpha: 0.7, blur: 40 * u, dy: 24 * u } });
    // rain on the glass, in front of everything
    ctx.lineCap = 'round';
    for (let i = 0; i < 160 * v.rain; i++) {
      const x = r() * W, y = band.y + r() * band.h, R = range(r, 1.5, 7) * u;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; circle(ctx, x + R * 0.2, y + R * 0.3, R); ctx.fill();
      ctx.fillStyle = 'rgba(220,240,255,.18)'; circle(ctx, x, y, R); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; circle(ctx, x - R * 0.3, y - R * 0.35, R * 0.3); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,240,255,.12)';
    for (let i = 0; i < 24 * v.rain; i++) { const x = r() * W, y = band.y + r() * band.h * 0.8, l = range(r, 0.08, 0.3) * band.h; ctx.lineWidth = range(r, 1.5, 3.5) * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 4 * u, y + l * 0.3, x - 4 * u, y + l * 0.6, x + 2 * u, y + l); ctx.stroke(); }
    grain(ctx, W, H, 0.14, 'overlay', 7);
    const sub = a.t('Subtitle', a.sub || v.line), sy = band.y + band.h - Math.max(46 * u, band.h * 0.09);
    text(ctx, sub, W / 2, sy, { size: Math.min(40 * u, band.h * 0.055), maxW: W * 0.86, family: a.fonts.sans, weight: 500, colour: a.cols([v.subtitle])[0], align: 'center', stroke: [0, 0, 0], strokeWidth: 5 * u, strokeUnder: true });
    ctx.restore();
    const o = { size: 15 * u, family: a.fonts.mono, colour: [255, 255, 255], alpha: 0.4, spacing: 0.25, baseline: 'middle' };
    const barY = band.y + band.h + (H - band.y - band.h) / 2;
    if (H - band.y - band.h > 40 * u) { text(ctx, a.t('Slate', `SCENE ${10 + Math.floor(r() * 80)} / TAKE ${1 + Math.floor(r() * 6)}`), 60 * u, barY, o); text(ctx, a.t('Film format', '35MM · 2.76:1 · 24 FPS'), W - 60 * u, barY, { ...o, align: 'right' }); }
    const t1 = a.wide && band.y > 40 * u ? a.t('Title', a.title) : '';
    if (t1) text(ctx, upper(t1), W / 2, band.y / 2, { ...o, size: 22 * u, alpha: 0.7, align: 'center', spacing: 0.6 });
  },
};

// 6. Evidence: a case file shot with a hard flash, markers, scales, close-ups on red thread and a tag.
function evidenceMarker(ctx, x, y, s, n, col, font) { // a folded number tent
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; poly(ctx, [[-s * 0.5, s * 0.42], [s * 0.5, s * 0.42], [s * 1.02, s * 0.62], [0, s * 0.7]]); ctx.fill();
  ctx.fillStyle = css(shade(col, -0.45)); poly(ctx, [[s * 0.34, -s * 0.5], [s * 0.52, -s * 0.42], [s * 0.72, s * 0.34], [s * 0.5, s * 0.46]]); ctx.fill();
  ctx.fillStyle = linear(ctx, 0, -s * 0.5, 0, s * 0.46, [shade(col, 0.12), shade(col, -0.12)]); poly(ctx, [[-s * 0.34, -s * 0.5], [s * 0.34, -s * 0.5], [s * 0.5, s * 0.46], [-s * 0.5, s * 0.46]]); ctx.fill();
  text(ctx, n, 0, s * 0.04, { size: s * 0.72, maxW: s * 0.66, family: font, weight: 800, colour: [16, 16, 16], align: 'center', baseline: 'middle' }); ctx.restore();
}
const evidence = {
  name: 'Case file', blurb: 'An evidence photo under a hard flash: numbered markers, scale rulers, close-ups on red thread and a case tag.',
  defaults: { table: ['#2a2e33', '#08090b'], flash: '#e6eefb', marker: '#ffd21f', thread: '#d21f2f', tag: '#d9b27c', agency: 'DEPT. OF LOUD NOISES', caseNo: 'CASE 0127', fields: [['EXHIBIT', 'A'], ['ITEM', '1 KEYBOARD'], ['FOUND', 'DESK, 2:14 AM'], ['STATUS', 'STILL TYPING']], prints: ['fig. 1: worn keys', 'fig. 2: no dust'], stamp: 'UNSOLVED' },
  frame(a) {
    const { W, H, u } = a;
    if (a.wide) {
      const side = Math.min(W * 0.21, 470 * u), pw = side - 50 * u, ph = Math.min(pw * 0.86, H * 0.36);
      return { pw, ph, prints: [[90 * u + pw / 2, H * 0.27], [150 * u + pw / 2, H * 0.72]], tag: { x: W - side - 40 * u, y: H * 0.3, w: side - 30 * u, h: H * 0.5 }, board: { x: side + 150 * u, y: H * 0.24, w: W - 2 * side - 280 * u, h: H * 0.48 } };
    }
    const pw = 390 * u, ph = 320 * u;
    return { pw, ph, prints: [[265 * u, H * 0.71], [720 * u, H * 0.735]], tag: { x: 90 * u, y: H * 0.82, w: 820 * u, h: 250 * u }, board: { x: W * 0.12, y: H * 0.37, w: W * 0.78, h: H * 0.2 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { pw, ph, prints, tag } } = a, mono = a.fonts.mono, sans = a.fonts.sans, R = Math.hypot(W, H);
    const [t0, t1, flash, mk, thread, tagC] = a.cols([...v.table, v.flash, v.marker, v.thread, v.tag]), cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2;
    ctx.fillStyle = css(t0); ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'butt'; // brushed steel
    for (let i = 0; i < 900; i++) { const y = r() * H, l = range(r, 0.08, 0.6) * W, x = range(r, -0.2, 1) * W; ctx.fillStyle = css(i % 2 ? [255, 255, 255] : [0, 0, 0], range(r, 0.01, 0.045)); ctx.fillRect(x, y, l, range(r, 0.8, 2.4) * u); }
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.translate(cx, cy); ctx.scale(1.35, 1); ctx.fillStyle = radial(ctx, 0, 0, 0, Math.max(kb.w * 0.62, H * 0.5), [[0, flash, 0.62], [0.4, flash, 0.3], [1, flash, 0]]); ctx.fillRect(-W, -H, 2 * W, 2 * H); ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1.5, 1); ctx.fillStyle = radial(ctx, 0, 0, Math.min(W, H) * 0.28, R * 0.52, [[0, t1, 0], [1, t1, 0.95]]); ctx.fillRect(-W, -H, 2 * W, 2 * H); ctx.restore();
    // an L of photo scales: blocks of black and white
    const bx = kb.x - 46 * u, by = kb.y + kb.h + 40 * u, sw = 34 * u, unit = 44 * u, nW = Math.floor((kb.w * 0.62) / unit), nH = Math.floor((kb.h + 40 * u) / unit);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10 * u; ctx.shadowOffsetX = 5 * u; ctx.shadowOffsetY = 7 * u; ctx.fillStyle = '#efefea'; ctx.fillRect(bx - sw, by, sw + nW * unit + 14 * u, sw); ctx.fillRect(bx - sw, by - nH * unit - 14 * u, sw, nH * unit + 20 * u); ctx.restore();
    ctx.fillStyle = '#131313';
    for (let i = 0; i < nW; i++) { ctx.fillRect(bx + i * unit, by + (i % 2 ? sw * 0.36 : 0), unit, sw * 0.36); text(ctx, String(i + 1), bx + (i + 1) * unit - 4 * u, by + sw * 0.94, { size: 9 * u, family: mono, colour: [20, 20, 20], align: 'right' }); }
    for (let i = 0; i < nH; i++) ctx.fillRect(bx - (i % 2 ? sw * 0.72 : sw * 0.36), by - (i + 1) * unit, sw * 0.36, unit);
    // photo prints, close-ups filled in with the board
    const spots = [[0.13, 0.42], [0.8, 0.5]], frameW = 16 * u;
    prints.forEach(([x, y]) => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 24 * u; ctx.shadowOffsetX = 8 * u; ctx.shadowOffsetY = 12 * u; ctx.fillStyle = '#eceae2'; ctx.fillRect(x - pw / 2, y - ph / 2, pw, ph); ctx.restore(); });
    const cap = 48 * u, iw = pw - 2 * frameW, ih = ph - frameW - cap, zoom = clamp((iw / kb.w) * 3.4, 1.15, 2.6);
    a.boards({ tint: { colour: flash, alpha: 0.35, blend: 'soft-light' }, shadow: { alpha: 0.78, blur: 9 * u, dx: 15 * u, dy: 21 * u },
      detail: prints.map(([x, y], i) => ({ x, y: y - ph / 2 + frameW + ih / 2, w: iw, h: ih, zoom, fx: spots[i][0], fy: spots[i][1], bg: shade(t0, 0.12) })) });
    const caps = a.list('Photo captions', v.prints);
    prints.forEach(([x, y], i) => {
      ctx.fillStyle = radial(ctx, x - iw * 0.2, y - ih * 0.3, 0, iw * 0.7, [[0, [255, 255, 255], 0.2], [1, [255, 255, 255], 0]]); ctx.fillRect(x - iw / 2, y - ph / 2 + frameW, iw, ih);
      text(ctx, caps[i % caps.length], x, y + ph / 2 - 17 * u, { size: 23 * u, maxW: iw, family: a.fonts.serif, style: 'italic', weight: 500, colour: [32, 34, 40], align: 'center' });
      const sx = kb.x + kb.w * spots[i][0], sy = kb.y + kb.h * spots[i][1], px = a.wide ? x + pw * 0.36 : x, py = y - ph / 2 + 10 * u; // red thread from the print to the spot it shows
      ctx.strokeStyle = css(thread); ctx.lineWidth = 3.4 * u; ctx.lineCap = 'round'; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 8 * u; line(ctx, px, py, sx, sy); ctx.lineWidth = 4 * u; circle(ctx, sx, sy, 30 * u); ctx.stroke(); ctx.restore();
      ctx.fillStyle = css(shade(thread, -0.3)); circle(ctx, px + 2 * u, py + 3 * u, 12 * u); ctx.fill(); ctx.fillStyle = css(shade(thread, 0.1)); circle(ctx, px, py, 11 * u); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; circle(ctx, px - 3 * u, py - 4 * u, 3.5 * u); ctx.fill();
    });
    const marks = a.list('Markers', ['1', '2', '3']), ms = 92 * u, at = a.wide ? [[kb.x + kb.w * 0.27, kb.y - 58 * u], [kb.x + kb.w * 0.82, kb.y - 84 * u], [kb.x + kb.w * 0.9, kb.y + kb.h + 74 * u]] : [[kb.x + kb.w * 0.2, kb.y - 74 * u], [kb.x + kb.w * 0.84, kb.y - 92 * u], [kb.x + kb.w * 0.93, kb.y + kb.h + 62 * u]];
    at.slice(0, Math.max(1, Math.min(3, Math.round(3 * a.dense)))).forEach(([x, y], i) => evidenceMarker(ctx, x, y, ms, marks[i % marks.length], mk, sans));
    // the case tag, on a loop of string
    const tg = tag, hole = a.wide ? [tg.x + tg.w / 2, tg.y + 40 * u] : [tg.x + 42 * u, tg.y + tg.h / 2], c = 34 * u;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 22 * u; ctx.shadowOffsetX = 9 * u; ctx.shadowOffsetY = 13 * u;
    poly(ctx, a.wide ? [[tg.x + c * 1.6, tg.y], [tg.x + tg.w - c * 1.6, tg.y], [tg.x + tg.w, tg.y + c * 1.6], [tg.x + tg.w, tg.y + tg.h], [tg.x, tg.y + tg.h], [tg.x, tg.y + c * 1.6]] : [[tg.x, tg.y + c * 1.6], [tg.x + c * 1.6, tg.y], [tg.x + tg.w, tg.y], [tg.x + tg.w, tg.y + tg.h], [tg.x + c * 1.6, tg.y + tg.h], [tg.x, tg.y + tg.h - c * 1.6]]);
    ctx.fillStyle = linear(ctx, tg.x, tg.y, tg.x + tg.w, tg.y + tg.h, [shade(tagC, 0.12), shade(tagC, -0.14)]); ctx.fill(); ctx.restore();
    ctx.strokeStyle = css([235, 228, 210], 0.85); ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(...hole);
    if (a.wide) ctx.bezierCurveTo(hole[0] - 60 * u, hole[1] - 170 * u, hole[0] + 130 * u, hole[1] - 260 * u, hole[0] + 60 * u, -10 * u); else ctx.bezierCurveTo(hole[0] - 80 * u, hole[1] - 40 * u, hole[0] - 60 * u, hole[1] - 130 * u, -10 * u, hole[1] - 110 * u); ctx.stroke();
    ctx.fillStyle = css(shade(tagC, -0.4)); circle(ctx, ...hole, 19 * u); ctx.fill(); ctx.fillStyle = css(t1); circle(ctx, ...hole, 10 * u); ctx.fill();
    const ink = [30, 24, 18], ix = a.wide ? tg.x + 28 * u : tg.x + 96 * u, iwid = tg.x + tg.w - 28 * u - ix; let y = a.wide ? tg.y + 100 * u : tg.y + 46 * u;
    text(ctx, upper(a.t('Agency', v.agency)), ix, y, { size: 17 * u, maxW: iwid, family: mono, weight: 700, colour: ink, spacing: 0.08 }); y += (a.wide ? 54 : 50) * u;
    text(ctx, upper(a.t('Case number', a.title || v.caseNo)), ix, y, { size: 50 * u, maxW: iwid, family: sans, weight: 800, colour: ink, spacing: -0.01 });
    const rows = v.fields, y1 = y + 18 * u, room = tg.y + tg.h - 20 * u - y1, cols = a.wide ? 1 : 2, rh = Math.min(66 * u, room / Math.ceil(rows.length / cols)), cw = iwid / cols;
    rows.forEach(([k, val], i) => {
      const x = ix + (i % cols) * cw, yy = y1 + Math.floor(i / cols) * rh, w = cw - (cols > 1 ? 18 * u : 0), base = yy + rh - 10 * u;
      text(ctx, a.t(`Field ${i + 1}`, k), x, base, { size: 16 * u, maxW: w * 0.32, family: mono, colour: ink, alpha: 0.7, spacing: 0.06 });
      text(ctx, a.t(`Field ${i + 1} value`, i === 1 && a.sub ? upper(a.sub) : val), x + w * 0.35, base, { size: 21 * u, maxW: w * 0.64, family: mono, weight: 700, colour: ink });
      ctx.fillStyle = css(ink, 0.55); ctx.fillRect(x, base + 7 * u, w, 1.4 * u);
    });
    // a rubber stamp, half over the tag
    const st = upper(a.t('Stamp', v.stamp)), sx = a.wide ? tg.x + tg.w * 0.42 : W * 0.72, sy = tg.y + tg.h + (a.wide ? 44 : 26) * u, ss = 52 * u, stw = Math.min(measure(ctx, st, ss, sans, 800, 'normal', 0.06), tg.w * 0.9, a.wide ? W : W * 0.5 - 44 * u);
    if (st.trim()) { ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.12); ctx.globalAlpha = 0.92; ctx.strokeStyle = css(thread); ctx.lineWidth = 6 * u; rrect(ctx, -stw / 2 - 22 * u, -44 * u, stw + 44 * u, 88 * u, 8 * u); ctx.stroke();
    text(ctx, st, 0, 3 * u, { size: ss, maxW: stw, family: sans, weight: 800, colour: thread, align: 'center', baseline: 'middle', spacing: 0.06 }); ctx.restore(); }
    grain(ctx, W, H, 0.12, 'overlay', 13);
    const o = { size: 17 * u, family: mono, colour: flash, alpha: 0.6, spacing: 0.12 };
    text(ctx, a.t('Photo note', 'PHOTO 04 OF 11 · FLASH ON · DO NOT TOUCH'), a.phone ? W / 2 : cx, a.phone ? clockLine(a) + 30 * u : H - 46 * u, { ...o, maxW: a.phone ? W * 0.86 : kb.w, align: 'center' });
  },
};

export default {
  id: 'noir', name: 'Neo noir micro industrial',
  icon: '<rect width="64" height="30" fill="#111419"/><path d="M0 22h64" stroke="#ff2a3d" stroke-width=".8"/><path d="M32 22L10 30M32 22l22 8M32 22v8" stroke="#ff2a3d" stroke-opacity=".4" stroke-width=".5"/><rect x="20" y="12" width="24" height="8" rx="1" fill="#555" stroke="#ff2a3d" stroke-width=".6"/><path d="M4 4h12M4 6h8" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/>',
  layouts: { stage, blueprint, label, cctv, film, evidence },
};
