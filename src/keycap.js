import * as THREE from 'three';
import { UNIT_MM } from '../data/lib/layout.js';

// Procedural keycap geometry.
//
// Local frame: x to the right, y up, z towards the typist. Origin is the centre of the
// cap's footprint at its bottom edge. Units are millimetres.
//
// The cap is built from rings that share the same number of points:
//   - side rings lofted from the bottom outline up the wall
//   - fillet rings that round the wall over into the top surface (real caps have no
//     knife edge there; the highlight along this roll is a big part of what makes a
//     render read as a keycap)
//   - concentric rings shrinking across the dished top surface to a centre point
// The geometry has two groups: 0 = sides (including the fillet), 1 = top (legend UVs).
//
// UVs: the top's UVs run 0..1 across the top surface (its sharp-edge extents tw x td),
// and are remapped per key into the legend atlas. Side UVs are in units of 100 mm along
// the perimeter and up the wall, so a tiling texture (PBT grain) has the same scale on
// every cap.

//
// A row may have its own `top` (depthMm, skewBackMm) and `dish`, and so may the profile's space
// bar (`spaceBar`: the row's fields, for caps of 4u and wider). A profile's `wall` shapes its sides:
// straight up for `lipMm`, then coming in slowly at first where `power` is over 1.

const CORNER_PTS = 6;
const EDGE_PTS = 8;
const SIDE_RINGS = 6;
const FILLET_RINGS = 4;
const TOP_RINGS = 9;
export const SIDE_UV_MM = 100;

const deg = (d) => (d * Math.PI) / 180;

/** Points around a rounded rectangle, counter-clockwise seen from above. */
function roundedRectRing(hw, hd, r, cx, cz) {
  r = Math.max(0.05, Math.min(r, hw - 0.01, hd - 0.01));
  const pts = [];
  const corners = [
    { x: hw - r, z: -(hd - r), a0: 0 }, // back-right
    { x: -(hw - r), z: -(hd - r), a0: Math.PI / 2 }, // back-left
    { x: -(hw - r), z: hd - r, a0: Math.PI }, // front-left
    { x: hw - r, z: hd - r, a0: (3 * Math.PI) / 2 }, // front-right
  ];
  for (let c = 0; c < 4; c++) {
    const k = corners[c];
    for (let i = 0; i < CORNER_PTS; i++) {
      const a = k.a0 + (i / (CORNER_PTS - 1)) * (Math.PI / 2);
      pts.push({ x: cx + k.x + r * Math.cos(a), z: cz + k.z - r * Math.sin(a) });
    }
    const next = corners[(c + 1) % 4];
    const end = pts[pts.length - 1];
    const start = { x: cx + next.x + r * Math.cos(next.a0), z: cz + next.z - r * Math.sin(next.a0) };
    for (let i = 1; i <= EDGE_PTS; i++) {
      const t = i / (EDGE_PTS + 1);
      pts.push({ x: end.x + (start.x - end.x) * t, z: end.z + (start.z - end.z) * t });
    }
  }
  return pts;
}

/**
 * Build a keycap BufferGeometry.
 * @param profile  profile data (data/profiles/*.js)
 * @param sculptRow  row id in profile.rows
 * @param wU, hU  size in units
 */
export function buildKeycapGeometry(profile, sculptRow, wU = 1, hU = 1) {
  const longCap = wU >= 4; // space bars: cylindrical dish runs along the length
  const rowData = (longCap && profile.spaceBar) || profile.rows[sculptRow];
  const topData = { ...profile.top, ...rowData.top };
  const dishData = { ...profile.dish, ...rowData.dish };
  const gapX = UNIT_MM - profile.bottom.widthMm;
  const gapZ = UNIT_MM - profile.bottom.depthMm;
  const bw = wU * UNIT_MM - gapX;
  const bd = hU * UNIT_MM - gapZ;
  const tw = bw - (profile.bottom.widthMm - topData.widthMm);
  const td = bd - (profile.bottom.depthMm - topData.depthMm);
  const H = rowData.heightMm;
  const tilt = deg(rowData.topTiltDeg);
  const skew = topData.skewBackMm ?? 0;
  const topCz = -skew; // top centre moves towards the back (-z)
  const dishDepth = dishData.depthMm;
  const f = Math.min(profile.topEdgeRadiusMm ?? 0.6, tw / 4, td / 4);

  // Height of the top surface (before dish) at a point: plane tilted about the top centre.
  // Positive tilt = front edge higher.
  const plane = (z) => H + (z - topCz) * Math.tan(tilt);

  // Dish offset (negative = lower): u and v run from -1 to 1 across the top's width and depth.
  // A spherical dish is a bowl that is level along the whole rim, on wide caps too, with no
  // creases along the diagonals. A convex top is an arch instead, from its back edge to its front.
  const dish = (x, z) => {
    const u = Math.max(-1, Math.min(1, x / (tw / 2)));
    const v = Math.max(-1, Math.min(1, (z - topCz) / (td / 2)));
    if (dishData.type === 'convex') return dishDepth * (1 - v * v);
    if (dishData.type !== 'cylindrical') return -dishDepth * (1 - u * u) * (1 - v * v);
    return -dishDepth * (longCap ? 1 - v * v : 1 - u * u);
  };
  const surfaceY = (x, z) => plane(z) + dish(x, z);

  const bottomRing = roundedRectRing(bw / 2, bd / 2, profile.cornerRadiusMm.bottom, 0, 0);
  // The top's outline, `inset` in from its sharp edge. Some profiles bow its edges outwards.
  const bow = profile.edgeBowMm ?? { sides: 0, ends: 0 };
  const topRing = (inset) => {
    const hw = tw / 2 - bow.sides - inset, hd = td / 2 - bow.ends - inset;
    return roundedRectRing(hw, hd, profile.cornerRadiusMm.top - inset, 0, topCz).map((p) => {
      const u = p.x / hw, v = (p.z - topCz) / hd;
      return { x: p.x + bow.sides * u * (1 - v * v), z: p.z + bow.ends * v * (1 - u * u) };
    });
  };
  const edgeRing = topRing(0); // sharp top edge
  const innerRing = topRing(f); // where the fillet meets the top
  const N = bottomRing.length;

  const E = edgeRing.map((p) => new THREE.Vector3(p.x, surfaceY(p.x, p.z), p.z));
  const B = innerRing.map((p) => new THREE.Vector3(p.x, surfaceY(p.x, p.z), p.z));
  const bottom = bottomRing.map((p) => new THREE.Vector3(p.x, 0, p.z));
  // The wall, for a profile that shapes it: `t` of the way up from the top of its lip to the edge
  const { lipMm = 0, power = 1 } = profile.wall ?? {};
  const onWall = (i, t, out = new THREE.Vector3()) => out.lerpVectors(bottom[i], E[i], t ** power).setY(lipMm + (E[i].y - lipMm) * t);
  // A: on the wall, a fillet radius below the sharp edge
  const upTo = []; // where that is on a shaped wall
  const A = E.map((e, i) => {
    if (profile.wall) {
      const slope = Math.hypot(power * Math.hypot(e.x - bottom[i].x, e.z - bottom[i].z), e.y - lipMm);
      upTo[i] = 1 - f / slope;
      return onWall(i, upTo[i]);
    }
    const d = new THREE.Vector3().subVectors(bottom[i], e);
    return e.clone().addScaledVector(d, f / d.length());
  });

  const positions = [];
  const uvs = [];
  const indices = [];
  const bulge = profile.sideBulgeMm ?? 0;

  // perimeter coordinate for side UVs
  const perim = [0];
  for (let i = 1; i < N; i++) perim.push(perim[i - 1] + Math.hypot(bottomRing[i].x - bottomRing[i - 1].x, bottomRing[i].z - bottomRing[i - 1].z));

  // ---- sides: bottom -> A. On a shaped wall two of the rings are the lip's, close together at
  // its top where the wall turns in, and one more follows the curve.
  const p = new THREE.Vector3();
  const sideRings = profile.wall ? SIDE_RINGS + 1 : SIDE_RINGS;
  for (let s = 0; s <= sideRings; s++) {
    const t = s / sideRings;
    for (let i = 0; i < N; i++) {
      if (profile.wall && s < 2) p.copy(bottom[i]).setY(s * (lipMm - 0.15));
      else if (profile.wall) onWall(i, upTo[i] * (0.02 + (0.98 * (s - 2)) / (sideRings - 2)), p);
      else p.lerpVectors(bottom[i], A[i], t);
      if (bulge) {
        const len = Math.hypot(bottom[i].x, bottom[i].z) || 1;
        const k = bulge * Math.sin(Math.PI * t);
        p.x += (bottom[i].x / len) * k;
        p.z += (bottom[i].z / len) * k;
      }
      positions.push(p.x, p.y, p.z);
      uvs.push(perim[i] / SIDE_UV_MM, (A[i].distanceTo(bottom[i]) * t) / SIDE_UV_MM);
    }
  }
  // ---- fillet: quadratic curve A -> (E) -> B
  for (let s = 1; s <= FILLET_RINGS; s++) {
    const u = s / FILLET_RINGS;
    for (let i = 0; i < N; i++) {
      const a = A[i], e = E[i], b = B[i];
      const w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
      p.set(a.x * w0 + e.x * w1 + b.x * w2, a.y * w0 + e.y * w1 + b.y * w2, a.z * w0 + e.z * w1 + b.z * w2);
      positions.push(p.x, p.y, p.z);
      uvs.push(perim[i] / SIDE_UV_MM, (A[i].distanceTo(bottom[i]) + 1.4 * f * u) / SIDE_UV_MM);
    }
  }
  const sideRingCount = sideRings + 1 + FILLET_RINGS;
  for (let s = 0; s < sideRingCount - 1; s++) {
    const a = s * N, b = (s + 1) * N;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      indices.push(a + i, a + j, b + j, a + i, b + j, b + i);
    }
  }
  const sideIndexCount = indices.length;
  const filletEnd = (sideRingCount - 1) * N; // first vertex of the last fillet ring (== B)

  // ---- top: concentric rings from B to the centre (B duplicated so the top has its own UVs)
  const topStart = sideRingCount * N;
  const uv = (x, z) => [(x + tw / 2) / tw, 1 - (z - (topCz - td / 2)) / td];
  for (let k = 0; k < TOP_RINGS; k++) {
    const m = 1 - k / TOP_RINGS;
    for (let i = 0; i < N; i++) {
      const x = B[i].x * m;
      const z = topCz + (B[i].z - topCz) * m;
      positions.push(x, surfaceY(x, z), z);
      uvs.push(...uv(x, z));
    }
  }
  const centreIndex = topStart + TOP_RINGS * N;
  positions.push(0, surfaceY(0, topCz), topCz);
  uvs.push(...uv(0, topCz));
  for (let k = 0; k < TOP_RINGS - 1; k++) {
    const a = topStart + k * N, b = topStart + (k + 1) * N;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      indices.push(a + i, a + j, b + j, a + i, b + j, b + i);
    }
  }
  const last = topStart + (TOP_RINGS - 1) * N;
  for (let i = 0; i < N; i++) indices.push(last + i, last + ((i + 1) % N), centreIndex);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.addGroup(0, sideIndexCount, 0);
  geo.addGroup(sideIndexCount, indices.length - sideIndexCount, 1);
  fixWinding(geo);
  geo.computeVertexNormals();
  // The fillet ends tangent to the top: give its last ring the top's normals so the seam
  // between the two groups is invisible.
  const nrm = geo.attributes.normal;
  for (let i = 0; i < N; i++) {
    nrm.setXYZ(filletEnd + i, nrm.getX(topStart + i), nrm.getY(topStart + i), nrm.getZ(topStart + i));
  }
  geo.userData = { bw, bd, tw, td, H, topStart, topCount: TOP_RINGS * N + 1 };
  return geo;
}

// Make sure the top faces point up (so normals and back-face culling are right).
function fixWinding(geo) {
  const idx = geo.index.array;
  const pos = geo.attributes.position;
  const n = idx.length; // the last triangle touches the centre point of the top
  const a = new THREE.Vector3().fromBufferAttribute(pos, idx[n - 3]);
  const b = new THREE.Vector3().fromBufferAttribute(pos, idx[n - 2]);
  const c = new THREE.Vector3().fromBufferAttribute(pos, idx[n - 1]);
  const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  if (normal.y < 0) {
    for (let i = 0; i < n; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
  }
}

/**
 * Stepped Caps Lock: a full-height cap over the left 1.25u and a low flat step over the
 * rest of the 1.75u footprint. The step is the cap's own wall cut off flat at about 45% of
 * the cap height (estimated from photos), set a hair inside the upper part so the two never
 * show the same surface. The step uses the side material; the legend sits on the upper top.
 */
export function buildSteppedKeycapGeometry(profile, sculptRow, wU = 1.75, upperU = 1.25) {
  const upper = buildKeycapGeometry(profile, sculptRow, upperU, 1);
  upper.translate((-(wU - upperU) / 2) * UNIT_MM, 0, 0);
  const H = upper.userData.H;
  const stepH = Math.max(2.5, 0.45 * H);
  const k = stepH / H; // fraction of the way up the wall
  const lerp = (a, b) => a + (b - a) * k;
  const inside = 0.2; // mm narrower overall, so the step stays inside the upper part's walls
  const stepProfile = {
    ...profile,
    id: `${profile.id}-step`,
    bottom: { widthMm: profile.bottom.widthMm - inside, depthMm: profile.bottom.depthMm - inside },
    top: {
      widthMm: lerp(profile.bottom.widthMm, profile.top.widthMm) - inside,
      depthMm: lerp(profile.bottom.depthMm, profile.top.depthMm) - inside,
      skewBackMm: (profile.top.skewBackMm ?? 0) * k,
    },
    dish: { type: 'cylindrical', depthMm: 0 },
    cornerRadiusMm: { bottom: profile.cornerRadiusMm.bottom, top: lerp(profile.cornerRadiusMm.bottom, profile.cornerRadiusMm.top) },
    topEdgeRadiusMm: 0.5,
    sideBulgeMm: 0,
    rows: { S: { heightMm: stepH, topTiltDeg: 0 } },
  };
  const step = buildKeycapGeometry(stepProfile, 'S', wU, 1);

  // merge: upper part first (its top keeps its vertex range for the legend), then the step
  const nU = upper.attributes.position.count;
  const cat = (name) => {
    const a = upper.attributes[name].array, b = step.attributes[name].array;
    const out = new Float32Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return new THREE.BufferAttribute(out, upper.attributes[name].itemSize);
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', cat('position'));
  geo.setAttribute('normal', cat('normal'));
  geo.setAttribute('uv', cat('uv'));
  const iu = upper.index.array, is = step.index.array;
  const idx = new Uint32Array(iu.length + is.length);
  idx.set(iu, 0);
  for (let i = 0; i < is.length; i++) idx[iu.length + i] = is[i] + nU;
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  for (const g of upper.groups) geo.addGroup(g.start, g.count, g.materialIndex);
  geo.addGroup(iu.length, is.length, 0);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geo.userData = { ...upper.userData, bw: step.userData.bw, bd: step.userData.bd, stepped: true, stepH };
  return geo;
}

const cache = new Map();
/** Cached geometry per profile / row / size (and stepped Caps Lock). */
export function keycapGeometry(profile, sculptRow, wU, hU, stepped = false) {
  const key = `${profile.id}|${sculptRow}|${wU}|${hU}|${stepped ? 's' : ''}`;
  if (!cache.has(key)) {
    cache.set(key, stepped ? buildSteppedKeycapGeometry(profile, sculptRow, wU) : buildKeycapGeometry(profile, sculptRow, wU, hU));
  }
  return cache.get(key);
}

/**
 * A per-key geometry that shares the cached cap's positions, normals and index but has its
 * own UVs: the top maps into its rectangle of the legend atlas, and every other vertex (walls,
 * edge roll, Caps Lock step) samples one plain spot of that rectangle, so the whole cap uses
 * a single material. (Single-material meshes also keep the path tracer's material lookup right.)
 * @param rect { u0, v0, du, dv } in atlas UV space
 */
export function keycapWithAtlasUV(base, rect) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  g.setIndex(base.index);
  const src = base.attributes.uv.array;
  const n = base.attributes.position.count;
  const uvs = new Float32Array(n * 2);
  // the very front-right corner of the top surface: no legend reaches it (Cyrillic letters
  // with a tail come within 1.5 mm)
  const plainU = rect.u0 + 0.97 * rect.du, plainV = rect.v0 + 0.03 * rect.dv;
  for (let i = 0; i < n; i++) {
    uvs[i * 2] = plainU;
    uvs[i * 2 + 1] = plainV;
  }
  const { topStart, topCount } = base.userData;
  for (let i = topStart; i < topStart + topCount; i++) {
    uvs[i * 2] = rect.u0 + src[i * 2] * rect.du;
    uvs[i * 2 + 1] = rect.v0 + src[i * 2 + 1] * rect.dv;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (!base.boundingSphere) base.computeBoundingSphere();
  if (!base.boundingBox) base.computeBoundingBox();
  g.boundingSphere = base.boundingSphere;
  g.boundingBox = base.boundingBox;
  g.userData = { ...base.userData, atlas: true };
  return g;
}

/** The layer inside a see-through cap: the same cap a little smaller, on the same origin. */
const SHELL_MM = { side: 0.25, top: 0.8 };
export function innerCapGeometry(profile, sculptRow, wU, hU) {
  const inset = ({ widthMm, depthMm }) => ({ widthMm: widthMm - 2 * SHELL_MM.side, depthMm: depthMm - 2 * SHELL_MM.side });
  const { bottom, top } = profile.cornerRadiusMm;
  const row = profile.rows[sculptRow];
  return keycapGeometry({
    ...profile,
    id: `${profile.id}-inner`,
    bottom: inset(profile.bottom),
    top: { ...profile.top, ...inset(profile.top) },
    cornerRadiusMm: { bottom: bottom - SHELL_MM.side, top: top - SHELL_MM.side },
    rows: { [sculptRow]: { ...row, heightMm: row.heightMm - SHELL_MM.top } },
  }, sculptRow, wU, hU);
}
