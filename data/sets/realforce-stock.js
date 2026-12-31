// The keycaps the black Realforce R4 comes with: dark grey PBT, legends dye-sublimated in black.
//
// Kitting, legends and colours were read (2026-12-31) from Topre's own photos of the keyboard and
// the owner's. No colour values are published: these are set so that the caps look in the 3D view as
// they do in those photos. Delete also has small print on its front side, which can't be read there.

const CAP = '#4f5457', LEGEND = '#16181a';

const WORDS = {
  caps: 'CapsLock', bksp: 'Backspace', enter: 'Enter', tab: 'Tab', lshift: 'Shift', rshift: 'Shift',
  lctrl: 'Ctrl', rctrl: 'Ctrl', lalt: 'Alt', ralt: 'Alt', fn: 'Fn',
  prtsc: 'Print\nScreen', scrlk: 'Scroll\nLock', ins: 'Insert', home: 'Home', pgup: 'Page\nUp', del: 'Delete', end: 'End', pgdn: 'Page\nDown',
};
// What the function row does with Fn, printed small over the keys' names
const OVER = {
  esc: ['devices'], f1: ['bluetooth', '1'], f2: ['bluetooth', '2'], f3: ['bluetooth', '3'], f4: ['bluetooth', '4'], f5: ['USB'],
  f6: ['mute'], f7: ['quieter'], f8: ['louder'], f9: ['devices', 'Chk'], f10: ['battery', 'Chk'], f11: ['Eco'], f12: ['Save'],
};
function print({ id, label }) {
  if (WORDS[id]) return { kind: 'text', text: WORDS[id] };
  if (OVER[id]) return { kind: 'over', over: OVER[id], text: label };
  if (id === 'pause') return { kind: 'over', over: ['steps'], text: 'Pause', left: true };
  return id === 'lwin' || id === 'rwin' ? { kind: 'win' } : null;
}

export const realforceStock = {
  id: 'realforce-stock',
  name: 'Stock keycaps',
  designer: 'Topre',
  mount: 'topre',
  profile: 'topre-oem',
  links: { page: 'https://www.realforce.co.jp/en/products/series_r4.html' },
  kits: [{ id: 'stock', name: 'Comes with the keyboard', price: null, shown: true }],
  included: true, // nothing to buy
  swatches: [{ cap: CAP, legend: LEGEND, letter: 'R', title: 'Dark grey with black legends' }],
  colourNote: "Colours matched to Topre's photos. Lettering drawn with the closest open font.",
  options: [],
  legendStyle: { face: 'topre', homing: { wide: 3.6, up: 0.7, sag: 0 } },
  capFor: (key) => ({ cap: CAP, legend: LEGEND, kit: 'Comes with the keyboard', print: print(key) }),
};
