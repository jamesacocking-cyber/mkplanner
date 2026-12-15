import { row } from '../lib/layout.js';

// Bowl Keyboards Pangea (full size), Glacier colourway.
// Layout read from the official hotswap and solder PCB layout diagrams on
// bowlkeyboards.com/pages/pangea-full-size (Dec 2026). Positions are in units.
//
// Notable features:
// - Compact F row: 0.25u gaps between groups, plus an extra 1u key above Backspace.
// - F row sits 0.25u above the number row.
// - Nav cluster is 3 columns (0.25u gap from main), numpad is 4 columns (0.25u gap from nav),
//   and the numpad has an extra row of 4 keys level with the F row.
// - Bottom row is 1.5 / 1 / 1.5 / 7u / 1.5 / 1 / 1.5. The case frame decides which keys show:
//   WK shows all, WKL blocks the two 1u keys, HHKB blocks the two outer 1.5u keys.
// - The numpad can be moved to the left (southpaw) without extra parts.

const F = 0, N = 1.25, Q = 2.25, A = 3.25, Z = 4.25, B = 5.25;
const NAV = 15.25, NP = 18.5;

const main = { cluster: 'main' };
const nav = { cluster: 'nav' };
const np = { cluster: 'numpad' };

const keys = [
  // ---- F row
  ...row('F', F, 0, [
    ['esc', 'Esc'], { gap: 0.25 },
    ['f1', 'F1'], ['f2', 'F2'], ['f3', 'F3'], ['f4', 'F4'], { gap: 0.25 },
    ['f5', 'F5'], ['f6', 'F6'], ['f7', 'F7'], ['f8', 'F8'], { gap: 0.25 },
    ['f9', 'F9'], ['f10', 'F10'], ['f11', 'F11'], ['f12', 'F12'], { gap: 0.25 },
    ['f13', 'F13'],
  ], main),
  ...row('F', F, NAV, [['prtsc', 'PrtSc'], ['scrlk', 'ScrLk'], ['pause', 'Pause']], nav),
  ...row('F', F, NP, [['np_top1', ''], ['np_top2', ''], ['np_top3', ''], ['np_top4', '']], np),

  // ---- Number row
  ...row('N', N, 0, [
    ['grave', '`'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['0', '0'], ['minus', '-'], ['equal', '='],
  ], main),
  { id: 'bksp', label: 'Backspace', x: 13, y: N, w: 2, h: 1, row: 'N', cluster: 'main', when: { backspace: ['full'] } },
  { id: 'bksp_split_l', label: '\\', x: 13, y: N, w: 1, h: 1, row: 'N', cluster: 'main', when: { backspace: ['split'] } },
  { id: 'bksp_split_r', label: 'Bksp', x: 14, y: N, w: 1, h: 1, row: 'N', cluster: 'main', when: { backspace: ['split'] } },
  ...row('N', N, NAV, [['ins', 'Ins'], ['home', 'Home'], ['pgup', 'PgUp']], nav),
  ...row('N', N, NP, [['numlock', 'Num'], ['kp_slash', '/'], ['kp_star', '*'], ['kp_minus', '-']], np),

  // ---- Q row
  ...row('Q', Q, 0, [
    ['tab', 'Tab', 1.5], ['q', 'Q'], ['w', 'W'], ['e', 'E'], ['r', 'R'], ['t', 'T'], ['y', 'Y'],
    ['u', 'U'], ['i', 'I'], ['o', 'O'], ['p', 'P'], ['lbracket', '['], ['rbracket', ']'],
  ], main),
  { id: 'backslash', label: '\\', x: 13.5, y: Q, w: 1.5, h: 1, row: 'Q', cluster: 'main', when: { enter: ['ansi'] } },
  { id: 'enter_iso', label: 'Enter', x: 13.5, y: Q, w: 1.5, h: 2, row: 'Q', shape: 'iso_enter', cluster: 'main', when: { enter: ['iso'] } },
  ...row('Q', Q, NAV, [['del', 'Del'], ['end', 'End'], ['pgdn', 'PgDn']], nav),
  ...row('Q', Q, NP, [['kp7', '7'], ['kp8', '8'], ['kp9', '9']], np),
  { id: 'kp_plus', label: '+', x: NP + 3, y: Q, w: 1, h: 2, row: 'Q', cluster: 'numpad', when: { numpadPlus: ['full'] } },
  { id: 'kp_plus_split_t', label: '+', x: NP + 3, y: Q, row: 'Q', w: 1, h: 1, cluster: 'numpad', when: { numpadPlus: ['split'] } },
  { id: 'kp_plus_split_b', label: '', x: NP + 3, y: A, row: 'A', w: 1, h: 1, cluster: 'numpad', when: { numpadPlus: ['split'] } },

  // ---- A (home) row
  { id: 'caps', label: 'Caps', x: 0, y: A, w: 1.75, h: 1, row: 'A', cluster: 'main', when: { capsLock: ['normal'] } },
  { id: 'caps_stepped', label: 'Caps', x: 0, y: A, w: 1.75, h: 1, row: 'A', stepped: true, cluster: 'main', when: { capsLock: ['stepped'] } },
  ...row('A', A, 1.75, [
    ['a', 'A'], ['s', 'S'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'], ['j', 'J'],
    ['k', 'K'], ['l', 'L'], ['semicolon', ';'], ['quote', "'"],
  ], main),
  { id: 'enter', label: 'Enter', x: 12.75, y: A, w: 2.25, h: 1, row: 'A', cluster: 'main', when: { enter: ['ansi'] } },
  { id: 'iso_hash', label: '#', x: 12.75, y: A, w: 1, h: 1, row: 'A', cluster: 'main', when: { enter: ['iso'] } },
  ...row('A', A, NP, [['kp4', '4'], ['kp5', '5'], ['kp6', '6']], np),

  // ---- Z row
  { id: 'lshift', label: 'Shift', x: 0, y: Z, w: 2.25, h: 1, row: 'Z', cluster: 'main', when: { enter: ['ansi'] } },
  { id: 'lshift_iso', label: 'Shift', x: 0, y: Z, w: 1.25, h: 1, row: 'Z', cluster: 'main', when: { enter: ['iso'] } },
  { id: 'iso_backslash', label: '\\', x: 1.25, y: Z, w: 1, h: 1, row: 'Z', cluster: 'main', when: { enter: ['iso'] } },
  ...row('Z', Z, 2.25, [
    ['z', 'Z'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['n', 'N'], ['m', 'M'],
    ['comma', ','], ['period', '.'], ['slash', '/'],
  ], main),
  { id: 'rshift', label: 'Shift', x: 12.25, y: Z, w: 2.75, h: 1, row: 'Z', cluster: 'main', when: { rightShift: ['full'] } },
  { id: 'rshift_split', label: 'Shift', x: 12.25, y: Z, w: 1.75, h: 1, row: 'Z', cluster: 'main', when: { rightShift: ['split'] } },
  { id: 'rshift_fn', label: 'Fn', x: 14, y: Z, w: 1, h: 1, row: 'Z', cluster: 'main', when: { rightShift: ['split'] } },
  { id: 'up', label: '↑', x: NAV + 1, y: Z, w: 1, h: 1, row: 'Z', cluster: 'nav' },
  ...row('Z', Z, NP, [['kp1', '1'], ['kp2', '2'], ['kp3', '3']], np),
  { id: 'kp_enter', label: 'Enter', x: NP + 3, y: Z, w: 1, h: 2, row: 'Z', cluster: 'numpad', when: { numpadEnter: ['full'] } },
  { id: 'kp_enter_split_t', label: '', x: NP + 3, y: Z, w: 1, h: 1, row: 'Z', cluster: 'numpad', when: { numpadEnter: ['split'] } },
  { id: 'kp_enter_split_b', label: 'Enter', x: NP + 3, y: B, w: 1, h: 1, row: 'B', cluster: 'numpad', when: { numpadEnter: ['split'] } },

  // ---- Bottom row (frame decides which positions are capped)
  { id: 'lctrl', label: 'Ctrl', x: 0, y: B, w: 1.5, h: 1, row: 'B', cluster: 'main', blocked: { frame: ['hhkb'] } },
  { id: 'lwin', label: 'Win', x: 1.5, y: B, w: 1, h: 1, row: 'B', cluster: 'main', when: { frame: ['wk', 'wkl'] }, blocked: { frame: ['wkl'] } },
  { id: 'lalt_hhkb', label: 'Alt', x: 1.5, y: B, w: 1, h: 1, row: 'B', cluster: 'main', when: { frame: ['hhkb'] } },
  { id: 'lalt', label: 'Alt', x: 2.5, y: B, w: 1.5, h: 1, row: 'B', cluster: 'main', when: { frame: ['wk', 'wkl'] } },
  { id: 'lwin_hhkb', label: 'Win', x: 2.5, y: B, w: 1.5, h: 1, row: 'B', cluster: 'main', when: { frame: ['hhkb'] } },
  { id: 'space', label: '', x: 4, y: B, w: 7, h: 1, row: 'B', cluster: 'main' },
  { id: 'ralt', label: 'Alt', x: 11, y: B, w: 1.5, h: 1, row: 'B', cluster: 'main', when: { frame: ['wk', 'wkl'] } },
  { id: 'rwin_hhkb', label: 'Win', x: 11, y: B, w: 1.5, h: 1, row: 'B', cluster: 'main', when: { frame: ['hhkb'] } },
  { id: 'rwin', label: 'Win', x: 12.5, y: B, w: 1, h: 1, row: 'B', cluster: 'main', when: { frame: ['wk', 'wkl'] }, blocked: { frame: ['wkl'] } },
  { id: 'ralt_hhkb', label: 'Alt', x: 12.5, y: B, w: 1, h: 1, row: 'B', cluster: 'main', when: { frame: ['hhkb'] } },
  { id: 'rctrl', label: 'Ctrl', x: 13.5, y: B, w: 1.5, h: 1, row: 'B', cluster: 'main', blocked: { frame: ['hhkb'] } },
  ...row('B', B, NAV, [['left', '←'], ['down', '↓'], ['right', '→']], nav),
  { id: 'kp0', label: '0', x: NP, y: B, w: 2, h: 1, row: 'B', cluster: 'numpad', when: { numpadZero: ['full'] } },
  { id: 'kp0_split_l', label: '0', x: NP, y: B, w: 1, h: 1, row: 'B', cluster: 'numpad', when: { numpadZero: ['split'] } },
  { id: 'kp00', label: '00', x: NP + 1, y: B, w: 1, h: 1, row: 'B', cluster: 'numpad', when: { numpadZero: ['split'] } },
  { id: 'kp_dot', label: '.', x: NP + 2, y: B, w: 1, h: 1, row: 'B', cluster: 'numpad' },
];

export default {
  id: 'pangea-fullsize',
  name: 'Bowl Keyboards Pangea (full size)',
  colourway: 'Glacier',
  size: { widthU: 22.5, heightU: 6.25 },
  keys,
  options: {
    frame: {
      label: 'Case frame',
      choices: { wk: 'WK (all bottom-row keys)', wkl: 'WKL (Winkeyless)', hhkb: 'HHKB' },
      default: 'wkl', // the Glacier product render is the WKL version — confirm with owner
    },
    numpadSide: { label: 'Numpad side', choices: { right: 'Right', left: 'Left (southpaw)' }, default: 'right' },
    backspace: { label: 'Backspace', choices: { full: '2u', split: 'Split (2 × 1u)' }, default: 'full' },
    enter: { label: 'Enter', choices: { ansi: 'ANSI', iso: 'ISO (solder PCB only)' }, default: 'ansi' },
    capsLock: { label: 'Caps Lock', choices: { normal: '1.75u', stepped: '1.75u stepped' }, default: 'normal' },
    rightShift: { label: 'Right Shift', choices: { full: '2.75u', split: '1.75u + 1u' }, default: 'full' },
    numpadPlus: { label: 'Numpad +', choices: { full: '2u vertical', split: '2 × 1u' }, default: 'full' },
    numpadEnter: { label: 'Numpad Enter', choices: { full: '2u vertical', split: '2 × 1u' }, default: 'full' },
    numpadZero: { label: 'Numpad 0', choices: { full: '2u', split: '2 × 1u' }, default: 'full' },
  },
  southpaw: { option: 'numpadSide', choice: 'left', cluster: 'numpad', fromX: NP, toX: 0, shiftOthers: 4.25 },
  case: {
    // Two key windows: TKL frame and numpad frame (separate parts on the Pangea).
    windows: [
      { clusters: ['main', 'nav'], fromX: 0, toX: 18.25 },
      { clusters: ['numpad'], fromX: NP, toX: 22.5 },
    ],
    typingAngleDeg: 8.5,
    frontHeightMm: 17.15, // official spec; 22.2 mm at the keycap top (EKH)
    weightKgUnbuilt: 2.7,
    // Not published. Estimated from the layout plus thin bezels; tune against photos.
    estimated: { bezelSideMm: 12, bezelTopMm: 12, bezelBottomMm: 12 },
    materials: {
      topCase: { material: 'polycarbonate', finish: 'frosted', colour: '#e8eef0', opacity: 0.55 },
      bottomCase: { material: 'aluminium', finish: 'silver anodised', colour: '#c9cdd1' },
      topFrame: { material: 'stainless steel', finish: 'polished', colour: '#d8dadc', metalness: 1 },
      tklAndNumpadFrames: { material: 'aluminium', finish: 'silver anodised', colour: '#c9cdd1' },
      outerWeight: { material: 'stainless steel', finish: 'machine path', colour: '#b9bcc0', metalness: 1 },
      innerWeight: { material: 'brass', colour: '#b5975a' },
    },
  },
  sources: [
    'https://bowlkeyboards.com/pages/pangea-full-size',
    'https://prototypist.net/products/group-buy-pangea-full-size-keyboard-kit',
    'https://cdn.shopify.com/s/files/1/0606/9233/2776/files/keyboard-layout_8.webp (hotswap layout)',
    'https://cdn.shopify.com/s/files/1/0606/9233/2776/files/keyboard-layout_9.webp (solder layout)',
    'https://bowlkeyboards.com/cdn/shop/files/Glacier_WKL_77add3fb-eb8c-4ad5-af0b-980cb4e07e60.png (Glacier render)',
  ],
};
