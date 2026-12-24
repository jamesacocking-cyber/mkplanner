// Draws a shooter game onto its canvas: the 3D view and status bar in chunky pixels, then the words
// over the top at full sharpness, because they're what you have to read.
import { EYE, Screen } from './engine.js';
import { DYING } from './game.js';
import { DEATHS, makeSprites } from './sprites.js';
import { R, plainShades } from './palette.js';
import { TEXTURES } from './textures.js';

const TALL = 225, WIDE = [232, 560]; // about how many chunky pixels high the picture is, and the fewest and most across
const ORANGE = '#f26b1d', WHITE = '#fbf7ee', INK = '#0b0b0d';
const PIXEL = '"Geist Pixel", "Geist Mono", ui-monospace, monospace';
const HOT = [6, 9, 12, 14].map((l) => R.HOT * 16 + l);
const CAPS = [R.BONE, R.BONE, R.ORANGE, R.STEEL, R.TEAL, R.PINK].map((r) => r * 16 + 11);

export class View {
  constructor(canvas, { calm = false } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.small = document.createElement('canvas');
    this.screen = new Screen();
    this.sprites = makeSprites();
    // where the end of the barrel is in the picture of the gun
    this.muzzle = Math.floor(this.sprites.gun[0].data.findIndex((c) => c) / this.sprites.gun[0].w);
    this.calm = calm; // no shaking, bobbing or flashing
    this.pops = [];
    this.banner = null;
    this.keepClear = null; // a box over the picture, in its pixels, that words stay out of
    this.resize();
  }

  resize() {
    const box = this.canvas.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(200, Math.round(box.width * dpr)), h = Math.max(150, Math.round(box.height * dpr));
    const chunk = Math.max(1, Math.round(Math.min(h / TALL, w / WIDE[0])), Math.ceil(w / WIDE[1]));
    this.dpr = dpr;
    this.chunk = chunk;
    this.canvas.width = w;
    this.canvas.height = h;
    this.screen.resize(Math.ceil(w / chunk), Math.ceil(h / chunk));
    this.small.width = this.screen.w;
    this.small.height = this.screen.h;
  }

  /** Words that float up from a spot in the world. */
  pop(text, x, y, z, colour = ORANGE) { this.pops.push({ text, x, y, z, colour, t: 0 }); }
  announce(big, small = '', long = 2) { this.banner = { big: big.toUpperCase(), small, t: 0, long }; }

  /** Draw a moment of a game. Without `words` there's nothing to read but the status bar, as when paused. */
  draw(game, dt, { bar = true, words = true } = {}) {
    const { screen, sprites, calm } = this;
    const { me, time } = game;
    const barH = bar ? 34 : 0;
    const viewH = screen.h - barH;
    const since = (t) => (t == null ? 9 : time - t);
    const kick = Math.max(0, 1 - since(game.shotAt) / 0.11);
    const boom = game.boomAt ? Math.max(0, 1 - since(game.boomAt.t) / 0.5) : 0;
    const ouch = Math.max(0, 1 - since(game.hurtAt) / 0.4);
    const shake = calm ? 0 : (ouch * 5 + boom * 7);
    const bob = calm ? 0 : Math.sin(me.bob * 4.4) * Math.min(1, me.speed / 2);
    screen.look({
      x: me.x, y: me.y, angle: me.angle + (calm ? 0 : Math.sin(time * 71) * shake * 0.003),
      eye: EYE + bob * 0.018 - (me.fallen ?? 0) * 0.36, pitch: Math.sin(time * 90) * shake * 0.7 + (calm ? 0 : kick * 1.5) + (me.fallen ?? 0) * 26,
    }, viewH);
    screen.drawLevel(game.level, calm ? 0 : kick * 0.4 + boom * 1.3);

    // everything standing about, furthest first
    const far = (o) => (o.x - me.x) ** 2 + (o.y - me.y) ** 2;
    const props = [
      ...game.level.plan.boxes.map(([x, y]) => ({ x, y, draw: () => screen.drawSprite(sprites.box, x, y, 0, 0.6) })),
      ...game.items.map((o) => ({ ...o, draw: () => screen.drawSprite(sprites[o.kind === 'drum' ? 'drum' : 'mug'], o.x, o.y, 0, o.tall, { flare: since(o.hitAt) < 0.05 }) })),
      ...game.foes.map((f) => ({ ...f, draw: () => this.drawFoe(f, time) })),
      ...game.bolts.map((b) => { const [x, y, z] = game.boltAt(b); return { x, y, draw: () => screen.drawSprite(sprites.bolts[Math.floor(b.t * 10) % 2], x, y, z - 0.13, 0.26, { lit: 0 }) }; }),
      ...game.shots.map((s) => {
        const k = s.t / s.life, sx = me.x + Math.cos(me.angle) * 0.5, sy = me.y + Math.sin(me.angle) * 0.5;
        const x = sx + (s.x - sx) * k, y = sy + (s.y - sy) * k, z = 0.42 + (s.z - 0.42) * k;
        return { x, y, draw: () => screen.drawSprite(sprites.caps[(s.spin + Math.floor(s.t * 40)) % 6], x, y, z - 0.07, 0.15, { lit: 0 }) };
      }),
      ...game.specks.map((s) => ({ x: s.x, y: s.y, draw: () => screen.drawSpeck(s.x, s.y, s.z, s.size, (s.colours === 'hot' ? HOT : CAPS)[Math.floor(s.pick * (s.colours === 'hot' ? 4 : 6))]) })),
    ];
    if (boom > 0) props.push({ x: game.boomAt.x, y: game.boomAt.y, draw: () => screen.drawSprite(sprites.boom[Math.min(2, Math.floor((1 - boom) * 5))], game.boomAt.x, game.boomAt.y, 0, 1.2, { lit: 0 }) });
    for (const p of props.sort((a, b) => far(b) - far(a))) p.draw();

    if (game.state !== 'dead' && bar) this.drawGun(game, kick, viewH);
    screen.tint([190, 10, 5], calm ? ouch * 0.2 : ouch * 0.45 + (game.health <= 25 && game.health > 0 ? 0.08 + 0.06 * Math.sin(time * 5) : 0));
    screen.tint([255, 180, 90], Math.max(0, 0.3 - since(game.healAt) * 0.6));
    if (game.state === 'dead') screen.tint([90, 0, 0], (me.fallen ?? 0) * 0.55);
    if (bar) this.drawBar(game, viewH, barH);

    this.small.getContext('2d').putImageData(screen.image, 0, 0);
    this.g.imageSmoothingEnabled = false;
    this.g.drawImage(this.small, 0, 0, screen.w * this.chunk, screen.h * this.chunk);
    if (bar) this.drawBarText(game, viewH, barH);
    if (!words) return;
    // the words you have to type go on last, so nothing hides them
    this.drawPops(dt);
    this.drawBanner(dt, viewH, game.alive().some((f) => f.boss));
    this.drawWords(game, viewH);
  }

  drawFoe(f, time) {
    const { screen, sprites } = this;
    const set = sprites.foes[f.kind];
    if (f.dying != null) return screen.drawSprite(set.die[Math.min(DEATHS - 1, Math.floor(f.dying / DYING * DEATHS))], f.x, f.y, f.hover, f.tall);
    const frame = time - f.biteAt < 0.3 ? set.bite : set.walk[Math.floor(f.step * set.walk.length) % set.walk.length];
    screen.drawSprite(frame, f.x, f.y, f.hover, f.tall, { flare: time - f.hitAt < 0.06, thin: f.kind === 'ghost', rise: Math.min(1, f.born / 0.4) });
  }

  drawGun(game, kick, viewH) {
    const { screen, sprites, calm } = this;
    const { me } = game;
    const size = Math.max(0.62, Math.min(0.85, screen.w / 330));
    const sway = calm ? 0 : Math.sin(me.bob * 2.2) * Math.min(1, me.speed / 2);
    const gun = sprites.gun[kick > 0.3 ? 1 : 0];
    const mid = screen.w / 2 + sway * 7, y = viewH - gun.h * size * 0.92 + Math.abs(sway) * 5 + (game.state === 'walk' ? 5 : 0);
    if (kick > 0.35) screen.stamp(sprites.flash, mid - 32 * size * 0.62, y + (this.muzzle - 24) * size, { size: size * 0.62 });
    screen.stamp(gun, mid - gun.w * size / 2, y, { dark: 3 });
  }

  // ------------------------------------------------------------ status bar

  drawBar(game, top, tall) {
    const { screen, sprites } = this;
    const tex = TEXTURES.slab;
    for (let y = 0; y < tall; y++) for (let x = 0; x < screen.w; x++) {
      const edge = y < 1 ? -8 : y < 2 ? 4 : 0;
      const c = tex[((y + 2) % 88) * 64 + (x % 64)];
      screen.px[(top + y) * screen.w + x] = plainShades[(c & 0xf0) + Math.max(1, Math.min(15, (c & 15) - 1 + edge))];
    }
    const mid = Math.round(screen.w / 2);
    const well = (x0, x1, y0 = 4, y1 = tall - 4) => {
      for (let y = y0; y < y1; y++) for (let x = Math.max(0, x0); x < Math.min(screen.w, x1); x++) screen.px[(top + y) * screen.w + x] = plainShades[y === y0 || x === x0 ? 1 : y === y1 - 1 || x === x1 - 1 ? R.STEEL * 16 + 10 : 2];
    };
    this.wells = { left: [5, mid - 24], right: [mid + 24, screen.w - 5] };
    well(...this.wells.left);
    well(mid - 19, mid + 19, 1, tall);
    well(...this.wells.right);
    // health, as a strip of keys along the bottom of the left well
    const [a, b] = this.wells.left;
    const keys = 10, each = (b - a - 6) / keys;
    for (let i = 0; i < keys; i++) {
      const lit = game.health > i * 10;
      const ramp = game.health <= 25 ? R.RED : game.health <= 50 ? R.YELLOW : R.GREEN;
      for (let y = tall - 11; y < tall - 6; y++) for (let x = Math.round(a + 3 + i * each); x < Math.round(a + 2 + (i + 1) * each); x++) screen.px[(top + y) * screen.w + x] = plainShades[lit ? ramp * 16 + (y === tall - 11 ? 12 : y === tall - 7 ? 6 : 9) : R.GREY * 16 + 3];
    }
    const { time, health } = game;
    const hurt = health > 70 ? 0 : health > 45 ? 1 : health > 20 ? 2 : 3;
    const near = game.targets()[0];
    const sx = near ? screen.project(near.x, near.y, 0.5).sx / screen.w : 0.5;
    const mood = time - (game.hurtAt ?? -9) < 0.45 || game.state === 'dead' ? 'ouch' : time - (game.killAt ?? -9) < 0.7 || game.state === 'won' ? 'grin' : sx < 0.4 ? 'left' : sx > 0.6 ? 'right' : 'ahead';
    screen.stamp(sprites.faces[hurt][mood], mid - 17, top + 2, { shades: plainShades, whole: true });
  }

  /** Text at a spot in chunky pixels, made smaller if it's wider than `most`. Returns its width. */
  write(text, x, y, size, colour, { align = 'left', most = Infinity } = {}) {
    const { g, chunk } = this;
    const set = (s) => { g.font = `400 ${Math.round(s * chunk)}px ${PIXEL}`; return g.measureText(text).width / chunk; };
    let wide = set(size);
    if (wide > most) wide = set(size * most / wide);
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = colour;
    g.fillText(text, x * chunk, y * chunk);
    return wide;
  }

  drawBarText(game, top) {
    const [a, b] = this.wells.left, [c, d] = this.wells.right;
    const quiet = '#9fb0bf';
    const health = this.write(`${game.health}%`, b - 4, top + 13.5, 13, WHITE, { align: 'right' });
    this.write('HEALTH', a + 4, top + 13, 9, quiet, { most: b - a - health - 13 });
    const times = game.multiplier();
    const across = this.write(`x${times}`, d - 4, top + 12.5, 13, times > 1 ? ORANGE : '#6a7683', { align: 'right' });
    this.write(game.score.toLocaleString('en-AU'), c + 4, top + 12.5, 13, WHITE, { most: d - c - across - 13 });
    const wave = game.mode === 'night' && game.wave ? this.write(`WAVE ${game.wave}`, d - 4, top + 24.5, 7.5, quiet, { align: 'right' }) : 0;
    this.write(`${game.streak} IN A ROW`, c + 4, top + 24.5, 7.5, quiet, { most: d - c - wave - 13 });
  }

  // ------------------------------------------------------------ words

  drawWords(game, viewH) {
    if (game.state !== 'fight') return;
    const { g, screen, chunk, dpr } = this;
    const W = this.canvas.width, floor = viewH * chunk;
    const px = (css) => css * dpr;
    const labels = [];
    const add = (o, x, y, z, boss) => {
      const p = screen.project(x, y, z);
      if (p.depth < 0.2) return;
      const roomy = W / dpr > 560;
      const size = px(o.isBolt ? 26 : boss ? (roomy ? 25 : 20) : Math.max(roomy ? 19 : 17, Math.min(roomy ? 30 : 23, 62 / p.depth)));
      labels.push({ o, size, boss, x: p.sx * chunk, y: p.sy * chunk, depth: p.depth });
    };
    for (const f of game.alive()) if (f.born > 0.15) add(f, f.x, f.y, f.hover + f.tall + 0.05, f.boss);
    for (const i of game.items) add(i, i.x, i.y, i.tall + 0.05);
    for (const b of game.bolts) { const [x, y, z] = game.boltAt(b); add({ word: b.word, at: 0, isBolt: true }, x, y, z - 0.05); }

    // lay them out: the word being typed first, then the nearest, each nudged up clear of the others
    labels.sort((a, b) => (b.o === game.target) - (a.o === game.target) || a.depth - b.depth);
    const placed = this.keepClear ? [this.keepClear] : [];
    const boss = game.alive().find((f) => f.boss);
    const edge = px(6), top = boss ? px(38) : edge; // a boss's health goes above everyone's words
    for (const l of labels) {
      g.font = `400 ${l.size}px ${PIXEL}`;
      l.lines = wrap(g, l.o.word, W * (l.boss ? 0.86 : 0.95));
      l.line = l.size * 1.25;
      l.wide = Math.max(...l.lines.map((s) => g.measureText(s).width)) + l.size * 0.7;
      l.high = l.line * l.lines.length + l.size * 0.25;
      l.left = Math.max(edge, Math.min(W - l.wide - edge, l.x - l.wide / 2));
      l.up = Math.max(top, Math.min(floor - l.high - edge, l.o.isBolt ? l.y - l.high / 2 : l.y - l.high));
      const hits = () => placed.find((q) => l.left < q.left + q.wide + 2 && q.left < l.left + l.wide + 2 && l.up < q.up + q.high + 2 && q.up < l.up + l.high + 2);
      for (let n = 0, q = hits(); q && n < 8; n++, q = hits()) {
        const above = q.up - l.high - 3;
        l.up = above >= top && !l.sunk ? above : ((l.sunk = true), q.up + q.high + 3);
      }
      placed.push(l);
    }
    for (const l of labels.reverse()) this.drawLabel(l, l.o === game.target);
    if (boss) this.drawBossBar(boss);
  }

  drawLabel({ o, size, lines, line, left, up, wide, high }, chosen) {
    const { g, dpr } = this;
    const edge = Math.max(1, Math.round((chosen ? 2.5 : 1.25) * dpr));
    const accent = o.isBolt ? '#ffd23d' : o.kind === 'coffee' ? '#7ddc6f' : o.kind === 'drum' ? '#ff6a5c' : chosen ? ORANGE : 'rgba(251,247,238,.35)';
    g.fillStyle = accent;
    g.fillRect(left - edge, up - edge, wide + edge * 2, high + edge * 2);
    g.fillStyle = INK;
    g.fillRect(left, up, wide, high);
    g.font = `400 ${size}px ${PIXEL}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    let done = o.at;
    lines.forEach((text, i) => {
      const y = up + size * 0.16 + line * (i + 0.5);
      const typed = text.slice(0, Math.max(0, done)), rest = text.slice(Math.max(0, done));
      const x = left + (wide - g.measureText(text).width) / 2;
      g.fillStyle = '#7a6f66';
      g.fillText(typed, x, y);
      const at = x + g.measureText(typed).width;
      if (chosen && rest && done >= 0) { // the next letter
        g.fillStyle = ORANGE;
        g.fillRect(at, up + size * 0.1 + line * i, g.measureText(rest[0]).width, line);
        g.fillStyle = INK;
        g.fillText(rest[0], at, y);
        g.fillStyle = WHITE;
        g.fillText(rest.slice(1), at + g.measureText(rest[0]).width, y);
      } else {
        g.fillStyle = o.isBolt ? '#ffd23d' : WHITE;
        g.fillText(rest, at, y);
      }
      done -= text.length;
    });
  }

  drawBossBar(boss) {
    const { g, dpr } = this;
    const wide = Math.min(this.canvas.width - 176 * dpr, 420 * dpr), x = (this.canvas.width - wide) / 2, y = 22 * dpr, high = 8 * dpr; // clear of the Pause button
    const left = (boss.speech?.length ?? 0) + 1 - boss.at / boss.word.length;
    g.font = `400 ${14 * dpr}px ${PIXEL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.fillText(boss.name.toUpperCase(), this.canvas.width / 2 + dpr, 11 * dpr + dpr);
    g.fillStyle = WHITE;
    g.fillText(boss.name.toUpperCase(), this.canvas.width / 2, 11 * dpr);
    g.fillStyle = INK;
    g.fillRect(x - 2 * dpr, y - 2 * dpr, wide + 4 * dpr, high + 4 * dpr);
    const each = wide / boss.parts;
    for (let i = 0; i < boss.parts; i++) {
      g.fillStyle = '#4a1512';
      g.fillRect(x + i * each + dpr, y, each - 2 * dpr, high);
      g.fillStyle = '#e23b2e';
      g.fillRect(x + i * each + dpr, y, (each - 2 * dpr) * Math.max(0, Math.min(1, left - i)), high);
    }
  }

  shadowed(text, x, y, colour) {
    const { g, dpr } = this;
    g.fillStyle = INK;
    for (const [dx, dy] of [[2, 2], [-1, 0], [1, 0], [0, -1], [0, 1]]) g.fillText(text, x + dx * dpr, y + dy * dpr);
    g.fillStyle = colour;
    g.fillText(text, x, y);
  }

  drawPops(dt) {
    const { g, dpr, screen, chunk } = this;
    this.pops = this.pops.filter((p) => (p.t += dt) < 0.9);
    for (const p of this.pops) {
      const at = screen.project(p.x, p.y, p.z);
      if (at.depth < 0.2) continue;
      g.font = `400 ${18 * dpr}px ${PIXEL}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.globalAlpha = Math.min(1, (0.9 - p.t) * 3);
      this.shadowed(p.text, at.sx * chunk, Math.max(20 * dpr, at.sy * chunk - p.t * 46 * dpr), p.colour);
    }
    g.globalAlpha = 1;
  }

  /** Big words for a moment, lower down while a boss has its own at the top. */
  drawBanner(dt, viewH, low) {
    const b = this.banner;
    if (!b || (b.t += dt) > b.long) { this.banner = null; return; }
    const { g, dpr } = this;
    const W = this.canvas.width, y = viewH * this.chunk * (low ? 0.66 : 0.3);
    g.globalAlpha = Math.min(1, b.t * 6, (b.long - b.t) * 3);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = Math.min(54 * dpr, W / 9);
    g.font = `400 ${size}px ${PIXEL}`;
    size *= Math.min(1, W * 0.92 / g.measureText(b.big).width);
    g.font = `400 ${size}px ${PIXEL}`;
    this.shadowed(b.big, W / 2, y, ORANGE);
    if (b.small) {
      const s = Math.max(14 * dpr, size * 0.34);
      g.font = `400 ${s}px ${PIXEL}`;
      wrap(g, b.small, W * 0.9).forEach((line, i) => this.shadowed(line, W / 2, y + size * 0.85 + i * s * 1.3, WHITE));
    }
    g.globalAlpha = 1;
  }
}

/** Break a line of words to fit a width. Every line but the last keeps its space, so letters still add up. */
function wrap(g, text, wide) {
  const lines = [''];
  for (const word of text.match(/\S+\s*/g) ?? []) {
    if (lines.at(-1) && g.measureText(lines.at(-1) + word.trimEnd()).width > wide) lines.push(word);
    else lines[lines.length - 1] += word;
  }
  return lines;
}
