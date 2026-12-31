// FKcaps' URSA, second batch: Dolch Neue, Black, Classic (the beige one) and Kokiri Forest, the
// Base kits. Doubleshot ABS, for Topre sliders only: they don't fit MX stems.
//
// Kitting and colours were read (2026-12-31) from FKcaps' kit pictures. FKcaps publishes no colour
// values. The hex values are set so that a lit cap top looks in the 3D view as it does there.
import { LIGHT_KEYS } from './words.js';

// The kits print capitals, and drawings on the keys whose names differ between systems
const WORDS = {
  esc: 'ESC', prtsc: 'PRINT', scrlk: 'LOCK', pause: 'PAUSE', ins: 'INS', home: 'HOME', pgup: 'PREV', del: 'DEL', end: 'END', pgdn: 'NEXT',
  bksp: 'BACKSPACE', caps: 'CAPS LOCK', enter: 'RETURN', lctrl: 'CTRL', rctrl: 'CTRL', lalt: 'ALT', ralt: 'ALT',
};
function print(key) {
  const { id } = key;
  if (WORDS[id]) return { kind: 'text', text: WORDS[id] };
  if (id === 'tab') return { kind: 'icontext', icon: 'tab', text: 'TAB' };
  if (id === 'lshift' || id === 'rshift') return { kind: 'icontext', icon: 'shift', text: 'SHIFT' };
  if (id === 'lwin' || id === 'rwin') return { kind: 'icon', icon: 'win' };
  if (id === 'fn') return { kind: 'icon', icon: 'fn' };
  return null;
}

const PAGE = 'https://fkcaps.com/blogs/updates/ursa-r2';

/**
 * @param light, dark cap colour and legend colour of the alphas and of the modifiers
 * @param accents { id: [name, cap colour, legend colour] }: Esc and Return caps that come with the kit
 */
function ursa({ id, name, light, dark, accents = null, swatches }) {
  return {
    id: `ursa-${id}`,
    name: `FKcaps URSA ${name}`,
    designer: 'FKcaps, profile by 23Andreas',
    mount: 'topre',
    profile: 'ursa',
    links: { page: PAGE },
    currency: 'US$',
    kits: [{ id: 'base', name: 'Base', price: 99, shown: true }],
    swatches,
    colourNote: "Colours matched to FKcaps' pictures. Lettering redrawn from them. Due early 2027.",
    options: accents ? [{ id: 'accent', label: 'Esc and Return', choices: [['none', 'Same as the modifiers'], ...Object.entries(accents).map(([key, [label]]) => [key, label])] }] : [],
    legendStyle: { face: 'ursa', homing: { wide: 4.4, up: 0.75, sag: 0.12 } },
    capFor(key, { accent } = {}) {
      const extra = (key.id === 'esc' || key.id === 'enter') && accents?.[accent];
      const [cap, legend] = extra ? extra.slice(1) : LIGHT_KEYS.test(key.id) ? light : dark;
      return { cap, legend, kit: 'Base', print: print(key) };
    },
  };
}

export const ursaDolchNeue = ursa({
  id: 'dolch-neue',
  name: 'Dolch Neue',
  light: ['#6f6e69', '#dad8d3'],
  dark: ['#3b3f41', '#dad8d3'],
  accents: { teal: ['Teal', '#2e9e96', '#dad8d3'], red: ['Red', '#b62020', '#dad8d3'] },
  swatches: [
    { cap: '#6f6e69', legend: '#dad8d3', letter: 'A', title: 'Warm grey alphas' },
    { cap: '#3b3f41', legend: '#dad8d3', letter: 'M', title: 'Dark slate modifiers' },
    { cap: '#2e9e96', legend: '#dad8d3', letter: 'E', title: 'Teal Esc and Return' },
    { cap: '#b62020', legend: '#dad8d3', letter: 'E', title: 'Red Esc and Return' },
  ],
});

export const ursaBlack = ursa({
  id: 'black',
  name: 'Black',
  light: ['#3d3d3d', '#dcd9d4'],
  dark: ['#3d3d3d', '#dcd9d4'],
  swatches: [{ cap: '#3d3d3d', legend: '#dcd9d4', letter: 'B', title: 'Black' }],
});

export const ursaClassic = ursa({
  id: 'classic',
  name: 'Classic (beige)',
  light: ['#dbd7d1', '#26221e'],
  dark: ['#a39e9a', '#26221e'],
  swatches: [
    { cap: '#dbd7d1', legend: '#26221e', letter: 'A', title: 'Warm off-white alphas' },
    { cap: '#a39e9a', legend: '#26221e', letter: 'M', title: 'Beige-grey modifiers' },
  ],
});

export const ursaKokiriForest = ursa({
  id: 'kokiri-forest',
  name: 'Kokiri Forest',
  light: ['#efe8de', '#120d06'],
  dark: ['#4f6f5e', '#e7e0da'],
  accents: { purple: ['Dark purple', '#453f4c', '#e7e0da'], tan: ['Tan', '#8f7a64', '#e7e0da'] },
  swatches: [
    { cap: '#efe8de', legend: '#120d06', letter: 'A', title: 'Cream alphas' },
    { cap: '#4f6f5e', legend: '#e7e0da', letter: 'M', title: 'Forest green modifiers' },
    { cap: '#453f4c', legend: '#e7e0da', letter: 'E', title: 'Dark purple Esc and Return' },
    { cap: '#8f7a64', legend: '#e7e0da', letter: 'E', title: 'Tan Esc and Return' },
  ],
});
