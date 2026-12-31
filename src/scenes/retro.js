// Retrofuturism: the future as the past imagined it, from 1950s atomic optimism to 1980s neon.
import { TAU, css, mix, shade, range, clamp, poly, rrect, sparkle, linear, radial, glow, grain, scanlines, vignette, dots, text, fit, measure, circle, line, upper, clockLine, blob, grow, scatterBoxes, pick } from './kit.js';

const WHITE = [255, 255, 255];

// Chrome type: a dark extrusion under a mirrored sky-and-ground gradient with a bright edge.
function chromeText(ctx, str, x, y, size, family, o = {}) {
  const sp = o.spacing ?? 0.04;
  for (let k = 7; k >= 1; k--) text(ctx, str, x, y + k * size * 0.011, { size, family, colour: o.edge ?? [36, 8, 64], align: 'center', spacing: sp });
  const g = linear(ctx, 0, y - size * 0.76, 0, y + size * 0.04, [[0, [236, 248, 255]], [0.44, [118, 168, 255]], [0.5, [28, 16, 70]], [0.57, [255, 108, 208]], [0.82, [255, 222, 246]], [1, WHITE]]);
  text(ctx, str, x, y, { size, family, colour: g, align: 'center', spacing: sp, stroke: WHITE, strokeWidth: Math.max(1, size * 0.016) });
}
function neonText(ctx, str, x, y, size, family, col, o = {}) {
  const base = { size, family, style: o.style ?? 'italic', weight: o.weight ?? 600, align: 'center', rotate: o.rotate ?? 0 };
  text(ctx, str, x, y, { ...base, colour: col, shadow: { colour: col, alpha: 1, blur: size * 0.45 } });
  text(ctx, str, x, y, { ...base, colour: mix(col, WHITE, 0.6) });
}

// 1. Synthwave sunset: a striped sun, neon mountains and a glowing grid floor.
const synthwave = {
  name: 'Synthwave sunset', blurb: 'An outrun sunset: a striped sun, neon mountains, a glowing grid floor and a chrome title.',
  defaults: { sky: ['#0b0221', '#3b0a5c', '#ff3d81'], sun: ['#ffe45e', '#ff8a3d', '#ff2a6d'], grid: '#ff3df2', floor: '#12022b', word: 'OUTRUN', script: 'night drive' },
  frame(a) {
    const { W, H } = a, hz = H * (a.wide ? 0.65 : 0.66);
    return { hz, board: a.wide ? { x: W * 0.31, y: H * 0.34, w: W * 0.38, h: H * 0.42 } : { x: W * 0.08, y: H * 0.51, w: W * 0.84, h: H * 0.19 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { hz } } = a;
    const [s0, s1, s2, sunA, sunB, sunC, neon, floor] = a.cols([...v.sky, ...v.sun, v.grid, v.floor]);
    const sky = linear(ctx, 0, 0, 0, hz, [[0, s0], [0.55, s1], [1, s2]]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz);
    for (let i = 0; i < 260 * a.dense; i++) { const x = r() * W, y = r() * hz * 0.75, s = range(r, 0.6, 2) * u; ctx.fillStyle = css(WHITE, range(r, 0.3, 0.9) * (1 - y / hz)); ctx.fillRect(x, y, s, s); }
    // the sun, cut into stripes that thicken toward the horizon
    const R = a.wide ? H * 0.34 : W * 0.37, sx = W / 2, sy = hz - R * (a.wide ? 0.4 : 0.48);
    glow(ctx, sx, sy, R * 2.3, sunC, 0.4);
    ctx.save(); circle(ctx, sx, sy, R); ctx.clip();
    ctx.fillStyle = linear(ctx, 0, sy - R, 0, sy + R * 0.6, [sunA, sunB, sunC]); ctx.fillRect(sx - R, sy - R, 2 * R, 2 * R);
    ctx.fillStyle = sky;
    const y0 = Math.min(sy, kb.y - R * (a.wide ? 0.3 : 0.4)); // start where they show above the board
    for (let k = 0; k < 9; k++) { const t = k / 8, y = y0 + (hz - y0) * t ** 0.9; ctx.fillRect(sx - R, y, 2 * R, R * (0.014 + t * 0.07)); }
    ctx.restore();
    // mountains with neon ridges, low in the middle so the sun shows
    [[mix(s1, floor, 0.45), 0.2, 0.5], [floor, 0.11, 0.95]].forEach(([col, amp, alpha]) => {
      const pts = [[0, hz]]; let x = -20 * u;
      while (x < W + 20 * u) { x += range(r, 40, 120) * u; const mid = clamp(Math.abs(x - sx) / (R * 1.1), 0, 1); pts.push([x, hz - r() ** 1.4 * amp * H * (a.wide ? 1 : 0.55) * (0.15 + 0.85 * mid ** 2)]); }
      pts.push([W, hz]);
      poly(ctx, pts); ctx.fillStyle = css(col); ctx.fill();
      ctx.save(); ctx.strokeStyle = css(neon, alpha); ctx.lineWidth = 2 * u; ctx.lineJoin = 'round'; ctx.shadowColor = css(neon); ctx.shadowBlur = 12 * u;
      ctx.beginPath(); pts.slice(1, -1).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); ctx.restore();
    });
    // the floor and its grid
    ctx.fillStyle = linear(ctx, 0, hz, 0, H, [shade(floor, 0.12), floor]); ctx.fillRect(0, hz, W, H - hz);
    ctx.save(); ctx.beginPath(); ctx.rect(0, hz, W, H - hz); ctx.clip();
    const step = Math.max(W, H) * 0.06;
    const gridPath = () => {
      ctx.beginPath();
      for (let k = 1; k <= 16; k++) { const y = hz + (H - hz) * 1.05 * (k / 16) ** 2.1; ctx.moveTo(0, y); ctx.lineTo(W, y); }
      for (let k = -30; k <= 30; k++) { ctx.moveTo(sx + k * step * 0.06, hz); ctx.lineTo(sx + k * step, H); }
    };
    gridPath(); ctx.lineWidth = 7 * u; ctx.strokeStyle = css(neon, 0.18); ctx.stroke();
    gridPath(); ctx.lineWidth = 2 * u; ctx.strokeStyle = css(mix(neon, WHITE, 0.25), 0.95); ctx.stroke();
    ctx.fillStyle = linear(ctx, 0, hz, 0, hz + (H - hz) * 0.4, [[0, floor, 1], [1, floor, 0]]); ctx.fillRect(0, hz, W, (H - hz) * 0.4);
    ctx.restore();
    ctx.save(); ctx.shadowColor = css(neon); ctx.shadowBlur = 16 * u; ctx.fillStyle = css(mix(neon, WHITE, 0.5)); ctx.fillRect(0, hz - 1.5 * u, W, 3 * u); ctx.restore();
    a.boards({ shadow: { alpha: 0.55, blur: 30 * u, dy: 14 * u }, rim: { colour: neon, size: 26 * u, alpha: 0.8 }, reflection: { alpha: 0.26 } });
    // chrome title with a neon script word
    const word = a.t('Title', a.title || v.word), ty = a.wide ? H * 0.21 : clockLine(a) + 150 * u;
    const size = fit(ctx, word, a.fonts.wide, a.wide ? W * 0.52 : W * 0.86, a.wide ? 150 * u : 118 * u, 400, 'normal', 0.04);
    chromeText(ctx, word, W / 2, ty, size, a.fonts.wide);
    ctx.fillStyle = css(WHITE, 0.95); sparkle(ctx, W / 2 - measure(ctx, word, size, a.fonts.wide, 400, 'normal', 0.04) * 0.42, ty - size * 0.66, size * 0.22); ctx.fill();
    neonText(ctx, a.t('Neon script', a.sub || v.script), W / 2 + size * 1.1, ty + size * 0.5, size * 0.55, a.fonts.serif, neon, { rotate: -0.1 });
    grain(ctx, W, H, 0.05, 'overlay', 21);
  },
};

// Googie shapes
function boomerang(ctx, x, y, s, rot, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
  ctx.moveTo(-s, s * 0.1); ctx.quadraticCurveTo(-s * 0.35, -s * 0.6, 0, -s * 0.28); ctx.quadraticCurveTo(s * 0.35, -s * 0.6, s, s * 0.1);
  ctx.quadraticCurveTo(s * 0.4, -s * 0.22, 0, s * 0.04); ctx.quadraticCurveTo(-s * 0.4, -s * 0.22, -s, s * 0.1); ctx.closePath();
  ctx.fillStyle = css(col); ctx.fill(); ctx.restore();
}
function sputnik(ctx, x, y, s, col, ink) {
  const n = 10; ctx.save(); ctx.strokeStyle = css(ink); ctx.lineWidth = Math.max(1, s * 0.035); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const t = (i / n) * TAU + 0.2, l = s * (i % 2 ? 0.62 : 1); line(ctx, x, y, x + Math.cos(t) * l, y + Math.sin(t) * l); circle(ctx, x + Math.cos(t) * l, y + Math.sin(t) * l, s * 0.075); ctx.fillStyle = css(i % 3 ? ink : col); ctx.fill(); }
  circle(ctx, x, y, s * 0.18); ctx.fillStyle = css(col); ctx.fill(); ctx.restore();
}
function atom(ctx, x, y, s, col, ink, u) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = css(ink); ctx.lineWidth = Math.max(1.5 * u, s * 0.035);
  for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate((i * Math.PI) / 3); ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.34, 0, 0, TAU); ctx.stroke(); circle(ctx, s, 0, s * 0.07); ctx.fillStyle = css(col); ctx.fill(); ctx.restore(); }
  circle(ctx, 0, 0, s * 0.16); ctx.fillStyle = css(col); ctx.fill(); ctx.restore();
}

// 2. Atomic age: 1950s Googie optimism with a slanted sign pointing at the board.
const atomic = {
  name: 'Atomic age', blurb: '1950s Googie optimism: boomerangs, starbursts and atoms on cream, with a slanted sign pointing at the board.',
  defaults: { paper: '#f4e7c5', colours: ['#2bb3a3', '#f2683c', '#f4c044', '#e8a3b5'], ink: '#2a2623', word: 'Atomic', line2: 'KEYBOARDS OF TOMORROW', tag: 'EST. 1958 · OPEN ALL NIGHT' },
  frame(a) {
    const { W, H, u } = a;
    return a.wide ? { sign: { x: W * 0.06, y: H * 0.13, w: Math.min(W * 0.27, 620 * u), h: H * 0.36 }, board: { x: W * 0.38, y: H * 0.25, w: W * 0.48, h: H * 0.5 } }
      : { sign: { x: W * 0.1, y: clockLine(a) + H * 0.025, w: W * 0.8, h: H * 0.13 }, board: { x: W * 0.08, y: H * 0.52, w: W * 0.84, h: H * 0.2 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { sign } } = a, serif = a.fonts.serif, g = a.fonts.grotesk;
    const [paper, c0, c1, c2, c3, ink] = a.cols([v.paper, ...v.colours, v.ink]);
    ctx.fillStyle = css(paper); ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 170 * a.dense; i++) { // 1950s fabric: tiny stars, dots and dashes
      const x = r() * W, y = r() * H, k = r(); ctx.fillStyle = css(ink, 0.16);
      if (k < 0.4) { sparkle(ctx, x, y, range(r, 5, 10) * u); ctx.fill(); } else if (k < 0.75) { circle(ctx, x, y, range(r, 2, 4) * u); ctx.fill(); } else { ctx.save(); ctx.translate(x, y); ctx.rotate(r() * TAU); ctx.fillRect(-8 * u, -1.5 * u, 16 * u, 3 * u); ctx.restore(); }
    }
    // two kidney shapes behind the board
    const cx = kb.x + kb.w / 2, cy = kb.y + kb.h / 2, R = kb.w * 0.6, sy = clamp((kb.h * 0.55 + 90 * u) / R, 0.3, 1);
    ctx.fillStyle = css(c2); blob(ctx, cx + 46 * u, cy + 40 * u, R, r, 0.2, 7, sy); ctx.fill();
    ctx.fillStyle = css(c0); blob(ctx, cx, cy, R * 0.96, r, 0.2, 7, sy); ctx.fill();
    // scattered Googie bits
    const tagBox = a.wide ? { x: sign.x, y: sign.y + sign.h + 100 * u, w: 520 * u, h: 50 * u } : { x: W * 0.12, y: H * 0.88 - 34 * u, w: W * 0.76, h: 50 * u };
    const spots = scatterBoxes(a, Math.round(11 * a.dense), () => [170 * u, 170 * u], 24 * u, [grow(sign, 40 * u), { x: cx - R, y: cy - R * sy, w: 2 * R, h: 2 * R * sy }, tagBox]);
    spots.forEach((b, i) => {
      const x = b.x + b.w / 2, y = b.y + b.h / 2, s = b.w * range(r, 0.32, 0.46), kind = i % 5, col = [c1, c0, c2, c3][i % 4];
      if (kind === 0 || kind === 3) boomerang(ctx, x, y, s * 1.1, range(r, -0.8, 0.8), col);
      else if (kind === 1) sputnik(ctx, x, y, s, col, ink);
      else if (kind === 2) atom(ctx, x, y, s, col, ink, u);
      else { ctx.fillStyle = css(col); sparkle(ctx, x, y, s); ctx.fill(); ctx.fillStyle = css(ink); sparkle(ctx, x + s * 0.7, y - s * 0.6, s * 0.3); ctx.fill(); }
    });
    // an arrow of bulbs from the sign to the board
    const ax0 = a.wide ? sign.x + sign.w * 0.7 : sign.x + sign.w * 0.5, ay0 = sign.y + sign.h + 30 * u;
    const ax1 = a.wide ? kb.x - 40 * u : cx, ay1 = a.wide ? kb.y + kb.h * 0.62 : kb.y - 50 * u;
    const qx = a.wide ? ax0 + 20 * u : ax0 - W * 0.25, qy = a.wide ? ay1 : (ay0 + ay1) / 2;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = css(ink); ctx.lineWidth = 26 * u;
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.quadraticCurveTo(qx, qy, ax1, ay1); ctx.stroke();
    const at = (t) => [(1 - t) ** 2 * ax0 + 2 * (1 - t) * t * qx + t * t * ax1, (1 - t) ** 2 * ay0 + 2 * (1 - t) * t * qy + t * t * ay1];
    for (let k = 0; k <= 14; k++) { const [px, py] = at(k / 14); circle(ctx, px, py, 6.5 * u); ctx.fillStyle = css(k % 2 ? c2 : paper); ctx.fill(); }
    const [ex, ey] = at(1), [px, py] = at(0.94), ang = Math.atan2(ey - py, ex - px), hs = 44 * u;
    ctx.translate(ex, ey); ctx.rotate(ang); poly(ctx, [[hs * 0.8, 0], [-hs * 0.3, -hs * 0.75], [-hs * 0.3, hs * 0.75]]); ctx.fillStyle = css(c1); ctx.fill(); ctx.lineWidth = 5 * u; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    a.boards({ hard: { colour: ink, dx: 16 * u, dy: 16 * u }, outline: { colour: paper, width: 9 * u } });
    // the sign: a slanted board with a starburst, and a band under it
    const sh = sign.h * 0.64, skew = -0.18;
    ctx.save(); ctx.translate(sign.x + sign.w / 2, sign.y + sh / 2); ctx.transform(1, 0, skew, 1, 0, 0);
    ctx.fillStyle = css(ink); rrect(ctx, -sign.w / 2 + 14 * u, -sh / 2 + 14 * u, sign.w, sh, 22 * u); ctx.fill();
    ctx.fillStyle = css(c1); rrect(ctx, -sign.w / 2, -sh / 2, sign.w, sh, 22 * u); ctx.fill();
    ctx.lineWidth = 5 * u; ctx.strokeStyle = css(paper); rrect(ctx, -sign.w / 2 + 16 * u, -sh / 2 + 16 * u, sign.w - 32 * u, sh - 32 * u, 12 * u); ctx.stroke();
    const word = a.t('Sign', a.title || v.word), ws = fit(ctx, word, serif, sign.w * 0.8, sh * 0.62, 900, 'italic');
    text(ctx, word, 0, ws * 0.34, { size: ws, family: serif, weight: 900, style: 'italic', colour: paper, align: 'center', shadow: { colour: ink, alpha: 0.5, blur: 0, x: 5 * u, y: 5 * u } });
    const bh = sign.h * 0.22, by = sh / 2 + 22 * u;
    ctx.fillStyle = css(ink); ctx.fillRect(-sign.w * 0.42 + 10 * u, by + 10 * u, sign.w * 0.84, bh);
    ctx.fillStyle = css(c0); ctx.fillRect(-sign.w * 0.42, by, sign.w * 0.84, bh);
    text(ctx, upper(a.t('Band', a.sub || v.line2)), 0, by + bh / 2 + 2 * u, { size: bh * 0.42, maxW: sign.w * 0.76, family: g, weight: 700, colour: paper, align: 'center', baseline: 'middle', spacing: 0.12 });
    ctx.restore();
    sputnik(ctx, sign.x + sign.w * 0.98, sign.y + 4 * u, Math.min(80 * u, sign.h * 0.25), c2, ink);
    text(ctx, a.t('Tag line', v.tag), a.wide ? sign.x : W / 2, a.wide ? sign.y + sign.h + 130 * u : H * 0.88, { size: 18 * u, maxW: a.wide ? sign.w * 1.3 : W * 0.86, family: g, weight: 600, colour: ink, alpha: 0.7, spacing: 0.25, align: a.wide ? 'left' : 'center' });
    grain(ctx, W, H, 0.08, 'multiply', 12);
  },
};

// Text set around a circle, starting at the top (clockwise) or along the bottom (counter-clockwise).
function arcText(ctx, str, x, y, R, size, family, col, o = {}) {
  ctx.save(); ctx.font = `${o.weight ?? 600} ${size}px ${family}`; ctx.fillStyle = css(col); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const sp = size * (o.spacing ?? 0.2), widths = [...str].map((ch) => ctx.measureText(ch).width + sp), total = widths.reduce((s, w) => s + w, 0);
  const bottom = !!o.bottom;
  let t = (o.at ?? (bottom ? Math.PI / 2 : -Math.PI / 2)) + ((bottom ? 1 : -1) * total) / (2 * R);
  [...str].forEach((ch, i) => {
    const d = widths[i] / R, m = t + (bottom ? -d / 2 : d / 2);
    ctx.save(); ctx.translate(x + Math.cos(m) * R, y + Math.sin(m) * R); ctx.rotate(m + (bottom ? -Math.PI / 2 : Math.PI / 2)); ctx.fillText(ch, 0, 0); ctx.restore();
    t += bottom ? -d : d;
  });
  ctx.restore();
}

// 3. Mission control: the board in orbit, with telemetry callouts, orbits and a patch.
const mission = {
  name: 'Mission control', blurb: 'A 1960s space mission: the board in orbit over a blue planet, with telemetry callouts, orbit lines and a mission patch.',
  defaults: { space: ['#040b1c', '#0e2348'], planet: ['#7fe0d4', '#2a6fb0', '#0b1d3a'], ink: '#f1ead8', accent: '#ff7a1a', code: 'MKP-1', mission: 'KEYBOARD MISSION', clock: 'T+ 00:42:17', telemetry: [['ALT', '408 KM'], ['VEL', '7.66 KM/S'], ['INC', '51.6°'], ['KEYS', '104 / 104 OK']], callouts: [['KEYCAP ARRAY', '104 UNITS'], ['SWITCH ASSY', 'TACTILE'], ['POWER', 'USB-C 5V']] },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.33, y: H * 0.23, w: W * 0.36, h: H * 0.4 } : { x: W * 0.1, y: H * 0.43, w: W * 0.8, h: H * 0.17 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, mono = a.fonts.mono, wide = a.fonts.wide;
    const [sp0, sp1, p0, p1, p2, ink, acc] = a.cols([...v.space, ...v.planet, v.ink, v.accent]);
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [sp0, sp1]); ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 320 * a.dense; i++) { const x = r() * W, y = r() * H, s = range(r, 0.6, 2.2) * u; ctx.fillStyle = css(WHITE, range(r, 0.25, 0.9)); ctx.fillRect(x, y, s, s); }
    for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * H * 0.6; ctx.fillStyle = css(WHITE, 0.85); sparkle(ctx, x, y, range(r, 6, 12) * u); ctx.fill(); }
    // the planet
    const PR = a.wide ? W * 0.56 : W * 0.95, pcx = W * (a.wide ? 0.5 : 0.5), pcy = H + PR * (a.wide ? 0.69 : 0.58);
    glow(ctx, pcx, pcy, PR * 1.12, p0, 0.35);
    ctx.save(); circle(ctx, pcx, pcy, PR); ctx.clip();
    ctx.fillStyle = radial(ctx, pcx, pcy, PR * 0.2, PR, [[0, p1], [0.8, mix(p1, p2, 0.3)], [1, p0]], pcx - PR * 0.2, pcy - PR * 0.6); ctx.fillRect(pcx - PR, pcy - PR, 2 * PR, 2 * PR);
    ctx.strokeStyle = css(WHITE, 0.12); ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) { ctx.lineWidth = range(r, 6, 22) * u; ctx.beginPath(); ctx.ellipse(pcx + range(r, -0.3, 0.3) * PR, pcy - PR * range(r, 0.82, 0.98), PR * range(r, 0.15, 0.4), PR * 0.025, range(r, -0.06, 0.06), 0, Math.PI); ctx.stroke(); }
    ctx.fillStyle = linear(ctx, pcx - PR, 0, pcx + PR, 0, [[0, sp0, 0.6], [0.5, sp0, 0], [1, sp0, 0.6]]); ctx.fillRect(pcx - PR, pcy - PR, 2 * PR, 2 * PR);
    ctx.restore();
    ctx.save(); ctx.shadowColor = css(p0); ctx.shadowBlur = 30 * u; ctx.lineWidth = 3 * u; ctx.strokeStyle = css(mix(p0, WHITE, 0.4), 0.8); circle(ctx, pcx, pcy, PR); ctx.stroke(); ctx.restore();
    // orbits through the board
    const bcx = kb.x + kb.w / 2, bcy = kb.y + kb.h / 2;
    ctx.save(); ctx.setLineDash([10 * u, 9 * u]); ctx.lineWidth = 1.6 * u;
    [[1.32, 0], [1.6, -0.05], [1.18, 0.06]].forEach(([k, tilt], i) => {
      ctx.save(); ctx.translate(pcx, pcy); ctx.rotate(tilt); ctx.beginPath(); ctx.ellipse(0, 0, PR * k, pcy - bcy + (i - 1) * 70 * u, 0, Math.PI, TAU); ctx.strokeStyle = css(ink, i ? 0.22 : 0.4); ctx.stroke(); ctx.restore();
    });
    ctx.restore();
    { const t = Math.PI * 1.22, sx = pcx + Math.cos(t) * PR * 1.6, sy = pcy + Math.sin(t) * (pcy - bcy); // a satellite on the outer orbit
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.4); ctx.fillStyle = css(ink); ctx.fillRect(-6 * u, -6 * u, 12 * u, 12 * u); ctx.fillStyle = css(p1); ctx.fillRect(-34 * u, -4 * u, 24 * u, 8 * u); ctx.fillRect(10 * u, -4 * u, 24 * u, 8 * u); ctx.restore(); }
    a.boards({ rim: { colour: p0, size: 30 * u, alpha: 0.45 }, shadow: { alpha: 0.5, blur: 40 * u, dy: 24 * u } });
    // callouts with leader lines
    const anchors = [[0.16, 0.42], [0.55, 0.22], [0.86, 0.7]];
    const labels = a.wide ? [[kb.x - 90 * u, Math.max(kb.y + kb.h * 0.08, 440 * u), 'right'], [kb.x + kb.w * 0.72, kb.y - 80 * u, 'left'], [kb.x + kb.w + 90 * u, kb.y + kb.h + 40 * u, 'left']] // clear of the telemetry
      : [[W * 0.07, kb.y - 150 * u, 'left'], [W * 0.93, kb.y - 70 * u, 'right'], [W * 0.93, kb.y + kb.h + 90 * u, 'right']];
    v.callouts.slice(0, 3).forEach(([name, val], i) => {
      const ax = kb.x + kb.w * anchors[i][0], ay = kb.y + kb.h * anchors[i][1], [lx, ly, al] = labels[i], ex = al === 'right' ? lx + 16 * u : lx - 16 * u;
      ctx.strokeStyle = css(ink, 0.85); ctx.lineWidth = 1.6 * u;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex + (ax > ex ? 40 : -40) * u, ly - 8 * u); ctx.lineTo(ex, ly - 8 * u); ctx.stroke();
      circle(ctx, ax, ay, 9 * u); ctx.stroke(); circle(ctx, ax, ay, 3 * u); ctx.fillStyle = css(acc); ctx.fill();
      text(ctx, a.t(`Callout ${i + 1}`, name), lx, ly - 20 * u, { size: 16 * u, maxW: 300 * u, family: mono, colour: ink, alpha: 0.8, spacing: 0.15, align: al });
      text(ctx, a.t(`Callout ${i + 1} value`, val), lx, ly + 20 * u, { size: 22 * u, maxW: 300 * u, family: mono, weight: 600, colour: acc, align: al });
    });
    // telemetry
    const tx = a.wide ? 80 * u : W * 0.07, ty = a.wide ? 100 * u : H * 0.66;
    const code = a.t('Mission code', v.code), mission = a.t('Mission name', v.mission);
    text(ctx, `${code}  ·  ${mission}`, tx, ty, { size: 17 * u, family: mono, colour: acc, spacing: 0.2 });
    text(ctx, a.t('Clock', v.clock), tx - 3 * u, ty + 62 * u, { size: 54 * u, maxW: a.wide ? W * 0.3 : W - 2 * tx, family: mono, weight: 500, colour: ink });
    v.telemetry.forEach(([k, val], i) => {
      const y = ty + 112 * u + i * 38 * u;
      ctx.fillStyle = css(ink, 0.18); ctx.fillRect(tx, y - 26 * u, 330 * u, Math.max(1, u));
      text(ctx, a.t(`Reading ${i + 1}`, k), tx, y, { size: 17 * u, maxW: 150 * u, family: mono, colour: ink, alpha: 0.6, spacing: 0.15 });
      text(ctx, a.t(`Reading ${i + 1} value`, val), tx + 330 * u, y, { size: 17 * u, maxW: 170 * u, family: mono, colour: ink, align: 'right' });
    });
    // mission patch
    const PRr = a.wide ? H * 0.15 : W * 0.15, px = a.wide ? W - 90 * u - PRr : W * 0.8, py = a.wide ? 90 * u + PRr : H * 0.75;
    circle(ctx, px, py, PRr); ctx.fillStyle = css(acc); ctx.fill();
    circle(ctx, px, py, PRr * 0.74); ctx.fillStyle = css(sp1); ctx.fill(); ctx.lineWidth = 3 * u; ctx.strokeStyle = css(ink); ctx.stroke();
    circle(ctx, px, py, PRr - 2 * u); ctx.lineWidth = 4 * u; ctx.strokeStyle = css(ink); ctx.stroke();
    arcText(ctx, a.t('Patch top', mission), px, py, PRr * 0.87, PRr * 0.13, wide, sp0, { weight: 400, spacing: 0.12 });
    arcText(ctx, a.t('Patch bottom', `${code} · ${new Date().getFullYear()}`), px, py, PRr * 0.87, PRr * 0.13, wide, sp0, { weight: 400, spacing: 0.12, bottom: true });
    ctx.save(); circle(ctx, px, py, PRr * 0.74); ctx.clip();
    circle(ctx, px, py + PRr * 0.95, PRr * 0.7); ctx.fillStyle = css(p1); ctx.fill();
    ctx.strokeStyle = css(ink); ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.ellipse(px, py + PRr * 0.1, PRr * 0.62, PRr * 0.2, -0.3, 0, TAU); ctx.stroke();
    ctx.fillStyle = css(ink); sparkle(ctx, px - PRr * 0.25, py - PRr * 0.3, PRr * 0.14); ctx.fill(); sparkle(ctx, px + PRr * 0.32, py - PRr * 0.12, PRr * 0.08); ctx.fill();
    rrect(ctx, px + PRr * 0.12, py - PRr * 0.02, PRr * 0.3, PRr * 0.12, PRr * 0.03); ctx.fill();
    ctx.restore();
    // corner brackets
    ctx.strokeStyle = css(ink, 0.45); ctx.lineWidth = 2 * u; const m = 36 * u, l = 60 * u;
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, dx, dy]) => { ctx.beginPath(); ctx.moveTo(x + dx * l, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * l); ctx.stroke(); });
    grain(ctx, W, H, 0.05, 'overlay', 23);
  },
};

// 4. Green screen: a phosphor terminal.
const crt = {
  name: 'Green screen', blurb: 'An old phosphor terminal: the board in glowing green, a boot log, a box-drawn window, scanlines and glass glare.',
  defaults: { tone: ['#020a04', '#0f5a22', '#39ff6a', '#d2ffdc'], os: 'MKP-OS 1.04', year: '(C) 1986', prompt: 'C:\\KEYS>', window: 'KEYBOARD.SYS', lines: ['MEMORY TEST ............ 640K OK', 'DETECTING KEYBOARD ....... FOUND', 'SWITCHES ........... 104 TACTILE', 'LOADING KEYMAP ............ DONE'], meters: [['THOCK', 0.72], ['CLACK', 0.41], ['WPM', 0.58]], keys: ['F1 HELP', 'F2 KEYMAP', 'F3 MACROS', 'F10 EXIT'] },
  frame(a) {
    const { W, H, u } = a;
    if (a.wide) { const win = { x: Math.max(W * 0.33, 640 * u), y: H * 0.14, w: 0, h: H * 0.68 }; win.w = W - 80 * u - win.x; return { win, board: { x: win.x + win.w * 0.06, y: win.y + win.h * 0.17, w: win.w * 0.88, h: win.h * 0.72 } }; }
    const win = { x: W * 0.06, y: H * 0.47, w: W * 0.88, h: H * 0.25 };
    return { win, board: { x: win.x + win.w * 0.06, y: win.y + win.h * 0.2, w: win.w * 0.88, h: win.h * 0.7 } };
  },
  draw(a) {
    const { ctx, W, H, u, v, frame: { win } } = a, mono = a.fonts.mono;
    const [t0, t1, t2, t3] = a.cols(v.tone);
    ctx.fillStyle = css(t0); ctx.fillRect(0, 0, W, H);
    glow(ctx, W / 2, H / 2, Math.max(W, H) * 0.7, t1, 0.25);
    const fs = 22 * u, lh = fs * 1.6, x0 = 80 * u;
    let y = a.wide ? 110 * u : clockLine(a) + 60 * u;
    const say = (s, o = {}) => { text(ctx, s, x0, y, { size: fs, family: mono, colour: o.colour ?? t2, maxW: a.wide ? win.x - x0 - 60 * u : W - 2 * x0 }); y += lh; };
    say(a.t('Header', `${v.os}  ${v.year}`), { colour: t3 }); say('');
    a.list('Boot log', v.lines).forEach((l) => say(l));
    say('');
    const meters = () => { v.meters.forEach(([k, f], i) => { // the bar follows the number typed in its value
      const name = a.t(`Meter ${i + 1}`, k), val = a.t(`Meter ${i + 1} value`, `${Math.round(f * 100)}%`), n = 16, on = Math.round(n * clamp((parseFloat(val) || 0) / 100, 0, 1));
      say(`${name.padEnd(6)} [${'#'.repeat(on)}${'.'.repeat(n - on)}] ${val.padStart(4)}`);
    }); };
    if (a.wide) { meters(); say(''); }
    const pw = text(ctx, `${a.t('Prompt', `${v.prompt} TYPE`)} `, x0, y, { size: fs, family: mono, colour: t2 });
    ctx.fillStyle = css(t2); ctx.fillRect(x0 + pw, y - fs * 0.85, fs * 0.6, fs);
    if (a.phone) { y = win.y + win.h + 80 * u; meters(); } // on a phone the meters sit under the window
    // a box-drawn window round the board
    ctx.save(); ctx.fillStyle = css(t0, 0.85); ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.strokeStyle = css(t2); ctx.lineWidth = 2.5 * u; ctx.strokeRect(win.x, win.y, win.w, win.h); ctx.strokeRect(win.x + 8 * u, win.y + 8 * u, win.w - 16 * u, win.h - 16 * u);
    const tl = `[ ${upper(a.t('Window title', a.title || v.window))} ]`, tw = measure(ctx, tl, fs, mono) + 30 * u;
    ctx.fillStyle = css(t2); ctx.fillRect(win.x + win.w / 2 - tw / 2, win.y - fs * 0.7, tw, fs * 1.4);
    text(ctx, tl, win.x + win.w / 2, win.y + fs * 0.05, { size: fs, family: mono, colour: t0, align: 'center', baseline: 'middle' });
    text(ctx, upper(a.t('Status', a.sub || 'STATUS: READY')), win.x + 30 * u, win.y + win.h - 30 * u, { size: fs * 0.8, family: mono, colour: t2, alpha: 0.8 });
    ctx.restore();
    a.boards({ look: { kind: 'tritone', colours: [t0, t1, t2, t3], contrast: 1.25 } });
    // the function key bar
    const by = a.wide ? H - 80 * u : H * 0.9;
    ctx.fillStyle = css(t2); ctx.fillRect(0, by - fs, W, fs * 1.6);
    const fkeys = a.list('Function keys', v.keys), kw = (W - 2 * x0) / fkeys.length;
    fkeys.forEach((k, i) => text(ctx, k, x0 + i * kw, by + fs * 0.25, { size: fs, family: mono, colour: t0, maxW: kw - 20 * u }));
    // phosphor and glass
    a.bloom(0.5);
    scanlines(ctx, W, H, Math.max(3, 4 * u), 0.28);
    ctx.fillStyle = linear(ctx, 0, 0, W * 0.6, H * 0.6, [[0, WHITE, 0.06], [0.5, WHITE, 0.015], [1, WHITE, 0]]); ctx.fillRect(0, 0, W, H);
    vignette(ctx, W, H, 0.85, 0.3);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); if (ctx.roundRect) ctx.roundRect(14 * u, 14 * u, W - 28 * u, H - 28 * u, 60 * u); else ctx.rect(14 * u, 14 * u, W - 28 * u, H - 28 * u);
    ctx.fillStyle = '#000'; ctx.fill('evenodd'); ctx.restore(); // the tube's rounded corners
  },
};

// Pulp pieces
function extruded(ctx, str, x, y, size, family, face, side, ink, depth, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -(o.slant ?? 0.18), 1, 0, 0);
  const n = Math.max(4, Math.round(depth / Math.max(1, size * 0.012))), base = { size, family, weight: 700, align: 'center', spacing: o.spacing ?? 0.01 };
  for (let k = n; k >= 0; k--) text(ctx, str, (k * depth * 0.75) / n, (k * depth) / n, { ...base, colour: ink, stroke: ink, strokeWidth: size * 0.09 }); // outline round the whole block
  for (let k = n; k >= 1; k--) text(ctx, str, (k * depth * 0.75) / n, (k * depth) / n, { ...base, colour: side });
  text(ctx, str, 0, 0, { ...base, colour: face, stroke: ink, strokeWidth: size * 0.05, strokeUnder: true });
  text(ctx, str, 0, 0, { ...base, colour: linear(ctx, 0, -size * 0.8, 0, 0, [[0, WHITE, 0.35], [0.5, WHITE, 0], [1, WHITE, 0]]) });
  ctx.restore();
}
function rocket(ctx, x, y, s, rot, body, fin, ink, flame) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = linear(ctx, 0, s * 0.5, 0, s * 1.6, [[0, flame[0], 0.95], [0.4, flame[1], 0.8], [1, flame[1], 0]]);
  ctx.beginPath(); ctx.moveTo(-s * 0.16, s * 0.48); ctx.quadraticCurveTo(0, s * 1.8, s * 0.16, s * 0.48); ctx.closePath(); ctx.fill();
  ctx.lineWidth = s * 0.035; ctx.strokeStyle = css(ink); ctx.lineJoin = 'round';
  for (const sx of [-1, 1]) { poly(ctx, [[sx * s * 0.13, s * 0.05], [sx * s * 0.42, s * 0.42], [sx * s * 0.4, s * 0.62], [sx * s * 0.12, s * 0.42]]); ctx.fillStyle = css(fin); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, -s * 0.75); ctx.bezierCurveTo(s * 0.3, -s * 0.45, s * 0.24, s * 0.3, s * 0.14, s * 0.48); ctx.lineTo(-s * 0.14, s * 0.48); ctx.bezierCurveTo(-s * 0.24, s * 0.3, -s * 0.3, -s * 0.45, 0, -s * 0.75); ctx.closePath();
  ctx.fillStyle = linear(ctx, -s * 0.25, 0, s * 0.25, 0, [shade(body, 0.35), body, shade(body, -0.3)]); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -s * 0.75); ctx.bezierCurveTo(s * 0.12, -s * 0.63, s * 0.18, -s * 0.52, s * 0.21, -s * 0.42); ctx.lineTo(-s * 0.21, -s * 0.42); ctx.bezierCurveTo(-s * 0.18, -s * 0.52, -s * 0.12, -s * 0.63, 0, -s * 0.75); ctx.fillStyle = css(fin); ctx.fill(); ctx.stroke();
  circle(ctx, 0, -s * 0.12, s * 0.09); ctx.fillStyle = css(mix(flame[0], WHITE, 0.5)); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function ringedPlanet(ctx, x, y, R, col, ringCol, ink, u, tilt = -0.35) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.lineWidth = R * 0.16; ctx.strokeStyle = css(ringCol); ctx.beginPath(); ctx.ellipse(0, 0, R * 1.75, R * 0.42, 0, Math.PI, TAU); ctx.stroke();
  ctx.fillStyle = radial(ctx, 0, 0, R * 0.1, R, [shade(col, 0.4), col, shade(col, -0.45)], -R * 0.35, -R * 0.4); circle(ctx, 0, 0, R); ctx.fill();
  ctx.save(); circle(ctx, 0, 0, R); ctx.clip(); ctx.strokeStyle = css(shade(col, -0.25), 0.5); for (let k = -3; k <= 3; k++) { ctx.lineWidth = R * 0.07; ctx.beginPath(); ctx.moveTo(-R, k * R * 0.26); ctx.lineTo(R, k * R * 0.26 + R * 0.05); ctx.stroke(); } ctx.restore();
  ctx.lineWidth = R * 0.16; ctx.strokeStyle = css(ringCol); ctx.beginPath(); ctx.ellipse(0, 0, R * 1.75, R * 0.42, 0, 0, Math.PI); ctx.stroke();
  ctx.lineWidth = Math.max(1, 1.5 * u); ctx.strokeStyle = css(ink, 0.5); ctx.beginPath(); ctx.ellipse(0, 0, R * 1.75 + R * 0.08, R * 0.42 + R * 0.08, 0, 0, Math.PI); ctx.stroke();
  ctx.restore();
}

// 5. Pulp cover: a 1950s sci-fi magazine cover on aged paper.
const pulp = {
  name: 'Pulp cover', blurb: 'A 1950s pulp sci-fi cover: dramatic sky and rays, a ringed planet, a rocket and an extruded headline, on aged paper.',
  defaults: { sky: ['#123f52', '#d9653b', '#f5c04e'], colours: ['#ffd23f', '#d7263d', '#1b998b', '#2e1f27'], paper: '#efe1c1', mag: 'AMAZING KEYBOARD TALES', headline: 'ATTACK OF THE CLACK!', price: '25¢', issue: 'VOL. 3 · NO. 12', credits: 'STARRING 104 KEYS · A TACTILE PRODUCTION' },
  frame(a) {
    const { W, H } = a;
    return { board: a.wide ? { x: W * 0.3, y: H * 0.36, w: W * 0.42, h: H * 0.48 } : { x: W * 0.07, y: H * 0.53, w: W * 0.86, h: H * 0.21 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb } = a, g = a.fonts.grotesk, serif = a.fonts.serif;
    const [s0, s1, s2, yel, red, teal, ink, paper] = a.cols([...v.sky, ...v.colours, v.paper]);
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [[0, s0], [0.62, s1], [0.86, s2]]); ctx.fillRect(0, 0, W, H);
    // rays from behind the board
    const cx = kb.x + kb.w / 2, cy = kb.y + kb.h * 0.45, n = 28, RR = Math.hypot(W, H);
    ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = css(yel);
    for (let i = 0; i < n; i += 2) { const t0 = (i / n) * TAU, t1 = ((i + 1) / n) * TAU; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(t0) * RR, cy + Math.sin(t0) * RR); ctx.lineTo(cx + Math.cos(t1) * RR, cy + Math.sin(t1) * RR); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    glow(ctx, cx, cy, Math.max(kb.w, kb.h) * 0.9, yel, 0.45);
    // ringed planet and a rocket
    const PR = a.wide ? H * 0.13 : W * 0.15;
    ringedPlanet(ctx, a.wide ? W * 0.86 : W * 0.8, a.wide ? H * 0.42 : H * 0.775, PR, teal, yel, ink, u);
    circle(ctx, a.wide ? W * 0.95 : W * 0.14, a.wide ? H * 0.3 : H * 0.5, PR * 0.28); ctx.fillStyle = css(shade(paper, -0.1)); ctx.fill();
    const rs = a.wide ? H * 0.17 : W * 0.16, rx = a.wide ? W * 0.12 : W * 0.22, ry = a.wide ? H * 0.5 : H * 0.79, rot = 0.75, dx = -Math.sin(rot), dy = Math.cos(rot);
    for (let i = 1; i <= 7; i++) { const d = rs * (0.95 + i * 0.3); circle(ctx, rx + dx * d, ry + dy * d, rs * (0.08 + i * 0.035)); ctx.fillStyle = css(paper, 0.55 - i * 0.05); ctx.fill(); } // smoke
    rocket(ctx, rx, ry, rs, rot, [235, 228, 210], red, ink, [yel, red]);
    // a rocky foreground
    const pts = [[0, H]]; let x = 0;
    while (x < W) { x += range(r, 60, 160) * u; pts.push([x, H * (a.wide ? 0.86 : 0.885) - r() ** 2 * H * (a.wide ? 0.06 : 0.03)]); }
    pts.push([W, H]); poly(ctx, pts); ctx.fillStyle = css(ink); ctx.fill();
    a.boards({ shadow: { alpha: 0.6, blur: 26 * u, dy: 22 * u, colour: ink }, rim: { colour: yel, size: 30 * u, alpha: 0.7 } });
    // masthead
    const top = a.wide ? 0 : clockLine(a) - 10 * u, mh = a.wide ? 92 * u : 110 * u;
    ctx.fillStyle = css(paper); ctx.fillRect(0, top, W, mh);
    ctx.fillStyle = css(red); ctx.fillRect(0, top + mh, W, 8 * u);
    text(ctx, a.t('Masthead', v.mag), a.wide ? 60 * u : W / 2, top + mh * 0.66, { size: mh * 0.5, maxW: a.wide ? W * 0.6 : W * 0.8, family: g, weight: 700, colour: red, spacing: 0.04, align: a.wide ? 'left' : 'center' });
    if (a.wide) text(ctx, a.t('Issue', v.issue), W - 230 * u, top + mh * 0.62, { size: 22 * u, maxW: W * 0.4 - 300 * u, family: g, weight: 600, colour: ink, spacing: 0.1, align: 'right' });
    const pcx = a.wide ? W - 120 * u : W * 0.86, pcy = top + mh + (a.wide ? 40 * u : 60 * u), pr = a.wide ? 62 * u : 56 * u;
    circle(ctx, pcx, pcy, pr); ctx.fillStyle = css(red); ctx.fill(); ctx.lineWidth = 4 * u; ctx.strokeStyle = css(paper); ctx.stroke();
    text(ctx, a.t('Price', v.price), pcx, pcy + 4 * u, { size: pr * 0.7, maxW: pr * 1.5, family: serif, weight: 900, colour: paper, align: 'center', baseline: 'middle' });
    // the headline
    const head = upper(a.t('Headline', a.title || v.headline));
    if (a.wide) {
      const size = fit(ctx, head, g, W * 0.74, 150 * u, 700, 'normal', 0.01);
      extruded(ctx, head, W / 2, mh + 60 * u + size * 0.8, size, g, yel, red, ink, size * 0.14);
    } else {
      const words = head.split(' '), half = Math.ceil(words.length / 2), l1 = words.slice(0, half).join(' '), l2 = words.slice(half).join(' ');
      const size = Math.min(fit(ctx, l1, g, W * 0.84, 150 * u, 700), fit(ctx, l2, g, W * 0.84, 150 * u, 700));
      extruded(ctx, l1, W / 2, top + mh + 70 * u + size * 0.8, size, g, yel, red, ink, size * 0.14);
      extruded(ctx, l2, W / 2, top + mh + 70 * u + size * 1.85, size, g, yel, red, ink, size * 0.14);
    }
    text(ctx, upper(a.t('Credits', a.sub || v.credits)), W / 2, H - (a.wide ? 46 * u : H * 0.06), { size: 22 * u, maxW: W * 0.9, family: g, weight: 700, colour: paper, spacing: 0.16, align: 'center' });
    // aged paper: halftone, sepia, scratches, worn edges
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; dots(ctx, 0, 0, W, H, 10 * u, mix(paper, [140, 90, 50], 0.35), () => 0.32, true);
    ctx.fillStyle = css(paper, 0.3); ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.strokeStyle = css(paper, 0.35); ctx.lineWidth = Math.max(1, u);
    for (let i = 0; i < 14; i++) { const x0 = r() * W, y0 = r() * H, t = range(r, -0.3, 0.3) + Math.PI / 2, l = range(r, 80, 400) * u; line(ctx, x0, y0, x0 + Math.cos(t) * l, y0 + Math.sin(t) * l); }
    for (let i = 0; i < 10; i++) { const side = i % 4, t = r(); glow(ctx, side === 0 ? t * W : side === 1 ? W : side === 2 ? t * W : 0, side === 0 ? 0 : side === 1 ? t * H : side === 2 ? H : t * H, range(r, 40, 120) * u, paper, 0.5); }
    vignette(ctx, W, H, 0.5, 0.35, [70, 40, 20]);
    grain(ctx, W, H, 0.12, 'multiply', 25);
  },
};

// 6. Glossy future: the mid-2000s idea of tomorrow; blue sky, green hills, glass bubbles and shiny buttons.
function glassOrb(ctx, x, y, R, tint, u) { // a soap-bubble sphere: clear in the middle, bright at the rim
  ctx.save(); circle(ctx, x, y, R); ctx.clip();
  ctx.fillStyle = radial(ctx, x, y, R * 0.2, R, [[0, WHITE, 0.04], [0.7, tint, 0.18], [0.92, tint, 0.55], [1, WHITE, 0.9]]); ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
  ctx.fillStyle = radial(ctx, x, y + R * 0.75, 0, R * 0.8, [[0, WHITE, 0.6], [1, WHITE, 0]]); ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
  ctx.fillStyle = linear(ctx, 0, y - R, 0, y, [[0, WHITE, 0.95], [1, WHITE, 0.08]]); ctx.beginPath(); ctx.ellipse(x, y - R * 0.48, R * 0.66, R * 0.4, 0, 0, TAU); ctx.fill(); ctx.restore();
  ctx.strokeStyle = css(WHITE, 0.75); ctx.lineWidth = Math.max(1, 1.5 * u); circle(ctx, x, y, R); ctx.stroke();
}
function gloss(ctx, b, rad, col, u) { // a gel button
  ctx.save(); ctx.shadowColor = css(shade(col, -0.75), 0.45); ctx.shadowBlur = 20 * u; ctx.shadowOffsetY = 8 * u; rrect(ctx, b.x, b.y, b.w, b.h, rad); ctx.fillStyle = linear(ctx, 0, b.y, 0, b.y + b.h, [[0, shade(col, 0.25)], [0.5, shade(col, -0.12)], [0.52, shade(col, -0.3)], [1, shade(col, 0.42)]]); ctx.fill(); ctx.restore();
  ctx.save(); rrect(ctx, b.x, b.y, b.w, b.h, rad); ctx.clip(); ctx.fillStyle = linear(ctx, 0, b.y, 0, b.y + b.h * 0.5, [[0, WHITE, 0.85], [1, WHITE, 0.2]]); rrect(ctx, b.x + b.h * 0.07, b.y + b.h * 0.05, b.w - b.h * 0.14, b.h * 0.44, rad * 0.8); ctx.fill(); ctx.restore();
  rrect(ctx, b.x, b.y, b.w, b.h, rad); ctx.lineWidth = 2 * u; ctx.strokeStyle = css(WHITE, 0.7); ctx.stroke();
}
const AERO = {
  note(ctx, s) { circle(ctx, -s * 0.2, s * 0.26, s * 0.15); ctx.fill(); circle(ctx, s * 0.24, s * 0.18, s * 0.15); ctx.fill(); poly(ctx, [[-s * 0.11, s * 0.26], [-s * 0.11, -s * 0.32], [s * 0.39, -s * 0.42], [s * 0.39, s * 0.18], [s * 0.31, s * 0.18], [s * 0.31, -s * 0.22], [-s * 0.03, -s * 0.15], [-s * 0.03, s * 0.26]]); ctx.fill(); },
  photo(ctx, s) { ctx.lineWidth = s * 0.07; rrect(ctx, -s * 0.4, -s * 0.3, s * 0.8, s * 0.6, s * 0.07); ctx.stroke(); circle(ctx, s * 0.18, -s * 0.11, s * 0.08); ctx.fill(); poly(ctx, [[-s * 0.34, s * 0.24], [-s * 0.1, -s * 0.08], [s * 0.07, s * 0.12], [s * 0.16, s * 0.03], [s * 0.34, s * 0.24]]); ctx.fill(); },
  keys(ctx, s) { ctx.lineWidth = s * 0.07; rrect(ctx, -s * 0.44, -s * 0.26, s * 0.88, s * 0.52, s * 0.08); ctx.stroke(); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) ctx.fillRect(-s * 0.32 + i * s * 0.14, -s * 0.14 + j * s * 0.13, s * 0.08, s * 0.08); ctx.fillRect(-s * 0.18, s * 0.12, s * 0.36, s * 0.07); },
  world(ctx, s) { ctx.lineWidth = s * 0.06; circle(ctx, 0, 0, s * 0.38); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.17, s * 0.38, 0, 0, TAU); ctx.stroke(); line(ctx, -s * 0.38, 0, s * 0.38, 0); line(ctx, -s * 0.32, -s * 0.19, s * 0.32, -s * 0.19); line(ctx, -s * 0.32, s * 0.19, s * 0.32, s * 0.19); },
};
const aero = {
  name: 'Glossy future', blurb: 'The mid-2000s idea of tomorrow: a bright sky, rolling green hills, glass bubbles, light ribbons and shiny gel buttons.',
  defaults: { sky: ['#0b63c9', '#38b3f2', '#d6f6ff'], hills: ['#c9f24b', '#4cb82c', '#0f7d3a'], glow: '#eaffb0', buttons: ['#1c8df0', '#59c12b', '#ff9417', '#12b5b0'], word: 'Tomorrow', line: 'is a clear blue sky away', menu: ['Music', 'Pictures', 'Keyboard', 'Network'], track: 'Now playing: Clear Skies', time: '2:04', orbs: 12 },
  frame(a) {
    const { W, H } = a, hz = H * (a.wide ? 0.68 : 0.67);
    return { hz, board: a.wide ? { x: W * 0.3, y: H * 0.3, w: W * 0.42, h: H * 0.42 } : { x: W * 0.09, y: H * 0.46, w: W * 0.82, h: H * 0.2 } };
  },
  draw(a) {
    const { ctx, W, H, u, r, v, kb, frame: { hz } } = a, sans = a.fonts.sans, cx = kb.x + kb.w / 2;
    const [s0, s1, s2, g0, g1, g2, gl] = a.cols([...v.sky, ...v.hills, v.glow]), btn = a.cols(v.buttons);
    ctx.fillStyle = linear(ctx, 0, 0, 0, hz, [[0, s0], [0.5, s1], [1, s2]]); ctx.fillRect(0, 0, W, H);
    const fx = W * (a.wide ? 0.8 : 0.8), fy = H * (a.wide ? 0.16 : 0.1); glow(ctx, fx, fy, Math.max(W, H) * 0.42, WHITE, 0.85);
    a.blurLayer((c) => { c.fillStyle = css(WHITE, 0.85); for (let i = 0; i < 6; i++) { const x = r() * W, y = hz * range(r, a.wide ? 0.42 : 0.7, 0.95), s = range(r, 60, 140) * u; for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse(x + (k - 3) * s * 0.6, y - Math.sin((k / 6) * Math.PI) * s * 0.4 + range(r, -10, 10) * u, s * 0.62, s * 0.4, 0, 0, TAU); c.fill(); } } }, 0.007, 0.8);
    // ribbons of light sweep across the sky
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) { const y0 = hz * range(r, 0.35, 0.95), y1 = hz * range(r, 0.05, 0.6), t = range(r, 26, 90) * u, bow = range(r, -0.35, 0.35) * H, col = i % 2 ? gl : mix(s2, WHITE, 0.4); ctx.fillStyle = linear(ctx, 0, 0, W, 0, [[0, col, 0], [0.45, col, 0.55], [1, col, 0.05]]); ctx.beginPath(); ctx.moveTo(-20, y0); ctx.bezierCurveTo(W * 0.3, y0 + bow, W * 0.65, y1 - bow, W + 20, y1); ctx.bezierCurveTo(W * 0.65, y1 - bow + t, W * 0.3, y0 + bow + t * 2, -20, y0 + t * 0.4); ctx.fill(); } ctx.restore();
    // a glass city far off
    const n = Math.round(W / (62 * u)); for (let i = 0; i < n; i++) { const x = (i + r() * 0.7) * 62 * u, d = Math.abs(x - W * 0.2) / W, h = range(r, 40, 230) * u * Math.max(0.12, 1 - d * 1.9), w = range(r, 26, 48) * u, y = hz + 20 * u - h; ctx.fillStyle = linear(ctx, x, 0, x + w, 0, [[0, WHITE, 0.75], [0.5, s1, 0.5], [1, WHITE, 0.35]]); ctx.beginPath(); ctx.moveTo(x, hz + 60 * u); ctx.lineTo(x, y + w * 0.6); ctx.quadraticCurveTo(x, y, x + w, y); ctx.lineTo(x + w, hz + 60 * u); ctx.fill(); }
    const turbine = (x, y, s, t0) => { ctx.strokeStyle = css(WHITE, 0.95); ctx.lineCap = 'round'; ctx.lineWidth = s * 0.035; line(ctx, x, y, x, y - s); for (let k = 0; k < 3; k++) { const t = t0 + (k * TAU) / 3; ctx.save(); ctx.translate(x, y - s); ctx.rotate(t); ctx.fillStyle = css(WHITE, 0.97); ctx.beginPath(); ctx.moveTo(0, -s * 0.03); ctx.quadraticCurveTo(s * 0.2, -s * 0.05, s * 0.56, 0); ctx.quadraticCurveTo(s * 0.2, s * 0.03, 0, s * 0.03); ctx.fill(); ctx.restore(); } circle(ctx, x, y - s, s * 0.04); ctx.fillStyle = '#fff'; ctx.fill(); };
    (a.wide ? [[0.86, 0.04, 330], [0.94, 0.07, 240], [0.785, 0.02, 190]] : [[0.88, 0.02, 300], [0.72, 0.01, 190]]).forEach(([x, y, s], i) => turbine(W * x, hz + H * y, s * u, i * 0.7 + 0.3));
    // rolling hills, lit from above
    const hill = (base, amp, ph, k, c0, c1) => { ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W + 10; x += 12 * u) ctx.lineTo(x, base + Math.sin((x / W) * k + ph) * amp); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = linear(ctx, 0, base - amp, 0, base + H * 0.3, [c0, c1]); ctx.fill(); ctx.strokeStyle = css(gl, 0.8); ctx.lineWidth = 3 * u; ctx.stroke(); };
    hill(hz + 18 * u, 34 * u, 0.6, 5.2, mix(g0, s2, 0.35), g1); hill(hz + 70 * u, 52 * u, 3.4, 4.1, g0, g1); hill(hz + H * 0.13, 46 * u, 1.2, 5.6, mix(g0, g1, 0.35), g2);
    ctx.lineCap = 'round'; for (let i = 0; i < 420 * a.dense * Math.max(1, W / H / 2); i++) { const x = r() * W, y = H + 6 * u, h = range(r, 30, 120) * u; ctx.strokeStyle = css(pick(r, [g0, g1, g2]), 0.85); ctx.lineWidth = range(r, 2, 5) * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - h * 0.6, x + range(r, -30, 30) * u, y - h); ctx.stroke(); }
    ctx.save(); ctx.globalCompositeOperation = 'screen'; [[0.18, 60, 0.35], [0.36, 26, 0.5], [0.62, 100, 0.2]].forEach(([t, s, al]) => { const x = fx + (cx - fx) * t * 1.6, y = fy + (kb.y + kb.h * 0.5 - fy) * t * 1.6; circle(ctx, x, y, s * u); ctx.fillStyle = css(gl, al * 0.6); ctx.fill(); }); ctx.restore(); // lens flare
    // the board on a glass disc
    const dy = kb.y + kb.h * 0.98, dw = kb.w * 0.6, dh = Math.min(dw * 0.16, 95 * u);
    ctx.save(); ctx.fillStyle = css(g2, 0.35); ctx.beginPath(); ctx.ellipse(cx, dy + dh * 0.75, dw, dh, 0, 0, TAU); ctx.fill(); ctx.fillStyle = linear(ctx, 0, dy - dh, 0, dy + dh * 1.3, [[0, WHITE, 0.95], [0.5, s1, 0.55], [1, WHITE, 0.9]]); ctx.beginPath(); ctx.ellipse(cx, dy + dh * 0.22, dw, dh, 0, 0, TAU); ctx.fill(); ctx.fillStyle = radial(ctx, cx, dy, 0, dw, [[0, WHITE, 0.95], [0.6, s2, 0.85], [1, s1, 0.75]]); ctx.beginPath(); ctx.ellipse(cx, dy, dw * 0.985, dh * 0.93, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 2.5 * u; ctx.strokeStyle = css(WHITE, 0.95); ctx.stroke(); ctx.restore();
    a.boards({ glow: { colour: WHITE, size: 44 * u, alpha: 0.75 }, shadow: { colour: shade(s0, -0.5), alpha: 0.4, blur: 26 * u, dy: 18 * u } });
    const orbs = scatterBoxes(a, Math.round(v.orbs * a.dense), () => { const s = range(r, 40, 190) * u; return [s, s]; }, 16 * u, [{ x: cx - dw, y: dy - dh, w: 2 * dw, h: 2 * dh }, a.wide ? { x: 0, y: 0, w: W * 0.5, h: H * 0.29 } : { x: 0, y: 0, w: W, h: clockLine(a) + 250 * u }, { x: W * 0.12, y: H * 0.8, w: W * 0.76, h: H * 0.2 }]);
    orbs.forEach((b, i) => glassOrb(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w / 2, i % 3 === 1 ? gl : i % 3 ? btn[3] : s1, u));
    // title
    const word = a.t('Title', a.title || v.word), wide = a.wide, tx = wide ? 100 * u : W / 2, al = wide ? 'left' : 'center', ty = wide ? 176 * u : clockLine(a) + 140 * u, so = { colour: shade(s0, -0.4), alpha: 0.5, blur: 18 * u, y: 5 * u };
    text(ctx, word, tx, ty, { size: 138 * u, maxW: wide ? W * 0.44 : W * 0.86, family: sans, weight: 300, colour: WHITE, align: al, spacing: -0.04, shadow: so });
    text(ctx, a.t('Second line', a.sub || v.line), tx + (wide ? 6 * u : 0), ty + 58 * u, { size: 38 * u, maxW: wide ? W * 0.4 : W * 0.86, family: sans, weight: 400, colour: WHITE, align: al, shadow: so });
    // a dock of gel buttons with a player under or beside it
    const menu = a.list('Menu', v.menu).slice(0, 4), bs = 112 * u, gap = wide ? 46 * u : 62 * u, mw = menu.length * bs + (menu.length - 1) * gap, by = wide ? H - 196 * u : H * 0.835, pwid = wide ? 520 * u : W * 0.76, bx0 = wide ? W / 2 - (mw + 80 * u + pwid) / 2 : (W - mw) / 2, kinds = ['note', 'photo', 'keys', 'world'];
    menu.forEach((m, i) => { const b = { x: bx0 + i * (bs + gap), y: by, w: bs, h: bs }; gloss(ctx, b, bs * 0.27, btn[i % btn.length], u); ctx.save(); ctx.translate(b.x + bs / 2, b.y + bs * 0.53); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(0,30,80,.45)'; ctx.shadowBlur = 5 * u; ctx.shadowOffsetY = 2 * u; AERO[kinds[i]](ctx, bs * 0.78); ctx.restore(); text(ctx, m, b.x + bs / 2, by + bs + 36 * u, { size: 25 * u, maxW: bs + gap - 8 * u, family: sans, weight: 600, colour: WHITE, align: 'center', shadow: { colour: shade(g2, -0.6), alpha: 0.8, blur: 8 * u, y: 2 * u } }); });
    const pb = { x: wide ? bx0 + mw + 80 * u : (W - pwid) / 2, y: wide ? by + 10 * u : by + bs + 68 * u, w: pwid, h: 92 * u }; gloss(ctx, pb, pb.h / 2, mix(s0, [10, 30, 60], 0.45), u);
    { const R = 34 * u, x = pb.x + 52 * u, y = pb.y + pb.h / 2; gloss(ctx, { x: x - R, y: y - R, w: 2 * R, h: 2 * R }, R, btn[1], u); ctx.fillStyle = '#fff'; poly(ctx, [[x - R * 0.28, y - R * 0.42], [x + R * 0.48, y], [x - R * 0.28, y + R * 0.42]]); ctx.fill(); const tx0 = x + R + 24 * u, tw = pb.x + pb.w - 44 * u - tx0;
      const so2 = { colour: [0, 20, 50], alpha: 0.85, blur: 5 * u, y: 1 * u }; text(ctx, a.t('Track', v.track), tx0, y - 4 * u, { size: 25 * u, maxW: tw - 76 * u, family: sans, weight: 600, colour: WHITE, shadow: so2 }); text(ctx, a.t('Track time', v.time), tx0 + tw, y - 4 * u, { size: 22 * u, maxW: 68 * u, family: sans, weight: 500, colour: WHITE, align: 'right', shadow: so2 });
      rrect(ctx, tx0, y + 13 * u, tw, 11 * u, 6 * u); ctx.fillStyle = 'rgba(0,15,40,.55)'; ctx.fill(); rrect(ctx, tx0, y + 13 * u, tw * 0.56, 11 * u, 6 * u); ctx.fillStyle = linear(ctx, tx0, 0, tx0 + tw * 0.56, 0, [s1, gl]); ctx.fill(); }
    a.bloom(0.12);
  },
};

export default {
  id: 'retro', name: 'Retrofuturism',
  icon: '<defs><linearGradient id="rf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe45e"/><stop offset="1" stop-color="#ff2a6d"/></linearGradient></defs><rect width="64" height="30" fill="#1a0533"/><circle cx="32" cy="16" r="10" fill="url(#rf)"/><path d="M22 16h20M22 18.5h20M22 21h20" stroke="#1a0533" stroke-width="1.2"/><rect y="20" width="64" height="10" fill="#12022b"/><path d="M0 20h64M0 23h64M0 27h64M32 20L12 30M32 20L52 30M32 20V30M32 20L0 26M32 20L64 26" stroke="#ff3df2" stroke-width=".6"/>',
  layouts: { synthwave, atomic, mission, crt, pulp, aero },
};
