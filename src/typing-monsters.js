// Wildcaps, the monster-catching typing game (typing-monsters.html): the title, walking about,
// battles, catching and the team. Rules and monsters are in typing-monsters-lib.js, the world in
// typing-monsters-world.js, the monsters' art in typing-monsters-art.js; maps, people, typing rules
// and sounds are shared with the RPG. The game is kept in this browser's localStorage.
import { WIDE } from '../data/typing/words.js';
import { fullScreen } from './fullscreen.js';
import { recordKeys } from './typing-lib.js';
import { findPath, letGo, makeTyper, pick, rowWords, someWords, typeChar, weakLetters, weakWords } from './typing-rpg-lib.js';
import {
  CATCH_WORDS, COVER_LEVEL, DEX, ELEMENTS, MOST, MOST_CHARGE, PRICES, SLIP_COST, SNACK_HEALS, SPECIES, STARTERS, SUPPORT, SUPPORT_LEVEL, TEAM_SIZE,
  attackForce, beats, braceShare, burnBite, catchOdds, catchSlack, catchTime, coinsFrom, element, fighter, foeMove, gainXp, grow, makeMon, matchup, monStats,
  moveWords, movesOf, nextToAct, readyToGrow, settlePace, spendTurn, timeFor, turnsAhead, useMove, xpFor, xpFrom,
} from './typing-monsters-lib.js';
import { CHESTS, LEGEND, MAPS, MAP_ORDER, SKILL, SOLID, findTile, mapSize, rivalTeam, things, tileAt, wildOne } from './typing-monsters-world.js';
import { blankArt, burst, grassArt, monsterArt } from './typing-monsters-art.js';
import { backdrop, flame, flat, groundArt, personArt, personOrSign, standing } from './typing-rpg-art.js';
import { note, setSound, sounds, tune } from './typing-rpg-sound.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...content) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...content.filter((c) => c != null));
  return node;
};
const game = $('game'), panel = $('panel'), typed = $('typed'), view = $('view');
const ctx = view.getContext('2d');
const touch = matchMedia('(pointer: coarse)'), narrow = matchMedia('(max-width: 700px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

// ---------------------------------------------------------------- what is kept

const STORE = { save: 'mkplanner-typing-monsters', sound: 'mkplanner-typing-monsters-sound', keys: 'mkplanner-typing-keys', results: 'mkplanner-typing-results' };
const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };

const newTally = () => ({ phrases: 0, words: 0, right: 0, slips: 0, chars: 0, ms: 0, best: 0, battles: 0, seconds: 0 });
function newGame(starter) {
  // start from the speed the typing test knows, so the first battles are already fair
  const recent = load(STORE.results, []).filter((r) => r.wpm > 0 && r.mode !== 'flawless').slice(-10);
  const pace = recent.length ? Math.min(200, Math.max(12, recent.reduce((n, r) => n + r.wpm, 0) / recent.length)) : 40;
  return {
    v: 1, starter, team: [makeMon(starter, 5)], rack: [], seen: [starter], caught: [starter], badges: [], beaten: [], opened: [], visited: ['town'],
    blanks: 8, snacks: 2, coins: 20, pace, clean: 0, map: 'town', x: null, y: null, dir: 'down', champion: false, legend: false, tally: newTally(),
  };
}
const goodMon = (m) => SPECIES[m?.kind] && m.level > 0 && Number.isFinite(m.hp) && Number.isFinite(m.xp);
/** The parts of `kept` that are the kind of thing `fresh` has, and `fresh` for the rest. */
const patch = (fresh, kept) => Object.fromEntries(Object.entries(fresh).map(([k, v]) => {
  const has = kept?.[k];
  const fits = v === null ? has === null || Number.isInteger(has) : Array.isArray(v) ? Array.isArray(has) : typeof v === 'number' ? Number.isFinite(has) : typeof has === typeof v;
  return [k, fits ? has : v];
}));
/** The saved game, or null. It may come from a backup file or an older version, so nothing in it is taken on trust. */
function loadGame() {
  const s = load(STORE.save, null);
  if (s?.v !== 1 || !STARTERS.includes(s.starter) || !Array.isArray(s.team) || !s.team.some(goodMon)) return null;
  const fresh = newGame(s.starter), g = { ...patch(fresh, s), tally: patch(fresh.tally, s.tally) };
  g.team = g.team.filter(goodMon).slice(0, TEAM_SIZE);
  g.rack = g.rack.filter(goodMon);
  for (const m of [...g.team, ...g.rack]) m.hp = Math.max(0, Math.min(monStats(m).maxHp, m.hp));
  if (!g.team.some((m) => m.hp > 0)) g.team[0].hp = 1;
  if (!MAPS[g.map]) Object.assign(g, { map: 'town', x: null, y: null });
  g.visited = g.visited.filter((id) => MAPS[id]);
  g.badges = g.badges.filter((id) => ELEMENTS[id]);
  for (const list of ['seen', 'caught']) g[list] = g[list].filter((kind) => SPECIES[kind]);
  return g;
}
let G = null; // the game being played
let keyStats = load(STORE.keys, {});

function save() {
  Object.assign(G, { x: me.x, y: me.y, dir: me.dir });
  $('saved').textContent = store(STORE.save, G) ? 'Saved' : 'This browser won’t save the game';
  drawDeeds();
  drawDex();
}
const see = (kind) => { if (!G.seen.includes(kind)) G.seen.push(kind); };
const own = (kind) => { see(kind); if (!G.caught.includes(kind)) G.caught.push(kind); };
const alive = () => G.team.filter((m) => m.hp > 0);
const nameOf = (mon) => SPECIES[mon.kind].name;
const healAll = () => { for (const m of G.team) m.hp = monStats(m).maxHp; };

// ---------------------------------------------------------------- the window under the picture

let mode = 'title'; // title, map, talk, choose, fight, busy
const announce = (text) => { $('say').textContent = text; };
const show = (...nodes) => panel.replaceChildren(...nodes.filter(Boolean));

/** A phrase with what's typed so far, the next letter lit, and slips in red. */
function drawPhrase(node, text, { pos = 0, marks = [], skipped = false, active = true } = {}) {
  node.replaceChildren(...[...text].map((c, i) => el('span', [i < pos ? (marks[i] ? 'slip' : 'right') : '', active && i === pos ? `now${skipped ? ' missed' : ''}` : ''].filter(Boolean).join(' '), c)));
}
const chip = (id) => { const e = element(id), node = el('i', 'wc-chip', e.name); node.style.setProperty('--el', e.colour); return node; };

let current = null; // { typer, rows, onDone, ... } while something is waiting to be typed
function makeRow({ id, name, word, about, off }, onClick) {
  const text = el('span', 'rpg-text');
  const node = el('button', 'rpg-row', el('span', 'name', name), text, el('span', 'about', about ?? ''));
  node.type = 'button';
  node.disabled = Boolean(off);
  node.addEventListener('click', () => { if (onClick) onClick(); else focusGame(true); });
  return { id, node, text, word, off };
}
function drawRows() {
  const { typer, rows } = current;
  for (const r of rows) {
    const locked = typer.locked?.id === r.id;
    r.node.classList.toggle('locked', locked);
    r.node.classList.toggle('faded', Boolean(typer.locked) && !locked && !r.off);
    drawPhrase(r.text, r.word, locked ? { ...typer } : { active: !typer.locked && !r.off });
  }
}
/** Rows of things to type, `small` ones underneath. Resolves with the finished typer. */
function typeOne(intro, options, small = [], { clickable = false } = {}) {
  return new Promise((done) => {
    const on = [...options, ...small].filter((o) => !o.off);
    const typer = makeTyper(on.map((o) => ({ id: o.id, text: o.word })));
    typer.only = false;
    const finish = (locked) => { current = null; clearBox(); done(locked ? { ...typer, locked } : typer); };
    const row = (o) => makeRow(o, clickable ? () => finish({ id: o.id, text: o.word }) : null);
    const rows = options.map(row), extra = small.map(row);
    show(...intro, el('div', 'rpg-rows', ...rows.map((r) => r.node)), extra.length ? el('div', 'rpg-small', ...extra.map((r) => r.node)) : null);
    if (started && clickable) panel.scrollIntoView({ block: 'nearest' }); // a long list can run past the bottom of a small window
    current = { typer, rows: [...rows, ...extra], since: performance.now(), onDone: () => finish() };
    drawRows();
    announce(`${intro.map((n) => n.textContent).join(' ')} Type one of: ${on.map((o) => `${o.name}: ${o.word}`).join('. ')}.`);
    clearBox();
    focusGame();
  });
}
/** A menu: clicking a row works as well as typing it, and none of it counts as practice. */
async function choose(intro, options) {
  const was = mode;
  if (mode !== 'title' && mode !== 'fight') mode = 'choose';
  const { locked } = await typeOne(intro, options, [], { clickable: true });
  sounds.coin();
  mode = was;
  return locked.id;
}
/** A row for a monster in a menu, with a word of its element that starts with a letter nothing else has. */
function monRows(mons, taken = '', extra = () => ({})) {
  let firsts = taken;
  return mons.map((mon, i) => {
    const s = SPECIES[mon.kind], { maxHp } = monStats(mon);
    const [word] = moveWords(s.el, 1, WIDE, { not: firsts });
    firsts += word[0];
    return { id: i, name: s.name, word, about: el('span', '', chip(s.el), ` Lv ${mon.level}  ${mon.hp > 0 ? `${mon.hp}/${maxHp}` : 'Out'}`), ...extra(mon, i) };
  });
}

/** Lines said one at a time; Enter, a click or a tap goes on. */
let advance = null, spokeAt = 0;
async function talk(name, lines) {
  const was = mode;
  if (mode !== 'fight') mode = 'talk';
  held.clear();
  me.path = [];
  for (const line of lines) {
    const next = el('button', 'rpg-next', touch.matches ? 'Tap to go on' : 'Enter to go on');
    next.type = 'button';
    show(name ? el('div', 'rpg-who', name) : null, el('p', '', line), next);
    announce(`${name ? `${name}: ` : ''}${line}`);
    sounds.talk();
    spokeAt = performance.now();
    const going = new Promise((done) => { advance = done; });
    focusGame();
    await going;
    advance = null;
    drawResume();
  }
  mode = was;
}
/** Skip on, unless the player is still typing out the last of a word. */
function goOn(quick = false) {
  if (advance && performance.now() - spokeAt > (quick ? 150 : 450)) advance();
}
panel.addEventListener('click', () => {
  if (advance) goOn(true);
  if (mode === 'fight') focusGame(true); // a phone's keyboard can come up with the same tap
});
panel.addEventListener('mousedown', (e) => { if (mode === 'fight') e.preventDefault(); }); // a tap here must not put a phone's keyboard away

const placeName = (id) => MAPS[id].name.replace(/^The /, 'the ');
function objective() {
  if (G.champion) return G.legend ? 'You’re the champion, and even the Qwertyrant works for you. Fill the rest of your rack.' : 'You’re the champion. But something big has moved into the last room of the Static Hall.';
  const next = MAP_ORDER.slice(1).find((id) => !G.badges.includes(MAPS[id].badge));
  if (!next) return G.map === 'hall' ? 'Champion Tab is waiting behind the last door.' : 'Go to the Static Hall and challenge Champion Tab.';
  if (next !== G.map) return `Go ${MAP_ORDER.indexOf(next) > MAP_ORDER.indexOf(G.map) ? 'east' : 'west'}, to ${placeName(next)}.`;
  const keeper = MAPS[next].people.B;
  return `Catch and train in the tall grass, then challenge ${keeper.name} for the ${ELEMENTS[MAPS[next].badge].name} legend.`;
}
function drawMapPanel() {
  const hint = touch.matches ? 'Tap where you want to go, or tap someone to talk.' : 'Arrow keys or WASD to walk, or click. Press Enter to see to your team.';
  const button = el('button', 'btn wc-team-btn', 'Team');
  button.type = 'button';
  button.addEventListener('click', () => { started = true; teamMenu(); });
  show(el('div', 'rpg-map', el('div', 'rpg-goal', el('div', 'rpg-who', MAPS[G.map].name), el('p', '', objective()), el('p', 'rpg-quiet', hint)),
    el('div', 'rpg-status', ...G.team.map(teamLine), el('div', 'extra wc-bag', el('span', '', el('i', '', String(G.blanks)), ' blanks  ', el('i', '', String(G.snacks)), ' snacks  ', el('i', '', String(G.coins)), ' coins'), button))));
}

function bar(label, value, most, colour) {
  const fill = el('i');
  fill.style.width = `${Math.max(0, Math.min(100, (100 * value) / most))}%`;
  const row = el('div', 'rpg-bar', label, el('u', '', fill), el('em', '', `${Math.max(0, Math.ceil(value))}/${most}`));
  row.style.setProperty('--c', colour);
  return row;
}
const hpBar = (mon) => { const { maxHp } = monStats(mon); return bar('HP', mon.hp, maxHp, mon.hp < maxHp * 0.3 ? 'var(--bad)' : 'var(--hp)'); };
function teamLine(mon) {
  const { maxHp } = monStats(mon), fill = el('i'), dot = el('s', 'wc-dot');
  fill.style.width = `${(100 * mon.hp) / maxHp}%`;
  dot.style.setProperty('--el', element(SPECIES[mon.kind].el).colour);
  const line = el('div', `wc-line${mon.hp > 0 ? '' : ' out'}`, dot, el('b', '', nameOf(mon)), el('span', '', `Lv ${mon.level}`), el('u', '', fill));
  line.style.setProperty('--c', mon.hp < maxHp * 0.3 ? 'var(--bad)' : 'var(--hp)');
  return line;
}
function plate(f, more) {
  const { mon } = f, s = SPECIES[mon.kind];
  const tags = [f.burn && 'Burning', f.soaked && 'Soaked', f.open && 'Open', f.hard && 'Hard', f.shell && 'Shell', f.rouse && 'Roused'].filter(Boolean);
  const pips = el('span', 'wc-pips', ...Array.from({ length: MOST_CHARGE }, (_, i) => el('i', i < f.charge ? 'on' : '')));
  pips.title = `${f.charge} charges`;
  return [el('div', 'row', el('b', '', s.name), el('span', '', `Lv ${mon.level}`)), hpBar(mon), el('div', 'wc-tags', chip(s.el), pips, more, ...tags.map((t) => el('em', '', t)))];
}
function drawPlates() {
  for (const id of ['heroPlate', 'foePlate', 'order']) $(id).hidden = !fight;
  if (!fight) return;
  const { mine, foe } = fight;
  $('heroPlate').replaceChildren(...plate(mine));
  $('foePlate').replaceChildren(...plate(foe, fight.trainer && fight.left ? el('em', '', `+${fight.left} more`) : null));
  $('order').replaceChildren(el('span', '', 'Turns'), ...turnsAhead(mine, foe).map((ours) => el('i', ours ? 'ours' : 'theirs')));
}

function pop(text, side, cls = '') {
  const node = el('span', `rpg-pop ${cls}`, text);
  node.style.left = side === 'mine' ? '23%' : '74%';
  node.style.top = cls.includes('small') ? '64%' : '44%';
  $('pops').append(node);
  setTimeout(() => node.remove(), 950);
}

// ---------------------------------------------------------------- under the game: progress, elements, the rack

const duration = (s) => (s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`);
function drawDeeds() {
  const t = G?.tally;
  $('deeds').hidden = !t?.words;
  if (!t?.words) return;
  $('tiles').replaceChildren(...[
    ['Legends won', `${G.badges.length} of 6`], ['Speed in battles', `${Math.round(t.chars / 5 / (t.ms / 60000) || 0)} wpm`], ['Accuracy', `${((100 * t.right) / Math.max(1, t.right + t.slips)).toFixed(1)}%`],
    ['Best clean streak', String(t.best)], ['Battles won', t.battles.toLocaleString('en-AU')], ['Time played', duration(t.seconds)],
  ].map(([k, v]) => el('div', '', el('dt', '', k), el('dd', '', v))));
}
function picture(kind, dark) {
  const art = dark ? flat(monsterArt(kind), '#5a5266') : monsterArt(kind);
  const c = el('canvas');
  c.width = 60;
  c.height = 54;
  c.getContext('2d').drawImage(art, Math.round(30 - art.width / 2), 54 - art.height);
  c.setAttribute('aria-hidden', 'true');
  return c;
}
const inWords = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);
let dexDrawn = '';
function drawDex() {
  const seen = G?.seen ?? [], caught = G?.caught ?? [];
  const now = `${seen.join()}|${caught.join()}`;
  if (now === dexDrawn) return;
  dexDrawn = now;
  $('dexCount').textContent = `${caught.length} of ${DEX.length} caught, ${seen.length} seen.`;
  $('dex').replaceChildren(...DEX.map((kind, i) => {
    const s = SPECIES[kind], known = seen.includes(kind), mine = caught.includes(kind);
    const where = MAP_ORDER.filter((id) => MAPS[id].wild.some((w) => w[0] === kind)).map(placeName);
    const note2 = mine ? s.about : !known ? 'Not met yet' : where.length ? `Lives in ${inWords(where)}` : s.from ? `${SPECIES[s.from].name} grows into it` : 'Good luck.';
    return el('li', mine ? 'mine' : known ? 'known' : '', known ? picture(kind, !mine) : el('div', 'wc-unknown', '?'), el('h3', '', known ? s.name : `No. ${i + 1}`), known ? chip(s.el) : null, el('p', '', note2));
  }));
}
function drawElements() {
  $('elements').replaceChildren(...Object.entries(ELEMENTS).map(([id, e]) => {
    const good = Object.entries(e.why).map(([k, why]) => el('p', '', 'Beats ', chip(k), `: ${why}`));
    const bad = Object.keys(ELEMENTS).filter((k) => ELEMENTS[k].why[id]);
    const node = el('li', '', el('h3', '', e.name), ...good, el('p', 'weak', 'Loses to ', ...bad.map(chip)), el('p', 'clean', `Typed cleanly, ${e.heavy} ${e.clean}.`));
    node.style.setProperty('--el', e.colour);
    return node;
  }));
}

// ---------------------------------------------------------------- typing

const MARK = '\u200b'; // keeps a phone's Backspace noticeable in an empty box
let seen = '';
function clearBox() { seen = ''; typed.value = MARK; }

function focusGame(asked = false) {
  // a phone only opens its keyboard from a tap, and only battles need it
  if (touch.matches && !(asked && mode === 'fight')) {
    if (mode !== 'fight') typed.blur();
    drawResume();
    return;
  }
  if (!asked && !started && document.activeElement !== typed) return;
  if (document.activeElement !== typed) typed.focus({ preventScroll: true });
  drawResume();
}
let started = false; // nothing grabs the keyboard until the player has done something

/** A battle waits while the keys go somewhere else: another part of the page, another tab or another window. */
const waitingForKeys = () => mode === 'fight' && !advance && !(document.activeElement === typed && document.hasFocus());
function drawResume() {
  $('resume').hidden = !waitingForKeys();
  $('resume').textContent = touch.matches ? 'Tap to battle' : 'Click to carry on';
}
$('resume').addEventListener('click', () => { focusGame(true); if (narrow.matches) setTimeout(() => game.scrollIntoView({ block: 'start' }), 350); });
typed.addEventListener('focus', () => { clearBox(); drawResume(); });
typed.addEventListener('blur', () => { held.clear(); setTimeout(drawResume); });

const plain = (text) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replaceAll('\u00a0', ' ').replaceAll(MARK, '');
typed.addEventListener('input', (e) => {
  if (e.isComposing && /[´`¨ˆ˜^]$/.test(typed.value)) return;
  if (!current) return clearBox();
  const value = plain(typed.value);
  if (!value && !seen) release(); // Backspace in an empty box
  let at = 0;
  while (at < seen.length && seen[at] === value[at]) at++;
  const now = e.timeStamp || performance.now();
  for (const c of value.slice(at)) {
    press(c, now);
    if (!current) return clearBox();
  }
  seen = value;
  if (!typed.value.startsWith(MARK) || seen.length > 60) clearBox();
});
for (const type of ['paste', 'drop']) typed.addEventListener(type, (e) => e.preventDefault());

function press(char, now) {
  const was = current;
  // the tail of the last word can run on into a new one; that isn't a mistake
  if (performance.now() - was.since < 300 && !was.typer.pos && was.typer.targets.every((t) => t.text[0] !== char)) return;
  const what = typeChar(was.typer, char, now);
  if (what === 'ignored') return;
  if (what === 'slip') { sounds.slip(); was.slip?.(); } else sounds.key();
  was.rows ? drawRows() : was.draw();
  if (what === 'done') was.onDone();
}
function release() { if (current?.rows && letGo(current.typer)) drawRows(); }

const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const held = new Set();
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  const on = e.target;
  if (on !== typed && on !== document.body) return; // a button or link has the keys
  const wanted = e.key.length === 1 || e.key === 'Enter' || (mode !== 'title' && DIRS[e.code]);
  if (on !== typed) {
    if (!wanted || (e.key === ' ' && !started)) return; // until then Space still scrolls the page
    started = true;
    typed.focus({ preventScroll: mode !== 'title' });
  }
  if (advance) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) goOn(); }
  } else if (mode === 'map' && DIRS[e.code]) {
    e.preventDefault();
    me.path = [];
    held.delete(DIRS[e.code]);
    held.add(DIRS[e.code]);
    if (!e.repeat) me.pressed = DIRS[e.code];
  } else if (mode === 'map' && e.key === 'Enter') {
    e.preventDefault();
    if (!e.repeat && performance.now() - backAt > 500) teamMenu(); // not the last of a run of Enters
  } else if (e.key === 'Escape' || (e.key === 'Backspace' && current?.rows)) {
    release();
  } else if (/^Arrow|^Enter$/.test(e.key) || (e.repeat && e.key.length === 1)) e.preventDefault();
}, true);
addEventListener('keyup', (e) => { held.delete(DIRS[e.code]); });

/** Wait for a phrase to be typed. `time` in seconds puts it against the clock, and `slipCost` takes some off for each slip. */
function phrase(text, { time = 0, slipCost = 0, heading }) {
  return new Promise((done) => {
    const typer = makeTyper([{ id: 'phrase', text }]);
    const node = el('div', 'rpg-text'), left = el('i'), clock = el('div', 'rpg-time', left);
    show(el('div', 'rpg-defend', el('p', 'rpg-quiet', heading), node, time ? clock : null));
    const finish = () => { current = null; clearBox(); done(typer); };
    current = {
      typer, since: performance.now(), spent: 0, onDone: finish,
      slip() { this.spent += slipCost; },
      draw() { drawPhrase(node, text, typer); },
      tick(dt) {
        if (!time || waitingForKeys()) return;
        this.spent += dt;
        const share = Math.max(0, 1 - this.spent / time);
        left.style.transform = `scaleX(${share})`;
        clock.classList.toggle('low', share < 0.3);
        if (!share) finish();
      },
    };
    current.draw();
    announce(`${heading} Type: ${text}`);
    clearBox();
    focusGame();
  });
}

/** Keep the figures from a phrase typed in earnest. */
function tallyUp(typer) {
  const { tally } = G, text = typer.locked?.text ?? '';
  if (!text || !typer.strokes.length) return;
  tally.right += typer.pos;
  tally.slips += typer.slips;
  keyStats = load(STORE.keys, keyStats); // the typing test may be open in another tab
  recordKeys(keyStats, typer.strokes);
  store(STORE.keys, keyStats);
  G.clean = typer.done && !typer.slips ? G.clean + 1 : 0;
  tally.best = Math.max(tally.best, G.clean);
  if (!typer.done) return;
  G.pace = settlePace(G.pace, typer, tally.phrases++);
  tally.words += text.split(' ').length;
  tally.chars += text.length - 1;
  tally.ms += typer.ms;
}

// ---------------------------------------------------------------- battles

let fight = null; // { mine, foe, trainer, left, theme, how each side is drawn }
const common = rowWords(WIDE, null, { min: 4, max: 7 });
/** Each kind has a call of its own, higher for the young ones. */
function cry(kind) {
  const n = DEX.indexOf(kind), base = SPECIES[kind].stage === 2 ? 170 : 300;
  tune([0, 1, 2].map((i) => base * 2 ** (((n * (i + 3) * 5) % 13) / 12)), 0.07, { type: n % 2 ? 'square' : 'sawtooth', volume: 0.035 });
}
const act = (side, pose, ms) => { fight[`${side}Pose`] = { pose, at: performance.now(), ms }; return wait(ms); };
const other = (side) => (side === 'mine' ? 'foe' : 'mine');

function myMoves() {
  const { mine, foe } = fight, wild = !fight.trainer;
  const small = [];
  if (wild) small.push({ id: 'catch', name: 'Catch', word: 'catch', about: G.blanks ? `${catchOdds(catchSlack(foe))}, ${G.blanks} left` : 'No blanks', off: !G.blanks });
  if (alive().length > 1) small.push({ id: 'swap', name: 'Swap', word: 'swap', about: '' });
  if (G.snacks && mine.mon.hp < monStats(mine.mon).maxHp) small.push({ id: 'eat', name: 'Snack', word: 'eat', about: `${G.snacks} left` });
  if (wild) small.push({ id: 'run', name: 'Flee', word: 'run', about: '' });
  let firsts = small.map((s) => s.word[0]).join('');
  const letters = weakLetters(keyStats, 5);
  const options = movesOf(mine.mon).map((move) => {
    // support moves are practice: words full of the player's weakest letters
    let words = move.does ? weakWords(WIDE, letters.length ? letters : [...'qzpbx'], move.words, { not: firsts }) : [];
    if (words.length < move.words) words = moveWords(move.el ?? SPECIES[mine.mon.kind].el, move.words, common, { not: firsts });
    firsts += words[0][0];
    const about = document.createDocumentFragment();
    const good = move.el ? matchup(move.el, SPECIES[foe.mon.kind].el) : 1;
    if (good !== 1) about.append(el('b', good > 1 ? 'wc-strong' : 'wc-weak', good > 1 ? 'Strong ' : 'Weak '));
    if (move.el) about.append(chip(move.el)); else about.append(el('span', '', el('span', 'long', `${move.about[0].toUpperCase()}${move.about.slice(1)} `)));
    about.append(el('b', 'wc-cost', move.cost > 0 ? ` −${move.cost}` : ` +${-move.cost}`));
    return { id: move.id, name: move.name, word: words.join(' '), about, off: move.cost > mine.charge, move };
  });
  return { options, small };
}

/** Show what a move did. */
async function showMove(side, move, out, typer) {
  const them = other(side), user = fight[side], hurt = fight[them];
  if (move.power) {
    act(side, 'strike', 340);
    await wait(150);
    fight.fx = { el: move.el, side: them, at: performance.now(), big: move.id === 'heavy' };
    act(them, 'hurt', 320);
    if (out.match > 1) sounds.crit(); else if (side === 'mine') sounds.hit(); else sounds.hurt();
    pop(String(out.damage), them, `${out.match > 1 ? 'crit' : ''} ${side === 'foe' && out.match <= 1 ? 'bad' : ''}`);
    const word = out.match > 1 ? 'Strong hit' : out.match < 1 ? 'Weak hit' : side === 'mine' ? (typer.slips ? `${typer.slips} ${typer.slips === 1 ? 'slip' : 'slips'}` : 'Clean') : '';
    if (word) pop(word, them, 'small');
    drawPlates();
    await wait(430);
    if (out.extra && hurt.mon.hp > 0) {
      const say = { fire: [them, 'Burning'], frost: [them, 'Slowed'], leaf: [side, `+${out.heal}`], spark: [them, 'Open'], water: [them, 'Soaked'], stone: [side, 'Hard'], plain: [side, 'Charged'] }[out.extra];
      if (say[1] !== '+0') { pop(say[1], say[0], `small ${say[0] === 'mine' ? (side === 'mine' ? 'good' : 'bad') : ''}`); await wait(300); }
    }
  } else {
    fight.fx = { el: SPECIES[user.mon.kind].el, side, at: performance.now(), big: false };
    if (out.heal) { sounds.heal(); pop(`+${out.heal}`, side, 'good'); } else { sounds.block(); pop({ shell: 'Shell up', rouse: 'Roused', mend: 'Mended' }[move.does], side, 'good small'); }
    drawPlates();
    await wait(520);
  }
}
async function afterTurn(side) {
  const bite = burnBite(fight[side]);
  if (bite) {
    fight.fx = { el: 'fire', side, at: performance.now(), big: false };
    pop(`-${bite}`, side, 'bad small');
    drawPlates();
    await wait(380);
  }
}

async function myTurn() {
  const { mine, foe } = fight;
  const { options, small } = myMoves();
  const typer = await typeOne([], options, small);
  const { id } = typer.locked;
  if (id === 'run') return 'fled';
  if (id === 'catch') return throwBlank();
  if (id === 'swap') return swapIn(false);
  if (id === 'eat') {
    feed(mine.mon);
    sounds.heal();
    pop('Yum', 'mine', 'good');
    spendTurn(mine);
    drawPlates();
    await wait(450);
    return null;
  }
  const { move } = options.find((o) => o.id === id);
  const force = attackForce(typer, G.pace);
  tallyUp(typer);
  const out = useMove(mine, foe, move, { force, clean: !typer.slips });
  await showMove('mine', move, out, typer);
  await afterTurn('mine');
  return null;
}

async function foeTurn() {
  const { mine, foe, skill } = fight;
  const move = foeMove(foe, mine, { wits: skill.wits });
  let taken = 1, clean = true;
  if (move.power) {
    const text = moveWords(move.el, move.words, common).join(' ');
    const typer = await phrase(text, { time: timeFor(text, G.pace, skill.slack), heading: `${nameOf(foe.mon)} uses ${move.name}. Type to brace!` });
    taken = braceShare(typer);
    clean = !(typer.done && !typer.slips); // a clean brace also shrugs off the element's extra
    tallyUp(typer);
    if (!clean) pop('Braced', 'mine', 'good small');
  } else {
    show(el('div', 'rpg-defend', el('p', '', `${nameOf(foe.mon)} uses ${move.name}.`)));
    await wait(350);
  }
  const out = useMove(foe, mine, move, { force: skill.force, clean, taken });
  await showMove('foe', move, out);
  await afterTurn('foe');
  return null;
}

/** Pick who fights next. `forced` when the last one is out; otherwise it takes a turn, and can be called off. */
async function swapIn(forced) {
  const rest = alive().filter((m) => m !== fight.mine.mon);
  let next = rest[0];
  if (!forced || rest.length > 1) {
    const id = await choose([el('p', '', forced ? 'Who’s next?' : 'Swap to whom? It takes your turn.')], [...monRows(rest, 'b'), ...(forced ? [] : [{ id: 'back', name: 'Nobody', word: 'back', about: '' }])]);
    if (id === 'back') return null;
    next = rest[id];
  }
  await act('mine', 'leave', 220);
  fight.mine = fighter(next, forced ? fight.foe.clock - 1 : fight.mine.clock);
  if (!fight.used.includes(next)) fight.used.push(next);
  act('mine', 'arrive', 260);
  cry(next.kind);
  drawPlates();
  await wait(420);
  return null;
}

function feed(mon) {
  G.snacks--;
  const { maxHp } = monStats(mon);
  mon.hp = Math.min(maxHp, mon.hp + Math.round(maxHp * SNACK_HEALS));
}

async function throwBlank() {
  const { foe, mine } = fight;
  G.blanks--;
  spendTurn(mine);
  const slack = catchSlack(foe);
  note(300, 0, 0.3, { type: 'triangle', volume: 0.1, to: 900 });
  fight.cap = { at: performance.now(), lit: 0, landed: false };
  await wait(420);
  fight.cap.landed = true;
  fight.cap.at = performance.now();
  sounds.block();
  const words = someWords(rowWords(WIDE, null, { min: 5, max: 7 }), CATCH_WORDS);
  for (const [i, word] of words.entries()) {
    const typer = await phrase(word, { time: catchTime(word, G.pace, slack), slipCost: SLIP_COST, heading: `Hold the cap down! Click ${i + 1} of ${CATCH_WORDS}` });
    tallyUp(typer);
    if (!typer.done) {
      fight.cap = null;
      fight.fx = { el: 'plain', side: 'foe', at: performance.now(), big: true };
      sounds.hurt();
      pop('Broke out', 'foe', 'small');
      act('foe', 'arrive', 260);
      show(el('p', '', slack < 1.1 ? 'Out it pops! Tire it out first and you’ll get longer to type.' : 'So close! It popped out at the last second.'));
      drawPlates();
      await wait(900);
      return null;
    }
    fight.cap.lit = i + 1;
    fight.cap.at = performance.now();
    note(520 + i * 180, 0, 0.12, { type: 'triangle', volume: 0.12 });
    await wait(330);
  }
  return 'caught';
}

const levelNews = (mon, was) => [
  ...(was < SUPPORT_LEVEL && mon.level >= SUPPORT_LEVEL ? [`It learnt ${SUPPORT[SPECIES[mon.kind].support].name}, which ${SUPPORT[SPECIES[mon.kind].support].about}.`] : []),
  ...(was < COVER_LEVEL && mon.level >= COVER_LEVEL ? [`It learnt ${element(SPECIES[mon.kind].cover).cover}, a ${element(SPECIES[mon.kind].cover).name} move.`] : []),
];
/** Experience for beating or catching `foe`: all of it to whoever fought, half to the rest of the team. */
function share(foe, part = 1) {
  const news = [];
  for (const mon of alive()) {
    const was = mon.level, ups = gainXp(mon, xpFrom(foe, mon.level, part * (fight.used.includes(mon) ? 1 : 0.5)));
    if (ups) fight.grew.add(mon);
    if (ups) news.push([`${nameOf(mon)} is now level ${mon.level}.`, ...levelNews(mon, was)].join(' '));
  }
  if (news.length) sounds.level();
  return news;
}

/**
 * A whole battle against `foes`, a list of monsters met one after another. Resolves 'won', 'lost',
 * 'fled' or 'caught'.
 */
async function battle(foes, { trainer = null, rank = 'wild' } = {}) {
  const { tally } = G;
  mode = 'fight';
  held.clear();
  me.path = [];
  sounds.meet();
  show(el('p', '', trainer ? `${trainer.name} wants to battle!` : 'Something moves in the grass…'));
  await fade(true);
  const lead = alive()[0];
  const mine = fighter(lead), foe = fighter(foes[0], 0.001);
  fight = { mine, foe, trainer, left: foes.length - 1, theme: MAPS[G.map].theme, skill: SKILL[rank], used: [lead], grew: new Set(), minePose: null, foePose: null, fx: null, cap: null };
  const before = { chars: tally.chars, ms: tally.ms, right: tally.right, slips: tally.slips };
  let coins = 0;
  see(foe.mon.kind);
  game.classList.add('fight');
  document.body.classList.add('rpg-fighting');
  size();
  drawPlates();
  await fade(false);
  cry(foe.mon.kind);
  if (trainer) await talk(trainer.name, [...trainer.before, `${trainer.name} has ${foes.length === 1 ? 'one monster' : `${foes.length} monsters`}. ${nameOf(foe.mon)}, level ${foe.mon.level}, is up first.`]);
  else await talk(null, [`A wild ${nameOf(foe.mon)}! ${G.caught.includes(foe.mon.kind) ? '' : 'You haven’t caught one of these.'}`]);
  if (narrow.matches) game.scrollIntoView({ block: 'start' });

  let end = null;
  while (!end) {
    end = nextToAct(fight.mine, fight.foe) === fight.mine ? await myTurn() : await foeTurn();
    if (end) break;
    drawPlates();
    if (fight.foe.mon.hp <= 0) {
      const beaten = fight.foe.mon;
      act('foe', 'gone', 500);
      sounds.win();
      await wait(520);
      coins += coinsFrom(beaten, trainer);
      const news = share(beaten);
      drawPlates();
      const next = foes[foes.indexOf(beaten) + 1];
      if (news.length || next) await talk(null, [...news, ...(next ? [`${trainer.name} sends out ${nameOf(next)}, level ${next.level}.`] : [])]);
      if (next) {
        fight.left--;
        fight.foe = fighter(next, fight.mine.clock - 0.98);
        see(next.kind);
        act('foe', 'arrive', 260);
        cry(next.kind);
        drawPlates();
        await wait(300);
      } else end = 'won';
    }
    if (fight.mine.mon.hp <= 0) {
      const out = fight.mine.mon;
      act('mine', 'gone', 500);
      sounds.lose();
      await wait(520);
      if (end === 'won') { if (!alive().length) out.hp = 1; } // both down at once: yours gets up again, just
      else if (!alive().length) end = 'lost';
      else { await talk(null, [`${nameOf(out)} is worn out.`]); await swapIn(true); }
    }
  }

  current = null;
  const speed = (tally.chars - before.chars) / 5 / ((tally.ms - before.ms) / 60000) || 0;
  const right = tally.right - before.right, slips = tally.slips - before.slips;
  const report = right ? ` You typed at ${Math.round(speed)} wpm with ${Math.round((100 * right) / Math.max(1, right + slips))}% accuracy.` : '';
  if (end === 'won') {
    tally.battles++;
    G.coins += coins;
    if (trainer) await talk(trainer.name, trainer.after);
    await talk('Victory', [`${coins} coins.${report}`]);
  } else if (end === 'caught') await welcome(fight.foe.mon);
  else if (end === 'lost') await talk('All worn out', ['Your whole team needs a lie down. You carry them back to Baseplate, two under each arm.']);
  await growUps();
  await fade(true);
  fight = null;
  game.classList.remove('fight');
  document.body.classList.remove('rpg-fighting');
  size();
  return end;
}

async function welcome(mon) {
  const fresh = !G.caught.includes(mon.kind);
  own(mon.kind);
  tune([523, 659, 784, 1047, 784, 1047], 0.09, { volume: 0.05 });
  const news = share(mon, 0.6);
  drawPlates();
  const full = G.team.length >= TEAM_SIZE;
  (full ? G.rack : G.team).push(mon);
  if (full) mon.hp = monStats(mon).maxHp;
  await talk('Caught', [`${nameOf(mon)}, level ${mon.level}, is yours.${fresh ? ` ${SPECIES[mon.kind].about}` : ''}`,
    full ? 'Your team is full, so it goes on the rack. Swap it in at any hot-swap shrine.' : 'It joins your team.', ...news]);
}

/** Anyone who gained a level and is old enough grows up once the battle is over. */
async function growUps() {
  for (const mon of alive().filter((m) => fight.grew.has(m))) {
    const into = readyToGrow(mon);
    if (!into) continue;
    const was = nameOf(mon);
    if (fight.mine.mon !== mon) { fight.mine = fighter(mon); act('mine', 'arrive', 260); drawPlates(); await wait(300); }
    await talk(null, [`${was} is growing…`]);
    fight.growing = { from: mon.kind, into, at: performance.now(), ms: still.matches ? 300 : 1900 };
    if (!still.matches) tune([262, 330, 392, 330, 392, 523, 392, 523, 659, 523, 659, 784], 0.15, { type: 'triangle', volume: 0.09 });
    await wait(fight.growing.ms);
    fight.growing = null;
    grow(mon);
    own(mon.kind);
    cry(mon.kind);
    drawPlates();
    await talk(null, [`${was} grew into ${nameOf(mon)}! ${SPECIES[mon.kind].about}`]);
  }
}

// ---------------------------------------------------------------- the map

const me = { x: 0, y: 0, dir: 'down', from: null, t: 0, steps: 0, path: [], pressed: null, quiet: 0 };
let world = null; // the current map: its things and painted ground
const STEP_MS = 150;

function fade(on) {
  $('fade').classList.toggle('on', on);
  return wait(still.matches ? 0 : 210);
}

const beatenHere = (id) => G.beaten.includes(`${G.map}:${id}`);
function enter(id, at) {
  G.map = id;
  if (!G.visited.includes(id)) G.visited.push(id);
  const map = MAPS[id];
  const list = things(map).filter((t) => !(t.id === 'B' && beatenHere('B')));
  if (id === 'hall' && G.champion && !G.legend) list.push({ type: 'legend', x: 28, y: 6 });
  let house = 0;
  const upright = [], grass = [];
  map.tiles.forEach((row, y) => [...row].forEach((c, x) => {
    if ('T^OSH$'.includes(c)) upright.push({ c, x, y, sort: y + (c === 'H' ? 2 : 0), house: c === 'H' ? house++ : 0, id: c === '$' ? list.find((t) => t.type === 'chest' && t.x === x && t.y === y).id : null });
    if (c === '"') grass.push({ x, y, n: (x * 7 + y * 13) % 4 });
  }));
  const tile = (x, y) => tileAt(map, x, y);
  // somebody standing on the path has path under their feet
  const isPath = (x, y) => '=@%<>'.includes(tile(x, y));
  const floor = (x, y) => (/[B1-9]/.test(tile(x, y)) && isPath(x - 1, y) && isPath(x + 1, y) ? '=' : tile(x, y));
  world = { id, map, list, upright, grass, tile, ground: [groundArt(map, floor, 0), groundArt(map, floor, 1)] };
  const [x, y] = Array.isArray(at) ? at : findTile(map, at) ?? findTile(map, '@');
  Object.assign(me, { x, y, from: null, t: 0, path: [], pressed: null, quiet: 3 });
  mode = 'map';
  drawMapPanel();
  drawPlates();
  announce(`${map.name}. ${objective()}`);
  save();
}
async function go(id, at) {
  mode = 'busy';
  held.clear();
  await fade(true);
  enter(id, at);
  await fade(false);
}
let backAt = 0;
function backToMap() {
  mode = 'map';
  backAt = performance.now();
  drawMapPanel();
  drawPlates();
  save();
  focusGame();
  if (narrow.matches && game.getBoundingClientRect().top < 58) game.scrollIntoView({ block: 'start' }); // out from under the site's bar
}

const thingAt = (x, y) => world.list.find((t) => t.x === x && t.y === y);
const open = (x, y) => {
  const [w, h] = mapSize(world.map);
  if (x < 0 || y < 0 || x >= w || y >= h) return false;
  const c = world.tile(x, y);
  return !SOLID.has(c) || (c === 'B' && beatenHere('B'));
};

function tryStep(dir) {
  me.dir = dir;
  const [dx, dy] = STEP[dir], x = me.x + dx, y = me.y + dy;
  const thing = thingAt(x, y);
  if (thing) { use(thing); return; }
  if (!open(x, y)) { me.path = []; return; }
  Object.assign(me, { from: [me.x, me.y], x, y, t: 0 });
}

function arrive() {
  const c = world.tile(me.x, me.y);
  if (c === '>' && world.map.east) return void go(world.map.east, '@');
  if (c === '<' && world.map.west) return void go(world.map.west, '%');
  if (c !== '"') return;
  if (me.quiet > 0) me.quiet--;
  else if (Math.random() < 0.15) meetWild(wildOne(world.map));
}

/** After any battle: back to the map, or to town if it was lost. */
async function settle(end) {
  if (end === 'lost') { healAll(); enter('town', '@'); }
  me.quiet = 4;
  backToMap();
  await fade(false);
}
async function meetWild({ kind, level }) {
  await settle(await battle([makeMon(kind, level)]));
}
async function meetTrainer(who) {
  const mineGrown = SPECIES[beats(G.starter)].into;
  const team = typeof who.team === 'string' ? rivalTeam(G.map, beats(G.starter), mineGrown) : who.team;
  const champion = who.team === 'champion';
  const end = await battle(team.map(([kind, level]) => makeMon(kind, level)), { trainer: who, rank: champion ? 'champion' : who.id === 'B' ? 'keeper' : 'trainer' });
  if (end !== 'won') return settle(end);
  G.beaten.push(`${G.map}:${who.id}`);
  if (who.id === 'B') {
    G.badges.push(MAPS[G.map].badge);
    G.blanks = Math.min(MOST.blanks, G.blanks + 4);
    healAll();
    world.list = world.list.filter((t) => t !== who);
  }
  if (champion) { G.champion = true; healAll(); enter('hall', [me.x, me.y]); me.dir = 'right'; }
  await settle(end);
  if (who.id === 'B') {
    sounds.level();
    const next = MAPS[world.map.east];
    await talk(`The ${ELEMENTS[MAPS[G.map].badge].name} legend`, [`That’s ${G.badges.length} of 6. ${who.name} hands you four blank caps, sees to your team, and steps aside.${next ? ` The road to ${placeName(world.map.east)} is open.` : ' Only the champion is left.'}`]);
    backToMap();
  }
  if (champion) {
    const t = G.tally;
    await talk('The champion', [
      'Somewhere above you a very old speaker plays a very short fanfare. Tab claps, slowly at first, then properly.',
      `It took you ${duration(t.seconds)} and ${t.words.toLocaleString('en-AU')} words, at ${Math.round(t.chars / 5 / (t.ms / 60000) || 0)} wpm and ${((100 * t.right) / Math.max(1, t.right + t.slips)).toFixed(1)}% accuracy. You’ve caught ${G.caught.length} of ${DEX.length}.`,
      'Then the floor shakes. Tab points behind you. “Has that always been there?”',
    ]);
    backToMap();
  }
}

async function use(thing) {
  held.clear();
  me.path = [];
  mode = 'busy';
  if (thing.type === 'shrine') { if (await shrine()) return; }
  else if (thing.type === 'chest') await openChest(thing);
  else if (thing.type === 'legend') {
    const end = await battle([makeMon(LEGEND.kind, LEGEND.level)], { rank: 'keeper' });
    if (end === 'caught') { G.legend = true; world.list = world.list.filter((t) => t !== thing); }
    return settle(end);
  } else if (thing.type === 'trainer') {
    if (!beatenHere(thing.id)) return meetTrainer(thing);
    await talk(thing.name, thing.after);
  } else {
    await talk(thing.name, thing.does === 'kit' ? kitSays() : thing.talk(G));
    if (thing.does === 'shop') await shop();
  }
  backToMap();
}
function kitSays() {
  const left = DEX.length - G.caught.length;
  if (G.champion) return [left ? `Champion! I always said so. ${left} still to catch, mind.` : 'Every last one of them. I’m going to need a bigger rack.'];
  return [
    G.badges.length ? `${G.badges.length} of 6 legends. Your team’s looking ${G.badges.length > 3 ? 'frightening' : 'sturdy'}.` : 'Six keepers, each with a legend. Win them all and the champion has to answer the door.',
    G.caught.length < 4 ? 'A team is four. Catch a few different elements, so there’s always someone who likes the match.' : `You’ve caught ${G.caught.length} kinds. I had all ${DEX.length} at your age. Well, nearly.`,
  ];
}

async function openChest({ id }) {
  const key = `${G.map}${id}`;
  if (G.opened.includes(key)) return talk('Chest', ['Empty. You already had everything in here.']);
  const typer = await phrase(CHESTS[G.map][id], { heading: 'It has a word lock. Type it without a slip for everything inside.' });
  const rich = 12 + MAP_ORDER.indexOf(G.map) * 10;
  const coins = typer.slips ? Math.round(rich / 2) : rich, blanks = typer.slips ? 1 : 3, snack = !typer.slips && G.snacks < MOST.snacks;
  G.coins += coins;
  G.blanks = Math.min(MOST.blanks, G.blanks + blanks);
  if (snack) G.snacks++;
  G.opened.push(key);
  sounds.coin();
  await talk('Chest', [typer.slips ? `The lock jams halfway. You fish out ${coins} coins and a blank cap.` : `It springs open: ${coins} coins, ${blanks} blank caps${snack ? ' and a snack' : ''}.`]);
}

async function shop() {
  while (true) {
    const item = (id, name, word, about) => ({ id, name, word, about: G[id] >= MOST[id] ? 'Your bag is full' : `${about}. ${PRICES[id]} coins`, off: G[id] >= MOST[id] || G.coins < PRICES[id] });
    const id = await choose([el('div', 'rpg-who', `Molly’s bench: ${G.coins} coins, ${G.blanks} blanks, ${G.snacks} snacks`)], [
      item('blanks', 'Blank cap', 'blank', 'Catches one monster'), item('snacks', 'Snack', 'snack', 'Heals over half, any time'), { id: 'done', name: 'Leave', word: 'done', about: '' }]);
    if (id === 'done') return;
    G.coins -= PRICES[id];
    G[id]++;
  }
}

/** Heals everyone; also where the team is changed and where you can travel from. Resolves true if you left. */
async function shrine() {
  healAll();
  sounds.heal();
  await talk('Hot-swap shrine', ['Fresh switches all round. Your whole team is back to full health.']);
  while (G.rack.length || G.visited.length > 1) {
    const id = await choose([el('div', 'rpg-who', 'Hot-swap shrine')], [
      ...(G.rack.length ? [{ id: 'rack', name: 'Rack', word: 'rack', about: `Change your team. ${G.rack.length} waiting` }] : []),
      ...(G.visited.length > 1 ? [{ id: 'travel', name: 'Travel', word: 'travel', about: 'To any shrine you’ve reached' }] : []),
      { id: 'done', name: 'Leave', word: 'done', about: '' }]);
    if (id === 'done') return false;
    if (id === 'rack') await rack();
    else {
      const to = await choose([el('div', 'rpg-who', 'Where to?')], [
        ...G.visited.filter((m) => m !== G.map).map((m) => ({ id: m, name: MAPS[m].name.replace(/^The /, ''), word: m, about: MAPS[m].badge ? (G.badges.includes(MAPS[m].badge) ? 'Legend won' : `Level ${Math.min(...MAPS[m].wild.map((w) => w[2]))} and up`) : 'Home' })),
        { id: 'stay', name: 'Nowhere', word: 'stay', about: '' }]);
      if (to === 'stay') continue;
      mode = 'busy';
      const [sx, sy] = findTile(MAPS[to], 'S');
      await go(to, [sx, sy + 1]);
      backToMap();
      return true;
    }
  }
  return false;
}
const PAGE = 8;
async function rack() {
  let page = 0;
  while (G.rack.length) {
    const pages = Math.ceil(G.rack.length / PAGE);
    page %= pages;
    const shown = G.rack.slice(page * PAGE, (page + 1) * PAGE);
    const id = await choose([el('div', 'rpg-who', `Take who off the rack?${pages > 1 ? ` ${page + 1} of ${pages}` : ''}`)], [
      ...monRows(shown, 'dx'), ...(pages > 1 ? [{ id: 'more', name: 'More', word: 'xtra', about: '' }] : []), { id: 'done', name: 'Done', word: 'done', about: '' }]);
    if (id === 'done') return;
    if (id === 'more') { page++; continue; }
    const mon = shown[id];
    if (G.team.length >= TEAM_SIZE) {
      const out = await choose([el('div', 'rpg-who', `Who makes room for ${nameOf(mon)}?`)], [...monRows(G.team, 'n'), { id: 'no', name: 'Nobody', word: 'nobody', about: '' }]);
      if (out === 'no') continue;
      G.rack.push(G.team[out]);
      G.team[out] = mon;
    } else G.team.push(mon);
    G.rack.splice(G.rack.indexOf(mon), 1);
    mon.hp = monStats(mon).maxHp;
  }
}

/** Choose who goes first, or give someone a snack. */
async function teamMenu() {
  if (mode !== 'map' || me.from) return;
  mode = 'busy';
  held.clear();
  me.path = [];
  while (true) {
    const hungry = G.snacks > 0 && G.team.some((m) => m.hp < monStats(m).maxHp);
    const id = await choose([el('div', 'rpg-who', 'Your team. Type who goes first')], [
      ...monRows(G.team, 'ed', (mon, i) => ({ name: `${i ? '' : '★ '}${nameOf(mon)}`, about: el('span', '', chip(SPECIES[mon.kind].el), ` Lv ${mon.level}  ${mon.hp > 0 ? `${mon.hp}/${monStats(mon).maxHp}` : 'Out'}  `, el('span', 'long', `${xpFor(mon.level) - mon.xp} XP to go`)) })),
      ...(hungry ? [{ id: 'eat', name: 'Snack', word: 'eat', about: `${G.snacks} left` }] : []), { id: 'done', name: 'Done', word: 'done', about: '' }]);
    if (id === 'done') break;
    if (id === 'eat') {
      const hurt = G.team.filter((m) => m.hp < monStats(m).maxHp);
      const who = await choose([el('div', 'rpg-who', 'Who gets it?')], [...monRows(hurt, 'n'), { id: 'no', name: 'Nobody', word: 'nobody', about: '' }]);
      if (who !== 'no') { feed(hurt[who]); sounds.heal(); }
    } else G.team.unshift(...G.team.splice(id, 1));
  }
  backToMap();
}

function walk(dt) {
  if (me.from) {
    me.t += (dt * 1000) / STEP_MS;
    if (me.t < 1) return;
    me.from = null;
    me.steps++;
    arrive();
    if (mode !== 'map') return;
  }
  const dir = me.pressed ?? [...held].pop(); // a quick tap still counts as one step
  me.pressed = null;
  if (dir) return tryStep(dir);
  const next = me.path.shift();
  if (next) {
    const [dx, dy] = [next[0] - me.x, next[1] - me.y];
    tryStep(dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up');
  }
}

view.addEventListener('pointerdown', (e) => {
  started = true;
  if (advance) return goOn(true);
  if (mode === 'fight') return;
  if (!touch.matches) { e.preventDefault(); focusGame(true); }
  if (mode !== 'map') return;
  const box = view.getBoundingClientRect(), cam = camera();
  const x = Math.floor((((e.clientX - box.left) / box.width) * screen.w + cam.x) / 16), y = Math.floor((((e.clientY - box.top) / box.height) * screen.h + cam.y) / 16);
  const spot = (x2, y2) => open(x2, y2) || thingAt(x2, y2);
  // people and trees stand taller than their tile, so a tap on a head means the tile below
  const to = spot(x, y) ? [x, y] : spot(x, y + 1) ? [x, y + 1] : null;
  if (to) me.path = findPath([me.x, me.y], to, (a, b) => open(a, b) && !thingAt(a, b)) ?? [];
});

// ---------------------------------------------------------------- drawing

const screen = { w: 320, h: 160 };
/** Fit the drawing to the page in whole pixels: fewer, bigger ones in battles and on a phone. */
function size() {
  const across = Math.round(view.clientWidth * devicePixelRatio), down = Math.round(view.clientHeight * devicePixelRatio);
  if (!across || !down) return;
  const k = Math.max(1, Math.round(across / (fight ? (narrow.matches ? 132 : 172) : narrow.matches ? 176 : 320)));
  Object.assign(screen, { w: Math.ceil(across / k), h: Math.ceil(down / k) });
  view.width = across;
  view.height = down;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', size);

function flipped(art, x, y) { ctx.save(); ctx.translate(x + art.width, y); ctx.scale(-1, 1); ctx.drawImage(art, 0, 0); ctx.restore(); }
const place = (o) => { const k = o.from ? Math.min(1, o.t) : 1; return o.from ? [o.from[0] + (o.x - o.from[0]) * k, o.from[1] + (o.y - o.from[1]) * k] : [o.x, o.y]; };
function camera() {
  const [w, h] = mapSize(world.map), [x, y] = place(me);
  const fit = (at, seen2, all) => Math.round(Math.max(0, Math.min(all - seen2, at - seen2 / 2)));
  return { x: fit(x * 16 + 8, screen.w, w * 16), y: fit(y * 16 + 8, screen.h, h * 16) };
}

function drawMap(now) {
  const cam = camera(), slow = Math.floor(now / 600) % 2;
  ctx.drawImage(world.ground[slow], -cam.x, -cam.y);
  const all = [];
  for (const u of world.upright) {
    const art = standing(world.map, u.c, u.x, u.y, { frame: slow, opened: u.c === '$' && G.opened.includes(`${world.id}${u.id}`), house: u.house });
    all.push({ sort: u.sort, art: art[0], x: u.x * 16 + art[1], y: u.y * 16 + art[2] });
  }
  for (const g of world.grass) {
    const here = g.x === me.x && g.y === me.y;
    all.push({ sort: g.y + 0.08, art: grassArt(world.map.theme, g.n, here && me.from ? 1 : 0), x: g.x * 16, y: g.y * 16 });
  }
  for (const t of world.list) {
    if (t.look) { const a = personOrSign(t.look, (Math.floor(now / 700) + t.x) % 2); all.push({ sort: t.y, art: a, x: t.x * 16 - 1, y: t.y * 16 + 15 - a.height, ready: t.type === 'trainer' && !beatenHere(t.id) }); }
    if (t.type === 'legend') { const a = monsterArt(LEGEND.kind, 0.7); all.push({ sort: t.y + 0.1, art: a, x: t.x * 16 + 8 - a.width / 2, y: t.y * 16 + 16 - a.height + slow }); }
  }
  const [mx, my] = place(me);
  const hero = personArt('hero', me.dir, me.from ? (me.steps % 2) * 2 + (me.t > 0.5 ? 1 : 0) : 0);
  all.push({ sort: my + 0.07, art: hero, x: mx * 16 - 1, y: my * 16 + 15 - hero.height });
  all.sort((a, b) => a.sort - b.sort);
  for (const o of all) {
    const x = Math.round(o.x - cam.x), y = Math.round(o.y - cam.y), { width: w, height: h } = o.art;
    if (x > screen.w || y > screen.h || x + w < 0 || y + h < 0) continue;
    ctx.drawImage(o.art, x, y);
    if (o.ready) { // a mark over anyone still up for a battle
      const up = y - 7 - slow;
      ctx.fillStyle = '#1a1423'; ctx.fillRect(x + 7, up - 1, 4, 8);
      ctx.fillStyle = '#f8c93f'; ctx.fillRect(x + 8, up, 2, 3); ctx.fillRect(x + 8, up + 4, 2, 2);
    }
  }
  if (world.map.theme === 'keep') world.map.tiles.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'I') flame(ctx, x * 16 - cam.x, y * 16 - cam.y, now); }));
  drawWeather(now, world.map.theme);
}

/** Snow, embers, or nothing. */
function drawWeather(now, theme) {
  if (still.matches || (theme !== 'snow' && theme !== 'crater')) return;
  const { w, h } = screen, snow = theme === 'snow';
  for (let i = 0; i < w / 9; i++) {
    const a = i * 73.7, fall = (a + (now / 1000) * (8 + (i % 5) * 4)) % h, big = i % 4 ? 1 : 2;
    ctx.fillStyle = snow ? '#ffffff' : ['#f2701d', '#ffb02e'][i % 2];
    if (snow || i % 2) ctx.fillRect(Math.floor((a * 3 + Math.sin(now / 900 + i) * 6 + w) % w), Math.floor(snow ? fall : h - fall), big, big);
  }
}

const SPOT = { mine: 0.23, foe: 0.74 };
function drawFighter(side, now) {
  const { w, h } = screen, calm = still.matches, f = fight[side], p = fight[`${side}Pose`];
  const k = p ? Math.min(1, (now - p.at) / p.ms) : 1, busy = k < 1, ahead = side === 'mine' ? 1 : -1;
  const kind = f.mon.kind, small = SPECIES[kind].stage === 2 && h < 66 ? 0.82 : 1;
  let art = monsterArt(kind, small);
  if (side === 'mine' && fight.growing) {
    const g = fight.growing, t = (now - g.at) / g.ms;
    // flickers between the two outlines, faster and faster
    art = flat(monsterArt(Math.sin(t * t * 60) > 0 || t > 0.94 ? g.into : g.from, small), '#fff6d8');
  }
  let x = Math.round(w * SPOT[side] - art.width / 2), y = h - 5 - art.height + (calm ? 0 : Math.floor(now / 420 + (side === 'foe' ? 1 : 0)) % 2);
  if (['mothyme', 'mothorn', 'squink'].includes(kind)) y -= 4 + (calm ? 0 : Math.round(Math.sin(now / 260) * 2));
  if (busy && !calm) {
    if (p.pose === 'strike') x += Math.round(Math.sin(k * Math.PI) * w * 0.2) * ahead;
    if (p.pose === 'hurt') x += Math.round(Math.sin(k * 20) * 2);
    if (p.pose === 'arrive') y -= Math.round((1 - k) * 20);
  }
  const draw = (a) => (side === 'mine' ? flipped(a, x, y) : ctx.drawImage(a, x, y));
  if (p?.pose === 'gone' || p?.pose === 'leave') { // sinks away from the top down
    const left = Math.round(art.height * (1 - k));
    if (left > 0) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h - 5); ctx.clip(); y += art.height - left; draw(art); ctx.restore(); }
    return;
  }
  draw(art);
  if (busy && p.pose === 'hurt' && k < 0.4 && !calm) draw(flat(art, '#ffffff'));
}
function drawCap(now) {
  const { w, h } = screen, { at, lit, landed } = fight.cap, art = blankArt(lit);
  const k = Math.min(1, (now - at) / 400), x2 = w * SPOT.foe, y2 = h - 6 - art.height;
  if (!landed) {
    drawFighter('foe', now);
    const x = w * 0.3 + (x2 - w * 0.3) * k;
    ctx.drawImage(art, Math.round(x - art.width / 2), Math.round(y2 - Math.sin(k * Math.PI) * h * 0.4));
    return;
  }
  const rock = still.matches ? 0 : lit >= CATCH_WORDS ? 0 : Math.round(Math.sin(now / 90) * 1.6);
  ctx.drawImage(art, Math.round(x2 - art.width / 2) + rock, y2 - (Math.abs(rock) > 1 ? 1 : 0));
}
function drawFight(now) {
  const { w, h } = screen;
  ctx.drawImage(backdrop(fight.theme, w, h), 0, 0);
  drawFighter('mine', now);
  if (fight.cap) drawCap(now); else drawFighter('foe', now);
  if (fight.fx && !still.matches) {
    const { el: e, side, at, big } = fight.fx, k = (now - at) / (big ? 620 : 460);
    if (k >= 0 && k < 1) burst(ctx, e, w * SPOT[side], h * 0.62, k, big);
  }
  drawWeather(now, fight.theme);
}

function drawTitle(now) {
  const { w, h } = screen;
  ctx.drawImage(backdrop('meadow', w, h), 0, 0);
  const step = still.matches ? 0 : Math.floor(now / 500) % 2;
  const stand = (art, x, i, flip) => { const y = h - 6 - art.height + ((step + i) % 2); if (flip) flipped(art, Math.round(x - art.width / 2), y); else ctx.drawImage(art, Math.round(x - art.width / 2), y); };
  const wide = w > 200;
  if (wide) { stand(monsterArt('blizzermine'), w * 0.1, 0, true); stand(monsterArt('wombastion'), w * 0.89, 1); }
  stand(monsterArt('charlamb'), w * (wide ? 0.29 : 0.17), 1, true);
  stand(monsterArt('hippuddle'), w * (wide ? 0.42 : 0.44), 0, true);
  stand(monsterArt('hedgling'), w * (wide ? 0.69 : 0.82), 1);
  const hero = personArt('hero', 'down', step);
  ctx.drawImage(hero, Math.round(w * (wide ? 0.55 : 0.63) - 9), h - 6 - hero.height);
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); // a hidden tab stops the clock
  last = now;
  if (G && mode !== 'title' && document.hasFocus()) G.tally.seconds += dt;
  if (mode === 'map') walk(dt);
  current?.tick?.(dt);
  if (fight) drawFight(performance.now());
  else if (world && mode !== 'title') drawMap(now);
  else drawTitle(now);
}

// ---------------------------------------------------------------- the title

const starterRows = () => STARTERS.map((kind) => ({ id: kind, name: SPECIES[kind].name, word: SPECIES[kind].el, about: SPECIES[kind].about }));
async function title() {
  mode = 'title';
  let saved = loadGame();
  while (true) {
    const id = saved ? await choose([el('p', '', `${saved.badges.length} of 6 legends, ${saved.caught.length} of ${DEX.length} caught, in ${placeName(saved.map)}.`)], [
      { id: 'continue', name: 'Carry on', word: 'continue', about: 'From where you left off' }, { id: 'new', name: 'Start again', word: 'new', about: 'From the very beginning' },
    ]) : await choose([el('p', '', 'Small wild monsters live in the grass around here, and any of them will happily move into a blank keycap. If you can type fast enough to catch it.')], [
      { id: 'begin', name: 'Play', word: 'begin', about: touch.matches ? 'Tap, or type it' : 'Type it, or click' },
    ]);
    started = true;
    if (id === 'continue') { G = saved; break; }
    if (id === 'new') {
      const sure = await choose([el('p', '', 'This clears your saved game, monsters and all, once you choose a partner.')], [{ id: 'sure', name: 'Go ahead', word: 'sure', about: '' }, { id: 'back', name: 'Go back', word: 'back', about: '' }]);
      if (sure === 'back') continue;
    }
    G = newGame(await choose([el('div', 'rpg-who', 'Auntie Kit'), el('p', '', 'Three keycaps on my desk, and somebody’s asleep in each. Type the element you want.')], starterRows()));
    saved = null;
    break;
  }
  const fresh = !saved && G.x == null;
  await fade(true);
  $('title').hidden = true;
  game.classList.remove('intro');
  me.dir = G.dir;
  enter(G.map, fresh || !canStand(G) ? '@' : [G.x, G.y]);
  size();
  await fade(false);
  if (fresh) {
    cry(G.starter);
    await talk('Auntie Kit', [
      `${SPECIES[G.starter].name}! Good choice. You’ll want company, though: take these eight blank caps, and go and look in the tall grass.`,
      'Tire a monster out, then type “catch” and hold the cap down until it clicks three times.',
    ]);
  }
  backToMap();
  game.scrollIntoView({ block: 'nearest' });
}
/** Whether the saved spot can still be stood on. */
const canStand = (g) => { const c = MAPS[g.map].tiles[g.y]?.[g.x]; return Boolean(c) && (!SOLID.has(c) || (c === 'B' && g.beaten.includes(`${g.map}:B`))); };

// where you've walked to since the last save is kept too, when the page is closed or put away
addEventListener('pagehide', () => { if (G && mode === 'map') save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G && mode === 'map') save(); });

let soundOn = load(STORE.sound, true) !== false;
function drawSound() { setSound(soundOn); $('sound').textContent = soundOn ? 'Sound: on' : 'Sound: off'; $('sound').setAttribute('aria-pressed', String(soundOn)); }
$('sound').addEventListener('click', () => { soundOn = !soundOn; store(STORE.sound, soundOn); drawSound(); if (soundOn) sounds.coin(); focusGame(); });
fullScreen($('full'), game, () => { started = true; size(); focusGame(!touch.matches); });

drawSound();
G = loadGame();
drawDeeds();
drawDex();
drawElements();
G = null;
clearBox();
size();
requestAnimationFrame(frame);
title();
document.querySelector('.wrap').classList.remove('filling');
