// The shooter's floors: rooms joined by corridors on a grid of cells, y going down the map.
// You're walked along `path`; at each stop the doors stay shut behind you until the room is clear.
import { clear, lightLevel } from './engine.js';
import { makeShades } from './palette.js';
import { TEXTURES } from './textures.js';

const EAST = 0, SOUTH = 90, WEST = 180, NORTH = -90;

// rooms and halls: [x, y, wide, deep, wall, floor]. solids: [x, y, wall] stand inside a room.
// stops: where you stand, which way you face, and who turns up.
export const FLOORS = [
  {
    name: 'Stores', about: 'Where keycaps wait to be shipped. Something has been nesting in them.',
    size: [46, 32], fog: [6, 5, 8], gloom: 0.16, door: 'door', ceiling: 'ceiling', tune: 0,
    rooms: [
      [2, 15, 2, 9, 'blocks', 'concrete'], [1, 5, 11, 9, 'crate', 'concrete'], [12, 8, 4, 2, 'panel', 'plates'],
      [16, 3, 11, 11, 'keys', 'plates'], [21, 14, 2, 4, 'panel', 'grate'], [16, 18, 11, 9, 'crate', 'concrete'],
      [27, 22, 5, 2, 'blocks', 'concrete'], [32, 16, 12, 14, 'keys', 'grate'],
    ],
    solids: [[8, 6, 'crate'], [8, 11, 'crate'], [23, 5, 'pipes'], [24, 11, 'pipes'], [19, 23, 'crate'], [25, 21, 'crate'], [38, 18, 'pipes'], [38, 27, 'pipes']],
    faces: [[1, 18, 'sign'], [4, 21, 'sign'], [31, 20, 'sign'], [31, 25, 'sign']],
    doors: [[2, 14, 2, 'x'], [13, 8, 2, 'y'], [21, 15, 2, 'x'], [28, 22, 2, 'y']],
    path: [[3, 23], [3, 13.2], [3.4, 12.4], [6, 9], [12, 9], [16.7, 9], [22, 9.5], [22, 14], [22, 18.8], [22, 23], [27, 23], [32.8, 23]],
    stops: [
      { at: 2, face: -52, foes: ['fluff', 'fluff', 'fluff', 'fluff', 'fluff'], together: 2 },
      { at: 5, face: EAST, foes: ['fluff', 'rattler', 'fluff', 'fluff', 'rattler', 'rattler'], together: 2, coffee: true },
      { at: 8, face: SOUTH, foes: ['rattler', 'fluff', 'spill', 'fluff', 'rattler', 'spill', 'fluff'], together: 3, drum: true },
      { at: 11, face: EAST, foes: ['bigfluff'], together: 3, boss: true },
    ],
    boxes: [[2.6, 6.4], [10.6, 6], [10.8, 12.8], [17.4, 4.4], [25.6, 12.6], [17.2, 25.9], [25.8, 19.2], [42, 17.2], [42.6, 28.4], [33.4, 28.6]],
  },
  {
    name: 'Moulding hall', about: 'Molten plastic, no ventilation, and a foreman who never went home.',
    size: [44, 40], fog: [16, 4, 2], gloom: 0.13, door: 'doorRed', ceiling: 'ceilingWarm', tune: 1,
    rooms: [
      [40, 28, 2, 10, 'bricks', 'concrete'], [31, 18, 12, 9, 'furnace', 'concrete'], [27, 21, 4, 2, 'panelRed', 'grateHot'],
      [16, 16, 11, 12, 'bricks', 'grateHot'], [20, 12, 2, 4, 'pipes', 'grate'], [15, 2, 13, 10, 'furnace', 'plates'],
      [11, 6, 4, 2, 'panelRed', 'concrete'], [2, 2, 9, 12, 'panelRed', 'grateHot'], [5, 14, 2, 6, 'bricks', 'grateHot'], [1, 20, 13, 15, 'furnace', 'grateHot'],
    ],
    solids: [[36, 20, 'pipes'], [36, 24, 'pipes'], [24, 18, 'furnace'], [19, 25, 'pipes'], [18, 5, 'pipes'], [25, 5, 'pipes'], [5, 5, 'furnace'], [3, 27, 'pipes'], [11, 27, 'pipes']],
    faces: [[39, 33, 'sign'], [42, 30, 'sign']],
    doors: [[40, 27, 2, 'x'], [29, 21, 2, 'y'], [20, 13, 2, 'x'], [13, 6, 2, 'y'], [5, 15, 2, 'x']],
    path: [[41, 37], [41, 26.4], [40.6, 25.4], [37.8, 22.5], [31, 22], [26.3, 22], [21, 21.5], [21, 16], [21, 11.3], [20.5, 7.2], [15, 7], [10.3, 7], [6, 9.5], [6, 14], [6, 20.8]],
    stops: [
      { at: 2, face: -143, foes: ['rattler', 'rattler', 'fluff', 'spill', 'fluff', 'rattler'], together: 3 },
      { at: 5, face: WEST, foes: ['ghost', 'fluff', 'rattler', 'fluff', 'ghost', 'spill'], together: 3, coffee: true },
      { at: 8, face: NORTH, foes: ['solderer', 'fluff', 'rattler', 'fluff', 'solderer', 'rattler'], together: 3, drum: true },
      { at: 11, face: WEST, foes: ['spill', 'ghost', 'fluff', 'rattler', 'spill', 'fluff', 'fluff'], together: 3 },
      { at: 14, face: SOUTH, foes: ['foreman'], together: 3, boss: true },
    ],
    boxes: [[32.4, 19.2], [41.9, 19.3], [17.3, 17.3], [25.9, 26.8], [16.4, 10.8], [26.7, 3.3], [3, 12.8], [2.4, 33.6], [12.6, 33.4]],
  },
  {
    name: 'Test lab', about: 'They wired every board ever made together down here. It woke up.',
    size: [48, 40], fog: [1, 8, 12], gloom: 0.14, door: 'doorTeal', ceiling: 'ceiling', tune: 2,
    rooms: [
      [2, 2, 9, 2, 'slab', 'plates'], [12, 1, 11, 10, 'tank', 'tilesTeal'], [16, 11, 2, 5, 'pipesTeal', 'grateGlow'],
      [11, 16, 12, 11, 'rack', 'plates'], [23, 20, 5, 2, 'panelTeal', 'grateGlow'], [28, 14, 12, 12, 'tank', 'grateGlow'],
      [35, 10, 2, 4, 'pipesTeal', 'plates'], [29, 1, 13, 9, 'keysTeal', 'tilesTeal'], [42, 5, 4, 2, 'panelTeal', 'plates'], [44, 7, 2, 18, 'rack', 'grateGlow'],
      [31, 27, 16, 12, 'rack', 'grateGlow'], [44, 25, 2, 2, 'rack', 'grateGlow'],
    ],
    solids: [[17, 3, 'tank'], [20, 8, 'pipesTeal'], [14, 20, 'rack'], [19, 23, 'rack'], [33, 17, 'tank'], [33, 23, 'pipesTeal'], [32, 4, 'pipesTeal'], [39, 4, 'pipesTeal'], [36, 29, 'tank'], [36, 36, 'tank']],
    faces: [[5, 1, 'sign'], [9, 4, 'sign']],
    doors: [[11, 2, 2, 'y'], [16, 12, 2, 'x'], [25, 20, 2, 'y'], [35, 12, 2, 'x'], [42, 5, 2, 'y'], [44, 26, 2, 'x']],
    path: [[2.6, 3], [11, 3], [12.8, 3.4], [16.5, 6.5], [17, 11], [17, 16.8], [17, 20.6], [23, 21], [28.8, 21], [35.6, 19.5], [36, 14], [36, 9.3], [36.5, 6.2], [42, 6], [45, 6.4], [45, 24], [45, 28.4], [45.4, 32.8]],
    stops: [
      { at: 2, face: 38, foes: ['ghost', 'rattler', 'fluff', 'ghost', 'fluff', 'rattler', 'fluff'], together: 3 },
      { at: 5, face: SOUTH, foes: ['solderer', 'rattler', 'spill', 'rattler', 'solderer', 'fluff', 'fluff'], together: 3, coffee: true },
      { at: 8, face: EAST, foes: ['ghost', 'solderer', 'fluff', 'ghost', 'spill', 'fluff', 'rattler', 'rattler'], together: 4, drum: true },
      { at: 11, face: NORTH, foes: ['solderer', 'spill', 'ghost', 'rattler', 'fluff', 'fluff', 'solderer', 'rattler'], together: 4, coffee: true },
      { at: 17, face: WEST, foes: ['motherboard'], together: 3, boss: true },
    ],
    boxes: [[12.8, 9.8], [21.9, 1.9], [12, 25.9], [22, 17.2], [29, 25], [39, 15.2], [30, 8.8], [41, 1.9], [32.2, 28.2], [32.4, 37.8]],
  },
];

/** The night shift is one big room that never stops filling up. */
export const NIGHT = {
  name: 'Night shift', about: 'One room, no end, and a pace that keeps climbing.',
  size: [18, 22], fog: [5, 3, 14], gloom: 0.14, door: 'door', ceiling: 'ceiling', tune: 2,
  rooms: [[8, 18, 2, 3, 'panel', 'grate'], [2, 3, 14, 14, 'keysBlue', 'plates']],
  solids: [[4, 8, 'pipes'], [13, 8, 'pipes'], [6, 4, 'rack'], [11, 4, 'rack']], faces: [], doors: [[8, 17, 2, 'x']],
  path: [[9, 20], [9, 16]], stops: [{ at: 1, face: NORTH, foes: [], together: 3, endless: true }],
  boxes: [[3, 4.2], [15, 4.4], [3, 15.6], [15, 15.8]],
};

/** Turn a floor's plan into the grids the engine draws and the points things can appear at. */
export function buildLevel(plan) {
  const [w, h] = plan.size;
  const walls = [null, ...new Set([...plan.rooms.map((r) => r[4]), ...plan.solids.map((s) => s[2]), ...plan.faces.map((f) => f[2])])];
  const flats = [...new Set([...plan.rooms.map((r) => r[5]), plan.ceiling, 'lamp'])];
  const cells = new Uint8Array(w * h).fill(1);
  const floors = new Uint8Array(w * h), ceilings = new Uint8Array(w * h).fill(flats.indexOf(plan.ceiling));
  const inside = (x, y) => plan.rooms.some(([rx, ry, rw, rh]) => x >= rx && y >= ry && x < rx + rw && y < ry + rh);
  const lights = [];
  // walls take the look of the last room beside them, so rooms win over the halls listed before them
  for (const [x, y, rw, rh, wall, floor] of plan.rooms) {
    for (let j = y - 1; j <= y + rh; j++) for (let i = x - 1; i <= x + rw; i++) {
      if (i < 0 || j < 0 || i >= w || j >= h) continue;
      if (!inside(i, j)) cells[j * w + i] = walls.indexOf(wall);
      else if (i >= x && j >= y && i < x + rw && j < y + rh) { cells[j * w + i] = 0; floors[j * w + i] = flats.indexOf(floor); }
    }
    const hall = Math.min(rw, rh) <= 2;
    for (let j = y + (hall ? 0 : 2); j < y + rh; j += hall ? Math.max(4, 2 * (rh <= 2)) : 4) {
      for (let i = x + (hall ? 0 : 2); i < x + rw; i += hall ? Math.max(4, 2 * (rw <= 2)) : 4) {
        ceilings[j * w + i] = flats.indexOf('lamp');
        lights.push({ x: i + 0.5, y: j + 0.5, power: hall ? 0.75 : 0.85, reach: hall ? 3.6 : 4.6 });
      }
    }
  }
  for (const [x, y, wall] of plan.faces) cells[y * w + x] = walls.indexOf(wall);
  for (const [x, y, wall] of plan.solids) cells[y * w + x] = walls.indexOf(wall);

  const doors = new Map();
  for (const [x, y, wide, axis] of plan.doors) { // axis y: the leaves run along y, so you go through east or west
    for (let k = 0; k < wide; k++) {
      const cell = axis === 'y' ? (y + k) * w + x : y * w + x + k;
      cells[cell] = 255;
      floors[cell] ||= flats.indexOf('plates') + 1 ? flats.indexOf('plates') : 0;
      doors.set(cell, { alongY: axis === 'y', towards: k < wide / 2 ? -1 : 1, open: 0, x: x + (axis === 'y' ? 0.5 : wide / 2), y: y + (axis === 'y' ? wide / 2 : 0.5) });
    }
  }
  const level = {
    plan, w, h, cells, walls, floors, ceilings, flats: flats.map((f) => TEXTURES[f]), doors, door: plan.door, gloom: plan.gloom, lights, shades: makeShades(plan.fog),
  };
  // hot and glowing walls give off a little light of their own
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!['furnace', 'tank'].includes(walls[cells[y * w + x]])) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cells[(y + dy) * w + x + dx]) lights.push({ x: x + 0.5 + dx * 0.55, y: y + 0.5 + dy * 0.55, power: 0.16, reach: 2.6 });
  }
  level.light = lightLevel(level);
  level.stops = plan.stops.map((s) => ({ ...s, x: plan.path[s.at][0], y: plan.path[s.at][1], angle: s.face * Math.PI / 180 }));
  for (const s of level.stops) s.spots = spotsFor(level, s);
  return level;
}

/** Where foes can appear at a stop: open floor well ahead, in plain sight. */
function spotsFor(level, { x, y, angle }) {
  const out = [];
  for (let j = 1; j < level.h; j++) for (let i = 1; i < level.w; i++) {
    const px = i + 0.5, py = j + 0.5;
    const d = Math.hypot(px - x, py - y);
    const off = Math.atan2(Math.sin(Math.atan2(py - y, px - x) - angle), Math.cos(Math.atan2(py - y, px - x) - angle));
    if (d < 4.4 || d > 9 || Math.abs(off) > 0.46 || level.cells[j * level.w + i]) continue;
    const roomy = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => clear(level, px, py, px + a * 0.55, py + b * 0.55));
    if (roomy && clear(level, x, y, px, py)) out.push({ x: px, y: py, d, off });
  }
  return out;
}
