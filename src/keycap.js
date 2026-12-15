import * as THREE from 'three';
import { UNIT_MM } from '../data/lib/layout.js';

// Procedural keycap geometry.
//
// Local frame: x to the right, y up, z towards the typist. Origin is the centre of the
// cap's footprint at its bottom edge. Units are millimetres.
//
// The cap is built from rings that share the same number of points:
//   - side rings lofted from the bottom outline up to the top edge
//   - concentric rings shrinking across the top surface to a centre point
// The geometry has two groups: 0 = sides, 1 = top (with UVs for legends).

const CORNER_PTS = 6;
const EDGE_PTS = 8;
const SIDE_RINGS = 7;
const TOP_RINGS = 8;

const deg = (d) => (d * Math.PI) / 180;

/** Points around a rounded rectangle, counter-clockwise seen from above. */
function roundedRectRing(hw, hd, r, cx, cz) {
  r = Math.max(0.01, Math.min(r, hw - 0.01, hd - 0.01));
  const pts = [];
  // corners in CCW order seen from +y (x right, z towards viewer => use -z as "up" on paper)
  const corners = [
    { x: hw - r, z: -(hd - r), a0: 0 },            // back-right
    { x: -(hw - r), z: -(hd - r), a0: Math.PI / 2 }, // back-left
    { x: -(hw - r), z: hd - r, a0: Math.PI },        // front-left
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
    const na = next.a0;
    const start = { x: cx + next.x + r * Math.cos(na), z: cz + next.z - r * Math.sin(na) };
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
 * @param sculptRow  'R1'..'R4'
 * @param wU, hU  size in units
 */
export function buildKeycapGeometry(profile, sculptRow, wU = 1, hU = 1) {
  const rowData = profile.rows[sculptRow];
  const gapX = UNIT_MM - profile.bottom.widthMm;
  const gapZ = UNIT_MM - profile.bottom.depthMm;
  const bw = wU * UNIT_MM - gapX;
  const bd = hU * UNIT_MM - gapZ;
  const tw = bw - (profile.bottom.widthMm - profile.top.widthMm);
  const td = bd - (profile.bottom.depthMm - profile.top.depthMm);
  const H = rowData.heightMm;
  const tilt = deg(rowData.topTiltDeg);
  const skew = profile.top.skewBackMm ?? 0;
  const topCz = -skew; // top centre moves towards the back (-z)
  const dishDepth = profile.dish.depthMm;
  const spherical = profile.dish.type !== 'cylindrical';
  const longCap = wU >= 4; // space bars: cylindrical dish runs along the length

  // Height of the top surface (before dish) at a point: plane tilted about the top centre.
  // Positive tilt = front edge higher.
  const plane = (z) => H + (z - topCz) * Math.tan(tilt);

  // Dish offset (negative = lower). s = ring scale (1 at edge, 0 at centre).
  const dish = (x, z, s) => {
    if (spherical) return -dishDepth * (1 - s * s);
    if (longCap) {
      const v = Math.max(-1, Math.min(1, (z - topCz) / (td / 2)));
      return -dishDepth * (1 - v * v);
    }
    const u = Math.max(-1, Math.min(1, x / (tw / 2)));
    return -dishDepth * (1 - u * u);
  };

  const bottomRing = roundedRectRing(bw / 2, bd / 2, profile.cornerRadiusMm.bottom, 0, 0);
  const topRing = roundedRectRing(tw / 2, td / 2, profile.cornerRadiusMm.top, 0, topCz);
  const N = bottomRing.length;
  const topEdgeY = topRing.map((p) => plane(p.z) + dish(p.x, p.z, 1));

  const positions = [];
  const uvs = [];
  const indices = [];
  const bulge = profile.sideBulgeMm ?? 0;

  // ---- sides
  for (let s = 0; s <= SIDE_RINGS; s++) {
    const t = s / SIDE_RINGS;
    // ease so the side is slightly convex and rounds into the top
    for (let i = 0; i < N; i++) {
      const b = bottomRing[i], p = topRing[i];
      let x = b.x + (p.x - b.x) * t;
      let z = b.z + (p.z - b.z) * t;
      const y = topEdgeY[i] * t;
      if (bulge) {
        const nx = b.x, nz = b.z;
        const len = Math.hypot(nx, nz) || 1;
        const k = bulge * Math.sin(Math.PI * t);
        x += (nx / len) * k;
        z += (nz / len) * k;
      }
      positions.push(x, y, z);
      uvs.push(0, 0);
    }
  }
  const sideCount = SIDE_RINGS + 1;
  for (let s = 0; s < SIDE_RINGS; s++) {
    const a = s * N, b = (s + 1) * N;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      indices.push(a + i, a + j, b + j, a + i, b + j, b + i);
    }
  }
  const sideIndexCount = indices.length;

  // ---- top (concentric rings, duplicated edge so the rim keeps a crisp edge)
  const topStart = sideCount * N;
  const uv = (x, z) => [(x + tw / 2) / tw, 1 - (z - (topCz - td / 2)) / td];
  for (let k = 0; k < TOP_RINGS; k++) {
    const s = 1 - k / TOP_RINGS;
    for (let i = 0; i < N; i++) {
      const p = topRing[i];
      const x = p.x * s;
      const z = topCz + (p.z - topCz) * s;
      positions.push(x, plane(z) + dish(x, z, s), z);
      uvs.push(...uv(x, z));
    }
  }
  const centreIndex = topStart + TOP_RINGS * N;
  positions.push(0, plane(topCz) + dish(0, topCz, 0), topCz);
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
  fixWinding(geo, centreIndex);
  geo.computeVertexNormals();
  geo.userData = { bw, bd, tw, td, H };
  return geo;
}

// Make sure the top faces point up (so normals and back-face culling are right).
function fixWinding(geo, centreIndex) {
  const idx = geo.index.array;
  const pos = geo.attributes.position;
  // the last triangle touches the centre point of the top
  const n = idx.length;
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

const cache = new Map();
/** Cached geometry per profile / row / size. */
export function keycapGeometry(profile, sculptRow, wU, hU) {
  const key = `${profile.id}|${sculptRow}|${wU}|${hU}`;
  if (!cache.has(key)) cache.set(key, buildKeycapGeometry(profile, sculptRow, wU, hU));
  return cache.get(key);
}
