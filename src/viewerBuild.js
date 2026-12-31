// The 3D viewer's build (board, keycap set, kits, finishes, scene, desk mat, cable, lighting, legends),
// remembered in this browser and kept in the page link.
//
// Link: board, set, scene, mat, cable, light, legends=0, then the board's finishes and the set's kits by
// their own ids (base=H-146, alphas=cyrillic). A kit whose id is also one of the board's finishes
// (Constellation and Analog Dreams both have an "accent") is written as kit-accent.
// Remembered: the same, with finishes kept for each board and kits for each set, so going back to
// a board or set finds it as it was left.
import { viewerBoards as boards } from '../data/boards/index.js';
import { keycapSets } from '../data/sets/index.js';

const KEY = 'mkplanner-viewer-build';

const text = (v) => (typeof v === 'string' ? v : undefined);
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

// What the link says goes first; what it leaves out comes from the remembered build. A link to a
// scene without a light gets that scene's own lighting. Ids aren't checked here.
export function readBuild(params, stored) {
  const was = object(stored);
  const get = (k) => params.get(k) ?? text(was[k]);
  const build = {
    board: get('board') ?? boards[0].id,
    set: get('set') ?? keycapSets[0].id,
    scene: get('scene'),
    mat: get('mat'),
    cable: get('cable'),
    light: params.get('light') ?? (params.has('scene') ? undefined : text(was.light)),
    legends: params.has('legends') ? params.get('legends') !== '0' : was.legends !== false,
    finish: { ...object(was.finish) },
    kits: { ...object(was.kits) },
  };
  const board = boards.find((b) => b.id === build.board) ?? boards[0];
  const set = keycapSets.find((s) => s.id === build.set) ?? keycapSets[0];
  for (const group of Object.keys(board.finishes ?? {})) {
    if (params.has(group)) build.finish[board.id] = { ...object(build.finish[board.id]), [group]: params.get(group) };
  }
  for (const o of set.options) {
    const v = params.get(`kit-${o.id}`) ?? params.get(o.id);
    if (o.choices.some(([id]) => id === v)) build.kits[set.id] = { ...object(build.kits[set.id]), [o.id]: v };
  }
  return build;
}

export function buildQuery(state) {
  const q = new URLSearchParams({ board: state.boardId, set: state.setId, scene: state.scene, mat: state.deskmat, cable: state.cable, light: state.lighting });
  q.set('legends', state.legends ? '1' : '0');
  for (const [k, v] of Object.entries(state.finish)) q.set(k, v);
  for (const [k, v] of Object.entries(state.kits)) q.set(q.has(k) ? `kit-${k}` : k, v);
  return q;
}

export function loadBuild(params) {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage unavailable or unreadable */ }
  return readBuild(params, stored);
}

// Puts the build in the page link (with the link's `keep` parameters) and, with store, in the
// browser's memory. `saved` is loadBuild's answer, which keeps up with the finishes and kits.
export function saveBuild(state, saved, { store = false, keep = [] } = {}) {
  saved.finish[state.boardId] = { ...state.finish };
  saved.kits[state.setId] = { ...state.kits };
  if (store) {
    const { boardId: board, setId: set, scene, deskmat: mat, cable, lighting: light, legends } = state;
    try {
      localStorage.setItem(KEY, JSON.stringify({ board, set, scene, mat, cable, light, legends, finish: saved.finish, kits: saved.kits }));
    } catch { /* storage unavailable */ }
  }
  if (window.claude) return; // the claude.ai copy's address isn't the one people see
  const q = buildQuery(state);
  const now = new URLSearchParams(location.search);
  for (const k of keep) if (now.has(k)) q.set(k, now.get(k));
  try { history.replaceState(null, '', `?${q}`); } catch { /* not allowed here */ }
}
