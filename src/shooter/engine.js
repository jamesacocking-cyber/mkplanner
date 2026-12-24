// The shooter's view: a grid of walls drawn a column at a time, the way it was done in 1992, into a
// small picture that the page blows up. No WebGL. Positions are in cells; heights too.
import { BAYER, DARKS } from './palette.js';
import { TEXTURES, TH, TW } from './textures.js';

export const WALL = 1.35; // how tall the rooms are
export const EYE = 0.56;
const FINE = 4; // light is worked out on a grid this much finer than the walls

/** Is there nothing between two points? Shut doors are in the way, unless `throughDoors`. */
export function clear(level, x0, y0, x1, y1, throughDoors = false) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 8));
  for (let i = 0; i <= n; i++) {
    const cell = Math.floor(y0 + (y1 - y0) * i / n) * level.w + Math.floor(x0 + (x1 - x0) * i / n);
    if (level.cells[cell] && !(throughDoors && level.doors.has(cell))) return false;
  }
  return true;
}

/** Light reaching each spot from the ceiling lamps and glowing walls. */
export function lightLevel(level) {
  const w = level.w * FINE, h = level.h * FINE;
  const out = new Float32Array(w * h).fill(level.gloom);
  for (const { x, y, power, reach } of level.lights) {
    for (let j = Math.max(0, Math.floor((y - reach) * FINE)); j < Math.min(h, (y + reach) * FINE); j++) {
      for (let i = Math.max(0, Math.floor((x - reach) * FINE)); i < Math.min(w, (x + reach) * FINE); i++) {
        const px = (i + 0.5) / FINE, py = (j + 0.5) / FINE;
        const d = Math.hypot(px - x, py - y);
        if (d < reach && clear(level, x, y, px, py, true)) out[j * w + i] += power * (1 - d / reach) ** 1.4;
      }
    }
  }
  return out;
}

export class Screen {
  constructor() { this.resize(320, 200); }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.image = new ImageData(w, h);
    this.px = new Uint32Array(this.image.data.buffer);
    this.depth = new Float32Array(w);
    this.top = new Int16Array(w);
    this.bottom = new Int16Array(w);
  }

  /** Aim the camera; must come before draw and project. */
  look({ x, y, angle, eye = EYE, pitch = 0 }, viewH) {
    this.viewH = viewH;
    this.focal = Math.min(viewH * 1.12, this.w * 0.86);
    Object.assign(this, { x, y, eye, cos: Math.cos(angle), sin: Math.sin(angle), horizon: Math.round(viewH * 0.5 + pitch) });
  }

  /** Where a point in the world lands on the picture. */
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y;
    const depth = dx * this.cos + dy * this.sin;
    const across = dy * this.cos - dx * this.sin;
    const scale = this.focal / Math.max(0.05, depth);
    return { depth, scale, sx: this.w / 2 + across * scale, sy: this.horizon - (z - this.eye) * scale };
  }

  /** How dark (0 to 31, not whole) a spot is at a distance. */
  darkness(light, depth) {
    const lit = light * 1.15 / (1 + depth * 0.075) + this.flash / (1 + depth * depth * 0.35);
    return (1 - Math.min(1, lit)) * (DARKS - 1);
  }

  lightAt(x, y) {
    const { w, h, light } = this.level;
    const i = Math.floor(x * FINE), j = Math.floor(y * FINE);
    return i < 0 || j < 0 || i >= w * FINE || j >= h * FINE ? 0 : light[j * w * FINE + i];
  }

  /** Walls, floor and ceiling. `flash` lights things up near the camera for a moment. */
  drawLevel(level, flash = 0) {
    this.level = level;
    this.flash = flash;
    this.drawWalls();
    this.drawFloors();
  }

  drawWalls() {
    const { w, viewH, focal, px, level, x, y, cos, sin, horizon, eye } = this;
    const { cells, shades } = level;
    for (let col = 0; col < w; col++) {
      const side = (col + 0.5 - w / 2) / focal;
      const dx = cos - sin * side, dy = sin + cos * side;
      let mx = Math.floor(x), my = Math.floor(y);
      const ax = Math.abs(1 / dx), ay = Math.abs(1 / dy);
      const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
      let tx = (dx < 0 ? x - mx : mx + 1 - x) * ax, ty = (dy < 0 ? y - my : my + 1 - y) * ay;
      let t = 0, face = 0, u = 0, tex = null;
      for (let n = 0; n < 90; n++) {
        if (tx < ty) { t = tx; tx += ax; mx += sx; face = 0; } else { t = ty; ty += ay; my += sy; face = 1; }
        const cell = mx < 0 || my < 0 || mx >= level.w || my >= level.h ? 1 : cells[my * level.w + mx];
        if (!cell) continue;
        const gate = level.doors.get(my * level.w + mx);
        if (gate) { // a thin leaf halfway through the cell, sliding into the wall beside it
          const across = gate.alongY ? (mx + 0.5 - x) / dx : (my + 0.5 - y) / dy;
          const at = gate.alongY ? y + across * dy - my : x + across * dx - mx;
          if (across < 0 || at < 0 || at >= 1) continue;
          const shift = gate.towards > 0 ? at - gate.open : at + gate.open;
          if (shift < 0 || shift >= 1) continue;
          t = across;
          u = shift;
          face = gate.alongY ? 0 : 1;
          tex = TEXTURES[level.door];
        } else {
          u = face ? x + t * dx : y + t * dy;
          u -= Math.floor(u);
          if (face ? dy < 0 : dx > 0) u = 1 - u; // so lettering reads the right way round
          u = 1 - u;
          tex = TEXTURES[level.walls[cell]] ?? TEXTURES.blocks;
        }
        break;
      }
      this.depth[col] = t;
      const scale = focal / t;
      const y0 = horizon - (WALL - eye) * scale, y1 = horizon + eye * scale;
      const from = Math.max(0, Math.ceil(y0)), to = Math.min(viewH, Math.ceil(y1));
      this.top[col] = from;
      this.bottom[col] = to;
      const back = Math.min(0.12, t * 0.5);
      const dark = this.darkness(this.lightAt(x + dx * (t - back), y + dy * (t - back)) * (face ? 0.82 : 1), t);
      const tu = Math.min(TW - 1, Math.floor(u * TW));
      const step = TH / (y1 - y0);
      let v = (from - y0) * step;
      for (let row = from; row < to; row++, v += step) {
        let d = Math.round(dark + BAYER[(row & 3) * 4 + (col & 3)] * 1.6);
        d = d < 0 ? 0 : d > 31 ? 31 : d;
        px[row * w + col] = shades[d * 256 + tex[Math.min(TH - 1, v | 0) * TW + tu]];
      }
    }
  }

  drawFloors() {
    const { w, viewH, focal, px, level, x, y, cos, sin, horizon, eye, top, bottom } = this;
    const { shades, floors, ceilings } = level;
    const light = level.light, lw = level.w * FINE, lh = level.h * FINE;
    for (let row = 0; row < viewH; row++) {
      const below = row >= horizon;
      const t = below ? eye * focal / (row - horizon + 0.5) : (WALL - eye) * focal / (horizon - row - 0.5);
      if (t > 40) { // the far end of everything
        for (let col = 0; col < w; col++) if (below ? row >= bottom[col] : row < top[col]) px[row * w + col] = shades[31 * 256 + 1];
        continue;
      }
      const stepX = -sin / focal * t, stepY = cos / focal * t;
      let fx = x + cos * t + stepX * (0.5 - w / 2), fy = y + sin * t + stepY * (0.5 - w / 2);
      const fade = 1.15 / (1 + t * 0.075), glare = this.flash / (1 + t * t * 0.35);
      const map = below ? floors : ceilings;
      for (let col = 0; col < w; col++, fx += stepX, fy += stepY) {
        if (below ? row < bottom[col] : row >= top[col]) continue;
        const i = fx * FINE | 0, j = fy * FINE | 0;
        if (i < 0 || j < 0 || i >= lw || j >= lh) continue;
        let d = Math.round((1 - Math.min(1, light[j * lw + i] * fade + glare)) * 31 + BAYER[(row & 3) * 4 + (col & 3)] * 1.6);
        d = d < 0 ? 0 : d > 31 ? 31 : d;
        const tex = level.flats[map[(fy | 0) * level.w + (fx | 0)]];
        px[row * w + col] = shades[d * 256 + tex[((fy * 64) & 63) * 64 + ((fx * 64) & 63)]];
      }
    }
  }

  /**
   * A flat picture standing in the world, `tall` cells high with its foot at height z. `flare` paints
   * it white (just hit), `thin` leaves out one dot in four (see-through), `rise` shows only the top part.
   */
  drawSprite(frame, x, y, z, tall, { flare = false, thin = false, lit = null, rise = 1 } = {}) {
    const p = this.project(x, y, z);
    if (p.depth < 0.25) return;
    const { w, viewH, px, depth, level } = this;
    const high = tall * p.scale, wide = high * frame.w / frame.h;
    const x0 = p.sx - wide / 2, y1 = p.sy, y0 = y1 - high * rise;
    const dark = lit ?? this.darkness(this.lightAt(x, y) * 1.15 + 0.08, p.depth);
    const step = frame.h / high;
    for (let col = Math.max(0, Math.ceil(x0 - 0.5)); col < Math.min(w, x0 + wide - 0.5); col++) {
      if (p.depth >= depth[col]) continue;
      const u = Math.floor((col + 0.5 - x0) / wide * frame.w);
      for (let row = Math.max(0, Math.ceil(y0 - 0.5)); row < Math.min(viewH, y1 - 0.5); row++) {
        const c = frame.data[Math.min(frame.h - 1, Math.floor((row + 0.5 - y0) * step)) * frame.w + u];
        if (!c || (thin && row & col & 1)) continue;
        let d = Math.round(dark + BAYER[(row & 3) * 4 + (col & 3)] * 1.6);
        d = d < 0 ? 0 : d > 31 ? 31 : d;
        px[row * w + col] = flare ? level.shades[(c & 15) > 5 ? 15 : 9] : level.shades[d * 256 + c];
      }
    }
  }

  /** A speck in the world: a square of one colour. */
  drawSpeck(x, y, z, size, colour) {
    const p = this.project(x, y, z);
    if (p.depth < 0.2) return;
    const s = Math.max(1, Math.round(size * p.scale));
    const x0 = Math.round(p.sx - s / 2), y0 = Math.round(p.sy - s / 2);
    const d = Math.max(0, Math.min(31, Math.round(this.darkness(this.lightAt(x, y) + 0.2, p.depth))));
    const c = this.level.shades[d * 256 + colour];
    for (let col = Math.max(0, x0); col < Math.min(this.w, x0 + s); col++) {
      if (p.depth >= this.depth[col]) continue;
      for (let row = Math.max(0, y0); row < Math.min(this.viewH, y0 + s); row++) this.px[row * this.w + col] = c;
    }
  }

  /** A picture straight onto the screen, cut off at the bottom of the view unless `whole`. */
  stamp(frame, x, y, { shades = this.level.shades, dark = 0, whole = false, size = 1 } = {}) {
    const end = whole ? this.h : this.viewH;
    const w = Math.round(frame.w * size), h = Math.round(frame.h * size);
    for (let j = 0; j < h; j++) {
      const row = Math.round(y) + j;
      if (row < 0 || row >= end) continue;
      for (let i = 0; i < w; i++) {
        const col = Math.round(x) + i;
        if (col < 0 || col >= this.w) continue;
        const c = frame.data[Math.floor(j / size) * frame.w + Math.floor(i / size)];
        if (c) this.px[row * this.w + col] = shades[dark * 256 + c];
      }
    }
  }

  /** Mix a colour over the view: red when hurt, warm when healed. */
  tint([r, g, b], amount) {
    if (amount <= 0) return;
    const k = Math.min(1, amount) * 256 | 0, n = 256 - k;
    const { px } = this;
    for (let i = 0; i < this.w * this.viewH; i++) {
      const c = px[i];
      px[i] = (255 << 24 | ((c >> 16 & 255) * n + b * k >> 8) << 16 | ((c >> 8 & 255) * n + g * k >> 8) << 8 | ((c & 255) * n + r * k >> 8)) >>> 0;
    }
  }
}
