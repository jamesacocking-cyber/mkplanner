import * as THREE from 'three';

// Keycap legends, laid out the way GMK does it on its standard (CYL) doubleshot sets:
// top-left aligned, shifted symbol stacked above the base symbol on number and
// punctuation keys, small text on modifiers.
//
// The typeface is OpenCherry (fonts/OpenCherry-Regular.otf, MIT licence), an open
// recreation of the Cherry doubleshot legend font that GMK inherited with Cherry's
// tooling: a rounded, monoline Helvetica-like sans. It has no arrow glyphs, so arrows are
// drawn as strokes of the same weight.
//
// All legends go into one atlas texture (one texture for every cap top on the board), so
// the live view uploads one image and Photo mode needs one texture layer.

const FONT = 'OpenCherry';
const CAP_HEIGHT_EM = 0.7; // OpenCherry: capHeight 700 / unitsPerEm 1000


// Sizes in mm (cap height) and margins from the top surface's edge.
const SIZE = { alpha: 3.7, dual: 2.9, fkey: 2.6, text: 2.15 };
const MARGIN = { left: 1.85, top: 1.75, dualGap: 1.25 };

const SHIFTED = {
  grave: ['~', '`'], 1: ['!', '1'], 2: ['@', '2'], 3: ['#', '3'], 4: ['$', '4'], 5: ['%', '5'],
  6: ['^', '6'], 7: ['&', '7'], 8: ['*', '8'], 9: ['(', '9'], 0: [')', '0'], minus: ['_', '-'],
  equal: ['+', '='], lbracket: ['{', '['], rbracket: ['}', ']'], backslash: ['|', '\\'],
  semicolon: [':', ';'], quote: ['"', "'"], comma: ['<', ','], period: ['>', '.'], slash: ['?', '/'],
  iso_backslash: ['|', '\\'], iso_hash: ['~', '#'], bksp_split_l: ['|', '\\'], bksp_split_r: ['~', '`'],
};
const TEXT = { caps: 'Caps Lock', caps_stepped: 'Caps Lock', numlock: 'Num Lock', bksp: 'Backspace', kp_enter: 'Enter', kp_enter_split_b: 'Enter' };
const ARROWS = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };

let fontReady = null;
/** Load the legend font once (resolves even if it fails, so the page still renders). */
export function loadLegendFont(url = 'fonts/OpenCherry-Regular.otf') {
  if (!fontReady) {
    fontReady = (async () => {
      try {
        const face = new FontFace(FONT, `url(${url})`);
        await face.load();
        document.fonts.add(face);
      } catch (e) {
        console.warn('Legend font failed to load; using Helvetica', e);
      }
    })();
  }
  return fontReady;
}

/** What to print on a key: { kind: 'alpha'|'dual'|'text'|'fkey'|'arrow'|'none', ... } */
export function legendFor(key) {
  const id = key.id;
  const label = key.label ?? '';
  if (!label && !TEXT[id]) return { kind: 'none' };
  if (SHIFTED[id]) return { kind: 'dual', top: SHIFTED[id][0], bottom: SHIFTED[id][1] };
  if (ARROWS[label]) return { kind: 'arrow', dir: ARROWS[label] };
  if (/^[a-z]$/.test(id)) return { kind: 'alpha', text: label.toUpperCase() };
  if (/^f\d+$/.test(id)) return { kind: 'fkey', text: label };
  if (/^kp/.test(id) && label.length <= 2) return { kind: 'alpha', text: label };
  return { kind: 'text', text: TEXT[id] ?? label };
}

function drawArrow(g, x, y, size, dir) {
  // Arrow fitting a box of height `size` with its top-left at (x, y)
  const s = size;
  g.save();
  g.lineWidth = s * 0.17;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  const cx = x + s * 0.5, cy = y + s * 0.5, h = s * 0.5, head = s * 0.34;
  const seg = {
    up: [[cx, cy + h], [cx, cy - h], [cx - head, cy - h + head], [cx, cy - h], [cx + head, cy - h + head]],
    down: [[cx, cy - h], [cx, cy + h], [cx - head, cy + h - head], [cx, cy + h], [cx + head, cy + h - head]],
    left: [[cx + h, cy], [cx - h, cy], [cx - h + head, cy - head], [cx - h, cy], [cx - h + head, cy + head]],
    right: [[cx - h, cy], [cx + h, cy], [cx + h - head, cy - head], [cx + h, cy], [cx + h - head, cy + head]],
  }[dir];
  g.moveTo(seg[0][0], seg[0][1]);
  g.lineTo(seg[1][0], seg[1][1]);
  g.moveTo(seg[2][0], seg[2][1]);
  g.lineTo(seg[3][0], seg[3][1]);
  g.lineTo(seg[4][0], seg[4][1]);
  g.stroke();
  g.restore();
}

/**
 * Draw one cap top into the atlas.
 * @param g      2D context
 * @param cell   { x, y, w, h } inner rectangle in px (the cap top's full extent)
 * @param pxPerMm scale
 * @param legend from legendFor()
 * @param colours { cap, legend }
 * @param showLegends
 */
function drawCap(g, cell, pad, pxPerMm, legend, colours, showLegends) {
  g.fillStyle = colours.cap;
  g.fillRect(cell.x - pad, cell.y - pad, cell.w + 2 * pad, cell.h + 2 * pad);
  if (!showLegends || legend.kind === 'none') return;
  g.fillStyle = colours.legend;
  g.strokeStyle = colours.legend;
  const left = cell.x + MARGIN.left * pxPerMm;
  const top = cell.y + MARGIN.top * pxPerMm;
  const text = (str, capMm, baselineY) => {
    const px = (capMm / CAP_HEIGHT_EM) * pxPerMm;
    g.font = `${px}px ${FONT}, "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.textBaseline = 'alphabetic';
    // keep long words on the cap
    const maxW = cell.w - 2 * MARGIN.left * pxPerMm;
    const w = g.measureText(str).width;
    if (w > maxW) g.font = `${px * (maxW / w)}px ${FONT}, "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.fillText(str, left, baselineY);
  };
  switch (legend.kind) {
    case 'alpha':
      text(legend.text, SIZE.alpha, top + SIZE.alpha * pxPerMm);
      break;
    case 'fkey':
      text(legend.text, SIZE.fkey, top + SIZE.fkey * pxPerMm);
      break;
    case 'dual': {
      const y1 = top + SIZE.dual * pxPerMm;
      text(legend.top, SIZE.dual, y1);
      text(legend.bottom, SIZE.dual, y1 + (SIZE.dual + MARGIN.dualGap) * pxPerMm);
      break;
    }
    case 'arrow':
      drawArrow(g, left - 0.2 * pxPerMm, top - 0.1 * pxPerMm, SIZE.alpha * 1.05 * pxPerMm, legend.dir);
      break;
    default:
      text(legend.text, SIZE.text, top + SIZE.text * pxPerMm);
  }
}

/**
 * Pack every cap top into one atlas.
 * @param caps [{ key, tw, td, colours }] (tw, td = top surface size in mm)
 * @returns { texture, rects: Map(key.id -> { u0, v0, du, dv }) }
 */
export function buildLegendAtlas(caps, { showLegends = true, size = 2048, maxPxPerMm = 12, minPxPerMm = 5 } = {}) {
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
    drawCap(g, p.cell, pad, ppm, legendFor(p.cap.key), p.cap.colours, showLegends);
    rects.set(p.cap.key.id, {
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
