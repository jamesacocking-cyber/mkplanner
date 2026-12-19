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
// ---------------------------------------------------------------- sub-legends
// Second-script legends on the alphas, number row and punctuation, per key id:
// [legend, shifted legend]. Placed as GMK prints them: bottom right (the shifted one top
// right), beside the Latin legends; a "mono" kit prints the script alone on the letters.
//
// Kana: the JIS kana layout on ANSI caps as GMK prints it on the owner's GMK Dualshot R2
// katakana kit (JIS-only keys' kana moved onto = [ ] \ and ').
const HIRAGANA = {
  1: ['ぬ'], 2: ['ふ'], 3: ['あ', 'ぁ'], 4: ['う', 'ぅ'], 5: ['え', 'ぇ'], 6: ['お', 'ぉ'], 7: ['や', 'ゃ'], 8: ['ゆ', 'ゅ'],
  9: ['よ', 'ょ'], 0: ['わ', 'を'], minus: ['ほ'], equal: ['゜', '「'], lbracket: ['゛', '」'], rbracket: ['む', 'ー'],
  backslash: ['へ', '¥'],
  q: ['た'], w: ['て'], e: ['い', 'ぃ'], r: ['す'], t: ['か'], y: ['ん'], u: ['な'], i: ['に'], o: ['ら'], p: ['せ'],
  a: ['ち'], s: ['と'], d: ['し'], f: ['は'], g: ['き'], h: ['く'], j: ['ま'], k: ['の'], l: ['り'], semicolon: ['れ'],
  quote: ['け', 'ろ'],
  z: ['つ', 'っ'], x: ['さ'], c: ['そ'], v: ['ひ'], b: ['こ'], n: ['み'], m: ['も'], comma: ['ね', '、'], period: ['る', '。'],
  slash: ['め', '・'],
};
const toKatakana = (t) => t.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const KATAKANA = Object.fromEntries(Object.entries(HIRAGANA).map(([k, v]) => [k, v.map(toKatakana)]));
// Korean 2-set (Dubeolsik), with the tensed consonants and ㅒ ㅖ on shift
const HANGUL = {
  q: ['ㅂ', 'ㅃ'], w: ['ㅈ', 'ㅉ'], e: ['ㄷ', 'ㄸ'], r: ['ㄱ', 'ㄲ'], t: ['ㅅ', 'ㅆ'], y: ['ㅛ'], u: ['ㅕ'], i: ['ㅑ'], o: ['ㅐ', 'ㅒ'],
  p: ['ㅔ', 'ㅖ'], a: ['ㅁ'], s: ['ㄴ'], d: ['ㅇ'], f: ['ㄹ'], g: ['ㅎ'], h: ['ㅗ'], j: ['ㅓ'], k: ['ㅏ'], l: ['ㅣ'],
  z: ['ㅋ'], x: ['ㅌ'], c: ['ㅊ'], v: ['ㅍ'], b: ['ㅠ'], n: ['ㅜ'], m: ['ㅡ'],
};
// Russian ЙЦУКЕН
const CYRILLIC = {
  grave: ['Ё'], q: ['Й'], w: ['Ц'], e: ['У'], r: ['К'], t: ['Е'], y: ['Н'], u: ['Г'], i: ['Ш'], o: ['Щ'], p: ['З'],
  lbracket: ['Х'], rbracket: ['Ъ'], a: ['Ф'], s: ['Ы'], d: ['В'], f: ['А'], g: ['П'], h: ['Р'], j: ['О'], k: ['Л'],
  l: ['Д'], semicolon: ['Ж'], quote: ['Э'], z: ['Я'], x: ['Ч'], c: ['С'], v: ['М'], b: ['И'], n: ['Т'], m: ['Ь'],
  comma: ['Б'], period: ['Ю'],
};
// Greek (standard layout; Q carries ; and : there, so it is left Latin)
const GREEK = {
  w: ['ς'], e: ['Ε'], r: ['Ρ'], t: ['Τ'], y: ['Υ'], u: ['Θ'], i: ['Ι'], o: ['Ο'], p: ['Π'], a: ['Α'], s: ['Σ'], d: ['Δ'],
  f: ['Φ'], g: ['Γ'], h: ['Η'], j: ['Ξ'], k: ['Κ'], l: ['Λ'], z: ['Ζ'], x: ['Χ'], c: ['Ψ'], v: ['Ω'], b: ['Β'], n: ['Ν'],
  m: ['Μ'],
};
// Arabic 101, with Eastern Arabic numerals on the number row
const ARABIC = {
  grave: ['ذ'], 1: ['١'], 2: ['٢'], 3: ['٣'], 4: ['٤'], 5: ['٥'], 6: ['٦'], 7: ['٧'], 8: ['٨'], 9: ['٩'], 0: ['٠'],
  q: ['ض'], w: ['ص'], e: ['ث'], r: ['ق'], t: ['ف'], y: ['غ'], u: ['ع'], i: ['ه'], o: ['خ'], p: ['ح'], lbracket: ['ج'],
  rbracket: ['د'], a: ['ش'], s: ['س'], d: ['ي'], f: ['ب'], g: ['ل'], h: ['ا'], j: ['ت'], k: ['ن'], l: ['م'],
  semicolon: ['ك'], quote: ['ط'], z: ['ئ'], x: ['ء'], c: ['ؤ'], v: ['ر'], b: ['لا'], n: ['ى'], m: ['ة'], comma: ['و'],
  period: ['ز'], slash: ['ظ'],
};
// Cangjie radicals (Traditional Chinese input)
const CANGJIE = Object.fromEntries(Object.entries({
  a: '日', b: '月', c: '金', d: '木', e: '水', f: '火', g: '土', h: '竹', i: '戈', j: '十', k: '大', l: '中', m: '一',
  n: '弓', o: '人', p: '心', q: '手', r: '口', s: '尸', t: '廿', u: '山', v: '女', w: '田', x: '難', y: '卜', z: '重',
}).map(([k, v]) => [k, [v]]));
// Zhuyin (Bopomofo), the standard Taiwanese layout
const ZHUYIN = Object.fromEntries(Object.entries({
  1: 'ㄅ', 2: 'ㄉ', 3: 'ˇ', 4: 'ˋ', 5: 'ㄓ', 6: 'ˊ', 7: '˙', 8: 'ㄚ', 9: 'ㄞ', 0: 'ㄢ', minus: 'ㄦ',
  q: 'ㄆ', w: 'ㄊ', e: 'ㄍ', r: 'ㄐ', t: 'ㄔ', y: 'ㄗ', u: 'ㄧ', i: 'ㄛ', o: 'ㄟ', p: 'ㄣ',
  a: 'ㄇ', s: 'ㄋ', d: 'ㄎ', f: 'ㄑ', g: 'ㄕ', h: 'ㄘ', j: 'ㄨ', k: 'ㄜ', l: 'ㄠ', semicolon: 'ㄤ',
  z: 'ㄈ', x: 'ㄌ', c: 'ㄏ', v: 'ㄒ', b: 'ㄖ', n: 'ㄙ', m: 'ㄩ', comma: 'ㄝ', period: 'ㄡ', slash: 'ㄥ',
}).map(([k, v]) => [k, [v]]));

// OpenCherry is Latin only: other scripts come from the system's own fonts (a gothic/sans
// face, as GMK uses). size: font size in mm (an em for CJK and Hangul faces, sized so
// Cyrillic and Greek capitals match GMK's sub-legend height).
const CJK_JP = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", YuGothic, "Noto Sans JP", "Noto Sans CJK JP", Meiryo, IPAGothic, sans-serif';
const CJK_TC = '"PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", "Microsoft JhengHei", "Heiti TC", sans-serif';
const SANS = `${FONT}, "Helvetica Neue", Helvetica, Arial, sans-serif`;
export const SCRIPTS = {
  hiragana: { name: 'Hiragana', map: HIRAGANA, font: CJK_JP, size: 3.6 },
  katakana: { name: 'Katakana', map: KATAKANA, font: CJK_JP, size: 3.6 },
  hangul: { name: 'Hangul', map: HANGUL, font: '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif', size: 3.6 },
  cyrillic: { name: 'Cyrillic', map: CYRILLIC, font: SANS, size: 2.9 / 0.72 },
  greek: { name: 'Greek', map: GREEK, font: SANS, size: 2.9 / 0.72 },
  arabic: { name: 'Arabic', map: ARABIC, font: '"Geeza Pro", "Noto Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif', size: 3.9 },
  cangjie: { name: 'Cangjie', map: CANGJIE, font: CJK_TC, size: 3.6 },
  zhuyin: { name: 'Zhuyin', map: ZHUYIN, font: CJK_TC, size: 3.6 },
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

/**
 * A set's own legend for a key (see data/sets/prussian-alert.js), filled in from the
 * plain legend where it leaves parts out: a 'dual' spec takes the key's usual pair.
 */
export function resolvePrint(print, key) {
  if (!print) return legendFor(key);
  if (print.kind === 'dual' && SHIFTED[key.id]) return { top: SHIFTED[key.id][0], bottom: SHIFTED[key.id][1], ...print };
  return print;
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

// Small icons beside a word: scale, and the drawn size (mm) at that scale
const ICON_SMALL = {
  bksp: { scale: 0.42, w: 2.7, h: 1.3 },
  enter: { scale: 0.36, w: 3.1, h: 1.9 },
  shift: { scale: 0.62, w: 2.1, h: 2.2 },
};

/**
 * OG icon modifiers as GMK prints them (sizes in mm, from the top-left legend corner):
 * hollow arrows for Shift (up) and Caps Lock (down), the stacked tab arrows, a long arrow
 * for Backspace and a long return arrow for Enter.
 */
function drawIcon(g, x, y, ppm, icon, scale = 1) {
  const mm = (v) => v * ppm * scale;
  g.save();
  g.lineWidth = 0.45 * ppm;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = (pts, close = false) => {
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(x + mm(px), y + mm(py)) : g.moveTo(x + mm(px), y + mm(py))));
    if (close) g.closePath();
    g.stroke();
  };
  // arrowhead (open V) at (px, py) pointing along (dx, dy)
  const head = (px, py, dx, dy, len = 1.15) => {
    const nx = -dy, ny = dx;
    path([[px - dx * len + nx * len, py - dy * len + ny * len], [px, py], [px - dx * len - nx * len, py - dy * len - ny * len]]);
  };
  // a hollow block arrow 3.6 mm tall, 3.4 mm wide; flip for down
  const hollow = (down) => {
    const w = 3.4, h = 3.6, stem = 1.5, headH = 1.75;
    const pts = [[w / 2, 0], [w, headH], [w / 2 + stem / 2, headH], [w / 2 + stem / 2, h], [w / 2 - stem / 2, h], [w / 2 - stem / 2, headH], [0, headH]];
    path(down ? pts.map(([px, py]) => [px, h - py]) : pts, true);
  };
  switch (icon) {
    case 'shift': hollow(false); break;
    case 'caps': hollow(true); break;
    case 'tab':
      // ⇤ over ⇥
      path([[0, 0.2], [0, 2.0]]); path([[0.5, 1.1], [3.6, 1.1]]); head(0.5, 1.1, -1, 0, 1.0);
      path([[4.0, 2.7], [4.0, 4.5]]); path([[0.4, 3.6], [3.5, 3.6]]); head(3.5, 3.6, 1, 0, 1.0);
      break;
    case 'tabTop':
      path([[0, 0.2], [0, 2.0]]); path([[0.5, 1.1], [3.6, 1.1]]); head(0.5, 1.1, -1, 0, 1.0);
      break;
    case 'tabBottom':
      path([[4.0, 0.2], [4.0, 2.0]]); path([[0.4, 1.1], [3.5, 1.1]]); head(3.5, 1.1, 1, 0, 1.0);
      break;
    case 'bksp':
      path([[0.2, 1.5], [6.2, 1.5]]); head(0.2, 1.5, -1, 0);
      break;
    case 'enter':
      // long arrow left with a hook up at its right end
      path([[0.2, 2.6], [8.4, 2.6], [8.4, 0.9]]); head(0.2, 2.6, -1, 0);
      break;
    case 'kpenter':
      path([[3.6, 0.2], [3.6, 3.2], [0.3, 3.2]]); head(0.3, 3.2, -1, 0, 1.0);
      break;
    default: break;
  }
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
function drawCap(g, cell, pad, pxPerMm, legend, colours, showLegends, sub = null) {
  g.fillStyle = colours.cap;
  g.fillRect(cell.x - pad, cell.y - pad, cell.w + 2 * pad, cell.h + 2 * pad);
  if (!showLegends || legend.kind === 'none') return;
  const subText = sub ? SCRIPTS[sub.script]?.map[sub.id] : null;
  if (subText && sub.mono && legend.kind === 'alpha') {
    // mono kit: the script replaces the Latin letter, at the alpha legend's size
    drawSub(g, cell, pxPerMm, colours, sub.script, subText, { mono: true });
    return;
  }
  g.fillStyle = colours.legend;
  g.strokeStyle = colours.legend;
  const left = cell.x + MARGIN.left * pxPerMm;
  const top = cell.y + MARGIN.top * pxPerMm;
  const right = cell.x + cell.w - MARGIN.left * pxPerMm;
  const text = (str, capMm, baselineY, { x = left, align = 'left', colour = null, weight = '' } = {}) => {
    const px = (capMm / CAP_HEIGHT_EM) * pxPerMm;
    g.font = `${weight} ${px}px ${FONT}, "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.textBaseline = 'alphabetic';
    g.textAlign = align;
    // keep long words on the cap
    const maxW = cell.w - 2 * MARGIN.left * pxPerMm;
    const w = g.measureText(str).width;
    if (w > maxW) g.font = `${weight} ${px * (maxW / w)}px ${FONT}, "Helvetica Neue", Helvetica, Arial, sans-serif`;
    if (colour) g.fillStyle = colour;
    g.fillText(str, x, baselineY);
    g.fillStyle = colours.legend;
    g.textAlign = 'left';
  };
  switch (legend.kind) {
    case 'alpha':
      text(legend.text, SIZE.alpha, top + SIZE.alpha * pxPerMm);
      break;
    case 'fkey':
      text(legend.text, SIZE.fkey, top + SIZE.fkey * pxPerMm);
      break;
    case 'dual': {
      // Latin pair top left (faded on a low-contrast kit), optional sub-legends top and
      // bottom right in the set's sub-legend colour
      const y1 = top + SIZE.dual * pxPerMm;
      const y2 = y1 + (SIZE.dual + MARGIN.dualGap) * pxPerMm;
      const latin = legend.faintLatin ? colours.faint : null;
      text(legend.top, SIZE.dual, y1, { colour: latin });
      text(legend.bottom, SIZE.dual, y2, { colour: latin });
      const sub = colours.sub ?? colours.legend;
      if (legend.subTop) text(legend.subTop, SIZE.dual, y1, { x: right, align: 'right', colour: sub });
      if (legend.subBottom) text(legend.subBottom, SIZE.dual, y2, { x: right, align: 'right', colour: sub });
      break;
    }
    case 'cyr': {
      // Cyrillic first: the Latin legend small and faded top left, the Cyrillic letter big,
      // centred low on the cap
      const [a, b] = legend.latin;
      if (b) {
        const y1 = top + SIZE.dual * pxPerMm;
        text(a, SIZE.dual, y1, { colour: colours.faint });
        text(b, SIZE.dual, y1 + (SIZE.dual + MARGIN.dualGap) * pxPerMm, { colour: colours.faint });
      } else {
        text(a, SIZE.dual, top + SIZE.dual * pxPerMm, { colour: colours.faint });
      }
      text(legend.main, SIZE.alpha, cell.y + cell.h - (MARGIN.top + 0.9) * pxPerMm, { x: cell.x + cell.w * 0.54, align: 'center', weight: '600' });
      break;
    }
    case 'arrow':
      drawArrow(g, left - 0.2 * pxPerMm, top - 0.1 * pxPerMm, SIZE.alpha * 1.05 * pxPerMm, legend.dir);
      break;
    case 'icon':
      drawIcon(g, left, top, pxPerMm, legend.icon);
      break;
    case 'icontext': {
      // a small icon, then the word (Analog Dreams: "<- Backspace", "<-' Enter", "^ Shift")
      const s = ICON_SMALL[legend.icon];
      drawIcon(g, left, top + (SIZE.text - s.h) / 2 * pxPerMm, pxPerMm, legend.icon, s.scale);
      text(legend.text, SIZE.text, top + SIZE.text * pxPerMm, { x: left + (s.w + 0.8) * pxPerMm });
      break;
    }
    case 'tabtext':
      // |<- over the word, ->| under it
      drawIcon(g, left, top - 0.2 * pxPerMm, pxPerMm, 'tabTop', 0.62);
      text(legend.text, SIZE.text, top + (1.6 + SIZE.text) * pxPerMm);
      drawIcon(g, left, top + (2.3 + SIZE.text) * pxPerMm, pxPerMm, 'tabBottom', 0.62);
      break;
    case 'textover':
      // the word, the icon under it (numpad Enter)
      text(legend.text, SIZE.text, top + SIZE.text * pxPerMm);
      drawIcon(g, left, top + (SIZE.text + 1.0) * pxPerMm, pxPerMm, legend.icon, 0.75);
      break;
    case 'numnav': {
      // numpad digit, its nav function under it (a word, or an arrow at the right)
      text(legend.text, SIZE.alpha, top + SIZE.alpha * pxPerMm);
      const y2 = top + (SIZE.alpha + 1.2) * pxPerMm;
      if (legend.nav.arrow) drawArrow(g, right - 3.0 * pxPerMm, y2 - 0.6 * pxPerMm, 3.0 * pxPerMm, legend.nav.arrow);
      else text(legend.nav, SIZE.text, y2 + SIZE.text * pxPerMm);
      break;
    }
    default: {
      // one or two lines of small text
      const lines = String(legend.text).split('\n');
      lines.forEach((line, i) => text(line, SIZE.text, top + (SIZE.text + i * (SIZE.text + 0.9)) * pxPerMm));
    }
  }
  if (subText && (legend.kind === 'alpha' || legend.kind === 'dual')) {
    // on number and punctuation keys the sub-legends line up with the two Latin legends
    const dual = legend.kind === 'dual';
    drawSub(g, cell, pxPerMm, colours, sub.script, subText, {
      bottom: dual ? top + (2 * SIZE.dual + MARGIN.dualGap) * pxPerMm : null,
      top: dual ? top + SIZE.dual * pxPerMm : null,
    });
  }
}

/**
 * Second-script legends: the legend bottom right, its shifted form top right; or, for a mono
 * kit, the legend alone top left in place of the Latin letter.
 */
function drawSub(g, cell, ppm, colours, script, [main, shifted], { mono = false, bottom = null, top = null } = {}) {
  const sc = SCRIPTS[script];
  g.save();
  g.fillStyle = colours.legend;
  g.textBaseline = 'alphabetic';
  const setSize = (mm) => { g.font = `${mm * ppm}px ${sc.font}`; };
  if (mono) {
    // as big as the Latin alpha legend (its capital height), top left
    setSize(sc.size * (SIZE.alpha / 2.9));
    g.textAlign = 'left';
    const m = g.measureText(main);
    g.fillText(main, cell.x + MARGIN.left * ppm, cell.y + MARGIN.top * ppm + m.actualBoundingBoxAscent);
    g.restore();
    return;
  }
  setSize(sc.size);
  g.textAlign = 'right';
  const right = cell.x + cell.w - MARGIN.left * ppm;
  // keys with one Latin legend: the sub-legend sits on the bottom margin
  const base = bottom ?? cell.y + cell.h - MARGIN.top * ppm - 0.15 * sc.size * ppm;
  g.fillText(main, right, base);
  if (shifted) {
    const m = g.measureText(shifted);
    g.fillText(shifted, right, top ?? cell.y + MARGIN.top * ppm + m.actualBoundingBoxAscent);
  }
  g.restore();
}

/**
 * Pack every cap top into one atlas.
 * @param caps [{ key, tw, td, colours }] (tw, td = top surface size in mm)
 * @param sub  { script, mono } second-script legends to add (see SCRIPTS), or null
 * @returns { texture, rects: Map(key.id -> { u0, v0, du, dv }) }
 */
export function buildLegendAtlas(caps, { showLegends = true, sub = null, size = 2048, maxPxPerMm = 12, minPxPerMm = 5 } = {}) {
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
    drawCap(g, p.cell, pad, ppm, resolvePrint(p.cap.print, key), p.cap.colours, showLegends, sub && { ...sub, id: key.id });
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
