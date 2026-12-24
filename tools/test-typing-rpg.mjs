// Checks for the typing RPG: typing rules, words, maps that can be walked, and whole fights played
// by a pretend typist to see that the game can be won without being a walkover.
import assert from 'node:assert/strict';
import { WIDE } from '../data/typing/words.js';
import {
  BOOSTS, GEAR, MOVES, ROWS, WEAPONS, blockResult, blockTime, findPath, gainXp, gearPrice, heroStats, letGo, makeFoe, makeTyper,
  moveResult, newHero, nextPace, rowWords, someWords, typeChar, typerWpm, weakLetters, weakWords, xpFor,
} from '../src/typing-rpg-lib.js';
import { BOSSES, CHEST_LINES, FOES, MAPS, MAP_ORDER, SOLID, findTile, mapSize, things, tileAt } from '../src/typing-rpg-world.js';

function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const type = (typer, text, gap = 100, from = 1000) => [...text].map((c, i) => typeChar(typer, c, from + i * gap));

// ---- typing
{
  const t = makeTyper([{ id: 'a', text: 'house' }, { id: 'b', text: 'mouse trap' }]);
  assert.deepEqual(type(t, 'xq'), ['ignored', 'ignored'], 'letters that start nothing do nothing');
  assert.equal(t.slips, 0);
  assert.deepEqual(type(t, 'mouse trap').at(-1), 'done');
  assert.equal(t.locked.id, 'b');
  assert.equal(t.slips, 0);
  assert.ok(Math.abs(typerWpm(t) - 120) < 0.01, 'a key each 100 ms is 120 wpm');
  assert.equal(typeChar(t, 'z', 9999), 'ignored', 'keys after the end are ignored');
}
{
  const t = makeTyper([{ id: 'a', text: 'house' }]);
  assert.deepEqual(type(t, 'hpuse'), ['ok', 'slip', 'ok', 'ok', 'done'], 'a swapped letter costs one slip, not four');
  assert.equal(t.slips, 1);
  assert.deepEqual(t.strokes.map((s) => s.want + s.got), ['hh', 'op', 'uu', 'ss', 'ee']);
}
{
  const t = makeTyper([{ id: 'a', text: 'house' }]);
  assert.deepEqual(type(t, 'hpouse').at(-1), 'done', 'an extra letter can be typed over');
  assert.equal(t.slips, 1);
  const last = makeTyper([{ id: 'a', text: 'cat' }]);
  assert.deepEqual(type(last, 'cart'), ['ok', 'ok', 'slip', 'done']);
}
{
  const t = makeTyper([{ id: 'a', text: 'ab' }, { id: 'c', text: 'cd ef' }]);
  type(t, 'cx');
  assert.ok(letGo(t) && t.locked === null && t.slips === 1, 'slips stay when another phrase is chosen');
  assert.deepEqual(type(t, 'AB').at(-1), 'done', 'caps lock is forgiven');
  assert.ok(!letGo(t));
  const s = makeTyper([{ id: 'a', text: 'cd ef' }]);
  assert.deepEqual(type(s, ' cd  ef'), ['ignored', 'ok', 'ok', 'ok', 'ignored', 'ok', 'done'], 'stray spaces are forgiven');
}
assert.ok(nextPace(40, 80, 10) > 40 && nextPace(40, 0, 10) === 40);

// ---- words
for (const row of [...Object.keys(ROWS), null]) for (const [n, a, b] of [[60, 4, 5], [60, 5, 7], [40, 6, 9]]) {
  assert.ok(rowWords(WIDE, row, { min: a, max: b }).length >= (row === 'bottom' && b === 5 ? 60 : row ? 40 : n), `enough ${row} words of ${a} to ${b}`);
}
{
  const stats = {};
  for (const l of 'abcdefghijklmnopqrstuvwxyz') stats[l] = { n: 40, tn: 30, er: 0.02, ms: 150, miss: 1 };
  stats.q.ms = 420; stats.p.er = 0.3;
  assert.deepEqual(weakLetters(stats, 2).sort(), ['p', 'q']);
  assert.deepEqual(weakLetters({}), []);
  const random = rng(1);
  for (let i = 0; i < 200; i++) {
    const words = weakWords(WIDE, ['q', 'p', 'z'], 2, { not: 'ab', random });
    assert.equal(words.length, 2);
    assert.ok(words.every((w) => /[qpz]/.test(w)) && !'ab'.includes(words[0][0]));
    assert.equal(new Set(someWords(WIDE, 3, { random })).size, 3);
  }
}

// ---- maps
const allFoes = new Set();
for (const id of MAP_ORDER) {
  const map = MAPS[id];
  const [w, h] = mapSize(map);
  for (const r of map.tiles) assert.equal(r.length, w, `${id}: "${r}" is ${r.length} wide, not ${w}`);
  assert.ok(w >= 20 && h >= 10);
  for (const c of map.tiles.join('')) assert.match(c, /[.,=#T^O~WI@%<>S$abcB1-9HhGg]/);
  const list = things(map);
  const start = findTile(map, '@');
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const open = (x, y) => inside(x, y) && !SOLID.has(tileAt(map, x, y));
  const openPastBoss = (x, y) => open(x, y) && tileAt(map, x, y) !== 'B';
  for (const t of list) {
    assert.ok(findPath(start, [t.x, t.y], openPastBoss), `${id}: ${t.type} at ${t.x},${t.y} can be reached without passing the boss`);
    if (t.kind) { assert.ok(FOES[t.kind], `${id} knows ${t.kind}`); allFoes.add(t.kind); }
    if (t.type === 'person') assert.ok(t.name && t.talk({ beaten: [], weak: [] }).length, `${id}: person ${t.id} talks`);
  }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if (x && y && x < w - 1 && y < h - 1) continue;
    assert.ok(!open(x, y) || '<>'.includes(tileAt(map, x, y)), `${id}: the edge is open at ${x},${y}`);
  }
  if (map.east) {
    const out = findTile(map, '>');
    assert.ok(findPath(start, out, open), `${id}: the way east exists`);
    if (map.boss) assert.equal(findPath(start, out, openPastBoss), null, `${id}: the boss guards the way east`);
    assert.ok(findTile(map, '%'), `${id}: somewhere to arrive from the east`);
    assert.ok(MAPS[map.east].west === id);
  }
  if (map.west) assert.ok(findTile(map, '<') && MAPS[map.west].east === id);
  assert.equal(list.filter((t) => t.type === 'chest').length, CHEST_LINES[id]?.length ?? 0, `${id}: a line for each chest`);
  assert.equal(list.filter((t) => t.type === 'shrine').length, 1);
}
assert.deepEqual([...allFoes].sort(), Object.keys(FOES).sort(), 'every foe lives somewhere');
for (const text of [...Object.values(FOES).flatMap((f) => f.lines ?? []), ...Object.values(CHEST_LINES).flat()]) {
  assert.match(text, /^[\x21-\x7e]+( [\x21-\x7e]+)*$/, `typeable: ${text}`);
}

// ---- fights
/**
 * Someone typing at `wpm`, each key wrong with chance `miss`. They take a moment to read what comes
 * up, are quicker in the middle of a word than at its start, slower on capitals and punctuation, and
 * better on some phrases than others.
 */
function typeOut(typer, text, { wpm, miss }, random, limit = Infinity) {
  const gap = (12000 / wpm) * (0.8 + random() * 0.45);
  let now = 1000 + 450 + gap * 3;
  for (const c of text) {
    if (random() < miss) { typeChar(typer, c === 'x' ? 'y' : 'x', now); now += gap * 2.5; }
    if (now - 1000 > limit) return;
    typeChar(typer, c, now);
    now += gap * (c === ' ' ? 1.5 : /[a-z]/.test(c) ? 0.9 : 1.9) * (0.75 + random() * 0.5);
  }
}
const wordsFor = (kind, row, random) => (kind.lines ? kind.lines[Math.floor(random() * kind.lines.length)]
  : someWords(rowWords(WIDE, row, { min: kind.words[1], max: kind.words[2] }), kind.words[0], { random }).join(' '));

const late = { lines: 0, missed: 0 }; // bosses' lines, and those not typed in time
function fight(hero, kind, level, row, who, random) {
  const foe = makeFoe(kind, level);
  let turns = 0;
  while (true) {
    turns++;
    const s = heroStats(hero);
    const id = hero.hp < s.maxHp * 0.4 && hero.mp >= MOVES.mend.mp ? 'mend' : hero.mp >= MOVES.thock.mp + 4 && foe.hp > s.atk * 1.5 ? 'thock' : hero.mp < 8 ? 'focus' : 'strike';
    const text = someWords(rowWords(WIDE, row, { min: 4, max: 6 }), MOVES[id].words, { random }).join(' ');
    const typer = makeTyper([{ id, text }]);
    typeOut(typer, text, who, random);
    const r = moveResult(hero, id, typer, foe, random);
    hero.mp = Math.min(s.maxMp, hero.mp - MOVES[id].mp);
    hero.hp = Math.min(s.maxHp, hero.hp + r.heal);
    foe.hp -= foe.special === 'mush' && !r.crit ? Math.round(r.damage / 2) : r.damage;
    hero.clean = r.crit ? hero.clean + 1 : 0;
    hero.pace = nextPace(hero.pace, typerWpm(typer), text.length);
    if (foe.hp <= 0) return { won: true, turns, foe, left: hero.hp / s.maxHp };
    for (let hits = foe.special === 'double' && turns % 3 === 0 ? 2 : 1; hits; hits--) {
      const line = wordsFor(kind, row, random);
      const block = makeTyper([{ id: 'block', text: line }]);
      typeOut(block, line, who, random, blockTime(hero, foe, line) * 1000);
      if (foe.boss) { late.lines++; if (!block.done) late.missed++; }
      hero.hp -= blockResult(hero, foe, block, random);
      if (hero.hp <= 0) return { won: false, turns, foe };
    }
  }
}
/** Walk the whole game, fighting nearly everything once; returns the bosses' win rates and levels met at. */
function campaign(who, weapon, seed) {
  const random = rng(seed);
  const hero = newHero(weapon);
  const full = () => { const s = heroStats(hero); hero.hp = s.maxHp; hero.mp = s.maxMp; };
  const spend = () => {
    for (const g of ['foam', 'lube', 'cable']) { const p = gearPrice(hero.gear[g]); if (p && p <= hero.caps) { hero.caps -= p; hero.gear[g]++; } }
  };
  const log = { deaths: 0, bosses: [], turns: [] };
  for (const id of MAP_ORDER.slice(1)) {
    const map = MAPS[id];
    const foes = things(map).filter((t) => t.type === 'foe');
    full();
    foes.forEach((t, i) => {
      const r = fight(hero, FOES[t.kind], map.level + Math.floor((i * 3) / foes.length), map.row, who, random);
      log.turns.push(r.turns);
      if (!r.won) { log.deaths++; full(); return; }
      const ups = gainXp(hero, r.foe.xp);
      hero.caps += r.foe.caps;
      for (let u = 0; u < ups; u++) hero.boosts[Object.keys(BOOSTS)[(hero.level + u) % 3]]++;
      if (ups) full();
      if (hero.hp < heroStats(hero).maxHp / 2) full();
    });
    spend();
    let tries = 0, r;
    do { full(); r = fight(hero, FOES[map.boss], map.bossLevel, map.row, who, random); tries++; } while (!r.won && tries < 20);
    log.bosses.push({ boss: map.boss, level: hero.level, tries, turns: r.turns, left: r.left ?? 0 });
    hero.caps += r.foe.caps;
    const ups = gainXp(hero, r.foe.xp);
    for (let u = 0; u < ups; u++) hero.boosts[Object.keys(BOOSTS)[u % 3]]++;
    spend();
  }
  return log;
}
const typists = { steady: { wpm: 55, miss: 0.03 }, slow: { wpm: 25, miss: 0.04 }, fast: { wpm: 110, miss: 0.03 }, sloppy: { wpm: 60, miss: 0.1 } };
const report = process.argv.includes('--fights');
for (const [name, who] of Object.entries(typists)) for (const weapon of Object.keys(WEAPONS)) {
  Object.assign(late, { lines: 0, missed: 0 });
  const runs = Array.from({ length: 30 }, (_, i) => campaign(who, weapon, i + 1));
  const mean = (f) => runs.reduce((n, r) => n + f(r), 0) / runs.length;
  const bosses = BOSSES.map(([b], i) => ({ b, level: mean((r) => r.bosses[i].level), tries: mean((r) => r.bosses[i].tries), turns: mean((r) => r.bosses[i].turns), left: mean((r) => r.bosses[i].left) }));
  if (report) console.log(name.padEnd(7), weapon.padEnd(14), 'lost', mean((r) => r.deaths).toFixed(1), 'late', `${((100 * late.missed) / late.lines).toFixed(0)}%`, 'turns', mean((r) => r.turns.reduce((a, b) => a + b, 0) / r.turns.length).toFixed(1), bosses.map((b) => `${b.b} L${b.level.toFixed(1)} x${b.tries.toFixed(1)} ${b.turns.toFixed(0)}t ${(100 * b.left).toFixed(0)}%`).join('  '));
  for (const b of bosses) assert.ok(b.tries < (name === 'sloppy' ? 8 : 3), `${name} with the ${weapon} can beat ${b.b} (${b.tries} tries)`);
}
assert.ok(xpFor(5) > xpFor(4) && gearPrice(9) === null && Object.keys(GEAR).length === 3);
console.log('typing RPG ok');
