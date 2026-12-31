import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { viewerBoards as boards } from '../data/boards/index.js';
import { profiles } from '../data/profiles/index.js';
import { keycapSets, setsFor } from '../data/sets/index.js';
import { UNIT_MM, resolveKeys, defaultOptions, capSpec, southpawActive } from '../data/lib/layout.js';
import { keycapGeometry, innerCapGeometry, keycapWithAtlasUV } from './keycap.js';
import { buildLoftCase, buildModelCase, buildUnderside, CAP_BOTTOM_Y } from './case.js';
import { caseDesign } from './caseShapes.js';
import { slabEdge, sideStations } from './scoopedBase.js';
import { PlanarMirror } from './mirror.js';
import { loadLegendFont, buildLegendAtlas } from './legends.js';
import { lightingPresets, DEFAULT_LIGHTING, fitToRoom, buildEnvironment, keyLight, keyIndex, luminance } from './lighting.js';
import { scenes, DEFAULT_SCENE, deskmats, buildScene, buildDeskmat, DESKMAT, fixtures } from './scenes.js';
import { cables, DEFAULT_CABLE, buildCable } from './cable.js';
import { addUsbPort } from './usbPort.js';
import { contactShadow, lightPoolTexture } from './sceneTextures.js';
import { palettes } from '../data/finishes/index.js';
import { loadBuild, saveBuild, fittingSet } from './viewerBuild.js';

const deg = (d) => (d * Math.PI) / 180;
const PHOTO_MAX_SAMPLES = 1000;
const PHOTO_MAX_PIXELS = 2.6e6; // path-traced pixels per frame; keeps retina screens responsive

// ---------------------------------------------------------------- state
// The build comes from the page link, then from what this browser remembers (src/viewerBuild.js)
const params = new URLSearchParams(location.search);
const saved = loadBuild(params);
const state = {
  boardId: saved.board,
  legends: saved.legends,
  setId: saved.set,
  // the set's kit choices (set.options), e.g. { alphas: 'cyrillic' }
  kits: {},
  lighting: lightingPresets[saved.light] ? saved.light : DEFAULT_LIGHTING,
  scene: scenes[saved.scene] ? saved.scene : DEFAULT_SCENE,
  deskmat: deskmats[saved.mat] ? saved.mat : 'none',
  cable: cables[saved.cable] ? saved.cable : DEFAULT_CABLE,
  options: {},
  finish: {},
  flipped: false, // the Bottom view turns the board over
};
// After a change: remember the build, and keep it in the page link
const remember = () => saveBuild(state, saved, { store: true });

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.shadowMap.autoUpdate = false; // redrawn when something moves (fitShadows), not on every camera move
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 5, 8000);
const controls = new OrbitControls(camera, canvas);
controls.addEventListener('change', onCameraChange);

// Key light: the brightest source of the lighting preset, so the live view has shadows.
// (Image-based lighting from the preset's HDR room does the rest.) Not used in Photo mode,
// where the path tracer lights the scene from the HDR room alone.
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
// 4096 where the GPU allows it (desktop), else 2048: texel size decides how fine the
// shadows on the caps' side walls are
const SHADOW_MAP = renderer.capabilities.maxTextureSize >= 8192 && !matchMedia('(pointer: coarse)').matches ? 4096 : 2048;
sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
Object.assign(sun.shadow.camera, { left: -340, right: 340, top: 340, bottom: -340, near: 10, far: 2400 });
// Depth bias plus a normal offset (see fitShadows): without the offset, the caps' steep side
// walls, which face the light at a grazing angle, shadow themselves in a jagged sawtooth.
sun.shadow.bias = -0.0005;
sun.shadow.blurSamples = 16;
scene.add(sun, sun.target);

// The lamp or monitor in a home office, when the preset hands it the key light. Used in both
// the live view and Photo mode (where `radius`, read by the path tracer, softens its shadows).
const fixture = new THREE.SpotLight(0xffffff, 1);
fixture.castShadow = true;
fixture.visible = false;
fixture.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
fixture.shadow.blurSamples = 16;
fixture.shadow.bias = -0.0004;
scene.add(fixture, fixture.target);

// Desk: a matte surface whose far edge blends into the background (see updateBackground)
const groundMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 0, specularIntensity: 0 });
const POOL_EDGE = 0.62; // how far the studio's light falls off towards the backdrop
groundMat.map = lightPoolTexture(POOL_EDGE, 0.36);
const ground = new THREE.Mesh(new THREE.CircleGeometry(5000, 96), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Live view post-processing: MSAA HDR target, ground-truth ambient occlusion, tone mapping
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 1, 1);
gtao.blendIntensity = 0.9;
gtao.updateGtaoMaterial({ radius: 7, distanceExponent: 1.4, thickness: 2.5, distanceFallOff: 1, scale: 1, samples: 16, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 16 });
composer.addPass(gtao);
composer.addPass(new OutputPass());
const mirror = new PlanarMirror(); // reflections in a polished frame

// The soft shading above is most of the cost of a frame (about 35 ms against 16 ms without it in
// a large window on James's integrated graphics), so it is left out while the view is dragged or
// zoomed and drawn again as soon as the view rests. Only for moves made by hand: a camera set
// from code always gets the full picture.
const REST_MS = 160;
let handMoving = false, restTimer = 0;
controls.addEventListener('start', () => { handMoving = true; markView(null); });
controls.addEventListener('end', () => { handMoving = false; });
function lightenWhileMoving() {
  gtao.enabled = false;
  clearTimeout(restTimer);
  restTimer = setTimeout(() => { atRest(); render(); }, REST_MS);
}
function atRest() {
  clearTimeout(restTimer);
  gtao.enabled = true;
}

let boardGroup = null;
let sceneGroup = null; // office scene (desk, wall, objects); null for the studio backdrop
let deskmatGroup = null;
let usbSeat = null; // where a cable plugs into the board (see usbPort.js)
let cableGroup = null;
let boardContact = null; // soft contact shadow under the board

// ---------------------------------------------------------------- lookups
const currentBoard = () => boards.find((b) => b.id === state.boardId);
const currentSet = () => keycapSets.find((s) => s.id === state.setId);
// the keycap shape is the set's own (GMK sets are GMK CYL, Cherry profile)
const currentProfile = () => profiles.find((p) => p.id === currentSet().profile) ?? profiles[0];
const currentLighting = () => lightingPresets[state.lighting] ?? lightingPresets[DEFAULT_LIGHTING];

// ---------------------------------------------------------------- lighting
// live: environment with part of the key light taken out (the shadow-casting sun has it)
// full: the whole room, for Photo mode (built when first needed)
// strips: the same with soft strips in it, for a polished frame to reflect
const light = { preset: null, share: 0, live: null, full: null, strips: null, fullUp: [1, 1, 1], dir: new THREE.Vector3(0, 1, 0), blurMm: 4 };

function applyLighting() {
  const preset = fitToRoom(currentLighting(), sceneGroup ? { indoor: true, ground: sceneGroup.userData.ground } : {});
  const fx = preset.fixture ? fixtures[preset.fixture] : null;
  // a lamp or screen on the desk takes the whole key light out of the environment
  const share = fx ? 1 : keyIndex(preset) >= 0 ? (preset.key.share ?? 0.7) : 0;
  for (const t of new Set([light.live, light.full, light.strips])) t?.dispose();
  const live = buildEnvironment(preset, 1024, { keyShare: share });
  const u = live.userData;
  Object.assign(light, {
    preset, share, live, full: share > 0 && !fx ? null : live, strips: null,
    // what an upward-facing surface receives from the whole room
    fullUp: u.upIrradiance.map((v, i) => v + share * u.keyUpIrradiance[i]),
  });

  const k = keyLight(preset);
  sun.color.copy(k.color);
  if (share > 0) {
    // the share of the key light's irradiance (per unit of its colour) moves into the sun
    const ki = u.keyIrradiance;
    sun.intensity = (share * Math.max(...ki)) / Math.max(k.color.r, k.color.g, k.color.b);
  } else {
    sun.intensity = preset.key.intensity;
  }
  light.dir.copy(k.dir);
  // presets give the blur in texels of the original 680 mm, 2048 px map
  light.blurMm = Math.max(2, preset.key.shadowRadius ?? 12) * (680 / 2048);
  if (fx) applyFixture(fx, k.color, sun.intensity);
  fixture.visible = Boolean(fx);
  const idle = (fx ? sun : fixture).shadow; // free the idle light's shadow maps
  idle.map?.dispose();
  idle.mapPass?.dispose();
  if (sceneGroup) {
    // light from inside the lampshade is not blocked by it, and only a hard sun is cut by the
    // window frame: a big soft window has no crisp edge to throw
    for (const m of sceneGroup.userData.lampShade) setBlocksLight(m, preset.fixture !== 'lamp');
    for (const m of sceneGroup.userData.windowWall) setBlocksLight(m, Boolean(preset.sunlit));
  }
  fitShadows();
  groundMat.color.set(preset.ground);
  // automatic exposure: a white card facing up comes out white (times the preset's mood)
  renderer.toneMappingExposure = ((preset.exposure ?? 1) * Math.PI) / Math.max(1e-4, luminance(light.fullUp));
  applyEnvironment();
  if (photo.active) { photo.needsScene = true; photoLoop(); } // lights, glow and blockers may all differ
  render();
}

function setBlocksLight(m, on) {
  m.castShadow = on;
  m.material.castShadow = on; // read by the path tracer
}

// The desk's own light source: as strong at the board as the preset's key light, but close by.
// `E` is the irradiance it gives a surface facing it, per unit of its colour.
function applyFixture(fx, color, E) {
  fixture.position.copy(fx.from);
  fixture.target.position.copy(fx.to);
  fixture.color.copy(color);
  fixture.intensity = E * fx.from.distanceToSquared(fx.to);
  fixture.angle = deg(fx.angle);
  fixture.penumbra = fx.penumbra;
  fixture.radius = fx.radius;
  Object.assign(fixture.shadow.camera, { near: fx.near, far: fx.far });
  const up = fx.from.clone().sub(fx.to).normalize().y; // on the desk rather than facing the light
  light.fullUp = light.live.userData.upIrradiance.map((v, i) => v + E * up * color.toArray()[i]);
}

// Screen, bulb and window view: their brightness is relative to white paper on the desk, so
// they hold up at any exposure.
const LAMP_GLOW = { color: new THREE.Color('#ffdcb0'), level: 2.6 };
function updateGlow() {
  if (!sceneGroup) return;
  const p = light.preset;
  const white = luminance(light.fullUp) / Math.PI / (p.exposure ?? 1);
  const [skyColour, skyLevel] = p.outside ?? ['#dde4ea', 1.1];
  sceneGroup.traverse((o) => {
    const m = o.material;
    if (!m?.userData?.glow) return;
    const kind = m.userData.glow;
    if (kind === 'screen') m.emissiveIntensity = white * (p.screen ?? 0.7);
    if (kind === 'lamp') { m.emissive.copy(LAMP_GLOW.color); m.emissiveIntensity = p.fixture === 'lamp' ? white * LAMP_GLOW.level : 0; }
    if (kind === 'outside') { m.emissive.set(skyColour); m.emissiveIntensity = white * skyLevel; }
  });
}

function applyEnvironment() {
  if (photo.active) {
    const kind = mirror.mesh && !sceneGroup ? 'strips' : 'full'; // an office has enough to reflect
    light[kind] ??= buildEnvironment(light.preset, 1024, { keyShare: 0, strips: kind === 'strips' });
    scene.environment = light[kind];
  } else {
    scene.environment = light.live;
  }
  sun.visible = !photo.active && !light.preset.fixture; // in Photo mode the room's own key light does it all
  scene.traverse((o) => { if (o.userData.liveOnly) o.visible = !photo.active; });
  mirror.white.fromArray(light.fullUp).multiplyScalar(1 / Math.PI);
  updatePCGlow();
  updateGlow();
  updateBackground();
}

// Frosted polycarbonate (see frostedPC): its glow is a share of what a white card facing up
// reflects, so it follows the lighting preset; Photo mode has its own glow and transmission.
function updatePCGlow() {
  const mode = photo.active ? 'photo' : 'live';
  const level = luminance(light.fullUp) / Math.PI;
  boardGroup?.traverse((o) => {
    const m = o.material;
    if (!m?.userData?.pcGlow) return;
    m.emissiveIntensity = m.userData.pcGlow[mode] * level;
    if (m.userData.transmission) m.transmission = m.userData.transmission[mode];
  });
}

// The background is the colour a matte surface (the studio desk, or the office wall) has
// under the room's light, so the studio desk's far edge disappears at the horizon.
function updateBackground() {
  const albedo = sceneGroup ? new THREE.Color(sceneGroup.userData.wall) : groundMat.color; // linear
  const E = light.fullUp.slice();
  if (!photo.active && light.share > 0 && !light.preset.fixture) {
    // live: the sun stands in for its share of the key light
    const k = keyLight(light.preset);
    const sunUp = sun.intensity * Math.max(0, k.dir.y);
    const keyUp = light.live.userData.keyUpIrradiance;
    E[0] += sunUp * k.color.r - light.share * keyUp[0];
    E[1] += sunUp * k.color.g - light.share * keyUp[1];
    E[2] += sunUp * k.color.b - light.share * keyUp[2];
  }
  const level = (sceneGroup ? 1 : POOL_EDGE) / Math.PI; // the studio floor's far edge
  scene.background = new THREE.Color(albedo.r * E[0] * level, albedo.g * E[1] * level, albedo.b * E[2] * level);
}

// ---------------------------------------------------------------- scene and desk mat
function applyScene({ suggestLighting = true } = {}) {
  if (sceneGroup) {
    scene.remove(sceneGroup);
    disposeGroup(sceneGroup);
  }
  sceneGroup = buildScene(state.scene);
  if (sceneGroup) scene.add(sceneGroup);
  ground.visible = !sceneGroup; // the studio's seamless floor
  // stay above the desk in an office (the Bottom view turns the board over instead)
  controls.maxPolarAngle = sceneGroup ? deg(86) : Math.PI;
  controls.maxDistance = sceneGroup ? 1700 : 6000; // stay inside the room
  const suggested = scenes[state.scene]?.lighting;
  if (suggestLighting && suggested && suggested !== state.lighting) {
    state.lighting = suggested;
    $('lighting').value = suggested;
  }
  placeBoard();
  applyLighting(); // the room decides how the preset's lights arrive
  if (photo.active) { photo.needsScene = true; photoLoop(); }
  render();
}

function applyDeskmat() {
  if (deskmatGroup) {
    scene.remove(deskmatGroup);
    disposeGroup(deskmatGroup);
  }
  deskmatGroup = buildDeskmat(state.deskmat);
  if (deskmatGroup) scene.add(deskmatGroup);
  placeBoard();
  if (photo.active) { photo.needsScene = true; photoLoop(); }
  render();
}

// ---------------------------------------------------------------- keycap materials
function capMaterial(profile, atlasTexture, seeThrough = false) {
  const pbt = /PBT/.test(profile.material);
  // ABS doubleshot (GMK, SP): smooth satin; PBT: drier, more matte
  const finish = pbt ? { roughness: 0.6, ior: 1.57 } : { roughness: 0.3, ior: 1.53 };
  // one material for every cap (see-through ones have their own, as solid as the atlas's alpha
  // says): colours and legends both come from the atlas
  return new THREE.MeshPhysicalMaterial({ ...finish, color: 0xffffff, map: atlasTexture, transparent: seeThrough });
}

// ---------------------------------------------------------------- build
function disposeGroup(group) {
  const mats = new Set();
  group.traverse((o) => {
    if (o.material) for (const m of [].concat(o.material)) mats.add(m);
    if (o.geometry && !o.geometry.userData.cached) o.geometry.dispose();
  });
  for (const m of mats) {
    if (m.userData.keep) continue;
    for (const key of ['map', 'roughnessMap', 'normalMap', 'emissiveMap']) if (m[key]) m[key].dispose();
    m.dispose();
  }
}

let buildSeq = 0;
async function build() {
  const seq = ++buildSeq;
  const set = currentSet();
  await loadLegendFont(set.legendStyle, currentBoard().case.face);
  if (seq !== buildSeq) return; // a newer build started while the fonts loaded
  const board = currentBoard();
  const profile = currentProfile();
  const opts = { ...defaultOptions(board), ...state.options };
  const keys = resolveKeys(board, opts);
  const design = caseDesign(board, state.finish);

  const group = new THREE.Group();

  // Key area bounds in units -> deck mm (centred on the key area)
  const ux0 = Math.min(...keys.map((k) => k.x)), ux1 = Math.max(...keys.map((k) => k.x + k.w));
  const uy0 = Math.min(...keys.map((k) => k.y)), uy1 = Math.max(...keys.map((k) => k.y + k.h));
  const offX = ((ux0 + ux1) / 2) * UNIT_MM, offZ = ((uy0 + uy1) / 2) * UNIT_MM;
  const toDeck = (ux, uy) => ({ x: ux * UNIT_MM - offX, z: uy * UNIT_MM - offZ });

  const angle = deg(board.case.typingAngleDeg);
  const deckGroup = new THREE.Group();
  deckGroup.rotation.x = angle;
  group.add(deckGroup);

  let caseObj;
  let caseBackZ; // the case's back edge, in deck mm
  let deskLevel = null; // desk height in the board group's frame, when the case defines it
  if (design.kind === 'loft') {
    const a = toDeck(ux0, uy0), b = toDeck(ux1, uy1);
    const bz = design.bezel;
    const outline = { x0: a.x - bz.side, x1: b.x + bz.side, z0: a.z - bz.back, z1: b.z + bz.front, radius: design.radius };
    // Windows follow the keys when the numpad sits on the left
    const sp = board.southpaw;
    const moved = southpawActive(board, opts);
    const shiftX = (r) => !moved ? r.x : r.cluster === sp.cluster ? r.x - sp.fromX + sp.toX : r.x + sp.shiftOthers;
    const toRect = (r, m, mz = m) => {
      const p = toDeck(shiftX(r), r.y), q = toDeck(shiftX(r) + r.w, r.y + r.h);
      return { x0: p.x - m, z0: p.z - mz, x1: q.x + m, z1: q.z + mz };
    };
    const gap = { side: 0.6, ends: 0.6, ...design.windowGapMm };
    const layout = {
      windows: design.windows.map((r) => toRect(r, gap.side, gap.ends)),
      openings: (design.openings ?? []).map((r) => toRect(r, gap.side, gap.ends)),
      fillers: (design.fillers ?? []).map((r) => toRect(r, design.fillerGapMm ?? 0.7)),
      keyArea: { x0: a.x, x1: b.x, z0: a.z, z1: b.z },
      keys: keys.filter((k) => !k.blocked).map((k) => ({ ...toDeck(k.x + k.w / 2, k.y + k.h / 2), w: k.w, h: k.h })),
    };
    // World height of the deck origin so the case's top front edge sits at its front height
    const topY = design.shape.topY;
    const Y0 = design.frontHeightMm - topY * Math.cos(angle) + outline.z1 * Math.sin(angle);
    const heightToDeckY = (h, z) => (h - Y0 + z * Math.sin(angle)) / Math.cos(angle);
    const deskY = (z) => heightToDeckY(0, z);
    // The case's lower edge: on the desk, a slab standing on a front foot (Pangea), or a plain
    // slab over a wedge belly (Neo65)
    const us = design.shape.underside;
    const { slabMm } = design.shape;
    const underY = us ? slabEdge(us, topY, outline.z1, deskY) : slabMm ? () => topY - slabMm : deskY;
    const deck = {
      angle, deskY, underY,
      height: Y0, // the deck origin's, above the desk
      // A ring sits a fixed distance below the case top (top), a fixed height above the desk
      // (desk), or a fixed distance above the case's lower edge (under), or gives its own height.
      ringY: (ring, z) => {
        if (ring.y) return ring.y(z, heightToDeckY);
        if (ring.under !== undefined) return underY(z) + ring.under;
        return ring.desk !== undefined ? heightToDeckY(ring.desk, z) : topY - ring.top;
      },
      sideStations: us ? sideStations(us, outline.z1) : design.shape.sideStations,
    };
    caseObj = buildLoftCase(design.shape, outline, layout, design.materials, deck);
    deckGroup.add(caseObj);
    deskLevel = -Y0;
    caseBackZ = outline.z0;
  } else {
    caseObj = await buildModelCase(design.model, design.materials);
    if (seq !== buildSeq) return; // a newer build started while the model loaded
    caseBackZ = new THREE.Box3().setFromObject(caseObj).min.z;
    deckGroup.add(caseObj);
  }

  const seat = addUsbPort(caseObj, design.usb, caseBackZ, design.materials);

  // Underside details (Neo65: chroma weight and feet), placed on the case's plan outline
  if (design.underside) {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(caseObj, true);
    const footprint = { x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z };
    group.add(buildUnderside(design.underside, footprint, deskLevel ?? box.min.y, design.materials));
  }

  // Keycaps: one atlas holds every cap's colour and legends, so all caps share one material
  const caps = [];
  for (const k of keys) {
    if (k.blocked) {
      const p = toDeck(k.x, k.y);
      const blk = new THREE.Mesh(new THREE.BoxGeometry(k.w * UNIT_MM + 1, 1.2, k.h * UNIT_MM + 1), design.materials.plate);
      blk.position.set(p.x + (k.w * UNIT_MM) / 2, 7, p.z + (k.h * UNIT_MM) / 2);
      deckGroup.add(blk);
      continue;
    }
    const c = set.capFor(k, state.kits);
    const row = c.row ?? k.row;
    const sculpt = profile.rowAssignment[row];
    const geo = keycapGeometry(profile, sculpt, k.w, k.h, Boolean(k.stepped));
    const cap = { key: k, row, geo, tw: geo.userData.tw, td: geo.userData.td, kit: c.kit, print: c.print, colours: { cap: c.cap, legend: c.legend, sub: c.sub, faint: c.faint } };
    caps.push(cap);
    if (c.seeThrough) {
      const { under, slots, ...plastic } = c.seeThrough;
      cap.colours.plastic = plastic;
      const inside = innerCapGeometry(profile, sculpt, k.w, k.h);
      cap.inner = { id: `${k.id} inside`, key: k, geo: inside, tw: inside.userData.tw, td: inside.userData.td, print: c.print, colours: { cap: under, slots } };
    }
  }
  const atlas = buildLegendAtlas(caps.flatMap((c) => (c.inner ? [c, c.inner] : c)), { showLegends: state.legends, style: set.legendStyle });
  const capMat = capMaterial(profile, atlas.texture);
  const clearMat = caps.some((c) => c.inner) ? capMaterial(profile, atlas.texture, true) : null;
  for (const cap of caps) {
    const k = cap.key;
    const p = toDeck(k.x + k.w / 2, k.y + k.h / 2);
    const add = (geo, id, material) => {
      const mesh = new THREE.Mesh(keycapWithAtlasUV(geo, atlas.rects.get(id)), material);
      mesh.position.set(p.x, CAP_BOTTOM_Y + (profile.seatMm ?? 0), p.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      deckGroup.add(mesh);
      return mesh;
    };
    const mesh = add(cap.geo, k.id, cap.inner ? clearMat : capMat);
    mesh.userData.key = k;
    if (cap.inner) {
      add(cap.inner.geo, cap.inner.id, capMat);
      mesh.castShadow = false; // so that light reaches the layer inside, which throws the shadow
    }
  }
  if (seq !== buildSeq) { disposeGroup(group); return; }

  if (boardGroup) {
    scene.remove(boardGroup);
    disposeGroup(boardGroup);
  }
  boardGroup = group;
  usbSeat = seat;
  scene.add(boardGroup);
  let polished = null;
  boardGroup.traverse((o) => { if (o.userData.mirrorY !== undefined) polished = o; });
  mirror.set(polished);
  // frosting that blurs by the millimetre looks the same with half the detail behind it, and the
  // picture of what is behind it is a good part of a frame's cost
  renderer.transmissionResolutionScale = Object.values(design.materials).some((m) => m.userData.blurMm) ? 0.5 : 1;
  updatePCGlow();
  placeBoard();
  updateCapsTable(profile, caps);
  updateKitNotes(caps);
  if (photo.active) { photo.needsScene = true; photoLoop(); }
  render();
  document.documentElement.classList.add('view-ready');
  window.__mkBuilt = seq;
}

// Rest the board on the desk, centred. Turned over (on its keycaps) for the Bottom view,
// like a product photo of the underside: back edge at the top of the picture.
function placeBoard() {
  const onMat = deskmatGroup ? DESKMAT.thickness : 0;
  const mouse = sceneGroup?.getObjectByName('mouse');
  if (mouse) mouse.position.y = onMat; // the mouse shares the mat
  if (!boardGroup) return;
  boardGroup.position.set(0, 0, 0);
  boardGroup.rotation.set(0, 0, state.flipped ? Math.PI : 0);
  boardGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(boardGroup, true);
  boardGroup.position.set(-(box.min.x + box.max.x) / 2, onMat - box.min.y, -(box.min.z + box.max.z) / 2);
  boardGroup.updateMatrixWorld(true);
  if (boardContact) {
    scene.remove(boardContact);
    disposeGroup(boardContact);
  }
  boardContact = contactShadow(box.max.x - box.min.x - 8, box.max.z - box.min.z - 8, { spread: 20, strength: 0.45 });
  boardContact.position.y += onMat;
  boardContact.visible = !photo.active;
  scene.add(boardContact);
  placeCable();
  fitShadows();
}

// The cable follows the board's port. It is left out of the Bottom view, which shows the port
// itself on the turned-over board.
function placeCable() {
  if (cableGroup) {
    scene.remove(cableGroup);
    disposeGroup(cableGroup);
  }
  cableGroup = state.flipped ? null : buildCable(state.cable, usbSeat.matrixWorld, { office: Boolean(sceneGroup), onMat: Boolean(deskmatGroup) });
  if (!cableGroup) return;
  cableGroup.traverse((o) => { if (o.userData.liveOnly) o.visible = !photo.active; });
  scene.add(cableGroup);
}
function applyCable() {
  placeCable();
  fitShadows();
  if (photo.active) { photo.needsScene = true; photoLoop(); }
}

// Shadow map coverage: just the board and its cable (plus the shadow it throws) in the studio, the whole
// desk in an office. A tighter fit means smaller texels, so smooth shadows on the caps;
// the normal offset is a few texels, enough to stop self-shadowing on steep walls.
// The depth range is fitted too: three's VSM keeps depth in half floats (about 11 bits),
// so a 2.4 m range quantised depth into ~1 mm steps, which showed as a sawtooth on the
// cap walls on some GPUs. Fitted to the board it is a fraction of a millimetre.
function fitShadows() {
  let r = 1100, back = 0; // an office: the desk and the wall behind it
  sun.target.position.set(0, 0, 0);
  if (sceneGroup) {
    sun.target.position.set(0, 100, -150);
    if (light.preset?.sunlit) back = 1500; // reach back to the window, whose frame cuts the sun
  } else if (boardGroup) {
    const box = new THREE.Box3().setFromObject(boardGroup, true);
    if (cableGroup) box.expandByObject(cableGroup);
    const size = box.getSize(new THREE.Vector3());
    box.getCenter(sun.target.position).setY(0);
    r = Math.min(340, Math.hypot(size.x, size.y, size.z) / 2 + 20);
  }
  sun.position.copy(sun.target.position).addScaledVector(light.dir, r + back + 60);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 2 * r + back + 100 });
  sun.shadow.camera.updateProjectionMatrix();
  const texel = (2 * r) / SHADOW_MAP;
  sun.shadow.normalBias = Math.max(0.35, 2.5 * texel);
  sun.shadow.radius = light.blurMm / texel;
  if (light.preset?.fixture) {
    const near = (2 * Math.tan(fixture.angle) * fixture.position.distanceTo(fixture.target.position)) / SHADOW_MAP;
    fixture.shadow.normalBias = Math.max(0.35, 2 * near);
    fixture.shadow.radius = light.blurMm / near;
  }
  renderer.shadowMap.needsUpdate = true;
  render();
}
// ---------------------------------------------------------------- camera presets
// Directions from the target; the distance is fitted so the whole board is in view.
const views = {
  angled: { dir: [-0.38, 0.55, 0.75], target: [0, 10, 8] },
  top: { dir: [0, 1, 0.001], target: [0, 0, 0] },
  side: { dir: [1, 0.12, 0], target: [0, 15, 0] },
  front: { dir: [0, 0.17, 1], target: [0, 15, 0] },
  bottom: { dir: [0, 1, 0.001], target: [0, 0, 0], flipped: true },
};
let currentView = null; // the preset on screen, until the view is dragged or zoomed
function markView(name) {
  currentView = name;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === name));
}
function setView(name) {
  const board = currentBoard();
  if (!views[name]) name = 'angled';
  const v = views[name];
  markView(name);
  const flip = Boolean(v.flipped);
  if (flip !== state.flipped) {
    state.flipped = flip;
    placeBoard();
    if (photo.active) photo.needsScene = true;
  }
  resize();
  const boardW = board.size.widthU * UNIT_MM + 30;
  const boardD = board.size.heightU * UNIT_MM + 30;
  const vfov = deg(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  const span = name === 'side' ? boardD : boardW;
  let dist = Math.max((span / 2) / Math.tan(hfov / 2), (boardD / 2) / Math.tan(vfov / 2)) * 1.12 + 40;
  if (name === 'side') dist += boardW / 2; // the near end of the board is closer to the camera
  const d = new THREE.Vector3(...v.dir).normalize().multiplyScalar(dist);
  controls.target.set(...v.target);
  camera.position.copy(controls.target).add(d);
  controls.update();
  if (photo.active) photoLoop();
  render();
}

function onCameraChange() {
  if (handMoving && !photo.active) lightenWhileMoving();
  if (photo.active && photo.tracer && !photo.needsScene) {
    syncPhotoCamera();
    photo.tracer.updateCamera();
    photoLoop();
    clearTimeout(repaintTimer);
    repaintTimer = setTimeout(repaintForPhoto, REST_MS);
  }
  render();
}

// Colours that depend on where the board is seen from (the Neo65's chroma weight): the live view
// does them in the shader, Photo mode needs them painted for its camera once the view rests.
let repaintTimer = 0;
function paintForCamera() {
  let painted = false;
  boardGroup?.traverse((o) => {
    if (!o.material?.userData?.paintFor) return;
    o.material.userData.paintFor(o, camera);
    painted = true;
  });
  return painted;
}
function repaintForPhoto() {
  if (!photo.active || !photo.tracer || photo.needsScene || !paintForCamera()) return;
  photo.tracer.updateMaterials();
  photoLoop();
}

// ---------------------------------------------------------------- Photo mode (path tracing)
// three-gpu-pathtracer, loaded on first use. It renders progressively into the canvas:
// a low-resolution preview while the camera moves, then full-resolution samples that
// converge to soft shadows, glossy reflections and light through the polycarbonate.
const photo = { active: false, module: null, tracer: null, needsScene: true, looping: false, error: null };
const $ = (id) => document.getElementById(id);
// A line over the 3D view; empty hides it
const setPhotoStatus = (text) => { $('photo-status').textContent = text; $('photo-status').hidden = !text; };
function markPhoto(on) {
  $('photo').setAttribute('aria-pressed', String(on));
  $('photo').textContent = on ? 'Live 3D' : 'Photo';
}

async function setPhoto(on) {
  if (on === photo.active) return;
  photo.active = on;
  markPhoto(on);
  if (!on) {
    applyEnvironment();
    setPhotoStatus('');
    render();
    return;
  }
  setPhotoStatus('Loading the path tracer…');
  try {
    photo.module ??= await import('three-gpu-pathtracer');
  } catch (e) {
    console.error(e);
    photo.active = false;
    markPhoto(false);
    setPhotoStatus('Photo mode could not load in this browser.');
    return;
  }
  if (!photo.active) return;
  if (!photo.tracer) {
    const t = new photo.module.WebGLPathTracer(renderer);
    t.tiles.set(2, 2);
    t.textureSize.set(2048, 2048); // legend atlas detail survives
    t.bounces = 6;
    t.transmissiveBounces = 10; // polycarbonate cases need several refraction steps
    t.filterGlossyFactor = 0.5;
    t.dynamicLowRes = true;
    t.lowResScale = 0.25;
    t.minSamples = 2;
    t.renderDelay = 0;
    t.fadeDuration = 250;
    photo.tracer = t;
  }
  photo.needsScene = true;
  photoLoop();
}

function preparePhotoScene() {
  applyEnvironment(); // whole room, no sun
  ground.visible = !sceneGroup && camera.position.y > 0;
  syncPhotoCamera();
  paintForCamera();
  photo.tracer.setScene(scene, photo.camera);
  photo.needsScene = false;
}

// Photo mode's camera has a real lens: focused on the board, with a small aperture, so in a
// home office the monitor and wall behind fall gently out of focus. The studio stays sharp.
const APERTURE_MM = 4;
function syncPhotoCamera() {
  photo.camera ??= new photo.module.PhysicalCamera();
  const c = photo.camera;
  THREE.PerspectiveCamera.prototype.copy.call(c, camera);
  c.updateMatrixWorld(true);
  c.focusDistance = camera.position.distanceTo(controls.target);
  c.bokehSize = sceneGroup ? APERTURE_MM * 1000 : 0; // the tracer divides by 1000 (it assumes metres)
}

function photoRenderScale() {
  const px = canvas.width * canvas.height;
  return Math.min(1, Math.sqrt(PHOTO_MAX_PIXELS / Math.max(1, px)));
}

function photoLoop() {
  if (!photo.active || photo.looping) return;
  photo.looping = true;
  const step = () => {
    if (!photo.active || !photo.tracer) { photo.looping = false; return; }
    if (photo.needsScene) {
      setPhotoStatus('Preparing the scene…');
      // let the status paint before the (synchronous) scene build
      setTimeout(() => {
        if (photo.active) {
          try {
            preparePhotoScene();
          } catch (e) {
            console.error(e);
            photo.looping = false;
            setPhotoStatus(`Photo mode failed: ${e.message}`);
            return;
          }
        }
        requestAnimationFrame(step);
      }, 30);
      return;
    }
    resize();
    const t = photo.tracer;
    t.renderScale = photoRenderScale();
    if (t.samples < PHOTO_MAX_SAMPLES) {
      t.renderSample();
      setPhotoStatus(t.isCompiling ? 'Compiling the path tracer (first time only)…' : `Rendering: ${Math.floor(t.samples)} of ${PHOTO_MAX_SAMPLES} samples`);
      requestAnimationFrame(step);
    } else {
      setPhotoStatus(`Done: ${PHOTO_MAX_SAMPLES} samples`);
      photo.looping = false;
    }
  };
  requestAnimationFrame(step);
}

// Inside the claude.ai viewer the page may not start a download itself: saves go through the
// platform's `downloads` capability, which asks the viewer to confirm. Opened anywhere else
// (a local server, plain hosting) there is no window.claude and a normal download link works.
const downloadsReady = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
downloadsReady?.then((dl) => { if (!dl) $('save').hidden = true; });
const SAVE_UNAVAILABLE = new Set(['unavailable', 'host_unavailable', 'not_granted', 'capability_disabled', 'capability_removed']);

async function saveImage() {
  if (!photo.active) { atRest(); renderNow(); }
  const board = currentBoard(), profile = currentProfile();
  const set = currentSet();
  const kits = set.options.map((o) => (state.kits[o.id] !== o.choices[0][0] ? `-${state.kits[o.id]}` : '')).join('');
  const name = `${board.id}-${set.id}${kits}-${profile.id}${photo.active ? '-photo' : ''}.png`;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const btn = $('save');
  const flash = (text) => { btn.textContent = text; setTimeout(() => { btn.textContent = 'Save'; }, 2500); };
  if (downloadsReady) {
    const dl = await downloadsReady;
    if (!dl) { btn.hidden = true; return; }
    try {
      await dl.save({ filename: name, data: blob });
      flash('Saved');
    } catch (e) {
      const code = e?.code;
      if (code === 'declined') return;
      if (code === 'rate_limited') { flash('Try again'); return; }
      if (SAVE_UNAVAILABLE.has(code) || !code) {
        btn.hidden = true;
        setPhotoStatus(code === 'host_unavailable'
          ? 'Saving images isn\u2019t available in this app. Open the page in a browser or on a computer to save one.'
          : 'Saving images isn\u2019t available here.');
        return;
      }
      flash('Not saved');
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------------------------------------------------------------- UI
function fillSelect(sel, items, value) {
  sel.innerHTML = '';
  for (const [v, label] of items) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = label;
    sel.appendChild(o);
  }
  sel.value = value;
}

// A finish's choices: its own list, or its stock finish plus a coating palette's colours
function finishChoices(f) {
  if (f.choices) return f.choices;
  const p = palettes[f.palette];
  return { stock: f.stock.label, ...Object.fromEntries(p.colours.map((c) => [c.code, `${c.code} ${c.name}`])) };
}

// Swatch grid for a coating palette (in the palette's own spectrum order), after the board's
// stock finish. One tab stop: arrow keys move through the colours.
function paletteUI(f, values, group, onChange) {
  const p = palettes[f.palette];
  const wrap = document.createElement('div');
  wrap.className = 'palette';
  const head = document.createElement('div');
  head.className = 'palette-head';
  head.id = `palette-${group}-label`;
  head.textContent = f.label;
  const chosen = document.createElement('div');
  chosen.className = 'palette-chosen';
  const grid = document.createElement('div');
  grid.className = 'palette-grid';
  grid.setAttribute('role', 'radiogroup');
  grid.setAttribute('aria-labelledby', head.id);
  const items = [
    { id: 'stock', label: f.stock.label, hex: f.stock.swatch, metallic: !f.stock.plastic, stock: true },
    ...p.colours.map((c) => ({ id: c.code, label: `${c.code} ${c.name}`, hex: c.hex, metallic: c.metallic })),
  ];
  const isDark = (hex) => parseInt(hex.slice(3, 5), 16) < 0x80; // green counts most towards how bright it looks
  const buttons = items.map((it) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = ['swatch', it.metallic && 'metallic', it.stock && 'stock', it.stock && isDark(it.hex) && 'dark'].filter(Boolean).join(' ');
    b.style.setProperty('--c', it.hex);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', it.label);
    b.title = it.label;
    b.dataset.id = it.id;
    if (it.stock) b.textContent = 'Stock';
    b.addEventListener('click', () => pick(it.id, true));
    return b;
  });
  const stockRow = document.createElement('div');
  stockRow.className = 'palette-stock';
  stockRow.appendChild(buttons[0]);
  stockRow.appendChild(chosen);
  grid.append(stockRow, ...buttons.slice(1));
  function pick(id, fromUser, focus = false) {
    values[group] = id;
    buttons.forEach((b) => {
      const on = b.dataset.id === id;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    const it = items.find((i) => i.id === id);
    chosen.textContent = it.label;
    if (fromUser) onChange();
  }
  grid.addEventListener('keydown', (e) => {
    const i = buttons.findIndex((b) => b.dataset.id === values[group]);
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    // the stock chip sits on its own row above the swatches
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: i === 0 ? 1 : cols, ArrowUp: i <= cols ? -i : -cols, Home: -i, End: buttons.length - 1 - i }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const j = Math.min(buttons.length - 1, Math.max(0, i + step));
    if (j !== i) pick(buttons[j].dataset.id, true, true);
  });
  pick(values[group], false);
  const note = document.createElement('p');
  note.className = 'note';
  note.textContent = [p.note, f.note].filter(Boolean).join(' ');
  wrap.append(head, grid, note);
  return wrap;
}

function choiceUI(box, spec, values, onChange) {
  box.innerHTML = '';
  for (const [group, o] of Object.entries(spec ?? {})) {
    if (o.palette) {
      box.appendChild(paletteUI(o, values, group, onChange));
      continue;
    }
    const label = document.createElement('label');
    label.textContent = o.label;
    const sel = document.createElement('select');
    fillSelect(sel, Object.entries(o.choices), values[group]);
    sel.addEventListener('change', () => { values[group] = sel.value; onChange(); });
    label.appendChild(sel);
    box.appendChild(label);
  }
  box.hidden = !box.childElementCount;
}

function buildBoardUI() {
  const board = currentBoard();
  state.options = { ...defaultOptions(board) };
  state.finish = {};
  for (const [group, f] of Object.entries(board.finishes ?? {})) {
    const was = saved.finish[board.id]?.[group];
    state.finish[group] = was && finishChoices(f)[was] ? was : f.default;
  }
  const changed = () => { build(); remember(); };
  choiceUI($('options'), board.options, state.options, changed);
  choiceUI($('finishes'), board.finishes, state.finish, changed);
  $('board-notes').textContent = `${board.name}: ${board.colourway} · ${board.case.typingAngleDeg}° typing angle`;
  markPicked($('boards'), board.id);
  updateCaption();
}

// ---- cards and swatches: buttons with data-id, of which one is pressed
function pickers(box, items, onPick) {
  box.replaceChildren(...items.map(({ id, className = '', label, html = '', colour }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.dataset.id = id;
    if (label) { b.title = label; b.setAttribute('aria-label', label); }
    if (colour) b.style.background = colour;
    b.innerHTML = html;
    b.addEventListener('click', () => { markPicked(box, id); onPick(id); });
    return b;
  }));
}
function markPicked(box, id) {
  for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.id === id));
}
// "GMK CYL Tiramisu" is Tiramisu, by GMK CYL
function splitName(name, makers) {
  const maker = makers.find((m) => name.startsWith(`${m} `));
  return maker ? [name.slice(maker.length + 1), maker] : [name, ''];
}
const setCard = (s) => {
  const [name, maker] = splitName(s.name, ['GMK CYL', 'GMK MTNU', 'Keykobo', 'FKcaps URSA']);
  const colours = s.swatches.map((c) => `<span style="background:${c.cap}"></span>`).join('');
  return { id: s.id, className: 'card set-card', html: `<i aria-hidden="true">${colours}</i><span><b>${escapeHtml(name)}</b><small>${escapeHtml(maker || s.designer)}</small></span>` };
};
const boardCard = (b) => {
  const [name, maker] = splitName(b.name.replace(/ \(.*\)$/, ''), ['Bowl Keyboards', 'Qwertykeys', 'AEBoards', 'Topre']);
  return { id: b.id, className: 'card', html: `<b>${escapeHtml(name)}</b><small>${escapeHtml(maker)}</small>` };
};
function updateCaption() {
  $('caption-set').textContent = currentSet().name;
  $('caption-board').textContent = currentBoard().name.replace(/ \(.*\)$/, '');
}

// The panel's tabs: click, or arrow keys along them
function initTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const show = (tab, focus) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
    showChosenSet();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      show(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
}

// The set's colours, kits and which of them this board uses
function updateSetNotes() {
  const s = currentSet();
  const sw = (c) => `<span style="background:${c.cap};color:${c.legend}" title="${escapeHtml(c.title)}">${c.letter}</span>`;
  const links = [s.links.page && `<a href="${s.links.page}" target="_blank" rel="noopener">Set page</a>`, s.links.gb && `<a href="${s.links.gb}" target="_blank" rel="noopener">Group buy</a>`].filter(Boolean).join('');
  $('set-notes').innerHTML =
    `<div><span class="swatches">${s.swatches.map(sw).join('')}</span>${escapeHtml(s.designer)}</div>` +
    `<div>${escapeHtml(s.colourNote)}</div>` +
    (links ? `<div class="set-links">${links}</div>` : '');
}
// The sets that fit the board
function buildSetsUI() {
  const board = currentBoard();
  pickers($('sets'), setsFor(board).map(setCard), (id) => { state.setId = id; setKitUI(); build(); remember(); });
  $('sets-note').textContent = board.setsNote ?? '';
  $('sets-note').hidden = !board.setsNote;
}
// On phones the sets are a row: bring the chosen one into it
function showChosenSet() {
  const row = $('sets'), card = row.querySelector('[aria-pressed="true"]');
  row.scrollLeft = card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2;
}
// The set's kit pickers, on the remembered choices or each option's first
function setKitUI() {
  const s = currentSet();
  state.kits = {};
  for (const o of s.options) {
    const q = saved.kits[s.id]?.[o.id];
    state.kits[o.id] = o.choices.some(([id]) => id === q) ? q : o.choices[0][0];
  }
  $('set-options').innerHTML = '';
  for (const o of s.options) {
    const label = document.createElement('label');
    label.textContent = `${o.label} `;
    const sel = document.createElement('select');
    fillSelect(sel, o.choices, state.kits[o.id]);
    sel.addEventListener('change', () => { state.kits[o.id] = sel.value; build(); remember(); });
    label.append(sel);
    $('set-options').append(label);
  }
  updateSetNotes();
  markPicked($('sets'), s.id);
  updateCaption();
}
function updateKitNotes(caps) {
  const used = new Map();
  for (const c of caps) used.set(c.kit, (used.get(c.kit) ?? 0) + 1);
  const set = currentSet();
  const kits = set.kits.map((k) => {
    const n = used.get(k.name);
    const status = n ? `${n} caps on this board` : k.shown ? 'not used' : k.note;
    return `<div><span>${escapeHtml(k.name)} ${k.price != null ? `<small>${set.currency}${k.price}</small>` : ''}</span><b>${escapeHtml(status)}</b></div>`;
  });
  $('kit-notes').innerHTML = kits.join('');
  $('buy').innerHTML = `<b>${set.included ? 'Nothing to buy' : 'To buy for this board'}</b>` + set.kits.filter((k) => used.has(k.name)).map((k) =>
    `<span>${escapeHtml(k.name)}${k.price != null ? ` ${set.currency}${k.price}` : ''}, ${used.get(k.name)} caps</span>`).join('');
}
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function updateCapsTable(profile, caps) {
  const counts = new Map();
  for (const { key, row } of caps) {
    const s = capSpec({ ...key, row }, profile);
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  // order rows the way the profile's sculpt rows run from the top of the board down
  const rowOrder = [...new Set(['F', 'N', 'Q', 'A', 'Z', 'B'].map((r) => profile.rowAssignment[r]))];
  const rowOf = (spec) => rowOrder.indexOf(spec.split(' ').find((t) => rowOrder.includes(t)));
  const rows = [...counts.entries()].sort((a, b) => rowOf(a[0]) - rowOf(b[0]) || parseFloat(a[0]) - parseFloat(b[0]) || a[0].localeCompare(b[0]));
  $('caps').innerHTML =
    `<div class="caps-total">${caps.length} caps</div>` +
    rows.map(([s, n]) => `<div><span>${s.replace(' x', ' × ').replace('x2u', '2u tall')}</span><b>${n}</b></div>`).join('');
  $('profile-notes').textContent = `Profile: ${profile.name} · ${profile.material}.`;
}

// Light / dark page theme. The claude.ai viewer may set data-theme on the root to match the
// app; a choice made with the in-page toggle wins over that. A studio backdrop follows the
// theme, so the whole screen matches.
const root = document.documentElement;
let chosenTheme = (() => { try { return localStorage.getItem('mkplanner-theme-v2'); } catch { return null; } })();
function syncTheme() {
  const theme = root.dataset.theme === 'dark' ? 'dark' : 'light';
  $('theme').textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  const studio = theme === 'dark' ? 'studioDark' : 'studio';
  if ((state.lighting === 'studio' || state.lighting === 'studioDark') && state.lighting !== studio) {
    state.lighting = studio;
    $('lighting').value = studio;
    if (light.live) applyLighting();
  }
}
function setTheme(theme) {
  chosenTheme = theme;
  try { localStorage.setItem('mkplanner-theme-v2', theme); } catch { /* storage unavailable */ }
  if (root.dataset.theme !== theme) root.dataset.theme = theme; // the observer syncs the rest
  else syncTheme();
  remember(); // the studio backdrop may have changed with it
}
function watchTheme() {
  new MutationObserver(() => {
    const t = root.dataset.theme;
    if (chosenTheme && t !== chosenTheme) { root.dataset.theme = chosenTheme; return; }
    if (t !== 'dark' && t !== 'light') {
      root.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      return;
    }
    syncTheme();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
}

function initUI() {
  initTabs();
  pickers($('boards'), boards.map(boardCard), (id) => {
    state.boardId = id;
    const set = fittingSet(currentBoard(), saved.sets, state.setId);
    if (set.id !== state.setId) {
      state.setId = set.id;
      buildSetsUI();
      setKitUI();
    }
    buildBoardUI();
    build();
    setView('angled');
    remember();
  });
  buildSetsUI();
  pickers($('deskmats'), Object.entries(deskmats).map(([id, m]) => ({ id, label: m.name, colour: m.colour, className: `swatch${m.colour ? '' : ' none'}` })),
    (id) => { state.deskmat = id; applyDeskmat(); remember(); });
  markPicked($('deskmats'), state.deskmat);
  fillSelect($('lighting'), Object.entries(lightingPresets).map(([id, p]) => [id, p.name]), state.lighting);
  fillSelect($('scene'), Object.entries(scenes).map(([id, sc]) => [id, sc.name]), state.scene);
  fillSelect($('cable'), Object.entries(cables).map(([id, c]) => [id, c.name]), state.cable);
  setKitUI();
  $('legends').checked = state.legends;

  $('legends').addEventListener('change', (e) => { state.legends = e.target.checked; build(); remember(); });
  $('lighting').addEventListener('change', (e) => { state.lighting = e.target.value; applyLighting(); remember(); });
  $('scene').addEventListener('change', (e) => { state.scene = e.target.value; applyScene(); remember(); });
  $('cable').addEventListener('change', (e) => { state.cable = e.target.value; applyCable(); remember(); });
  for (const btn of document.querySelectorAll('[data-view]')) btn.addEventListener('click', () => setView(btn.dataset.view));
  $('photo').addEventListener('click', () => setPhoto(!photo.active));
  $('save').addEventListener('click', saveImage);
  $('theme').addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  // explicit ?light= wins over the theme's studio choice at startup
  if (params.get('light')) $('theme').textContent = root.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode';
  else syncTheme();
  watchTheme();
  buildBoardUI();
  showChosenSet();
}

// ---------------------------------------------------------------- rendering (on demand)
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const pr = renderer.getPixelRatio();
  if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) {
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (photo.active && photo.tracer && !photo.needsScene) { syncPhotoCamera(); photo.tracer.updateCamera(); }
  }
}
function renderNow() {
  resize();
  if (photo.active) return; // the photo loop owns the canvas
  ground.visible = !sceneGroup && camera.position.y > 0;
  const draw = () => {
    mirror.update(renderer, scene, camera);
    composer.render();
  };
  draw();
  if (sharpenShadowDepth()) draw();
}

// three.js keeps soft (VSM) shadow depth in half floats: about 2 mm steps across a room, which
// show as contour lines on curved surfaces. Where the GPU can filter full floats, swap them
// in once the map exists. Returns true when the shadows need drawing again.
const FULL_FLOAT_SHADOWS = SHADOW_MAP === 4096 && renderer.extensions.has('EXT_color_buffer_float') && renderer.extensions.has('OES_texture_float_linear');
function sharpenShadowDepth() {
  if (!FULL_FLOAT_SHADOWS) return false;
  let changed = false;
  for (const l of [sun, fixture]) {
    const { map, mapPass } = l.shadow;
    if (!l.visible || !map || !mapPass || map.texture.type === THREE.FloatType) continue;
    for (const t of [map, mapPass]) {
      t.dispose();
      t.texture.type = THREE.FloatType;
      t.texture.needsUpdate = true;
    }
    changed = true;
  }
  if (changed) renderer.shadowMap.needsUpdate = true;
  return changed;
}
let pending = false;
function render() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    renderNow();
  });
}
window.addEventListener('resize', () => {
  if (currentView) setView(currentView); // fit the board to the new shape, such as a phone turned sideways
  render();
  if (photo.active) photoLoop();
});

initUI();
document.querySelector('aside').classList.remove('filling');
applyScene({ suggestLighting: !saved.light });
applyDeskmat();
build();
setView(params.get('view') ?? 'angled');
if (params.get('cam')) {
  const c = params.get('cam').split(',').map(Number);
  camera.position.set(c[0], c[1], c[2]);
  controls.target.set(c[3] ?? 0, c[4] ?? 0, c[5] ?? 0);
  controls.update();
  markView(null);
}
saveBuild(state, saved, { keep: ['theme', 'view', 'cam', 'photo'] }); // the link has the whole build from the start
if (params.get('photo') === '1') setPhoto(true);

// For automated checks
window.__mk = { state, build, setView, setPhoto, photo, renderNow, scene, camera, applyLighting, applyScene, applyDeskmat, light, renderer, sun, fixture, mirror };
