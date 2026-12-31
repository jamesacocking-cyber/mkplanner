import { dot, strokePath } from './strokes.js';

// URSA's legends: capitals of one weight with round ends, everything centred on the cap. The font
// isn't public and no open one is close enough, so all of it is drawn here as strokes.
//
// Traced (2026-12-31) from FKcaps' picture of the URSA R2 Classic base kit, at one key pitch =
// 19.05 mm: 8.9 pixels to the millimetre, good to about 0.1 mm.

// Capitals and digits: [width, path to stroke, how far right of centre it stands on its own], in
// hundredths of the height between the middles of the top and bottom strokes. Round ones reach 1.5
// past both.
const GLYPHS = {
  A: [83.4, 'M0 100L41.7 0L83.4 100M12.5 70H70.9'],
  B: [64, 'M0 0H33A24.5 24.5 0 0 1 33 49H0M33 49H38.5A25.5 25.5 0 0 1 38.5 100H0V0', 3],
  C: [89, 'M89 17C80 5 66 -1.5 50.5 -1.5C21 -1.5 0 21 0 50S21 101.5 50.5 101.5C66 101.5 80 95 89 83'],
  D: [74, 'M0 0H27C55 0 74 21 74 50S55 100 27 100H0Z', 1],
  E: [64, 'M64 0H0V100H64M0 48.5H50.5'],
  F: [61, 'M61 0H0V100M0 49H49', 2],
  G: [88, 'M82.5 14C74 4 62 -1.5 49 -1.5C20.5 -1.5 0 21 0 50S20.5 101.5 49 101.5C65 101.5 78.5 94 88 82V49H60', 1.5],
  H: [74.3, 'M0 0V100M74.3 0V100M0 49.5H74.3'],
  I: [0, 'M0 0V100'],
  J: [55, 'M55 0V68C55 90 45 101.5 28 101.5C15 101.5 5 96 0 85'],
  K: [65, 'M0 0V100M62 0L0 64M25 38.5L65 100', 3],
  L: [54, 'M0 0V100H54', 3.5],
  M: [98, 'M0 100L4.6 0L49.3 88L93.4 0L98 100'],
  N: [78, 'M0 100V0L78 100V0'],
  O: [99, 'M49.5 -1.5A49.5 51.5 0 1 1 49.5 101.5A49.5 51.5 0 1 1 49.5 -1.5Z'],
  P: [61, 'M0 100V0H30.5A30.5 30.5 0 0 1 30.5 61H0', 2],
  Q: [99, 'M49.5 -1.5A49.5 51.5 0 1 1 49.5 101.5A49.5 51.5 0 1 1 49.5 -1.5ZM71 73L97 101'],
  R: [64, 'M0 100V0H33A29 29 0 0 1 33 58H0M36.5 58L64 100', 1.5],
  S: [69, 'M66 12C59 3 48 -1.5 36 -1.5C17 -1.5 4 8 4 24C4 56 69 39 69 74C69 91 55 101.5 36 101.5C21 101.5 8 97 0 87'],
  T: [70.6, 'M0 0H70.6M35.3 0V100'],
  U: [82.5, 'M0 0V60.2A41.25 41.25 0 0 0 82.5 60.2V0'],
  V: [83.5, 'M0 0L41.7 100L83.5 0'],
  W: [126.6, 'M0 0L27.5 100L62.4 10L96.3 100L126.6 0'],
  X: [74, 'M0 0L74 100M74 0L0 100'],
  Y: [77, 'M0 0L38.5 57V100M77 0L38.5 57'],
  Z: [72, 'M1 0H71L0 100H72'],
  0: [84, 'M42 -1.5C68 -1.5 84 19 84 50S68 101.5 42 101.5S0 81 0 50S16 -1.5 42 -1.5Z'],
  1: [38, 'M0 17L38 0V100', -11],
  2: [74, 'M3 20C7 6 20 -1.5 36 -1.5C56 -1.5 70 10 70 27C70 37 64 45 55 52.5L0 100H74'],
  3: [72, 'M4 13C11 3 22 -1.5 35 -1.5C54 -1.5 66 9 66 24C66 40 53 47 33 47C58 47 72 57 72 74C72 91 56 101.5 36 101.5C19 101.5 6 95 0 82'],
  4: [76, 'M42 0L0 74H76M55 44V100'],
  5: [72, 'M66 0H11L7 46C14 39 24 36 35 36C56 36 72 49 72 68C72 88 56 101.5 36 101.5C19 101.5 6 94 0 81'],
  6: [73, 'M66 8C58 1 50 -1.5 41 -1.5C14 -1.5 0 22 0 57C0 86 15 101.5 37 101.5C58 101.5 73 88 73 69C73 50 58 37 38 37C18 37 2 48 0 64'],
  7: [71, 'M0 0H71C45 28 25 60 21 100'],
  8: [72, 'M36 45C18 45 6 37 6 22C6 8 18.5 -1.5 36 -1.5S66 8 66 22C66 37 54 45 36 45C14.5 45 0 55 0 73C0 90 15.5 101.5 36 101.5S72 90 72 73C72 55 57.5 45 36 45Z', 1],
  9: [73, 'M7 92C15 99 23 101.5 32 101.5C59 101.5 73 78 73 43C73 14 58 -1.5 36 -1.5C15 -1.5 0 12 0 31C0 50 15 63 35 63C55 63 71 52 73 36'],
};
// The space between two glyphs in the same units, and pairs set tighter
const GAP = 53, WORD_GAP = 41;
const TIGHTER = { TA: 24, AT: 24, LT: 28, PA: 14, LO: 8, CT: 8, TR: 9, AC: 8, CA: 5, CK: 7, KS: 6, EV: 8 };

// Heights over all and stroke widths, in mm
const SIZE = { letter: [4, 0.48], digit: [3.26, 0.45], word: [2.35, 0.43] };
const SYMBOL = 0.44;

/** Letters or digits of one kind, centred on (x, y) */
function text(g, str, kind, x, y) {
  const [height, stroke] = SIZE[kind];
  const k = (height - stroke) / 100;
  let at = 0;
  const placed = [...str].map((ch, i) => {
    if (i && ch !== ' ') at += str[i - 1] === ' ' ? 0 : GAP - (TIGHTER[str[i - 1] + ch] ?? 0);
    const glyph = GLYPHS[ch], left = at + (str.length > 1 ? 0 : glyph[2] ?? 0);
    at += glyph ? glyph[0] : GAP + WORD_GAP;
    return [glyph, left];
  });
  g.save();
  g.translate(x - (at * k) / 2, y - 50 * k);
  g.scale(k, k);
  for (const [glyph, left] of placed) {
    if (!glyph) continue;
    g.save();
    g.translate(left, 0);
    strokePath(g, glyph[1], stroke / k);
    g.restore();
  }
  g.restore();
}
const widthOf = (str) => { // of a word, in mm
  const k = (SIZE.word[0] - SIZE.word[1]) / 100;
  return [...str].reduce((w, ch, i) => w + GLYPHS[ch][0] + (i ? GAP - (TIGHTER[str[i - 1] + ch] ?? 0) : 0), 0) * k + SIZE.word[1];
};

// Symbols: strokes in mm from the middle of the cap; dots are [x, y, across]
const SYMBOLS = {
  '~': ['M-1.5 -2.6C-1.1 -3.35 -.6 -3.35 0 -2.88S1.1 -2.4 1.5 -3.15'],
  '!': ['M0 -4.45V-2.45', [0, -1.41, 0.66]],
  '@': ['M.72 -3.45V-2.55C.72 -2.05 1.66 -2.05 1.66 -2.93C1.66 -3.9 .95 -4.55 .05 -4.55C-.9 -4.55 -1.58 -3.8 -1.58 -2.9C-1.58 -1.95 -.9 -1.3 .05 -1.3C.4 -1.3 .65 -1.36 .92 -1.5M.72 -2.9A.55 .6 0 1 1 -.38 -2.9A.55 .6 0 1 1 .72 -2.9Z'],
  '#': ['M-1.05 -3.72H1.25M-1.25 -2.56H1.1M-.35 -4.4L-.75 -1.78M.77 -4.4L.37 -1.78'],
  $: ['M.92 -3.7C.77 -4.05 .42 -4.22 0 -4.22C-.52 -4.22 -.88 -3.92 -.88 -3.5C-.88 -2.6 1 -3.02 1 -2.2C1 -1.8 .57 -1.52 0 -1.52C-.42 -1.52 -.8 -1.72 -.97 -2.06M0 -4.55V-4.22M0 -1.52V-1.2'],
  '%': ['M.95 -4.4L-.95 -1.38M-.52 -3.82A.47 .5 0 1 1 -1.46 -3.82A.47 .5 0 1 1 -.52 -3.82ZM1.46 -1.95A.47 .5 0 1 1 .52 -1.95A.47 .5 0 1 1 1.46 -1.95Z'],
  '^': ['M-1.22 -2.58L0 -4.2L1.22 -2.58'],
  '&': ['M1.2 -1.42L-.68 -3.6C-1 -4.05 -.7 -4.42 -.16 -4.42C.38 -4.42 .68 -4.02 .33 -3.55C.1 -3.25 -.45 -3.1 -.77 -2.85C-1.3 -2.42 -1.27 -1.4 -.22 -1.4C.55 -1.4 1.05 -1.9 1.12 -2.6'],
  '*': ['M-1.1 -3.2H1.3M-.5 -4.25L.7 -2.15M.7 -4.25L-.5 -2.15'],
  '(': ['M.2 -4.42C-.67 -3.4 -.67 -2.3 .2 -1.28'],
  ')': ['M-.37 -4.42C.5 -3.4 .5 -2.3 -.37 -1.28'],
  _: ['M-1.72 -1.3H1.72'],
  '+': ['M-1.13 -2.5H1.13M0 -3.63V-1.37'],
  '`': ['M-.32 1.4L.32 2.1'],
  '-': ['M-1.13 3H1.13'],
  '=': ['M-1.15 2.48H1.15M-1.15 3.5H1.15'],
  '{': ['M.55 -4.22C.05 -4.25 -.12 -4.05 -.12 -3.65V-3.1C-.12 -2.75 -.3 -2.52 -.65 -2.48C-.3 -2.44 -.12 -2.2 -.12 -1.85V-1.3C-.12 -.9 .05 -.7 .55 -.73'],
  '}': ['M-.55 -4.22C-.05 -4.25 .12 -4.05 .12 -3.65V-3.1C.12 -2.75 .3 -2.52 .65 -2.48C.3 -2.44 .12 -2.2 .12 -1.85V-1.3C.12 -.9 -.05 -.7 -.55 -.73'],
  '|': ['M0 -4.25V-.75'],
  '[': ['M.48 .82H-.26V4.28H.48'],
  ']': ['M-.48 .82H.26V4.28H-.48'],
  '\\': ['M-.85 .8L.6 4.28'],
  ':': [null, [0, -3.2, 0.76], [0, -1.46, 0.76]],
  '"': ['M-.55 -2.85V-1.65M.55 -2.85V-1.65'],
  ';': ['M.17 2.6L-.27 3.8', [0, 1.43, 0.76]],
  "'": ['M0 1.7V2.9'],
  '<': ['M.92 -3.46L-.92 -2.12L.92 -.78'],
  '>': ['M-.92 -3.46L.92 -2.12L-.92 -.78'],
  '?': ['M-1.02 -3.35C-.9 -3.95 -.5 -4.24 .02 -4.24C.62 -4.24 1.02 -3.85 1.02 -3.32C1.02 -2.5 -.02 -2.5 -.02 -1.72', [-0.02, -1.06, 0.68]],
  ',': ['M.2 2.62L-.24 3.78'],
  '.': [null, [0, 2.8, 0.78]],
  '/': ['M.72 1.05L-.72 4.25'],
};

function symbol(g, [path, ...dots], x, y) {
  g.save();
  g.translate(x, y);
  if (path) strokePath(g, path, SYMBOL);
  for (const [dx, dy, across] of dots) dot(g, dx - across / 2, dy - across / 2, across);
  g.restore();
}

// Icons, in mm from their middle: [path, stroke, width over all]
const ICONS = {
  // Shift's hollow arrow
  shift: ['M0 -1.65L1.95 .32C2 .5 1.95 .6 1.75 .6H1V1.45H-1V.6H-1.75C-1.95 .6 -2 .5 -1.95 .32Z', 0.42, 4.3],
  tab: ['M-1.95 0H1.05M-.05 -1.1L1.2 0L-.05 1.1M1.95 -1.3V1.3', 0.42, 4.4],
  // a diamond for the Windows key, two of them, one behind the other, for Fn
  win: ['M-.25 -1.85Q0 -2.1 .25 -1.85L1.85 -.25Q2.1 0 1.85 .25L.25 1.85Q0 2.1 -.25 1.85L-1.85 .25Q-2.1 0 -1.85 -.25Z', 0.38, 4.4],
  fn: ['M-.2 -2.07Q0 -2.27 .2 -2.07L1.5 -.77Q1.7 -.57 1.5 -.37L.2 1.02Q0 1.22 -.2 1.02L-1.5 -.37Q-1.7 -.57 -1.5 -.77ZM1.38 .28Q1.7 .55 1.5 .75L.2 2.1Q0 2.3 -.2 2.1L-1.5 .75Q-1.7 .55 -1.38 .28', 0.36, 3.7],
};
const ARROWS = { up: 'M-1.33 .72L0 -.72L1.33 .72', down: 'M-1.33 -.72L0 .72L1.33 -.72', left: 'M.72 -1.33L-.72 0L.72 1.33', right: 'M-.72 -1.33L.72 0L-.72 1.33' };

function shape(g, path, stroke, x, y) {
  g.save();
  g.translate(x, y);
  strokePath(g, path, stroke);
  g.restore();
}

/** Draw one cap's legend; w x d is its top face */
export function drawUrsa(g, legend, w, d) {
  const x = w / 2, y = d / 2;
  switch (legend.kind) {
    case 'alpha':
      text(g, legend.text, 'letter', x, y);
      break;
    case 'dual':
      symbol(g, SYMBOLS[legend.top], x, y);
      if (GLYPHS[legend.bottom]) text(g, legend.bottom, 'digit', x, y + 3.05);
      else symbol(g, SYMBOLS[legend.bottom], x, y);
      break;
    case 'arrow':
      shape(g, ARROWS[legend.dir], 0.46, x, y);
      break;
    case 'icon':
      shape(g, ...ICONS[legend.icon].slice(0, 2), x, y);
      break;
    case 'icontext': { // the arrow before "SHIFT", or after "TAB"
      const [path, stroke, wide] = ICONS[legend.icon];
      const gap = 2.1, word = widthOf(legend.text), left = x - (wide + gap + word) / 2;
      const after = legend.icon === 'tab';
      shape(g, path, stroke, left + wide / 2 + (after ? word + gap : 0), y);
      text(g, legend.text, 'word', left + word / 2 + (after ? 0 : wide + gap), y);
      break;
    }
    default:
      text(g, legend.text, 'word', x, y);
  }
}
