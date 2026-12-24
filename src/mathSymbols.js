import { arrow, strokeUnitPath } from './strokes.js';

// The maths symbols printed under Keykobo Ohm's letters (after the "space-cadet" keyboard),
// drawn as strokes. Sizes measured (2026-12-24) from the Circuit Base kit image, in mm.

const WIDTH = 0.7;
const RIGHT = 1.0; // from the cap's right edge
const BOTTOM = 13.4; // the symbols stand on one line, from the cap's back edge
const MIDDLE = 11.4; // the low ones sit around this height instead

// [width, height, path in a 1 x 1 box, whether it is a low one]
const PATHS = {
  '∧': [3.8, 4.5, 'M0 1L.5 0L1 1'],
  '∨': [3.8, 4.5, 'M0 0L.5 1L1 0'],
  '∩': [3.5, 4.5, 'M0 1V.4A.5 .4 0 0 1 1 .4V1'],
  '∪': [3.5, 4.5, 'M0 0V.6A.5 .4 0 0 0 1 .6V0'],
  '⊂': [4.5, 3.3, 'M1 0H.36A.36 .5 0 0 0 .36 1H1', true],
  '⊃': [4.5, 3.3, 'M0 0H.64A.36 .5 0 0 1 .64 1H0', true],
  '∀': [3.8, 4.3, 'M0 0L.5 1L1 0M.2 .4H.8'],
  '∞': [6.3, 3.5, 'M.5 .5C.6 .2 .7 0 .78 0A.22 .5 0 0 1 .78 1C.7 1 .6 .8 .5 .5S.3 0 .22 0A.22 .5 0 0 0 .22 1C.3 1 .4 .8 .5 .5', true],
  '∃': [3.6, 4.3, 'M0 0H1V1H0M.12 .5H1'],
  '∂': [3.5, 4.5, 'M.1 .1C.3 -.02 .55 -.02 .72 .1C.95 .27 1 .5 1 .66C1 .87 .78 1 .5 1C.2 1 0 .87 0 .68C0 .5 .2 .36 .5 .36C.75 .36 .92 .44 1 .58'],
  '⊥': [3.8, 4.2, 'M0 1H1M.5 0V1'],
  '⊤': [3.8, 4.2, 'M0 0H1M.5 0V1'],
  '⊢': [4.3, 3.8, 'M0 0V1M0 .5H1', true],
  '⊣': [4.3, 3.8, 'M1 0V1M0 .5H1', true],
  '⌊': [3.2, 4.2, 'M0 0V1H1'],
  '⌈': [3.2, 4.2, 'M0 1V0H1'],
  '≠': [4.8, 3.6, 'M0 .32H1M0 .74H1M.74 0L.26 1', true],
  '≃': [4.7, 3.4, 'M0 .42C.1 .08 .25 -.05 .42 .16S.85 .55 1 .05M0 1H1', true],
  '≡': [4.6, 3.4, 'M0 0H1M0 .5H1M0 1H1', true],
  '≤': [3.7, 4.3, 'M1 0L0 .35L1 .7M0 1H1'],
  '≥': [3.7, 4.3, 'M0 0L1 .35L0 .7M0 1H1'],
};
const ARROWS = { '↑': [0, -1], '↓': [0, 1], '←': [-1, 0], '→': [1, 0] };
const HEAD = [2.0, 2.6, 0.6]; // an arrowhead's length and width, and its shaft's width

/** Draw one symbol at the front right of a cap w mm wide */
export function drawMaths(g, ch, w) {
  const right = w - RIGHT;
  if (PATHS[ch]) {
    const [sw, sh, path, low] = PATHS[ch];
    strokeUnitPath(g, path, right - sw, low ? MIDDLE - sh / 2 : BOTTOM - sh, sw, sh, WIDTH);
  } else if (ch === '↔') {
    arrow(g, right - 3, MIDDLE, right - 6.2, MIDDLE, ...HEAD);
    arrow(g, right - 3.2, MIDDLE, right, MIDDLE, ...HEAD);
  } else {
    const [dx, dy] = ARROWS[ch];
    const long = dx ? 5.4 : 4.9;
    const x = right - (dx ? long : HEAD[1]) / 2, y = MIDDLE;
    arrow(g, x - (dx * long) / 2, y - (dy * long) / 2, x + (dx * long) / 2, y + (dy * long) / 2, ...HEAD);
  }
}
