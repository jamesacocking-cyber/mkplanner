// GMK CYL Dualshot R2 (designer GarrettSucks, Omnitype, 2021), with the Katakana Base kit and
// the Accent kit as an add-on.
//
// Colours: the set's published GMK codes (2B caps, N9 legends; RO2, N6, TU2 and N5 accents).
// Kitting and the kana's places from the official kit renders. The kits' Dualshot-logo keys are
// left out.
import { JIS_KANA, toKatakana } from './kana.js';
import { wordPrint } from './words.js';

export const COLOURS = {
  grey: '#727474', // 2B
  dark: '#393b3b', // N9
  red: '#dd1126', // RO2
  yellow: '#e5a100', // N6
  teal: '#00a4a9', // TU2
  blue: '#0084c2', // N5
};

const KANA = toKatakana({
  ...JIS_KANA, minus: ['ほ'], equal: ['゜', '「'], lbracket: ['゛', '」'], rbracket: ['む', 'ー'], backslash: ['へ', '¥'], quote: ['け', 'ろ'],
});

// Coloured legends in the base kit
const COLOURED = {
  esc: 'red', grave: 'red', bksp: 'red', tab: 'yellow', backslash: 'yellow', caps: 'teal', enter: 'teal', kp_enter: 'teal',
  lshift: 'blue', rshift: 'blue',
};
const ARROWS = { left: 'yellow', up: 'red', down: 'teal', right: 'blue' };
/** The colour of the Accent kit's cap for a key, or null if the kit has none */
function accentCap(key) {
  if (key.id === 'del') return key.row === 'N' ? 'red' : null; // number-row Delete, as on a 65%
  if (key.id === 'fn') return key.w === 1 ? 'blue' : null;
  if (key.id === 'kp_enter') return null;
  return COLOURED[key.id] ?? ARROWS[key.id] ?? null;
}

/**
 * Cap colour and legend for one key. choice = { addon: 'none'|'mods'|'accent'|'arrows' }: none,
 * part or ('accent') all of the Accent kit.
 */
export function dualshotCap(key, { addon = 'none' } = {}) {
  const print = key.id === 'caps' ? { kind: 'icontext', icon: 'caps', text: 'Caps' }
    : KANA[key.id] ? { kana: KANA[key.id] } : wordPrint(key, 'Super');
  const added = addon === 'accent' || addon === (ARROWS[key.id] ? 'arrows' : 'mods');
  const accent = added && accentCap(key);
  if (accent) return { cap: COLOURS[accent], legend: COLOURS.dark, kit: 'Accent', print };
  return { cap: COLOURS.grey, legend: COLOURS[COLOURED[key.id] ?? 'dark'], kit: 'Katakana Base', print };
}

export const dualshotR2 = {
  id: 'dualshot-r2',
  name: 'GMK CYL Dualshot R2',
  designer: 'GarrettSucks',
  year: '2021',
  profile: 'gmk-cherry',
  links: { page: 'https://omnitype.com/products/gmk-dualshot-2-keycaps' },
  kits: [
    { id: 'katakana', name: 'Katakana Base', price: 119.99, shown: true },
    { id: 'accent', name: 'Accent', price: 44.99, shown: true },
    { id: 'standard', name: 'Standard Base', price: 119.99, shown: false, note: 'no kana, not shown' },
    { id: 'novelty', name: 'Novelty', price: 29.99, shown: false, note: 'not shown' },
  ],
  currency: 'US$',
  swatches: [
    { cap: COLOURS.grey, legend: COLOURS.dark, letter: 'G', title: 'Grey, GMK 2B' },
    { cap: COLOURS.red, legend: COLOURS.dark, letter: 'R', title: 'Red, GMK RO2' },
    { cap: COLOURS.yellow, legend: COLOURS.dark, letter: 'Y', title: 'Yellow, GMK N6' },
    { cap: COLOURS.teal, legend: COLOURS.dark, letter: 'T', title: 'Teal, GMK TU2' },
    { cap: COLOURS.blue, legend: COLOURS.dark, letter: 'B', title: 'Blue, GMK N5' },
  ],
  colourNote: "Colours from the set's GMK codes: 2B caps, N9 legends, RO2, N6, TU2 and N5 accents.",
  options: [
    {
      id: 'addon',
      label: 'Accent kit',
      choices: [['none', 'Not added'], ['mods', 'Mods, with grey arrows'], ['accent', 'Mods and arrows'], ['arrows', 'Arrows, with grey mods']],
    },
  ],
  legendStyle: {
    kana: { main: { em: 5.1, right: 2.65, y: 10.15 }, shifted: { em: 4.5, right: 2.7, y: 3.8 } },
  },
  capFor: (key, choice) => dualshotCap(key, choice),
};
