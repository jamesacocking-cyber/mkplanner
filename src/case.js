import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildScoopedBase } from './scoopedBase.js';
import { flatPart, traceOutline, grow } from './flatParts.js';
import { buildInternals } from './internals.js';
import { flakeUVs } from './flake.js';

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
//    A ring may also follow its own curves: see the Realforce's in realforce.js.
//    A top frame with key windows sits inside the outline; it may be two frames, one inside
//    the other's openings. The Pangea's bottom case, with its coved belly and wedge weight,
//    is built by scoopedBase.js, and the switches and plate seen through its walls by
//    internals.js.

export const CAP_BOTTOM_Y = 6.8; // keycap bottom edge above the plate top (unpressed MX switch)

const CORNER_PTS = 8;
const EDGE_PTS = 6;

// `sideStations(zBack, zFront)` picks the points along the sides; they are even without it.
// `radius` may be { back, front }.
function ringPoints(x0, z0, x1, z1, radius, sideStations) {
  const hw = (x1 - x0) / 2, hd = (z1 - z0) / 2;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const [back, front] = [radius.back ?? radius, radius.front ?? radius].map((r) => Math.max(0.2, Math.min(r, hw - 0.1, hd - 0.1)));
  const corners = [
    { r: back, x: hw - back, z: -(hd - back), a0: 0 },
    { r: back, x: -(hw - back), z: -(hd - back), a0: Math.PI / 2 },
    { r: front, x: -(hw - front), z: hd - front, a0: Math.PI },
    { r: front, x: hw - front, z: hd - front, a0: (3 * Math.PI) / 2 },
  ];
  const pts = [];
  for (let c = 0; c < 4; c++) {
    const k = corners[c];
    for (let i = 0; i < CORNER_PTS; i++) {
      const a = k.a0 + (i / (CORNER_PTS - 1)) * (Math.PI / 2);
      pts.push([cx + k.x + k.r * Math.cos(a), cz + k.z - k.r * Math.sin(a)]);
    }
    const n = corners[(c + 1) % 4];
    const end = pts[pts.length - 1];
    const start = [cx + n.x + n.r * Math.cos(n.a0), cz + n.z - n.r * Math.sin(n.a0)];
    // after corners 1 and 3 come the sides: the left one runs to the front, the right one back
    if (c % 2 && sideStations) {
      const zs = sideStations(cz - (hd - back), cz + (hd - front));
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

/**
 * A ring's points, in deck mm. Its `lean(d)` brings the sides in further, by how far (mm) a point
 * is from the case's back edge.
 */
export function loftRing(ring, outline, deck) {
  if (ring.wedgeBase) return wedgeBasePoints(ring.wedgeBase, outline, deck);
  const i = insets(ring.inset ?? 0);
  const r = ring.radius ?? Math.max(0.3, outline.radius - Math.min(i.side, i.back, i.front));
  const pts = ringPoints(outline.x0 + i.side, outline.z0 + i.back, outline.x1 - i.side, outline.z1 - i.front, r, deck.sideStations);
  if (ring.lean) {
    const cx = (outline.x0 + outline.x1) / 2, half = outline.x1 - i.side - cx;
    for (const p of pts) p[0] = cx + (p[0] - cx) * (1 - ring.lean(p[1] - outline.z0) / half);
  }
  return pts.map(([x, z]) => [x, deck.ringY(ring, z), z]);
}

function loftPart(spec, outline, deck) {
  const rings = spec.rings.map((ring) => loftRing(ring, outline, deck));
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

/**
 * Procedural loft case.
 * @param shape   case shape spec (src/caseShapes.js)
 * @param outline { x0, x1, z0, z1, radius } outer footprint in deck mm
 * @param layout  the keys and what frames them, all in deck mm:
 *                windows, openings, fillers [{ x0, x1, z0, z1 }] key windows, the openings of
 *                an outer frame that has an inner one, and solid areas flush with the frame;
 *                keyArea { x0, x1, z0, z1 }; keys [{ x, z, w, h }] centres, and sizes in units
 * @param materials named materials
 * @param deck    { ringY(ring, z) } converts a ring's height rule to deck y; with a scooped
 *                base also { angle, deskY(z), underY(z), sideStations(zBack, zFront) }
 * A shape's `details(ctx)` adds the parts that are the board's own: see realforce.js.
 */
export function buildLoftCase(shape, outline, { windows, openings, fillers, keyArea, keys }, materials, deck) {
  const group = new THREE.Group();
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(material.userData.flakes ? flakeUVs(geometry) : geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  // parts inside the case are lit by how far in they are (see caseShapes.js)
  for (const m of Object.values(materials)) m.userData.caseEdges?.set(outline.x0, outline.x1, outline.z0, outline.z1);
  for (const part of shape.parts) add(loftPart(part, outline, deck), materials[part.material]);
  if (shape.base) group.add(buildScoopedBase(shape.base, outline, deck, materials));

  // Top frame: a plate with the key windows cut out, reaching down to the switch plate unless
  // the design gives its thickness. A rounded edge catches the light, which is what makes
  // polished metal read as polished.
  const f = shape.frame;
  const top = shape.topY - (f.drop ?? 0);
  const bottom = f.thicknessMm ? top - f.thicknessMm : 0;
  const i = insets(f.inset);
  const plan = { ...outline, x0: outline.x0 + i.side, x1: outline.x1 - i.side, z0: outline.z0 + i.back, z1: outline.z1 - i.front };
  const corners = { convex: f.radius ?? Math.max(0.5, outline.radius - f.inset), concave: f.windowRadius ?? 0.8, holes: f.windowEdge };
  const frame = add(flatPart(traceOutline([plan], f.inner ? openings : windows), { top, bottom, edge: f.edge ?? 0, ...corners }), materials[f.material]);
  if (f.mirror) frame.userData.mirrorY = top; // see mirror.js

  // An inner frame in each of its openings holds the bars between the key groups. They end in
  // a rim that lies under the outer frame, out of sight but for what shows through the walls.
  if (f.inner) {
    const { material, drop = 0, gapMm, rimMm, edge } = f.inner;
    const inRow = [...openings].sort((a, b) => a.x0 - b.x0);
    inRow.forEach((o, i) => {
      const half = (a, b) => (a.x1 + b.x0) / 2; // of the outer frame's bar between two openings
      const rim = {
        ...plan,
        x0: i ? half(inRow[i - 1], o) + gapMm : plan.x0,
        x1: i < inRow.length - 1 ? half(o, inRow[i + 1]) - gapMm : plan.x1,
      };
      add(flatPart(traceOutline([grow(o, -gapMm)], windows), { top: top - drop, bottom: bottom - rimMm, edge, convex: edge, concave: corners.concave }), materials[material]);
      add(flatPart(traceOutline([rim], [o]), { top: bottom, bottom: bottom - rimMm, edge: 0.1, ...corners }), materials.innerRim);
    });
  }

  for (const b of fillers) {
    const m = add(new THREE.BoxGeometry(b.x1 - b.x0, top, b.z1 - b.z0), materials[f.fillerMaterial ?? f.material]);
    m.position.set((b.x0 + b.x1) / 2, top / 2, (b.z0 + b.z1) / 2);
  }

  // a clear enough case shows the plate and switches; behind any other a dark block will do
  group.add(shape.showsInside ? buildInternals(keys, keyArea, materials) : internals(windows));
  shape.details?.({ group, add, outline, windows, deck, materials });
  return group;
}

// PCB, switch bottoms and foam below the plate: a dark block that shows through
// translucent cases the way the real internals do.
const internalsMat = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.8 });
function internals(windows) {
  const x0 = Math.min(...windows.map((w) => w.x0)), x1 = Math.max(...windows.map((w) => w.x1));
  const z0 = Math.min(...windows.map((w) => w.z0)), z1 = Math.max(...windows.map((w) => w.z1));
  // from below the PCB up to the switch housings (between the caps it reads as switches)
  const top = 3, bottom = -6;
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top - bottom, z1 - z0), internalsMat);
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
    const W = x1 - x0, H = w.depthMm, r = w.radiusMm;
    const outline = new THREE.Shape();
    outline.absarc(W - r, r, r, -Math.PI / 2, 0);
    outline.absarc(W - r, H - r, r, 0, Math.PI / 2);
    outline.absarc(r, H - r, r, Math.PI / 2, Math.PI);
    outline.absarc(r, r, r, Math.PI, (3 * Math.PI) / 2);
    const face = new THREE.ShapeGeometry(outline, 6);
    const pos = face.attributes.position, uv = face.attributes.uv, normal = face.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i), v = pos.getY(i);
      uv.setXY(i, u / W, v / H);
      pos.setXYZ(i, x1 - u, y, z1 - v);
      normal.setXYZ(i, 0, -1, 0);
    }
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
