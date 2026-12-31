// Minimalism: space, restraint and one or two quiet details.
import { TAU, css, rgb, mix, shade, pick, range, clamp, poly, rrect, linear, radial, glow, grain, text, fit, measure, circle, line, upper, clockLine, wrap } from './kit.js';

const year = () => new Date().getFullYear();

// 1. Gallery wall: the board hung on a warm white wall under a picture light, with a museum label.
const gallery = {
  name: 'Gallery wall', blurb: 'The board alone on a warm white wall under a picture light, with a museum label.',
  defaults: { wall: '#efebe4', ink: '#1d1c1a', medium: 'Aluminium, polycarbonate and ABS', credit: 'Collection of the owner', room: 'ROOM 03 — OBJECTS OF USE' },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.31, y: H * 0.34, w: W * 0.38, h: H * 0.32 } : { x: W * 0.12, y: H * 0.45, w: W * 0.76, h: H * 0.2 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, kb } = a, sans = a.fonts.sans;
    const [wall, ink] = a.cols([v.wall, v.ink]);
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [shade(wall, 0.03), shade(wall, -0.06)]); ctx.fillRect(0, 0, W, H);
    const lx = kb.x + kb.w / 2, ly = kb.y - kb.h * 0.25;
    ctx.save(); ctx.translate(lx, ly); ctx.scale(1, 0.75);
    ctx.fillStyle = radial(ctx, 0, 0, 0, kb.w * 0.95, [[0, [255, 252, 245], 0.75], [0.55, [255, 250, 240], 0.25], [1, [255, 250, 240], 0]]); ctx.fillRect(-kb.w, -kb.w, kb.w * 2, kb.w * 2);
    ctx.restore();
    grain(ctx, W, H, 0.05, 'multiply', 3);
    a.boards({ shadow: { alpha: 0.26, blur: 30 * u, dx: 6 * u, dy: 28 * u }, contact: { alpha: 0.12, at: 1.06, spread: 0.5, height: 0.1 } });
    const lw = 300 * u, lh = 130 * u, lbx = a.wide ? kb.x + kb.w + 80 * u : kb.x, lby = a.wide ? kb.y + kb.h - lh : kb.y + kb.h + 90 * u;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowBlur = 6 * u; ctx.shadowOffsetY = 3 * u; ctx.fillStyle = '#fbfaf7'; ctx.fillRect(lbx, lby, lw, lh); ctx.restore();
    text(ctx, a.t('Title', a.title || 'Untitled (Keyboard)'), lbx + 20 * u, lby + 34 * u, { size: 17 * u, maxW: lw - 40 * u, family: sans, weight: 600, colour: ink });
    text(ctx, a.t('Year', String(year())), lbx + 20 * u, lby + 58 * u, { size: 14 * u, maxW: lw - 40 * u, family: sans, colour: ink, alpha: 0.75 });
    wrap(ctx, a.t('Medium', v.medium), lw - 40 * u, 13 * u, sans).slice(0, 2).forEach((t, i) => text(ctx, t, lbx + 20 * u, lby + 80 * u + i * 17 * u, { size: 13 * u, family: sans, colour: ink, alpha: 0.7 }));
    text(ctx, a.t('Credit', a.sub || v.credit), lbx + 20 * u, lby + lh - 12 * u, { size: 11 * u, maxW: lw - 40 * u, family: sans, style: 'italic', colour: ink, alpha: 0.55 });
    text(ctx, a.t('Room', v.room), 70 * u, clockLine(a) + 80 * u, { size: 13 * u, family: sans, weight: 500, colour: ink, alpha: 0.45, spacing: 0.3 });
  },
};

// 2. Swiss grid: a strict column grid, one red circle, huge lowercase type and tidy small print.
const swiss = {
  name: 'Swiss grid', blurb: 'A strict column grid, one red circle, huge lowercase type and tidy small print.',
  defaults: { paper: '#f3f1ec', ink: '#111111', accent: '#e5322d', word: 'clack', number: '01', lines: ['Mechanical keyboard', 'Full size, 104 keys', 'Tactile switches', 'Doubleshot keycaps'], grid: false },
  frame(a) {
    const { W, H, u } = a, M = 60 * u, g = 20 * u, cw = (W - 2 * M - 11 * g) / 12, col = (i) => M + i * (cw + g);
    return { M, col, cw, g, board: a.wide ? { x: col(4), y: H * 0.17, w: col(11) + cw - col(4), h: H * 0.48 } : { x: M, y: H * 0.43, w: W - 2 * M, h: H * 0.25 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, frame: { M, col, cw } } = a, sans = a.fonts.sans;
    const [paper, ink, acc] = a.cols([v.paper, v.ink, v.accent]);
    ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
    if (v.grid) { ctx.strokeStyle = css(acc, 0.15); ctx.lineWidth = 1 * u; for (let i = 0; i < 12; i++) { ctx.strokeRect(col(i), M, cw, H - 2 * M); } }
    const top = clockLine(a) + M;
    if (a.wide) { ctx.fillStyle = css(acc); circle(ctx, col(9) + cw / 2, H * 0.4, H * 0.3); ctx.fill(); }
    else { ctx.fillStyle = css(acc); circle(ctx, W * 0.7, H * 0.43, W * 0.3); ctx.fill(); }
    ctx.fillStyle = css(ink); ctx.fillRect(M, top + 100 * u, W - 2 * M, 3 * u);
    text(ctx, a.t('Number', v.number), M, top + 78 * u, { size: 64 * u, family: sans, weight: 700, colour: ink, spacing: -0.03 });
    const lx = a.wide ? col(2) : col(4);
    a.list('Lines', v.lines).forEach((t, i) => text(ctx, t, lx, top + 28 * u + i * 20 * u, { size: 15 * u, family: sans, weight: i ? 400 : 600, colour: ink }));
    text(ctx, a.t('Date', `${String(new Date().getMonth() + 1).padStart(2, '0')}.${year()}`), W - M, top + 28 * u, { size: 15 * u, family: sans, weight: 600, colour: ink, align: 'right' });
    text(ctx, upper(a.t('Tagline', a.sub || 'Form follows function')), W - M, top + 48 * u, { size: 12 * u, family: sans, colour: ink, align: 'right', spacing: 0.12 });
    a.boards({ shadow: { alpha: 0.18, blur: 16 * u, dy: 12 * u } });
    const word = a.t('Word', a.title || v.word).toLowerCase();
    if (a.wide) {
      const size = fit(ctx, word, sans, col(7) + cw - M, H * 0.5, 800, 'normal', -0.05);
      text(ctx, word, M - size * 0.04, H - M, { size, family: sans, weight: 800, colour: ink, spacing: -0.05 });
    } else {
      const size = fit(ctx, word, sans, W - 2 * M, H * 0.12, 800, 'normal', -0.05);
      text(ctx, word, M - size * 0.03, H * 0.9, { size, family: sans, weight: 800, colour: ink, spacing: -0.05 });
    }
  },
};

// 3. Mono dark: near black, a soft overhead light, a hairline and a whispered caption.
const dark = {
  name: 'Mono dark', blurb: 'Near black, a soft overhead light, a hairline horizon and a whispered caption.',
  defaults: { bg: '#0c0c0d', light: '#ffffff', ink: '#e8e6e1', caption: 'FULL SIZE' },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.32, y: H * 0.35, w: W * 0.36, h: H * 0.28 } : { x: W * 0.12, y: H * 0.47, w: W * 0.76, h: H * 0.17 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, kb } = a, mono = a.fonts.mono;
    const [bg, lightC, ink] = a.cols([v.bg, v.light, v.ink]);
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(kb.x + kb.w / 2, kb.y + kb.h * 0.3); ctx.scale(1.6, 1);
    ctx.fillStyle = radial(ctx, 0, 0, 0, Math.max(kb.w, kb.h) * 0.7, [[0, lightC, 0.11], [1, lightC, 0]]); ctx.fillRect(-W, -H, W * 2, H * 2); ctx.restore();
    const hz = kb.y + kb.h * 0.96;
    ctx.fillStyle = linear(ctx, 0, 0, W, 0, [[0, ink, 0], [0.5, ink, 0.16], [1, ink, 0]]); ctx.fillRect(0, hz, W, Math.max(1, u));
    a.boards({ contact: { alpha: 0.7, spread: 0.5, height: 0.08 }, reflection: { alpha: 0.07 } });
    grain(ctx, W, H, 0.05, 'screen', 4);
    const cap = upper(a.t('Caption', `${a.title || 'Keyboard'}  —  ${a.sub || v.caption}`));
    text(ctx, cap, W / 2, hz + (a.wide ? 110 * u : 150 * u), { size: 15 * u, family: mono, colour: ink, alpha: 0.6, spacing: 0.45, align: 'center' });
    text(ctx, a.t('Page number', '01 / 05'), W - 70 * u, H - (a.phone ? H * 0.06 : 60 * u), { size: 12 * u, family: mono, colour: ink, alpha: 0.35, spacing: 0.3, align: 'right' });
    ctx.fillStyle = css(ink, 0.35); ctx.fillRect(70 * u, clockLine(a) + 70 * u, 40 * u, Math.max(1, u));
  },
};

// 4. Colour field: two flat fields meet at a horizon; the board rests on the floor with a long shadow.
const horizon = {
  name: 'Colour field', blurb: 'Two flat colour fields meet at a soft horizon; the board throws a long shadow.',
  defaults: { wall: '#e9b8a0', floor: '#c97b5d', ink: '#3b1f14', note: 'colour field, no. 3' },
  frame(a) {
    const { W, H } = a, hz = H * (a.wide ? 0.64 : 0.63);
    return { hz, board: a.wide ? { x: W * 0.35, y: hz - H * 0.22, w: W * 0.3, h: H * 0.3 } : { x: W * 0.14, y: hz - H * 0.1, w: W * 0.72, h: H * 0.15 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, frame: { hz } } = a;
    const [wall, floor, ink] = a.cols([v.wall, v.floor, v.ink]);
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [[0, shade(wall, 0.06)], [(hz / H) * 0.85, wall], [hz / H - 0.01, mix(wall, floor, 0.4)], [hz / H + 0.03, floor], [1, shade(floor, -0.12)]]); ctx.fillRect(0, 0, W, H);
    glow(ctx, W * 0.25, H * 0.2, Math.max(W, H) * 0.5, [255, 250, 240], 0.25);
    grain(ctx, W, H, 0.06, 'overlay', 5);
    a.boards({ cast: { alpha: 0.22, skew: -1.4, flat: 0.32, blur: 10 * u, colour: shade(floor, -0.7) }, contact: { alpha: 0.35, spread: 0.52, height: 0.08, colour: shade(floor, -0.7) } });
    text(ctx, a.t('Note', a.title || v.note), 70 * u, H - (a.phone ? H * 0.07 : 64 * u), { size: 20 * u, family: a.fonts.serif, style: 'italic', colour: ink, alpha: 0.75 });
    const corner = a.t('Corner text', a.sub);
    if (corner) text(ctx, upper(corner), W - 70 * u, H - (a.phone ? H * 0.07 : 64 * u), { size: 13 * u, family: a.fonts.sans, colour: ink, alpha: 0.6, spacing: 0.3, align: 'right' });
  },
};

// 5. Ma: washi paper, a red sun, the board small and low, vertical type and a seal.
const ma = {
  name: 'Ma', blurb: 'Empty space on washi paper: a red sun, the board small and low, vertical type and a seal.',
  defaults: { paper: '#f2ede3', sun: '#c8102e', ink: '#1d1a17', word: 'quiet keys', seal: 'MK' },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.09, y: H * 0.56, w: W * 0.3, h: H * 0.26 } : { x: W * 0.08, y: H * 0.64, w: W * 0.62, h: H * 0.15 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, serif = a.fonts.serif;
    const [paper, sun, ink] = a.cols([v.paper, v.sun, v.ink]);
    ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = css(shade(paper, -0.25), 0.18); ctx.lineCap = 'round';
    for (let i = 0; i < 380; i++) { const x = r() * W, y = r() * H, l = range(r, 10, 50) * u, t = r() * TAU; ctx.lineWidth = range(r, 0.6, 1.6) * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(t) * l * 0.5 + 4 * u, y + Math.sin(t) * l * 0.5, x + Math.cos(t) * l, y + Math.sin(t) * l); ctx.stroke(); }
    grain(ctx, W, H, 0.06, 'multiply', 6);
    const sx = a.wide ? W * 0.66 : W * 0.64, sy = a.wide ? H * 0.36 : H * 0.42, sr = a.wide ? H * 0.16 : W * 0.19;
    ctx.fillStyle = css(sun); circle(ctx, sx, sy, sr); ctx.fill();
    a.boards({ shadow: { alpha: 0.16, blur: 24 * u, dy: 16 * u } });
    // a tapered brush line under the board
    const y0 = kb.y + kb.h + 46 * u, x0 = a.wide ? W * 0.05 : W * 0.06, x1 = a.wide ? W * 0.47 : W * 0.78;
    ctx.fillStyle = css(ink, 0.8); ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let k = 0; k <= 40; k++) { const t = k / 40; ctx.lineTo(x0 + (x1 - x0) * t, y0 - Math.sin(Math.PI * t) ** 0.6 * 4 * u * (1 - t * 0.5)); }
    for (let k = 40; k >= 0; k--) { const t = k / 40; ctx.lineTo(x0 + (x1 - x0) * t, y0 + Math.sin(Math.PI * t) ** 0.6 * 3 * u * (1 - t * 0.6)); }
    ctx.closePath(); ctx.fill();
    // vertical type
    const word = a.t('Word', a.title || v.word).toLowerCase(), vx = a.wide ? W * 0.88 : W * 0.88, step = 46 * u;
    let vy = a.wide ? H * 0.18 : clockLine(a) + 60 * u;
    for (const ch of word) { if (ch !== ' ') text(ctx, ch, vx, vy, { size: 34 * u, family: serif, weight: 300, colour: ink, align: 'center', baseline: 'middle' }); vy += ch === ' ' ? step * 0.7 : step; }
    const s = 64 * u, seal = upper(a.t('Seal', (a.sub || v.seal).slice(0, 2)).slice(0, 2));
    ctx.fillStyle = css(sun); rrect(ctx, vx - s / 2, vy + 10 * u, s, s, 6 * u); ctx.fill();
    text(ctx, seal, vx, vy + 10 * u + s / 2 + 2 * u, { size: 26 * u, family: serif, weight: 600, colour: paper, align: 'center', baseline: 'middle' });
  },
};

// 6. Window light: late sun through a window falls across a bare surface and the board.
const windowLight = {
  name: 'Window light', blurb: 'Late sun through a window: slanted panes of light and leaf shadows falling across the board and a bare surface.',
  defaults: { surface: '#e6d3bd', light: '#fff1d6', shade: '#6d5a66', ink: '#3c2f2b', panes: [3, 2], leaves: 'palm', depth: 0.62, note: 'late light, january', hour: '6:42 pm' },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.36, y: H * 0.36, w: W * 0.34, h: H * 0.32 } : { x: W * 0.14, y: H * 0.49, w: W * 0.72, h: H * 0.16 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a;
    const [surf, light, shd, ink] = a.cols([v.surface, v.light, v.shade, v.ink]), cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2;
    ctx.fillStyle = linear(ctx, 0, 0, W, H, [shade(mix(surf, light, 0.45), 0.04), surf]); ctx.fillRect(0, 0, W, H);
    grain(ctx, W, H, 0.06, 'multiply', 4);
    a.boards({ shadow: { colour: shade(shd, -0.45), alpha: 0.5, blur: 15 * u, dx: 30 * u, dy: 24 * u }, contact: { alpha: 0.18, spread: 0.52, height: 0.08, colour: shade(shd, -0.5) } });
    // everything outside the panes is in shade, over the board too
    const [nc, nr] = v.panes, pw = Math.max(kb.w * 0.44, 250 * u) * (a.wide ? 1 : 0.95), ph = (a.wide ? 0.4 : 0.235) * H, bar = 26 * u, skew = -0.42, rise = 0.13;
    const at = (x, y) => [cx + x + y * skew + 40 * u, cy + y + x * rise * -1]; // the window, slanted across the surface
    const x0 = -(nc * pw + (nc - 1) * bar) / 2, y0 = -(nr * ph + (nr - 1) * bar) / 2 - (a.wide ? 20 * u : 30 * u);
    const seeds = Array.from({ length: 200 }, () => r());
    const mask = (c) => {
      let s = 0; const q = () => seeds[s++ % seeds.length];
      c.fillStyle = css(shd); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
      for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) { const x = x0 + i * (pw + bar), y = y0 + j * (ph + bar); poly(c, [at(x, y), at(x + pw, y), at(x + pw, y + ph), at(x, y + ph)]); c.fill(); }
      c.globalCompositeOperation = 'source-over'; c.fillStyle = css(shd); c.strokeStyle = css(shd); c.lineCap = 'round';
      const n = v.leaves === 'none' ? 0 : Math.round((v.leaves === 'palm' ? 3 : 5) * a.dense);
      for (let k = 0; k < n; k++) { // branches reach in from the right-hand top corner
        const [ox, oy] = at(-x0 + 60 * u - k * pw * 0.2, y0 - 70 * u + k * ph * 0.34), ang = Math.PI * (0.78 + q() * 0.2), L = pw * (0.95 + q() * 0.5);
        const pt = (t) => [ox + Math.cos(ang) * L * t, oy + Math.sin(ang) * L * t + t * t * L * 0.22];
        c.lineWidth = 5 * u; c.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) c.lineTo(...pt(t)); c.stroke();
        const m = v.leaves === 'palm' ? 22 : 13;
        for (let i = 2; i < m; i++) { const t = i / m, [px, py] = pt(t), l = v.leaves === 'palm' ? L * 0.4 * Math.sin(Math.PI * (0.15 + t * 0.78)) : L * (0.2 + q() * 0.14); for (const sd of [-1, 1]) { if (v.leaves !== 'palm' && (i + (sd > 0)) % 2) continue; c.save(); c.translate(px, py); c.rotate(ang + 0.3 + sd * (v.leaves === 'palm' ? 0.85 - t * 0.35 : 0.5 + q() * 0.7)); c.beginPath(); c.moveTo(0, 0); const w = l * (v.leaves === 'palm' ? 0.07 : 0.13); c.quadraticCurveTo(l * 0.45, -w, l, 0); c.quadraticCurveTo(l * 0.45, w, 0, 0); c.fill(); c.restore(); } }
      }
    };
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.translate(W / 2, H / 2); ctx.scale(1.04, 1.04); ctx.translate(-W / 2, -H / 2); // (a little bigger, so the blur's soft edge stays off screen)
    a.blurLayer(mask, 0.0028, v.depth); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; glow(ctx, cx, cy, Math.max(kb.w, kb.h) * 1.1, light, 0.5); ctx.restore();
    const y = H - (a.phone ? H * 0.075 : 70 * u);
    text(ctx, a.t('Note', a.title || v.note), 76 * u, y, { size: 30 * u, maxW: W * 0.5, family: a.fonts.serif, style: 'italic', weight: 400, colour: shade(light, 0.3), alpha: 0.95 });
    text(ctx, a.t('Hour', a.sub || v.hour), W - 76 * u, y, { size: 20 * u, maxW: W * 0.3, family: a.fonts.sans, weight: 500, colour: shade(light, 0.3), alpha: 0.85, align: 'right' });
  },
};

export default {
  id: 'minimal', name: 'Minimalism',
  icon: '<rect width="64" height="30" fill="#efebe4"/><circle cx="46" cy="11" r="6" fill="#c8102e"/><rect x="12" y="16" width="20" height="7" rx="1" fill="#9a9a9a"/><path d="M10 26h26" stroke="#1d1c1a" stroke-width=".6"/>',
  layouts: { gallery, swiss, dark, horizon, ma, window: windowLight },
};
