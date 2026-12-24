// The typing racer's view: a road in the style of early arcade racers, drawn line by line on a small
// canvas that the page shows enlarged. It only draws; racer.js says where everything is.
import { CAR, LAMP, LIVERIES, SCENERY, TURNS, carViews, gantry, hex, mix, rgb, rng, sheet } from './racer-sprites.js';

export const PER_KEY = 7; // road pieces driven for each key
const PIECE = 200, ROAD = 2000, CAM_UP = 1300, DEPTH = 0.84, SEE = 170;
export const CAR_AHEAD = 7; // pieces between the camera and the player's car
export const RUN_OUT = 400; // road after the finish line
const LINE = 26; // the start line, pieces past the front of the grid

const LOOKS = {
  coast: {
    sky: ['#2a1259', '#7b2a7d', '#f0566e', '#ffb36b', '#ffe3a0'], sun: ['#fff0a8', '#ff7a59', 0.66, 0.2], land: ['#dca46c', '#d29860'], road: ['#5b4a68', '#564563'],
    edge: ['#fff0dc', '#ef5a6f'], lane: '#ffe9c9', haze: '#f79a72', far: 'sea', curvy: 0.8, hilly: 0.7,
  },
  city: {
    sky: ['#05051a', '#0e0b38', '#2a1160', '#6a1b86', '#d63a8f'], sun: null, land: ['#15133a', '#181643'], road: ['#26264a', '#232345'],
    edge: ['#36e0ff', '#ff4fa3'], lane: '#ffd166', haze: '#6a1f80', far: 'skyline', curvy: 0.7, hilly: 0.35,
  },
  canyon: {
    sky: ['#1b7fa6', '#3fa6b8', '#8fd0bd', '#f5e2b0', '#ffd08a'], sun: ['#fffbe0', '#fff3c0', 0.24, 0.1], land: ['#d9824a', '#d07842'], road: ['#6d5a5a', '#675555'],
    edge: ['#fff3e0', '#a8432c'], lane: '#fff3e0', haze: '#f2bd84', far: 'mesa', curvy: 1.1, hilly: 1,
  },
  snow: {
    sky: ['#3f86c4', '#69a9da', '#9dcbea', '#cde6f5', '#f3fafd'], sun: null, land: ['#f3f9fd', '#e8f2f9'], road: ['#66788a', '#617384'],
    edge: ['#ffffff', '#d63c3c'], lane: '#ffffff', haze: '#dcecf6', far: 'peaks', curvy: 1.3, hilly: 1.4, flakes: 70,
  },
};

/** The bends and hills: a list of road pieces, the same every time for a track. */
function layRoad(look, seed, count) {
  const r = rng(seed), road = [];
  let y = 0;
  const ease = (a, b, t) => a + (b - a) * (0.5 - Math.cos(t * Math.PI) / 2);
  const add = (n, curve, rise) => {
    const from = y, third = Math.floor(n / 3);
    for (let i = 0; i < n; i++) {
      const bend = i < third ? ease(0, curve, i / third) : i < third * 2 ? curve : ease(curve, 0, (i - third * 2) / (n - third * 2));
      y = ease(from, from + rise, (i + 1) / n);
      road.push({ curve: bend, y });
    }
  };
  add(60, 0, 0);
  while (road.length < count) {
    const curve = r() < 0.25 ? 0 : (r() < 0.5 ? -1 : 1) * (1 + r() * 3.4) * look.curvy;
    const rise = (r() - 0.5) * 5200 * look.hilly - y * 0.35;
    add(75 + Math.floor(r() * 90), curve, rise);
  }
  return road;
}

const cars = {}; // drawn once each, when first needed
const views = (id) => (cars[id] ??= carViews(LIVERIES[id] ?? LIVERIES.other));

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function makeScene(canvas, track, seed) {
  const look = LOOKS[track.id];
  const g = canvas.getContext('2d', { alpha: false });
  const finish = track.keys * PER_KEY;
  const road = layRoad(look, seed, finish + RUN_OUT + SEE + 20);
  const haze = hex(look.haze);
  let W = 0, H = 0, horizon = 0, sky = null, far = null;

  // roadside things, by piece of road
  const things = new Map();
  const put = (at, thing) => things.set(at, [...(things.get(at) ?? []), thing]);
  {
    const r = rng(seed + 99);
    const kinds = SCENERY[track.id].map((k) => ({ ...k, art: k.make() }));
    const bag = kinds.flatMap((k) => Array(k.often ?? 1).fill(k));
    for (let i = 12; i < road.length - 2; i += track.id === 'city' ? 5 : 4) {
      for (const side of [-1, 1]) {
        if (r() < 0.3) continue;
        const k = bag[Math.floor(r() * bag.length)];
        put(i + (side > 0 ? 1 : 0), { art: k.art, wide: k.wide * (0.85 + r() * 0.3), x: side * (k.off + r() * r() * 2.6) });
      }
    }
    if (LAMP[track.id]) {
      const lamp = LAMP[track.id]();
      for (let i = 20; i < road.length; i += 24) { put(i, { art: lamp, wide: 0.42, x: 1.12 }); put(i + 12, { art: lamp, wide: 0.42, x: -1.12, flip: true }); }
    }
    put(CAR_AHEAD + LINE, { art: gantry('START', '#1c1c1c', '#ffffff'), wide: 2.5, x: 0 });
    put(CAR_AHEAD + finish, { art: gantry('FINISH', '#f26b1d', '#1a1a1a'), wide: 2.5, x: 0 });
    for (const f of [0.25, 0.5, 0.75]) put(CAR_AHEAD + Math.round(finish * f), { art: gantry(`${f * 100}%`, '#e9a23b', '#1a1a1a'), wide: 2.5, x: 0 });
  }

  function paintSky() {
    const stops = look.sky.map(hex);
    sky = sheet(W, H, (_box, ctx) => {
      const image = ctx.createImageData(W, H);
      for (let y = 0; y < H; y++) {
        const at = Math.min(0.9999, y / (horizon + 6)) * (stops.length - 1);
        for (let x = 0; x < W; x++) { // five steps between colours, blended by a dot pattern
          const v = Math.floor((at % 1) * 5 + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16) / 5;
          const c = mix(stops[Math.floor(at)], stops[Math.floor(at) + 1], v);
          image.data.set([...c, 255], (y * W + x) * 4);
        }
      }
      ctx.putImageData(image, 0, 0);
      const dot = (x, y, c, s = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), s, s); };
      const r = rng(5);
      if (track.id === 'city' || track.id === 'coast') for (let i = 0; i < 70; i++) dot(r() * W, r() * horizon * (track.id === 'city' ? 0.6 : 0.3), r() < 0.2 ? '#ffffff' : '#a99be0');
      if (look.sun) {
        const [top, low, height, size] = look.sun, R = H * size, cx = W / 2, cy = horizon * height;
        for (let y = -Math.floor(R); y <= R; y++) {
          const half = Math.sqrt(R * R - y * y), t = (y + R) / (2 * R);
          if (track.id === 'coast' && t > 0.45 && Math.floor(y) % 7 < Math.floor((t - 0.35) * 6)) continue; // the setting sun's stripes
          ctx.fillStyle = rgb(mix(hex(top), hex(low), t));
          ctx.fillRect(Math.round(cx - half), Math.round(cy + y), Math.round(half * 2), 1);
        }
      }
      if (track.id === 'snow' || track.id === 'canyon') {
        for (let i = 0; i < 7; i++) {
          const x = r() * W, y = horizon * (0.12 + r() * 0.45), w = 26 + r() * 50;
          for (let k = 0; k < 5; k++) { ctx.fillStyle = k > 3 ? '#dbeaf4' : '#ffffff'; const inset = Math.abs(k - 3) * w * 0.12; ctx.fillRect(Math.round(x + inset), Math.round(y + k * 2), Math.round(w - inset * 2), 2); }
        }
      }
    });
    // hills or buildings on the skyline: twice the width, so they can slide past in the bends
    const wide = W * 2;
    far = sheet(wide, H, (box) => {
      const r = rng(17);
      const wave = (x, parts) => parts.reduce((n, [k, a, p]) => n + a * Math.sin((x / wide) * Math.PI * 2 * k + p), 0); // meets itself at the ends
      if (look.far === 'skyline') {
        for (const [colour, tall, lit] of [['#2a1560', 0.42, 0], ['#130d38', 0.28, 0.35]]) {
          for (let x = 0; x < wide;) {
            const w = Math.min(wide - x, 8 + Math.floor(r() * 18)), h = H * tall * (0.35 + r() * 0.65);
            box(x, horizon - h, w, h, colour);
            if (lit) for (let y = horizon - h + 3; y < horizon - 2; y += 4) for (let i = 2; i < w - 2; i += 3) if (r() < lit) box(x + i, y, 1, 2, r() < 0.7 ? '#ffd98a' : '#5fe3ff');
            x += w;
          }
        }
        return;
      }
      if (look.far === 'sea') {
        for (let y = 0; y < H * 0.07; y++) {
          box(0, horizon - H * 0.07 + y, wide, 1, rgb(mix(hex('#f58a6c'), hex('#7a3a80'), y / (H * 0.07))));
          for (let i = 0; i < 14; i++) box(r() * wide, horizon - H * 0.07 + y, 3 + r() * 12, 1, '#ffcf96');
        }
        for (let x = 0; x < wide; x++) { const h = Math.max(0, wave(x, [[2, 0.09, 1], [5, 0.025, 2], [11, 0.01, 0]]) - 0.02) * H; box(x, horizon - h, 1, h, '#54276a'); }
        return;
      }
      for (let layer = 0; layer < 2; layer++) {
        for (let x = 0; x < wide; x++) {
          if (look.far === 'mesa') {
            const v = wave(x, [[3 + layer * 2, 1, layer * 2], [7, 0.6, 1 + layer]]), step = v > 0.75 ? 0.26 : v > 0.1 ? 0.15 : 0.05;
            const h = H * (step - layer * 0.05) + Math.round(wave(x, [[31, 1.4, 0]]));
            for (let y = 0; y < h; y++) box(x, horizon - h + y, 1, 1, [['#d98d62', '#c87850'], ['#b9583a', '#a34a33']][layer][Math.floor(y / 5) % 2]);
          } else {
            const jag = Math.abs(((x * (layer ? 9 : 6)) / wide) % 1 - 0.5) * 2;
            const h = H * ((layer ? 0.06 : 0.12) + jag * (layer ? 0.13 : 0.24)) + wave(x, [[23, 3, 0], [41, 2, 1]]);
            box(x, horizon - h, 1, h, layer ? '#7fa6c6' : '#a5c5de');
            box(x, horizon - h, 1, Math.max(0, h * 0.45 + wave(x, [[53, 5, 0]])), layer ? '#e6f2fa' : '#f6fbfe');
          }
        }
      }
    });
  }

  /** Fit the canvas to its box, with every picture pixel covering a whole number of screen pixels. */
  function resize() {
    const box = canvas.parentElement.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!box.width) return;
    const k = Math.max(1, Math.round((box.width * dpr) / 400));
    const w = Math.ceil((box.width * dpr) / k), h = Math.ceil((box.height * dpr) / k);
    if (w === W && h === H) return;
    canvas.width = W = w;
    canvas.height = H = h;
    canvas.style.width = `${(w * k) / dpr}px`;
    canvas.style.height = `${(h * k) / dpr}px`;
    horizon = Math.round(H * 0.42);
    paintSky();
  }

  const smoke = [];
  let slide = 0, drift = 0, lastPos = 0;
  const flakes = Array.from({ length: look.flakes ?? 0 }, (_, i) => { const r = rng(i + 1); return { x: r(), y: r(), v: 0.4 + r() * 0.8, s: r() < 0.25 ? 2 : 1 }; });

  /**
   * Draw a moment of the race.
   *   pos     how far the player has driven, in road pieces
   *   speed   pieces a second, for the bounce and the speed lines
   *   player  { car, x, yaw } x across the road (-1 to 1), yaw in turns
   *   rivals  [{ car, x, pos }]
   *   waiting before the start, when the page writes over the view, so the banner stays away
   */
  function draw({ pos, speed = 0, player, rivals = [], nitro = 0, skidding = 0, dt = 0, calm = false, waiting = false }) {
    if (!W) resize();
    if (!W) return;
    g.imageSmoothingEnabled = false;
    const base = Math.floor(pos), part = pos - base;
    const here = road[Math.min(base, road.length - SEE - 2)];
    if (pos < lastPos) slide = 0;
    slide += here.curve * (pos - lastPos) * 0.16;
    lastPos = pos;
    g.drawImage(sky, 0, 0);
    const shift = ((Math.round(slide) % (W * 2)) + W * 2) % (W * 2);

    // where the camera is: it follows the road under the car
    const carAt = Math.min(base + CAR_AHEAD, road.length - 2);
    const ground = road[carAt].y + (road[carAt + 1].y - road[carAt].y) * part;
    const camY = ground + CAM_UP;
    const tip = Math.round(Math.max(-1, Math.min(1, (road[Math.min(carAt + 25, road.length - 1)].y - ground) / 4000)) * H * 0.05);
    const eye = horizon - tip;
    g.drawImage(far, -shift, -tip);
    if (shift > W) g.drawImage(far, W * 2 - shift, -tip);
    g.fillStyle = look.land[0];
    g.fillRect(0, eye, W, H - eye);

    // project the pieces ahead
    const points = [];
    let x = 0, dx = -here.curve * part;
    for (let n = 0; n <= SEE; n++) {
      const p = road[Math.min(base + n, road.length - 1)];
      const z = Math.max(0.25, n - part) * PIECE, scale = DEPTH / z;
      points.push({ x: W / 2 + (scale * x * W) / 2, y: eye + (scale * (camY - p.y) * H) / 2, w: (scale * ROAD * W) / 2, scale, n: base + n, clip: 0 });
      x += dx;
      dx += p.curve;
    }
    // near to far, only the lines not yet covered by a rise in front
    let covered = H;
    for (let n = 1; n < SEE; n++) {
      const a = points[n], b = points[n + 1];
      a.clip = covered;
      const from = Math.min(covered, Math.ceil(a.y)), to = Math.max(0, Math.ceil(b.y));
      if (to >= from) continue;
      const stripe = Math.floor(a.n / 4) % 2, fog = Math.max(0, (n / SEE - 0.25) / 0.75) ** 1.4;
      const tint = (c) => rgb(mix(hex(c), haze, fog));
      const land = tint(look.land[stripe]), tar = tint(look.road[stripe]), edge = tint(look.edge[stripe]), lane = tint(look.lane);
      const startLine = a.n === CAR_AHEAD + LINE || a.n === CAR_AHEAD + finish;
      for (let y = to; y < from; y++) {
        const t = a.y === b.y ? 0 : (a.y - y) / (a.y - b.y), cx = a.x + (b.x - a.x) * t, w = a.w + (b.w - a.w) * t;
        const bar = (l, r2, c) => { const s = Math.round(cx + l * w), e = Math.round(cx + r2 * w); if (e > 0 && s < W) { g.fillStyle = c; g.fillRect(s, y, Math.max(1, e - s), 1); } };
        g.fillStyle = land;
        g.fillRect(0, y, W, 1);
        bar(-1.1, 1.1, edge);
        bar(-1, 1, tar);
        if (startLine) for (let i = 0; i < 16; i++) bar(-1 + i / 8, -1 + (i + 1) / 8, (i + Math.floor(t * 2)) % 2 ? '#1c1c1c' : '#ffffff');
        else if (stripe) { bar(-0.35, -0.325, lane); bar(0.325, 0.35, lane); }
      }
      covered = to;
    }

    // things by the road and the other cars, far to near
    const ahead = rivals.map((r) => ({ ...r, z: r.pos - pos + CAR_AHEAD })).filter((r) => r.z > 1.5 && r.z < SEE - 2);
    const between = (z) => { // a spot part way along a piece, in perspective
      const n = Math.floor(z + part), a = points[n], b = points[n + 1];
      const scale = 1 / (1 / a.scale + (1 / b.scale - 1 / a.scale) * (z + part - n)), k = (scale - a.scale) / (b.scale - a.scale);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: (scale * ROAD * W) / 2, clip: Math.max(a.clip, b.clip) };
    };
    const stamp = (art, cx, foot, width, clip, flip = false) => {
      const h = (art.height * width) / art.width, top = foot - h, show = Math.min(h, clip - top);
      if (show < 1 || width < 1.5 || cx + width / 2 < 0 || cx - width / 2 > W) return;
      g.save();
      if (flip) { g.translate(Math.round(cx) * 2, 0); g.scale(-1, 1); }
      g.drawImage(art, 0, 0, art.width, (art.height * show) / h, Math.round(cx - width / 2), Math.round(top), Math.round(width), Math.round(show));
      g.restore();
    };
    const drawCar = (id, at, cx, yaw, clip, bounce = 0) => {
      const turn = ((Math.round(yaw * TURNS) % TURNS) + TURNS) % TURNS, k = (at.w * 0.29) / CAR.wide;
      const art = views(id)[turn], h = CAR.h * k;
      g.fillStyle = 'rgb(0 0 0 / .28)';
      const half = at.w * (0.15 * Math.abs(Math.cos(yaw * Math.PI * 2)) + 0.24 * Math.abs(Math.sin(yaw * Math.PI * 2)));
      if (at.y < clip) g.fillRect(Math.round(cx - half), Math.round(at.y - 6 * k), Math.round(half * 2), Math.max(1, Math.round(9 * k)));
      stamp(art, cx, at.y + h * (1 - CAR.foot / CAR.h) - bounce - 14 * k, CAR.w * k, clip);
    };
    const drawPlayer = () => {
      const at = between(CAR_AHEAD), bounce = calm || speed < 5 ? 0 : Math.floor(pos / 3) % 2;
      const cx = at.x + player.x * at.w, k = (at.w * 0.29) / CAR.wide;
      if (nitro > 0 && Math.abs(player.yaw) < 0.04) for (const s of [-1, 1]) { // not while it's sideways
        const long = (8 + ((pos * 7) % 5)) * k * 1.5 * Math.min(1, nitro * 2);
        const fx = Math.round(cx + s * 19 * k), fy = Math.round(at.y - 5 * k);
        g.fillStyle = '#ff7a1a'; g.fillRect(fx - Math.round(4 * k), fy, Math.round(8 * k), Math.round(long));
        g.fillStyle = '#ffe27a'; g.fillRect(fx - Math.round(2 * k), fy, Math.round(4 * k), Math.round(long * 0.6));
      }
      drawCar(player.car, at, cx, player.yaw, H, bounce);
      if (skidding > 0 && dt && !calm) for (const s of [-1, 1]) smoke.push({ x: cx + s * at.w * 0.11 + (Math.random() - 0.5) * 8, y: at.y - 1, r: 1 + Math.random() * 2, life: 1 });
      for (let i = smoke.length - 1; i >= 0; i--) {
        const s = smoke[i];
        s.life -= dt * 1.6;
        s.y += dt * (speed * 0.9 - 8); // left behind on the road, so it comes towards us
        s.x += dt * (s.x - W / 2) * speed * 0.025;
        s.r += dt * 9;
        if (s.life <= 0) { smoke.splice(i, 1); continue; }
        g.globalAlpha = Math.min(0.7, s.life);
        g.fillStyle = '#eceaf0';
        g.fillRect(Math.round(s.x - s.r), Math.round(s.y - s.r * 0.6), Math.round(s.r * 2), Math.round(s.r * 1.2));
        g.fillRect(Math.round(s.x - s.r * 0.6), Math.round(s.y - s.r), Math.round(s.r * 1.2), Math.round(s.r * 2));
      }
      g.globalAlpha = 1;
    };
    let done = false;
    for (let n = SEE - 2; n >= 1; n--) {
      const p = points[n];
      if (!done && n < CAR_AHEAD + part) { drawPlayer(); done = true; }
      if (!waiting || base + n !== CAR_AHEAD + LINE) for (const t of things.get(base + n) ?? []) stamp(t.art, p.x + (t.x + (t.x ? Math.sign(t.x) * t.wide * 0.3 : 0)) * p.w, p.y, t.wide * p.w, p.clip, t.flip);
      for (const r of ahead) if (Math.floor(r.z + part) === n) {
        const at = between(r.z);
        g.globalAlpha = 0.72; // ghosts let the road show through
        drawCar(r.car, at, at.x + r.x * at.w, 0, at.clip);
        g.globalAlpha = 1;
      }
    }

    if (flakes.length) {
      g.fillStyle = '#ffffff';
      drift += dt * (0.12 + speed * 0.012);
      for (const f of flakes) {
        const fy = (f.y + drift * f.v) % 1, out = 1 + fy * speed * 0.012;
        g.fillRect(Math.round(W / 2 + (f.x - 0.5) * W * out), Math.round(fy * H), f.s, f.s);
      }
    }
    const lines = calm ? 0 : Math.max(0, Math.min(1, (speed - 55) / 45)) * 0.5 + nitro * 0.5;
    if (lines > 0.05) { // speed lines at the edges
      g.fillStyle = `rgb(255 255 255 / ${Math.min(0.5, lines * 0.6)})`;
      const r = rng(Math.floor(pos * 0.7));
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1, y = r() * H, len = (0.05 + r() * 0.1) * W;
        g.fillRect(Math.round(side > 0 ? W - len * r() * 1.2 : 0), Math.round(y), Math.round(len * lines), 1);
      }
    }
  }

  /** How sharply the road bends under the car. */
  const bendAt = (pos) => road[Math.min(Math.floor(pos) + CAR_AHEAD, road.length - 1)].curve;

  return { draw, resize, finish, bendAt };
}
