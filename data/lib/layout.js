// Helpers for describing keyboard layouts in key units (1u = 19.05 mm).
//
// A layout is a list of keys. Each key has:
//   id     unique id within the board (e.g. "lshift", "lshift_iso")
//   label  legend text used for previews (not the keycap set's legend)
//   x, y   top-left position in units
//   w, h   size in units (default 1)
//   row    physical keyboard row: "F" (function), "N" (number), "Q", "A", "Z", "B" (bottom)
//          A profile maps these to sculpt rows (R1..R4). Tall keys use the row of their top half.
//   cluster  "main", "nav" or "numpad"
//   shape  optional special shape: "iso_enter"
//   stepped optional true for a stepped Caps Lock
//   when   optional { optionGroup: [choices...] } — key only exists when every
//          listed group is set to one of the listed choices
//   blocked optional { optionGroup: [choices...] } — position exists on the PCB but is
//          covered by the case (e.g. WKL blockers) for those choices

export const UNIT_MM = 19.05;

/**
 * Lay keys out left-to-right along one row.
 * items: [id, label, w] tuples, { gap: n } spacers, or full key objects
 * (a key object may set its own x to jump to a position).
 */
export function row(rowName, y, startX, items, defaults = {}) {
  const keys = [];
  let x = startX;
  for (const item of items) {
    if (item && typeof item === 'object' && !Array.isArray(item) && 'gap' in item) {
      x += item.gap;
      continue;
    }
    let key;
    if (Array.isArray(item)) {
      const [id, label, w = 1] = item;
      key = { id, label, w };
    } else {
      key = { ...item };
    }
    if (key.x === undefined) key.x = x;
    key.y = key.y ?? y;
    key.w = key.w ?? 1;
    key.h = key.h ?? 1;
    key.row = key.row ?? rowName;
    Object.assign(key, { ...defaults, ...key });
    keys.push(key);
    x = key.x + key.w;
  }
  return keys;
}

/** Default option choices for a board. */
export function defaultOptions(board) {
  return Object.fromEntries(
    Object.entries(board.options ?? {}).map(([group, o]) => [group, o.default])
  );
}

function matches(cond, options) {
  if (!cond) return true;
  return Object.entries(cond).every(([group, choices]) => choices.includes(options[group]));
}

/**
 * Resolve the keys that are physically present for a set of option choices.
 * Returns keys with positions adjusted for options like a left-hand numpad.
 * Keys hidden behind a case blocker are returned with blocked: true so a viewer
 * can draw the blocker instead of a cap.
 */
export function resolveKeys(board, options = defaultOptions(board)) {
  const opts = { ...defaultOptions(board), ...options };
  const out = [];
  for (const key of board.keys) {
    if (!matches(key.when, opts)) continue;
    const isBlocked = key.blocked ? matches(key.blocked, opts) : false;
    out.push({ ...key, blocked: isBlocked, when: undefined });
  }
  if (southpawActive(board, opts)) {
    const sp = board.southpaw;
    for (const k of out) {
      if (k.cluster === sp.cluster) k.x = k.x - sp.fromX + sp.toX;
      else k.x += sp.shiftOthers;
    }
  }
  return out;
}

/** True when the board's numpad is moved to the left (fixed, or chosen by an option). */
export function southpawActive(board, options = defaultOptions(board)) {
  const sp = board.southpaw;
  return Boolean(sp && (sp.always || options[sp.option] === sp.choice));
}

/** Every combination of option choices for a board. */
export function allOptionCombos(board) {
  let combos = [{}];
  for (const [group, o] of Object.entries(board.options ?? {})) {
    const next = [];
    for (const c of combos) for (const choice of Object.keys(o.choices)) next.push({ ...c, [group]: choice });
    combos = next;
  }
  return combos;
}

/** The cap a key needs: size, sculpt row and special shape. Used to match keycap kits. */
export function capSpec(key, profile) {
  const sculpt = profile.rowAssignment[key.row];
  const parts = [`${key.w}u`];
  if (key.h !== 1) parts.push(`x${key.h}u`);
  parts.push(sculpt);
  if (key.shape) parts.push(key.shape);
  if (key.stepped) parts.push('stepped');
  return parts.join(' ');
}
