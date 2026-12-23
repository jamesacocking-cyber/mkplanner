import { row } from '../lib/layout.js';

// AEBoards Constellation, polycarbonate case.
// Layout from the QMK firmware definition (keyboards/aeboards/constellation/rev3/keyboard.json,
// LAYOUT_65_ansi_rwkl and _split_bs) and AEBoards product photos (Dec 2026).
//
// 65% fixed layout, no blockers: 1.75u right shift, two 1.5u right modifiers
// (Alt, Ctrl) directly before the arrows, and a 4-key right column (Home, PgUp, PgDn, End
// in AEBoards' photos).

const N = 0, Q = 1, A = 2, Z = 3, B = 4;
const m = { cluster: 'main' };

const keys = [
  ...row('N', N, 0, [
    ['esc', 'Esc'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['0', '0'], ['minus', '-'], ['equal', '='],
  ], m),
  { id: 'bksp', label: 'Backspace', x: 13, y: N, w: 2, h: 1, row: 'N', cluster: 'main' },
  { id: 'home', label: 'Home', x: 15, y: N, w: 1, h: 1, row: 'N', cluster: 'nav' },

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
    ['ralt', 'Alt', 1.5], ['rctrl', 'Ctrl', 1.5],
  ], m),
  ...row('B', B, 13, [['left', '←'], ['down', '↓'], ['right', '→']], { cluster: 'nav' }),
];

export default {
  id: 'constellation',
  name: 'AEBoards Constellation',
  colourway: 'Polycarbonate',
  size: { widthU: 16, heightU: 5 },
  keys,
  // Finish choices (owner's request, 2026-12-15): the accent piece and the plate can be
  // brass or anodised in these colours (the shop's blue is a navy). Plates default to black on every board.
  finishes: {
    accent: {
      label: 'Accent colour',
      choices: { brass: 'Brass', red: 'Red', blue: 'Navy blue', green: 'Green', lilac: 'Lilac' },
      default: 'brass',
    },
    plate: {
      label: 'Plate colour',
      choices: { black: 'Black', red: 'Red', blue: 'Navy blue', green: 'Green', lilac: 'Lilac' },
      default: 'black',
    },
  },
  case: {
    windows: [{ clusters: ['main', 'nav'], fromX: 0, toX: 16 }],
    typingAngleDeg: 7,
    // From AEBoards' render CAD (models/constellation.json): 323.6 × 120.1 mm footprint,
    // ~9.4 mm side bezels, ~12.4 mm front and back, case top 7.8 mm above the plate.
    dimensionsMm: { width: 323.6, depth: 120.1 },
    materials: {
      case: { material: 'polycarbonate', finish: 'clear / frosted', colour: '#eef2f4', opacity: 0.45 },
    },
  },
  sources: [
    'https://raw.githubusercontent.com/qmk/qmk_firmware/master/keyboards/aeboards/constellation/rev3/keyboard.json',
    'https://aeboards.com (Constellation page, product photos)',
    'https://milktooth.com/catalog/item/aeboards-constellation-0291-polycarbonate',
    'https://keyboardtreehouse.com/products/constellation-interchangeable-accents (accent colours)',
    'https://keyboardtreehouse.com/products/constellation-aluminium-plate (plate colours)',
    'AEBoards resources page: CONSTELLATION_RENDER_FILES.rar (STEP files for top, bottom, weight, accents, plate)',
  ],
};
