// GMK CYL Windbreaker (designer pwade3, Oblotzky Industries), the Base and Numpad kits.
//
// No colour codes are published: all eight colours are estimated from the official kit renders,
// taken down by as much as those renders brighten their white backdrop. Kitting from the same
// renders.
import { wordPrint } from './words.js';

export const COLOURS = {
  magenta: '#e352b0',
  pink: '#f9609f',
  teal: '#27b08c',
  green: '#98ec6c',
  purple: '#a07cf2',
  yellow: '#f6e425',
  cyan: '#1fbfd9',
  orange: '#fb9350',
};

// Each colour's legends
const LEGEND = {
  magenta: 'yellow', purple: 'yellow', orange: 'yellow', teal: 'orange', pink: 'green', yellow: 'green', green: 'magenta', cyan: 'purple',
};
const KEYS = {
  cyan: 'f1 f2 f3 f4 lalt ralt kp_slash kp_star kp_minus',
  yellow: 'f9 f10 f11 f12 lshift rshift kp_plus',
  purple: '1 2 3 4 5 6 7 8 9 0 lctrl rctrl kp3 kp5 kp6 kp7 kp8 kp9',
  teal: 'q w e r t a s d f g z x c v ins home pgup del end pgdn kp0 kp1 kp2 kp4 kp_dot',
  pink: 'y u i o p h j k l b n m',
  green: 'minus equal lbracket rbracket semicolon quote comma period slash space fn',
  orange: 'up down left right lwin rwin numlock',
};
const COLOUR_OF = Object.fromEntries(Object.entries(KEYS).flatMap(([colour, ids]) => ids.split(' ').map((id) => [id, colour])));
// The kit's extra nav keys, for the right-hand column of a 65%: key id and row
const COLUMN = { 'pgup Q': 'orange', 'pgdn A': 'cyan', 'end Z': 'yellow' };

export function windbreakerCap(key) {
  const { id, row } = key;
  // the rest (Esc, F5-F8, F13, Print to Pause, `, Tab, Caps, \, Backspace, Enter) is magenta
  const colour = COLUMN[`${id} ${row}`] ?? COLOUR_OF[id] ?? 'magenta';
  return {
    cap: COLOURS[colour], legend: COLOURS[LEGEND[colour]], kit: /^(kp|numlock)/.test(id) ? 'Numpad' : 'Base', print: wordPrint(key, 'Code'),
  };
}

export const windbreaker = {
  id: 'windbreaker',
  name: 'GMK CYL Windbreaker',
  designer: 'pwade3',
  profile: 'gmk-cherry',
  links: { page: 'https://oblotzky.industries/products/gmk-cyl-windbreaker' },
  kits: [
    { id: 'base', name: 'Base', price: 129, shown: true },
    { id: 'numpad', name: 'Numpad', price: 35, shown: true },
    { id: 'novelties', name: 'Novelties', price: 32, shown: false, note: 'not shown' },
    { id: 'nordeuk', name: 'NorDeUK', price: 45, shown: false, note: 'ISO keys, these boards are ANSI' },
  ],
  currency: '€',
  swatches: [
    ['magenta', 'M'], ['pink', 'P'], ['orange', 'O'], ['yellow', 'Y'], ['green', 'G'], ['teal', 'T'], ['cyan', 'C'], ['purple', 'V'],
  ].map(([colour, letter]) => ({ cap: COLOURS[colour], legend: COLOURS[LEGEND[colour]], letter, title: `${colour[0].toUpperCase()}${colour.slice(1)} (estimated)` })),
  colourNote: 'Colours estimated from the official kit renders; no codes are published.',
  options: [],
  legendStyle: { wordWeight: 0.12 },
  capFor: (key) => windbreakerCap(key),
};
