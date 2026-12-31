import { row } from '../lib/layout.js';

// Topre Realforce R4, tenkeyless, ANSI, in black (R4HD11 with 45 g switches, R4HD13 with 30 g).
// Layout measured (2026-12-31) from Topre's straight-down photo of it and the owner's own photos,
// at one key pitch = 19.05 mm: 18.5u x 6.5u, with half a unit between the F row and the number row
// and between the main keys and the navigation cluster. The published size is 366 x 146.5 x 39 mm.

const F = 0, N = 1.5, Q = 2.5, A = 3.5, Z = 4.5, B = 5.5;
const NAV = 15.5;
const m = { cluster: 'main' };
const nav = { cluster: 'nav' };

const keys = [
  ...row('F', F, 0, [
    ['esc', 'Esc'], { gap: 1 },
    ['f1', 'F1'], ['f2', 'F2'], ['f3', 'F3'], ['f4', 'F4'], { gap: 0.5 },
    ['f5', 'F5'], ['f6', 'F6'], ['f7', 'F7'], ['f8', 'F8'], { gap: 0.5 },
    ['f9', 'F9'], ['f10', 'F10'], ['f11', 'F11'], ['f12', 'F12'],
  ], m),
  ...row('F', F, NAV, [['prtsc', 'PrtSc'], ['scrlk', 'ScrLk'], ['pause', 'Pause']], nav),

  ...row('N', N, 0, [
    ['grave', '`'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['0', '0'], ['minus', '-'], ['equal', '='], ['bksp', 'Backspace', 2],
  ], m),
  ...row('N', N, NAV, [['ins', 'Ins'], ['home', 'Home'], ['pgup', 'PgUp']], nav),

  ...row('Q', Q, 0, [
    ['tab', 'Tab', 1.5], ['q', 'Q'], ['w', 'W'], ['e', 'E'], ['r', 'R'], ['t', 'T'], ['y', 'Y'],
    ['u', 'U'], ['i', 'I'], ['o', 'O'], ['p', 'P'], ['lbracket', '['], ['rbracket', ']'],
    ['backslash', '\\', 1.5],
  ], m),
  ...row('Q', Q, NAV, [['del', 'Del'], ['end', 'End'], ['pgdn', 'PgDn']], nav),

  ...row('A', A, 0, [
    ['caps', 'Caps', 1.75], ['a', 'A'], ['s', 'S'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'],
    ['j', 'J'], ['k', 'K'], ['l', 'L'], ['semicolon', ';'], ['quote', "'"], ['enter', 'Enter', 2.25],
  ], m),

  ...row('Z', Z, 0, [
    ['lshift', 'Shift', 2.25], ['z', 'Z'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['n', 'N'],
    ['m', 'M'], ['comma', ','], ['period', '.'], ['slash', '/'], ['rshift', 'Shift', 2.75],
  ], m),
  { id: 'up', label: '↑', x: NAV + 1, y: Z, w: 1, h: 1, row: 'Z', cluster: 'nav' },

  ...row('B', B, 0, [
    ['lctrl', 'Ctrl', 1.25], ['lwin', 'Win', 1.25], ['lalt', 'Alt', 1.25], ['space', '', 6.25],
    ['ralt', 'Alt', 1.25], ['rwin', 'Win', 1.25], ['fn', 'Fn', 1.25], ['rctrl', 'Ctrl', 1.25],
  ], m),
  ...row('B', B, NAV, [['left', '←'], ['down', '↓'], ['right', '→']], nav),
];

export default {
  id: 'realforce-r4-tkl',
  name: 'Topre Realforce R4 TKL',
  colourway: 'Black',
  // Topre switches: keycaps for MX stems don't fit
  mount: 'topre',
  setsNote: "GMK, MTNU and Keykobo caps don't fit this board.",
  size: { widthU: 18.5, heightU: 6.5 },
  keys,
  // what the case would look like spray painted
  finishes: {
    case: {
      label: 'Case colour',
      palette: 'montanaGold',
      stock: { label: 'Stock black', swatch: '#2a2b2d', plastic: true },
      default: 'stock',
      note: 'It covers the printed lettering too.',
    },
  },
  case: {
    windows: [
      { clusters: ['main'], fromX: 0, toX: 15 },
      { clusters: ['nav'], fromX: 15.5, toX: 18.5 },
    ],
    typingAngleDeg: 4.9,
    frontHeightMm: 18.7,
    // Published; the bezels are measured from Topre's top view, whose outline they add up to
    dimensionsMm: { width: 366, depth: 146.5, height: 39 },
    estimated: { bezelSideMm: 6.8, bezelTopMm: 15, bezelBottomMm: 7.65 },
    weightKgBuilt: 1.1,
    face: 'topre', // the lettering beside its lights (src/legends.js)
    materials: {
      case: { material: 'ABS plastic', finish: 'fine texture', colour: 'black' },
    },
  },
  sources: [
    'https://www.realforce.co.jp/en/products/series_r4.html',
    'https://pantheonkeys.com/products/topre-realforce-r4-tkl-wireless-keyboard',
  ],
};
