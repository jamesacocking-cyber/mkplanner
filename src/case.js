import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildScoopedBase } from './scoopedBase.js';

// Case models.
//
// Everything is built in the "deck" frame: x right, y up from the top of the plate,
// z towards the typist, origin at the centre of the key area. The deck is tilted by the
// typing angle afterwards.
//
// Two kinds of case:
//  - "model": a mesh converted from the manufacturer's CAD (models/*.json), already in deck
//    coordinates, with named parts mapped to materials.
//  - "loft": a procedural case. Each part is lofted through a list of rings that follow
//    the case outline; each ring is inset from the outline and placed either a fixed
//    distance below the case top (parallel to it) or a fixed height above the desk. That
//    is enough to describe chamfers, inward-sloping edges, slabs and recessed bases. The
//    Neo65's last ring is a wedge base: a flat base whose edge follows its faceted belly.
//    A top frame with key windows sits inside the outline. The Pangea's bottom case, with
//    its coved belly and wedge weight, is built by scoopedBase.js.

export const CAP_BOTTOM_Y = 6.8; // keycap bottom edge above the plate top (unpressed MX switch)

const CORNER_PTS = 8;
const EDGE_PTS = 6;

// `sideStations(zBack, zFront)` picks the points along the sides; they are even without it
function ringPoints(x0, z0, x1, z1, r, sideStations) {
  const hw = (x1 - x0) / 2, hd = (z1 - z0) / 2;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  r = Math.max(0.2, Math.min(r, hw - 0.1, hd - 0.1));
  const corners = [
    { x: hw - r, z: -(hd - r), a0: 0 },
    { x: -(hw - r), z: -(hd - r), a0: Math.PI / 2 },
    { x: -(hw - r), z: hd - r, a0: Math.PI },
    { x: hw - r, z: hd - r, a0: (3 * Math.PI) / 2 },
  ];
  const pts = [];
  for (let c = 0; c < 4; c++) {
    const k = corners[c];
    for (let i = 0; i < CORNER_PTS; i++) {
      const a = k.a0 + (i / (CORNER_PTS - 1)) * (Math.PI / 2);
      pts.push([cx + k.x + r * Math.cos(a), cz + k.z - r * Math.sin(a)]);
    }
    const n = corners[(c + 1) % 4];
    const end = pts[pts.length - 1];
    const start = [cx + n.x + r * Math.cos(n.a0), cz + n.z - r * Math.sin(n.a0)];
    // after corners 1 and 3 come the sides: the left one runs to the front, the right one back
    if (c % 2 && sideStations) {
      const zs = sideStations(cz - (hd - r), cz + (hd - r));
      for (const z of c === 1 ? zs : zs.reverse()) pts.push([end[0], z]);
      continue;
    }
    for (let i = 1; i <= EDGE_PTS; i++) {
      const t = i / (EDGE_PTS + 1);
      pts.push([end[0] + (start[0] - end[0]) * t, end[1] + (start[1] - end[1]) * t]);
    }
  }
  return pts;
}

/**
 * Points round a four-sided outline with rounded corners, in the same order and number as
 * ringPoints, so the two can be lofted together.
 * @param corners [back right, back left, front left, front right] as { x, z, r }
 */
function quadPoints(corners) {
  const arcs = corners.map((c, i) => {
    const unit = (to) => {
      const dx = to.x - c.x, dz = to.z - c.z, len = Math.hypot(dx, dz);
      return [dx / len, dz / len];
    };
    const u = unit(corners[(i + 3) % 4]), v = unit(corners[(i + 1) % 4]);
    const half = Math.acos(u[0] * v[0] + u[1] * v[1]) / 2;
    // centre of the corner's circle, and the points where it touches the two edges
    const run = c.r / Math.tan(half), out = c.r / Math.sin(half);
    const mid = [u[0] + v[0], u[1] + v[1]], ml = Math.hypot(...mid);
    const o = [c.x + (mid[0] / ml) * out, c.z + (mid[1] / ml) * out];
    const a = [c.x + u[0] * run - o[0], c.z + u[1] * run - o[1]];
    const b = [c.x + v[0] * run - o[0], c.z + v[1] * run - o[1]];
    const turn = Math.PI - 2 * half;
    return Array.from({ length: CORNER_PTS }, (_, k) => {
      const t = k / (CORNER_PTS - 1);
      const wa = Math.sin((1 - t) * turn) / Math.sin(turn), wb = Math.sin(t * turn) / Math.sin(turn);
      return [o[0] + a[0] * wa + b[0] * wb, o[1] + a[1] * wa + b[1] * wb];
    });
  });
  const pts = [];
  arcs.forEach((arc, i) => {
    pts.push(...arc);
    const [x0, z0] = arc[CORNER_PTS - 1], [x1, z1] = arcs[(i + 1) % 4][0];
    for (let k = 1; k <= EDGE_PTS; k++) {
      const t = k / (EDGE_PTS + 1);
      pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    }
  });
  return pts;
}

/**
 * The flat base of a wedge belly, on the desk plane. The belly's sides are flat facets that
 * start at the slab's lower edge, so the base's edge comes in further the deeper the belly is.
 */
function wedgeBasePoints({ sideSlope, backMm, frontMm, radius }, outline, deck) {
  const z0 = outline.z0 + backMm, z1 = outline.z1 - frontMm;
  const side = (z) => sideSlope * (deck.underY(z) - deck.deskY(z));
  const b = side(z0), f = side(z1);
  return quadPoints([
    { x: outline.x1 - b, z: z0, r: radius },
    { x: outline.x0 + b, z: z0, r: radius },
    { x: outline.x0 + f, z: z1, r: outline.radius },
    { x: outline.x1 - f, z: z1, r: outline.radius },
  ]).map(([x, z]) => [x, deck.deskY(z), z]);
}

/** Inset may be a number or { side, back, front }. */
function insets(inset) {
  if (typeof inset === 'number') return { side: inset, back: inset, front: inset };
  return { side: inset.side ?? 0, back: inset.back ?? 0, front: inset.front ?? 0 };
}

function loftPart(spec, outline, deck) {
  const rings = spec.rings.map((ring) => {
    if (ring.wedgeBase) return wedgeBasePoints(ring.wedgeBase, outline, deck);
    const i = insets(ring.inset ?? 0);
    const r = ring.radius ?? Math.max(0.3, outline.radius - Math.min(i.side, i.back, i.front));
    const pts = ringPoints(outline.x0 + i.side, outline.z0 + i.back, outline.x1 - i.side, outline.z1 - i.front, r, deck.sideStations);
    return pts.map(([x, z]) => [x, deck.ringY(ring, z), z]);
  });
  const N = rings[0].length;
  const pos = [];
  for (const ring of rings) for (const p of ring) pos.push(...p);
  const idx = [];
  // closeLoop: join the last ring back to the first, so a slab-like part is a closed solid
  // (needed for refraction in Photo mode)
  const segs = spec.closeLoop ? rings.length : rings.length - 1;
  for (let s = 0; s < segs; s++) {
    const a = s * N, b = ((s + 1) % rings.length) * N;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      idx.push(a + i, b + i, b + j, a + i, b + j, a + j);
    }
  }
  if (spec.closeTop) {
    const first = rings[0];
    const c = first.reduce((acc, p) => [acc[0] + p[0] / N, acc[1] + p[1] / N, acc[2] + p[2] / N], [0, 0, 0]);
    const ci = pos.length / 3;
    pos.push(...c);
    for (let i = 0; i < N; i++) idx.push(i, (i + 1) % N, ci);
  }
  if (spec.closeBottom) {
    const last = rings[rings.length - 1];
    const c = last.reduce((acc, p) => [acc[0] + p[0] / N, acc[1] + p[1] / N, acc[2] + p[2] / N], [0, 0, 0]);
    const ci = pos.length / 3;
    pos.push(...c);
    const a = (rings.length - 1) * N;
    for (let i = 0; i < N; i++) idx.push(a + i, ci, a + ((i + 1) % N));
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g = toCreasedNormals(g, THREE.MathUtils.degToRad(spec.creaseDeg ?? 35));
  return g;
}

function roundedRectPath(path, x0, z0, x1, z1, r) {
  r = Math.max(0.01, Math.min(r, (x1 - x0) / 2, (z1 - z0) / 2));
  path.moveTo(x0 + r, z0);
  path.lineTo(x1 - r, z0);
  path.quadraticCurveTo(x1, z0, x1, z0 + r);
  path.lineTo(x1, z1 - r);
  path.quadraticCurveTo(x1, z1, x1 - r, z1);
  path.lineTo(x0 + r, z1);
  path.quadraticCurveTo(x0, z1, x0, z1 - r);
  path.lineTo(x0, z0 + r);
  path.quadraticCurveTo(x0, z0, x0 + r, z0);
  return path;
}

/**
 * Procedural loft case.
 * @param shape   case shape spec (src/caseShapes.js)
 * @param outline { x0, x1, z0, z1, radius } outer footprint in deck mm
 * @param windows [{ x0, x1, z0, z1 }] key windows in deck mm
 * @param fillers [{ x0, x1, z0, z1 }] solid areas inside windows, flush with the frame
 * @param materials named materials
 * @param deck    { ringY(ring, z) } converts a ring's height rule to deck y; with a scooped
 *                base also { angle, deskY(z), underY(z), sideStations(zBack, zFront) }
 */
export function buildLoftCase(shape, outline, windows, fillers, materials, deck) {
  const group = new THREE.Group();
  for (const part of shape.parts) {
    const mesh = new THREE.Mesh(loftPart(part, outline, deck), materials[part.material]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (shape.base) group.add(buildScoopedBase(shape.base, outline, deck, materials));

  // Top frame: a plate with the key windows cut out, reaching down to the switch plate unless
  // the design gives its thickness.
  const f = shape.frame;
  const fi = f.inset;
  const top = shape.topY - (f.drop ?? 0);
  const b0 = f.bevel ?? 0;
  const s = roundedRectPath(new THREE.Shape(), outline.x0 + fi + b0, outline.z0 + fi + b0, outline.x1 - fi - b0, outline.z1 - fi - b0, Math.max(0.5, outline.radius - fi - b0));
  for (const w of windows) s.holes.push(roundedRectPath(new THREE.Path(), w.x0 - b0, w.z0 - b0, w.x1 + b0, w.z1 + b0, (f.windowRadius ?? 0.8) + b0));
  // A small bevel catches the light along every edge, which is what makes polished metal
  // read as polished.
  const bv = f.bevel ?? 0;
  const frameGeo = new THREE.ExtrudeGeometry(s, {
    depth: (f.thicknessMm ?? top) - 2 * bv, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 8,
  });
  frameGeo.rotateX(Math.PI / 2); // shape XY -> deck XZ, extrusion goes down
  const frame = new THREE.Mesh(frameGeo, materials[f.material]);
  frame.position.y = top - bv;
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  for (const b of fillers) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.x1 - b.x0, top, b.z1 - b.z0), materials[f.fillerMaterial ?? f.material]);
    m.position.set((b.x0 + b.x1) / 2, top / 2, (b.z0 + b.z1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // under a thin frame they reach up to it, so no daylight shows through the gap
  group.add(internals(windows, materials.internals, f.thicknessMm ? top - f.thicknessMm : undefined));

  // Plate visible through the windows
  for (const w of windows) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w.x1 - w.x0, 1.5, w.z1 - w.z0), materials.plate);
    p.position.set((w.x0 + w.x1) / 2, -0.75, (w.z0 + w.z1) / 2);
    p.visible = false; // hidden by the switches block; kept for boards without one
    p.receiveShadow = true;
    group.add(p);
  }
  return group;
}

// PCB, switch bottoms and foam below the plate: a dark block that shows through
// translucent cases the way the real internals do.
const internalsMat = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.8 });
function internals(windows, material = internalsMat, top = 3) {
  const x0 = Math.min(...windows.map((w) => w.x0)), x1 = Math.max(...windows.map((w) => w.x1));
  const z0 = Math.min(...windows.map((w) => w.z0)), z1 = Math.max(...windows.map((w) => w.z1));
  // from below the PCB up to the switch housings (between the caps it reads as switches)
  const bottom = -6;
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top - bottom, z1 - z0), material);
  m.position.set((x0 + x1) / 2, (top + bottom) / 2, (z0 + z1) / 2);
  return m;
}

// ---------------------------------------------------------------- CAD models
const modelCache = new Map();

function decode(b64, Type) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Type(bytes.buffer);
}

// models/*.json: { positionScale, parts: { name: { positions: base64 int16, indices: base64 uint16 } } }
function loadModel(url) {
  if (!modelCache.has(url)) {
    modelCache.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
      return r.json();
    }).then((data) => {
      const parts = {};
      for (const [name, p] of Object.entries(data.parts)) {
        const q = decode(p.positions, Int16Array);
        const pos = new Float32Array(q.length);
        for (let i = 0; i < q.length; i++) pos[i] = q[i] * data.positionScale;
        let g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setIndex(new THREE.BufferAttribute(decode(p.indices, Uint16Array), 1));
        // Creased normals: flat faces stay crisp, fillets stay smooth
        g = toCreasedNormals(g, THREE.MathUtils.degToRad(30));
        g.userData.cached = true;
        parts[name] = g;
      }
      return parts;
    }));
  }
  return modelCache.get(url);
}

/** Load a CAD case and assign materials by part name. */
export async function buildModelCase(model, materials) {
  const parts = await loadModel(model.url);
  const group = new THREE.Group();
  for (const [name, geometry] of Object.entries(parts)) {
    const mat = materials[model.parts[name]];
    if (!mat) continue;
    const m = new THREE.Mesh(geometry, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  if (model.internals) group.add(internals([model.internals]));
  return group;
}

// ---------------------------------------------------------------- underside
/**
 * Bottom weight and rubber feet, placed from measurements taken off a bottom-view photo.
 * Built in the board group's frame (before grounding), where the desk is at y = deskY and
 * the case's plan outline is `footprint` { x0, x1, z0, z1 } (back = z0).
 */
export function buildUnderside(spec, footprint, deskY, materials) {
  const group = new THREE.Group();
  const fh = spec.feetHeightMm ?? 1.6;
  const w = spec.weight;
  if (w) {
    const x0 = footprint.x0 + w.fromSideMm, x1 = footprint.x1 - w.fromSideMm;
    const z0 = footprint.z0 + w.fromBackMm, z1 = z0 + w.depthMm;
    const y = deskY - 0.25; // a hair proud of the case bottom
    // Face, seen from below with the back edge at the top: texture left = keyboard right.
    const face = new THREE.BufferGeometry();
    face.setAttribute('position', new THREE.Float32BufferAttribute([x1, y, z0, x0, y, z0, x1, y, z1, x0, y, z1], 3));
    face.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
    face.setAttribute('normal', new THREE.Float32BufferAttribute([0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], 3));
    face.setIndex([0, 2, 1, 1, 2, 3]);
    const faceMesh = new THREE.Mesh(face, materials.weightFace);
    faceMesh.receiveShadow = true;
    group.add(faceMesh);
  }
  for (const foot of spec.feet ?? []) {
    const zs = foot.fromBackMm !== undefined ? footprint.z0 + foot.fromBackMm : footprint.z1 - foot.fromFrontMm;
    const geo = new THREE.CylinderGeometry(foot.radiusMm, foot.radiusMm, fh, 24);
    // fromSideMm is to the pad's centre
    for (const x of [footprint.x0 + foot.fromSideMm, footprint.x1 - foot.fromSideMm]) {
      const m = new THREE.Mesh(geo, materials.rubber);
      m.position.set(x, deskY - fh / 2, zs);
      m.castShadow = true;
      group.add(m);
    }
  }
  return group;
}
