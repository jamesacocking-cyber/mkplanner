// Import GMK keycap sets from the "Keycaps Info From Matrix" site (matrixzj.github.io,
// source at github.com/matrixzj/matrixzj.github.io, docs/gmk-keycaps/*.md).
//
// For every set page it reads the name, designer, group-buy date, kit list, and the
// "Color Codes" table (base and legend colour of alphas, modifiers and accents), and turns
// the codes into sRGB:
//   - GMK colour codes (CR, WS1, N9 ...): the site's own GMK Standard Color Codes table
//   - RAL Design (RAL 075 85 10) and RAL Classic (RAL 9010): the ral-colors package tables
//   - Pantone C (Pantone 7527 C): the pantone-table package
// Sets whose page has no usable codes are listed in the report; tools/sample-kit-colours.py
// fills them in from the base kit picture.
//
// Usage: node tools/import-gmk-sets.mjs <dir with *.md and ColorCodes.md> <ral-colors dir> <pantone-table.json> [image-colours.json]
// Writes data/sets/gmk.js.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [mdDir, ralDir, pantoneJson, imageColoursJson] = process.argv.slice(2);
if (!mdDir || !ralDir || !pantoneJson) {
  console.error('usage: node tools/import-gmk-sets.mjs <md dir> <ral-colors dir> <pantone-table.json> [image-colours.json]');
  process.exit(1);
}

// ---------------------------------------------------------------- colour tables
const hex2 = (n) => n.toString(16).padStart(2, '0');
const rgbHex = ({ r, g, b }) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;

const gmkCodes = {};
for (const line of fs.readFileSync(path.join(mdDir, 'ColorCodes.md'), 'utf8').split('\n')) {
  const m = line.match(/^([0-9A-Z]{1,4})\|(\d+)\|(\d+)\|(\d+)\|(#[0-9a-f]{6})/i);
  if (m) gmkCodes[m[1].toUpperCase()] = m[5].toLowerCase();
}
const { classic } = await import(pathToFileURL(path.join(ralDir, 'RAL/classic.js')));
const { design } = await import(pathToFileURL(path.join(ralDir, 'RAL/design.js')));
const pantone = JSON.parse(fs.readFileSync(pantoneJson, 'utf8'));

// CIE LCh(ab), D65 -> sRGB hex (RAL Design codes are hue, lightness, chroma)
function lchToHex(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const f = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = 0.95047 * f(fx), Y = 1 * f(fy), Z = 1.08883 * f(fz);
  const lin = [
    3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    0.0557 * X - 0.204 * Y + 1.057 * Z,
  ];
  const s = lin.map((v) => {
    v = Math.max(0, Math.min(1, v));
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  });
  return `#${s.map(hex2).join('')}`;
}

const NAMED = {
  white: '#f4f4f2', black: '#1a1a1b', 'dark gray': '#3a3b3d', 'dark grey': '#3a3b3d', gray: '#8d8f91', grey: '#8d8f91',
  'light gray': '#c5c7ca', 'light grey': '#c5c7ca', red: '#c4262e', blue: '#1f4fa3', yellow: '#f2c200', green: '#2e7d32',
  beige: '#e1dbd1', cream: '#ede6d6', silver: '#c0c3c6', gold: '#c9a44a', orange: '#ee6900', purple: '#5d437e', pink: '#e6a6b8',
};

/** One colour cell -> hex, or null if the code is not understood. */
// Pantone Plus codes used by a few well-known sets (GMK Olivia) that the tables lack
const EXTRA = { '179-15 C': '#262626', '55-9 C': '#eab3ad' };

export function resolveColour(raw) {
  if (!raw) return null;
  const inParens = [...raw.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim());
  let s = raw.replace(/\*|`|\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (EXTRA[s]) return EXTRA[s];
  if ((!s || /^(unknown|n\/a|-|various|tbd)$/i.test(s)) && !inParens.length) return null;
  const first = s.split(/\s*(?:\/|,|;| or | & |\+)\s*/i)[0].trim();
  for (const cand of [s, first, ...inParens].filter(Boolean)) {
    const c = cand.trim();
    let m;
    if ((m = c.match(/^#?([0-9a-f]{6})$/i))) return `#${m[1].toLowerCase()}`;
    if (gmkCodes[c.toUpperCase()]) return gmkCodes[c.toUpperCase()];
    if ((m = c.match(/^RAL\s*-?\s*(\d{3})[\s-]+(\d{2})[\s-]+(\d{2})$/i))) {
      const key = `H${m[1]}L${m[2]}C${m[3]}`;
      return design[key] ? rgbHex(design[key].rgb) : lchToHex(+m[2], +m[3], +m[1]);
    }
    if ((m = c.match(/^RAL\s*-?\s*(\d{4})$/i)) && classic[`RAL${m[1]}`]) return classic[`RAL${m[1]}`].HEX.toLowerCase();
    // Pantone: "Pantone 7527 C", "PMS 7527C", "7527 C", "PQ-7527C", "Cool Gray 11 C", "Black 7 C"
    const p = c.replace(/^(pantone|pms)\s*/i, '').replace(/^PQ-/i, '').trim();
    if ((m = p.match(/^([a-z][a-z ]*?\s*\d*)\s*-?\s*c$/i)) || (m = p.match(/^(\d{3,4})\s*-?\s*[cu]?$/i))) {
      const key = `pantone_${m[1].trim().toLowerCase().replace(/\s+/g, '_')}_c`;
      if (pantone[key]) return pantone[key].toLowerCase();
    }
    if (NAMED[c.toLowerCase()]) return NAMED[c.toLowerCase()];
  }
  return null;
}

// ---------------------------------------------------------------- markdown parsing
function tables(md) {
  const out = [];
  const lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes('|') || !lines[i + 1] || !/^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) continue;
    const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    const head = cells(lines[i]);
    const rows = [];
    let j = i + 2;
    while (j < lines.length && lines[j].includes('|')) rows.push(cells(lines[j++]));
    out.push({ head, rows });
    i = j;
  }
  return out;
}

function parseSet(slug, md) {
  const title = (md.match(/^title:\s*(.+)$/m)?.[1] ?? slug).trim();
  const name = title.replace(/\s+[　-鿿＀-￯].*$/, '').trim(); // drop the Chinese nickname
  const info = (k) => md.match(new RegExp(`^\\*\\s*${k}:\\s*(.*)$`, 'mi'))?.[1]?.trim() || null;
  const links = [...md.matchAll(/ref link:\s*\[([^\]]*)\]\(([^)]+)\)/g)].map((m) => ({ label: m[1], url: m[2] }));
  const kits = [];
  const kitSection = md.split(/^## Kits/m)[1]?.split(/^## /m)[0] ?? '';
  for (const m of kitSection.matchAll(/^###\s+(.+?)\s*$([\s\S]*?)(?=^###|$(?![\s\S]))/gm)) {
    const img = m[2].match(/'(assets\/images\/[^']+)'/)?.[1] ?? null;
    kits.push({ name: m[1].trim(), image: img });
  }
  // some pages list their kits only in the price table
  if (!kits.length) {
    const priceSection = md.split(/^## Price/m)[1]?.split(/^## /m)[0] ?? '';
    for (const m of priceSection.matchAll(/^\|\s*\[([^\]]+)\]\(#[^)]*\)/gm)) kits.push({ name: m[1].trim(), image: null });
  }
  const renders = [...(md.split(/^## Pictures/m)[1] ?? '').matchAll(/'(assets\/images\/[^']+)'/g)].map((m) => m[1]);

  // colour table: the one with Base and Legend columns
  let colourRows = null;
  for (const t of tables(md)) {
    const hb = t.head.findIndex((h) => /^base/i.test(h));
    const hl = t.head.findIndex((h) => /^legend/i.test(h));
    if (hb < 0 || hl < 0) continue;
    colourRows = t.rows.map((r) => ({ label: r[0] ?? '', base: r[hb] ?? '', legend: r[hl] ?? '' }));
    break;
  }
  return { slug, name, title, designer: info('Designer'), gb: info('GB Time'), profile: info('Profile'), links, kits, renders, colourRows };
}

// A few pages put a colour code in the unlabelled first column and leave the legend column
// empty. Where every row shares that first code, it is the cap colour and the base column
// lists the legend colour, then the accent caps (Dualshot R2: 2B caps with N9 legends, as
// in the owner's photos). Other tables of that shape are ambiguous and keep the base column
// as the cap colour.
function unshiftColumns(rows) {
  if (!rows.every((r) => !r.legend && resolveColour(r.label) && resolveColour(r.base))) return rows;
  if (rows.length >= 3 && rows.every((r) => r.label === rows[0].label)) {
    const cap = rows[0].label, legend = rows[0].base;
    return [
      { label: 'Alphas', base: cap, legend },
      { label: 'Modifiers', base: cap, legend },
      ...rows.slice(1).map((r) => ({ label: 'Accents', base: r.base, legend })),
    ];
  }
  return rows;
}

function roles(rows) {
  if (!rows || !rows.length) return null;
  rows = unshiftColumns(rows);
  const usable = rows.filter((r) => resolveColour(r.base));
  if (!usable.length) return null;
  const find = (re) => usable.find((r) => re.test(r.label));
  const roleWords = /alpha|base\b|letters|mod|accent|various|esc|enter|novel|^all\b/i;
  let alpha, mod, accent;
  if (!usable.some((r) => roleWords.test(r.label))) {
    // rows are just colour pairs: the first is the base colour, the next one the accents
    alpha = usable[0];
    mod = usable[0];
    accent = usable[1] ?? usable[0];
  } else {
    alpha = find(/alpha|base\b|^letters|^all\b/i) ?? usable[0];
    // "All" / "Base" rows colour the whole base kit unless modifiers are listed separately
    mod = find(/mod/i) ?? (/^(all|base)\b/i.test(alpha.label) ? alpha : null) ?? usable.find((r) => r !== alpha) ?? alpha;
    accent = find(/accent|various|esc|enter|novel/i) ?? usable.find((r) => r !== alpha && r !== mod) ?? mod;
  }
  const pair = (r, fallbackLegend) => {
    const cap = resolveColour(r.base);
    const legend = resolveColour(r.legend) ?? fallbackLegend ?? contrast(cap);
    return { cap, legend };
  };
  const a = pair(alpha);
  const m = pair(mod, a.legend);
  const c = pair(accent, m.legend);
  return { alpha: a, mod: m, accent: c, codes: { alpha: [alpha.base, alpha.legend], mod: [mod.base, mod.legend], accent: [accent.base, accent.legend] } };
}

function contrast(hex) {
  const n = parseInt(hex.slice(1), 16);
  const l = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return l > 140 ? '#1a1a1b' : '#f4f4f2';
}

// ---------------------------------------------------------------- sub-legends
// Sets whose page references a second script, by a kit name ("Hiragana Alphas", "Hangul",
// "Katakana Base", "Mono Greek") or by the set's own name (GMK Cyrillic, WoB Hiragana).
// mono: the kit replaces the Latin legends (Pure Hiragana, Hangul Mono); base: the base kit
// itself carries them.
const SCRIPTS = [
  ['katakana', /\bkatakana\b/i],
  ['hiragana', /\b(hiragana|japanese)\b/i],
  ['hangul', /\b(hangul|hangeul|korean)\b/i],
  ['cyrillic', /\b(cyrillics?|russian)\b/i],
  ['greek', /\bgreek\b/i],
  ['arabic', /\barabic\b/i],
  ['cangjie', /\bcangjie\b/i],
  ['zhuyin', /\b(zhuyin|bopomofo)\b/i],
];
const scriptOf = (text) => SCRIPTS.find(([, re]) => re.test(text))?.[0] ?? null;
function sublegends(s) {
  const out = [];
  for (const k of s.kits) {
    const script = scriptOf(k.name);
    if (!script) continue;
    out.push({ kit: k.name, script, mono: /\b(mono|pure|monolegend)\b/i.test(k.name), base: /\b(base|core)\b/i.test(k.name) });
  }
  const own = scriptOf(s.name);
  if (own && !out.some((o) => o.script === own)) {
    const baseKit = s.kits.find((k) => /\bbase\b/i.test(k.name))?.name ?? s.kits[0]?.name ?? 'Base';
    out.unshift({ kit: baseKit, script: own, mono: false, base: true });
  }
  return out;
}

// ---------------------------------------------------------------- run
const imageColours = imageColoursJson && fs.existsSync(imageColoursJson) ? JSON.parse(fs.readFileSync(imageColoursJson, 'utf8')) : {};
const imageHow = imageColoursJson && fs.existsSync(`${imageColoursJson}.how.json`) ? JSON.parse(fs.readFileSync(`${imageColoursJson}.how.json`, 'utf8')) : {};
const files = fs.readdirSync(mdDir).filter((f) => f.endsWith('.md') && f !== 'ColorCodes.md');
const sets = [];
const unresolved = [];
const usedIds = new Set();
// URL-safe id from the page name ("Olivia++" -> "olivia-plus-plus"), unique across sets
function setId(slug) {
  const base = slug.toLowerCase().replace(/\+/g, '-plus').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let id = base;
  for (let n = 2; usedIds.has(id); n++) id = `${base}-${n}`;
  usedIds.add(id);
  return id;
}
for (const f of files) {
  const slug = f.replace(/\.md$/, '');
  const s = parseSet(slug, fs.readFileSync(path.join(mdDir, f), 'utf8'));
  let colours = roles(s.colourRows);
  let colourSource = 'codes';
  if (!colours && imageColours[slug]) {
    colours = imageColours[slug];
    // 'layout'/'block': read off known keys; 'clusters': most common colours only (rough)
    colourSource = imageHow[slug] === 'clusters' ? 'kit image (rough)' : 'kit image';
  }
  if (!colours) { unresolved.push({ slug, rows: s.colourRows?.slice(0, 3) ?? null, base: s.kits.find((k) => /base/i.test(k.name))?.image ?? s.kits[0]?.image ?? s.renders[0] ?? null }); continue; }
  const year = s.gb?.match(/(19|20)\d{2}/)?.[0] ?? null;
  sets.push({
    id: setId(slug),
    name: s.name,
    year,
    designer: s.designer || null,
    alpha: colours.alpha, mod: colours.mod, accent: colours.accent,
    colourSource,
    codes: colours.codes ?? null,
    kits: s.kits.map((k) => k.name),
    ...(sublegends(s).length ? { sublegends: sublegends(s) } : {}),
    page: `https://matrixzj.github.io/docs/gmk-keycaps/${encodeURIComponent(slug)}/`,
    gb: s.links.find((l) => /geekhack/.test(l.url))?.url ?? s.links[0]?.url ?? null,
  });
}
sets.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

const header = `// GMK keycap sets (all GMK CYL / Cherry profile), imported by tools/import-gmk-sets.mjs from
// Keycaps Info From Matrix (https://matrixzj.github.io/docs/gmk-keycaps/).
// alpha / mod / accent: base kit cap and legend colours. colourSource says whether they come
// from the set's published colour codes or were sampled from its base kit picture.
// sublegends: kits that add a second script (kana, Hangul, Cyrillic ...), see the importer.
// Generated file: re-run the importer rather than editing by hand.
`;
fs.mkdirSync('data/sets', { recursive: true });
fs.writeFileSync('data/sets/gmk.js', `${header}\nexport const gmkSets = ${JSON.stringify(sets, null, 0).replace(/\},\{"id"/g, '},\n{"id"')};\n\nexport default gmkSets;\n`);
fs.writeFileSync('/tmp/gmkref/unresolved.json', JSON.stringify(unresolved, null, 1));
console.log(`sets: ${sets.length} (codes: ${sets.filter((s) => s.colourSource === 'codes').length}, image: ${sets.filter((s) => s.colourSource !== 'codes').length}); unresolved: ${unresolved.length}`);
