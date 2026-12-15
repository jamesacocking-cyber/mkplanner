import * as THREE from 'three';

// Stylised case model.
//
// The board is built in a "deck" frame that is tilted by the typing angle: x right,
// y up out of the top surface, z towards the typist. The deck's y = 0 is the top of the
// bezel. Key windows are cut through the bezel; the plate sits inside them.

export const BEZEL_DEPTH = 8;      // mm from bezel top down to the plate
export const CAP_BOTTOM_Y = -1.2;  // keycap bottoms, relative to bezel top (unpressed switch)

function roundedRectShape(x0, z0, x1, z1, r) {
  const s = new THREE.Shape();
  // Shape is drawn in the XY plane; we map shape-y to -z when rotating into place.
  s.moveTo(x0 + r, z0);
  s.lineTo(x1 - r, z0);
  s.quadraticCurveTo(x1, z0, x1, z0 + r);
  s.lineTo(x1, z1 - r);
  s.quadraticCurveTo(x1, z1, x1 - r, z1);
  s.lineTo(x0 + r, z1);
  s.quadraticCurveTo(x0, z1, x0, z1 - r);
  s.lineTo(x0, z0 + r);
  s.quadraticCurveTo(x0, z0, x0 + r, z0);
  return s;
}

function rectPath(x0, z0, x1, z1, r) {
  const p = new THREE.Path();
  p.moveTo(x0 + r, z0);
  p.lineTo(x1 - r, z0);
  p.quadraticCurveTo(x1, z0, x1, z0 + r);
  p.lineTo(x1, z1 - r);
  p.quadraticCurveTo(x1, z1, x1 - r, z1);
  p.lineTo(x0 + r, z1);
  p.quadraticCurveTo(x0, z1, x0, z1 - r);
  p.lineTo(x0, z0 + r);
  p.quadraticCurveTo(x0, z0, x0 + r, z0);
  return p;
}

/** A box whose top and bottom follow functions of deck z (in deck coordinates). */
function slab(x0, x1, z0, z1, topY, bottomY, material) {
  const g = new THREE.BoxGeometry(x1 - x0, 1, z1 - z0);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    pos.setY(i, pos.getY(i) > 0 ? topY(z) : bottomY(z));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * Build the case.
 * @param bounds {x0,x1,z0,z1} outer footprint in deck mm
 * @param windows [{x0,x1,z0,z1}] key windows in deck mm
 * @param style  { bezel, upper, lower, plate, ring? } materials; split = world height of the
 *               parting line between upper and lower case (null = one piece)
 * @param deck   helper with deckYForWorldY(worldY, z)
 */
export function buildCase(bounds, windows, style, deck) {
  const group = new THREE.Group();
  const { x0, x1, z0, z1 } = bounds;
  const W = x1 - x0, D = z1 - z0;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

  // Bezel with window holes. Extrude along +z of the shape, then rotate so it goes down.
  const bv = 0.6; // bevel grows the outline, so draw it that much smaller
  const shape = roundedRectShape(x0 + bv, z0 + bv, x1 - bv, z1 - bv, 2);
  for (const w of windows) shape.holes.push(rectPath(w.x0, w.z0, w.x1, w.z1, 1));
  const bezelGeo = new THREE.ExtrudeGeometry(shape, { depth: BEZEL_DEPTH, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 3, curveSegments: 6 });
  // Shape XY -> deck XZ, extrusion +z -> deck -y
  bezelGeo.rotateX(Math.PI / 2);
  const bezel = new THREE.Mesh(bezelGeo, style.bezel);
  bezel.position.y = -0.6; // keep the bevel's top at y = 0
  bezel.castShadow = true;
  bezel.receiveShadow = true;
  group.add(bezel);

  // Plate inside the windows
  for (const w of windows) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(w.x1 - w.x0, 1.5, w.z1 - w.z0), style.plate);
    plate.position.set((w.x0 + w.x1) / 2, -BEZEL_DEPTH + 0.75, (w.z0 + w.z1) / 2);
    plate.receiveShadow = true;
    group.add(plate);
  }

  // Body below the bezel down to the desk
  const inset = 0.3;
  const bx0 = x0 + inset, bx1 = x1 - inset, bz0 = z0 + inset, bz1 = z1 - inset;
  const bodyTop = () => -BEZEL_DEPTH - 0.6;
  const desk = (z) => deck.deckYForWorldY(0, z);
  if (style.split != null) {
    const parting = (z) => deck.deckYForWorldY(style.split, z);
    group.add(slab(bx0, bx1, bz0, bz1, bodyTop, parting, style.upper));
    group.add(slab(bx0, bx1, bz0, bz1, parting, desk, style.lower));
  } else {
    group.add(slab(bx0, bx1, bz0, bz1, bodyTop, desk, style.upper));
  }
  return group;
}

