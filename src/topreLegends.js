import { line, strokePath } from './strokes.js';

// The legends of the Realforce R4's own keycaps, dye-sublimated in a Futura-like face. Topre's font
// isn't public; Jost (fonts/, OFL) is an open Futura. At one height, 2.3 mm, its words come out as
// wide as every word measured on the keyboard, to a few per cent.
//
// Sizes and positions were measured (2026-12-31) from Topre's own straight-down photo, at one key
// pitch = 19.05 mm: 7.8 to 22 pixels to the millimetre. The function row's small pictures are too
// faint there to copy: they are plain drawings of the same things. Delete's small print on its
// front side can't be read and is left out.

export const TOPRE_FONT = 'Jost';
const CAP_EM = 0.703; // its capitals, in ems
const SIZE = { letter: 3.15, digit: 3.2, word: 2.3 }; // capital heights, in mm
// How far down the cap's top face the middle of a legend is
const AT = { letter: 0.483, upper: 0.29, lower: 0.68, word: 0.515, fRow: 0.708, sub: 0.295, arrow: 0.8 };
const LEFT = 1.6; // words start here
const LINE = 2.95; // line pitch of two-line words

/** Set the font up for text whose capitals are `size` mm tall; returns mm per canvas unit */
function face(g, size) {
  // drawn large and scaled down: small canvas fonts have rounded metrics
  g.font = `100px "${TOPRE_FONT}", Futura, "Century Gothic", "Helvetica Neue", Arial, sans-serif`;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  return size / (100 * CAP_EM);
}
/** The ink of a text: how far it reaches left and right of where it is drawn, in mm */
function inkOf(g, str, size) {
  const k = face(g, size), m = g.measureText(str);
  return { left: m.actualBoundingBoxLeft * k, right: m.actualBoundingBoxRight * k, wide: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * k };
}
/** Text with its ink starting at x and the middle of its capitals at y */
function text(g, str, size, x, y) {
  const { left } = inkOf(g, str, size);
  const k = face(g, size);
  g.save();
  g.translate(x + left, y + size / 2);
  g.scale(k, k);
  g.fillText(str, 0, 0);
  g.restore();
}
const centred = (g, str, size, x, y) => text(g, str, size, x - inkOf(g, str, size).wide / 2, y);

// The function row's pictures: [width in mm, draw(g) round their middle]
const speaker = (g, waves) => {
  const p = new Path2D('M-1.55 -.42H-.95L-.2 -1V1L-.95 .42H-1.55Z');
  g.fill(p);
  waves.forEach((d) => strokePath(g, d, 0.22));
};
const PICTURES = {
  // switching between two devices
  devices: [3.5, (g) => {
    strokePath(g, 'M.75 .55H-1.6V-1H1.6V-.55M-.7 .95H.45M-.15 .55V.95', 0.24);
    strokePath(g, 'M1.05 -.35H1.62V.95H1.05Z', 0.22);
  }],
  battery: [3.5, (g) => {
    strokePath(g, 'M-1.6 -.75H1.2V.75H-1.6Z', 0.24);
    strokePath(g, 'M1.62 -.3V.3', 0.26);
    g.fillRect(-1.25, -0.42, 1.55, 0.84);
  }],
  bluetooth: [1.1, (g) => strokePath(g, 'M-.48 -.55L.45 .5L0 1.02V-1.02L.45 -.5L-.48 .55', 0.24)],
  mute: [3.1, (g) => speaker(g, ['M.35 -.45L1.25 .45M1.25 -.45L.35 .45'])],
  quieter: [2.2, (g) => speaker(g, ['M.3 -.42Q.62 0 .3 .42'])],
  louder: [3.1, (g) => speaker(g, ['M.25 -.42Q.57 0 .25 .42', 'M.68 -.72Q1.2 0 .68 .72', 'M1.1 -1Q1.8 0 1.1 1'])],
  // three steps up
  steps: [6.4, (g) => { [[-2.35, 0.55], [0, 0], [2.35, -0.55]].forEach(([x, y]) => g.fillRect(x - 0.8, y - 0.42, 1.6, 0.84)); }],
};
/** The small legends over a function key's name: words and pictures in a row, centred on x */
function row(g, parts, x, y) {
  const gap = 0.45;
  const widths = parts.map((p) => (PICTURES[p] ? PICTURES[p][0] : inkOf(g, p, SIZE.word).wide));
  let at = x - (widths.reduce((sum, w) => sum + w, 0) + gap * (parts.length - 1)) / 2;
  parts.forEach((p, i) => {
    if (PICTURES[p]) {
      g.save();
      g.translate(at + widths[i] / 2, y);
      PICTURES[p][1](g);
      g.restore();
    } else text(g, p, SIZE.word, at, y);
    at += widths[i] + gap;
  });
}

const ARROWS = { up: 'M-1.2 .62L0 -.62L1.2 .62', down: 'M-1.2 -.62L0 .62L1.2 -.62', left: 'M.62 -1.2L-.62 0L.62 1.2', right: 'M-.62 -1.2L.62 0L-.62 1.2' };

/** Draw one cap's legend; w x d is its top face */
export function drawTopre(g, legend, w, d) {
  const x = w / 2;
  switch (legend.kind) {
    case 'alpha':
      // Futura's J stands on the line here; Jost's hangs below it
      if (legend.text === 'J') {
        const top = d * AT.letter - SIZE.letter / 2;
        strokePath(g, `M${x + 0.42} ${top + 0.17}v2.05q0 .78 -.68 .78q-.42 0 -.68 -.3`, 0.36);
      } else centred(g, legend.text, SIZE.letter, x, d * AT.letter);
      break;
    case 'dual':
      // the underscore is a dash like the one under it, only longer
      if (legend.top === '_') line(g, [[x - 1.25, d * 0.32], [x + 1.25, d * 0.32]], { width: 0.26, cap: 'butt' });
      else centred(g, legend.top, SIZE.word, x, d * AT.upper);
      centred(g, legend.bottom, SIZE.digit, x, d * AT.lower);
      break;
    case 'arrow':
      g.save();
      g.translate(x, d * AT.arrow);
      strokePath(g, ARROWS[legend.dir], 0.34);
      g.restore();
      break;
    case 'win': // the Windows logo's four panes, printed fainter than the words
      g.save();
      g.globalAlpha = 0.5;
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.fillRect(LEFT + 0.1 + i * 2.5, d * 0.43 - 2.35 + j * 2.5, 2.2, 2.2);
      g.restore();
      break;
    case 'over': // a function key: its name, and what it does with Fn
      row(g, legend.over, x, d * AT.sub);
      if (legend.left) text(g, legend.text, SIZE.word, LEFT - 0.3, d * AT.fRow);
      else centred(g, legend.text, SIZE.word, x, d * AT.fRow);
      break;
    default: {
      const lines = String(legend.text).split('\n');
      lines.forEach((str, i) => text(g, str, SIZE.word, LEFT, d * AT.word + (i - (lines.length - 1) / 2) * LINE));
    }
  }
}
