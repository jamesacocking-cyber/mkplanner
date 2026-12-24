import { line, dot, arrow, arrowHead, strokePath, strokeUnitPath } from './strokes.js';

// MTNU's legends: its own round-ended, one-weight lettering, all capitals, everything centred
// on the cap. The font isn't public. National Park (fonts/, OFL), drawn from routed park signs,
// is the closest open one; what MTNU draws differently is strokes here.
//
// Sizes, shapes and positions were measured (2026-12-24) from a straight-down photo of a real
// WoB set and from GMK's Classic Beige and WoB kit images, which agree with each other, at one
// key pitch = 19.05 mm. All in mm, from the middle of the cap's top face.

export const MTNU_FONT = 'National Park';
const CAP_EM = 0.71; // its capitals and digits, in ems
const SIZE = { letter: 4.9, digit: 3.65, symbol: 3.25, word: 2.8 }; // capital heights
const WEIGHT = { digit: 0.06, symbol: 0.08, word: 0.09 }; // added to the font's strokes, thin when small
const UPPER = -2.9, LOWER = 2.4; // the two legends of a number or punctuation key
const LINE = 3.7; // line pitch of two-line words
const THICK = 0.57, THIN = 0.46; // strokes of symbols on their own, and of stacked ones

// Letters and digits MTNU draws unlike the font: [advance, path to stroke], in hundredths of an
// em from the baseline. Q is the font's O with a straight tail.
const OWN = {
  1: [34, 'M7 -46L21 -67V-4'],
  E: [61, 'M53 -66H12V-4H53M12 -40H40'],
  F: [57.5, 'M51 -66H12V-4M12 -39H38'],
  L: [57.5, 'M12 -67V-4H51'],
  Q: [67.8, 'M35 -27L58 -1.5'],
  W: [69, 'M4 -67L17 -4L34.5 -52L52 -4L65 -67'],
};
const OWN_STROKE = 8.2; // the font's own stroke width, in the same units

// Stacked symbols: [width, height, path in a 1 x 1 box, height above (-) or below the middle]
const STACKED = {
  '~': [2.7, 1.1, 'M0 1C.12 -.1 .32 -.2 .5 .5S.88 1.1 1 0', -3.4],
  '`': [1.15, 1.5, 'M0 0L1 1', 1.4],
  '^': [2.75, 1.7, 'M0 1L.5 0L1 1', -3.0],
  '*': [2.75, 2.5, 'M0 .5H1M.24 0L.76 1M.76 0L.24 1', -2.9],
  '(': [0.95, 3.3, 'M1 0C-.1 .3 -.1 .7 1 1', UPPER],
  ')': [0.95, 3.3, 'M0 0C1.1 .3 1.1 .7 0 1', UPPER],
  _: [3.85, THIN, 'M0 0H1', -1.55],
  '-': [2.05, THIN, 'M0 0H1', 2.3],
  '+': [2.35, 2.35, 'M0 .5H1M.5 0V1', -2.8],
  '=': [2.25, 1.45, 'M0 0H1M0 1H1', LOWER],
  '{': [1.35, 3.5, 'M1 0C.5 0 .45 .08 .45 .22C.45 .4 .4 .5 0 .5C.4 .5 .45 .6 .45 .78C.45 .92 .5 1 1 1', UPPER],
  '}': [1.35, 3.5, 'M0 0C.5 0 .55 .08 .55 .22C.55 .4 .6 .5 1 .5C.6 .5 .55 .6 .55 .78C.55 .92 .5 1 0 1', UPPER],
  '[': [1.2, 3.5, 'M1 0H0V1H1', 2.5],
  ']': [1.2, 3.5, 'M0 0H1V1H0', 2.5],
  '¦': [THIN, 3.5, 'M0 0V.38M0 .62V1', UPPER],
  '\\': [2.25, 3.3, 'M0 0L1 1', 2.5],
  '/': [2.25, 3.3, 'M1 0L0 1', 2.5],
  '"': [2.05, 1.65, 'M.2 0L0 1M1 0L.8 1', -3.2],
  "'": [0.75, 1.65, 'M1 0L0 1', 1.6],
  '#': [3.0, 3.6, 'M.42 0L.23 1M.77 0L.58 1M.13 .3H1M0 .68H.87', UPPER],
  '<': [2.05, 3.2, 'M1 0L0 .5L1 1', -2.6],
  '>': [2.05, 3.2, 'M0 0L1 .5L0 1', -2.6],
};
// The numpad's operators, on their own mid-cap: [width, height, path]
const OPERATORS = {
  '÷': [3.3, THICK, 'M0 0H1'],
  '×': [2.7, 2.7, 'M0 0L1 1M1 0L0 1'],
  '−': [2.75, THICK, 'M0 0H1'],
  '+': [3.15, 3.15, 'M0 .5H1M.5 0V1'],
};

/** Text with its capitals `cap` mm tall, centred on (x, y); weight (mm) is added to its strokes */
function text(g, str, cap, x, y, weight = 0) {
  // drawn large and scaled down: small canvas fonts have rounded metrics
  const k = cap / (CAP_EM * 100);
  g.save();
  g.translate(x, y + cap / 2);
  g.scale(k, k);
  g.font = `100px "${MTNU_FONT}", "Helvetica Neue", Helvetica, Arial, sans-serif`;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const glyphs = [...str].map((ch) => ({ ch, own: OWN[ch], width: OWN[ch]?.[0] ?? g.measureText(ch).width }));
  g.translate(-glyphs.reduce((sum, { width }) => sum + width, 0) / 2, 0);
  for (const { ch, own, width } of glyphs) {
    const printed = ch === 'Q' ? 'O' : own ? '' : ch;
    if (printed) g.fillText(printed, 0, 0);
    if (printed && weight) {
      g.lineWidth = weight / k;
      g.lineJoin = 'round';
      g.strokeText(printed, 0, 0);
    }
    if (own) strokePath(g, own[1], OWN_STROKE + weight / k);
    if (ch === '0') line(g, [[width / 2 - 15, -16], [width / 2 + 15, -55]], { width: 7 }); // slashed
    g.translate(width, 0);
  }
  g.restore();
}

const boxed = (g, [w, h, path], x, y, width) => strokeUnitPath(g, path, x - w / 2, y - h / 2, w, h, width);

/** One of the two legends of a number or punctuation key; at = UPPER or LOWER */
function stacked(g, ch, x, middle, at) {
  const y = middle + at;
  if (STACKED[ch]) boxed(g, STACKED[ch], x, middle + STACKED[ch][3], THIN);
  else if (ch === ':') [-3.1, -1.4].forEach((dy) => dot(g, x - 0.4, middle + dy - 0.4, 0.8));
  else if (ch === '.') dot(g, x - 0.4, middle + 2.5, 0.8);
  else if (ch === ';' || ch === ',') {
    if (ch === ';') dot(g, x - 0.4, y - 1.3, 0.8);
    dot(g, x - 0.4, y + 0.4, 0.8);
    line(g, [[x + 0.2, y + 0.9], [x - 0.2, y + 1.65]], { width: 0.38 });
  } else if (ch === '!') {
    g.lineWidth = 0.3;
    g.lineJoin = 'round';
    const bang = new Path2D(`M${x - 0.25} ${y - 1.7}h.5l-.22 2.25h-.06z`);
    g.fill(bang);
    g.stroke(bang);
    dot(g, x - 0.35, y + 1.15, 0.7);
  } else if ('@$%&'.includes(ch)) text(g, ch, SIZE.symbol, x, y - (ch === '@' ? 0.45 : 0), WEIGHT.symbol); // @ hangs low in the font
  else text(g, ch, SIZE.digit, x, y, WEIGHT.digit);
}

/** Draw one cap's legend; w x d is its top face */
export function drawMtnu(g, legend, w, d) {
  const x = w / 2, y = d / 2;
  switch (legend.kind) {
    case 'alpha':
      if (legend.text === '.') dot(g, x - 0.5, y + 1.2, 1.0);
      else if (OPERATORS[legend.text]) {
        boxed(g, OPERATORS[legend.text], x, y, THICK);
        if (legend.text === '÷') [-1.3, 1.3].forEach((dy) => dot(g, x - 0.4, y + dy - 0.4, 0.8));
      } else text(g, legend.text, SIZE.letter, x, y - 0.1);
      break;
    case 'dual':
      stacked(g, legend.top, x, y, UPPER);
      stacked(g, legend.bottom, x, y, LOWER);
      break;
    case 'arrow': {
      const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[legend.dir];
      arrow(g, x - dx * 2.4, y - dy * 2.4, x + dx * 2.4, y + dy * 2.4, 2.1, 2.6, THICK, 1);
      break;
    }
    case 'icon': // the numpad's Enter
      line(g, [[x + 1.65, y - 2.6], [x + 1.65, y + 0.2], [x - 0.6, y + 0.2]], { width: THICK });
      arrowHead(g, x - 1.95, y + 0.2, -1, 0, 1.9, 2.3, 1);
      break;
    default: {
      const lines = String(legend.text).split('\n');
      lines.forEach((str, i) => text(g, str, SIZE.word, x, y + (i - (lines.length - 1) / 2) * LINE, WEIGHT.word));
    }
  }
}
