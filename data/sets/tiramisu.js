// GMK CYL Tiramisu (designer JohnYYZ, 2021), with the Novelties kit as an option.
//
// Colours: the cream is the set's published RAL 075 90 10; the brown and the caramel have no
// published code and are estimated from the official kit renders, brightened by as much as the
// renders darken that cream. Kitting from the same renders. The novelties are the viewer's own
// drawings of the kit's subjects (src/legendArt.js), not the designer's artwork.
import { iconPrint } from './words.js';

export const COLOURS = {
  cream: '#ece0cd', // RAL 075 90 10
  brown: '#8a5d4b',
  caramel: '#d6a676',
};

const CREAM = /^([a-z0-9]|f([1-4]|9|1[0-2])|grave|minus|equal|lbracket|rbracket|backslash|semicolon|quote|comma|period|slash|space|kp[0-9]|kp_dot)$/;
const CARAMEL = new Set(['esc', 'enter', 'kp_enter', 'up', 'down', 'left', 'right']);
const WORDS = { pgup: 'Pg Up', pgdn: 'Pg Dn' };

/**
 * The novelty for a key, [picture, cap colour], or null: the kit has 1u caps for every row and
 * 1.25u and 1.5u ones for the bottom row.
 * @param novelties 'some' as in the official keyboard render, 'all' every cap that fits
 */
function novelty(key, novelties) {
  const { id, row, w } = key;
  switch (id) {
    case 'esc': return ['catCake', 'caramel'];
    case 'enter': return ['tiramisu', 'caramel'];
    case 'lwin': return [w > 1 ? 'chefCat' : 'catCup', 'brown'];
    case 'rwin': return ['cup', 'brown'];
    case 'fn': return ['creamCake', 'brown'];
    default:
  }
  if (novelties !== 'all') return null;
  if (row === 'Q' && (id === 'pgup' || id === 'pgdn')) return ['cherryCake', 'brown'];
  if (row === 'A' && id === 'pgdn') return ['strawberryCake', 'brown'];
  if (row === 'Z' && id === 'end') return ['cup', 'brown'];
  return {
    lctrl: ['chefCat', 'brown'], rctrl: ['creamCake', 'brown'],
    np_top1: ['catCake', 'brown'], np_top2: ['berryCake', 'brown'], np_top3: ['berryCake', 'caramel'],
  }[id] ?? null;
}

/** Cap colour and legend for one key. choice = { novelties: 'none'|'some'|'all' } */
export function tiramisuCap(key, { novelties = 'none' } = {}) {
  const { cream, brown } = COLOURS;
  const { id } = key;
  const art = novelties !== 'none' && novelty(key, novelties);
  if (art) return { cap: COLOURS[art[1]], legend: cream, kit: 'Novelties', print: { kind: 'art', art: art[0] } };
  const print = /^f\d+$/.test(id) ? { kind: 'text', text: key.label, face: 'bold' } : iconPrint(key, 'Super', WORDS, { face: 'bold' });
  if (CREAM.test(id)) return { cap: cream, legend: brown, kit: 'Base', print };
  return { cap: CARAMEL.has(id) ? COLOURS.caramel : brown, legend: cream, kit: 'Base', print };
}

export const tiramisu = {
  id: 'tiramisu',
  name: 'GMK CYL Tiramisu',
  designer: 'JohnYYZ',
  year: '2021',
  profile: 'gmk-cherry',
  links: {
    page: 'https://www.gmk.net/shop/en/gmk-cyl-tiramisu-keycaps/fptk1676.0',
    gb: 'https://geekhack.org/index.php?topic=115181.0',
  },
  kits: [
    { id: 'base', name: 'Base', price: 127, shown: true },
    { id: 'novelties', name: 'Novelties', price: 49, shown: true },
    { id: 'spacebars', name: 'Spacebars', price: 30, shown: false, note: 'not shown' },
  ],
  currency: 'US$',
  swatches: [
    { cap: COLOURS.cream, legend: COLOURS.brown, letter: 'C', title: 'Cream, RAL 075 90 10' },
    { cap: COLOURS.brown, legend: COLOURS.cream, letter: 'B', title: 'Brown (estimated)' },
    { cap: COLOURS.caramel, legend: COLOURS.cream, letter: 'K', title: 'Caramel (estimated)' },
  ],
  colourNote: "Cream from the set's RAL code; brown and caramel estimated from the kit renders. Novelties are redrawn, not the kit's artwork.",
  options: [
    { id: 'novelties', label: 'Novelties kit', choices: [['none', 'Not added'], ['some', 'Esc, Enter and Super keys'], ['all', 'Every novelty that fits']] },
  ],
  capFor: (key, choice) => tiramisuCap(key, choice),
};
