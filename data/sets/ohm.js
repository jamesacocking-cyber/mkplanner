// Keykobo Ohm (designer Jr.Mars), the Circuit Base and Numbers kits.
//
// No colour codes are published: the greens, the mint and the gold are estimated from the kit
// images and the shop's photos. Kitting, and the gold maths under the letters (after the
// "space-cadet" keyboard's), from the kit images.
import { iconPrint } from './words.js';

export const COLOURS = {
  green: '#233e32',
  dark: '#2a3836', // the kit's spare Esc, Enters and arrows
  mint: '#c0ead5',
  gold: '#c39220',
};

const MATHS = {
  q: '∧', w: '∨', e: '∩', r: '∪', t: '⊂', y: '⊃', u: '∀', i: '∞', o: '∃', p: '∂',
  a: '⊥', s: '⊤', d: '⊢', f: '⊣', g: '↑', h: '↓', j: '←', k: '→', l: '↔',
  z: '⌊', x: '⌈', c: '≠', v: '≃', b: '≡', n: '≤', m: '≥',
};
const DARK = new Set(['esc', 'enter', 'kp_enter', 'up', 'down', 'left', 'right']);

/** Cap colour and legend for one key. choice = { ohmkeys: 'green'|'dark'|'ohm' } */
export function ohmCap(key, { ohmkeys = 'green' } = {}) {
  const { id } = key;
  const dark = ohmkeys !== 'green' && DARK.has(id);
  const c = {
    cap: dark ? COLOURS.dark : COLOURS.green, legend: COLOURS.mint, sub: COLOURS.gold, kit: /^(kp|numlock)/.test(id) ? 'Numbers' : 'Circuit Base',
  };
  if (ohmkeys === 'ohm' && id === 'esc') return { ...c, print: { kind: 'art', art: 'ohm' } };
  if (ohmkeys === 'ohm' && id === 'enter') return { ...c, legend: COLOURS.gold, print: { kind: 'art', art: 'waveform' } };
  if (MATHS[id]) return { ...c, print: { maths: MATHS[id] } };
  if (id === 'numlock') return { ...c, print: { kind: 'icon', icon: 'num' } };
  return { ...c, print: iconPrint(key, 'Super') };
}

export const ohm = {
  id: 'ohm',
  name: 'Keykobo Ohm',
  designer: 'Jr.Mars',
  profile: 'keykobo-cherry',
  links: { page: 'https://divinikey.com/products/keykobo-ohm-keycaps' },
  kits: [
    { id: 'base', name: 'Circuit Base', price: 95, shown: true },
    { id: 'numbers', name: 'Numbers', price: null, shown: true },
    { id: 'alphas', name: 'Deep Green Alphas', price: null, shown: false, note: 'not shown' },
    { id: 'addon', name: 'Add-On', price: null, shown: false, note: 'not shown' },
  ],
  currency: 'US$',
  swatches: [
    { cap: COLOURS.green, legend: COLOURS.mint, letter: 'G', title: 'Deep green (estimated)' },
    { cap: COLOURS.dark, legend: COLOURS.mint, letter: 'D', title: 'Dark accent (estimated)' },
    { cap: COLOURS.green, legend: COLOURS.gold, letter: 'Ω', title: 'Gold maths legends (estimated)' },
  ],
  colourNote: 'Colours estimated from the kit images and photos; no codes are published.',
  options: [
    { id: 'ohmkeys', label: 'Accent keys', choices: [['green', 'Green'], ['dark', 'Dark'], ['ohm', 'Dark, with Ω Esc and waveform Enter']] },
  ],
  capFor: (key, choice) => ohmCap(key, choice),
};
