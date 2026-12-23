import * as THREE from 'three';
import { flatPart, traceOutline, grow } from './flatParts.js';

// What sits under the keycaps, for a case you can see into: the switch plate with a switch
// for every key, stabilisers under the long ones, and the PCB. Simple shapes, but true to
// size, so that through frosted walls the switches show as a row of dark blocks standing on
// the plate, with gaps between them.
//
// Deck frame (see case.js): heights are from the plate's top face, in mm.

const PLATE_MM = 1.5;
const PCB = { top: -5, bottom: -6.6 };

// An MX switch from the top down: [height, half width, half depth]. The top housing narrows
// upwards and ends just under the keycap; the lip rests on the plate; the bottom housing
// reaches down to the PCB.
const SWITCH = {
  top: [[6.6, 5.5, 4.9], [3.4, 6.9, 6.7], [1, 7.3, 7.3], [1, 7.8, 7.8], [0, 7.8, 7.8]],
  bottom: [[-1.4, 6.95, 6.95], [PCB.top, 6.5, 6.5]],
};
// A stabiliser's housing, standing on the PCB, and how far the pair sits from the key's centre
const STABILISER = [[4.4, 3.2, 6.2], [2.8, 3.6, 7.2], [PCB.top, 3.6, 7.2]];
const stabiliserReach = (units) => (units < 2 ? 0 : units < 3 ? 11.94 : ((units - 1) * 19.05) / 2);

// Rectangular blocks that change size with height, merged into one mesh
class Blocks {
  pos = [];
  nor = [];

  add(levels, x, z, turned = false) {
    const ring = ([y, a, b]) => {
      const [w, d] = turned ? [b, a] : [a, b];
      return [[x - w, y, z + d], [x + w, y, z + d], [x + w, y, z - d], [x - w, y, z - d]];
    };
    const rings = levels.map(ring);
    this.#face(...rings[0]);
    for (let i = 1; i < rings.length; i++) {
      const [up, low] = [rings[i - 1], rings[i]];
      for (let k = 0; k < 4; k++) this.#face(low[k], low[(k + 1) % 4], up[(k + 1) % 4], up[k]);
    }
    this.#face(...rings[rings.length - 1].reverse());
  }

  // corners anticlockwise as seen from outside
  #face(a, b, c, d) {
    const u = c.map((v, i) => v - a[i]), w = d.map((v, i) => v - b[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n);
    for (const p of [a, b, c, a, c, d]) {
      this.pos.push(...p);
      this.nor.push(...n.map((v) => v / len));
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    return g;
  }
}

/**
 * @param keys      [{ x, z, w, h }] each key's centre in deck mm and its size in units
 * @param keyArea   { x0, x1, z0, z1 } the area all the keys cover, in deck mm
 * @param materials plate, switchTop, switchBottom
 */
export function buildInternals(keys, keyArea, materials) {
  const group = new THREE.Group();
  const add = (geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.receiveShadow = true;
    group.add(m);
  };
  const tops = new Blocks(), bottoms = new Blocks();
  for (const k of keys) {
    tops.add(SWITCH.top, k.x, k.z);
    bottoms.add(SWITCH.bottom, k.x, k.z);
    const tall = k.h > k.w;
    const reach = stabiliserReach(Math.max(k.w, k.h));
    if (reach) for (const s of [-reach, reach]) bottoms.add(STABILISER, k.x + (tall ? 0 : s), k.z + (tall ? s : 0), tall);
  }
  add(tops.geometry(), materials.switchTop);
  add(bottoms.geometry(), materials.switchBottom);
  add(flatPart(traceOutline([grow(keyArea, 0.5)]), { top: 0, bottom: -PLATE_MM, edge: 0.15, convex: 1.5 }), materials.plate);
  add(flatPart(traceOutline([grow(keyArea, -0.3)]), { ...PCB, edge: 0.1, convex: 1.5 }), materials.switchBottom);
  return group;
}
