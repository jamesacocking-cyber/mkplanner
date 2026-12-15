import * as THREE from 'three';

// Desk scenes and desk mats.
//
// 'studio' is the seamless photo backdrop. The office scenes are minimalist home office
// setups built around the keyboard: a solid desk with slab legs, the wall behind it, a
// monitor and a few objects. Each suggests a lighting preset when picked.
//
// Coordinates: millimetres, y up, the desk top at y = 0, the keyboard centred on the
// origin, the typist towards +z.

export const DESK = { width: 1600, depth: 760, thickness: 28, height: 740, front: 240 };
const WALL_Z = -DESK.depth + DESK.front - 40;

export const scenes = {
  studio: { name: 'Studio backdrop', studio: true },
  oak: {
    name: 'Home office: light oak',
    lighting: 'daylight',
    desk: { wood: { base: '#d6bb93', grain: '#a88459', seed: 7 }, roughness: 0.55 },
    wall: '#ebe7e0',
    floor: '#cbb699',
    monitor: { body: '#1d1e20', stand: '#c9cbce' },
    vase: { colour: '#efece6', stems: '#c9b28c' },
    books: ['#9ba895', '#d9cdb5'],
    mug: '#f1ede6',
  },
  walnut: {
    name: 'Home office: walnut and plaster',
    lighting: 'golden',
    desk: { wood: { base: '#6f4c34', grain: '#432c1d', seed: 3 }, roughness: 0.45 },
    wall: '#d5cdc2',
    floor: '#8a7867',
    monitor: { body: '#18191a', stand: '#18191a' },
    vase: { colour: '#b3644a', stems: '#d8c39e' },
    books: ['#38393c', '#e6dccb'],
    mug: '#3a3a3c',
  },
  white: {
    name: 'Home office: white minimal',
    lighting: 'soft',
    desk: { colour: '#f1f0ed', roughness: 0.6 },
    wall: '#dfe1e2',
    floor: '#c9c7c3',
    monitor: { body: '#d9dadc', stand: '#d9dadc' },
    vase: { colour: '#262627', stems: '#cdbb98' },
    books: ['#1f1f21', '#f4f3ef'],
    mug: '#202022',
  },
  evening: {
    name: 'Home office: evening, dark oak',
    lighting: 'lamp',
    desk: { wood: { base: '#3d3029', grain: '#211813', seed: 11 }, roughness: 0.5 },
    wall: '#3a3b3e',
    floor: '#2d2926',
    monitor: { body: '#131415', stand: '#2a2b2d' },
    vase: { colour: '#1f1f20', stems: '#b89c70' },
    books: ['#8e5236', '#1d1d1f'],
    mug: '#8a8178',
  },
};
export const DEFAULT_SCENE = 'studio';

// 900 x 450 mm, 4 mm thick, matte cloth top with a stitched edge
export const DESKMAT = { width: 900, depth: 450, thickness: 4, radius: 10, offsetX: 90, offsetZ: -10 };
export const deskmats = {
  none: { name: 'No desk mat' },
  pink: { name: 'Pastel pink', colour: '#f3c6cf' },
  peach: { name: 'Peach', colour: '#f7d2b8' },
  butter: { name: 'Butter yellow', colour: '#f2e3a6' },
  mint: { name: 'Mint', colour: '#c2e5d1' },
  blue: { name: 'Baby blue', colour: '#bcd5ec' },
  lavender: { name: 'Lavender', colour: '#d6cbea' },
};

// ---------------------------------------------------------------- helpers
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const matte = (color, roughness = 0.9) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0 });

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Wood grain for the desk top: long wavy streaks along x, a few planks of slightly different tone. */
function woodTexture({ base, grain, seed = 1 }, width = 2048, height = 1024) {
  const rand = rng(seed);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, width, height);
  const gr = new THREE.Color(grain);
  const rgba = (a) => `rgba(${Math.round(gr.r * 255)},${Math.round(gr.g * 255)},${Math.round(gr.b * 255)},${a})`;
  // planks: subtle tone shifts
  const planks = 5;
  for (let p = 0; p < planks; p++) {
    const y0 = (p * height) / planks;
    g.fillStyle = rand() < 0.5 ? `rgba(255,255,255,${rand() * 0.06})` : rgba(rand() * 0.08);
    g.fillRect(0, y0, width, height / planks);
  }
  // grain lines
  g.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const y0 = rand() * height;
    const amp = 2 + rand() * 9;
    const freq = ((0.4 + rand() * 1.8) * Math.PI * 2) / width;
    const phase = rand() * 10;
    g.strokeStyle = rgba(0.04 + rand() * 0.16);
    g.lineWidth = 0.5 + rand() * 2.4;
    g.beginPath();
    for (let x = -32; x <= width + 32; x += 32) {
      const y = y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.3 + phase * 2) * amp * 0.22;
      if (x < 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // fine pores
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rgba(0.08 + rand() * 0.12);
    g.fillRect(rand() * width, rand() * height, 2 + rand() * 7, 0.8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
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
function buildMonitor(spec) {
  const g = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: spec.body, roughness: 0.55, metalness: 0.1 });
  const stand = new THREE.MeshPhysicalMaterial({ color: spec.stand, roughness: 0.35, metalness: 0.8 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 });
  // 27" 16:9 panel with thin bezels, tilted back 5 degrees
  const panel = new THREE.Group();
  panel.add(shadowed(new THREE.Mesh(new THREE.BoxGeometry(614, 362, 12), body)));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(606, 354), glass); // glass front
  screen.position.z = 6.05;
  panel.add(screen);
  const back = shadowed(new THREE.Mesh(new THREE.BoxGeometry(300, 200, 22), body));
  back.position.set(0, -10, -15);
  panel.add(back);
  panel.position.set(0, 120 + 181, 0);
  panel.rotation.x = THREE.MathUtils.degToRad(-5);
  g.add(panel);
  const neck = shadowed(new THREE.Mesh(new THREE.BoxGeometry(56, 300, 16), stand));
  neck.position.set(0, 150, -42);
  g.add(neck);
  const base = shadowed(new THREE.Mesh(slab(roundedRect(new THREE.Shape(), -105, -80, 105, 80, 16), 6, 1.5), stand));
  base.position.set(0, 0, -30);
  g.add(base);
  g.position.set(0, 0, -400);
  return g;
}

function buildVase(spec, rand) {
  const g = new THREE.Group();
  const ceramic = new THREE.MeshPhysicalMaterial({ color: spec.colour, roughness: 0.72 });
  const profile = [[0, 0], [36, 0], [40, 3], [46, 40], [47, 70], [41, 110], [27, 148], [18, 172], [17, 186], [19, 192], [15, 192], [13, 180], [0, 180]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  g.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 48), ceramic)));
  // dried bunny-tail grass
  const stemMat = new THREE.MeshPhysicalMaterial({ color: spec.stems, roughness: 0.85 });
  const headMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(spec.stems).offsetHSL(0, -0.05, 0.08), roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: 0xffffff });
  for (let i = 0; i < 5; i++) {
    const len = 260 + rand() * 140;
    const tilt = (rand() - 0.5) * 0.5, turn = rand() * Math.PI * 2;
    const stem = new THREE.Group();
    const s = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, len, 6), stemMat));
    s.position.y = len / 2;
    stem.add(s);
    const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(6, 12, 10), headMat));
    head.scale.set(1, 2.6, 1);
    head.position.y = len + 12;
    stem.add(head);
    stem.position.y = 150;
    stem.rotation.set(tilt, turn, tilt * 0.6);
    g.add(stem);
  }
  return g;
}

function buildBooks(colours, rand) {
  const g = new THREE.Group();
  const sizes = [[220, 28, 158], [196, 22, 142]];
  let y = 0;
  const pages = new THREE.MeshPhysicalMaterial({ color: 0xf1ede4, roughness: 0.9 });
  sizes.forEach(([w, h, d], i) => {
    const cover = new THREE.MeshPhysicalMaterial({ color: colours[i % colours.length], roughness: 0.75 });
    // hard covers and spine (left) in the book colour around a block of pages
    const book = new THREE.Group();
    const board = 1.6;
    for (const yy of [board / 2, h - board / 2]) {
      const c = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, board, d), cover));
      c.position.y = yy;
      book.add(c);
    }
    const spine = shadowed(new THREE.Mesh(new THREE.BoxGeometry(board, h, d), cover));
    spine.position.set(-w / 2 + board / 2, h / 2, 0);
    book.add(spine);
    const block = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w - board - 2, h - 2 * board, d - 4), pages));
    block.position.set(board / 2 - 1, h / 2, 0);
    book.add(block);
    book.position.set((rand() - 0.5) * 10, y, (rand() - 0.5) * 10);
    book.rotation.y = (rand() - 0.5) * 0.25;
    g.add(book);
    y += h;
  });
  return g;
}

function buildMug(colour) {
  const g = new THREE.Group();
  const glaze = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.35, clearcoat: 0.3 });
  const profile = [[0, 0], [37, 0], [40, 3], [40, 90], [38.5, 94], [36.5, 94], [35, 90], [35, 9], [0, 9]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 48), glaze)));
  const handle = shadowed(new THREE.Mesh(new THREE.TorusGeometry(22, 5, 12, 24, Math.PI), glaze));
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(40, 48, 0);
  g.add(handle);
  return g;
}

/** Build an office scene (null for the studio, which uses the page's seamless ground). */
export function buildScene(id) {
  const s = scenes[id];
  if (!s || s.studio) return null;
  const rand = rng(42);
  const g = new THREE.Group();
  g.name = `scene-${id}`;

  // desk top and waterfall slab legs
  const deskMat = s.desk.wood
    ? new THREE.MeshPhysicalMaterial({ map: woodTexture(s.desk.wood), roughness: s.desk.roughness })
    : matte(s.desk.colour, s.desk.roughness);
  const zc = DESK.front - DESK.depth / 2;
  const top = shadowed(new THREE.Mesh(new THREE.BoxGeometry(DESK.width, DESK.thickness, DESK.depth), deskMat));
  top.position.set(0, -DESK.thickness / 2, zc);
  g.add(top);
  for (const sx of [-1, 1]) {
    const legH = DESK.height - DESK.thickness;
    const leg = shadowed(new THREE.Mesh(new THREE.BoxGeometry(DESK.thickness, legH, DESK.depth - 60), deskMat));
    leg.position.set(sx * (DESK.width / 2 - DESK.thickness / 2), -DESK.thickness - legH / 2, zc);
    g.add(leg);
  }

  // wall and floor
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(7000, 3000), matte(s.wall, 0.92));
  wall.position.set(0, -DESK.height + 1500, WALL_Z);
  wall.receiveShadow = true;
  g.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7000, 5000), matte(s.floor, 0.7));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -DESK.height, WALL_Z + 2500);
  floor.receiveShadow = true;
  g.add(floor);

  // objects: monitor behind the keyboard, books back left, vase back right, mug on the right
  g.add(buildMonitor(s.monitor));
  const books = buildBooks(s.books, rand);
  books.position.set(-560, 0, -360);
  g.add(books);
  const vase = buildVase(s.vase, rand);
  vase.position.set(560, 0, -390);
  g.add(vase);
  const mug = buildMug(s.mug);
  mug.position.set(650, 0, -70);
  mug.rotation.y = -0.6;
  g.add(mug);

  g.userData.wall = s.wall;
  return g;
}

/** The desk mat (null for none). Lies on y = 0; the keyboard sits on top of it. */
export function buildDeskmat(id) {
  const m = deskmats[id];
  if (!m || !m.colour) return null;
  const { width: W, depth: D, thickness: T, radius: R } = DESKMAT;
  const g = new THREE.Group();
  const colour = new THREE.Color(m.colour);
  // microfibre cloth: matte with a faint velvet sheen
  const cloth = new THREE.MeshPhysicalMaterial({
    color: colour, roughness: 0.94, sheen: 0.5, sheenRoughness: 0.8, sheenColor: colour.clone().lerp(new THREE.Color(1, 1, 1), 0.5),
  });
  const body = shadowed(new THREE.Mesh(slab(roundedRect(new THREE.Shape(), -W / 2 + 1.5, -D / 2 + 1.5, W / 2 - 1.5, D / 2 - 1.5, R - 1.5), T - 0.2, 0.6), cloth));
  g.add(body);
  // stitched edge: a slightly raised band in a deeper shade of the cloth
  const ring = roundedRect(new THREE.Shape(), -W / 2, -D / 2, W / 2, D / 2, R);
  ring.holes.push(roundedRect(new THREE.Path(), -W / 2 + 3, -D / 2 + 3, W / 2 - 3, D / 2 - 3, R - 3));
  const stitchMat = new THREE.MeshPhysicalMaterial({ color: colour.clone().multiplyScalar(0.86), roughness: 0.75, sheen: 0.4, sheenRoughness: 0.5, sheenColor: 0xffffff });
  g.add(shadowed(new THREE.Mesh(slab(ring, T + 0.3, 0.8), stitchMat)));
  g.position.set(DESKMAT.offsetX, 0, DESKMAT.offsetZ);
  return g;
}
