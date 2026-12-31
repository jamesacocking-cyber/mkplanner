// Checks every board layout for every option combination:
// - no two present keys overlap
// - every key sits inside the board's declared size
// - every key's row maps to a sculpt row in every profile
// - key ids are unique per configuration
// Then every keycap set, with every choice of its options, on every board it fits: each key gets
// colours, a kit the set says it shows, and only drawings that exist. And every board has a set.
// And the finish pickers: whole coating palettes, and defaults that can be picked.
// With --preview, prints an ASCII picture of each board's default layout.
import { viewerBoards as boards } from '../data/boards/index.js';
import { profiles } from '../data/profiles/index.js';
import { keycapSets, setsFor } from '../data/sets/index.js';
import { palettes } from '../data/finishes/index.js';
import { ART } from '../src/legendArt.js';
import { resolveKeys, allOptionCombos, defaultOptions, capSpec } from '../data/lib/layout.js';

const EPS = 1e-6;
let errors = 0;
const fail = (msg) => { errors++; console.error('  ✗ ' + msg); };

function cells(k) {
  // ISO enter: 1.5u wide top half, 1.25u wide bottom half aligned right.
  if (k.shape === 'iso_enter') {
    return [
      { x: k.x, y: k.y, w: 1.5, h: 1 },
      { x: k.x + 0.25, y: k.y + 1, w: 1.25, h: 1 },
    ];
  }
  return [{ x: k.x, y: k.y, w: k.w, h: k.h }];
}
const overlap = (a, b) =>
  a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;

for (const board of boards) {
  console.log(`${board.name}`);
  const combos = allOptionCombos(board);
  for (const combo of combos) {
    const keys = resolveKeys(board, combo);
    const ids = new Set();
    for (const k of keys) {
      if (ids.has(k.id)) fail(`${JSON.stringify(combo)}: duplicate id ${k.id}`);
      ids.add(k.id);
      for (const c of cells(k)) {
        if (c.x < -EPS || c.y < -EPS || c.x + c.w > board.size.widthU + EPS || c.y + c.h > board.size.heightU + EPS)
          fail(`${JSON.stringify(combo)}: ${k.id} outside board (${c.x},${c.y})`);
      }
      for (const p of profiles) if (!p.rowAssignment[k.row]) fail(`${k.id}: row ${k.row} has no sculpt in ${p.id}`);
    }
    for (let i = 0; i < keys.length; i++)
      for (let j = i + 1; j < keys.length; j++)
        for (const a of cells(keys[i])) for (const b of cells(keys[j]))
          if (overlap(a, b)) fail(`${JSON.stringify(combo)}: ${keys[i].id} overlaps ${keys[j].id}`);
  }
  const def = resolveKeys(board, defaultOptions(board));
  const capped = def.filter((k) => !k.blocked);
  console.log(`  ${combos.length} option combinations checked; default layout has ${capped.length} caps` +
    (def.length !== capped.length ? ` (+${def.length - capped.length} blocked)` : ''));

  if (process.argv.includes('--preview')) {
    const scale = 4; // chars per unit
    const W = Math.ceil(board.size.widthU * scale) + 1;
    const H = Math.ceil(board.size.heightU * 2) + 1;
    const grid = Array.from({ length: H }, () => Array(W).fill(' '));
    for (const k of def) {
      for (const c of cells(k)) {
        const x0 = Math.round(c.x * scale), x1 = Math.round((c.x + c.w) * scale) - 1;
        const y0 = Math.round(c.y * 2), y1 = Math.round((c.y + c.h) * 2) - 1;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y][x] = k.blocked ? '#' : (x === x0 ? '[' : x === x1 ? ']' : y === y0 ? ' ' : '_');
        const lbl = (k.label || '').slice(0, Math.max(0, x1 - x0 - 1));
        for (let i = 0; i < lbl.length; i++) grid[y0][x0 + 1 + i] = lbl[i];
      }
    }
    console.log(grid.map((r) => '  ' + r.join('')).join('\n'));
    const specs = {};
    for (const p of profiles) for (const k of capped) {
      const s = `${p.id}: ${capSpec(k, p)}`;
      specs[s] = (specs[s] ?? 0) + 1;
    }
    console.log('  caps needed:', Object.entries(specs).filter(([s]) => s.startsWith('gmk')).map(([s, n]) => `${s.split(': ')[1]}×${n}`).join(', '));
  }
}

const HEX = /^#[0-9a-f]{6}$/i;
for (const set of keycapSets) {
  console.log(set.name);
  if (!profiles.some((p) => p.id === set.profile)) fail(`no profile ${set.profile}`);
  const kits = new Set(set.kits.filter((k) => k.shown).map((k) => k.name));
  const combos = set.options.reduce(
    (list, { id, choices }) => list.flatMap((c) => choices.map(([value]) => ({ ...c, [id]: value }))), [{}],
  );
  const fits = boards.filter((board) => setsFor(board).includes(set));
  if (!fits.length) fail('fits no board');
  for (const board of fits) {
    for (const key of resolveKeys(board, defaultOptions(board)).filter((k) => !k.blocked)) {
      for (const combo of combos) {
        const { cap, legend, sub, faint, kit, print, seeThrough, row } = set.capFor(key, combo);
        const at = `${board.id} ${JSON.stringify(combo)} ${key.id}`;
        const colours = [cap, legend, sub ?? legend, faint ?? legend];
        if (seeThrough) {
          const { opacity, edgeOpacity, edge, under, slots } = seeThrough;
          colours.push(seeThrough.cap, edge, under, slots);
          for (const o of [opacity, edgeOpacity]) if (!(o > 0 && o < 1)) fail(`${at}: opacity ${o}`);
          if (key.stepped) fail(`${at}: a see-through cap can't be stepped`);
        }
        for (const colour of colours) if (!HEX.test(colour)) fail(`${at}: colour ${colour}`);
        if (!kits.has(kit)) fail(`${at}: kit ${kit}`);
        if (row && !profiles.find((p) => p.id === set.profile)?.rowAssignment[row]) fail(`${at}: row ${row}`);
        if (print?.kind === 'art' && !ART[print.art]) fail(`${at}: drawing ${print.art}`);
      }
    }
  }
  console.log(`  ${combos.length} option combinations checked on ${fits.length} board${fits.length === 1 ? '' : 's'}`);
}
for (const board of boards) if (!setsFor(board).length) fail(`${board.id}: no keycap set fits it`);

for (const [id, { note, colours }] of Object.entries(palettes)) {
  console.log(`${id}: ${colours.length} colours`);
  if (!note) fail('no note for under the picker');
  if (colours.length % 10) fail("doesn't fill the picker's rows of ten");
  if (new Set(colours.map((c) => c.code)).size !== colours.length) fail('a code is there twice');
  for (const { code, name, hex } of colours) if (!code || !name || !HEX.test(hex)) fail(`${code} ${name}: colour ${hex}`);
}
for (const board of boards) {
  for (const [group, f] of Object.entries(board.finishes ?? {})) {
    if (f.palette && !(palettes[f.palette] && HEX.test(f.stock.swatch))) fail(`${board.id} ${group}: palette ${f.palette}, stock ${f.stock.swatch}`);
    if (f.palette ? f.default !== 'stock' : !f.choices[f.default]) fail(`${board.id} ${group}: default ${f.default}`);
  }
}

if (errors) {
  console.error(`\n${errors} problem(s) found`);
  process.exit(1);
}
console.log('\nAll layouts, keycap sets and finishes valid.');
