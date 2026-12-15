import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { boards } from '../data/boards/index.js';
import { profiles } from '../data/profiles/index.js';
import { UNIT_MM, resolveKeys, defaultOptions, capSpec } from '../data/lib/layout.js';
import { keycapGeometry } from './keycap.js';
import { buildCase, CAP_BOTTOM_Y } from './case.js';
import { caseStyle, colourways, keyCategory } from './styles.js';

const deg = (d) => (d * Math.PI) / 180;

// ---------------------------------------------------------------- state
const params = new URLSearchParams(location.search);
const state = {
  boardId: params.get('board') ?? boards[0].id,
  profileId: params.get('profile') ?? profiles[0].id,
  colourway: params.get('colourway') ?? 'beige',
  legends: params.get('legends') !== '0',
  options: {},
};

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdedfe2);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 5, 5000);
const controls = new OrbitControls(camera, canvas);
controls.addEventListener('change', render);

const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-150, 420, 260);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -320, right: 320, top: 200, bottom: -200, near: 10, far: 1200 });
sun.shadow.radius = 4;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9590, 0.35));

const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: 0.18 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

let boardGroup = null;

// ---------------------------------------------------------------- legends
function legendTexture(text, colours, wU, hU, category) {
  const px = 96;
  const c = document.createElement('canvas');
  c.width = Math.round(px * wU);
  c.height = Math.round(px * hU);
  const g = c.getContext('2d');
  g.fillStyle = colours.cap;
  g.fillRect(0, 0, c.width, c.height);
  if (text && state.legends) {
    g.fillStyle = colours.legend;
    const big = category === 'alpha' && text.length <= 2;
    g.font = `${big ? 34 : 19}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.textBaseline = 'top';
    if (big) g.fillText(text.toUpperCase(), 22, 18);
    else g.fillText(text, 18, 20);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------- build
function currentBoard() { return boards.find((b) => b.id === state.boardId) ?? boards[0]; }
function currentProfile() { return profiles.find((p) => p.id === state.profileId) ?? profiles[0]; }

function disposeGroup(group) {
  group.traverse((o) => {
    if (o.material) {
      for (const m of [].concat(o.material)) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
    if (o.geometry && !o.geometry.userData.cached) o.geometry.dispose();
  });
}

function build() {
  const board = currentBoard();
  const profile = currentProfile();
  const keys = resolveKeys(board, state.options);
  const scheme = colourways[state.colourway] ?? colourways.beige;

  if (boardGroup) {
    scene.remove(boardGroup);
    disposeGroup(boardGroup);
  }
  boardGroup = new THREE.Group();

  // Key area bounds in units -> deck mm (centred)
  const ux0 = Math.min(...keys.map((k) => k.x)), ux1 = Math.max(...keys.map((k) => k.x + k.w));
  const uy0 = Math.min(...keys.map((k) => k.y)), uy1 = Math.max(...keys.map((k) => k.y + k.h));
  const offX = ((ux0 + ux1) / 2) * UNIT_MM, offZ = ((uy0 + uy1) / 2) * UNIT_MM;
  const toDeck = (ux, uy) => ({ x: ux * UNIT_MM - offX, z: uy * UNIT_MM - offZ });

  const est = board.case.estimated ?? {};
  const side = est.bezelSideMm ?? 8, top = est.bezelTopMm ?? 8, bottom = est.bezelBottomMm ?? 8;
  const a = toDeck(ux0, uy0), b = toDeck(ux1, uy1);
  const bounds = { x0: a.x - side, x1: b.x + side, z0: a.z - top, z1: b.z + bottom };

  // Windows: bounding box of the keys in each window's clusters (handles southpaw numpads)
  const windows = board.case.windows.map((w) => {
    const ks = keys.filter((k) => w.clusters.includes(k.cluster));
    const p = toDeck(Math.min(...ks.map((k) => k.x)), Math.min(...ks.map((k) => k.y)));
    const q = toDeck(Math.max(...ks.map((k) => k.x + k.w)), Math.max(...ks.map((k) => k.y + k.h)));
    return { x0: p.x - 0.5, z0: p.z - 0.5, x1: q.x + 0.5, z1: q.z + 0.5 };
  });

  // Deck frame: tilted by the typing angle, front-top edge at the case's front height
  const angle = deg(board.case.typingAngleDeg);
  const frontH = board.case.frontHeightMm ?? est.frontHeightMm ?? 18;
  const deckY = frontH + bounds.z1 * Math.sin(angle);
  const deck = {
    deckYForWorldY: (worldY, z) => (worldY - deckY + z * Math.sin(angle)) / Math.cos(angle),
  };
  const deckGroup = new THREE.Group();
  deckGroup.rotation.x = angle;
  deckGroup.position.y = deckY;
  boardGroup.add(deckGroup);

  deckGroup.add(buildCase(bounds, windows, caseStyle(board), deck));

  // Keycaps
  const isPBT = /PBT/.test(profile.material);
  for (const k of keys) {
    if (k.blocked) {
      // a blocker: flat piece of bezel over the key position
      const p = toDeck(k.x, k.y);
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(k.w * UNIT_MM + 1, 1.2, k.h * UNIT_MM + 1),
        caseStyle(board).bezel,
      );
      blk.position.set(p.x + (k.w * UNIT_MM) / 2, -0.6, p.z + (k.h * UNIT_MM) / 2);
      deckGroup.add(blk);
      continue;
    }
    const sculpt = profile.rowAssignment[k.row];
    const geo = keycapGeometry(profile, sculpt, k.w, k.h);
    geo.userData.cached = true;
    const cat = keyCategory(k);
    const colours = scheme[cat];
    const base = { roughness: isPBT ? 0.72 : 0.38, metalness: 0 };
    const sideMat = new THREE.MeshStandardMaterial({ ...base, color: colours.cap });
    const topMat = new THREE.MeshStandardMaterial({ ...base, map: legendTexture(k.label, colours, k.w, k.h, cat) });
    const mesh = new THREE.Mesh(geo, [sideMat, topMat]);
    const p = toDeck(k.x + k.w / 2, k.y + k.h / 2);
    mesh.position.set(p.x, CAP_BOTTOM_Y, p.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.key = k;
    deckGroup.add(mesh);
  }

  scene.add(boardGroup);
  updateCapsTable(board, profile, keys);
  render();
}

// ---------------------------------------------------------------- camera presets
// Directions from the target; the distance is fitted so the whole board is in view.
const views = {
  angled: { dir: [0, 0.68, 0.73], target: [0, 10, 8] },
  top: { dir: [0, 1, 0.001], target: [0, 0, 0] },
  side: { dir: [1, 0.12, 0], target: [0, 15, 0] },
  front: { dir: [0, 0.17, 1], target: [0, 15, 0] },
};
function setView(name) {
  const board = currentBoard();
  const v = views[name] ?? views.angled;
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
  render();
}

// ---------------------------------------------------------------- UI
const $ = (id) => document.getElementById(id);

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

function buildOptionsUI() {
  const board = currentBoard();
  state.options = { ...defaultOptions(board) };
  const box = $('options');
  box.innerHTML = '';
  for (const [group, o] of Object.entries(board.options ?? {})) {
    const label = document.createElement('label');
    label.textContent = o.label;
    const sel = document.createElement('select');
    fillSelect(sel, Object.entries(o.choices), state.options[group]);
    sel.addEventListener('change', () => { state.options[group] = sel.value; build(); });
    label.appendChild(sel);
    box.appendChild(label);
  }
  $('board-notes').textContent =
    `${board.colourway} · ${board.case.typingAngleDeg}° typing angle`;
}

function updateCapsTable(board, profile, keys) {
  const counts = new Map();
  for (const k of keys) {
    if (k.blocked) continue;
    const s = capSpec(k, profile);
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const rows = [...counts.entries()].sort((a, b) => {
    const [wa, ra] = [parseFloat(a[0]), a[0].split(' ').find((p) => p.startsWith('R'))];
    const [wb, rb] = [parseFloat(b[0]), b[0].split(' ').find((p) => p.startsWith('R'))];
    return ra.localeCompare(rb) || wa - wb;
  });
  $('caps').innerHTML =
    `<div class="caps-total">${keys.filter((k) => !k.blocked).length} caps</div>` +
    rows.map(([s, n]) => `<div><span>${s.replace(' x', ' × ').replace('x2u', '2u tall')}</span><b>${n}</b></div>`).join('');
  $('profile-notes').textContent = profile.confidence;
}

function initUI() {
  fillSelect($('board'), boards.map((b) => [b.id, b.name]), state.boardId);
  fillSelect($('profile'), profiles.map((p) => [p.id, p.name]), state.profileId);
  fillSelect($('colourway'), Object.entries(colourways).map(([id, c]) => [id, c.name]), state.colourway);
  $('legends').checked = state.legends;

  $('board').addEventListener('change', (e) => { state.boardId = e.target.value; buildOptionsUI(); build(); setView('angled'); });
  $('profile').addEventListener('change', (e) => { state.profileId = e.target.value; build(); });
  $('colourway').addEventListener('change', (e) => { state.colourway = e.target.value; build(); });
  $('legends').addEventListener('change', (e) => { state.legends = e.target.checked; build(); });
  for (const btn of document.querySelectorAll('[data-view]')) btn.addEventListener('click', () => setView(btn.dataset.view));
  buildOptionsUI();
}

// ---------------------------------------------------------------- render loop (on demand)
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}
let pending = false;
function render() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    resize();
    renderer.render(scene, camera);
  });
}
window.addEventListener('resize', render);

initUI();
build();
setView(params.get('view') ?? 'angled');
if (params.get('cam')) {
  const c = params.get('cam').split(',').map(Number);
  camera.position.set(c[0], c[1], c[2]);
  controls.target.set(c[3] ?? 0, c[4] ?? 0, c[5] ?? 0);
  controls.update();
}

// For automated checks
window.__mk = { state, build, setView, renderNow: () => { resize(); renderer.render(scene, camera); }, scene, camera };
