// GMK CYL Striker R2 (designer Zambumon, 2021), the Core kit.
//
// No colour codes are published: the blue, the dark accent and the off-white are the cap tops'
// and legends' colours in the official kit render. Kitting, words and hiragana from the same
// render.
import { JIS_KANA } from './kana.js';
import { wordPrint } from './words.js';

export const COLOURS = {
  blue: '#3a588d',
  dark: '#3a3f59', // Esc and both Enters
  white: '#e9edf0',
};

const KANA = {
  ...JIS_KANA, grave: ['ろ'], minus: ['ほ', 'ー'], equal: ['へ'], lbracket: ['゛', '「'], rbracket: ['゜', '」'], backslash: ['む'], quote: ['け'],
};
const DARK = new Set(['esc', 'enter', 'kp_enter']);

export function strikerCap(key) {
  const { id } = key;
  let print = wordPrint(key, 'Code', { scrlk: 'Lock' });
  if (id === 'backslash') print = { kind: 'dual', top: '¦', kana: KANA.backslash };
  else if (KANA[id]) print = { kana: KANA[id] };
  return { cap: DARK.has(id) ? COLOURS.dark : COLOURS.blue, legend: COLOURS.white, kit: 'Core', print };
}

export const strikerR2 = {
  id: 'striker-r2',
  name: 'GMK CYL Striker R2',
  designer: 'Zambumon',
  year: '2021',
  profile: 'gmk-cherry',
  links: { page: 'https://zambumon.com/striker/' },
  kits: [
    { id: 'core', name: 'Core', price: 110, shown: true },
    { id: 'macro', name: 'Macro Expansion', price: 56, shown: false, note: 'not shown' },
    { id: 'spacebars', name: 'Spacebars', price: 27, shown: false, note: 'not shown' },
    { id: 'salvun', name: 'Salvun', price: 56, shown: false, note: 'metal keys, not shown' },
  ],
  currency: 'US$',
  swatches: [
    { cap: COLOURS.blue, legend: COLOURS.white, letter: 'B', title: 'Blue (estimated)' },
    { cap: COLOURS.dark, legend: COLOURS.white, letter: 'D', title: 'Dark accent (estimated)' },
  ],
  colourNote: 'Colours estimated from the official kit render; no codes are published.',
  options: [],
  legendStyle: {
    wordWeight: 0.05,
    kana: { main: { em: 5.6, right: 3.8, y: 10.0 }, shifted: { em: 5.0, right: 3.6, y: 4.2 } },
  },
  capFor: (key) => strikerCap(key),
};
