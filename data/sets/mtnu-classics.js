// GMK MTNU Classic Beige and MTNU WoB (white on black), the Grand Base kits (GMK Lab), in
// MTNU's own profile and lettering.
//
// Colours: L9 and U9 are GMK's published codes; the two darks (CR, "carbon") and WoB's white
// (WS1) are GMK codes sampled from the kit images. Kitting from the same images.

const COLOURS = {
  light: '#d8d2c3', // L9
  grey: '#aca693', // U9
  ink: '#1b1b1d', // CR
  black: '#1b1b1d', // CR
  white: '#f7f2ea', // WS1
};

// The kits print capitals only, long words short or on two lines
const WORDS = {
  esc: 'ESC', prtsc: 'PRNT\nSCRN', scrlk: 'SCRL\nLCK', pause: 'PS\nBRK', ins: 'INS', home: 'HOME', pgup: 'PG\nUP', del: 'DEL',
  end: 'END', pgdn: 'PG\nDN', numlock: 'NUM\nLCK', bksp: 'BACKSPACE', tab: 'TAB', enter: 'ENTER', lshift: 'SHIFT', rshift: 'SHIFT',
  lctrl: 'CTRL', rctrl: 'CTRL', lwin: 'CODE', rwin: 'CODE', lalt: 'ALT', ralt: 'ALT', fn: 'FN',
};
const OPERATORS = { kp_slash: '÷', kp_star: '×', kp_minus: '−', kp_plus: '+' };

function mtnuPrint(key) {
  const { id } = key;
  if (id === 'caps') return { kind: 'text', text: key.stepped ? 'CAPS\nLOCK' : 'CAPS LOCK' };
  if (WORDS[id]) return { kind: 'text', text: WORDS[id] };
  if (OPERATORS[id]) return { kind: 'alpha', text: OPERATORS[id] };
  if (id === 'kp_enter') return { kind: 'icon', icon: 'kpenter' };
  if (id === 'backslash') return { kind: 'dual', top: '¦' };
  return null;
}

// Classic Beige's light keys; the rest is grey
const LIGHT = /^([a-z0-9]|f([1-4]|9|1[0-2])|grave|minus|equal|lbracket|rbracket|backslash|semicolon|quote|comma|period|slash|space|kp[0-9]|kp_dot)$/;

const shared = {
  designer: 'GMK Lab, profile by Matt3o',
  profile: 'mtnu',
  currency: 'US$',
  options: [],
  legendStyle: { face: 'mtnu' },
};

export const mtnuClassicBeige = {
  ...shared,
  id: 'mtnu-classic-beige',
  name: 'GMK MTNU Classic Beige',
  links: { page: 'https://omnitype.com/products/mtnu-classic-beige' },
  kits: [{ id: 'grand', name: 'Grand Base', price: 179.99, shown: true }],
  swatches: [
    { cap: COLOURS.light, legend: COLOURS.ink, letter: 'B', title: 'Beige, GMK L9' },
    { cap: COLOURS.grey, legend: COLOURS.ink, letter: 'G', title: 'Grey beige, GMK U9' },
  ],
  colourNote: "Colours from GMK's codes: L9 and U9 caps, CR legends. Lettering drawn with the closest open font.",
  capFor: (key) => ({ cap: LIGHT.test(key.id) ? COLOURS.light : COLOURS.grey, legend: COLOURS.ink, kit: 'Grand Base', print: mtnuPrint(key) }),
};

export const mtnuWob = {
  ...shared,
  id: 'mtnu-wob',
  name: 'GMK MTNU WoB (black)',
  links: { page: 'https://omnitype.com/collections/all/products/mtnu-wob' },
  kits: [{ id: 'grand', name: 'Grand Base', price: 179.99, shown: true }],
  swatches: [{ cap: COLOURS.black, legend: COLOURS.white, letter: 'B', title: 'Black, GMK CR' }],
  colourNote: "Colours from GMK's codes: CR caps, WS1 legends. Lettering drawn with the closest open font.",
  capFor: (key) => ({ cap: COLOURS.black, legend: COLOURS.white, kit: 'Grand Base', print: mtnuPrint(key) }),
};
