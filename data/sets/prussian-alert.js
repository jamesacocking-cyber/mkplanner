// GMK CYL Prussian Alert (designer GTour, group buy May - June 2026, Oblotzky lead vendor).
//
// Colours: the set's published codes are RAL 230 20 20 (Prussian Blue, the same blue as GMK
// CYL Prussian Blue), RAL 000 65 00 (Mortar Grey) and RAL 000 85 00 (Shadow White). The hex
// values below are those RAL Design (CIELAB) codes converted to sRGB, nudged a little towards
// the official kit renders, which show a slightly greyer blue than the RAL code's teal.
//
// Kitting from the official renders (Base kit and Cyrillic Inverted Alpha kit). The Alertless
// kit's render wasn't available: it is modelled as the base kit's blue "alert" keys (number
// row, Backspace, the top nav and numpad rows) in the base kit's other colours.

export const COLOURS = {
  blue: '#123c4a',   // Prussian Blue, RAL 230 20 20
  grey: '#a3a3a2',   // Mortar Grey, RAL 000 65 00
  white: '#d9d9d7',  // Shadow White, RAL 000 85 00
  // UV-printed sub-legends of the Cyrillic kit: a pale blue-grey on blue, Mortar Grey on white
  subOnBlue: '#a9bcc4',
  faintOnWhite: '#b1b2b1',
};

export const prussianAlert = {
  id: 'prussian-alert',
  name: 'GMK CYL Prussian Alert',
  designer: 'GTour',
  year: '2026',
  // keycap profile (data/profiles): the set's own shape, not a viewer choice
  profile: 'gmk-cherry',
  links: {
    page: 'https://oblotzky.industries/products/gmk-cyl-prussian-alert',
    gb: 'https://geekhack.org/index.php?topic=126687.0',
  },
  // Kits as sold by Oblotzky (EUR incl. VAT). shown: whether the viewer can put it on a board.
  kits: [
    { id: 'base', name: 'Base', price: 149, shown: true },
    { id: 'cyrillic', name: 'Cyrillic Alphas', price: 72, shown: true, note: 'Cyrillic first, faded Latin, UV-printed sub-legends' },
    { id: 'alertless', name: 'Alertless', price: 35, shown: true, note: 'swaps the blue alert keys (render not seen, estimated)' },
    { id: 'extension', name: 'Extension', price: 52, shown: false, note: 'render not seen yet' },
    { id: 'nordeuk', name: 'NorDeUK', price: 49, shown: false, note: 'ISO keys, these boards are ANSI' },
  ],
  currency: '€',
  swatches: [
    { cap: COLOURS.blue, legend: COLOURS.white, letter: 'B', title: 'Prussian Blue, RAL 230 20 20' },
    { cap: COLOURS.grey, legend: COLOURS.blue, letter: 'G', title: 'Mortar Grey, RAL 000 65 00' },
    { cap: COLOURS.white, legend: COLOURS.blue, letter: 'W', title: 'Shadow White, RAL 000 85 00' },
  ],
  colourNote: "Colours from the set's RAL codes: Prussian Blue, Mortar Grey, Shadow White.",
  // kit pickers: each a choice passed to capFor
  options: [
    { id: 'alphas', label: 'Alphas', choices: [['base', 'Base kit'], ['cyrillic', 'Cyrillic Alphas kit']] },
    { id: 'alerts', label: 'Number row (alert keys)', choices: [['alert', 'Base kit (blue alert keys)'], ['alertless', 'Alertless kit']] },
  ],
  capFor: (key, choice) => prussianAlertCap(key, choice),
};

// Number row, Backspace and the keys beside them: the blue "alert" row
const NUMBER_ROW = new Set(['grave', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'minus', 'equal', 'bksp']);
// F row: Esc, F5-F8 and the keys over the nav cluster and numpad are grey, F1-F4 and F9-F12 white
const WHITE_F = new Set(['f1', 'f2', 'f3', 'f4', 'f9', 'f10', 'f11', 'f12']);
const ALPHA_IDS = new Set([
  'lbracket', 'rbracket', 'backslash', 'semicolon', 'quote', 'comma', 'period', 'slash', 'space',
]);
const KP_WHITE = /^kp([0-9]|_dot)$/;

// Base kit legends where they differ from the plain label: OG icon modifiers, full words in
// a bold Helvetica (face: 'bold')
const TEXT = {
  esc: 'Esc', prtsc: 'Print', scrlk: 'Scroll\nLock', pause: 'Pause', ins: 'Insert', home: 'Home',
  pgup: 'Page\nUp', del: 'Delete', end: 'End', pgdn: 'Page\nDown', numlock: 'Num\nLock', fn: 'Fn', menu: 'Menu',
};
const ICONS = { lshift: 'shift', rshift: 'shift', caps: 'caps', caps_stepped: 'caps', tab: 'tab', bksp: 'bksp', enter: 'enter', kp_enter: 'kpenter' };

// Russian ЙЦУКЕН on the Cyrillic kit. Letters: [Cyrillic]. Number row: the shifted
// Cyrillic symbol printed top right.
const CYR = {
  q: 'Й', w: 'Ц', e: 'У', r: 'К', t: 'Е', y: 'Н', u: 'Г', i: 'Ш', o: 'Щ', p: 'З', lbracket: 'Х', rbracket: 'Ъ',
  a: 'Ф', s: 'Ы', d: 'В', f: 'А', g: 'П', h: 'Р', j: 'О', k: 'Л', l: 'Д', semicolon: 'Ж', quote: 'Э',
  z: 'Я', x: 'Ч', c: 'С', v: 'М', b: 'И', n: 'Т', m: 'Ь', comma: 'Б', period: 'Ю',
};
const CYR_NUM_SUB = { 2: '"', 3: '№', 4: ';', 6: ':', 7: '?' };
const LATIN_PUNCT = { lbracket: ['{', '['], rbracket: ['}', ']'], semicolon: [':', ';'], quote: ['"', "'"], comma: ['<', ','], period: ['>', '.'] };

/** Short mod legends for the 1u and 1.25u keys that the kit prints short */
function modText(key) {
  const short = key.w <= 1;
  switch (key.id) {
    case 'lctrl': case 'rctrl': return short ? 'Ctrl' : 'Control';
    case 'lwin': case 'rwin': return key.w <= 1 ? 'Sys' : 'System';
    case 'lalt': case 'ralt': return 'Alt';
    default: return null;
  }
}

/**
 * Cap colour and legend for one key.
 * @param key     a resolved key (id, row, w, label)
 * @param choice  { alphas: 'base'|'cyrillic', alerts: 'alert'|'alertless' }
 * @returns { cap, legend, sub?, faint?, kit, print } print = legend spec for the atlas, or
 *          null for the plain label (see legendFor in src/legends.js)
 */
export function prussianAlertCap(key, { alphas = 'base', alerts = 'alert' } = {}) {
  const { blue, grey, white } = COLOURS;
  const id = key.id;
  const alertless = alerts === 'alertless';
  const onBlue = { cap: blue, legend: white };
  const onGrey = { cap: grey, legend: blue };
  const onWhite = { cap: white, legend: blue };
  // keys in the number row of a board: Esc on a 65%, the nav or numpad key at its end
  const alertRow = NUMBER_ROW.has(id) || key.row === 'N';
  const cyrillic = alphas === 'cyrillic';

  // --- Cyrillic Inverted Alpha kit: Esc, number row, letters and punctuation
  if (cyrillic && !alertless && (NUMBER_ROW.has(id) || (id === 'esc' && key.row === 'N')) && id !== 'bksp') {
    const sub = CYR_NUM_SUB[id];
    const print = id === 'grave' ? { kind: 'dual', top: '~', bottom: '`', subBottom: 'Ё' }
      : id === 'esc' ? { kind: 'text', text: TEXT.esc, face: 'bold' }
        : sub ? { kind: 'dual', subTop: sub } : null;
    return { ...onBlue, sub: COLOURS.subOnBlue, kit: 'Cyrillic Alphas', print };
  }
  if (cyrillic && (CYR[id] || id === 'backslash' || id === 'slash')) {
    const faint = COLOURS.faintOnWhite;
    // the Cyrillic legends of these two print where sub-legends go, in the main colour
    if (id === 'backslash') return { ...onWhite, faint, sub: blue, kit: 'Cyrillic Alphas', print: { kind: 'dual', top: '|', bottom: '\\', faintLatin: true, subTop: '/' } };
    if (id === 'slash') return { ...onWhite, faint, sub: blue, kit: 'Cyrillic Alphas', print: { kind: 'dual', top: '?', bottom: '/', faintLatin: true, subTop: ',', subBottom: '.' } };
    const latin = LATIN_PUNCT[id] ?? [id.toUpperCase()];
    return { ...onWhite, faint, kit: 'Cyrillic Alphas', print: { kind: 'cyr', latin, main: CYR[id] } };
  }

  // --- Base kit (and Alertless)
  let c;
  if (alertRow) {
    // the alert keys: blue in the base kit; the Alertless kit's are grey mods and white alphas
    if (!alertless) c = { ...onBlue, kit: 'Base' };
    else c = { ...(/^[0-9]$|^grave$|^minus$|^equal$/.test(id) ? onWhite : onGrey), kit: 'Alertless' };
  } else if (key.row === 'F') {
    c = { ...(WHITE_F.has(id) ? onWhite : onGrey), kit: 'Base' };
  } else if (/^[a-z]$/.test(id) || ALPHA_IDS.has(id) || KP_WHITE.test(id)) {
    c = { ...onWhite, kit: 'Base' };
  } else {
    c = { ...onGrey, kit: 'Base' };
  }

  let print = null;
  if (ICONS[id]) print = { kind: 'icon', icon: ICONS[id] };
  else if (modText(key)) print = { kind: 'text', text: modText(key), face: 'bold' };
  else if (TEXT[id]) print = { kind: 'text', text: TEXT[id], face: 'bold' };
  else if (/^f\d+$/.test(id)) print = { kind: 'text', text: key.label, face: 'bold' };
  else if (id === 'kp_minus') print = { kind: 'alpha', text: '−' };
  else if (id === 'kp_star') print = { kind: 'alpha', text: '*' };
  else if (id === 'kp_plus') print = { kind: 'alpha', text: '+' };
  else if (/^np_top/.test(id)) print = { kind: 'none' };
  return { ...c, print };
}
