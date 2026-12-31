import * as THREE from 'three';

// Metal-flake coatings, such as Cerakote FX: fine metallic flakes in a clear coat over a solid
// base. Seen from a distance the flakes blend into a dark metal; close up, single ones glint.
//
// Drawn as a tile of flakes in real millimetres, repeated over the case. Each flake reflects its
// own amount (`map`) and leans its own way (`normalMap`), so it lights up at its own angle. Both
// renderers read the two maps. Zoomed out, their mipmaps average the flakes away. The fine texture
// of a moulded plastic case is drawn the same way.

const TILE_PX = 512;
const TEXEL_MM = 0.09; // about one flake
export const FLAKE_TILE_MM = TILE_PX * TEXEL_MM;

// The same flakes on every build (mulberry32)
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tileTexture(data, colorSpace) {
  const t = new THREE.DataTexture(data, TILE_PX, TILE_PX, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = colorSpace;
  t.needsUpdate = true;
  return t;
}

let tile = null;

/** The flake maps, and the average of `map` (linear), which a material's colour is divided by. */
function flakeTile() {
  if (tile) return tile;
  const rand = random(112);
  const n = TILE_PX * TILE_PX;
  const shade = new Uint8Array(n * 4), lean = new Uint8Array(n * 4);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    // most flakes lie nearly flat under the clear; a few stand up and catch the light
    const bright = rand() < 0.004;
    const v = bright ? 0.45 + 0.55 * rand() : 0.15 + 0.07 * rand();
    sum += v;
    const grey = Math.round(255 * new THREE.Color(v, v, v).convertLinearToSRGB().r);
    const tilt = (bright ? 0.25 : 0.06) * Math.sqrt(-2 * Math.log(1 - rand()));
    const turn = 2 * Math.PI * rand();
    const normal = new THREE.Vector3(tilt * Math.cos(turn), tilt * Math.sin(turn), 1).normalize();
    shade.set([grey, grey, grey, 255], i * 4);
    lean.set([...normal.toArray().map((c) => Math.round(127.5 * (c + 1))), 255], i * 4);
  }
  tile = { map: tileTexture(shade, THREE.SRGBColorSpace), normalMap: tileTexture(lean, THREE.NoColorSpace), mean: sum / n };
  return tile;
}

/** A flake coating that reflects `hex` on average. Its parts need flakeUVs(). */
export function flakeCoat({ hex, roughness }) {
  const { map, normalMap, mean } = flakeTile();
  const color = new THREE.Color(hex).multiplyScalar(1 / mean); // may pass 1: the map brings it back
  const m = new THREE.MeshPhysicalMaterial({ color, map, normalMap, metalness: 1, roughness });
  m.userData.flakes = true;
  return m;
}

let grain = null;

/** The same size of tile, of the fine bumps moulded into a plastic case. */
function grainTile() {
  if (grain) return grain;
  const rand = random(7);
  const n = TILE_PX;
  const raw = Float32Array.from({ length: n * n }, rand);
  const at = (x, y) => raw[((y + n) % n) * n + ((x + n) % n)];
  const height = raw.map((_, i) => {
    const x = i % n, y = (i / n) | 0;
    return (4 * at(x, y) + 2 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) / 16;
  });
  const lean = new Uint8Array(n * n * 4);
  const h = (x, y) => height[((y + n) % n) * n + ((x + n) % n)];
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0;
    const normal = new THREE.Vector3(h(x - 1, y) - h(x + 1, y), h(x, y - 1) - h(x, y + 1), 1).normalize();
    lean.set([...normal.toArray().map((c) => Math.round(127.5 * (c + 1))), 255], i * 4);
  }
  grain = tileTexture(lean, THREE.NoColorSpace);
  grain.repeat.set(3, 3); // finer than the flakes
  return grain;
}

/** Moulded plastic with a fine texture. Its parts need flakeUVs(). */
export function grainedPlastic({ hex, roughness, bump = 0.4 }) {
  const m = new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0, roughness, normalMap: grainTile(), normalScale: new THREE.Vector2(bump, bump) });
  m.userData.flakes = true;
  return m;
}

/**
 * The geometry with texture coordinates in flake tiles, laid flat on each triangle from the
 * side it faces most, so flakes keep their size on every face.
 */
export function flakeUVs(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const { array: p, count } = g.attributes.position;
  const uv = new Float32Array(count * 2);
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < count; i += 3) {
    a.fromArray(p, i * 3);
    b.fromArray(p, i * 3 + 3).sub(a);
    c.fromArray(p, i * 3 + 6).sub(a);
    const face = b.cross(c).toArray().map(Math.abs);
    const axis = face.indexOf(Math.max(...face));
    const [u, v] = [[2, 1], [0, 2], [0, 1]][axis];
    for (let k = i; k < i + 3; k++) {
      uv[k * 2] = p[k * 3 + u] / FLAKE_TILE_MM;
      uv[k * 2 + 1] = p[k * 3 + v] / FLAKE_TILE_MM;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex([...Array(count).keys()]); // Photo mode works out tangents, which needs an index
  return g;
}
