import * as THREE from 'three';
import { loftRing } from './case.js';
import { flatPart, traceOutline, grow } from './flatParts.js';
import { grainedPlastic, flakeUVs } from './flake.js';
import { cutCase, shadedPocket, roundedRect } from './usbPort.js';
import { TOPRE_FONT } from './topreLegends.js';

// The Realforce R4 TKL's case, in its black plastic or spray painted: two shells that meet in a
// thin seam. The upper one has the deck, flat at the typing angle, with straight facets round it;
// the lower one leans in under it, with a scoop along each side to lift the keyboard by.
//
// Measured (2026-12-31) from Topre's straight-on photos (top, side, back and underside, which the
// owner sent), scaled to the published 366 x 146.5 x 39 mm. How far the side facets lean in is an
// estimate, and so is the depth of the recesses. Lettering is redrawn, not Topre's artwork.
//
// Everything but the rings is placed as in the photos: x from the middle, h above the desk and b
// from the back edge, all in mm (see `onDesk`).

const BLACK = '#2a2b2d';
const shade = (hex, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join(', ')})`; // `k` as bright
const KEYS = { w: 18.5 * 19.05, d: 6.5 * 19.05 };
const BEZEL = { side: 6.79, back: 14.15, front: 8.7 }; // along the deck
const TOP_Y = 8.1; // the deck, above the switch plate
const Z0 = -KEYS.d / 2 - BEZEL.back, DEPTH = KEYS.d + BEZEL.back + BEZEL.front;
const HALF = KEYS.w / 2 + BEZEL.side;
const BASE = 1; // the underside stands on 1 mm of rubber
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------- the two shells
// The seam runs downhill to the front, less than the deck does: 18.2 mm above the desk at the back
// edge, 9.7 at the front. `up(h, z)` gives the deck height of a point h above the desk.
const seam = (z, up) => up(lerp(18.2, 9.7, (z - Z0) / DEPTH), z);

// A ring `q` of the way down the upper shell's facets, from the deck's edge to the seam. `round`
// is how far outside the facets' own edge it lies, for the rounded edge between them and the deck.
const FACET = { side: 3, back: 10.2, front: 3.25 };
const onFacet = (q, round = 0) => ({
  inset: { side: FACET.side * (1 - q) + round, back: FACET.back * (1 - q) + round, front: FACET.front * (1 - q) + round },
  radius: 6.7 + 0.6 * q - round,
  y: (z, up) => lerp(TOP_Y, seam(z, up), q),
});
const EDGE = 0.7;
const upperShell = {
  material: 'shell',
  creaseDeg: 32,
  rings: [
    ...[0, 0.25, 0.5, 0.75, 1].map((t) => onFacet(0.07 * t * t, EDGE * (1 - t) ** 2)),
    onFacet(0.09), onFacet(0.95), onFacet(0.975),
    { ...onFacet(1, 0.12) }, { ...onFacet(1, 1.4) },
  ],
};

// How far in the underside's edge is along the sides, `b` from the back: a straight foot at the
// back, then the scoop, which gets shallower towards the front with the case.
const sideFoot = (b) => (b < 47 ? 2.5 + 6.1 * smooth((b - 34) / 13) : lerp(8.6, 3.9, (b - 47) / (DEPTH - 47)));
// The flat face underneath, which `underside` fills in
const FLAT = { inset: { back: 2.65, front: 14.6 }, lean: (b) => sideFoot(b) + 0.45, radius: { back: 11.5, front: 0.3 }, y: (z, up) => up(BASE, z) };
const GAP = 0.4;
const below = (mm) => (z, up) => seam(z, up) - GAP - mm;
const lowerShell = {
  material: 'lowerShell',
  creaseDeg: 24,
  rings: [
    { inset: 1.4, y: below(0) },
    { inset: 0.3, y: below(0) },
    { inset: 0.12, y: below(0.2) },
    { inset: 0.16, y: below(0.5) },
    { inset: { side: 0.5, back: 0.5, front: 1.5 }, radius: { back: 8, front: 7 }, y: below(3.4) },
    { inset: { side: 0.55, back: 0.55, front: 1.7 }, radius: { back: 8.2, front: 7 }, y: below(3.7) },
    { inset: { back: 1.45, front: 3.3 }, lean: (b) => lerp(0.55, sideFoot(b), 0.55) + (b < 47 ? 0.35 : 0.2), radius: { back: 10.5, front: 6 }, y: (z, up) => lerp(below(3.7)(z, up), up(1.5, z), 0.5) },
    { inset: { back: 2.05, front: 5.4 }, lean: (b) => sideFoot(b) - 0.1, radius: { back: 12, front: 5 }, y: (z, up) => up(BASE + 0.5 + 0.6 * smooth((z - Z0 - 132) / 9), z) },
    { inset: { back: 2.5, front: 6.1 }, lean: (b) => sideFoot(b) + 0.3, radius: { back: 11.6, front: 4.5 }, y: (z, up) => up(BASE + 0.55 * smooth((z - Z0 - 132) / 9), z) },
    FLAT,
    { ...FLAT, inset: { back: 4, front: 16 }, lean: (b) => sideFoot(b) + 1.8, y: (z, up) => up(BASE + 0.6, z) }, // behind the seam with the flat face
  ],
};
// Dark behind the seam, and a core inside the two shells: without it, the odd pixel where two of
// their triangles meet lets the bright desk through
const core = {
  material: 'gap',
  closeBottom: true,
  rings: [
    { inset: { side: 4.6, back: 12, front: 5 }, y: () => TOP_Y - 2.5 },
    { inset: 0.95, y: (z, up) => seam(z, up) + 0.4 },
    { inset: 0.95, y: below(0.4) },
    { inset: { back: 9, front: 4 }, lean: () => 3, y: below(1.2) },
    { inset: { back: 9, front: 18 }, lean: (b) => sideFoot(b) + 2.5, y: (z, up) => up(BASE + 7, z) },
  ],
};
// The same points along the sides for every ring, close together where the scoop starts
const SIDE_POINTS = [15.5, 20, 25, 29, 32, 34, 35.5, 37, 38.5, 40, 41.5, 43, 44.5, 46, 48, 52, 60, 72, 86, 100, 112, 121, 127.5];

// ---------------------------------------------------------------- lettering
// REALFORCE in thin-serifed capitals with a tall, barless A: [x, path], capitals 100 tall from
// their baseline at y = 0
const WORDMARK_W = 811;
const R = 'M0 0V-3Q11 -3.5 12 -8V-92Q11 -96.5 0 -97V-100H42C64 -100 78 -91 78 -74C78 -58 66 -49 50 -46.5L80 -8Q85 -3.2 95 -3V0H74L36.5 -45H26.5V-8Q27.5 -3.5 39 -3V0ZM26.5 -50H38C54 -50 62 -58 62 -73C62 -88 54 -95.5 38 -95.5H30Q26.5 -95.5 26.5 -92Z';
const E = 'M0 0V-3Q10 -3.5 11 -8V-92Q10 -96.5 0 -97V-100H73V-77H70Q68 -95 54 -95H30Q25.5 -95 25.5 -91V-54.5H48Q58 -54.5 59.5 -66H62.5V-37H59.5Q58 -49.5 48 -49.5H25.5V-9Q25.5 -5 31 -5H54Q70 -5 73 -22H76L74.5 0Z';
const WORDMARK = [
  [0, R], [99, E],
  [179.6, 'M0 0V-3Q8 -3.5 11 -10L52 -126L54.5 -130L107 -8Q109 -3.4 117.5 -3V0H74V-3Q85 -3.5 82.5 -10L46.5 -93.6L17 -10Q15 -3.5 27.5 -3V0Z'],
  [293.2, 'M0 0V-3Q11.5 -3.5 12.5 -8V-92Q11.5 -96.5 0 -97V-100H39V-97Q28 -96.5 27 -92V-9Q27 -5 32 -5H52Q68 -5 71.5 -25H74.5L73 0Z'],
  [372.3, 'M0 0V-3Q11 -3.5 12 -8V-92Q11 -96.5 0 -97V-100H74.5V-76H71.5Q69.5 -95 56 -95H31Q26.5 -95 26.5 -91V-52.5H50Q59 -52.5 60.5 -65H63.5V-34.5H60.5Q59 -47.5 50 -47.5H26.5V-8Q27.5 -3.5 39.5 -3V0Z'],
  [451.5, 'M0 -50A50.2 53 0 1 1 100.4 -50A50.2 53 0 1 1 0 -50ZM17 -51.5A33.3 46.6 -5 1 0 83.4 -48.5A33.3 46.6 -5 1 0 17 -51.5Z'],
  [554.4, R],
  [645.1, 'M82 -66H79Q76 -97.5 51 -97.5C28 -97.5 17 -76 17 -51C17 -24 31 -4.5 54 -4.5C68 -4.5 77 -11 84 -23L86.5 -21C79 -5 66 3 49 3C19 3 0 -19 0 -49C0 -81 22 -103 51 -103C62 -103 72 -99.5 77 -99.5Q80 -99.5 80.5 -102H83.5Z'],
  [735.4, E],
];
/** Draw it in the context's fill colour, `w` mm wide, from its baseline's left end */
function wordmark(g, x, y, w) {
  g.save();
  g.translate(x, y);
  g.scale(w / WORDMARK_W, w / WORDMARK_W);
  for (const [at, d] of WORDMARK) {
    const p = new Path2D();
    p.addPath(new Path2D(d), new DOMMatrix([1, 0, 0, 1, at, 0]));
    g.fill(p, 'evenodd');
  }
  g.restore();
}

const canvasMm = (w, h, ppm) => {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * ppm), height: Math.round(h * ppm) });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(ppm, ppm);
  return [c, g];
};
const textureOf = (canvas, colour = true) => {
  const t = new THREE.CanvasTexture(canvas);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** A normal map from a drawing of heights: white up, black down, `mm` between them; `grain` of it noise */
function reliefMap([canvas, g], mm, ppm, grain = 0) {
  const { width: w, height: h } = canvas;
  const { data } = g.getImageData(0, 0, w, h);
  if (grain) for (let i = 0; i < data.length; i += 4) data[i] -= 255 * grain * Math.random();
  const out = g.createImageData(w, h);
  const k = (mm * ppm) / 255 / 2;
  const at = (x, y) => data[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4];
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y + 1) - at(x, y - 1)) * k;
      const len = Math.hypot(nx, ny, 1);
      out.data[i] = 127.5 + (127.5 * nx) / len;
      out.data[i + 1] = 127.5 + (127.5 * ny) / len;
      out.data[i + 2] = 127.5 + 127.5 / len;
      out.data[i + 3] = 255;
    }
  }
  const normal = document.createElement('canvas');
  normal.width = w;
  normal.height = h;
  normal.getContext('2d').putImageData(out, 0, 0);
  return normal;
}

// ---------------------------------------------------------------- the underside
// Seen from below with the back edge at the top, as in Topre's photo: x runs from the left there,
// which is the keyboard's right side.
const UNDER = { w: 2 * HALF, d: 146.5, ppm: 6 };
const DOOR = [[47, 0], [53, 24], [54.2, 25.2], [200.4, 25.2], [201.6, 24], [207.6, 0]]; // of the battery box
const LABEL = { x: 110.7, y: 109, w: 144.6, h: 22 };
let undersideRelief = null; // the same for every build
/** The underside's print, on plastic of this colour, and its relief */
function drawUnderside(hex) {
  const { w, d, ppm } = UNDER;
  const colour = canvasMm(w, d, ppm), height = canvasMm(w, d, ppm);
  const both = (style, tone, draw) => {
    for (const [[, g], fill] of [[colour, style], [height, tone]]) {
      g.fillStyle = g.strokeStyle = fill;
      g.lineJoin = 'round';
      draw(g);
    }
  };
  const path = (points) => { const p = new Path2D(); points.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); return p; };
  both(hex, '#ffffff', (g) => g.fillRect(0, 0, w, d));
  // the battery box's lid: a groove round it, and three grooves near each end to push it by
  both(shade(hex, 0.26), '#404040', (g) => { g.lineWidth = 0.5; g.stroke(path(DOOR)); });
  for (const x of [55.1, 179]) {
    for (const y of [15.2, 18.3, 21.3]) both(shade(hex, 0.55), '#808080', (g) => g.fillRect(x, y, 20.6, 0.75));
  }
  both(shade(hex, 0.84), '#606060', (g) => wordmark(g, w / 2 - 65.25, 79.6, 130.5));
  // the label, in a shallow recess
  both('#0d0e0f', '#707070', (g) => g.fillRect(LABEL.x - 1.4, LABEL.y - 1, LABEL.w + 2.2, LABEL.h + 1.6));
  both('#50595c', '#a0a0a0', (g) => { const p = new Path2D(); p.roundRect(LABEL.x, LABEL.y, LABEL.w, LABEL.h, 0.8); g.fill(p); });
  const g = colour[1];
  g.fillStyle = '#0d1011';
  const text = (str, x, y, size, style = '') => { g.font = `${style} ${size}px Arial, Helvetica, sans-serif`; g.fillText(str, x, y); };
  ['M/N :', 'S/N :', 'REGULATORY MODEL :', 'DATE :'].forEach((str, i) => text(str, LABEL.x + 2.2, LABEL.y + 4.1 + i * 3.45, 2.6));
  text('Topre Corporation', LABEL.x + 2.2, LABEL.y + 18.2, 3, 'italic bold');
  text('MADE IN JAPAN', LABEL.x + 38, LABEL.y + 18.2, 2.6);
  undersideRelief ??= reliefMap(height, 0.35, ppm, 0.12);
  return { colour: colour[0], normal: undersideRelief };
}

let knurlArt = null;
/** The feet's rubber, moulded in small diamonds: a tile 2.4 x 1.4 mm */
function knurl() {
  if (!knurlArt) {
    const ppm = 40, tile = canvasMm(2.4, 1.4, ppm), g = tile[1];
    const { width, height } = tile[0];
    const img = g.createImageData(width, height);
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        const u = Math.abs((x / width) * 2 - 1), v = Math.abs((y / height) * 2 - 1); // 0 in the middle
        const up = Math.max(1 - u - v, u + v - 1); // two diamonds to a tile
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 * Math.min(1, up * 2.2);
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    knurlArt = reliefMap(tile, 0.25, ppm);
  }
  const t = textureOf(knurlArt, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Quads [a, b, c, d] of [x, y, z] corners, anticlockwise from the side they show */
function quads(list) {
  const pos = [], uv = [], idx = [];
  list.forEach((q, i) => {
    pos.push(...q.flat());
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// The flip feet's wells, on both sides: x from the middle, b from the back edge
const WELL = { x0: 142.5, x1: 166.2, b0: 28.7, b1: 64, depth: 6, ramp: 5 };
const PAD = { x: 154.55, w: 21.1 };

function underside({ outline, deck, materials }, put, zAt) {
  // the flat face, inside the lower shell's edge, with the wells cut out
  const { angle } = deck;
  const ring = loftRing(FLAT, outline, deck);
  const flat = ring.map(([x, y, z]) => new THREE.Vector2(x, y * Math.sin(angle) + z * Math.cos(angle)));
  const shape = new THREE.Shape(flat);
  for (const s of [-1, 1]) {
    const [x0, x1] = [WELL.x0 * s, WELL.x1 * s].sort((a, b) => a - b);
    shape.holes.push(new THREE.Path([[x0, WELL.b0], [x1, WELL.b0], [x1, WELL.b1], [x0, WELL.b1]].map(([x, b]) => new THREE.Vector2(x, zAt(b)))));
  }
  const face = new THREE.ShapeGeometry(shape);
  const { position, normal, uv } = face.attributes;
  const idx = face.index.array;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getY(i);
    position.setXYZ(i, x, BASE, z);
    normal.setXYZ(i, 0, -1, 0);
    uv.setXY(i, (HALF - x) / UNDER.w, 1 - (z - zAt(0)) / UNDER.d);
  }
  for (let i = 0; i < idx.length; i += 3) { // turned to face down
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    const cross = (position.getX(b) - position.getX(a)) * (position.getZ(c) - position.getZ(a)) - (position.getZ(b) - position.getZ(a)) * (position.getX(c) - position.getX(a));
    if (cross < 0) { idx[i + 1] = c; idx[i + 2] = b; }
  }
  put(face, materials.under);

  for (const s of [-1, 1]) {
    // a well: four walls and a floor that ramps up to the front
    const [x0, x1] = [WELL.x0 * s, WELL.x1 * s].sort((a, b) => a - b);
    const top = BASE + WELL.depth, [z0, zr, z1] = [WELL.b0, WELL.b1 - WELL.ramp, WELL.b1].map(zAt);
    put(flakeUVs(quads([
      [[x0, top, z0], [x1, top, z0], [x1, top, zr], [x0, top, zr]],
      [[x0, top, zr], [x1, top, zr], [x1, BASE, z1], [x0, BASE, z1]],
      [[x0, BASE, z0], [x1, BASE, z0], [x1, top, z0], [x0, top, z0]],
      [[x0, BASE, z1], [x0, BASE, z0], [x0, top, z0], [x0, top, z1]],
      [[x1, BASE, z0], [x1, BASE, z1], [x1, top, z1], [x1, top, z0]],
    ])), materials.well);
    // the foot, folded in, on its hinge
    const middle = (x0 + x1) / 2;
    const foot = new THREE.ExtrudeGeometry(roundedRect(21, 17.5, 2.2), { depth: 2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2, curveSegments: 6 });
    foot.rotateX(Math.PI / 2);
    put(foot, materials.foot, [middle, BASE + 3.2, zAt(43.2)]);
    put(new THREE.CylinderGeometry(0.8, 0.8, 23.4, 14).rotateZ(Math.PI / 2), materials.pin, [middle, BASE + 2.4, zAt(32.4)]);
    for (const dx of [-8, 8]) put(new THREE.BoxGeometry(2.6, 2.4, 4), materials.foot, [middle + dx, BASE + 2.2, zAt(33.2)]);

    // rubber pads: flat ones, and one on the slope at the front
    const pad = (b0, b1, tilt = 0, h = BASE / 2) => {
      const box = new THREE.BoxGeometry(PAD.w, BASE, b1 - b0);
      const uvs = box.attributes.uv;
      for (let i = 0; i < uvs.count; i++) uvs.setXY(i, (uvs.getX(i) * PAD.w) / 2.4, (uvs.getY(i) * (b1 - b0)) / 1.4);
      put(box, materials.rubber, [PAD.x * s, h, zAt((b0 + b1) / 2)]).rotation.x = -tilt;
    };
    pad(1.3 + 1.2, 10.4);
    pad(123, 131.9);
    pad(132.6, 140.9, 0.108, BASE / 2 + 0.75);
  }
}

// ---------------------------------------------------------------- the back and the top
/** How far in the lower shell's back wall is, h above the desk */
const WALL = [[17.8, 0.12], [14.1, 0.55], [7.8, 1.45], [1.5, 2.05], [1, 2.5]];
function backWall(h) {
  const i = Math.max(1, WALL.findIndex(([at]) => h >= at));
  const [[h0, in0], [h1, in1]] = [WALL[i - 1], WALL[i]];
  return lerp(in0, in1, (h - h0) / (h1 - h0));
}

const SWITCH = { x: -127, h: 9.9, w: 15.2, height: 8.2, depth: 3.2 };

function backDetails({ group, materials }, put, zAt, deckAt) {
  // the edge of the battery box's lid
  const [x0, x1, h1, t] = [-24.6, 135.2, 8.4, 0.17];
  const at = (x, h) => [x, h, zAt(backWall(h)) - 0.03];
  const line = (xa, ha, xb, hb) => [at(xa, ha), at(xb, ha), at(xb, hb), at(xa, hb)].reverse();
  put(quads([line(x0 - t, h1 - t, x1 + t, h1 + t), line(x0 - t, 1.5, x0 + t, h1), line(x1 - t, 1.5, x1 + t, h1)]), materials.gap);

  // the power switch: a slider with a ridged middle, in a dark slot
  const { x, h, w, height, depth } = SWITCH;
  const floor = deckAt(h, depth);
  cutCase(group, materials.lowerShell, roundedRect(w, height, 0.9), { x, y: floor.y }, floor.z, materials.slot);
  const face = (geometry, material, dx, sink) => put(geometry, material, [x + dx, h, zAt(sink)]);
  face(new THREE.PlaneGeometry(w, height).rotateY(Math.PI), materials.slot, 0, depth);
  face(new THREE.BoxGeometry(13, height - 0.9, 2), materials.slider, 0.8, depth - 0.6);
  for (let i = -2; i <= 2; i++) face(new THREE.BoxGeometry(0.45, height - 1.1, 0.7), materials.slider, 0.8 + i * 1.1, depth - 1.8);
}

/** Printing on a flat part: a canvas on a plane, `w` x `h` mm */
function decal(w, h, ppm, draw, finish) {
  const [canvas, g] = canvasMm(w, h, ppm);
  draw(g);
  const material = new THREE.MeshPhysicalMaterial({ map: textureOf(canvas), transparent: true, roughness: 0.5, ...finish });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.receiveShadow = true;
  return m;
}
const PRINT = '#8d8f92';

const LIGHTS_Z = -37.9; // the three lock lights, between the two groups of keys at the back right
function lights({ group, materials }) {
  const light = new THREE.CylinderGeometry(0.85, 0.85, 0.12, 20);
  for (const x of [121.3, 139.8, 156.6]) {
    const m = new THREE.Mesh(light, materials.light);
    m.position.set(x, TOP_Y + 0.02, LIGHTS_Z);
    group.add(m);
  }
}

function printing({ group }) {
  // the lights' names
  const x0 = 119;
  const names = decal(52, 4.4, 20, (g) => {
    g.fillStyle = PRINT;
    g.textBaseline = 'alphabetic';
    const say = (str, x, size) => { g.font = `${size}px "${TOPRE_FONT}", Futura, "Helvetica Neue", Arial, sans-serif`; g.fillText(str, x, 2.95); };
    [['Num', 4.4, 10.4], ['Caps', 23.5, 29.9], ['Scr', 42.8, 46.9]].forEach(([word, x, lock]) => { say(word, x, 2.65); say('Lk', lock, 2.2); });
  });
  names.rotation.x = -Math.PI / 2;
  names.position.set(x0 + 26, TOP_Y + 0.03, LIGHTS_Z);
  group.add(names);

  // REALFORCE on the front facet, at its left end
  const w = 27.5, tall = 5.2;
  const name = decal(w + 1, tall, 28, (g) => { g.fillStyle = '#a3a5a8'; wordmark(g, 0.5, tall - 0.45, w); }, { roughness: 0.4, metalness: 0.35 });
  const front = Z0 + DEPTH;
  const [zTop, zLow, yLow] = [front - FACET.front, front, -0.77];
  const lean = Math.atan2(zLow - zTop, TOP_Y - yLow); // back from upright
  name.rotation.x = -lean;
  name.position.set(-HALF + 9.3 + w / 2, lerp(TOP_Y, yLow, 0.5) + 0.03 * Math.sin(lean), lerp(zTop, zLow, 0.5) + 0.03 * Math.cos(lean));
  group.add(name);
}

function details(ctx, painted) {
  const { group, add, deck, outline, windows, materials } = ctx;
  // Down in the wells it is dark: hardly any light gets past the caps, which the live view
  // doesn't know
  const lining = { top: TOP_Y - 0.6, bottom: 0, edge: 0, convex: 2, holes: { convex: 0.4, concave: 1.9 } };
  add(flatPart(traceOutline(windows, windows.map((w) => grow(w, -0.12))), lining), materials.gap);
  const { angle, height } = deck;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // a frame that is level on the desk, with its origin under the deck's
  const onDesk = new THREE.Group();
  onDesk.rotation.x = -angle;
  onDesk.position.set(0, -height * cos, height * sin);
  group.add(onDesk);
  const put = (geometry, material, at = [0, 0, 0]) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    onDesk.add(m);
    return m;
  };
  const back = seam(outline.z0, (h, z) => (h - height + z * sin) / cos) * sin + outline.z0 * cos;
  const zAt = (b) => back + b;
  const deckAt = (h, b) => ({ y: (h - height) * cos + zAt(b) * sin, z: zAt(b) * cos - (h - height) * sin });
  underside(ctx, put, zAt);
  backDetails(ctx, put, zAt, deckAt);
  lights(ctx);
  if (!painted) printing(ctx);
}

/**
 * @param paint { hex } of spray paint over the whole case, or nothing for the black plastic it is
 *   made of. Paint fills in some of the plastic's fine texture and covers what is printed on it.
 *   The feet, the rubber, the switch, the lights and the label stay as they are.
 */
export function realforceDesign(paint) {
  const hex = paint?.hex ?? BLACK;
  const plastic = (roughness) => grainedPlastic(paint ? { hex, roughness: 0.5, bump: 0.2 } : { hex, roughness });
  const smoothBlack = (color, roughness) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0 });
  const shell = plastic(0.5);
  const lowerPlastic = plastic(0.55);
  const art = drawUnderside(hex);
  return {
    kind: 'loft',
    frontHeightMm: 18.6,
    bezel: BEZEL,
    radius: 7.3,
    shape: {
      topY: TOP_Y,
      parts: [upperShell, core, lowerShell],
      sideStations: () => SIDE_POINTS.map((b) => Z0 + b),
      frame: {
        material: 'shell',
        // meets the upper shell's rounded edge
        inset: { side: FACET.side + EDGE - 0.02, back: FACET.back + EDGE - 0.02, front: FACET.front + EDGE - 0.02 },
        radius: 6.7 - EDGE,
        windowRadius: 2,
        windowEdge: { edge: 0.35, convex: 0.4 },
      },
      details: (ctx) => details(ctx, Boolean(paint)),
    },
    windows: [
      { x: 0, y: 0, w: 1, h: 1 }, { x: 2, y: 0, w: 4, h: 1 }, { x: 6.5, y: 0, w: 4, h: 1 }, { x: 11, y: 0, w: 4, h: 1 },
      { x: 15.5, y: 0, w: 3, h: 1 }, { x: 0, y: 1.5, w: 15, h: 5 }, { x: 15.5, y: 1.5, w: 3, h: 2 },
      { x: 16.5, y: 4.5, w: 1, h: 1 }, { x: 15.5, y: 5.5, w: 3, h: 1 },
    ],
    windowGapMm: { side: 0.9, ends: 0.9 },
    // the port, at the left end of the back: its pocket reaches further down than up
    usb: { x: -97, fromBackMm: 2.7, y: -10.25, pocket: { widthMm: 13, heightMm: 13.6, radiusMm: 1, upMm: -2.8, material: 'lowerShell' } },
    materials: {
      shell,
      lowerShell: lowerPlastic,
      well: shadedPocket(lowerPlastic),
      under: new THREE.MeshPhysicalMaterial({ map: textureOf(art.colour), normalMap: textureOf(art.normal, false), roughness: 0.55, metalness: 0 }),
      gap: smoothBlack(paint ? shade(hex, 0.3) : 0x070708, 0.9), // hardly any light gets in
      slot: smoothBlack(0x070708, 0.9),
      foot: smoothBlack(0x17181a, 0.45),
      slider: smoothBlack(0x1d1e20, 0.45),
      pin: new THREE.MeshPhysicalMaterial({ color: 0x8e9094, metalness: 1, roughness: 0.35 }),
      light: smoothBlack(0x2f2e4a, 0.25),
      rubber: new THREE.MeshPhysicalMaterial({ color: 0x111112, roughness: 0.85, metalness: 0, normalMap: knurl() }),
      plate: smoothBlack(0x101011, 0.7),
    },
  };
}
