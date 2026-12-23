import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, woodTextures, plasterTextures, weaveNormal, screenTexture, outlookTexture, printTexture, contactShadow } from './sceneTextures.js';

// Desk scenes and desk mats.
//
// 'studio' is the seamless photo backdrop. The office scenes are minimalist home offices
// built around the keyboard: a timber or painted desk, the wall behind it, a window on the
// left, a monitor that is switched on, a desk lamp and a few objects. Each suggests a
// lighting preset when picked, and the lamp, screen and window follow the lighting: see
// `fixture` and `outside` in lighting.js, and applyFixtures in app.js.
//
// Coordinates: millimetres, y up, the desk top at y = 0, the keyboard centred on the
// origin, the typist towards +z.

export const DESK = { width: 1600, depth: 760, thickness: 28, height: 740, front: 240 };
const WALL_Z = -DESK.depth + DESK.front - 40;
const WINDOW = { x: -1750, z0: -420, z1: 1250, y0: 130, y1: 1650 }; // opening in the left wall

export const scenes = {
  studio: { name: 'Studio backdrop', studio: true },
  oak: {
    name: 'Home office: light oak',
    lighting: 'daylight',
    desk: { wood: { base: '#d9bd94', grain: '#a17a4c', seed: 7, joints: true, plank: 84, contrast: 0.85 }, roughness: 0.5 },
    wall: '#ebe7e0',
    floor: { base: '#bfa585', grain: '#8a6a48' },
    monitor: { body: '#1d1e20', stand: '#c9cbce' },
    screen: { sky: ['#7fa6bf', '#c9dbe0', '#f3e6d2'], sun: '#fff6e0', hills: ['#a9bdbd', '#7f9c98', '#56786f', '#2f4f49'] },
    lamp: '#f0ece4',
    vase: { colour: '#efece6', stems: '#8a7a58', leaves: '#8d9a78' },
    print: ['#f4efe4', '#d98f5c', '#5f7a72'],
    books: ['#9ba895', '#d9cdb5'],
    notebook: '#5c6b5e',
    mouse: '#f1f0ed',
    mug: '#f1ede6',
  },
  walnut: {
    name: 'Home office: walnut and plaster',
    lighting: 'golden',
    desk: { wood: { base: '#80593d', grain: '#3f281a', seed: 3, plank: 152 }, roughness: 0.42 },
    wall: '#d5cdc2',
    floor: { base: '#8f7a64', grain: '#5c4733' },
    monitor: { body: '#18191a', stand: '#18191a' },
    screen: { sky: ['#3f4a6b', '#b77f79', '#f4c08a'], sun: '#ffe2b0', hills: ['#9c6a66', '#74494f', '#4a2f3d', '#241a29'] },
    lamp: '#1e1e1f',
    vase: { colour: '#b3644a', stems: '#a58a5f', leaves: '#c9ab78' },
    print: ['#efe6d6', '#b3644a', '#3a3a3c'],
    books: ['#38393c', '#e6dccb'],
    notebook: '#23211f',
    mouse: '#1c1c1e',
    mug: '#3a3a3c',
  },
  white: {
    name: 'Home office: white minimal',
    lighting: 'northWindow',
    desk: { colour: '#f1f0ed', roughness: 0.45 },
    wall: '#dfe1e2',
    floor: { base: '#c9c1b5', grain: '#a0958a' },
    monitor: { body: '#d9dadc', stand: '#d9dadc' },
    screen: { sky: ['#b9c4cf', '#dde3e8', '#f4f3f0'], sun: '#ffffff', hills: ['#c3cad0', '#9ea9b3', '#76838f', '#4c5863'] },
    lamp: '#f3f3f1',
    vase: { colour: '#262627', stems: '#7d7458', leaves: '#6f8169' },
    print: ['#fafaf8', '#202022', '#b9bec3'],
    books: ['#1f1f21', '#f4f3ef'],
    notebook: '#c9c4ba',
    mouse: '#f5f5f4',
    mug: '#202022',
  },
  evening: {
    name: 'Home office: evening, dark oak',
    lighting: 'lamp',
    desk: { wood: { base: '#5a4433', grain: '#291b12', seed: 11, plank: 126 }, roughness: 0.46 },
    wall: '#8f8c86',
    floor: { base: '#4a3d33', grain: '#2a201a' },
    monitor: { body: '#131415', stand: '#2a2b2d' },
    screen: { sky: ['#141b33', '#33406a', '#8a6a86'], sun: '#ffd9c0', hills: ['#4b4a72', '#33365a', '#1f233f', '#101426'] },
    lamp: '#26272a',
    vase: { colour: '#2a2a2c', stems: '#8a734f', leaves: '#a58a62' },
    print: ['#d9cfbf', '#8e5236', '#2b2d33'],
    books: ['#8e5236', '#1d1d1f'],
    notebook: '#3b2a22',
    mouse: '#1b1b1d',
    mug: '#8a8178',
  },
};
export const DEFAULT_SCENE = 'studio';

// 900 x 450 mm, 4 mm thick, matte cloth top with a stitched edge
export const DESKMAT = { width: 900, depth: 450, thickness: 4, radius: 10, offsetX: 90, offsetZ: -10 };
export const deskmats = {
  none: { name: 'No desk mat' },
  pink: { name: 'Pastel pink', colour: '#f3c6cf', group: 'Pastels' },
  peach: { name: 'Peach', colour: '#f7d2b8', group: 'Pastels' },
  butter: { name: 'Butter yellow', colour: '#f2e3a6', group: 'Pastels' },
  mint: { name: 'Mint', colour: '#c2e5d1', group: 'Pastels' },
  blue: { name: 'Baby blue', colour: '#bcd5ec', group: 'Pastels' },
  lavender: { name: 'Lavender', colour: '#d6cbea', group: 'Pastels' },
  lightGrey: { name: 'Light grey', colour: '#c6c6c4', group: 'Corporate' },
  greige: { name: 'Greige', colour: '#bfb7aa', group: 'Corporate' },
  taupe: { name: 'Taupe', colour: '#8f8478', group: 'Corporate' },
  slate: { name: 'Slate grey', colour: '#6d757d', group: 'Corporate' },
  steel: { name: 'Steel blue', colour: '#5b7085', group: 'Corporate' },
  navy: { name: 'Navy', colour: '#26344a', group: 'Corporate' },
  forest: { name: 'Deep green', colour: '#2f4238', group: 'Corporate' },
  charcoal: { name: 'Charcoal', colour: '#3a3c40', group: 'Corporate' },
  black: { name: 'Black', colour: '#1c1d1f', group: 'Corporate' },
};

// ---------------------------------------------------------------- helpers
const matte = (color, roughness = 0.9) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0 });

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = shadowed(new THREE.Mesh(geo, mat));
  m.position.set(x, y, z);
  return m;
};

/** Extruded shapes carry their UVs in millimetres: scale a texture of mmW x mmH to match. */
function inMillimetres(textures, mmW, mmH) {
  for (const t of Object.values(textures)) {
    t.repeat.set(1 / mmW, 1 / mmH);
    t.offset.set(0.5, 0.5);
  }
  return textures;
}
function roundedRect(shape, x0, y0, x1, y1, r) {
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x1 - r, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r);
  shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0 + r, y1);
  shape.quadraticCurveTo(x0, y1, x0, y1 - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);
  return shape;
}

/** A flat slab from a 2D shape, lying on y = 0 and extruded up by `height`. */
function slab(shape, height, bevel = 0) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

// ---------------------------------------------------------------- scene objects
// Materials that give off light carry userData.glow, a name app.js looks up in the lighting:
// 'screen' (monitor), 'lamp' (bulb) or 'outside' (the view from the window).
function buildMonitor(spec, screen) {
  const g = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: spec.body, roughness: 0.55, metalness: 0.1 });
  const stand = new THREE.MeshPhysicalMaterial({ color: spec.stand, roughness: 0.38, metalness: 0.75 });
  const picture = new THREE.MeshPhysicalMaterial({
    color: 0x050506, roughness: 0.32, emissive: 0xffffff, emissiveMap: screenTexture(screen), emissiveIntensity: 0,
  });
  picture.userData.glow = 'screen';
  // 27" 16:9 panel with thin bezels, tilted back 5 degrees
  const panel = new THREE.Group();
  const shell = new THREE.ExtrudeGeometry(roundedRect(new THREE.Shape(), -306, -180, 306, 180, 7), { depth: 9, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 3, curveSegments: 8 });
  panel.add(mesh(shell, body, 0, 0, -6));
  const display = new THREE.Mesh(new THREE.PlaneGeometry(600, 346), picture);
  display.position.set(0, 3, 4.7);
  panel.add(display);
  const back = new THREE.ExtrudeGeometry(roundedRect(new THREE.Shape(), -150, -100, 150, 100, 24), { depth: 18, bevelEnabled: true, bevelThickness: 5, bevelSize: 5, bevelSegments: 3, curveSegments: 8 });
  const housing = mesh(back, body, 0, -10, -28);
  // kept out of the shadow map: it sits inside the panel's shadow, where its outline would show
  // as thin lines of leaked light
  housing.castShadow = housing.receiveShadow = false;
  panel.add(housing);
  panel.position.set(0, 120 + 181, 0);
  panel.rotation.x = THREE.MathUtils.degToRad(-5);
  g.add(panel);
  g.add(mesh(slab(roundedRect(new THREE.Shape(), -30, -9, 30, 9, 8), 300), stand, 0, 0, -44));
  g.add(mesh(slab(roundedRect(new THREE.Shape(), -115, -85, 115, 85, 14), 7, 1.5), stand, 0, 0, -30));
  const contact = contactShadow(230, 170, { spread: 34, strength: 0.42 });
  contact.position.z = -30;
  g.add(contact);
  g.position.set(0, 0, -400);
  return g;
}

/** Desk lamp: weighted base, thin post and arm, spun metal shade aimed at the keyboard. */
const LAMP = { base: [475, -330], head: new THREE.Vector3(275, 480, -95), aim: new THREE.Vector3(0, 0, 15) };
function buildLamp(colour) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.42, metalness: 0.15 });
  const shadeMat = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide });
  const bulb = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
  bulb.userData.glow = 'lamp';
  const [bx, bz] = LAMP.base;
  const foot = [[0, 0], [78, 0], [80, 2], [80, 11], [77, 14], [0, 15]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(mesh(new THREE.LatheGeometry(foot, 64), paint, bx, 0, bz));
  const rod = (a, b, r) => {
    const d = b.clone().sub(a);
    const m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 20), paint);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return m;
  };
  const elbow = new THREE.Vector3(bx, 560, bz);
  const axis = LAMP.aim.clone().sub(LAMP.head).normalize(); // the way the light points
  const neck = LAMP.head.clone().addScaledVector(axis, -52);
  g.add(rod(new THREE.Vector3(bx, 10, bz), elbow, 5), rod(elbow, neck, 4));
  g.add(mesh(new THREE.SphereGeometry(8.5, 24, 16), paint, elbow.x, elbow.y, elbow.z));
  const head = new THREE.Group();
  // profile along local -y (the light's direction)
  const shade = [[0, 58], [15, 57], [18, 52], [19, 30], [30, 18], [48, 0], [58, -22], [60, -24], [58.5, -24], [46, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  const hood = shadowed(new THREE.Mesh(new THREE.LatheGeometry(shade, 64), shadeMat));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(49, 48), bulb);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = -6;
  head.add(hood, disc);
  head.position.copy(LAMP.head);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), axis);
  g.add(head);
  const contact = contactShadow(160, 160, { spread: 26, strength: 0.5, round: true });
  contact.position.x = bx;
  contact.position.z = bz;
  g.add(contact);
  g.userData.shade = [hood, disc];
  return g;
}

/** Where a fixture's light starts and what it points at (see applyFixtures in app.js). */
export const fixtures = {
  lamp: { from: LAMP.head.clone().addScaledVector(LAMP.aim.clone().sub(LAMP.head).normalize(), 10), to: LAMP.aim, angle: 64, penumbra: 0.75, radius: 42, near: 110, far: 1700 },
  screen: { from: new THREE.Vector3(0, 300, -404), to: new THREE.Vector3(0, 0, 60), angle: 74, penumbra: 1, radius: 170, near: 110, far: 1700 },
};

function buildVase(spec, rand) {
  const g = new THREE.Group();
  const ceramic = new THREE.MeshPhysicalMaterial({ color: spec.colour, roughness: 0.62, side: THREE.DoubleSide });
  const outer = new THREE.SplineCurve([[38, 2], [46, 40], [47, 72], [40, 112], [26, 148], [18, 172], [17, 184], [19.5, 192]].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(48);
  const profile = [new THREE.Vector2(0, 0), new THREE.Vector2(35, 0), ...outer, new THREE.Vector2(18.5, 193.5), new THREE.Vector2(16.5, 192), new THREE.Vector2(13.5, 180), new THREE.Vector2(16, 150)];
  g.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 72), ceramic)));

  // branches: curved stems with opposite leaves, each folded a little along its midrib
  const leafShape = (len, wide) => {
    const geo = new THREE.PlaneGeometry(1, 1, 4, 8);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = p.getX(i) * 2, t = p.getY(i) + 0.5;
      const half = wide * 0.5 * Math.sin(Math.PI * t ** 0.8) ** 0.8;
      p.setXYZ(i, s * half || 0, t * len, Math.abs(s) * half * 0.32 - len * 0.28 * t * t);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const stems = [], leaves = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * Math.PI * 2 + rand() * 0.7, lean = 45 + rand() * 95, tall = 200 + rand() * 170;
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
    const at = (r, y) => out.clone().multiplyScalar(r).setY(y);
    const curve = new THREE.CatmullRomCurve3([at(-6, 60), at(9, 186), at(lean * 0.4, 186 + tall * 0.55), at(lean, 186 + tall)]);
    stems.push(new THREE.TubeGeometry(curve, 24, 1.1, 6));
    for (let k = 0; k < 9; k++) {
      const t = 0.46 + (k / 8) * 0.54;
      const pos = curve.getPoint(t), dir = curve.getTangent(t);
      for (const side of k === 8 ? [0] : [-1, 1]) {
        const size = (1.12 - 0.5 * t) * (0.85 + rand() * 0.3);
        const leaf = leafShape(52 * size, 19 * size);
        const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
        q.multiply(new THREE.Quaternion().setFromAxisAngle(up, k * 1.9 + rand() * 0.5));
        q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * (0.85 + rand() * 0.3)));
        leaf.applyMatrix4(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1)));
        leaves.push(leaf);
      }
    }
  }
  const leafMat = new THREE.MeshPhysicalMaterial({ color: spec.leaves, roughness: 0.72, side: THREE.DoubleSide });
  g.add(shadowed(new THREE.Mesh(mergeGeometries(stems), matte(spec.stems, 0.85))));
  g.add(shadowed(new THREE.Mesh(mergeGeometries(leaves), leafMat)));
  for (const part of [...stems, ...leaves]) part.dispose();
  g.add(contactShadow(76, 76, { spread: 24, strength: 0.55, round: true }));
  return g;
}

function buildBooks(colours, rand) {
  const g = new THREE.Group();
  const sizes = [[220, 28, 158], [196, 22, 142]];
  let y = 0;
  const pages = new THREE.MeshPhysicalMaterial({ color: 0xece6d9, roughness: 0.95 });
  sizes.forEach(([w, h, d], i) => {
    const cover = new THREE.MeshPhysicalMaterial({ color: colours[i % colours.length], roughness: 0.78, sheen: 0.25, sheenRoughness: 0.7 });
    // hard covers, a rounded spine along the front edge, and the page block set back inside
    const book = new THREE.Group();
    const board = 2.2;
    for (const yy of [0, h - board]) book.add(mesh(slab(roundedRect(new THREE.Shape(), -w / 2, -d / 2, w / 2, d / 2, 1.5), board, 0.5), cover, 0, yy, 0));
    const arc = new THREE.Shape();
    arc.moveTo(0, 0);
    arc.quadraticCurveTo(7, h / 2, 0, h);
    arc.lineTo(-2, h);
    arc.quadraticCurveTo(4.6, h / 2, -2, 0);
    const spine = new THREE.ExtrudeGeometry(arc, { depth: w, bevelEnabled: false, curveSegments: 12 });
    spine.rotateY(-Math.PI / 2);
    book.add(mesh(spine, cover, w / 2, 0, d / 2));
    book.add(mesh(new THREE.BoxGeometry(w - 7, h - 2 * board, d - 4), pages, 0, h / 2, 0));
    book.position.set((rand() - 0.5) * 10, y, (rand() - 0.5) * 10);
    book.rotation.y = (rand() - 0.5) * 0.25;
    g.add(book);
    y += h;
  });
  g.add(contactShadow(218, 156, { spread: 26, strength: 0.55 }));
  return g;
}

function buildNotebook(colour) {
  const g = new THREE.Group();
  const cover = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.66 });
  const paper = new THREE.MeshPhysicalMaterial({ color: 0xeee8dc, roughness: 0.95 });
  g.add(mesh(slab(roundedRect(new THREE.Shape(), -70, -103, 70, 103, 5), 8), paper, 0, 1.5, 0));
  for (const y of [0, 9]) g.add(mesh(slab(roundedRect(new THREE.Shape(), -72, -105, 72, 105, 7), 1.8, 0.5), cover, 0, y, 0));
  g.add(mesh(new THREE.BoxGeometry(5, 0.5, 210), cover, 56, 11, 0)); // elastic band
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x2a2b2e, roughness: 0.32, metalness: 0.7 });
  const pen = new THREE.Group();
  const barrel = [[0, -70], [1, -70], [3.9, -58], [4.2, -50], [4.2, 60], [3.6, 66], [0, 67]].map(([r, y]) => new THREE.Vector2(r, y));
  pen.add(mesh(new THREE.LatheGeometry(barrel, 28), metal));
  pen.add(mesh(new THREE.BoxGeometry(2.2, 38, 1), metal, 0, 44, 5.4));
  pen.rotation.set(Math.PI / 2, 0, 0.35);
  pen.position.set(-14, 15.2, 4);
  g.add(pen);
  g.add(contactShadow(142, 208, { spread: 16, strength: 0.5 }));
  return g;
}

function buildMouse(colour) {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.48 });
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x18181a, roughness: 0.7 });
  const geo = new THREE.SphereGeometry(1, 64, 40);
  const p = geo.attributes.position;
  const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const waist = 1 - 0.09 * Math.exp(-(((z - 0.05) / 0.35) ** 2)); // slimmer where the thumb rests
    p.setXYZ(i, 31.5 * pow(x, 0.82) * waist, y > 0 ? 3 + 35 * y ** 0.88 * (1 + 0.1 * z) : 3 * (1 + y), 61 * pow(z, 0.86));
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, shell));
  const slot = mesh(new THREE.SphereGeometry(1, 24, 16), dark, 0, 26, -36);
  slot.scale.set(4.2, 3.6, 13);
  g.add(slot);
  const wheel = mesh(new THREE.CylinderGeometry(9, 9, 5.4, 32), dark, 0, 21, -36);
  wheel.rotation.z = Math.PI / 2;
  g.add(wheel);
  g.add(contactShadow(50, 108, { spread: 14, strength: 0.6 }));
  g.name = 'mouse';
  return g;
}

function buildMug(colour) {
  const g = new THREE.Group();
  const glaze = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.15 });
  const profile = [[0, 0], [35, 0], [38, 1.5], [40, 6], [40.5, 90], [40, 93], [38.6, 94.2], [37, 93], [36.2, 90], [35.5, 10], [33, 7], [0, 6]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 72), glaze)));
  const curve = new THREE.CatmullRomCurve3([[38, 76], [56, 77], [67, 62], [66, 42], [54, 25], [38, 21]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const handle = new THREE.TubeGeometry(curve, 40, 5.2, 16);
  handle.scale(1, 1, 1.35);
  g.add(shadowed(new THREE.Mesh(handle, glaze)));
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(36, 48), new THREE.MeshPhysicalMaterial({ color: 0x24120a, roughness: 0.08 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 76;
  coffee.receiveShadow = true;
  g.add(coffee);
  g.add(contactShadow(76, 76, { spread: 22, strength: 0.6, round: true }));
  return g;
}

/** The left wall with its window: reveals, frame, sill and the view outside. */
function buildWindowWall(paint) {
  const g = new THREE.Group();
  const { x, z0, z1, y0, y1 } = WINDOW;
  const T = 130, bottom = -DESK.height, topY = 2260, far = 2700;
  const trim = new THREE.MeshPhysicalMaterial({ color: 0xf2f1ee, roughness: 0.5 });
  const block = (zA, zB, yA, yB, mat = paint, thick = T, cx = x - T / 2) =>
    mesh(new THREE.BoxGeometry(thick, yB - yA, zB - zA), mat, cx, (yA + yB) / 2, (zA + zB) / 2);
  const wall = [
    block(WALL_Z - T, z0, bottom, topY), block(z1, far, bottom, topY), block(z0, z1, bottom, y0), block(z0, z1, y1, topY),
  ];
  const fx = x - T + 25, fr = 46;
  const posts = [320, 780]; // placed so a low sun falls on the board between their shadows
  const zm = (z0 + z1) / 2, ym = y0 + (y1 - y0) * 0.62;
  wall.push(
    block(z0, z0 + fr, y0, y1, trim, 50, fx), block(z1 - fr, z1, y0, y1, trim, 50, fx),
    block(z0, z1, y0, y0 + fr, trim, 50, fx), block(z0, z1, y1 - fr, y1, trim, 50, fx),
    ...posts.map((z) => block(z - 24, z + 24, y0, y1, trim, 44, fx)), block(z0, z1, ym - 14, ym + 14, trim, 34, fx),
    block(z0 - 40, z1 + 40, y0 - 24, y0, trim, T + 45, x - T / 2 + 22),
  );
  g.add(...wall);
  const view = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 1, specularIntensity: 0, emissive: 0xffffff, emissiveMap: outlookTexture(), emissiveIntensity: 0 });
  view.userData.glow = 'outside';
  view.castShadow = false; // Photo mode: the room's light comes through it
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(4200, 3200), view);
  pane.rotation.y = Math.PI / 2;
  pane.position.set(x - T - 420, 800, zm);
  g.add(pane);
  g.userData.blockers = wall;
  return g;
}

/** Build an office scene (null for the studio, which uses the page's seamless ground). */
export function buildScene(id) {
  const s = scenes[id];
  if (!s || s.studio) return null;
  const rand = rng(42);
  const g = new THREE.Group();
  g.name = `scene-${id}`;

  // desk top with eased edges, and slab legs
  const deskMat = s.desk.wood
    ? new THREE.MeshPhysicalMaterial({
      ...inMillimetres(woodTextures(s.desk.wood, { mmW: DESK.width, mmH: DESK.depth }), DESK.width, DESK.depth),
      roughness: s.desk.roughness, clearcoat: 0.18, clearcoatRoughness: 0.45, // satin hardwax oil
    })
    : matte(s.desk.colour, s.desk.roughness);
  const zc = DESK.front - DESK.depth / 2;
  const W2 = DESK.width / 2, D2 = DESK.depth / 2, T = DESK.thickness;
  g.add(mesh(slab(roundedRect(new THREE.Shape(), -W2 + 2.5, -D2 + 2.5, W2 - 2.5, D2 - 2.5, 6), T, 2.5), deskMat, 0, -T, zc));
  const legH = DESK.height - T;
  for (const sx of [-1, 1]) {
    g.add(mesh(slab(roundedRect(new THREE.Shape(), -T / 2, -D2 + 30, T / 2, D2 - 30, 3), legH), deskMat, sx * (W2 - 60), -DESK.height, zc));
  }

  // walls, skirting and floorboards
  const plaster = plasterTextures(s.wall);
  const paint = (mmW, mmH) => {
    const m = new THREE.MeshPhysicalMaterial({ map: plaster.map.clone(), normalMap: plaster.normalMap.clone(), roughness: 0.93 });
    for (const t of [m.map, m.normalMap]) t.repeat.set(mmW / 900, mmH / 900);
    return m;
  };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(7000, 3000), paint(7000, 3000));
  wall.position.set(0, -DESK.height + 1500, WALL_Z);
  wall.receiveShadow = true;
  g.add(wall);
  g.add(mesh(new THREE.BoxGeometry(7000, 95, 14), matte(0xf0efec, 0.55), 0, -DESK.height + 47, WALL_Z + 7));
  const boards = woodTextures({ ...s.floor, seed: 19, plank: 150, joints: true, contrast: 0.8 }, { mmW: 1800, mmH: 1200, W: 1024, H: 512 });
  for (const t of Object.values(boards)) t.repeat.set(7000 / 1800, 5000 / 1200);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7000, 5000), new THREE.MeshPhysicalMaterial({ ...boards, roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -DESK.height, WALL_Z + 2500);
  floor.receiveShadow = true;
  g.add(floor);
  const windowWall = buildWindowWall(matte(s.wall, 0.93));
  g.add(windowWall);

  // framed print on the back wall
  const frame = new THREE.Group();
  frame.add(mesh(new THREE.BoxGeometry(318, 438, 16), new THREE.MeshPhysicalMaterial({ color: 0x1f1d1b, roughness: 0.5 })));
  const print = new THREE.Mesh(new THREE.PlaneGeometry(300, 420), new THREE.MeshPhysicalMaterial({ map: printTexture(s.print), roughness: 0.85 }));
  print.position.z = 8.2;
  print.receiveShadow = true;
  frame.add(print);
  frame.position.set(-620, 520, WALL_Z + 9);
  g.add(frame);

  // on the desk
  const place = (o, x, z, turn = 0) => {
    o.position.x = x;
    o.position.z = z;
    o.rotation.y = turn;
    g.add(o);
    return o;
  };
  g.add(buildMonitor(s.monitor, s.screen));
  const lamp = buildLamp(s.lamp);
  g.add(lamp);
  place(buildBooks(s.books, rand), -560, -350, 0.08);
  place(buildNotebook(s.notebook), -505, 40, 0.16);
  place(buildVase(s.vase, rand), 660, -400);
  place(buildMouse(s.mouse), 335, 28, -0.08);
  place(buildMug(s.mug), 640, -110, -0.6);

  g.userData.wall = s.wall;
  // the colour bounced back up into the room: the desk's, muted by everything else on it
  g.userData.ground = `#${new THREE.Color(s.desk.wood?.base ?? s.desk.colour).lerp(new THREE.Color('#8f8c88'), 0.5).getHexString()}`;
  g.userData.lampShade = lamp.userData.shade;
  g.userData.windowWall = windowWall.userData.blockers;
  return g;
}
/** The desk mat (null for none). Lies on y = 0; the keyboard sits on top of it. */
export function buildDeskmat(id) {
  const m = deskmats[id];
  if (!m || !m.colour) return null;
  const { width: W, depth: D, thickness: T, radius: R } = DESKMAT;
  const g = new THREE.Group();
  const colour = new THREE.Color(m.colour);
  // microfibre cloth: matte with a faint velvet sheen, less of it on darker cloth, which the
  // pale sheen would otherwise wash out to grey (the pastels all get the full amount)
  const velvet = Math.min(1, (0.2126 * colour.r + 0.7152 * colour.g + 0.0722 * colour.b) / 0.5);
  const weave = weaveNormal();
  weave.repeat.set(1 / 20, 1 / 20); // the slab's UVs are millimetres: threads 0.8 mm apart
  const cloth = new THREE.MeshPhysicalMaterial({
    normalMap: weave, normalScale: new THREE.Vector2(0.45, 0.45),
    color: colour, roughness: 0.94, sheen: 0.5 * velvet, sheenRoughness: 0.8, sheenColor: colour.clone().lerp(new THREE.Color(1, 1, 1), 0.5),
  });
  const body = shadowed(new THREE.Mesh(slab(roundedRect(new THREE.Shape(), -W / 2 + 1.5, -D / 2 + 1.5, W / 2 - 1.5, D / 2 - 1.5, R - 1.5), T - 0.2, 0.6), cloth));
  g.add(body);
  // stitched edge: a slightly raised band in a deeper shade of the cloth
  const ring = roundedRect(new THREE.Shape(), -W / 2, -D / 2, W / 2, D / 2, R);
  ring.holes.push(roundedRect(new THREE.Path(), -W / 2 + 3, -D / 2 + 3, W / 2 - 3, D / 2 - 3, R - 3));
  const stitchMat = new THREE.MeshPhysicalMaterial({ color: colour.clone().multiplyScalar(0.86), roughness: 0.75, sheen: 0.4 * velvet, sheenRoughness: 0.5, sheenColor: 0xffffff });
  g.add(shadowed(new THREE.Mesh(slab(ring, T + 0.3, 0.8), stitchMat)));
  g.add(contactShadow(W, D, { spread: 10, strength: 0.4 }));
  g.position.set(DESKMAT.offsetX, 0, DESKMAT.offsetZ);
  return g;
}
