// Pixel art for the typing RPG. Everything is drawn by code: shapes are filled into a small grid of
// flat colours with a few tones each, then outlined, so the same drawing works at battle size and at
// map size. No image files.

// ---------------------------------------------------------------- the drawing grid

/** A small deterministic noise, so grass and rocks look the same every time. */
export function noise(x, y, seed = 0) {
  let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 69069, 374761393) ^ Math.imul(seed + 11, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// tones from dark to light
const R = {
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
const INK = '#1a1423';

/** Draws in the units of the design, from an origin at `ox`, `oy`; `s` scales it down for the map. */
function pad(w, h, s = 1, ox = 0, oy = 0) {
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
function cap(p, x, y, w, h, ramp, { top = 0.55 } = {}) {
  const inset = w * 0.14, t = h * top;
  p.poly([[x + inset * 0.6, y], [x + w - inset * 0.6, y], [x + w, y + h], [x, y + h]], (dx) => (dx < x + inset * 1.1 ? ramp[2] : dx > x + w - inset * 1.1 ? ramp[0] : ramp[1]));
  p.poly([[x + inset, y + h * 0.06], [x + w - inset, y + h * 0.06], [x + w - inset * 0.8, y + t], [x + inset * 0.8, y + t]], (dx, dy) => (dy < y + h * 0.2 ? ramp[3] : ramp[2]));
}

// ---------------------------------------------------------------- foes, facing left

const FOE_ART = {
  bunny: [32, 32, (p) => {
    p.ball(12, 8, 2.6, 7, R.dust).ball(19, 7, 2.6, 7, R.dust).ball(12, 9, 1.1, 4.5, R.pink).ball(19, 8, 1.1, 4.5, R.pink);
    p.ball(23, 24, 5, 5, R.dust, { rough: 0.5 }).ball(16, 21, 10, 9.5, R.dust, { rough: 0.45 });
    p.ball(11, 29.5, 4, 2, R.dust).ball(20, 29.5, 4, 2, R.dust);
    p.eye(9, 16, { size: 4, look: -1 }).eye(16, 16, { size: 4, look: -1 }).box(13, 21, 2, 1.5, '#d0608a').box(12, 23, 4, 1, INK).box(12.5, 24, 3, 2, '#fff');
  }],
  crumb: [32, 32, (p) => {
    p.tube([[10, 27], [9, 30]], 2, R.crumb).tube([[21, 27], [22, 30]], 2, R.crumb);
    p.tube([[6, 18], [2, 14]], 2, R.crumb).tube([[26, 18], [30, 22]], 2, R.crumb);
    p.ball(16, 17, 11.5, 12, R.crumb, { rough: 0.22 });
    p.poly([[24, 3], [30, 3], [30, 10], [27, 10], [26, 7], [23, 7]], null); // a bite out of the corner
    for (const [x, y] of [[9, 9], [18, 7], [22, 14], [7, 21], [20, 24], [13, 25]]) p.box(x, y, 3, 2.4, '#4d2d1c');
    p.poly([[8, 12], [14, 14], [14, 15.5], [8, 14]], INK).poly([[23, 12], [17, 14], [17, 15.5], [23, 14]], INK);
    p.eye(10, 15, { size: 3.4, look: -1 }).eye(17, 15, { size: 3.4, look: -1 });
    p.box(10, 20, 11, 3, INK).box(11, 20, 2, 1.6, '#fff').box(15, 20, 2, 1.6, '#fff').box(18, 21.4, 2, 1.6, '#fff');
  }],
  rattlebug: [32, 32, (p) => {
    for (const x of [8, 15, 22]) p.tube([[x, 24], [x - 3, 30]], 1.1, R.steel);
    p.tube([[9, 13], [6, 5], [2, 4]], 0.8, R.steel).tube([[12, 12], [12, 4], [8, 2]], 0.8, R.steel);
    p.ball(19, 19, 11, 9, R.teal).ball(8.5, 19, 6, 6, R.steel);
    p.tube([[14, 11], [16, 19], [14, 27]], 0.6, [INK, INK, INK, INK]);
    p.ball(20, 15, 2, 2, R.yellow).ball(25, 20, 2, 2, R.yellow).ball(19, 23, 1.8, 1.8, R.yellow);
    p.eye(4.5, 16, { size: 3.6, look: -1 }).eye(9.5, 16, { size: 3, look: -1 }).box(4, 22, 6, 1.2, INK);
  }],
  bat: [32, 32, (p) => {
    const wing = (dx, dy) => (dy < 11 ? R.purple[2] : dy < 15 ? R.purple[1] : R.purple[0]);
    p.poly([[13, 14], [1, 4], [0, 20], [4, 16], [7, 22], [10, 17], [13, 21]], wing).poly([[19, 14], [31, 4], [32, 20], [28, 16], [25, 22], [22, 17], [19, 21]], wing);
    p.poly([[10, 11], [9, 3], [14, 9]], R.purple[1]).poly([[22, 11], [23, 3], [18, 9]], R.purple[1]);
    p.ball(16, 16, 7.5, 8, R.purple);
    p.eye(10.5, 12, { size: 4, look: -1, white: '#ffe27a' }).eye(16.5, 12, { size: 4, look: -1, white: '#ffe27a' });
    p.box(11, 18, 9, 3.4, INK).poly([[12, 18], [14, 18], [13, 21]], '#fff').poly([[17, 18], [19, 18], [18, 21]], '#fff');
    p.box(13, 24, 1.4, 3, R.horn[2]).box(18, 24, 1.4, 3, R.horn[2]);
  }],
  sprite: [32, 32, (p) => {
    for (let i = 0; i < 4; i++) p.tube([[9 + (i % 2), 28 - i * 3.6], [22 - (i % 2), 26.4 - i * 3.6]], 1.6, R.steel);
    p.ball(15.5, 10, 8, 7.5, R.blue);
    p.poly([[10, 5], [15, -1], [15, 5]], R.blue[2]).poly([[17, 4], [24, 0], [21, 7]], R.blue[2]);
    p.eye(9.5, 8, { size: 3.6, look: -1 }).eye(15.5, 8, { size: 3.6, look: -1 }).ball(12.5, 14.5, 2, 1.7, [INK, INK, INK, INK]);
    p.box(1, 6, 2, 5, '#ffeb9a').box(27, 14, 2, 5, '#ffeb9a').box(28, 7, 3, 1.4, '#ffeb9a');
  }],
  ram: [32, 32, (p) => {
    for (const x of [11, 16, 22, 26]) p.box(x, 23, 2.6, 7.5, x % 2 ? R.mush[0] : R.mush[1]);
    p.ball(19, 17, 11.5, 9, R.wool, { rough: 0.25 });
    cap(p, 2.5, 9, 11, 13, R.mush, { top: 0.6 });
    p.tube([[11, 9], [15, 7], [17, 11], [14, 14], [12, 12]], 1.8, R.horn);
    p.eye(4, 12, { size: 2.6, look: -1 }).eye(8.6, 12, { size: 2.6, look: -1 }).box(5, 19, 5, 1.1, INK);
  }],
  squelch: [32, 32, (p) => {
    p.ball(16, 27, 14, 4, R.slime).ball(16, 19, 11, 11, R.slime).box(6, 20, 1.6, 9, R.slime[1]).box(24, 21, 1.6, 8, R.slime[0]);
    p.ball(11, 12, 2.4, 1.8, [R.slime[3], R.slime[3], '#fff', '#fff']);
    p.eye(8, 16, { size: 4.4, look: -1 }).eye(16, 16, { size: 4.4, look: -1 }).box(10, 23, 9, 1.4, R.slime[0]).box(9, 22, 1.4, 1.4, R.slime[0]).box(19, 22, 1.4, 1.4, R.slime[0]);
    p.box(21, 9, 2, 2, R.slime[3]);
  }],
  toad: [32, 32, (p) => {
    p.ball(26, 24, 5, 6, R.rust).ball(16, 21, 13, 9, R.rust).ball(13, 25, 9, 4.6, R.horn);
    p.ball(9, 11, 4.4, 4.4, R.rust).ball(19, 11, 4.4, 4.4, R.rust);
    p.eye(6.5, 9, { size: 4.4, look: -1, white: '#ffe27a' }).eye(16.5, 9, { size: 4.4, look: -1, white: '#ffe27a' });
    p.box(4, 20, 18, 1.4, INK).ball(8, 29.5, 4.5, 1.9, R.rust).ball(22, 29.5, 4.5, 1.9, R.rust);
    p.ball(24, 16, 1.8, 1.6, R.crumb).ball(27, 21, 1.6, 1.5, R.crumb).ball(14, 16, 1.4, 1.2, R.crumb);
  }],
  spill: [32, 32, (p) => {
    p.ball(16, 29, 15, 2.8, R.coffee);
    p.tube([[24, 15], [30, 16], [30, 23], [24, 24]], 1.7, R.cream);
    p.poly([[5, 11], [26, 11], [24, 29], [7, 29]], (dx) => (dx < 9 ? R.cream[3] : dx > 21 ? R.cream[1] : R.cream[2]));
    p.ball(15.5, 11, 10.5, 2.6, R.coffee).tube([[21, 11], [23, 4], [18, 1], [14, 4]], 2.4, R.coffee).tube([[9, 12], [6, 16]], 1.6, R.coffee).tube([[14, 12], [14, 15]], 1.4, R.coffee);
    p.box(3, 3, 2.4, 2.4, R.coffee[2]).box(28, 6, 2.4, 2.4, R.coffee[2]).box(8, 0, 2, 2, R.coffee[2]);
    p.poly([[7, 15.5], [13, 18], [13, 19.4], [7, 17]], INK).poly([[22, 15.5], [16, 18], [16, 19.4], [22, 17]], INK);
    p.eye(9, 18, { size: 3.6, look: -1 }).eye(16, 18, { size: 3.6, look: -1 }).box(10, 24, 9, 2.4, INK).box(11.4, 24, 1.6, 1.2, '#fff').box(15.6, 24, 1.6, 1.2, '#fff');
  }],
  phantom: [32, 32, (p) => {
    p.poly([[6, 14], [26, 14], [28, 30], [24, 26], [20, 31], [16, 26], [12, 31], [8, 26], [4, 30]], (dx, dy) => (dy > 25 ? R.ghost[0] : dx > 21 ? R.ghost[1] : R.ghost[2]));
    cap(p, 5, 3, 22, 17, R.ghost, { top: 0.62 });
    p.box(9, 7, 4, 5.4, INK).box(16, 7, 4, 5.4, INK).box(9.5, 8, 1.6, 1.8, '#fff').box(16.5, 8, 1.6, 1.8, '#fff').ball(14.5, 16.5, 2.2, 1.8, [INK, INK, INK, INK]);
  }],
  armour: [32, 32, (p) => {
    p.box(9, 24, 5, 7, R.steel[1]).box(18, 24, 5, 7, R.steel[0]).box(8, 29, 6.4, 2.4, R.steel[2]).box(17, 29, 6.4, 2.4, R.steel[1]);
    p.ball(5, 15, 4, 4, R.steel).ball(27, 15, 4, 4, R.steel).tube([[4, 17], [4, 24]], 2, R.steel).tube([[28, 17], [28, 24]], 2, R.steel);
    p.box(7, 12, 18, 13, R.steel[1]).box(7, 12, 18, 1.6, R.steel[3]).box(23, 13, 2, 12, R.steel[0]);
    p.box(9, 15, 13, 7, INK);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) p.box(9.7 + c * 3.1, 15.8 + r * 3, 2.2, 2.2, (r + c) % 3 ? R.dark[2] : R.red[2]);
    p.ball(16, 6.5, 7, 6, R.steel).box(8, 6, 13, 3, INK).box(10, 6.6, 2.4, 1.8, '#ff6b5a').box(15.4, 6.6, 2.4, 1.8, '#ff6b5a');
    p.poly([[15, 1], [17, 1], [22, -3], [24, 3], [18, 3]], R.red[2]);
  }],
  wraith: [32, 32, (p) => {
    p.tube([[4, 31], [8, 3]], 0.9, R.wood).poly([[7, 2], [0, 4], [-2, 12], [3, 7], [9, 6]], (dx, dy) => (dy < 5 ? R.steel[3] : R.steel[2]));
    p.poly([[16, 1], [25, 9], [29, 30], [24, 27], [20, 31], [15, 27], [11, 31], [8, 26], [8, 10]], (dx, dy) => (dx < 13 ? R.dark[3] : dx < 21 ? R.dark[2] : R.dark[1]));
    p.ball(15, 11, 5.4, 6, [INK, INK, INK, INK]).box(11, 9.6, 2.6, 2.2, '#9dfbe0').box(16, 9.6, 2.6, 2.2, '#9dfbe0');
    p.tube([[12, 19], [7, 17]], 2, R.dark).ball(6.4, 17, 1.8, 1.8, R.cream);
    p.box(14, 20, 4, 4, R.lilac[1]).box(19, 23, 4, 4, R.lilac[0]);
  }],

  rattler: [56, 48, (p) => {
    p.tube([[44, 40], [52, 34], [50, 24]], 3, R.snake);
    p.tube([[49, 24], [46, 16], [50, 10], [53, 16], [50, 22]], 0.9, R.steel); // a stabiliser wire for a rattle
    p.tube([[14, 42], [44, 42]], 5, R.snake).tube([[42, 40], [16, 35]], 4.8, R.snake).tube([[17, 34], [38, 30]], 4.4, R.snake);
    p.tube([[37, 29], [34, 20], [24, 16], [20, 12]], 4.6, R.snake);
    for (const [x, y] of [[20, 42], [28, 42], [36, 42], [26, 37], [34, 38], [25, 32], [32, 31], [35, 22], [28, 17]]) p.box(x - 1.4, y - 2, 3, 3, R.snake[0]);
    p.ball(15, 11, 11, 7.6, R.snake).poly([[4, 13], [18, 15], [15, 20], [6, 18]], R.red[1]);
    p.poly([[6, 13.5], [9, 14], [7.6, 18]], '#fff').poly([[13, 14.4], [16, 14.8], [14.6, 18.6]], '#fff');
    p.tube([[5, 18], [1, 21]], 0.8, R.red).box(0, 22, 1.4, 1.4, R.red[2]);
    p.poly([[6, 5], [14, 8], [14, 9.4], [6, 7]], INK).eye(8, 8, { size: 4, look: -1, white: '#c9f56b' }).eye(16, 7.4, { size: 4, look: -1, white: '#c9f56b' });
  }],
  pingwyrm: [56, 48, (p) => {
    const wing = (dx, dy) => (dy < 14 ? R.blue[3] : dy < 22 ? R.blue[2] : R.blue[1]);
    p.poly([[34, 26], [38, 4], [56, 2], [51, 12], [54, 18], [47, 20], [48, 28], [41, 26]], wing);
    p.tube([[46, 36], [53, 40], [54, 32]], 2.4, R.blue).poly([[51, 33], [54, 25], [56, 33]], R.steel[3]);
    p.ball(36, 34, 13, 10, R.blue).ball(32, 37, 8, 6.4, R.ghost);
    p.box(28, 41, 5, 6, R.blue[1]).box(39, 41, 5, 6, R.blue[0]).box(26, 45, 7, 2.4, R.blue[2]).box(37, 45, 7, 2.4, R.blue[1]);
    for (let i = 0; i < 6; i++) p.tube([[20 + i * 1.6, 15.5 + i * 3.2], [30.5 + i * 1.6, 13.5 + i * 3.2]], 1.5, R.steel);
    p.tube([[23, 7], [30, 1]], 1.4, R.horn).tube([[17, 6], [20, -1]], 1.4, R.horn);
    p.ball(18, 11, 9, 7, R.blue).ball(9, 14, 7, 4.4, R.blue).box(3, 16, 13, 1.4, INK).poly([[5, 17], [7, 17], [6, 20]], '#fff').poly([[10, 17], [12, 17], [11, 20]], '#fff');
    p.box(4, 11.6, 1.6, 1.4, INK).eye(12.4, 7.4, { size: 4.2, look: -1, white: '#ffe27a' }).eye(19.4, 7.4, { size: 4, look: -1, white: '#ffe27a' });
  }],
  mushmaw: [56, 48, (p) => {
    p.ball(28, 43, 27, 5, R.mush).ball(28, 28, 23, 20, R.mush);
    for (const [x, y, r] of [[14, 13, 5], [28, 8, 6], [42, 14, 5]]) p.ball(x, y, r, r * 0.8, R.mush, { bias: 0.25 }); // rubber domes
    p.ball(26, 33, 16, 9, [INK, INK, '#2a1626', '#2a1626']).ball(26, 38, 9, 3.6, R.pink);
    for (const x of [13, 19, 25, 31, 36]) p.poly([[x, 25], [x + 4, 25], [x + 2, 30]], '#fff4d8');
    for (const x of [16, 23, 30]) p.poly([[x, 42], [x + 4, 42], [x + 2, 37.5]], '#fff4d8');
    p.eye(13, 16, { size: 6, look: -1, white: '#d2f08a' }).eye(29, 15, { size: 6, look: -1, white: '#d2f08a' });
    p.box(3, 32, 2.4, 11, R.mush[1]).box(47, 30, 2.4, 13, R.mush[0]).ball(46, 36, 2, 2, R.slime).ball(8, 30, 1.8, 1.8, R.slime);
  }],
  ghosting: [56, 48, (p) => {
    p.poly([[12, 18], [44, 18], [51, 46], [45, 41], [39, 47], [33, 41], [27, 47], [21, 41], [15, 47], [10, 41], [5, 46]], (dx, dy) => (dy > 40 ? R.dark[1] : dx > 38 ? R.dark[1] : dx < 17 ? R.lilac[1] : R.dark[2]));
    p.ball(28, 17, 15, 13, R.ghost).poly([[14, 19], [42, 19], [38, 30], [32, 27], [28, 31], [24, 27], [18, 30]], (dx) => (dx > 34 ? R.ghost[0] : R.ghost[1]));
    for (const [x, r] of [[14, R.orange], [23.5, R.yellow], [33, R.orange]]) cap(p, x, -1 + Math.abs(x - 23.5) * 0.18, 9, 7.4, r);
    p.box(15, 13, 8, 7.4, INK).box(28, 13, 8, 7.4, INK).box(16.4, 15, 3, 3, '#ff6b5a').box(29.4, 15, 3, 3, '#ff6b5a');
    p.ball(25, 25, 4, 2.6, [INK, INK, INK, INK]);
    p.tube([[12, 26], [4, 22]], 3, R.dark).tube([[44, 26], [52, 21]], 3, R.dark).ball(3.6, 21, 2.8, 3.2, R.ghost).ball(52.4, 20, 2.8, 3.2, R.ghost);
    p.box(0, 13, 6, 5, R.cream[2]).box(0, 17, 6, 1.6, R.cream[0]).box(49, 11, 6, 5, R.cream[2]).box(49, 15, 6, 1.6, R.cream[0]);
  }],
};

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

/** A foe facing left, `scale` 1 for battle. */
export const foeArt = (kind, scale = 1) => cached(`foe ${kind} ${scale}`, () => {
  const [w, h, draw] = FOE_ART[kind];
  const p = pad(w + 6, h + 6, scale, 3, 5); // room for horns, crowns and the outline
  draw(p);
  return p.outline().done();
});

/** The same drawing in one colour, for the flash when a hit lands. */
export const flat = (canvas, colour) => cached(`flat ${colour} ${canvas.dataset.id ??= String(cache.size)}`, () => {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
});

// ---------------------------------------------------------------- people: keycaps with legs

const LOOKS = {
  hero: { head: R.orange, body: R.blue, cape: R.red }, elder: { head: R.cream, body: R.purple, beard: true }, smith: { head: R.mint, body: R.wood },
  keeper: { head: R.lilac, body: R.steel }, child: { head: R.yellow, body: R.teal, small: true }, guide: { head: R.pink, body: R.rust, hat: true },
};

/** Someone on the map, 16 x 18, walking `dir` with their feet at `step` 0 to 3. */
export const personArt = (look, dir = 'down', step = 0) => cached(`person ${look} ${dir} ${step}`, () => {
  const l = LOOKS[look];
  const p = pad(18, 20);
  const x = 1, y = l.small ? 5 : 2;
  const swing = [0, 1, 0, -1][step];
  const bob = step % 2;
  const legs = y + 14;
  if (dir === 'left' || dir === 'right') { p.box(x + 5 + swing * 1.5, legs - 1, 3, 4, INK).box(x + 8 - swing * 1.5, legs - 1, 3, 4, l.body[0]); }
  else p.box(x + 4, legs - 1, 3, 4 - Math.max(0, swing), l.body[0]).box(x + 9, legs - 1, 3, 4 - Math.max(0, -swing), l.body[0]);
  if (l.cape && dir !== 'up') p.poly([[x + 3, y + 8], [x + 13, y + 8], [x + (dir === 'left' ? 16 : 14), legs + 1], [x + (dir === 'right' ? 0 : 2), legs + 1]], l.cape[1]);
  p.box(x + 4, y + 8 + bob * 0.5, 8, 6, l.body[2]).box(x + 10, y + 8, 2, 6, l.body[1]).box(x + 4, y + 11, 8, 1, l.body[0]);
  if (l.cape && dir === 'up') p.poly([[x + 4, y + 8], [x + 12, y + 8], [x + 14, legs + 1], [x + 2, legs + 1]], (dx) => (dx > x + 10 ? l.cape[1] : l.cape[2]));
  else p.box(x + 2.5, y + 9 + (swing > 0 ? -1 : 0), 2, 4, l.body[1]).box(x + 11.5, y + 9 + (swing < 0 ? -1 : 0), 2, 4, l.body[1]);
  cap(p, x + 2, y - bob, 12, 10, l.head, { top: 0.4 });
  if (dir !== 'up') {
    const e = dir === 'left' ? -2 : dir === 'right' ? 2 : 0;
    p.box(x + 5 + e, y + 5 - bob, 2, 3, INK).box(x + 9 + e, y + 5 - bob, 2, 3, INK);
  }
  if (l.beard && dir !== 'up') p.poly([[x + 4, y + 8], [x + 12, y + 8], [x + 8, y + 14]], '#fff');
  if (l.hat) p.box(x + 1, y + 0.6, 14, 1.6, R.wood[1]).box(x + 4, y - 2, 8, 3, R.wood[2]);
  return p.outline().done();
});

/** The hero in battle, from the side facing right, with a keyboard for a weapon. */
const BOARD_ART = { pangea: [24, 9, R.steel, R.blue], neo65: [17, 8, R.dark, R.cream], constellation: [20, 8, R.ghost, R.mint] };
export const heroArt = (weapon, pose = 'ready') => cached(`hero ${weapon} ${pose}`, () => {
  const p = pad(46, 40);
  const [bw, , frame, keys] = BOARD_ART[weapon];
  const x = 6, y = 7;
  const lean = pose === 'strike' ? 3 : pose === 'hurt' ? -3 : 0;
  p.poly([[x + 5 + lean, y + 13], [x + 13 + lean, y + 13], [x + 10, y + 29], [x - 4 - lean, y + 28]], (dx) => (dx < x + 3 ? R.red[1] : R.red[2]));
  p.box(x + 5, y + 24, 4.4, 7, R.dark[1]).box(x + 12, y + 24, 4.4, 7, R.dark[2]).box(x + 4.4, y + 29, 6.4, 2.6, R.wood[1]).box(x + 11.4, y + 29, 6.4, 2.6, R.wood[2]);
  p.box(x + 4 + lean * 0.6, y + 14, 13, 11, R.blue[1]).box(x + 4 + lean * 0.6, y + 14, 10, 9, R.blue[2]).box(x + 4 + lean * 0.4, y + 21, 13, 2, R.yellow[1]);
  cap(p, x + 0.5 + lean, y - 3, 20, 17, R.orange, { top: 0.42 });
  p.box(x + 10 + lean, y + 5, 3, 5, INK).box(x + 15 + lean, y + 5, 3, 5, INK).box(x + 10 + lean, y + 5, 1.2, 1.6, '#fff').box(x + 15 + lean, y + 5, 1.2, 1.6, '#fff');
  if (pose === 'hurt') p.box(x + 13, y + 11, 3, 1.6, INK);
  // the board, held like a sword (or straight out when striking)
  const a = pose === 'strike' ? -0.08 : pose === 'hurt' ? 0.75 : -1.15;
  const hx = x + 17 + lean, hy = y + 19;
  const at = (u, v) => [hx + u * Math.cos(a) - v * Math.sin(a), hy + u * Math.sin(a) + v * Math.cos(a)];
  p.poly([at(-2, -4), at(bw, -4), at(bw, 4), at(-2, 4)], frame[1]);
  p.poly([at(-2, -4), at(bw, -4), at(bw, -3), at(-2, -3)], frame[3]);
  for (let r = 0; r < 3; r++) for (let c = 0; c * 2.6 < bw - 2; c++) {
    const u = c * 2.6, v = -2.4 + r * 2;
    p.poly([at(u, v), at(u + 1.9, v), at(u + 1.9, v + 1.4), at(u, v + 1.4)], (c * 5 + r * 3) % 11 ? keys[2] : R.orange[2]);
  }
  p.tube([[x + 14 + lean, y + 17], [hx, hy]], 2, R.blue).ball(hx, hy, 2.3, 2.3, R.orange);
  return p.outline().done();
});

// ---------------------------------------------------------------- map tiles, 16 x 16

export const TILE = 16;
export const THEMES = {
  meadow: { ground: ['#6db544', '#7cc24f', '#5fa53b'], path: ['#d9b778', '#e6c98d', '#c09c5e'], deep: ['#3a86c8', '#4f9ddb', '#8cc7ee'], tree: ['#1f5a34', '#2f7d3f', '#4fa04a', '#8ccb5a'], rock: R.steel, bits: ['#ffffff', '#ffd34f', '#f28aa8'], cap: R.cream, sky: ['#8fd0f2', '#c4e9f7'], hill: ['#79b85a', '#5d9c48'] },
  snow: { ground: ['#dfe8f3', '#eef4fa', '#cbd7e8'], path: ['#b3b9cc', '#c5cadb', '#989fb8'], deep: ['#5f94c4', '#7bb0da', '#cde7f7'], tree: ['#23495c', '#39707a', '#7fb0b2', '#f4fafc'], rock: ['#4b5270', '#6d7694', '#98a2bb', '#eef3fa'], bits: ['#ffffff', '#b9c8de', '#a7badb'], cap: R.blue, sky: ['#7f9fd6', '#cfdff4'], hill: ['#aebfdc', '#8b9fc4'] },
  swamp: { ground: ['#5c7a4a', '#688854', '#4c683f'], path: ['#8a7552', '#9d8762', '#6f5d40'], deep: ['#4a4763', '#5b5876', '#7f7c97'], tree: ['#27382f', '#3d5440', '#5c7449', '#8a9a55'], rock: R.mush, bits: ['#c9d96f', '#a878c0', '#8fae5a'], cap: R.pink, sky: ['#73809a', '#b3ab9a'], hill: ['#56684f', '#435441'] },
  keep: { ground: ['#4a4568', '#544f74', '#3f3a5a'], path: ['#7c3048', '#8d3a54', '#5f2338'], deep: ['#1c1832', '#241f42', '#3a3263'], tree: ['#1c1832', '#241f42', '#3a3263', '#5b5092'], rock: R.dark, bits: ['#5f5985', '#3a3556', '#5f5985'], cap: R.lilac, sky: ['#1c1832', '#3a3263'], hill: ['#2b2648', '#241f42'] },
};

function speckle(ctx, X, Y, tones, seed, x, y) {
  ctx.fillStyle = tones[0];
  ctx.fillRect(X, Y, 16, 16);
  for (let i = 0; i < 9; i++) {
    const a = Math.floor(noise(x * 9 + i, y, seed) * 15), b = Math.floor(noise(x, y * 9 + i, seed + 1) * 15);
    ctx.fillStyle = tones[1 + (i % 2)];
    ctx.fillRect(X + a, Y + b, 2, 1);
  }
}

/** Pads that sit on a tile, drawn once. */
const treeArt = (theme) => cached(`tree ${theme}`, () => {
  const t = THEMES[theme].tree;
  const p = pad(18, 24);
  if (theme === 'snow') {
    p.box(8, 18, 3, 5, R.wood[0]);
    for (const [y, w] of [[13, 8], [8, 6.4], [3, 4.6]]) p.poly([[9.5, y - 3], [9.5 + w, y + 6], [9.5 - w, y + 6]], (dx, dy) => (dy < y + 1 ? t[3] : dx < 9 ? t[2] : t[1]));
  } else {
    p.box(7.5, 16, 4, 7, R.wood[theme === 'swamp' ? 0 : 1]);
    p.ball(9.5, 10, 8, 8, t).ball(5.5, 13, 5, 4.5, t).ball(13.5, 13, 5, 4.5, t);
    if (theme === 'swamp') p.box(3, 15, 1, 5, t[2]).box(14, 15, 1, 6, t[2]);
  }
  return p.outline(theme === 'snow' ? '#1d2f45' : '#17261d').done();
});
const rockArt = (theme, n) => cached(`rock ${theme} ${n}`, () => {
  const t = THEMES[theme].rock;
  const p = pad(18, 22);
  const lean = n ? 2 : -1;
  p.poly([[9 + lean, 2], [17, 20], [1, 20]], (dx, dy) => (dy < 7 + (dx % 3) ? t[3] : dx < 9 + lean * (1 - dy / 20) ? t[2] : t[1]));
  p.poly([[13, 11], [17.6, 20], [8, 20]], (dx) => (dx < 13 ? t[1] : t[0]));
  return p.outline('#20263a').done();
});
const capRock = (theme) => cached(`cap ${theme}`, () => {
  const p = pad(18, 18);
  cap(p, 1.5, 2, 14, 13, THEMES[theme].cap, { top: 0.6 });
  p.box(5, 4.4, 3, 1, THEMES[theme].cap[0]).box(5, 5, 1, 3, THEMES[theme].cap[0]).box(5, 7.4, 3, 1, THEMES[theme].cap[0]);
  return p.outline().done();
});
const HOUSE = [R.red, R.blue, R.mint, R.yellow];
/** A keycap somebody lives in, 48 x 52. */
const houseArt = (n) => cached(`house ${n}`, () => {
  const r = HOUSE[n % HOUSE.length];
  const p = pad(50, 54);
  p.box(35, 0, 5, 9, R.steel[1]).box(34, 0, 7, 2, R.steel[2]);
  cap(p, 2, 4, 45, 47, r, { top: 0.44 });
  p.box(20, 34, 10, 17, R.wood[0]).box(21, 35, 8, 16, R.wood[1]).box(26.6, 42, 1.4, 2, R.yellow[2]);
  for (const x of [9, 33]) p.box(x, 32, 8, 8, INK).box(x + 1, 33, 6, 6, '#ffe9a3').box(x + 3.5, 33, 1, 6, INK).box(x + 1, 35.5, 6, 1, INK);
  const letter = ['A', 'S', 'D', 'F'][n % 4];
  LETTER[letter].forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') p.box(12 + x * 2, 9 + y * 2, 2, 2, r[0]); }));
  return p.outline().done();
});

/** Capital letters, 3 x 5, for legends on caps and boards. */
const LETTER = Object.fromEntries(Object.entries({
  A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '.## #.. #.. #.. .##', D: '##. #.# #.# #.# ##.',
  E: '### #.. ##. #.. ###', F: '### #.. ##. #.. #..', G: '.## #.. #.# #.# .##', H: '#.# #.# ### #.# #.#',
  I: '### .#. .#. .#. ###', J: '..# ..# ..# #.# .#.', K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###',
  M: '#.# ### ### #.# #.#', N: '##. #.# #.# #.# #.#', O: '.#. #.# #.# #.# .#.', P: '##. #.# ##. #.. #..',
  Q: '.#. #.# #.# .#. ..#', R: '##. #.# ##. #.# #.#', S: '.## #.. .#. ..# ##.', T: '### .#. .#. .#. .#.',
  U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#.# #.# ### ### #.#', X: '#.# #.# .#. #.# #.#',
  Y: '#.# #.# .#. .#. .#.', Z: '### ..# .#. #.. ###',
}).map(([l, rows]) => [l, rows.split(' ')]));

/** The Great Board: three rows of keys, whose legends come back row by row. 96 x 34. */
export const boardArt = (rows) => cached(`board ${rows.join()}`, () => {
  const p = pad(98, 36);
  p.box(1, 1, 95, 33, R.wood[1]).box(1, 1, 95, 2, R.wood[3]).box(1, 31, 95, 3, R.wood[0]);
  [['top', 'QWERTYUIOP', 0], ['home', 'ASDFGHJKL', 3], ['bottom', 'ZXCVBNM', 7]].forEach(([row, letters, dx], y) => {
    const lit = rows.includes(row);
    [...letters].forEach((l, i) => {
      const kx = 3.5 + dx + i * 9, ky = 4 + y * 9;
      p.box(kx, ky, 8, 8, lit ? R.cream[1] : R.mush[1]).box(kx + 0.6, ky, 7, 6.6, lit ? R.cream[3] : R.mush[2]);
      if (lit) LETTER[l].forEach((bits, by) => [...bits].forEach((c, bx) => { if (c === '#') p.box(Math.floor(kx) + 2 + bx, Math.floor(ky) + 1 + by, 1, 1, R.orange[1]); }));
    });
  });
  return p.outline().done();
});
const shrineArt = (f) => cached(`shrine ${f}`, () => {
  const p = pad(18, 24);
  p.box(3, 18, 13, 4, R.steel[1]).box(3, 18, 13, 1, R.steel[3]).box(5, 14, 9, 4, R.steel[2]).box(11, 14, 3, 4, R.steel[1]);
  p.poly([[9.5, 1 + f], [13, 7 + f], [9.5, 13 + f], [6, 7 + f]], (dx) => (dx < 9.5 ? '#bff6ff' : '#4fc8e0')).box(8, 5 + f, 1, 3, '#fff');
  return p.outline().done();
});
const chestArt = (open) => cached(`chest ${open}`, () => {
  const p = pad(18, 18);
  p.box(2, 8, 13, 7, R.wood[1]).box(2, 13, 13, 2, R.wood[0]);
  if (open) p.box(2, 3, 13, 4, R.wood[0]).box(3, 7, 11, 2, INK);
  else p.box(2, 4, 13, 5, R.wood[2]).box(2, 4, 13, 1, R.wood[3]).box(2, 8, 13, 1, INK).box(7, 7, 3, 4, R.yellow[2]);
  p.box(3.6, open ? 3 : 4, 1, 11, R.yellow[1]).box(12.6, open ? 3 : 4, 1, 11, R.yellow[1]);
  return p.outline().done();
});
const signArt = () => cached('sign', () => {
  const p = pad(18, 18);
  p.box(7.5, 9, 2.4, 7, R.wood[0]).box(2, 3, 13, 8, R.wood[2]).box(2, 3, 13, 1, R.wood[3]).box(4, 5.4, 9, 1, R.wood[0]).box(4, 8, 6, 1, R.wood[0]);
  return p.outline().done();
});
const legendArt = () => cached('legend', () => {
  const p = pad(18, 18);
  cap(p, 3, 4, 12, 11, R.lilac, { top: 0.55 });
  p.box(6, 10, 1.6, 2.6, INK).box(10.4, 10, 1.6, 2.6, INK);
  return p.outline().done();
});
const wallTile = (ctx, X, Y, front) => {
  ctx.fillStyle = front ? '#5d5784' : '#2b2648';
  ctx.fillRect(X, Y, 16, 16);
  if (!front) { ctx.fillStyle = '#332d54'; ctx.fillRect(X + 2, Y + 3, 5, 1); ctx.fillRect(X + 9, Y + 10, 5, 1); return; }
  ctx.fillStyle = '#7f79a8'; ctx.fillRect(X, Y, 16, 2);
  ctx.fillStyle = '#3f3a5e';
  for (const y of [6, 11]) ctx.fillRect(X, Y + y, 16, 1);
  ctx.fillRect(X + 4, Y + 2, 1, 4); ctx.fillRect(X + 12, Y + 7, 1, 4); ctx.fillRect(X + 6, Y + 12, 1, 4);
};

const isTree = (c) => c === 'T', isPath = (c) => '=@%<>'.includes(c);

/** Paint the parts of a map that lie flat, once for each of two water frames. */
export function groundArt(map, at, frame) {
  const w = map.tiles[0].length, h = map.tiles.length;
  const canvas = document.createElement('canvas');
  canvas.width = w * 16;
  canvas.height = h * 16;
  const ctx = canvas.getContext('2d');
  const t = THEMES[map.theme];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y), X = x * 16, Y = y * 16;
    if (c === 'W' || c === 'I') { wallTile(ctx, X, Y, y < h - 1 && !'WI'.includes(at(x, y + 1))); continue; }
    if (c === '~') {
      ctx.fillStyle = t.deep[0];
      ctx.fillRect(X, Y, 16, 16);
      ctx.fillStyle = t.deep[1];
      for (let i = 0; i < 3; i++) ctx.fillRect(X + ((Math.floor(noise(x, y, i) * 12) + frame * 3) % 12), Y + 2 + i * 5, 4, 1);
      ctx.fillStyle = t.deep[2];
      if (noise(x, y, 9) > 0.6) ctx.fillRect(X + 5 + frame * 2, Y + 8, 3, 1);
      const dry = (c2) => c2 !== '~' && c2 !== '#';
      ctx.fillStyle = t.ground[2];
      if (dry(at(x, y - 1))) { ctx.fillRect(X, Y, 16, 3); ctx.fillStyle = t.deep[2]; ctx.fillRect(X, Y + 3, 16, 1); }
      ctx.fillStyle = t.ground[2];
      if (dry(at(x - 1, y))) ctx.fillRect(X, Y, 1, 16);
      if (dry(at(x + 1, y))) ctx.fillRect(X + 15, Y, 1, 16);
      if (dry(at(x, y + 1))) ctx.fillRect(X, Y + 15, 16, 1);
      continue;
    }
    if (c === '#') {
      ctx.fillStyle = t.deep[0];
      ctx.fillRect(X, Y, 16, 16);
      const across = isPath(at(x - 1, y)) || isPath(at(x + 1, y)) || at(x - 1, y) === '#' || at(x + 1, y) === '#';
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = R.wood[2];
        if (across) ctx.fillRect(X + i * 4, Y + 1, 3, 14); else ctx.fillRect(X + 1, Y + i * 4, 14, 3);
        ctx.fillStyle = R.wood[0];
        if (across) ctx.fillRect(X + i * 4 + 3, Y + 1, 1, 14); else ctx.fillRect(X + 1, Y + i * 4 + 3, 14, 1);
      }
      ctx.fillStyle = R.wood[3];
      if (across) { ctx.fillRect(X, Y, 16, 1); ctx.fillRect(X, Y + 15, 16, 1); } else { ctx.fillRect(X, Y, 1, 16); ctx.fillRect(X + 15, Y, 1, 16); }
      continue;
    }
    speckle(ctx, X, Y, t.ground, 3, x, y);
    if (map.theme === 'keep') {
      ctx.fillStyle = t.ground[2];
      ctx.fillRect(X, Y + 15, 16, 1);
      ctx.fillRect(X + 15, Y, 1, 16);
    }
    if (isPath(c)) {
      const n = isPath(at(x, y - 1)), s = isPath(at(x, y + 1)), e = isPath(at(x + 1, y)) || c === '>', o = isPath(at(x - 1, y)) || c === '<';
      const l = o ? 0 : 2, r = e ? 16 : 14, u = n ? 0 : 2, d = s ? 16 : 14;
      ctx.fillStyle = t.path[2];
      ctx.fillRect(X + l, Y + u, r - l, d - u);
      ctx.fillStyle = t.path[0];
      ctx.fillRect(X + l + (o ? 0 : 1), Y + u + (n ? 0 : 1), r - l - (o ? 0 : 1) - (e ? 0 : 1), d - u - (n ? 0 : 1) - (s ? 0 : 1));
      ctx.fillStyle = t.path[1];
      for (let i = 0; i < 4; i++) ctx.fillRect(X + 3 + Math.floor(noise(x, y, i + 20) * 9), Y + 3 + Math.floor(noise(y, x, i + 30) * 9), 2, 1);
    } else if (c === ',') {
      for (let i = 0; i < 4; i++) {
        const fx = X + 2 + (i % 2) * 7 + Math.floor(noise(x, y, i) * 4), fy = Y + 3 + Math.floor(i / 2) * 7;
        ctx.fillStyle = t.bits[i % 3];
        ctx.fillRect(fx, fy, 2, 2);
        ctx.fillStyle = t.ground[2];
        ctx.fillRect(fx, fy + 2, 1, 2);
      }
    } else if (map.theme !== 'keep' && noise(x, y, 77) > 0.75) {
      ctx.fillStyle = t.ground[2];
      const gx = X + 4 + Math.floor(noise(x, y, 78) * 6);
      ctx.fillRect(gx, Y + 7, 1, 3); ctx.fillRect(gx + 2, Y + 6, 1, 4); ctx.fillRect(gx + 4, Y + 7, 1, 3);
    }
  }
  return canvas;
}

/** What stands up from a tile, as [canvas, dx, dy], drawn in order of y so people can walk behind. */
export function standing(map, c, x, y, { frame = 0, opened = false, rows = [], house = 0 } = {}) {
  if (isTree(c)) return [treeArt(map.theme), -1, -8];
  if (c === '^') return [rockArt(map.theme, noise(x, y, 4) > 0.5 ? 1 : 0), -1, -6];
  if (c === 'O') return [capRock(map.theme), -1, -2];
  if (c === 'S') return [shrineArt(frame), -1, -8];
  if (c === '$') return [chestArt(opened), -1, -2];
  if (c === 'H') return [houseArt(house), -1, -6];
  if (c === 'G') return [boardArt(rows), -1, -3];
  return null;
}
export const personOrSign = (look, frame) => (look === 'sign' ? signArt() : look === 'legend' ? legendArt() : personArt(look, 'down', frame ? 1 : 0));

/** A brazier's flame, drawn over its wall. */
export function flame(ctx, X, Y, time) {
  const f = Math.floor(time / 130 + X) % 3;
  ctx.fillStyle = INK; ctx.fillRect(X + 5, Y + 9, 6, 2); ctx.fillRect(X + 7, Y + 11, 2, 3);
  ctx.fillStyle = '#f26b1d'; ctx.fillRect(X + 5, Y + 4 + (f % 2), 6, 5 - (f % 2));
  ctx.fillStyle = '#ffc64a'; ctx.fillRect(X + 6 + (f === 2 ? 1 : 0), Y + 3 + f, 3, 6 - f);
  ctx.fillStyle = '#fff3c0'; ctx.fillRect(X + 7, Y + 7, 2, 2);
}

// ---------------------------------------------------------------- battle backdrops

export const backdrop = (theme, w, h) => cached(`back ${theme} ${w} ${h}`, () => {
  const t = THEMES[theme];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const horizon = Math.round(h * 0.56);
  // sky in bands, with a dithered edge between them
  const mix = (a, b, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k)).join()})`;
  for (let y = 0; y < horizon; y++) for (let x = 0; x < w; x++) {
    const k = (y / horizon) * 5 + ((x + y) % 2 ? 0.25 : -0.25);
    ctx.fillStyle = mix(t.sky[0], t.sky[1], Math.max(0, Math.min(5, Math.floor(k))) / 5);
    ctx.fillRect(x, y, 1, 1);
  }
  const skyline = (seed, base, height, colour, step) => {
    ctx.fillStyle = colour;
    for (let x = 0; x < w; x++) {
      const i = Math.floor(x / step), f = (x % step) / step, s = f * f * (3 - 2 * f);
      const a = noise(i, 0, seed), b = noise(i + 1, 0, seed);
      const top = Math.round(base - height * (a + (b - a) * (theme === 'snow' ? f : s)));
      ctx.fillRect(x, top, 1, horizon - top + 1);
      if (theme === 'snow') { ctx.fillStyle = '#f4f8fd'; ctx.fillRect(x, top, 1, 2 + (x % 3)); ctx.fillStyle = colour; }
    }
  };
  if (theme === 'keep') {
    for (let x = 6; x < w; x += 34) {
      ctx.fillStyle = '#0f0c20'; ctx.fillRect(x, 6, 12, horizon - 14); ctx.fillRect(x + 2, 4, 8, 2);
      ctx.fillStyle = '#4b4585'; ctx.fillRect(x + 2, 8, 3, horizon - 18); ctx.fillRect(x + 7, 8, 3, horizon - 18);
      ctx.fillStyle = '#4a4470'; ctx.fillRect(x + 20, 0, 6, horizon);
      ctx.fillStyle = '#6a6396'; ctx.fillRect(x + 20, 0, 2, horizon);
    }
  } else {
    skyline(theme.length, horizon - 4, h * 0.3, t.hill[0], 26);
    skyline(theme.length + 7, horizon, h * 0.16, t.hill[1], 17);
    if (theme !== 'snow') for (let x = 2; x < w; x += 13) {
      const s = 3 + Math.floor(noise(x, 1, 8) * 4), b = horizon + 1;
      ctx.fillStyle = t.tree[1]; ctx.fillRect(x, b - s - 3, s + 2, s + 3); ctx.fillRect(x - 1, b - s - 1, s + 4, s);
      ctx.fillStyle = t.tree[2]; ctx.fillRect(x, b - s - 3, s, 2);
    }
  }
  ctx.fillStyle = t.ground[0];
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = t.ground[2];
  ctx.fillRect(0, horizon, w, 1);
  for (let i = 0; i < w * 0.9; i++) {
    const y = horizon + 2 + Math.floor(noise(i, 2, 1) ** 1.5 * (h - horizon - 2));
    ctx.fillStyle = t.ground[1 + (i % 2)];
    ctx.fillRect(Math.floor(noise(i, 3, 2) * w), y, 2 + Math.floor((y - horizon) / 8), 1);
  }
  for (const [cx, r] of [[0.23, 20], [0.74, 25]]) { // the ground each side stands on
    ctx.fillStyle = t.path[2];
    for (let y = -4; y <= 4; y++) { const half = Math.round(r * Math.sqrt(1 - (y / 4.6) ** 2)); ctx.fillRect(Math.round(w * cx) - half, h - 9 + y, half * 2, 1); }
    ctx.fillStyle = t.path[0];
    for (let y = -4; y <= 2; y++) { const half = Math.round((r - 1) * Math.sqrt(1 - ((y + 1) / 4.2) ** 2)) || 0; ctx.fillRect(Math.round(w * cx) - half, h - 9 + y, half * 2, 1); }
  }
  return canvas;
});
