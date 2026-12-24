// Keykobo Ohm (designer Jr.Mars), the Circuit Base, Numbers and Semi-Transparent kits.
//
// No colour codes are published: the greens, the mint and the gold are estimated from the kit
// images and the shops' photos. Kitting, and the gold maths under the letters (after the
// "space-cadet" keyboard's), from the kit images. Prices are Divinikey's.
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
const ARROWS = ['up', 'down', 'left', 'right'];
const DARK = new Set(['esc', 'enter', 'kp_enter', ...ARROWS]);

// The Semi-Transparent kit: dark green plastic (`cap` in the middle, `edge` at the edges) over a
// layer that is green with dark slots (see src/seeThrough.js). It has a number row for any of the
// boards, arrows, and a lighter Esc and Enter. Matched to a photo of it beside the Circuit Base.
const SEE_THROUGH = {
  dark: { cap: '#182520', opacity: 0.72, edge: '#0e3825', edgeOpacity: 0.9, under: '#164e33', slots: '#171717' },
  light: { cap: '#162b24', opacity: 0.6, edge: '#0e472e', edgeOpacity: 0.85, under: '#0a5236', slots: '#171717' },
};
function seeThroughCap(key, numrow, ohmkeys) {
  if (ohmkeys === 'clear' && (key.id === 'esc' || key.id === 'enter')) return SEE_THROUGH.light;
  if (ohmkeys === 'clear' && ARROWS.includes(key.id)) return SEE_THROUGH.dark;
  // on a 65% the Esc is in the number row, unless an accent takes its place
  const inRow = key.row === 'N' && key.cluster !== 'numpad' && (key.id !== 'esc' || ohmkeys === 'green');
  return numrow === 'clear' && inRow ? SEE_THROUGH.dark : null;
}

/**
 * Cap colour and legend for one key. choice = { numrow: 'green'|'clear' (semi-transparent),
 * ohmkeys: 'green'|'dark'|'ohm'|'clear' }
 */
export function ohmCap(key, { numrow = 'green', ohmkeys = 'green' } = {}) {
  const { id } = key;
  const seeThrough = seeThroughCap(key, numrow, ohmkeys);
  if (seeThrough) return { cap: seeThrough.cap, legend: COLOURS.mint, kit: 'Semi-Transparent', print: iconPrint(key, 'Super'), seeThrough };
  const dark = (ohmkeys === 'dark' || ohmkeys === 'ohm') && DARK.has(id);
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
    { id: 'clear', name: 'Semi-Transparent', price: 23, shown: true },
    { id: 'numbers', name: 'Numbers', price: 19, shown: true },
    { id: 'alphas', name: 'Deep Green Alphas', price: 35, shown: false, note: 'not shown' },
    { id: 'addon', name: 'Add-On', price: 25, shown: false, note: 'not shown' },
  ],
  currency: 'US$',
  swatches: [
    { cap: COLOURS.green, legend: COLOURS.mint, letter: 'G', title: 'Deep green (estimated)' },
    { cap: COLOURS.dark, legend: COLOURS.mint, letter: 'D', title: 'Dark accent (estimated)' },
    { cap: COLOURS.green, legend: COLOURS.gold, letter: 'Ω', title: 'Gold maths legends (estimated)' },
  ],
  colourNote: 'Colours estimated from the kit images and photos; no codes are published.',
  options: [
    { id: 'numrow', label: 'Number row', choices: [['green', 'Green'], ['clear', 'Semi-transparent']] },
    { id: 'ohmkeys', label: 'Accent keys', choices: [['green', 'None'], ['dark', 'Dark'], ['ohm', 'Dark, with Ω Esc and waveform Enter'], ['clear', 'Semi-transparent']] },
  ],
  capFor: (key, choice) => ohmCap(key, choice),
};
