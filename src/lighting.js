import * as THREE from 'three';

// Lighting presets.
//
// Each preset describes a room: a soft gradient for the walls, ceiling and floor, plus
// rectangular area lights (softboxes, windows, lamps, bounce scrims) placed by direction.
// It is baked into an HDR equirectangular environment. In Photo mode that environment is
// the only light source and the path tracer turns it into soft shadows and real reflections.
//
// The live view cannot shadow image-based light, so it splits the key light: `share` of
// it becomes a shadow-casting directional light and the rest stays in the environment,
// which keeps the light's shape visible in reflections.
//
// Exposure is automatic: a white card facing up renders white, times the preset's
// `exposure` (below 1 for a darker mood).
//
// In a home office (see scenes.js) the same preset is fitted to the room by fitToRoom():
// - `fixture: 'lamp' | 'screen'` hands the key light to the lamp or monitor on the desk, a
//   real light at a real distance, so it pools on the desk and falls off with distance.
// - lights that would come through the back wall come in from the sides (key: the window).
// - `outside` is the view through the window (colour, and brightness where 1 = white paper);
//   `screen` is how bright the monitor's picture looks on the same scale.
// - `sunlit: true` marks a small, hard sun: its light is cut by the window frame.
//
// White balance is part-automatic, like a camera's: `wb` (0 to 1, default 0.45) of the
// light's colour cast is taken out, so warm light stays warm but keycap colours stay readable.
//
// Directions: azimuth 0 = towards the typist (front), 90 = right, -90 = left, 180 = behind.
// Elevation 0 = level with the desk, 90 = straight above. Sizes are angular, in degrees.
// Radiances are linear.

export const lightingPresets = {
  studio: {
    name: 'Studio softboxes',
    room: { ceiling: [0.34, 0.34, 0.35], horizon: [0.26, 0.26, 0.27], floor: [0.1, 0.1, 0.1] },
    lights: [
      { az: -35, el: 52, w: 58, h: 42, radiance: 5, color: [1, 0.98, 0.95] }, // key, overhead front-left
      { az: 180, el: 38, w: 150, h: 62, radiance: 1.15, color: [1, 1, 1] }, // white sweep and scrim behind
      { az: 75, el: 22, w: 16, h: 48, radiance: 2.2, color: [1, 1, 1] }, // strip, right
      { az: -120, el: 18, w: 40, h: 30, radiance: 0.8, color: [1, 1, 1] }, // bounce card, back left
    ],
    key: { light: 0, share: 0.8, shadowRadius: 12 },
    ground: '#d2d3d6',
    exposure: 1,
  },
  studioDark: {
    name: 'Studio, dark backdrop',
    room: { ceiling: [0.035, 0.035, 0.037], horizon: [0.025, 0.025, 0.027], floor: [0.012, 0.012, 0.012] },
    lights: [
      { az: -35, el: 52, w: 58, h: 42, radiance: 5, color: [1, 0.98, 0.95] }, // key, overhead front-left
      { az: 180, el: 34, w: 110, h: 14, radiance: 2.4, color: [1, 1, 1] }, // long strip behind (rim, frame highlight)
      { az: 75, el: 22, w: 16, h: 48, radiance: 2.4, color: [1, 1, 1] }, // strip, right
    ],
    key: { light: 0, share: 0.7, shadowRadius: 12 },
    ground: '#3a3b3f',
    exposure: 0.9,
  },
  daylight: {
    name: 'Daylight window',
    room: { ceiling: [0.42, 0.42, 0.42], horizon: [0.3, 0.29, 0.27], floor: [0.2, 0.16, 0.12] },
    lights: [
      { az: -82, el: 22, w: 72, h: 52, radiance: 6.5, color: [0.9, 0.96, 1.06] }, // window, left
      { az: -60, el: 55, w: 40, h: 30, radiance: 1.6, color: [0.85, 0.92, 1.05] }, // sky through the window top
      { az: 95, el: 12, w: 90, h: 50, radiance: 0.5, color: [1, 0.93, 0.84] }, // warm wall bounce, right
    ],
    key: { light: 0, share: 0.65, shadowRadius: 16 },
    ground: '#b9a58c',
    exposure: 1,
    screen: 0.7, outside: ['#e6eff8', 1.7],
  },
  lamp: {
    name: 'Warm desk lamp',
    // lamplight bounced off the walls and ceiling keeps the shadows from going black
    room: { ceiling: [0.42, 0.33, 0.25], horizon: [0.36, 0.28, 0.21], floor: [0.12, 0.09, 0.07] },
    lights: [
      { az: 38, el: 58, w: 16, h: 16, radiance: 60, color: [1, 0.76, 0.5] }, // lamp head, above right
      { az: -125, el: 18, w: 60, h: 40, radiance: 0.22, color: [0.6, 0.72, 1] }, // cool spill from a window
    ],
    key: { light: 0, share: 0.85, shadowRadius: 5 },
    ground: '#4a3a2e',
    exposure: 1.15,
    fixture: 'lamp', screen: 0.72, outside: ['#23304f', 0.16],
  },
  soft: {
    name: 'Soft white (overcast)',
    room: { ceiling: [1.05, 1.05, 1.07], horizon: [0.82, 0.82, 0.83], floor: [0.42, 0.42, 0.42] },
    lights: [
      { az: 0, el: 82, w: 110, h: 110, radiance: 0.9, color: [1, 1, 1] }, // overhead diffuser
    ],
    key: { dir: [0, 80], intensity: 0.35, shadowRadius: 24 },
    ground: '#e4e4e4',
    exposure: 1,
  },
  night: {
    name: 'Night, RGB accents',
    room: { ceiling: [0.012, 0.012, 0.016], horizon: [0.016, 0.014, 0.02], floor: [0.008, 0.008, 0.01] },
    lights: [
      { az: -48, el: 46, w: 12, h: 58, radiance: 7.5, color: [0.92, 0.96, 1.05] }, // tall strip, front-left
      { az: 150, el: 14, w: 85, h: 9, radiance: 3.2, color: [1, 0.25, 0.78] }, // magenta LED bar, behind right
      { az: -155, el: 10, w: 70, h: 9, radiance: 2.6, color: [0.15, 0.68, 1] }, // cyan LED bar, behind left
    ],
    key: { light: 0, share: 0.6, shadowRadius: 8 },
    ground: '#1b1b20',
    exposure: 0.55,
    wb: 0, screen: 0.5, outside: ['#1b2340', 0.1],
  },
  golden: {
    name: 'Golden hour sun',
    room: { ceiling: [0.27, 0.27, 0.33], horizon: [0.4, 0.31, 0.24], floor: [0.14, 0.1, 0.07] },
    lights: [
      { az: -105, el: 13, w: 5, h: 5, radiance: 900, color: [1, 0.64, 0.36] }, // low sun, left
      { az: 80, el: 35, w: 100, h: 60, radiance: 0.3, color: [0.72, 0.8, 1] }, // blue sky fill, right
    ],
    key: { light: 0, share: 0.9, shadowRadius: 3 },
    ground: '#b9987a',
    exposure: 0.92,
    sunlit: true, screen: 0.6, outside: ['#ffd9a6', 1.8],
  },
  // ---- more looks (2026-12-19): hard and soft, warm and cool, side, back and front light
  noon: {
    name: 'Midday sun',
    room: { ceiling: [0.28, 0.38, 0.62], horizon: [0.46, 0.48, 0.5], floor: [0.2, 0.18, 0.15] },
    lights: [
      { az: -30, el: 68, w: 4, h: 4, radiance: 1500, color: [1, 0.97, 0.92] }, // high sun, front-left
      { az: 150, el: 40, w: 120, h: 60, radiance: 0.45, color: [0.6, 0.75, 1] }, // blue sky
    ],
    key: { light: 0, share: 0.9, shadowRadius: 3 },
    ground: '#c9c2b6',
    exposure: 0.95,
    screen: 0.65, outside: ['#dcebfb', 2],
  },
  sunsetBack: {
    name: 'Sunset backlight',
    room: { ceiling: [0.12, 0.13, 0.2], horizon: [0.2, 0.16, 0.14], floor: [0.06, 0.05, 0.045] },
    lights: [
      { az: 165, el: 18, w: 6, h: 6, radiance: 700, color: [1, 0.48, 0.2] }, // low sun behind the board
      { az: 0, el: 30, w: 90, h: 50, radiance: 0.45, color: [0.62, 0.68, 0.95] }, // dusk sky fill, front
    ],
    key: { light: 0, share: 0.9, shadowRadius: 6 },
    ground: '#5e5753',
    exposure: 0.9,
    sunlit: true, screen: 0.6, outside: ['#ffb980', 1.4],
  },
  dramatic: {
    name: 'Dramatic side light',
    room: { ceiling: [0.01, 0.01, 0.011], horizon: [0.012, 0.012, 0.013], floor: [0.006, 0.006, 0.006] },
    lights: [
      { az: -95, el: 20, w: 14, h: 22, radiance: 26, color: [1, 0.96, 0.9] }, // hard grid spot, low left
      { az: 120, el: 30, w: 30, h: 40, radiance: 0.25, color: [0.8, 0.88, 1] }, // faint fill, back right
    ],
    key: { light: 0, share: 0.85, shadowRadius: 4 },
    ground: '#1e1e21',
    exposure: 0.7,
    screen: 0.35, outside: ['#2a3040', 0.12],
  },
  ringLight: {
    name: 'Ring light (front)',
    room: { ceiling: [0.06, 0.06, 0.065], horizon: [0.07, 0.07, 0.075], floor: [0.03, 0.03, 0.03] },
    lights: [
      { az: 0, el: 30, w: 36, h: 36, radiance: 5.5, color: [1, 1, 1] }, // ring light facing the board
      { az: 180, el: 25, w: 120, h: 40, radiance: 0.35, color: [1, 1, 1] }, // wall behind
    ],
    key: { light: 0, share: 0.7, shadowRadius: 10 },
    ground: '#55565a',
    exposure: 1,
  },
  lightTent: {
    name: 'Light tent (product shot)',
    room: { ceiling: [1.4, 1.4, 1.42], horizon: [1.1, 1.1, 1.12], floor: [0.85, 0.85, 0.86] },
    lights: [
      { az: 0, el: 75, w: 90, h: 90, radiance: 2.2, color: [1, 1, 1] }, // diffused top panel
      { az: -90, el: 25, w: 60, h: 50, radiance: 1.2, color: [1, 1, 1] }, // left wall panel
      { az: 90, el: 25, w: 60, h: 50, radiance: 1.2, color: [1, 1, 1] }, // right wall panel
    ],
    key: { light: 0, share: 0.5, shadowRadius: 26 },
    ground: '#f2f2f2',
    exposure: 1.05,
  },
  office: {
    name: 'Office fluorescents',
    room: { ceiling: [0.3, 0.32, 0.33], horizon: [0.28, 0.29, 0.29], floor: [0.14, 0.14, 0.14] },
    lights: [
      { az: -20, el: 70, w: 50, h: 18, radiance: 4.5, color: [0.92, 0.98, 1.04] }, // ceiling panel, front
      { az: 160, el: 62, w: 50, h: 18, radiance: 3.5, color: [0.92, 0.98, 1.04] }, // ceiling panel, behind
    ],
    key: { light: 0, share: 0.55, shadowRadius: 18 },
    ground: '#a9abad',
    exposure: 1,
  },
  northWindow: {
    name: 'Cool north window',
    room: { ceiling: [0.36, 0.38, 0.42], horizon: [0.26, 0.27, 0.3], floor: [0.14, 0.14, 0.15] },
    lights: [
      { az: 150, el: 28, w: 80, h: 55, radiance: 3.6, color: [0.82, 0.9, 1.08] }, // big window, behind right
    ],
    key: { light: 0, share: 0.6, shadowRadius: 22 },
    ground: '#9ea3a8',
    exposure: 1,
    wb: 0.7, screen: 0.7, outside: ['#dfe8f4', 1.5],
  },
  candle: {
    name: 'Candlelight',
    room: { ceiling: [0.006, 0.004, 0.003], horizon: [0.012, 0.008, 0.005], floor: [0.006, 0.004, 0.003] },
    lights: [
      { az: -60, el: 14, w: 6, h: 9, radiance: 140, color: [1, 0.64, 0.32] }, // candle, low front-left
      { az: 70, el: 12, w: 5, h: 8, radiance: 60, color: [1, 0.6, 0.3] }, // second candle, right
    ],
    key: { light: 0, share: 0.85, shadowRadius: 6 },
    ground: '#2e2722',
    exposure: 0.5,
    screen: 0, outside: ['#18203a', 0.08],
  },
  monitor: {
    name: 'Monitor glow at night',
    room: { ceiling: [0.05, 0.055, 0.075], horizon: [0.05, 0.055, 0.075], floor: [0.02, 0.02, 0.028] },
    lights: [
      { az: 180, el: 18, w: 60, h: 28, radiance: 3.2, color: [0.78, 0.88, 1.1] }, // monitor behind the board
      { az: 175, el: 4, w: 80, h: 5, radiance: 1.4, color: [0.55, 0.4, 1] }, // bias light under the monitor
    ],
    key: { light: 0, share: 0.7, shadowRadius: 26 },
    ground: '#16171c',
    exposure: 0.6,
    fixture: 'screen', screen: 1.05, outside: ['#141b30', 0.07],
  },
  neon: {
    name: 'Neon pink and teal',
    room: { ceiling: [0.01, 0.008, 0.014], horizon: [0.014, 0.01, 0.018], floor: [0.006, 0.005, 0.008] },
    lights: [
      { az: -80, el: 30, w: 14, h: 50, radiance: 6, color: [1, 0.2, 0.62] }, // pink neon tube, left
      { az: 80, el: 30, w: 14, h: 50, radiance: 6, color: [0.1, 0.9, 0.85] }, // teal neon tube, right
      { az: 0, el: 60, w: 40, h: 30, radiance: 0.6, color: [1, 1, 1] }, // dim white top light
    ],
    key: { light: 0, share: 0.55, shadowRadius: 8 },
    ground: '#1c1820',
    exposure: 0.6,
    wb: 0, screen: 0.45, outside: ['#1c1a38', 0.1],
  },
};

export const DEFAULT_LIGHTING = 'studio';

const rad = (d) => (d * Math.PI) / 180;
export function dirFromAzEl(az, el) {
  const a = rad(az), e = rad(el);
  return new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
}

/**
 * The preset as this scene uses it: fitted to the room when `indoor` (see the top of this
 * file), its ground set to the desk's colour, and part of the colour cast balanced out.
 */
export function fitToRoom(preset, { indoor = false, ground = preset.ground } = {}) {
  const p = { ...preset, ground, lights: preset.lights.map((l) => ({ ...l })) };
  if (indoor) {
    p.lights.forEach((l, i) => {
      if (p.sunlit && i === p.key.light) { l.az = -72; return; } // slants in between the window posts
      if (Math.abs(l.az) <= 110 || l.el >= 76) return;
      l.az = i === p.key.light ? -85 : 85 * Math.sign(l.az);
      l.el = Math.max(l.el, 14);
    });
  } else {
    p.fixture = undefined; // no lamp or monitor on a studio backdrop
  }
  // the light falling on the board, roughly: enough to judge its colour
  const sum = [0, 1, 2].map((k) => Math.PI * 0.5 * (p.room.ceiling[k] + p.room.horizon[k])
    + p.lights.reduce((s, l) => s + l.color[k] * l.radiance * rad(l.w) * rad(l.h) * Math.max(0, Math.sin(rad(l.el))), 0));
  const raw = sum.map((v) => (luminance(sum) / Math.max(1e-6, v)) ** (p.wb ?? 0.45));
  const level = luminance(sum) / luminance(sum.map((v, k) => v * raw[k])); // same brightness
  const gain = raw.map((v) => v * level);
  const tint = (c) => c.map((v, k) => v * gain[k]);
  p.room = { ceiling: tint(p.room.ceiling), horizon: tint(p.room.horizon), floor: tint(p.room.floor) };
  for (const l of p.lights) l.color = tint(l.color);
  return p;
}

function smooth(t) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

// Soft lighter and darker strips across everything above the horizon, for polished metal to
// reflect: in an even white studio it is plain white and reads as plastic. Matte surfaces average
// them out. The live view's mirror draws the same strips (see mirror.js).
const strip = (x, y, z) => (y > 0 ? 1 + 0.5 * Math.sin((14 * x + 8 * z) / (y + 0.35) + 1) : 1);

function prepareLight(l, scale = 1, strips = false) {
  const c = dirFromAzEl(l.az, l.el);
  const up = Math.abs(c.y) > 0.98 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const r = new THREE.Vector3().crossVectors(up, c).normalize();
  const u = new THREE.Vector3().crossVectors(c, r).normalize();
  const hx = Math.tan(rad(l.w / 2)), hy = Math.tan(rad(l.h / 2));
  // the strips' average over the light, by what a surface facing up gets from it: divided by
  // this, a light gives as much with them as without, even one that fits inside a strip
  let sum = 0, all = 0;
  for (let a = -0.975; strips && a < 1; a += 0.05) {
    for (let b = -0.975; b < 1; b += 0.05) {
      const p = c.clone().addScaledVector(r, a * hx).addScaledVector(u, b * hy);
      const weight = Math.max(0, p.y) / p.length() ** 4;
      p.normalize();
      sum += weight * strip(p.x, p.y, p.z);
      all += weight;
    }
  }
  return {
    c, r, u, hx, hy,
    mean: all ? sum / all : 1,
    soft: l.soft ?? 0.12,
    full: l.color.map((v) => v * l.radiance),
    rgb: l.color.map((v) => v * l.radiance * scale),
  };
}

/** The preset's key light index, or -1 when its key is a separate direction. */
export function keyIndex(preset) {
  return preset.key.light ?? -1;
}

/**
 * Bake a preset into an HDR equirectangular texture (half float, three's equirect layout:
 * u = atan(z, x) / 2pi + 0.5, v = asin(y) / pi + 0.5, row 0 at the bottom).
 * keyShare: fraction of the key light left out (the live view draws it as a directional light).
 * strips: whether to add them, for polished metal to reflect.
 *
 * userData:
 *   upIrradiance    irradiance on an upward-facing surface from this texture
 *   keyUpIrradiance the full key light's part of that (before keyShare)
 *   keyIrradiance   irradiance from the full key light on a surface facing it
 */
export function buildEnvironment(preset, width = 1024, { keyShare = 0, strips = false } = {}) {
  const W = width, H = width / 2;
  const out = new Uint16Array(W * H * 4);
  const ki = keyIndex(preset);
  const lights = preset.lights.map((l, i) => prepareLight(l, i === ki ? 1 - keyShare : 1, strips));
  const room = preset.room;
  const { ceiling, horizon } = room;
  const toHalf = THREE.DataUtils.toHalfFloat;
  const rgb = [0, 0, 0];
  const upIrradiance = [0, 0, 0], keyUpIrradiance = [0, 0, 0], keyIrradiance = [0, 0, 0];
  const dOmega = ((2 * Math.PI) / W) * (Math.PI / H);
  const row = (j, floor) => {
    const el = ((j + 0.5) / H - 0.5) * Math.PI;
    const y = Math.sin(el), cy = Math.cos(el);
    const wPix = cy * dOmega; // solid angle of a pixel in this row
    // room: floor below the horizon, walls blending to the ceiling above
    let base;
    if (y < 0) {
      const t = smooth(-y * 6);
      base = horizon.map((h, k) => h + (floor[k] - h) * t);
    } else {
      const t = smooth(y * 1.4);
      base = horizon.map((h, k) => h + (ceiling[k] - h) * t);
    }
    for (let i = 0; i < W; i++) {
      const phi = ((i + 0.5) / W - 0.5) * 2 * Math.PI;
      const dx = cy * Math.cos(phi), dz = cy * Math.sin(phi);
      const s = strips ? strip(dx, y, dz) : 1;
      rgb[0] = base[0] * s; rgb[1] = base[1] * s; rgb[2] = base[2] * s;
      for (let n = 0; n < lights.length; n++) {
        const L = lights[n];
        const cosA = dx * L.c.x + y * L.c.y + dz * L.c.z;
        if (cosA <= 0.05) continue;
        const px = (dx * L.r.x + y * L.r.y + dz * L.r.z) / cosA;
        const py = (dx * L.u.x + y * L.u.y + dz * L.u.z) / cosA;
        const ax = Math.abs(px) / L.hx, ay = Math.abs(py) / L.hy;
        if (ax >= 1 || ay >= 1) continue;
        // soft edge, slightly brighter centre like a diffused softbox
        const m = (s / L.mean) * smooth((1 - ax) / L.soft) * smooth((1 - ay) / L.soft) * (0.88 + 0.12 * (1 - ax * ax) * (1 - ay * ay));
        rgb[0] += L.rgb[0] * m; rgb[1] += L.rgb[1] * m; rgb[2] += L.rgb[2] * m;
        if (n === ki) {
          const wk = m * cosA * wPix;
          keyIrradiance[0] += L.full[0] * wk; keyIrradiance[1] += L.full[1] * wk; keyIrradiance[2] += L.full[2] * wk;
          if (y > 0) {
            const wu = m * y * wPix;
            keyUpIrradiance[0] += L.full[0] * wu; keyUpIrradiance[1] += L.full[1] * wu; keyUpIrradiance[2] += L.full[2] * wu;
          }
        }
      }
      if (y > 0) {
        const wgt = y * wPix;
        upIrradiance[0] += rgb[0] * wgt; upIrradiance[1] += rgb[1] * wgt; upIrradiance[2] += rgb[2] * wgt;
      }
      const o = (j * W + i) * 4;
      out[o] = toHalf(rgb[0]);
      out[o + 1] = toHalf(rgb[1]);
      out[o + 2] = toHalf(rgb[2]);
      out[o + 3] = toHalf(1);
    }
  };
  // The sky and walls first: what they shine on the ground sets how bright the floor is.
  for (let j = H / 2; j < H; j++) row(j, room.floor);
  // The floor is the ground the board stands on, lit by the whole room (the live view's sun
  // included): its albedo times that light, over pi, a little less for the board's own
  // shadow. So undersides, the shaded sides of a case and metal reflecting the desk get the
  // bounce light a real room gives them, not a dark void.
  const floor = room.floor.slice();
  if (preset.ground) {
    const g = new THREE.Color(preset.ground);
    const fullUp = upIrradiance.map((v, k) => v + keyShare * keyUpIrradiance[k]);
    [g.r, g.g, g.b].forEach((a, k) => { floor[k] = Math.max(floor[k], (0.85 * a * fullUp[k]) / Math.PI); });
  }
  for (let j = 0; j < H / 2; j++) row(j, floor);
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.userData = { upIrradiance, keyUpIrradiance, keyIrradiance, keyShare };
  return tex;
}

/** Direction (unit vector, pointing at the light) and colour of the preset's key light. */
export function keyLight(preset) {
  const k = preset.key;
  if (k.dir) return { dir: dirFromAzEl(k.dir[0], k.dir[1]), color: new THREE.Color(1, 1, 1) };
  const l = preset.lights[k.light];
  return { dir: dirFromAzEl(l.az, l.el), color: new THREE.Color(...l.color) };
}

export const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
