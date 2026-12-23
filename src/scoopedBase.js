import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// The Pangea's underside: a slab of constant thickness held at the typing angle by a flat
// front foot and a belly behind it. The belly's sides and back are coves: they leave the
// slab's lower edge almost flat, curve down and end on a flat base that lies on the desk.
// The base has a window for the through-weight, a wedge set a little way into it.
//
// Built in the deck frame (see case.js). `d` is the distance back from the case's front
// edge, `inset` the distance in from its side or back edge, both in deck millimetres.

const CORNER = 10; // points per plan corner
const BACK = 6; // points along the front and back edges between the corners

/**
 * Deck height of the slab's lower edge: on the desk under the front foot, then one arc
 * that leaves the foot at a crisp corner and runs out tangent to the slab's flat underside.
 * @param spec  { slabMm, footMm, scoopMm }
 * @param topY  deck height of the case top
 * @param front z of the case's front edge
 * @param deskY deck height of the desk at z
 */
export function slabEdge(spec, topY, front, deskY) {
  const flat = topY - spec.slabMm;
  const drop = flat - deskY(front - spec.footMm); // how far the foot hangs below the slab
  const R = (spec.scoopMm ** 2 + drop ** 2) / (2 * drop);
  return (z) => {
    const d = front - z;
    if (d <= spec.footMm) return deskY(z);
    const run = spec.footMm + spec.scoopMm - d;
    return run <= 0 ? flat : flat - (R - Math.sqrt(R * R - run * run));
  };
}

/**
 * Where to put points along a case side, from its back end to its front end (z ascending).
 * Dense through the scoop and exactly on the foot's corner. Every ring gets the same count.
 */
export function sideStations(spec, front) {
  const { footMm: foot, scoopMm: scoop } = spec;
  const ds = [12, 20, 28, foot - 0.4, foot];
  for (let i = 1; i <= 16; i++) ds.push(foot + scoop * (i / 16) ** 1.4);
  const last = foot + scoop;
  for (let i = 1; i <= 8; i++) ds.push(last + (100 - last) * (i / 8));
  return (zBack, zFront) => {
    const end = front - zBack;
    const all = [...ds];
    for (let i = 1; i <= 8; i++) all.push(100 + (end - 100) * (i / 9));
    return all.map((d) => Math.min(front - d, zFront)).reverse();
  };
}

/** The back cove in section: a wide concave arc off the slab, a rounder convex one onto the base. */
function backCove({ lipMm, coveRadiusMm: R, edgeRadiusMm: r }, angle, depthAt) {
  const end = (t) => ({
    inset: lipMm + R * Math.sin(t) + r * (Math.sin(t) + Math.sin(angle)),
    drop: R * (1 - Math.cos(t)) + r * (Math.cos(angle) - Math.cos(t)),
  });
  // the steepest angle for which the curve lands exactly on the desk plane
  let lo = 0, hi = Math.PI / 2;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2, e = end(mid);
    if (e.drop < depthAt(e.inset)) lo = mid; else hi = mid;
  }
  const steep = (lo + hi) / 2;
  const pts = [];
  const N1 = 16, N2 = 10;
  for (let i = 0; i <= N1; i++) {
    const t = steep * (i / N1);
    pts.push({ inset: lipMm + R * Math.sin(t), drop: R * (1 - Math.cos(t)), corner: 3 + 2.5 * (i / N1) });
  }
  const p = pts[N1];
  for (let i = 1; i <= N2; i++) {
    const t = steep - (steep + angle) * (i / N2);
    pts.push({
      inset: p.inset + r * (Math.sin(steep) - Math.sin(t)),
      drop: p.drop + r * (Math.cos(t) - Math.cos(steep)),
      corner: 5.5 - 3.5 * (i / N2),
    });
  }
  return { pts, end: pts[pts.length - 1] };
}

function roundedRect(target, x0, z0, x1, z1, r) {
  target.moveTo(x0 + r, z0);
  target.lineTo(x1 - r, z0);
  target.absarc(x1 - r, z0 + r, r, -Math.PI / 2, 0, false);
  target.lineTo(x1, z1 - r);
  target.absarc(x1 - r, z1 - r, r, 0, Math.PI / 2, false);
  target.lineTo(x0 + r, z1);
  target.absarc(x0 + r, z1 - r, r, Math.PI / 2, Math.PI, false);
  target.lineTo(x0, z0 + r);
  target.absarc(x0 + r, z0 + r, r, Math.PI, 1.5 * Math.PI, false);
  return target;
}
const rectLoop = (x0, z0, x1, z1, r) => roundedRect(new THREE.Shape(), x0, z0, x1, z1, r).getPoints(8).slice(0, -1);

/** Join loops of [x, y, z] points (same count each) into a surface, facing out when they run downwards. */
function skin(loops, { capTop = false } = {}) {
  const n = loops[0].length;
  const pos = loops.flat(2);
  const idx = [];
  for (let s = 0; s < loops.length - 1; s++) {
    for (let i = 0; i < n; i++) {
      const a = s * n + i, b = s * n + ((i + 1) % n);
      idx.push(a, a + n, b + n, a, b + n, b);
    }
  }
  if (capTop) {
    const c = [0, 1, 2].map((k) => loops[0].reduce((sum, p) => sum + p[k] / n, 0));
    pos.push(...c);
    for (let i = 0; i < n; i++) idx.push(i, (i + 1) % n, loops.length * n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** A flat face looking down at the desk, filled from an outline and holes given as [x, z]. */
function deskFace(outline, holes, y, slope, uv) {
  const v2 = (pts) => pts.map(([x, z]) => new THREE.Vector2(x, z));
  const contour = v2(outline), cut = holes.map(v2);
  const all = [contour, ...cut].flat();
  const tris = THREE.ShapeUtils.triangulateShape(contour, cut);
  const pos = [], nor = [], uvs = [];
  const len = Math.hypot(1, slope);
  for (const p of all) {
    pos.push(p.x, y(p.y), p.y);
    nor.push(0, -1 / len, slope / len);
    if (uv) uvs.push(...uv(p.x, p.y));
  }
  const idx = [];
  for (const [a, b, c] of tris) {
    // keep every triangle facing down
    const cross = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[b].y - all[a].y) * (all[c].x - all[a].x);
    if (cross > 0) idx.push(a, b, c); else idx.push(a, c, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/**
 * Bottom case, weight and feet.
 * @param spec      see `base` in the Pangea's design (caseShapes.js)
 * @param outline   { x0, x1, z0, z1, radius } the case's outer footprint
 * @param deck      { angle, topY, deskY(z), underY(z), sideStations(zBack, zFront) }
 * @param materials bottomCase, insideCase (its rim and pocket), weightFace, weightEdge, rubber
 */
export function buildScoopedBase(spec, outline, deck, materials) {
  const group = new THREE.Group();
  const add = (geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const front = outline.z1, depth = outline.z1 - outline.z0;
  const { deskY, underY, angle } = deck;
  const slope = Math.tan(angle); // the desk falls away from the deck towards the back
  const flat = underY(outline.z0); // the slab's underside
  const cove = backCove(spec, angle, (inset) => flat - deskY(outline.z0 + inset));

  // One loop around the case. Insets are constant along the front and back and may vary along
  // the sides; `backY` is the height along the back, blended into the side's round the corner.
  const loop = ({ side, back, frontInset, rBack, rFront, y, backY }) => {
    const zB = outline.z0 + back, zF = front - frontInset;
    const sideAt = (z) => side(front - z);
    const half = []; // the right back corner, from the side round to the back edge
    const s0 = sideAt(zB + rBack), sc = sideAt(zB);
    for (let i = 0; i < CORNER; i++) {
      // a quarter circle, sheared where the side leans in
      const a = (i / (CORNER - 1)) * (Math.PI / 2);
      const across = 1 - Math.cos(a), along = 1 - Math.sin(a);
      const inset = s0 + (sc - s0) * Math.sin(a) + rBack * across;
      const x = outline.x1 - inset, z = zB + rBack * along;
      const t = i / (CORNER - 1), k = t * t * (3 - 2 * t);
      half.push([x, y(z) + (backY - y(z)) * k, z]);
    }
    const pts = [...half];
    const mirror = ([x, py, z]) => [outline.x0 + outline.x1 - x, py, z];
    const xe = half[CORNER - 1][0], xm = mirror(half[CORNER - 1])[0];
    for (let i = 1; i <= BACK; i++) pts.push([xe + (xm - xe) * (i / (BACK + 1)), backY, zB]);
    for (let i = CORNER - 1; i >= 0; i--) pts.push(mirror(half[i]));
    const zs = deck.sideStations(zB + rBack, zF - rFront);
    const sidePts = zs.map((z) => [outline.x1 - sideAt(z), y(z), z]);
    pts.push(...sidePts.map(mirror));
    const fc = [];
    for (let i = 0; i < CORNER; i++) {
      const a = (i / (CORNER - 1)) * (Math.PI / 2);
      const z = zF - rFront + rFront * Math.sin(a);
      fc.push([outline.x1 - sideAt(zF - rFront) - rFront * (1 - Math.cos(a)), y(z), z]);
    }
    pts.push(...fc.map(mirror));
    const fe = fc[CORNER - 1], fm = mirror(fe);
    for (let i = 1; i <= BACK; i++) pts.push([fm[0] + (fe[0] - fm[0]) * (i / (BACK + 1)), y(zF), zF]);
    pts.push(...fc.reverse());
    pts.push(...sidePts.reverse());
    return pts;
  };
  const evenLoop = (inset, y) => loop({
    side: () => inset, back: inset, frontInset: inset, y, backY: y(outline.z0 + inset),
    rBack: Math.max(0.6, outline.radius - inset), rFront: Math.max(0.6, outline.radius - inset),
  });

  // How far the belly hangs below the slab along the side, and the cove's section there: a
  // quarter circle that ends upright on the base, so the base's edge runs in as it deepens.
  const flatEnd = front - (outline.z0 + cove.end.inset);
  const drop = (d) => Math.max(0, underY(front - d) - deskY(front - Math.min(d, flatEnd)));
  const sideInset = (d, h) => {
    const R = drop(d) + 0.25;
    return spec.lipMm + Math.sqrt(Math.max(0, R * R - (R - h) ** 2));
  };
  // the edge's chamfer fades out towards the back, where the edge is round already
  const chamfer = (d) => Math.min(spec.chamferMm, drop(d) / 2) * THREE.MathUtils.clamp((flatEnd - d) / 8, 0, 1);

  // The case is a tray: a wide rim round a pocket that holds the plate, PCB and foam
  const rimY = flat + spec.rimMm, wall = spec.wallMm;
  const pocket = wall + spec.rimWidthMm, floorY = rimY - spec.pocketMm;
  const inner = [
    evenLoop(pocket + 5, () => floorY),
    evenLoop(pocket, () => floorY),
    evenLoop(pocket, () => rimY),
    evenLoop(wall + 0.3, () => rimY),
  ];
  add(toCreasedNormals(skin(inner, { capTop: true }), THREE.MathUtils.degToRad(28)), materials.insideCase);
  const loops = [
    inner[3],
    evenLoop(wall, () => rimY - 0.3),
    evenLoop(wall, (z) => underY(z) + 0.1),
    evenLoop(wall + 0.1, underY),
  ];
  const lipRadius = outline.radius - spec.lipMm;
  const end = cove.end;
  for (const p of cove.pts) {
    const share = Math.min(1, p.drop / end.drop);
    const h = (d) => share * (drop(d) - chamfer(d));
    loops.push(loop({
      side: (d) => sideInset(d, h(d)),
      back: p.inset,
      frontInset: spec.lipMm,
      rBack: p.corner,
      rFront: lipRadius,
      y: (z) => underY(z) - h(front - z),
      backY: flat - p.drop,
    }));
  }
  // the base's own edge: a fine chamfer along the sides, already round at the back
  const edge = loop({
    side: (d) => sideInset(d, drop(d)) + chamfer(d),
    back: end.inset,
    frontInset: spec.lipMm,
    rBack: end.corner,
    rFront: lipRadius,
    y: deskY,
    backY: flat - end.drop,
  });
  loops.push(edge);
  // tuck the skin a little way behind the base, so no light shows through the seam
  const mid = [(outline.x0 + outline.x1) / 2, (outline.z0 + front) / 2];
  loops.push(edge.map(([x, , z]) => {
    const px = x - Math.sign(x - mid[0]), pz = z - Math.sign(z - mid[1]);
    return [px, deskY(pz) + 0.03, pz];
  }));
  add(toCreasedNormals(skin(loops), THREE.MathUtils.degToRad(28)), materials.bottomCase);

  // Base, with the weight's window: a chamfered edge and walls down to a floor behind the weight
  const w = spec.weight;
  const cx = (outline.x0 + outline.x1) / 2;
  const wx0 = cx - w.widthMm / 2, wx1 = cx + w.widthMm / 2;
  const wz1 = front - w.fromFrontMm, wz0 = wz1 - w.depthMm;
  const rect = (grow, r) => rectLoop(wx0 - grow, wz0 - grow, wx1 + grow, wz1 + grow, r).map((p) => [p.x, p.y]);
  const at = (pts, up) => pts.map(([x, z]) => [x, deskY(z) + up, z]);
  const g = w.gapMm, bev = 0.3;
  const windowEdge = rect(g + bev, w.radiusMm + g + bev);
  add(deskFace(edge.map(([x, , z]) => [x, z]), [windowEdge], deskY, slope), materials.bottomCase);
  // loops run the other way round from the case's, so listed from the desk up they face inwards
  const hole = rect(g, w.radiusMm + g);
  add(toCreasedNormals(skin([at(hole, 4), at(hole, bev), at(windowEdge, 0)]), 0.5), materials.bottomCase);
  add(deskFace(hole, [], (z) => deskY(z) + 4, slope), materials.bottomCase);

  // The weight: a wedge, thin at the front, whose lower face lies parallel to the desk
  const face = rect(-bev, Math.max(0.3, w.radiusMm - bev)), body = rect(0, w.radiusMm);
  const top = deskY(wz1) + w.recessMm + w.frontMm; // parallel to the deck
  const uv = (x, z) => [(wx1 - x) / w.widthMm, (wz1 - z) / w.depthMm]; // seen from below, back edge up
  add(deskFace(face, [], (z) => deskY(z) + w.recessMm, slope, uv), materials.weightFace);
  add(toCreasedNormals(skin([
    body.map(([x, z]) => [x, top, z]), at(body, w.recessMm + bev), at(face, w.recessMm),
  ].map((l) => l.reverse()), { capTop: true }), 0.5), materials.weightEdge);

  // Rubber pads, long with round ends, flat on the desk
  for (const foot of spec.feet) {
    const L = foot.lengthMm / 2, W = foot.widthMm / 2, h = spec.feetHeightMm;
    const pad = new THREE.ExtrudeGeometry(roundedRect(new THREE.Shape(), -L, -W, L, W, W * 0.98), { depth: h + 0.4, bevelEnabled: false, curveSegments: 10 });
    pad.rotateX(Math.PI / 2); // shape XY -> XZ, extruded down
    const z = foot.fromBackMm !== undefined ? outline.z0 + foot.fromBackMm : front - foot.fromFrontMm;
    for (const x of [outline.x0 + foot.fromSideMm, outline.x1 - foot.fromSideMm]) {
      const m = add(pad, materials.rubber);
      m.rotation.x = -angle;
      m.position.set(x, deskY(z) + 0.4, z);
    }
  }
  return group;
}
