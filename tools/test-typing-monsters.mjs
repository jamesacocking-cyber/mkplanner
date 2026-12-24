// Checks for Wildcaps, the monster-catching typing game: the ring of elements, every monster, maps
// that can be walked, and thousands of battles, first monster against monster to see that none is
// better than the rest, then whole games played by pretend typists to see how hard it is.
// `node tools/test-typing-monsters.mjs --battles` prints the figures; look at them before changing any numbers.
import assert from 'node:assert/strict';
import { WIDE } from '../data/typing/words.js';
import { findPath, makeTyper, rowWords, someWords, typeChar } from '../src/typing-rpg-lib.js';
import {
  CATCH_WORDS, DEX, ELEMENTS, MOST, MOST_CHARGE, PLAIN, PRICES, RING, SLIP_COST, SNACK_HEALS, SPECIES, STARTERS, SUPPORT, TEAM_SIZE, TOP_LEVEL,
  attackForce, beats, braceShare, burnBite, catchSlack, catchTime, coinsFrom, fighter, foeMove, gainXp, grow, makeMon, matchup, monStats, moveWords, movesOf,
  nextToAct, readyToGrow, settlePace, spendTurn, timeFor, turnsAhead, useMove, xpFor, xpFrom,
} from '../src/typing-monsters-lib.js';
import { CHESTS, LEGEND, MAPS, MAP_ORDER, SKILL, SOLID, findTile, mapSize, rivalTeam, things, tileAt, wildOne } from '../src/typing-monsters-world.js';
import { DRAWN } from '../src/typing-monsters-art.js';

const mean = (list, f) => list.reduce((n, x) => n + f(x), 0) / list.length;
const report = process.argv.includes('--battles');
function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- elements
for (const a of RING) {
  const strong = RING.filter((b) => matchup(a, b) > 1), weak = RING.filter((b) => matchup(a, b) < 1);
  assert.equal(strong.length, 2, `${a} beats two`);
  assert.equal(weak.length, 2, `${a} is held off by two`);
  assert.deepEqual(Object.keys(ELEMENTS[a].why).sort(), [...strong].sort(), `${a} says why it beats what it beats`);
  for (const b of RING) assert.ok(Math.abs(matchup(a, b) * matchup(b, a) - 1) < 1e-9, `${a} and ${b} mirror each other`);
  assert.equal(matchup(a, 'plain') * matchup('plain', a), 1);
}
assert.equal(new Set(STARTERS.map(beats)).size, 3, 'each starter has one that beats it');
for (const [id, e] of [...Object.entries(ELEMENTS), ['plain', PLAIN]]) {
  assert.ok(e.words.length >= 25 && e.words.every((w) => /^[a-z]{2,12}$/.test(w)), `${id} has words`);
}

// ---- monsters
assert.deepEqual([...DRAWN].sort(), [...DEX].sort(), 'every monster is drawn');
for (const kind of DEX) {
  const s = SPECIES[kind], { hp, atk, guard, speed } = s.shape;
  assert.ok(Math.abs(hp * atk * guard * speed - 1) < 1e-9, `${kind} has no more to spend than the rest`);
  assert.ok(speed > 0.75 && speed < 1.25, `${kind} isn't too quick or slow (${speed.toFixed(2)})`);
  assert.ok(SUPPORT[s.support] && s.cover !== s.el && (ELEMENTS[s.cover] || kind === LEGEND.kind));
  if (s.into) {
    assert.equal(SPECIES[s.into].from, kind);
    const mon = makeMon(kind, s.at - 1);
    assert.equal(readyToGrow(mon), null);
    gainXp(mon, xpFor(s.at - 1));
    const before = monStats(mon);
    assert.equal(grow(mon), s.into);
    assert.ok(monStats(mon).maxHp > before.maxHp && mon.hp === monStats(mon).maxHp, 'growing up helps, and keeps it healthy');
  }
  // the second move a monster learns reaches something that shrugs off its own element
  if (ELEMENTS[s.el]) assert.ok(RING.some((b) => matchup(s.el, b) < 1 && matchup(s.cover, b) > 1), `${kind}'s cover covers something`);
}
{
  const mon = makeMon('charlamb', TOP_LEVEL);
  assert.equal(gainXp(mon, 99999), 0, 'levels stop somewhere');
  const out = makeMon('charlamb', 5);
  out.hp = 0;
  gainXp(out, 500);
  assert.equal(out.hp, 0, 'a level is no cure for being out');
  assert.ok(movesOf(makeMon('squink', 3)).length === 2 && movesOf(makeMon('squink', 12)).length === 4);
  assert.ok(xpFrom(makeMon('squink', 20), 10) > xpFrom(makeMon('squink', 20), 20), 'a young one learns faster');
}

// ---- words for the moves: always enough, and never two that start alike
{
  const random = rng(3), pool = rowWords(WIDE, null, { min: 4, max: 7 });
  for (const kind of DEX) for (let i = 0; i < 60; i++) {
    let firsts = 'cser';
    for (const move of movesOf(makeMon(kind, 30))) {
      const words = moveWords(move.el ?? SPECIES[kind].el, move.words, pool, { not: firsts, random });
      assert.equal(words.length, move.words);
      assert.ok(!firsts.includes(words[0][0]), `${kind}: ${words[0]} starts like another option`);
      firsts += words[0][0];
    }
  }
  // a menu of eight of the same element still gets eight different letters
  for (const el of RING) {
    let firsts = 'dx';
    for (let i = 0; i < 8; i++) { const [w] = moveWords(el, 1, pool, { not: firsts, random }); assert.ok(w && !firsts.includes(w[0]), `${el}: ${i} words in`); firsts += w[0]; }
  }
}

// ---- maps
const lives = new Set(STARTERS), met = new Set();
for (const id of MAP_ORDER) {
  const map = MAPS[id], [w, h] = mapSize(map);
  for (const r of map.tiles) assert.equal(r.length, w, `${id}: "${r}" is ${r.length} wide, not ${w}`);
  for (const c of map.tiles.join('')) assert.match(c, /[.,=#"T^O~WI@%<>S$BHh1-9]/);
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !SOLID.has(tileAt(map, x, y));
  const past = (x, y) => open(x, y) || (x >= 0 && y >= 0 && tileAt(map, x, y) === 'B'); // once the keeper has stepped aside
  const start = findTile(map, '@'), list = things(map);
  for (const c of new Set(map.tiles.join('').match(/[1-9B]/g))) assert.ok(map.people[c], `${id}: somebody stands at ${c}`);
  for (const t of list) {
    const champion = t.team === 'champion';
    assert.equal(Boolean(findPath(start, [t.x, t.y], open)), !champion, `${id}: ${t.name ?? t.type} at ${t.x},${t.y} ${champion ? 'waits behind the keeper' : 'can be reached'}`);
    assert.ok(findPath(start, [t.x, t.y], past));
    if (t.team && typeof t.team !== 'string') for (const [kind] of t.team) assert.ok(SPECIES[kind], kind);
  }
  assert.equal(list.filter((t) => t.type === 'shrine').length, 1);
  const [sx, sy] = findTile(map, 'S');
  assert.ok(open(sx, sy + 1) && tileAt(map, sx, sy + 1) !== '"' && findPath(start, [sx, sy + 1], open), `${id}: travellers can stand under the shrine`);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if ((!x || !y || x === w - 1 || y === h - 1) && open(x, y)) assert.ok('<>'.includes(tileAt(map, x, y)), `${id}: the edge is open at ${x},${y}`);
  }
  if (map.east) {
    const out = findTile(map, '>');
    assert.ok(findPath(start, out, past) && findTile(map, '%') && MAPS[map.east].west === id, `${id}: the way east`);
    if (map.badge) assert.equal(findPath(start, out, open), null, `${id}: the keeper bars the way east`);
  }
  if (map.badge) {
    // the sign tells the truth about what beats the keeper
    const said = map.people[1].talk({}).join(' '), names = RING.filter((e) => said.replace(/uses \w+/, '').includes(ELEMENTS[e].name));
    assert.deepEqual(names.sort(), RING.filter((e) => matchup(e, map.badge) > 1).sort(), `${id}: ${said}`);
    assert.ok(map.people.B.team.every(([kind]) => SPECIES[kind].el === map.badge), `${id}: its keeper keeps to one element`);
    assert.ok(map.tiles.join('').includes('"') && map.wild.length >= 3);
    assert.equal(list.filter((t) => t.type === 'chest').length, CHESTS[id].length, `${id}: a line for each chest`);
    for (const line of CHESTS[id]) assert.match(line, /^[\x21-\x7e]+( [\x21-\x7e]+)*$/, `typeable: ${line}`);
  }
  for (const [kind, weight, low, high] of map.wild) { assert.ok(SPECIES[kind] && weight > 0 && low <= high, kind); lives.add(kind); met.add(SPECIES[kind].el); }
  if (map.badge) assert.ok(RING.some((e) => met.has(e) && matchup(e, map.badge) > 1), `${id}: something that beats its keeper lives in the grass by then`);
}
assert.equal(new Set(MAP_ORDER.map((id) => MAPS[id].badge).filter(Boolean)).size, 6, 'a legend for each element');
for (const kind of [...lives]) if (SPECIES[kind].into) lives.add(SPECIES[kind].into);
assert.deepEqual(DEX.filter((k) => !lives.has(k)), [LEGEND.kind], 'every monster can be caught or grown');

// ---- monster against monster, both equally well played
function duel(a, b, level, random) {
  const x = fighter(makeMon(a, level)), y = fighter(makeMon(b, level));
  x.clock += (random() - 0.5) * 0.001;
  for (let turns = 1; turns < 200; turns++) {
    const up = nextToAct(x, y), them = up === x ? y : x;
    useMove(up, them, foeMove(up, them, { random }), { clean: random() < 0.7, taken: 0.8, random });
    burnBite(up);
    if (them.mon.hp <= 0 || up.mon.hp <= 0) return { won: (them.mon.hp <= 0) === (up === x), turns };
  }
  throw new Error(`${a} and ${b} never finish`);
}
for (const [stage, level] of [[1, 12], [2, 28]]) {
  const random = rng(level), kinds = DEX.filter((k) => SPECIES[k].stage === stage && k !== LEGEND.kind), rate = {}, turns = [];
  for (const a of kinds) {
    let won = 0, all = 0;
    for (const b of kinds) for (let i = 0; i < 160 && a !== b; i++) { const r = duel(a, b, level, random); won += r.won; all++; turns.push(r.turns); }
    rate[a] = won / all;
  }
  const byElement = Object.fromEntries(RING.map((e) => { const own = kinds.filter((k) => SPECIES[k].el === e); return [e, own.reduce((n, k) => n + rate[k], 0) / own.length]; }));
  const percent = (o) => Object.entries(o).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ');
  if (report) console.log(`level ${level}, ${(turns.reduce((a, b) => a + b) / turns.length).toFixed(1)} turns a battle\n  ${percent(byElement)}\n  ${percent(rate)}`);
  for (const [k, v] of Object.entries(rate)) assert.ok(v > 0.38 && v < 0.62, `${k} wins ${Math.round(v * 100)}% at level ${level}`);
  for (const [k, v] of Object.entries(byElement)) assert.ok(v > 0.43 && v < 0.57, `${k} wins ${Math.round(v * 100)}% at level ${level}`);
}
{
  const quick = fighter(makeMon('filamantis', 20)), slow = fighter(makeMon('yaklanche', 20));
  const ahead = turnsAhead(quick, slow, 30);
  assert.ok(ahead[0] && ahead.filter(Boolean).length > 15, 'the quicker one starts and gets more turns');
  assert.ok(!ahead.slice(0, -2).some((t, i) => t && ahead[i + 1] && ahead[i + 2]), 'but never three running');
}

// ---- whole games
/**
 * Someone typing at `wpm`, each key wrong with chance `miss`: a moment to read what comes up, quicker in
 * the middle of a word than at its start, better on some words than others. Gives the seconds it took.
 */
function typeOut(typer, text, { wpm, miss }, random, { limit = Infinity, slipCost = 0 } = {}) {
  const gap = (12000 / wpm) * (0.8 + random() * 0.45);
  let now = 1000 + 380 + gap * 2.5, end = 1000 + limit * 1000;
  for (const c of text) {
    if (random() < miss) { typeChar(typer, c === 'x' ? 'y' : 'x', now); now += gap * 2.5; end -= slipCost * 1000; }
    if (now > end) return limit;
    typeChar(typer, c, now);
    now += gap * (c === ' ' ? 1.5 : 0.9) * (0.75 + random() * 0.5);
  }
  return (now - 1000) / 1000;
}
const pool = rowWords(WIDE, null, { min: 4, max: 7 }), catchPool = rowWords(WIDE, null, { min: 5, max: 7 });
const tried = { braces: 0, late: 0, throws: {}, held: {} };

/** One battle by a pretend player who knows the elements but doesn't plan ahead. */
function battle(g, foes, rank, who, random, { wantsCatch = false } = {}) {
  const alive = () => g.team.filter((m) => m.hp > 0), skill = SKILL[rank], used = new Set();
  const best = (foe) => alive().sort((a, b) => b.level * matchup(SPECIES[b.kind].el, SPECIES[foe.kind].el) - a.level * matchup(SPECIES[a.kind].el, SPECIES[foe.kind].el))[0];
  let foe = fighter(foes[0], 0.001), mine = fighter(rank === 'wild' ? alive()[0] : best(foes[0]));
  used.add(mine.mon);
  g.seconds += 5;
  while (true) {
    if (nextToAct(mine, foe) === mine) {
      const { maxHp } = monStats(mine.mon), slack = catchSlack(foe);
      if (wantsCatch && g.blanks && slack > 1.2) {
        g.blanks--;
        spendTurn(mine);
        g.seconds += 2;
        let held = 0;
        for (const word of someWords(catchPool, CATCH_WORDS, { random })) {
          const t = makeTyper([{ id: 'c', text: word }]);
          g.seconds += typeOut(t, word, who, random, { limit: catchTime(word, g.pace, slack), slipCost: SLIP_COST }) + 0.4;
          if (!t.done) break;
          held++;
        }
        if (held === CATCH_WORDS) return { end: 'caught', foe: foe.mon, used };
      } else if (mine.mon.hp < maxHp * 0.35 && g.snacks && rank !== 'wild') {
        g.snacks--;
        mine.mon.hp = Math.min(maxHp, mine.mon.hp + Math.round(maxHp * SNACK_HEALS));
        spendTurn(mine);
      } else {
        const move = foeMove(mine, foe, { wits: 0.85, random });
        const text = moveWords(move.el ?? SPECIES[mine.mon.kind].el, move.words, pool, { random }).join(' '), t = makeTyper([{ id: 'm', text }]);
        g.seconds += 1.2 + typeOut(t, text, who, random) + 0.9;
        useMove(mine, foe, move, { force: attackForce(t, g.pace), clean: !t.slips, random });
        g.pace = settlePace(g.pace, t, g.phrases++);
        burnBite(mine);
      }
    } else {
      const move = foeMove(foe, mine, { wits: skill.wits, random });
      let taken = 1, clean = true;
      if (move.power) {
        const text = moveWords(move.el, move.words, pool, { random }).join(' '), t = makeTyper([{ id: 'b', text }]);
        g.seconds += typeOut(t, text, who, random, { limit: timeFor(text, g.pace, skill.slack) });
        taken = braceShare(t);
        clean = !(t.done && !t.slips);
        tried.braces++;
        if (!t.done) tried.late++; else g.pace = settlePace(g.pace, t, g.phrases++);
      }
      g.seconds += 1;
      useMove(foe, mine, move, { force: skill.force, clean, taken, random });
      burnBite(foe);
    }
    if (foe.mon.hp <= 0) {
      const beaten = foe.mon;
      g.coins += coinsFrom(beaten, rank !== 'wild');
      for (const m of alive()) gainXp(m, xpFrom(beaten, m.level, used.has(m) ? 1 : 0.5));
      g.seconds += 2;
      const next = foes[foes.indexOf(beaten) + 1];
      if (!next) { if (!alive().length) mine.mon.hp = 1; return { end: 'won', used }; }
      foe = fighter(next, mine.clock - 0.98);
    }
    if (mine.mon.hp <= 0) {
      if (!alive().length) return { end: 'lost', used };
      mine = fighter(best(foe.mon), foe.clock - 1);
      used.add(mine.mon);
      g.seconds += 3;
    }
  }
}

function playThrough(who, starter, seed) {
  const random = rng(seed), g = { team: [makeMon(starter, 5)], pace: 40, blanks: 8, snacks: 2, coins: 20, seconds: 0, phrases: 0 };
  const log = { wild: 0, lost: 0, caught: 0, keepers: [] };
  const heal = () => { for (const m of g.team) m.hp = monStats(m).maxHp; };
  const after = (r) => {
    for (const m of g.team) if (m.hp > 0 && readyToGrow(m)) { grow(m); g.seconds += 5; }
    if (r.end === 'lost') { log.lost++; heal(); g.seconds += 15; }
    if (g.team[0].hp <= 0 || g.team.some((m) => m.hp < monStats(m).maxHp * 0.4)) { heal(); g.seconds += 6; }
    // leads with whoever needs it most
    g.team.sort((a, b) => a.level - b.level);
  };
  const wild = (map) => {
    const { kind, level } = wildOne(map, random), foe = makeMon(kind, level);
    const wantsCatch = g.team.length < TEAM_SIZE && !g.team.some((m) => SPECIES[m.kind].el === SPECIES[kind].el);
    const r = battle(g, [foe], 'wild', who, random, { wantsCatch });
    log.wild++;
    g.seconds += 8; // walking about
    if (r.end === 'caught') { log.caught++; for (const m of g.team) if (m.hp > 0) gainXp(m, xpFrom(foe, m.level, r.used.has(m) ? 0.6 : 0.3)); g.team.push(foe); }
    after(r);
  };
  for (const id of MAP_ORDER.slice(1)) {
    const map = MAPS[id];
    heal();
    g.seconds += 40;
    while (g.coins >= PRICES.snacks && g.snacks < 4) { g.coins -= PRICES.snacks; g.snacks++; }
    while (g.coins >= PRICES.blanks && g.blanks < 8) { g.coins -= PRICES.blanks; g.blanks++; }
    for (let i = 0; i < 4; i++) wild(map);
    const order = [2, 3, 'B', ...(id === 'hall' ? ['C'] : [])].map((c) => (id === 'hall' ? { 2: 2, B: 'B', C: 3 }[c] : c)).filter((c) => map.people[c]);
    for (const c of order) {
      const p = map.people[c], own = beats(starter);
      const team = () => (typeof p.team === 'string' ? rivalTeam(id, own, SPECIES[own].into) : p.team).map(([kind, level]) => makeMon(kind, level));
      const rank = p.team === 'champion' ? 'champion' : c === 'B' ? 'keeper' : 'trainer';
      let tries = 0, left = 0, r;
      do {
        if (tries) for (let i = 0; i < 3; i++) wild(map);
        heal();
        g.team.sort((a, b) => b.level - a.level);
        r = battle(g, team(), rank, who, random);
        tries++;
        left = mean(g.team, (m) => m.hp / monStats(m).maxHp);
        after(r);
      } while (r.end !== 'won' && tries < 25);
      if (c === 'B' || rank === 'champion') log.keepers.push({ who: p.name, tries, top: Math.max(...g.team.map((m) => m.level)), low: Math.min(...g.team.map((m) => m.level)), left });
      if (c === 'B') g.blanks = Math.min(MOST.blanks, g.blanks + 4);
    }
  }
  return { ...log, minutes: g.seconds / 60 };
}
const typists = { steady: { wpm: 55, miss: 0.03 }, slow: { wpm: 25, miss: 0.04 }, fast: { wpm: 110, miss: 0.03 }, sloppy: { wpm: 60, miss: 0.1 } };
for (const [name, who] of Object.entries(typists)) for (const starter of STARTERS) {
  Object.assign(tried, { braces: 0, late: 0 });
  const runs = Array.from({ length: 24 }, (_, i) => playThrough(who, starter, i * 7 + 1));
  const keepers = runs[0].keepers.map((k, i) => ({ who: k.who, tries: mean(runs, (r) => r.keepers[i].tries), top: mean(runs, (r) => r.keepers[i].top), low: mean(runs, (r) => r.keepers[i].low), left: mean(runs, (r) => r.keepers[i].left) }));
  if (report) {
    console.log(name.padEnd(7), starter.padEnd(10), `${mean(runs, (r) => r.minutes).toFixed(0)} min, ${mean(runs, (r) => r.wild).toFixed(0)} wild, ${mean(runs, (r) => r.caught).toFixed(1)} caught, lost ${mean(runs, (r) => r.lost).toFixed(1)}, late ${((100 * tried.late) / tried.braces).toFixed(0)}%  `,
      keepers.map((k) => `${k.who.split(' ')[1]} x${k.tries.toFixed(1)} L${k.low.toFixed(0)}-${k.top.toFixed(0)} ${(100 * k.left).toFixed(0)}%`).join('  '));
  }
  if (!report) for (const k of keepers) assert.ok(k.tries < (name === 'sloppy' ? 6 : 3.5), `${name} with ${starter} can beat ${k.who} (${k.tries.toFixed(1)} tries)`);
}

// ---- catching: hopeless on a fresh one, likely on a tired one, whatever the player's speed
for (const who of [typists.slow, typists.steady, typists.fast]) {
  const random = rng(9);
  const rate = (share, kind = 'squink') => {
    let held = 0;
    for (let i = 0; i < 400; i++) {
      const f = fighter(makeMon(kind, 12));
      f.mon.hp = Math.max(1, Math.round(f.mon.hp * share));
      const slack = catchSlack(f);
      held += someWords(catchPool, CATCH_WORDS, { random }).every((word) => { const t = makeTyper([{ id: 'c', text: word }]); typeOut(t, word, who, random, { limit: catchTime(word, who.wpm, slack), slipCost: SLIP_COST }); return t.done; });
    }
    return held / 400;
  };
  const [fresh, half, tired, legend] = [rate(1), rate(0.5), rate(0.15), rate(0.15, LEGEND.kind)];
  if (report) console.log(`catching at ${who.wpm} wpm: fresh ${Math.round(fresh * 100)}%, half worn ${Math.round(half * 100)}%, worn out ${Math.round(tired * 100)}%, the ${SPECIES[LEGEND.kind].name} worn out ${Math.round(legend * 100)}%`);
  if (!report) assert.ok(fresh < 0.25 && fresh < half && half < tired && tired > 0.6, `catching at ${who.wpm} wpm: ${fresh}, ${half}, ${tired}`);
}
assert.ok(MOST_CHARGE >= 4 && PRICES.blanks < PRICES.snacks * 2);
console.log('typing monsters ok');
