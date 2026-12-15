import { row } from '../lib/layout.js';

// Qwertykeys Neo65, black anodised.
// Layout measured from Qwertykeys' "Wired Hot Swap layouts" diagram (2634 × 1564 px,
// 122 px per unit) hosted by Divinikey (Dec 2026).
//
// 65% with Esc in the number row, 4-key right column (Del, PgUp, PgDn, End),
// 1.75u right shift, and a 1.25u-modifier bottom row with a 0.5u gap before the arrows.
// Owner's board uses the wired hotswap PCB, so this is the full layout they need.
// The tri-mode and solder PCBs also offer ISO and a 7u bottom row; those are not
// modelled yet because the diagram is too low-resolution to read exact sizes.

const N = 0, Q = 1, A = 2, Z = 3, B = 4;
const m = { cluster: 'main' };

const keys = [
  ...row('N', N, 0, [
    ['esc', 'Esc'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['0', '0'], ['minus', '-'], ['equal', '='],
  ], m),
  { id: 'bksp', label: 'Backspace', x: 13, y: N, w: 2, h: 1, row: 'N', cluster: 'main', when: { backspace: ['full'] } },
  { id: 'bksp_split_l', label: '\\', x: 13, y: N, w: 1, h: 1, row: 'N', cluster: 'main', when: { backspace: ['split'] } },
  { id: 'bksp_split_r', label: 'Bksp', x: 14, y: N, w: 1, h: 1, row: 'N', cluster: 'main', when: { backspace: ['split'] } },
  { id: 'del', label: 'Del', x: 15, y: N, w: 1, h: 1, row: 'N', cluster: 'nav' },

  ...row('Q', Q, 0, [
    ['tab', 'Tab', 1.5], ['q', 'Q'], ['w', 'W'], ['e', 'E'], ['r', 'R'], ['t', 'T'], ['y', 'Y'],
    ['u', 'U'], ['i', 'I'], ['o', 'O'], ['p', 'P'], ['lbracket', '['], ['rbracket', ']'],
    ['backslash', '\\', 1.5],
  ], m),
  { id: 'pgup', label: 'PgUp', x: 15, y: Q, w: 1, h: 1, row: 'Q', cluster: 'nav' },

  ...row('A', A, 0, [
    ['caps', 'Caps', 1.75], ['a', 'A'], ['s', 'S'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'],
    ['j', 'J'], ['k', 'K'], ['l', 'L'], ['semicolon', ';'], ['quote', "'"], ['enter', 'Enter', 2.25],
  ], m),
  { id: 'pgdn', label: 'PgDn', x: 15, y: A, w: 1, h: 1, row: 'A', cluster: 'nav' },

  ...row('Z', Z, 0, [
    ['lshift', 'Shift', 2.25], ['z', 'Z'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['n', 'N'],
    ['m', 'M'], ['comma', ','], ['period', '.'], ['slash', '/'], ['rshift', 'Shift', 1.75],
  ], m),
  { id: 'up', label: '↑', x: 14, y: Z, w: 1, h: 1, row: 'Z', cluster: 'nav' },
  { id: 'end', label: 'End', x: 15, y: Z, w: 1, h: 1, row: 'Z', cluster: 'nav' },

  ...row('B', B, 0, [
    ['lctrl', 'Ctrl', 1.25], ['lwin', 'Win', 1.25], ['lalt', 'Alt', 1.25], ['space', '', 6.25],
    ['ralt', 'Alt', 1.25], ['fn', 'Fn', 1.25],
  ], m),
  ...row('B', B, 13, [['left', '←'], ['down', '↓'], ['right', '→']], { cluster: 'nav' }),
];

export default {
  id: 'neo65',
  name: 'Qwertykeys Neo65',
  colourway: 'Black',
  size: { widthU: 16, heightU: 5 },
  keys,
  options: {
    backspace: { label: 'Backspace', choices: { full: '2u', split: 'Split (2 × 1u)' }, default: 'full' },
  },
  case: {
    windows: [{ clusters: ['main', 'nav'], fromX: 0, toX: 16 }],
    typingAngleDeg: 8,
    frontHeightMm: 17,
    // Official overall footprint: 310.35 × 107.8 mm. Layout is 304.8 × 95.25 mm, so the
    // side bezels are ~2.8 mm; the top/bottom split of the remaining 12.55 mm is estimated.
    dimensionsMm: { width: 310.35, depth: 107.8 },
    estimated: { bezelSideMm: 2.775, bezelTopMm: 7.3, bezelBottomMm: 5.25 },
    weightKgBuilt: 1.32,
    materials: {
      case: { material: 'aluminium', finish: 'black anodised', colour: '#1b1c1e' },
    },
  },
  sources: [
    'https://divinikey.com/products/qwertykeys-neo65-case-and-weight',
    'https://divinikey.com/products/qwertykeys-neo65-pcb',
    'https://cdn.shopify.com/s/files/1/0275/3649/0561/files/Wired_Hot_Swap_layouts_Neo65.webp',
    'https://cdn.shopify.com/s/files/1/0275/3649/0561/files/Tri-Mode_and_Solder_layouts_Neo65.webp',
  ],
};
