import * as THREE from 'three';
import { flakeUVs } from './flake.js';

// The USB-C port in the back of a case: a pocket cut into the case where there isn't one
// already, a slot in the pocket's floor, and the socket behind the slot.
//
// Deck frame (see case.js): the port faces the back, towards -z. The case's `usb` design gives
//   fromBackMm  how far in from the case's back edge the slot is
//   x           where it is along the back; in the middle without it
//   y           the slot's height, from the plate's top face
//   pocket      { widthMm, heightMm, radiusMm, material }: room for the plug's shell, centred on
//               the slot, or its middle `upMm` above it. Without one the case's own model already
//               has the opening.

const SLOT = { w: 9.2, h: 3.6 };
const SHELL = { w: 8.94, h: 3.2, wall: 0.25, depth: 6.8 }; // the socket's metal sleeve
const GAP = 0.3; // between a plug's shell and the case

export const roundedRect = (w, h, r) => {
  const [x, y] = [w / 2, h / 2];
  const s = new THREE.Shape();
  s.moveTo(x - r, -y);
  s.absarc(x - r, r - y, r, -Math.PI / 2, 0);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.absarc(r - x, y - r, r, Math.PI / 2, Math.PI);
  s.absarc(r - x, r - y, r, Math.PI, 1.5 * Math.PI);
  s.closePath();
  return s;
};
const loopOf = (shape) => {
  const pts = shape.getPoints(8);
  return pts.filter((p, i) => p.distanceTo(pts[(i + 1) % pts.length]) > 1e-4);
};

/**
 * Cut a pocket into a surface: whatever of it lies behind `floorZ` and inside `loop` goes. New
 * points appear only on the pocket's own edge, so no hairline gaps open beside it.
 * @param loop convex outline, anticlockwise, as Vector2s in x and y
 * @returns the surface that is left, and the pocket's walls, from the cut edge in to floorZ
 */
function cutPocket(geometry, loop, floorZ) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  const names = Object.keys(src.attributes);
  const attrs = names.map((n) => src.attributes[n]);
  const position = src.attributes.position;
  const kept = attrs.map(() => []);
  const walls = [], wallNormals = [];
  const box = new THREE.Box2().setFromPoints(loop);
  const cross = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

  for (let i = 0; i < position.count; i += 3) {
    let corners = [i, i + 1, i + 2];
    const weigh = (weights) => attrs.forEach((at, n) => { // a point of the triangle, by its corners' shares
      for (let k = 0; k < at.itemSize; k++) kept[n].push(corners.reduce((sum, c, j) => sum + weights[j] * at.getComponent(c, k), 0));
    });
    const keepAll = () => {
      corners = [i, i + 1, i + 2];
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(weigh);
    };
    let tri = corners.map((c) => new THREE.Vector2(position.getX(c), position.getY(c)));
    const area = cross(...tri);
    const inFront = corners.every((c) => position.getZ(c) >= floorZ);
    if (inFront || Math.abs(area) < 1e-6 || !new THREE.Box2().setFromPoints(tri).intersectsBox(box)) { keepAll(); continue; }
    const turned = area < 0; // work anticlockwise, and turn the results back
    if (turned) { corners = [corners[0], corners[2], corners[1]]; tri = [tri[0], tri[2], tri[1]]; }

    // the part of the outline inside the triangle
    let cut = loop;
    tri.forEach((a, e) => {
      const b = tri[(e + 1) % 3], out = [];
      cut.forEach((p, k) => {
        const q = cut[(k + 1) % cut.length], dp = cross(a, b, p), dq = cross(a, b, q);
        if (dp >= 0) out.push(p);
        if (dp * dq < 0) out.push(p.clone().lerp(q, dp / (dp - dq)));
      });
      cut = out;
    });
    cut = cut.filter((p, k) => p.distanceTo(cut[(k + 1) % cut.length]) > 1e-6);
    if (cut.length < 3) { keepAll(); continue; }

    const share = (p) => [cross(tri[1], tri[2], p), cross(tri[2], tri[0], p), cross(tri[0], tri[1], p)].map((v) => v / Math.abs(area));
    const add = (contour, holes = []) => {
      const all = [contour, ...holes].flat();
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
        const flip = (cross(all[a], all[b], all[c]) < 0) !== turned;
        for (const k of flip ? [a, c, b] : [a, b, c]) weigh(share(all[k]));
      }
    };
    // which of the triangle's edges a point is on, and how far round the triangle it is
    const onEdge = (p, e) => Math.abs(cross(tri[e], tri[(e + 1) % 3], p)) < 1e-6 * tri[e].distanceTo(tri[(e + 1) % 3]);
    const round = (p) => {
      const e = [0, 1, 2].find((k) => onEdge(p, k));
      return e === undefined ? null : (e + p.distanceTo(tri[e]) / tri[e].distanceTo(tri[(e + 1) % 3])) % 3;
    };
    const n = cut.length;
    const isCut = cut.map((p, k) => ![0, 1, 2].some((e) => onEdge(p, e) && onEdge(cut[(k + 1) % n], e)));
    const start = cut.findIndex((p, k) => isCut[k] && round(p) !== null);
    if (start < 0) {
      if (isCut[0]) add(tri, [cut]); // all of the outline is inside this triangle
    } else {
      // each stretch of the outline, with the triangle's corners beyond it, is a piece to keep
      let chain = [];
      for (let s = 0; s < n; s++) {
        const k = (start + s) % n, q = cut[(k + 1) % n];
        if (!isCut[k]) continue;
        if (!chain.length) chain.push(cut[k]);
        chain.push(q);
        const to = round(q);
        if (to === null) continue;
        const from = round(chain[0]), span = (to - from + 3) % 3 || 3;
        const beyond = [0, 1, 2].map((c) => [(c - from + 3) % 3, tri[c]]).filter(([d]) => d > 1e-9 && d < span - 1e-9);
        add([...chain.reverse(), ...beyond.sort((x, y) => x[0] - y[0]).map(([, p]) => p)]);
        chain = [];
      }
    }
    const depth = (p) => share(p).reduce((sum, w, j) => sum + w * position.getZ(corners[j]), 0);
    cut.forEach((p, k) => {
      if (!isCut[k]) return;
      const q = cut[(k + 1) % n], len = p.distanceTo(q);
      const [a, b] = [[p.x, p.y, depth(p)], [q.x, q.y, depth(q)]];
      const [a1, b1] = [[p.x, p.y, floorZ], [q.x, q.y, floorZ]];
      walls.push(...[a, a1, b1, a, b1, b].flat());
      for (let v = 0; v < 6; v++) wallNormals.push((p.y - q.y) / len, (q.x - p.x) / len, 0);
    });
  }
  const make = (parts) => {
    const g = new THREE.BufferGeometry();
    for (const [name, array, size] of parts) g.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
    g.setIndex([...Array(g.attributes.position.count).keys()]);
    return g;
  };
  return {
    rest: make(names.map((name, k) => [name, kept[k], attrs[k].itemSize])),
    walls: make([['position', walls, 3], ['normal', wallNormals, 3]]),
  };
}

/**
 * Cut a pocket into the parts of a case that are made of `material` (see cutPocket), and give it
 * walls. `shape` is its outline, `at` where that shape's middle is on the case's back.
 */
export function cutCase(caseObj, material, shape, at, floorZ, wallMaterial) {
  const loop = loopOf(shape).map((p) => new THREE.Vector2(p.x + at.x, p.y + at.y));
  const meshes = [];
  caseObj.traverse((o) => { if (o.isMesh && o.material === material && !o.position.lengthSq()) meshes.push(o); });
  for (const m of meshes) {
    const { rest, walls } = cutPocket(m.geometry, loop, floorZ);
    if (!walls.attributes.position.count) continue;
    m.geometry.dispose();
    m.geometry = rest;
    const w = new THREE.Mesh(wallMaterial.userData.flakes ? flakeUVs(walls) : walls, wallMaterial);
    w.receiveShadow = true;
    caseObj.add(w);
  }
}
/** Little of the room's light reaches into a pocket, which the live view doesn't know */
export function shadedPocket(material) {
  const shaded = material.clone();
  shaded.color.multiplyScalar(0.6);
  return shaded;
}

/**
 * Add the port to a case. Returns an empty object standing where a plug's shell comes to rest,
 * its z axis along the cable, away from the keyboard.
 * @param caseObj the case, in the deck frame
 * @param spec    the case's `usb` design
 * @param backZ   the case's back edge
 */
export function addUsbPort(caseObj, spec, backZ, materials) {
  const group = new THREE.Group();
  group.name = 'usb-port';
  group.position.set(spec.x ?? 0, spec.y, backZ + spec.fromBackMm);
  group.rotation.y = Math.PI; // from here on z runs out of the case
  const add = (geometry, material, z = 0, y = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(0, y, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const { pocket } = spec;
  if (pocket) {
    const material = materials[pocket.material];
    const shaded = shadedPocket(material);
    const shape = roundedRect(pocket.widthMm, pocket.heightMm, pocket.radiusMm);
    const up = pocket.upMm ?? 0;
    cutCase(caseObj, material, shape, { x: group.position.x, y: spec.y + up }, group.position.z, shaded);
    const slot = loopOf(roundedRect(SLOT.w, SLOT.h, SLOT.h / 2 - 0.01)).map((p) => p.setY(p.y - up));
    shape.holes.push(new THREE.Path(slot.reverse()));
    const floor = new THREE.ShapeGeometry(shape, 8);
    add(material.userData.flakes ? flakeUVs(floor) : floor, shaded, 0, up);
  }

  // The socket: a steel sleeve with a black tongue in it
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xb9bbbe, metalness: 1, roughness: 0.32 });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.6 });
  const sleeve = roundedRect(SHELL.w, SHELL.h, SHELL.h / 2 - 0.01);
  const bore = [SHELL.w - 2 * SHELL.wall, SHELL.h - 2 * SHELL.wall];
  sleeve.holes.push(new THREE.Path(loopOf(roundedRect(...bore, bore[1] / 2 - 0.01)).reverse()));
  const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
  add(extrude(sleeve, SHELL.depth), steel, -SHELL.depth - 0.4);
  add(extrude(roundedRect(SLOT.w + 1.4, SLOT.h + 1.4, 1), 0.5), black, -SHELL.depth - 0.9);
  add(extrude(roundedRect(6.7, 0.7, 0.2), SHELL.depth - 1), black, -SHELL.depth - 0.4);

  const seat = new THREE.Object3D();
  seat.name = 'usb-seat';
  seat.position.z = GAP;
  group.add(seat);
  caseObj.add(group);
  return seat;
}
