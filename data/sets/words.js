// What several sets share: which keys are light, and modifier, nav and numpad legends. Each
// function takes a resolved key (id, w, stepped) and returns its legend spec (see
// src/legends.js), or null where the key keeps its plain legend.
//   win    the word on the Windows key ('Super', 'Code')
//   words  words that differ from the usual ones, by key id

/** The keys a two-tone set usually has in its light colour: letters, numbers, F1 to F4 and F9 to F12 */
export const LIGHT_KEYS = /^([a-z0-9]|f([1-4]|9|1[0-2])|grave|minus|equal|lbracket|rbracket|backslash|semicolon|quote|comma|period|slash|space|kp[0-9]|kp_dot)$/;

const WORDS = {
  esc: 'Esc', prtsc: 'Print', scrlk: 'Scroll', pause: 'Pause', ins: 'Insert', home: 'Home', pgup: 'PgUp',
  del: 'Delete', end: 'End', pgdn: 'PgDn', numlock: 'Num', fn: 'Fn', lalt: 'Alt', ralt: 'Alt',
};
const OPERATORS = { kp_slash: '÷', kp_star: '×', kp_minus: '−', kp_plus: '+' };
const ICONS = { lshift: 'shift', rshift: 'shift', caps: 'caps', tab: 'tab', bksp: 'bksp', enter: 'enter', kp_enter: 'kpenter' };

function smallKey(key, win, words, extra) {
  const ctrl = key.w <= 1 ? 'Ctrl' : 'Control';
  const text = { ...WORDS, lctrl: ctrl, rctrl: ctrl, lwin: win, rwin: win, ...words }[key.id];
  if (text) return { kind: 'text', text, ...extra };
  return OPERATORS[key.id] ? { kind: 'alpha', text: OPERATORS[key.id] } : null;
}

/** Words, with an arrow beside them on the big keys: "← Backspace", "⇧ Shift", "↵ Enter" */
export function wordPrint(key, win, words = {}) {
  switch (key.id) {
    case 'bksp': return { kind: 'icontext', icon: 'bksp', text: 'Backspace' };
    case 'enter': return { kind: 'icontext', icon: 'enter', text: 'Enter' };
    case 'lshift': case 'rshift': return { kind: 'icontext', icon: 'shift', text: 'Shift' };
    case 'tab': return { kind: 'tabtext', text: 'Tab' };
    case 'kp_enter': return { kind: 'textover', text: 'Enter' };
    default: return smallKey(key, win, { caps: key.stepped ? 'Caps\nLock' : 'Caps Lock', ...words });
  }
}

/** Arrows alone on the big keys, words on the rest (extra: spec fields for the words) */
export function iconPrint(key, win, words = {}, extra = {}) {
  if (ICONS[key.id]) return { kind: 'icon', icon: ICONS[key.id] };
  return smallKey(key, win, words, extra);
}
