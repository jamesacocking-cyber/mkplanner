import * as THREE from 'three';
import { line, dot, arrowHead, arrow, homingBar } from './strokes.js';
import { ART } from './legendArt.js';
import { drawMaths } from './mathSymbols.js';
import { drawMtnu, MTNU_FONT } from './mtnuLegends.js';
import { drawTopre, TOPRE_FONT } from './topreLegends.js';
import { drawUrsa } from './ursaLegends.js';
import { drawSlots, drawPlastic } from './seeThrough.js';

// Keycap legends, laid out the way GMK does it on its standard (CYL) doubleshot sets:
// top-left aligned, shifted symbol stacked above the base symbol on number and
// punctuation keys, small text on modifiers.
//
// The typeface is OpenCherry (fonts/OpenCherry-Regular.otf, MIT licence), an open
// recreation of the Cherry doubleshot legend font that GMK inherited with Cherry's
// tooling: a rounded, monoline Helvetica-like sans. It has no arrow glyphs, so arrows are
// drawn as strokes of the same weight.
//
// Sizes and positions were measured (2026-12-23) from three official kit renders: Prussian
// Alert Base and Cyrillic, and Analog Dreams R3 Latin Base. The two designers' renders agree
// to about 0.2 mm. OpenCherry's punctuation is far smaller than GMK's, so symbols are drawn
// to their measured boxes instead (SYMBOLS below).
//
// All legends go into one atlas texture (one texture for every cap top on the board), so
// the live view uploads one image and Photo mode needs one texture layer.

const FONT = 'OpenCherry';
const CAP_HEIGHT_EM = 0.72; // OpenCherry: its capitals are 720-726 units of 1000
const BOLD_CAP_HEIGHT_EM = 0.716; // Arimo

// The bold Helvetica-like face of icon-mod sets' words (Prussian Alert), and of the Cyrillic
// letters OpenCherry has no glyph for.
const BOLD_FONT = 'Arimo';
// Japanese sub-legends
const KANA_FONT = 'Noto Sans JP Kana';

// All in mm on the cap's top face, from its back-left corner.
// Capital heights: letters and numpad digits; number-row digits; words on modifiers and F keys
const SIZE = { alpha: 4.5, dual: 3.0, text: 2.42, boldText: 2.3 };
const LEFT = 1.4; // left edge of the legends
const LEFT_WIDE = 1.9; // words and icons on caps of 1.25u and wider
const RIGHT = 1.15; // right margin of sub-legends
const BASE = { alpha: 6.0, upper: 5.85, lower: 11.9, text: 7.95, sub: 12.4 }; // baselines
const LINE = 4.1; // line pitch of two-line words
const STROKE = 0.62; // symbols
const ALPHA_ROUND = 0.1; // letters are printed a touch heavier than OpenCherry's

const SHIFTED = {
  grave: ['~', '`'], 1: ['!', '1'], 2: ['@', '2'], 3: ['#', '3'], 4: ['$', '4'], 5: ['%', '5'],
  6: ['^', '6'], 7: ['&', '7'], 8: ['*', '8'], 9: ['(', '9'], 0: [')', '0'], minus: ['_', '-'],
  equal: ['+', '='], lbracket: ['{', '['], rbracket: ['}', ']'], backslash: ['|', '\\'],
  semicolon: [':', ';'], quote: ['"', "'"], comma: ['<', ','], period: ['>', '.'], slash: ['?', '/'],
  iso_backslash: ['|', '\\'], iso_hash: ['~', '#'], bksp_split_l: ['|', '\\'], bksp_split_r: ['~', '`'],
};

const TEXT = { caps: 'Caps Lock', caps_stepped: 'Caps Lock', numlock: 'Num Lock', bksp: 'Backspace', kp_enter: 'Enter', kp_enter_split_b: 'Enter' };
// Cyrillic capitals drawn with OpenCherry's identical Latin ones
const CYR_AS_LATIN = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X' };
const ARROWS = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };

const FONT_FILES = {
  base: [
    [FONT, 'OpenCherry-Regular.otf'],
    [BOLD_FONT, 'Arimo-Bold-latin.woff2', { weight: '700' }],
    [BOLD_FONT, 'Arimo-Medium-cyrillic.woff2', { weight: '500', unicodeRange: 'U+0400-045F, U+2116' }],
  ],
  // only fetched for the sets that use them
  kana: [[KANA_FONT, 'NotoSansJP-Medium-kana.woff2']],
  mtnu: [[MTNU_FONT, 'NationalPark-Regular-latin.woff2']],
  topre: [[TOPRE_FONT, 'Jost-Regular-latin.woff2']],
};
// Keycap makers' own lettering, by a set's legendStyle.face
const FACES = { mtnu: drawMtnu, topre: drawTopre, ursa: drawUrsa };
const fontsReady = new Map();
/**
 * Load the fonts a build needs, each once (resolves even if one fails, so the page still
 * renders).
 * @param style the set's legendStyle
 * @param caseFace the lettering printed on the board's case, where it needs one of these fonts
 */
export function loadLegendFont(style = {}, caseFace = null) {
  const load = async ([name, file, options]) => {
    try {
      const face = new FontFace(name, `url(fonts/${file})`, options);
      await face.load();
      document.fonts.add(face);
    } catch (e) {
      console.warn(`Legend font ${file} failed to load; using the system's`, e);
    }
  };
  const groups = new Set(['base', style.kana && 'kana', style.face, caseFace].filter((group) => FONT_FILES[group]));
  return Promise.all([...groups].map((group) => {
    if (!fontsReady.has(group)) fontsReady.set(group, Promise.all(FONT_FILES[group].map(load)));
    return fontsReady.get(group);
  }));
}

/**
 * A set's own legend for a key (see data/sets/prussian-alert.js), filled in from the
 * plain legend where it leaves parts out: a 'dual' spec takes the key's usual pair, and one
 * without a kind is the plain legend plus its extras (kana, maths).
 */
export function resolvePrint(print, key) {
  if (!print?.kind) return { ...legendFor(key), ...print };
  if (print.kind === 'dual' && SHIFTED[key.id]) return { top: SHIFTED[key.id][0], bottom: SHIFTED[key.id][1], ...print };
  return print;
}

/** What to print on a key: { kind: 'alpha'|'dual'|'text'|'arrow'|'none', ... } */
export function legendFor(key) {
  const id = key.id;
  const label = key.label ?? '';
  if (!label && !TEXT[id]) return { kind: 'none' };
  if (SHIFTED[id]) return { kind: 'dual', top: SHIFTED[id][0], bottom: SHIFTED[id][1] };
  if (ARROWS[label]) return { kind: 'arrow', dir: ARROWS[label] };
  if (/^[a-z]$/.test(id)) return { kind: 'alpha', text: label.toUpperCase() };
  if (/^kp/.test(id) && label.length <= 2) return { kind: 'alpha', text: label };
  return { kind: 'text', text: TEXT[id] ?? label };
}

// ---------------------------------------------------------------- symbols and arrows
// Everything here draws in mm: the context is scaled and moved to the cap top's corner.

function comma(g, x, y) {
  dot(g, x, y, 0.95);
  line(g, [[x + 0.67, y + 0.5], [x + 0.62, y + 1.1], [x + 0.32, y + 1.65]], { width: 0.5 });
}

// Symbols by their measured box: x, y (back-left corner), w, h. draw(g, w, h, t) works from
// the box's corner with stroke t; `font` symbols are OpenCherry's own glyph fitted to h.
const inset = (t, w, h) => [t / 2, t / 2, w - t / 2, h - t / 2];
const SYMBOLS = {
  '~': { x: 1.45, y: 3.2, w: 5.2, h: 2.0, draw(g, w, h, t) {
    const [l, a, r, b] = inset(t, w, h);
    g.lineWidth = t; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(l, b);
    g.bezierCurveTo(w * 0.24, a - h * 0.42, w * 0.38, a + h * 0.1, w * 0.5, h * 0.5);
    g.bezierCurveTo(w * 0.62, b - h * 0.1, w * 0.76, b + h * 0.42, r, a);
    g.stroke();
  } },
  '`': { x: 1.55, y: 9.4, w: 1.4, h: 1.8, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, a], [r, b]], { width: t }); } },
  '!': { x: 1.65, y: 2.6, w: 0.75, h: 3.2, draw(g, w, h) { line(g, [[w / 2, 0.36], [w / 2, 1.85]], { width: 0.72 }); dot(g, 0, h - 0.75, 0.75); } },
  '@': { x: 1.4, y: 1.7, h: 4.2, font: true },
  '#': { x: 1.45, y: 2.7, w: 3.3, h: 3.1, draw(g, w, h) {
    const t = 0.52;
    const [l, a, r, b] = inset(t, w, h);
    line(g, [[l + 0.2, h * 0.32], [r, h * 0.32]], { width: t }); line(g, [[l, h * 0.68], [r - 0.25, h * 0.68]], { width: t });
    line(g, [[w * 0.42, a], [w * 0.27, b]], { width: t }); line(g, [[w * 0.73, a], [w * 0.58, b]], { width: t });
  } },
  $: { x: 1.4, y: 2.25, h: 3.75, font: true },
  '%': { x: 1.4, y: 2.75, h: 3.1, font: true },
  '^': { x: 1.45, y: 3.5, w: 3.4, h: 2.35, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, b], [w / 2, a], [r, b]], { width: t }); } },
  '&': { x: 1.4, y: 2.75, h: 3.1, font: true },
  '*': { x: 1.5, y: 3.25, w: 2.7, h: 2.6, draw(g, w, h, t) {
    const r = h / 2 - t * 0.42;
    for (let i = 0; i < 3; i++) {
      const c = Math.cos((i * Math.PI) / 3 + Math.PI / 2) * r, s = Math.sin((i * Math.PI) / 3 + Math.PI / 2) * r;
      line(g, [[w / 2 - c, h / 2 - s], [w / 2 + c, h / 2 + s]], { width: t * 0.85 });
    }
  } },
  '(': { x: 1.95, y: 2.3, w: 1.1, h: 3.6, draw(g, w, h, t) { const [, a, r, b] = inset(t, w, h); g.lineWidth = t; g.lineCap = 'round'; g.beginPath(); g.moveTo(r, a); g.quadraticCurveTo(-w * 0.22, h / 2, r, b); g.stroke(); } },
  ')': { x: 2.1, y: 2.3, w: 1.1, h: 3.6, draw(g, w, h, t) { const [l, a, , b] = inset(t, w, h); g.lineWidth = t; g.lineCap = 'round'; g.beginPath(); g.moveTo(l, a); g.quadraticCurveTo(w * 1.22, h / 2, l, b); g.stroke(); } },
  _: { x: 1.45, y: 4.85, w: 3.6, h: STROKE, draw(g, w, h, t) { line(g, [[t / 2, h / 2], [w - t / 2, h / 2]], { width: t }); } },
  '-': { x: 1.45, y: 8.95, w: 2.2, h: STROKE, draw(g, w, h, t) { line(g, [[t / 2, h / 2], [w - t / 2, h / 2]], { width: t }); } },
  '+': { x: 1.6, y: 2.85, w: 2.6, h: 2.6, draw(g, w, h, t) { line(g, [[t / 2, h / 2], [w - t / 2, h / 2]], { width: t }); line(g, [[w / 2, t / 2], [w / 2, h - t / 2]], { width: t }); } },
  '=': { x: 1.6, y: 9.5, w: 2.6, h: 2.0, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, a], [r, a]], { width: t }); line(g, [[l, b], [r, b]], { width: t }); } },
  '{': { x: 1.4, y: 1.3, h: 5.1, font: true, bold: 0.12 },
  '}': { x: 1.4, y: 1.3, h: 5.1, font: true, bold: 0.12 },
  '[': { x: 1.4, y: 7.95, w: 1.5, h: 4.4, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[r, a], [l, a], [l, b], [r, b]], { width: t }); } },
  ']': { x: 1.4, y: 7.95, w: 1.5, h: 4.4, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, a], [r, a], [r, b], [l, b]], { width: t }); } },
  '|': { x: 1.9, y: 1.5, w: STROKE, h: 4.1, draw(g, w, h, t) { line(g, [[w / 2, t / 2], [w / 2, h - t / 2]], { width: t }); } },
  '¦': { x: 1.9, y: 1.5, w: STROKE, h: 4.1, draw(g, w, h, t) { line(g, [[w / 2, t / 2], [w / 2, h * 0.36]], { width: t }); line(g, [[w / 2, h * 0.64], [w / 2, h - t / 2]], { width: t }); } },
  '\\': { x: 1.9, y: 7.75, w: 2.2, h: 3.9, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, a], [r, b]], { width: t }); } },
  '/': { x: 1.4, y: 8.7, w: 2.1, h: 3.5, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[r, a], [l, b]], { width: t }); } },
  ':': { x: 1.4, y: 3.0, w: 0.95, h: 3.0, draw(g, w, h) { dot(g, 0, 0, w); dot(g, 0, h - w, w); } },
  ';': { x: 1.4, y: 8.3, w: 0.95, h: 3.8, draw(g, w) { dot(g, 0, 0, w); comma(g, 0, 1.95); } },
  '"': { x: 1.4, y: 4.4, w: 2.1, h: 1.55, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, a], [l, b]], { width: t }); line(g, [[r, a], [r, b]], { width: t }); } },
  "'": { x: 2.0, y: 10.4, w: STROKE, h: 1.55, draw(g, w, h, t) { line(g, [[w / 2, t / 2], [w / 2, h - t / 2]], { width: t }); } },
  '<': { x: 1.4, y: 2.65, w: 2.8, h: 3.3, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[r, a], [l, h / 2], [r, b]], { width: t }); } },
  '>': { x: 1.4, y: 2.65, w: 2.8, h: 3.3, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, a], [r, h / 2], [l, b]], { width: t }); } },
  ',': { x: 1.4, y: 10.4, w: 0.95, h: 1.9, draw(g) { comma(g, 0, 0); } },
  '.': { x: 1.4, y: 11.05, w: 0.95, h: 0.95, draw(g, w) { dot(g, 0, 0, w); } },
  '?': { x: 1.4, y: 1.95, h: 4.2, font: true },
  // numpad operators
  '−': { w: 3.4, h: STROKE, draw(g, w, h, t) { line(g, [[t / 2, h / 2], [w - t / 2, h / 2]], { width: t }); } },
  '×': { w: 3.2, h: 3.2, draw(g, w, h, t) { const [l, a, r, b] = inset(t, w, h); line(g, [[l, a], [r, b]], { width: t }); line(g, [[r, a], [l, b]], { width: t }); } },
  '÷': { w: 3.6, h: 3.4, draw(g, w, h, t) { line(g, [[t / 2, h / 2], [w - t / 2, h / 2]], { width: t }); dot(g, w / 2 - 0.4, 0, 0.8); dot(g, w / 2 - 0.4, h - 0.8, 0.8); } },
};

/**
 * One symbol in its box; x, y, w, h and right (a right edge to line up with) override the
 * measured ones.
 */
function drawSymbol(g, ch, { x, y, w, h, right = null, stroke = STROKE } = {}) {
  const s = SYMBOLS[ch];
  const H = h ?? s.h;
  g.save();
  if (s.font) {
    // measured at a large size: small canvas fonts have rounded metrics
    g.font = `100px ${FONT}, "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    const m = g.measureText(ch);
    const k = H / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    const W = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) * k;
    g.translate(right != null ? right - W : x ?? s.x, y ?? s.y);
    g.scale(k, k);
    g.fillText(ch, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    if (s.bold) {
      g.lineWidth = s.bold / k;
      g.lineJoin = 'round';
      g.strokeText(ch, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    }
  } else {
    const W = w ?? s.w;
    g.translate(right != null ? right - W : x ?? s.x, y ?? s.y);
    s.draw(g, W, H, stroke);
  }
  g.restore();
}

/** Arrow keys: 5.8 mm long; up and down sit at the letters' top, left and right mid-cap. */
const ARROW_LEN = 5.8;
function drawArrow(g, dir) {
  const x = LEFT, cx = LEFT + 1.45, y0 = 1.8, cy = 6.3;
  if (dir === 'up') arrow(g, cx, y0 + ARROW_LEN, cx, y0);
  else if (dir === 'down') arrow(g, cx, y0, cx, y0 + ARROW_LEN);
  else if (dir === 'left') arrow(g, x + ARROW_LEN, cy, x, cy);
  else arrow(g, x, cy, x + ARROW_LEN, cy);
}
/** A return arrow: the tip at (x, y), w mm long, its hook rising hook mm at the right end. */
function returnArrow(g, x, y, w, hook, len, wide) {
  line(g, [[x + 1.6, y], [x + w - 0.31, y], [x + w - 0.31, y - hook]], { width: 0.62, cap: 'butt' });
  arrowHead(g, x, y, -1, 0, len, wide);
}
/** The hollow block arrow of Shift (up) and Caps Lock (down): 6.1 mm wide, 6 mm tall. */
function hollowArrow(g, x, y, down = false) {
  const t = 0.58, w = 6.1, h = 6.0, head = 3.1, stem = 2.8;
  const l = t / 2, r = w - t / 2, a = t / 2, b = h - t / 2, s0 = (w - stem + t) / 2, s1 = (w + stem - t) / 2;
  const pts = [[w / 2, a], [r, head], [s1, head], [s1, b], [s0, b], [s0, head], [l, head]];
  line(g, pts.map(([px, py]) => [x + px, y + (down ? h - py : py)]), { width: t, close: true });
}
/** One line of the Tab icon: an arrow against a bar, 6.4 mm long, centred on y. */
function tabArrow(g, x, y, toRight) {
  const w = 6.4, t = 0.55, bar = 3.1;
  const bx = toRight ? x + w - t / 2 : x + t / 2;
  line(g, [[bx, y - bar / 2], [bx, y + bar / 2]], { width: t, cap: 'butt' });
  if (toRight) arrow(g, x, y, bx - t / 2, y, 2.7, 3.0, 0.65);
  else arrow(g, x + w, y, bx + t / 2, y, 2.7, 3.0, 0.65);
}

/** OG icon modifiers, as printed on a cap whose top face is `depth` mm deep. */
function drawIcon(g, x, icon, depth) {
  switch (icon) {
    case 'shift': hollowArrow(g, x, 1.5); break;
    case 'caps': hollowArrow(g, x, 1.5, true); break;
    case 'num': hollowArrow(g, x + 1.4, 4.3, true); break;
    case 'tab': tabArrow(g, x, 4.0, false); tabArrow(g, x, 10.1, true); break;
    case 'bksp': arrow(g, x + 7.1, 6.5, x, 6.5); break;
    case 'enter': returnArrow(g, x, 7.8, 16.5, 3.5); break;
    // on a 2u tall key the icon sits just above the middle
    case 'kpenter': returnArrow(g, x, depth > 20 ? 17.6 : 9.4, 5.8, 6.0); break;
    default: break;
  }
}

/**
 * Japanese sub-legends: the legend bottom right, its shifted form top right. style gives each
 * one's em size, how far its middle is from the cap's right edge, and its height.
 */
function drawKana(g, w, style, [main, shifted]) {
  const glyph = (ch, { em, right, y }, byInk) => {
    g.save();
    // the corner brackets are printed taller than the kana
    const k = (em / 100) * ('「」'.includes(ch) ? 1.4 : 1);
    g.translate(w - right, y);
    g.scale(k, k);
    g.font = `100px "${KANA_FONT}", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", Meiryo, sans-serif`;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    // a kana's square reaches 88 above the baseline and 12 below; small kana and marks sit off
    // centre in theirs, so those are centred by their ink
    const m = g.measureText(ch);
    const at = byInk ? [(m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2] : [-50, 38];
    g.fillText(ch, ...at);
    g.restore();
  };
  glyph(main, style.main, '゛゜'.includes(main));
  if (shifted) glyph(shifted, style.shifted, true);
}

/**
 * Draw one cap top into the atlas.
 * @param g      2D context
 * @param cell   { x, y, w, h } inner rectangle in px (the cap top's full extent)
 * @param pxPerMm scale
 * @param legend from resolvePrint()
 * @param colours { cap, legend, sub, faint }; a see-through cap has `plastic` in place of cap, and
 *   the layer inside it cap and slots (see seeThrough.js)
 * @param showLegends
 * @param style  the set's legendStyle (see buildLegendAtlas)
 */
function drawCap(g, cell, pad, pxPerMm, legend, colours, showLegends, style) {
  if (colours.plastic) drawPlastic(g, cell, pad, pxPerMm, colours.plastic);
  else {
    g.fillStyle = colours.cap;
    g.fillRect(cell.x - pad, cell.y - pad, cell.w + 2 * pad, cell.h + 2 * pad);
  }
  const wMm = cell.w / pxPerMm;
  const depth = cell.h / pxPerMm;
  const paint = (colour) => { g.fillStyle = colour ?? colours.legend; g.strokeStyle = colour ?? colours.legend; };
  /** Draw in mm from the cap top's back-left corner */
  const mm = (draw, colour = null) => {
    g.save();
    paint(colour);
    g.translate(cell.x, cell.y);
    g.scale(pxPerMm, pxPerMm);
    draw();
    g.restore();
  };
  if (colours.slots) mm(() => drawSlots(g, wMm, depth, legend), colours.slots);
  if (!showLegends || legend.kind === 'none' || colours.slots) return;
  paint();
  if (FACES[style.face]) {
    mm(() => FACES[style.face](g, legend, wMm, depth));
    return;
  }
  /** Text with its capitals capMm tall and its baseline at y; x is its left (or right) edge, in mm */
  const text = (str, capMm, y, { x = LEFT, right = null, colour = null, weight = null, round = 0, stay = false } = {}) => {
    const px = (capMm / (weight ? BOLD_CAP_HEIGHT_EM : CAP_HEIGHT_EM)) * pxPerMm;
    const font = (size) => (weight ? `${weight} ${size}px ${BOLD_FONT}, ` : `${size}px ${FONT}, `) + '"Helvetica Neue", Helvetica, Arial, sans-serif';
    g.font = font(px);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    paint(colour);
    let m = g.measureText(str);
    const inkW = () => m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    // a long word is shrunk to stay on the cap, and moves left to stay centred (unless it has
    // to stay beside an icon)
    const maxW = cell.w - 1.4 * pxPerMm;
    if (inkW() > maxW) {
      g.font = font(px * (maxW / inkW()));
      m = g.measureText(str);
    }
    const ink = right != null ? right * pxPerMm - inkW() : stay ? x * pxPerMm : Math.min(x * pxPerMm, Math.max(0, (cell.w - inkW()) / 2));
    const at = [cell.x + ink + m.actualBoundingBoxLeft, cell.y + y * pxPerMm];
    g.fillText(str, ...at);
    if (round) {
      // a little more weight, with rounded corners like the doubleshot letters
      g.lineWidth = round * pxPerMm;
      g.lineJoin = 'round';
      g.strokeText(str, ...at);
    }
    paint(null);
  };
  /** A word in the set's own weight */
  const word = (str, y, x = LEFT, stay = false) => text(str, SIZE.text, y, { x, stay, round: style.wordWeight ?? 0 });
  /** The two stacked legends of a number or punctuation key */
  const stacked = (top, bottom, colour = null) => {
    [[top, BASE.upper], [bottom, BASE.lower]].forEach(([ch, y]) => {
      if (SYMBOLS[ch]) mm(() => drawSymbol(g, ch), colour);
      else text(ch, SIZE.dual, y, { colour });
    });
  };
  const bold = legend.face === 'bold';
  const wide = wMm > 13 ? LEFT_WIDE : LEFT;
  switch (legend.kind) {
    case 'alpha': {
      const op = legend.text === '-' ? '−' : legend.text;
      const s = SYMBOLS[op];
      if (op === '.') mm(() => drawSymbol(g, '.', { y: BASE.alpha - 0.95 }));
      else if (s && !s.font) {
        // numpad operators: centred on the words' line; a 2u tall key's is bigger and mid-cap
        const tall = depth > 20;
        const k = tall ? 5.7 : op === '*' ? 3.0 : op === '+' || op === '−' ? 3.4 : null;
        const w = k ?? s.w, h = op === '−' ? s.h : k ?? s.h;
        mm(() => drawSymbol(g, op, { x: LEFT, y: (tall ? 15.5 : 6.5) - h / 2, w, h }));
      } else text(legend.text, SIZE.alpha, BASE.alpha, { round: ALPHA_ROUND });
      break;
    }
    case 'dual': {
      // Latin pair at the left (faded on a low-contrast kit), optional sub-legends at the
      // right in the set's sub-legend colour, lined up as on a 1u cap
      stacked(legend.top, legend.bottom, legend.faintLatin ? colours.faint : null);
      const colour = colours.sub ?? colours.legend;
      const right = Math.min(wMm, 11.85) - RIGHT;
      const { subTop, subBottom } = legend;
      if (legend.faintLatin) {
        // the Cyrillic kit's punctuation: as heavy as its letters
        if (subTop === ',') mm(() => { g.translate(right - 1.15, 4.6); g.scale(1.2, 1.2); comma(g, 0, 0); }, colour);
        else if (subTop) mm(() => drawSymbol(g, subTop, { y: 1.0, w: 2.6, h: 4.15, right, stroke: 0.8 }), colour);
        if (subBottom) mm(() => drawSymbol(g, subBottom, { y: 10.85, w: 1.15, h: 1.15, right }), colour);
      } else {
        const y = { '"': 2.25, ':': 2.75, ';': 2.15, '?': 2.6 }[subTop];
        if (y) mm(() => drawSymbol(g, subTop, { y, h: subTop === '?' ? 3.2 : undefined, right, stroke: 0.55 }), colour);
        else if (subTop) text(subTop, SIZE.dual, BASE.upper, { right, colour, weight: 500 });
        if (subBottom) text(subBottom, 3.9, 12.6, { right, colour, weight: 500 });
      }
      break;
    }
    case 'cyr': {
      // Cyrillic first: the usual Latin legends faded, the Cyrillic letter as big as the
      // Latin one, at the front right
      const [a, b] = legend.latin;
      if (b) stacked(a, b, colours.faint);
      else text(a, SIZE.alpha, BASE.alpha, { colour: colours.faint, round: ALPHA_ROUND });
      const latin = CYR_AS_LATIN[legend.main];
      const right = Math.min(wMm, 11.85) - RIGHT;
      if (latin) text(latin, SIZE.alpha, BASE.sub, { right, round: ALPHA_ROUND });
      else text(legend.main, SIZE.alpha - 0.2, BASE.sub - 0.1, { right: right - 0.1, weight: 500, round: 0.2 });
      break;
    }
    case 'arrow':
      mm(() => drawArrow(g, legend.dir));
      break;
    case 'art':
      mm(() => ART[legend.art](g, wMm, depth, colours.cap));
      break;
    case 'icon':
      mm(() => drawIcon(g, wide, legend.icon, depth));
      break;
    case 'icontext': {
      // an icon, then the word (Analog Dreams: "<- Backspace", "<-' Enter", "^ Shift"), closer
      // together on a stepped Caps Lock
      const stepped = legend.icon === 'caps' && wMm < 20;
      const x = stepped ? 1.6 : wide;
      const dx = { shift: 7.4, caps: stepped ? 6.2 : 7.4, enter: 8.7, bksp: 3.8 }[legend.icon];
      mm(() => {
        if (legend.icon === 'shift' || legend.icon === 'caps') hollowArrow(g, x, 3.6, legend.icon === 'caps');
        else if (legend.icon === 'enter') returnArrow(g, x, 7.7, 7.5, 2.1, 2.8, 2.9);
        else arrow(g, x + 2.9, 7.0, x, 7.0, 1.6, 1.7, 0.5);
      });
      word(legend.text, BASE.text, x + dx, stepped);
      break;
    }
    case 'tabtext':
      // |<- over the word, ->| under it
      mm(() => { tabArrow(g, wide, 2.8, false); tabArrow(g, wide, 11.3, true); });
      word(legend.text, 8.25, wide);
      break;
    case 'textover': {
      // the word, the return arrow under it (numpad Enter)
      const y = depth > 20 ? 15.8 : 6.3;
      word(legend.text, y);
      mm(() => returnArrow(g, LEFT, y + 3.9, 7.7, 2.1, 2.8, 2.9));
      break;
    }
    case 'numnav': {
      // numpad digit, a little smaller than a letter; its nav word under it, or an arrow at
      // the right
      if (legend.text === '.') mm(() => drawSymbol(g, '.', { y: 4.8 }));
      else text(legend.text, 4.1, 5.75, { round: ALPHA_ROUND });
      const nav = legend.nav.arrow;
      if (nav === 'up') mm(() => arrow(g, 9.0, 12.1, 9.0, 6.0));
      else if (nav === 'down') mm(() => arrow(g, 9.0, 6.0, 9.0, 12.1));
      else if (nav === 'left') mm(() => arrow(g, 10.5, 8.9, 4.3, 8.9));
      else if (nav === 'right') mm(() => arrow(g, 4.3, 8.9, 10.5, 8.9));
      else text(legend.nav, SIZE.text, 11.7);
      break;
    }
    default: {
      // words on modifiers and F keys: one or two lines, centred front to back
      const lines = String(legend.text).split('\n');
      const y0 = BASE.text - ((lines.length - 1) * LINE) / 2;
      lines.forEach((str, i) => {
        if (bold) text(str, SIZE.boldText, y0 + i * LINE, { x: wide, weight: 700 });
        else word(str, y0 + i * LINE, wide);
      });
    }
  }
  if (legend.kana) mm(() => drawKana(g, wMm, style.kana, legend.kana), colours.sub);
  if (legend.maths) mm(() => drawMaths(g, legend.maths, wMm), colours.sub);
}

/**
 * Pack every cap top into one atlas.
 * @param caps [{ id, key, tw, td, colours }] (id: the key's, unless given; tw, td = top surface size
 *   in mm)
 * @param style the set's legendStyle: face ('mtnu', 'topre' or 'ursa': the maker's own lettering),
 *   wordWeight (mm added to the strokes of its words), kana (where its Japanese sub-legends go, see
 *   drawKana), homing (the bar on F and J: { wide, up from the front edge, sag }, in mm)
 * @returns { texture, rects: Map(id -> { u0, v0, du, dv }) }
 */
export function buildLegendAtlas(caps, { showLegends = true, style = {}, size = 2048, maxPxPerMm = 12, minPxPerMm = 5 } = {}) {
  const pad = 6;
  let layout = null;
  for (let ppm = maxPxPerMm; ppm >= minPxPerMm && !layout; ppm -= 1) layout = pack(caps, ppm, pad, size);
  if (!layout) layout = pack(caps, minPxPerMm, pad, size * 2) ?? pack(caps, 3, pad, size * 2);
  const { ppm, placed, width, height } = layout;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  const rects = new Map();
  for (const p of placed) {
    const key = p.cap.key;
    drawCap(g, p.cell, pad, ppm, resolvePrint(p.cap.print, key), p.cap.colours, showLegends, style);
    if (style.homing && (key.id === 'f' || key.id === 'j')) {
      const { wide, up, sag } = style.homing;
      g.save();
      g.translate(p.cell.x, p.cell.y);
      g.scale(ppm, ppm);
      homingBar(g, p.cap.tw / 2, p.cap.td - up, wide, sag);
      g.restore();
    }
    rects.set(p.cap.id ?? key.id, {
      u0: p.cell.x / width,
      v0: 1 - (p.cell.y + p.cell.h) / height, // flipY: canvas top is v = 1
      du: p.cell.w / width,
      dv: p.cell.h / height,
    });
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, rects, pxPerMm: ppm };
}

function pack(caps, ppm, pad, W) {
  const items = caps.map((cap) => ({ cap, w: Math.ceil(cap.tw * ppm), h: Math.ceil(cap.td * ppm) }))
    .sort((a, b) => b.h - a.h || b.w - a.w);
  let x = 0, y = 0, shelfH = 0;
  const placed = [];
  for (const it of items) {
    const ow = it.w + 2 * pad, oh = it.h + 2 * pad;
    if (ow > W) return null;
    if (x + ow > W) { x = 0; y += shelfH; shelfH = 0; }
    placed.push({ cap: it.cap, cell: { x: x + pad, y: y + pad, w: it.w, h: it.h } });
    x += ow;
    shelfH = Math.max(shelfH, oh);
  }
  const height = y + shelfH;
  if (height > W) return null;
  // round the height up to a multiple of 64 to keep the canvas tidy
  return { ppm, placed, width: W, height: Math.max(64, Math.ceil(height / 64) * 64) };
}
