// Checks every board layout for every option combination:
// - no two present keys overlap
// - every key sits inside the board's declared size
// - every key's row maps to a sculpt row in every profile
// - key ids are unique per configuration
// With --preview, prints an ASCII picture of each board's default layout.
import { boards } from '../data/boards/index.js';
import { profiles } from '../data/profiles/index.js';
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

if (errors) {
  console.error(`\n${errors} problem(s) found`);
  process.exit(1);
}
console.log('\nAll layouts valid.');
