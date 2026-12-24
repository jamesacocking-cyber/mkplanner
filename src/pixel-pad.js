// The drawing grid behind the pixel art of the typing games: shapes filled into a small grid of flat
// colours with a few tones each, then outlined. Shared by typing-rpg-art.js and typing-monsters-art.js.

/** A small deterministic noise, so grass and rocks look the same every time. */
export function noise(x, y, seed = 0) {
  let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 69069, 374761393) ^ Math.imul(seed + 11, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// tones from dark to light
export const R = {
  dust: ['#6f6a78', '#98939f', '#c3bfc6', '#e8e6e6'], crumb: ['#8a5128', '#b97a3d', '#dba860', '#f3d08d'],
  teal: ['#0f4a55', '#1c7580', '#38a9a6', '#8ce0cb'], steel: ['#434a5c', '#6d7890', '#a1adbf', '#e2e9ee'],
  purple: ['#3c2560', '#5f3c92', '#8a62c4', '#bd9ae6'], blue: ['#1d3c7a', '#2f66b8', '#5a9fe0', '#b5defa'],
  wool: ['#8d93a8', '#bcc3d0', '#e3e8ee', '#ffffff'], horn: ['#7a5a35', '#a9814c', '#d3ad72', '#f0d8a6'],
  slime: ['#2c6b2b', '#4c9a35', '#86c94a', '#d2f08a'], rust: ['#6b2c17', '#a04a22', '#cf7434', '#f0a95c'],
  coffee: ['#2e1a12', '#4d2d1c', '#75482b', '#a87446'], ghost: ['#6b6fb0', '#9aa2dc', '#c9d1f5', '#f7f8ff'],
  dark: ['#15122a', '#241f42', '#3a3263', '#5b5092'], cream: ['#b9a888', '#dccdaa', '#f2e8cd', '#fffaea'],
  orange: ['#a33d0b', '#d9570f', '#f26b1d', '#ff9b5a'], red: ['#6e1420', '#a8232c', '#db4545', '#ff8d7a'],
  snake: ['#7b3a10', '#c4671a', '#eda13a', '#ffd983'], wood: ['#4d2f1d', '#7a4c2c', '#a56f40', '#cf9c63'],
  pink: ['#9c3a63', '#d0608a', '#f194b2', '#ffc9d8'], mush: ['#3d3548', '#5e5468', '#857a8c', '#b9b0b8'],
  mint: ['#2c7c6a', '#4fb097', '#8bdcc0', '#d0f7e4'], yellow: ['#9a6a0c', '#d79a1e', '#f8c93f', '#ffeb9a'],
  lilac: ['#6c5596', '#9a80c6', '#c6b0e6', '#e9dcfb'], skin: ['#a5694a', '#d2946c', '#f0bd93', '#ffdcb8'],
};
export const INK = '#1a1423';

/** Draws in the units of the design, from an origin at `ox`, `oy`; `s` scales it down for the map. */
export function pad(w, h, s = 1, ox = 0, oy = 0) {
  const W = Math.round(w * s), H = Math.round(h * s);
  const px = new Array(W * H).fill(null);
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = c; };
  const each = (x0, y0, x1, y1, f) => {
    for (let y = Math.max(0, Math.floor((y0 + oy) * s)); y < Math.min(H, Math.ceil((y1 + oy) * s)); y++) {
      for (let x = Math.max(0, Math.floor((x0 + ox) * s)); x < Math.min(W, Math.ceil((x1 + ox) * s)); x++) f(x, y, (x + 0.5) / s - ox, (y + 0.5) / s - oy);
    }
  };
  const p = {
    W, H, s,
    /** A lit ball: tones from a light above and to the left. */
    ball(cx, cy, rx, ry, ramp, { rough = 0, bias = 0 } = {}) {
      each(cx - rx - 2, cy - ry - 2, cx + rx + 2, cy + ry + 2, (x, y, dx, dy) => {
        const nx = (dx - cx) / rx, ny = (dy - cy) / ry;
        const d = Math.hypot(nx, ny);
        if (d > 1 + (rough ? (noise(x, y, 5) - 0.6) * rough : 0)) return;
        const l = -nx * 0.45 - ny * 0.75 + (1 - d) * 0.35 + bias;
        set(x, y, ramp[l > 0.72 ? 3 : l > 0.12 ? 2 : l > -0.42 ? 1 : 0]);
      });
      return p;
    },
    box(x, y, w2, h2, c) { each(x, y, x + w2, y + h2, (a, b, dx, dy) => { if (dx >= x && dx < x + w2 && dy >= y && dy < y + h2) set(a, b, c); }); return p; },
    poly(points, c) {
      const xs = points.map((q) => q[0]), ys = points.map((q) => q[1]);
      each(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y, dx, dy) => {
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [xi, yi] = points[i], [xj, yj] = points[j];
          if ((yi > dy) !== (yj > dy) && dx < ((xj - xi) * (dy - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) set(x, y, typeof c === 'function' ? c(dx, dy) : c);
      });
      return p;
    },
    /** A thick line through points, lit along its upper side. */
    tube(points, r, ramp) {
      for (let i = 0; i < points.length - 1; i++) {
        const [x1, y1] = points[i], [x2, y2] = points[i + 1];
        const len2 = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1;
        each(Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r, (x, y, dx, dy) => {
          const t = Math.max(0, Math.min(1, ((dx - x1) * (x2 - x1) + (dy - y1) * (y2 - y1)) / len2));
          const ox = dx - (x1 + t * (x2 - x1)), oy = dy - (y1 + t * (y2 - y1));
          if (Math.hypot(ox, oy) > r) return;
          const l = (-ox * 0.45 - oy * 0.85) / r;
          set(x, y, ramp[l > 0.6 ? 3 : l > 0 ? 2 : l > -0.55 ? 1 : 0]);
        });
      }
      return p;
    },
    eye(x, y, { size = 3, look = 1, white = '#fff', pupil = INK } = {}) {
      p.box(x, y, size, size, white);
      p.box(x + (look > 0 ? size - size / 2 : 0), y + size / 3, size / 2, size / 2 + 0.2, pupil);
      return p;
    },
    /** Dark pixels round everything drawn so far. */
    outline(c = INK) {
      const add = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (px[y * W + x]) continue;
        if ((x && px[y * W + x - 1]) || (x < W - 1 && px[y * W + x + 1]) || (y && px[(y - 1) * W + x]) || (y < H - 1 && px[(y + 1) * W + x])) add.push(y * W + x);
      }
      for (const i of add) px[i] = c;
      return p;
    },
    done() {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      px.forEach((c, i) => { if (c) { ctx.fillStyle = c; ctx.fillRect(i % W, Math.floor(i / W), 1, 1); } });
      return canvas;
    },
  };
  return p;
}

/** A sculpted keycap seen from the front: sloping sides, a lighter dished top. */
export function cap(p, x, y, w, h, ramp, { top = 0.55 } = {}) {
  const inset = w * 0.14, t = h * top;
  p.poly([[x + inset * 0.6, y], [x + w - inset * 0.6, y], [x + w, y + h], [x, y + h]], (dx) => (dx < x + inset * 1.1 ? ramp[2] : dx > x + w - inset * 1.1 ? ramp[0] : ramp[1]));
  p.poly([[x + inset, y + h * 0.06], [x + w - inset, y + h * 0.06], [x + w - inset * 0.8, y + t], [x + inset * 0.8, y + t]], (dx, dy) => (dy < y + h * 0.2 ? ramp[3] : ramp[2]));
}
