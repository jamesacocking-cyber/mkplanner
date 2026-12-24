import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { DESK, DESKMAT } from './scenes.js';
import { cableTwist } from './sceneTextures.js';

// USB cables, plugged into the keyboard's port (see usbPort.js).
//
// X-Ray by Wired In (wiredin.design/products/x-ray-cable): 1.2 m of clear silicone over twisted
// white shielding, with machined shells in matte silver, knurled for grip. Sizes were measured
// off the shop's photos against the 8.34 mm wide USB-C plug and the 12 mm wide USB-A one.
//
// The USB-C end is always in the keyboard. In a home office the cable runs past the monitor and
// over the back of the desk; in the studio it lies in a loose coil, with its USB-A end in view.
//
// World coordinates, in millimetres: see scenes.js. A connector is built along +z from where its
// shell starts: the plug reaches back to -z, and the cable leaves at the far end.

export const cables = {
  none: { name: 'No cable' },
  xray: { name: 'X-Ray, clear and silver', build: buildXRay },
};
export const DEFAULT_CABLE = 'xray';

const LENGTH = 1200;
const RADIUS = 3; // the silicone's
const CORE = 2.35; // the shielding's
const STEP = 3; // between the points along a cable
const LIFT = 6.1; // how high a cable lies where it crosses itself

// ---------------------------------------------------------------- connectors
// Sections [z, half height] of the USB-C shell's front: a round bar with a flat milled into its
// top and bottom, running out to the full round.
const C_SHELL = { r: 5.5, flats: [[0, 3.2], [0.35, 3.5], [5.2, 3.5], [6.2, 3.75], [7.1, 4.4], [7.9, 5.2], [8.4, 5.5], [9.9, 5.5]] };
// The rest of a shell, turned: [z, radius] from where its round part starts
const GRIP = { from: 6, to: 14.6, groove: 5.65, peak: 6.15, around: 30, along: 7 };
const TURNED = [
  [[0, 5.5], [0, 5.1], [0.5, 5.1], [0.5, 5.5], [GRIP.from, 5.5], [GRIP.from, GRIP.groove], [GRIP.to, GRIP.groove]],
  [[GRIP.to, GRIP.groove], [GRIP.to, 5.5], [20.8, 5.5], [21.1, 5.2], [21.1, RADIUS], [19, RADIUS]],
];
const TURNED_MM = 21.1;
const C_SHELL_MM = 9.9;
const A_SHELL = { plug: 12, w: 16, h: 7.6, full: 14.4, taper: 6, neck: 4.5 };
const A_SHELL_MM = A_SHELL.full + A_SHELL.taper;

/** Join rings of [x, y, z] points into a surface facing outwards, with a flat cap on the first. */
function loft(rings, creaseDeg = 30) {
  const n = rings[0].length;
  const pos = rings.flat(2), idx = [];
  for (let s = 0; s < rings.length - 1; s++) {
    for (let i = 0; i < n; i++) {
      const a = s * n + i, b = s * n + ((i + 1) % n);
      idx.push(a, b, b + n, a, b + n, a + n);
    }
  }
  pos.push(...[0, 1, 2].map((k) => rings[0].reduce((sum, p) => sum + p[k] / n, 0)));
  for (let i = 0; i < n; i++) idx.push(rings.length * n, (i + 1) % n, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return toCreasedNormals(g, THREE.MathUtils.degToRad(creaseDeg));
}
const ringOf = (n, at) => Array.from({ length: n }, (_, i) => at((i / n) * 2 * Math.PI));
/** A rounded rectangle as a ring: 4 corners of 9 points. */
const boxRing = (w, h, r, z) => ringOf(36, (a) => a).map((_, i) => {
  const c = Math.floor(i / 9), a = ((c + (i % 9) / 8) * Math.PI) / 2;
  const sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1;
  return [sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a), z];
});

/** A surface turned about the z axis from [z, radius] steps, each face keeping its own edge. */
function turned(profile) {
  const g = new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(r, z)), 64);
  g.rotateX(Math.PI / 2);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  return toCreasedNormals(g, THREE.MathUtils.degToRad(30));
}

/** Diamond knurling: rows of small pyramids, every other row half a step round. */
function knurl({ from, to, groove, peak, around, along }) {
  const pos = [];
  const dz = (to - from) / along;
  const point = (u, v, r) => {
    const a = (u / around) * 2 * Math.PI, z = THREE.MathUtils.clamp(from + v * dz, from, to);
    return [r * Math.cos(a), r * Math.sin(a), z];
  };
  for (let row = 0; row <= 2 * along; row++) {
    for (let i = 0; i < around; i++) {
      const u = i + (row % 2) / 2, v = row / 2;
      const top = point(u, v, peak);
      const foot = [[0.5, 0], [0, 0.5], [-0.5, 0], [0, -0.5]].map(([a, b]) => point(u + a, v + b, groove));
      foot.forEach((p, k) => pos.push(...top, ...p, ...foot[(k + 1) % 4]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function connector(kind, { silver, bright, dark }) {
  const g = new THREE.Group();
  const add = (geometry, material, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.z = z;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  let z = C_SHELL_MM;
  if (kind === 'c') {
    add(loft([boxRing(7.9, 2.12, 1.05, -6.6), boxRing(8.34, 2.56, 1.27, -6.35), boxRing(8.34, 2.56, 1.27, 0.2)]), bright);
    const bar = ([at, flat], r = C_SHELL.r) => ringOf(96, (a) => [r * Math.cos(a), THREE.MathUtils.clamp(r * Math.sin(a), -flat, flat), at]);
    add(loft([bar(C_SHELL.flats[0], C_SHELL.r - 0.35), ...C_SHELL.flats.slice(1).map((s) => bar(s))], 25), silver);
  } else {
    const { plug, w, h, full, taper, neck } = A_SHELL;
    z = full + taper;
    add(loft([boxRing(12, 4.5, 0.4, -plug), boxRing(12, 4.5, 0.4, 0.2)]), bright);
    add(new THREE.BoxGeometry(11.2, 3.7, 0.1), dark, -plug - 0.02); // the open end
    for (const x of [-2.7, 2.7]) add(new THREE.BoxGeometry(2.4, 4.56, 2.2), dark, -plug + 6.4).position.x = x;
    const smooth = (t) => t * t * (3 - 2 * t);
    const rings = [boxRing(w - 0.6, h - 0.6, 1.5, 0), boxRing(w, h, 1.8, 0.3), boxRing(w, h, 1.8, full)];
    for (let i = 1; i <= 8; i++) {
      const k = smooth(i / 8), hh = h + (2 * neck - h) * k, ww = w + (2 * neck - w) * k;
      rings.push(boxRing(ww, hh, Math.min(hh / 2, 1.8 + (neck - 1.8) * k), full + taper * (i / 8)));
    }
    add(loft(rings), silver);
  }
  for (const p of TURNED) add(turned(p), silver, z);
  add(knurl(GRIP), silver, z);
  return g;
}

// ---------------------------------------------------------------- the way a cable lies
/** Points STEP apart along a line through `points`, as { x, z }. */
function evenly(points) {
  const out = [points[0]];
  let left = STEP;
  for (let i = 1; i < points.length; i++) {
    let a = points[i - 1];
    const b = points[i];
    for (let d = Math.hypot(b.x - a.x, b.z - a.z); d >= left; d = Math.hypot(b.x - a.x, b.z - a.z)) {
      a = { x: a.x + ((b.x - a.x) * left) / d, z: a.z + ((b.z - a.z) * left) / d };
      out.push(a);
      left = STEP;
    }
    left -= Math.hypot(b.x - a.x, b.z - a.z);
  }
  return out;
}

/** A home office: out of the keyboard, past the left of the monitor's foot, to the desk's edge. */
function deskRoute(x, z) {
  const back = DESK.front - DESK.depth;
  const via = [[x, z], [x, z - 25], [x - 22, z - 85], [-112, -262], [-178, -345], [-200, -430], [-204, back + 30], [-204, back + 3]];
  const curve = new THREE.CatmullRomCurve3(via.map(([a, b]) => new THREE.Vector3(a, 0, b)), false, 'centripetal');
  return evenly(curve.getPoints(600));
}

/** The studio: a loose coil behind the keyboard's right side. Bends are [mm, degrees right]. */
function coilRoute(x, z, length) {
  const bends = [[34, 0], [105, 84], [70, 0]];
  const turns = 12;
  for (let i = 0; i < turns; i++) bends.push([2 * Math.PI * (56 + 13 * (i / turns)) / 6, -60]); // two turns, opening out
  const used = bends.reduce((sum, [mm]) => sum + mm, 0);
  bends.push([length - used - 30, -38], [30, 0]);
  const turn = [];
  for (const [mm, degrees] of bends) for (let i = 0; i < Math.round(mm); i++) turn.push(THREE.MathUtils.degToRad(degrees) / Math.round(mm));
  const pts = [{ x, z }];
  let heading = 0;
  for (let i = 0; i < turn.length; i++) {
    // a cable eases in and out of its bends
    let sum = 0;
    for (let k = i - 14; k <= i + 14; k++) sum += turn[k] ?? 0;
    heading += sum / 29;
    x += Math.sin(heading);
    z -= Math.cos(heading);
    pts.push({ x, z });
  }
  return evenly(pts);
}

/**
 * Give a route its heights: down from the plug to the desk, up onto the mat, and over itself
 * where it crosses. The cable is stiff, so it starts to rise well before what it climbs.
 */
function lay(route, startY, startSlope, surface) {
  const n = route.length;
  const rest = route.map((p) => surface(p) + RADIUS);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i - 12; k++) {
      const d = Math.hypot(route[i].x - route[k].x, route[i].z - route[k].z);
      if (d < 2 * RADIUS) rest[i] = Math.max(rest[i], rest[k] + LIFT * Math.sqrt(1 - (d / (2 * RADIUS)) ** 2));
    }
  }
  const STIFF = 1 / 700; // how sharply it bends up, per mm
  const y = rest.map((_, i) => {
    let top = -Infinity;
    for (let k = Math.max(0, i - 28); k <= Math.min(n - 1, i + 28); k++) top = Math.max(top, rest[k] - STIFF * ((i - k) * STEP) ** 2);
    return top;
  });
  for (let pass = 0; pass < 12; pass++) for (let i = 1; i < n - 1; i++) y[i] = Math.max(rest[i], (y[i - 1] + 2 * y[i] + y[i + 1]) / 4);
  const drop = 105; // mm from the plug to where it touches down
  for (let i = 0; i * STEP < drop; i++) {
    const t = (i * STEP) / drop, end = y[Math.round(drop / STEP)];
    const h = startY * (2 * t ** 3 - 3 * t ** 2 + 1) + startSlope * drop * (t ** 3 - 2 * t ** 2 + t) + end * (3 * t ** 2 - 2 * t ** 3);
    y[i] = i < drop / STEP / 2 ? Math.max(h, surface(route[i]) + RADIUS) : Math.max(h, y[i]);
  }
  y[0] = startY;
  return route.map((p, i) => new THREE.Vector3(p.x, y[i], p.z));
}

/** Over the back edge of the desk and down behind it to the floor, as if on to a computer there. */
function hang(points) {
  const { x, z } = points[points.length - 1];
  const r = 16.5, top = RADIUS;
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    points.push(new THREE.Vector3(x, top - r * (1 - Math.cos(a)), z - r * Math.sin(a)));
  }
  let y = top - r;
  while (y > -DESK.height) points.push(new THREE.Vector3(x, (y -= 20), z - r));
}

/** A round tube through points. u is the distance along it in mm, v goes once round. */
function tube(points, radius, sides) {
  const pos = [], nor = [], uv = [], idx = [];
  const t = new THREE.Vector3(), side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(), out = new THREE.Vector3();
  let along = 0;
  points.forEach((p, i) => {
    if (i) along += p.distanceTo(points[i - 1]);
    t.subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize();
    side.addScaledVector(t, -side.dot(t)).normalize(); // carried along, so the tube never twists
    up.crossVectors(t, side);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * 2 * Math.PI;
      out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      nor.push(...out);
      pos.push(...out.multiplyScalar(radius).add(p));
      uv.push(along, k / sides);
      if (i && k) {
        const b = i * (sides + 1) + k, c = b - sides - 1;
        idx.push(c - 1, c, b, c - 1, b, b - 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** The soft shadow where the cable touches down, fading as it leaves the surface. */
function contactStrip(points, surface) {
  const across = [[-7, 0], [-3.5, 0.4], [0, 1], [3.5, 0.4], [7, 0]];
  const pos = [], col = [], idx = [];
  let was; // the last point's surface: no strip on the step between the desk and its mat
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const y = surface(p);
    // fades out before the desk mat's edge
    const level = [[-9, 0], [9, 0], [0, -9], [0, 9]].every(([dx, dz]) => surface({ x: p.x + dx, z: p.z + dz }) === y);
    const near = level ? Math.max(0, 1 - (p.y - RADIUS - y) / 9) : 0;
    across.forEach(([d, s], k) => {
      pos.push(p.x - ((b.z - a.z) / len) * d, y + 0.03, p.z + ((b.x - a.x) / len) * d);
      col.push(0, 0, 0, 0.5 * s * near * near);
      if (y === was && k) {
        const c = i * across.length + k, e = c - across.length;
        idx.push(e - 1, c, e, e - 1, c - 1, c);
      }
    });
    was = y;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
  }));
  m.userData.liveOnly = true;
  return m;
}

// ---------------------------------------------------------------- the X-Ray cable
function buildXRay(seat, { office, onMat }) {
  const g = new THREE.Group();
  const metals = {
    silver: new THREE.MeshPhysicalMaterial({ color: 0xc9c8ca, metalness: 1, roughness: 0.33 }), // matte silver PVD
    bright: new THREE.MeshPhysicalMaterial({ color: 0xbcbbbe, metalness: 1, roughness: 0.24 }),
    dark: new THREE.MeshPhysicalMaterial({ color: 0x1a1a1c, roughness: 0.7 }),
  };
  const plug = connector('c', metals);
  plug.applyMatrix4(seat);
  g.add(plug);

  // where the cable leaves the shell, and the way it points
  const out = new THREE.Vector3(0, 0, 1).transformDirection(seat);
  const start = new THREE.Vector3(0, 0, C_SHELL_MM + TURNED_MM - 1).applyMatrix4(seat);
  const surface = onMat
    ? ({ x, z }) => (Math.abs(x - DESKMAT.offsetX) < DESKMAT.width / 2 && Math.abs(z - DESKMAT.offsetZ) < DESKMAT.depth / 2 ? DESKMAT.thickness : 0)
    : () => 0;
  const free = LENGTH - C_SHELL_MM - TURNED_MM;
  const route = office ? deskRoute(start.x, start.z) : coilRoute(start.x, start.z, free - A_SHELL_MM - TURNED_MM);
  const points = lay(route, start.y, out.y / Math.hypot(out.x, out.z), surface);
  g.add(contactStrip(points, surface));
  if (office) {
    hang(points);
  } else {
    // the USB-A end lies on its shell's grip, the rest of it just clear of the surface
    const [a, b] = points.slice(-2);
    const end = connector('a', metals);
    const height = Math.max(b.y, surface(b) + GRIP.peak);
    end.position.set(b.x, height, b.z);
    end.lookAt(a.x, height, a.z);
    end.translateZ(-(A_SHELL_MM + TURNED_MM - 1));
    g.add(end);
    const rise = height - b.y, n = points.length; // the cable comes up to meet it
    for (let i = 1; i <= 16; i++) points[n - i].y += rise * (1 - (i - 1) / 16) ** 2 * (1 + (2 * (i - 1)) / 16);
  }

  const twist = cableTwist();
  twist.repeat.set(1 / 62, 1); // one turn of the strands every 62 mm
  const core = new THREE.Mesh(tube(points, CORE, 14), new THREE.MeshPhysicalMaterial({ map: twist, roughness: 0.55 }));
  const jacket = new THREE.Mesh(tube(points, RADIUS, 18), new THREE.MeshPhysicalMaterial({
    color: 0xf3f2f4, roughness: 0.3, transparent: true, opacity: 0.42, depthWrite: false,
  }));
  for (const m of [core, jacket]) m.castShadow = m.receiveShadow = true;
  g.add(core, jacket);
  return g;
}

/**
 * A cable plugged into the keyboard (null for none).
 * @param seat  world matrix of the port's seat (see usbPort.js)
 * @param where { office, onMat }: in a home office rather than the studio; on a desk mat
 */
export function buildCable(id, seat, where) {
  return cables[id]?.build?.(seat, where) ?? null;
}
