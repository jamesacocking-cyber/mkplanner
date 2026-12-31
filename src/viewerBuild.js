// The 3D viewer's build (board, keycap set, kits, finishes, scene, desk mat, cable, lighting, legends),
// remembered in this browser and kept in the page link.
//
// Link: board, set, scene, mat, cable, light, legends=0, then the board's finishes and the set's kits by
// their own ids (base=H-146, alphas=cyrillic). A kit whose id is also one of the board's finishes
// (Constellation and Analog Dreams both have an "accent") is written as kit-accent.
// Remembered: the same, with finishes kept for each board, kits for each set and the set for each
// kind of switch, so going back to a board or set finds it as it was left.
import { viewerBoards as boards } from '../data/boards/index.js';
import { keycapSets, setsFor, stemOf } from '../data/sets/index.js';

const KEY = 'mkplanner-viewer-build';

const text = (v) => (typeof v === 'string' ? v : undefined);
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** The set to show on a board, of those that fit it: the first of `ids` that does, else the one last used on such switches */
export function fittingSet(board, last, ...ids) {
  const fit = setsFor(board);
  return [...ids, last[stemOf(board)]].map((id) => fit.find((s) => s.id === id)).find(Boolean) ?? fit[0];
}

// What the link says goes first; what it leaves out comes from the remembered build. A link to a
// scene without a light gets that scene's own lighting, and one to a set alone opens on a board the
// set fits. The board and the set always fit each other; the other ids aren't checked here.
export function readBuild(params, stored) {
  const was = object(stored);
  const get = (k) => params.get(k) ?? text(was[k]);
  let board = boards.find((b) => b.id === get('board')) ?? boards[0];
  const linked = keycapSets.find((s) => s.id === params.get('set'));
  if (linked && !params.has('board') && !setsFor(board).includes(linked)) board = boards.find((b) => setsFor(b).includes(linked));
  const set = fittingSet(board, object(was.sets), params.get('set'), was.set);
  const build = {
    board: board.id,
    set: set.id,
    sets: { ...object(was.sets) },
    scene: get('scene'),
    mat: get('mat'),
    cable: get('cable'),
    light: params.get('light') ?? (params.has('scene') ? undefined : text(was.light)),
    legends: params.has('legends') ? params.get('legends') !== '0' : was.legends !== false,
    finish: { ...object(was.finish) },
    kits: { ...object(was.kits) },
  };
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
// browser's memory. `saved` is loadBuild's answer, which keeps up with the finishes, kits and sets.
export function saveBuild(state, saved, { store = false, keep = [] } = {}) {
  saved.finish[state.boardId] = { ...state.finish };
  saved.kits[state.setId] = { ...state.kits };
  saved.sets[stemOf(keycapSets.find((s) => s.id === state.setId))] = state.setId;
  if (store) {
    const { boardId: board, setId: set, scene, deskmat: mat, cable, lighting: light, legends } = state;
    try {
      localStorage.setItem(KEY, JSON.stringify({ board, set, scene, mat, cable, light, legends, finish: saved.finish, kits: saved.kits, sets: saved.sets }));
    } catch { /* storage unavailable */ }
  }
  if (window.claude) return; // the claude.ai copy's address isn't the one people see
  const q = buildQuery(state);
  const now = new URLSearchParams(location.search);
  for (const k of keep) if (now.has(k)) q.set(k, now.get(k));
  try { history.replaceState(null, '', `?${q}`); } catch { /* not allowed here */ }
}
