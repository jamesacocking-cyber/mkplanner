// GMK CYL Analog Dreams R3 (designer PWade3, NovelKeys).
//
// Colours and kitting from the official "CYL Latin Base" kit render: cream alphas, number
// row, spacebars and F1-F4 / F9-F12; mint modifiers; purple legends throughout. The base
// kit also carries yellow and pink Esc and Enter keys, offered here as an accent choice.
// The legend purple and the cream follow the original Analog Dreams codes (Pantone
// PQ-2582C on L9-like cream); the mint, yellow and pink are sampled from the render and
// toned down by the same amount the render brightens the cream.

export const COLOURS = {
  cream: '#dad7c9',
  mint: '#a6e8dc',
  yellow: '#e6e3b2',
  pink: '#ecbbd8',
  purple: '#ac4fc6', // Pantone PQ-2582C
};

const CREAM_F = new Set(['f1', 'f2', 'f3', 'f4', 'f9', 'f10', 'f11', 'f12']);
const CREAM_IDS = new Set([
  'grave', 'minus', 'equal', 'lbracket', 'rbracket', 'backslash', 'semicolon', 'quote', 'comma', 'period', 'slash', 'space',
]);
const ACCENT_IDS = new Set(['esc', 'enter', 'kp_enter']);

const TEXT = {
  esc: 'Esc', prtsc: 'Print', scrlk: 'Scroll', pause: 'Pause', ins: 'Insert', home: 'Home', pgup: 'PgUp',
  del: 'Delete', end: 'End', pgdn: 'PgDn', numlock: 'Num', fn: 'Fn', caps: 'Caps Lock', menu: 'Menu',
};
// numpad keys: the digit with its nav function printed below it
const KP_NAV = {
  kp7: 'Home', kp9: 'Pg Up', kp1: 'End', kp3: 'Pg Dn', kp0: 'Ins', kp_dot: 'Del',
  kp8: { arrow: 'up' }, kp4: { arrow: 'left' }, kp6: { arrow: 'right' }, kp2: { arrow: 'down' },
};

function modText(key) {
  const short = key.w <= 1;
  switch (key.id) {
    case 'lctrl': case 'rctrl': return short ? 'Ctrl' : 'Control';
    case 'lwin': case 'rwin': return short ? 'Sys' : 'System';
    case 'lalt': case 'ralt': return 'Alt';
    default: return null;
  }
}

/** Cap colour and legend for one key. choice = { accent: 'mint'|'yellow'|'pink' } */
export function analogDreamsCap(key, { accent = 'mint' } = {}) {
  const { cream, mint, purple } = COLOURS;
  const id = key.id;
  let cap;
  if (ACCENT_IDS.has(id)) cap = COLOURS[accent] ?? mint;
  else if (key.row === 'F') cap = CREAM_F.has(id) ? cream : mint;
  else if (/^[a-z0-9]$/.test(id) || CREAM_IDS.has(id) || /^kp([0-9]|_dot)$/.test(id)) cap = cream;
  else cap = mint;

  let print = null;
  if (id === 'bksp') print = { kind: 'icontext', icon: 'bksp', text: 'Backspace' };
  else if (id === 'enter') print = { kind: 'icontext', icon: 'enter', text: 'Enter' };
  else if (id === 'lshift' || id === 'rshift') print = { kind: 'icontext', icon: 'shift', text: 'Shift' };
  else if (id === 'tab') print = { kind: 'tabtext', text: 'Tab' };
  else if (id === 'kp_enter') print = { kind: 'textover', text: 'Enter', icon: 'kpenter' };
  else if (modText(key)) print = { kind: 'text', text: modText(key) };
  else if (id === 'caps' && key.stepped) print = { kind: 'text', text: 'Caps\nLock' };
  else if (TEXT[id]) print = { kind: 'text', text: TEXT[id] };
  else if (KP_NAV[id]) {
    const digit = id === 'kp_dot' ? '.' : id.slice(2);
    print = { kind: 'numnav', text: digit, nav: KP_NAV[id] };
  } else if (id === 'kp_slash') print = { kind: 'alpha', text: '÷' };
  else if (id === 'kp_star') print = { kind: 'alpha', text: '×' };
  else if (id === 'kp_minus') print = { kind: 'alpha', text: '−' };
  else if (id === 'kp_plus') print = { kind: 'alpha', text: '+' };
  else if (/^np_top/.test(id)) print = { kind: 'none' };
  return { cap, legend: purple, kit: 'Latin Base', print };
}

export const analogDreamsR3 = {
  id: 'analog-dreams-r3',
  name: 'GMK CYL Analog Dreams R3',
  designer: 'PWade3',
  profile: 'gmk-cherry',
  links: {},
  kits: [
    { id: 'base', name: 'Latin Base', price: null, shown: true },
  ],
  currency: 'US$',
  swatches: [
    { cap: COLOURS.cream, legend: COLOURS.purple, letter: 'A', title: 'Cream alphas' },
    { cap: COLOURS.mint, legend: COLOURS.purple, letter: 'M', title: 'Mint modifiers' },
    { cap: COLOURS.yellow, legend: COLOURS.purple, letter: 'Y', title: 'Yellow accent' },
    { cap: COLOURS.pink, legend: COLOURS.purple, letter: 'P', title: 'Pink accent' },
  ],
  colourNote: 'Colours from the Latin Base kit render; purple legends as Pantone PQ-2582C.',
  options: [
    { id: 'accent', label: 'Esc and Enter', choices: [['mint', 'Mint (base)'], ['yellow', 'Yellow'], ['pink', 'Pink']] },
  ],
  capFor: (key, choice) => analogDreamsCap(key, choice),
};
