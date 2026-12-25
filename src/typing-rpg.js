// Legends of Thockmoor, the typing RPG (typing-rpg.html): the title, walking about, talking and
// fighting. Rules are in typing-rpg-lib.js, the world in typing-rpg-world.js, the drawing in
// typing-rpg-art.js. The game is kept in this browser's localStorage.
import { WIDE } from '../data/typing/words.js';
import { fullScreen } from './fullscreen.js';
import { recordKeys } from './typing-lib.js';
import {
  BOOSTS, COFFEE_MOST, COFFEE_PRICE, GEAR, GEAR_TIERS, MOVES, ROWS, WEAPONS, blockResult, blockTime, findPath, gainXp, gearPrice, heroStats, letGo,
  makeFoe, makeTyper, moveResult, newHero, nextPace, pick, rowWords, someWords, typeChar, typerWpm, weakLetters, weakWords, xpFor,
} from './typing-rpg-lib.js';
import { BOSSES, CHEST_LINES, FOES, MAPS, MAP_ORDER, SOLID, findTile, mapSize, things, tileAt } from './typing-rpg-world.js';
import { THEMES, backdrop, boardArt, flame, flat, foeArt, groundArt, heroArt, personArt, personOrSign, standing } from './typing-rpg-art.js';
import { setSound, sounds } from './typing-rpg-sound.js';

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

const STORE = { save: 'mkplanner-typing-rpg', sound: 'mkplanner-typing-rpg-sound', keys: 'mkplanner-typing-keys', results: 'mkplanner-typing-results', settings: 'mkplanner-typing' };
const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };

const newTally = () => ({ words: 0, right: 0, slips: 0, chars: 0, ms: 0, best: 0, foes: 0, seconds: 0 });
const newGame = (weapon) => {
  const hero = newHero(weapon);
  // start from the speed the typing test knows, so the first fights are already fair
  const recent = load(STORE.results, []).filter((r) => r.wpm > 0 && r.mode !== 'flawless').slice(-10);
  if (recent.length) hero.pace = Math.min(200, Math.max(12, recent.reduce((n, r) => n + r.wpm, 0) / recent.length));
  const s = heroStats(hero);
  hero.hp = s.maxHp;
  hero.mp = s.maxMp;
  return { v: 1, hero, map: 'village', x: null, y: null, dir: 'down', beaten: [], opened: [], tally: newTally(), won: false };
};
function loadGame() {
  const s = load(STORE.save, null);
  if (s?.v !== 1 || !MAPS[s.map] || !WEAPONS[s.hero?.weapon] || !Array.isArray(s.beaten) || !Array.isArray(s.opened)) return null;
  const fresh = newGame(s.hero.weapon);
  return { ...fresh, ...s, hero: { ...fresh.hero, ...s.hero }, tally: { ...fresh.tally, ...s.tally } };
}
let G = null; // the game being played
let keyStats = load(STORE.keys, {});

function save() {
  G.x = me.x;
  G.y = me.y;
  G.dir = me.dir;
  $('saved').textContent = store(STORE.save, G) ? 'Saved' : 'This browser won’t save the game';
  drawDeeds();
}

const weak = () => {
  const found = weakLetters(keyStats, 5);
  if (found.length) return found;
  return [...(ROWS[MAPS[G.map].row] ? { home: 'gkjlf', top: 'pyqwu', bottom: 'zxvbm' }[MAPS[G.map].row] : 'qzpbx')];
};
const rowsBack = () => G ? BOSSES.filter(([b, row]) => row && G.beaten.includes(b)).map(([, row]) => row) : [];

// ---------------------------------------------------------------- the window under the picture

let mode = 'title'; // title, map, talk, choose, fight
const announce = (text) => { $('say').textContent = text; };
const show = (...nodes) => panel.replaceChildren(...nodes.filter(Boolean));

/** A phrase with what's typed so far, the next letter lit, and slips in red. */
function drawPhrase(node, text, { pos = 0, marks = [], skipped = false, gone = null, active = true } = {}) {
  node.replaceChildren(...[...text].map((c, i) => {
    const cls = [i < pos ? (marks[i] ? 'slip' : 'right') : '', active && i === pos ? `now${skipped ? ' missed' : ''}` : '', i >= pos && gone?.has(i) && !marks[i] ? 'gone' : ''].filter(Boolean).join(' ');
    return el('span', cls, c);
  }));
}

/** Rows of things to type; clicking one works too. Resolves with its id. */
let current = null; // { typer, rows, finish, ... } while something is waiting to be typed
function choose(intro, options) {
  mode = mode === 'title' ? 'title' : 'choose';
  return new Promise((done) => {
    const on = options.filter((o) => !o.off);
    const typer = makeTyper(on.map((o) => ({ id: o.id, text: o.word })));
    typer.only = false;
    const finish = (id) => { current = null; clearBox(); sounds.coin(); done(id); };
    const rows = options.map((o) => makeRow(o, () => finish(o.id)));
    show(...intro, el('div', 'rpg-rows', ...rows.map((r) => r.node)));
    if (started) panel.scrollIntoView({ block: 'nearest' }); // a long list can run past the bottom of a small window
    current = { typer, rows, since: performance.now(), onDone: () => finish(typer.locked.id) };
    drawRows();
    announce(`${intro.map((n) => n.textContent).join(' ')} Type one of: ${on.map((o) => o.word).join(', ')}.`);
    focusGame();
  });
}
function makeRow({ id, name, word, about, off }, onClick) {
  const text = el('span', 'rpg-text');
  const info = el('span', 'about');
  if (about instanceof Node) info.append(about); else info.textContent = about ?? '';
  const node = el('button', 'rpg-row', el('span', 'name', name), text, info);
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

/** Lines said one at a time; Enter, a click or a tap goes on. */
let advance = null, spokeAt = 0;
async function talk(name, lines) {
  mode = mode === 'fight' ? 'fight' : 'talk';
  held.clear();
  me.path = [];
  for (const line of lines) {
    const next = el('button', 'rpg-next', touch.matches ? 'Tap to go on' : 'Enter to go on');
    next.type = 'button';
    show(name ? el('div', 'rpg-who', name) : null, el('p', '', line), next);
    announce(`${name ? `${name}: ` : ''}${line}`);
    sounds.talk();
    spokeAt = performance.now();
    focusGame();
    await new Promise((done) => { advance = done; });
    advance = null;
  }
}
/** Skip on, unless the player is still typing out the last of a word. */
function goOn(quick = false) {
  if (advance && performance.now() - spokeAt > (quick ? 150 : 450)) advance();
}
panel.addEventListener('click', () => { if (advance) goOn(true); else if (mode === 'fight') focusGame(true); });

/** A map's name as it reads in the middle of a sentence. */
const placeName = (id) => MAPS[id].name.replace(/^The /, 'the ');
const objective = () => {
  const next = BOSSES.find(([b]) => !G.beaten.includes(b));
  if (!next) return 'Thockmoor is safe. Wander as you please.';
  const at = MAP_ORDER.find((id) => MAPS[id].boss === next[0]);
  if (!G.beaten.length && G.map === 'village') return 'Talk to Elder Escher by the Great Board, then take the road east.';
  if (at === G.map) return `Find ${FOES[next[0]].name}. ${next[1] ? `It took the ${next[1] === 'home' ? 'middle' : next[1]} row’s letters.` : 'End this.'}`;
  return `Go ${MAP_ORDER.indexOf(at) > MAP_ORDER.indexOf(G.map) ? 'east' : 'west'}, to ${placeName(at)}.`;
};
function drawMapPanel() {
  const hint = touch.matches ? 'Tap where you want to go, or tap someone to talk.' : 'Arrow keys or WASD to walk, or click. Walk into people, chests and shrines to use them.';
  show(el('div', 'rpg-map', el('div', 'rpg-goal', el('div', 'rpg-who', MAPS[G.map].name), el('p', '', objective()), el('p', 'rpg-quiet', hint)), el('div', 'rpg-status', ...status())));
}

function bar(label, value, most, colour) {
  const fill = el('i');
  fill.style.width = `${Math.max(0, Math.min(100, (100 * value) / most))}%`;
  const row = el('div', 'rpg-bar', label, el('u', '', fill), el('em', '', `${Math.max(0, Math.ceil(value))}/${most}`));
  row.style.setProperty('--c', colour);
  return row;
}
/** How the hero is doing: over the picture in a fight, in the window under it on the map. */
function status() {
  const { hero } = G, s = heroStats(hero);
  return [
    el('div', 'row', el('b', '', `Level ${hero.level}`), hero.clean > 1 ? el('span', 'long', `${hero.clean} clean`) : null),
    bar('HP', hero.hp, s.maxHp, hero.hp < s.maxHp * 0.3 ? 'var(--bad)' : 'var(--hp)'), bar('MP', hero.mp, s.maxMp, 'var(--mp)'),
    el('div', 'extra', el('i', '', `${hero.caps}`), ' caps  ', el('i', '', `${hero.coffee}`), ' coffee', el('span', 'long', '  ', el('i', '', `${xpFor(hero.level) - hero.xp}`), ' XP to go')),
  ];
}
function drawPlates() {
  $('heroPlate').hidden = $('foePlate').hidden = !fight;
  if (!fight) return;
  $('heroPlate').replaceChildren(...status());
  $('foePlate').replaceChildren(el('div', 'row', el('b', '', fight.foe.name), el('span', '', `Lv ${fight.foe.level}`)), bar('HP', fight.foe.hp, fight.foe.maxHp, fight.foe.boss ? 'var(--go)' : 'var(--hp)'));
}

function pop(text, side, cls = '') {
  const node = el('span', `rpg-pop ${cls}`, text);
  node.style.left = side === 'hero' ? '23%' : '74%';
  node.style.top = cls.includes('small') ? '62%' : '42%';
  $('pops').append(node);
  setTimeout(() => node.remove(), 950);
}

const duration = (s) => (s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`);
function drawDeeds() {
  const t = G?.tally;
  $('deeds').hidden = !t?.words;
  if (!t?.words) return;
  $('tiles').replaceChildren(...[
    ['Speed in fights', `${Math.round(t.chars / 5 / (t.ms / 60000) || 0)} wpm`], ['Accuracy', `${((100 * t.right) / (t.right + t.slips)).toFixed(1)}%`],
    ['Best clean streak', String(t.best)], ['Words typed', t.words.toLocaleString('en-AU')], ['Foes beaten', String(t.foes)], ['Time played', duration(t.seconds)],
  ].map(([k, v]) => el('div', '', el('dt', '', k), el('dd', '', v))));
}

// ---------------------------------------------------------------- typing

const MARK = '\u200b'; // keeps a phone's Backspace noticeable in an empty box
let seen = '';
function clearBox() { seen = ''; typed.value = MARK; }

function focusGame(asked = false) {
  // a phone only opens its keyboard from a tap, and only fights need it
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

/** A fight waits while the keys go somewhere else: another part of the page, another tab or another window. */
const waitingForKeys = () => mode === 'fight' && !advance && !(document.activeElement === typed && document.hasFocus());
function drawResume() {
  $('resume').hidden = !waitingForKeys();
  $('resume').textContent = touch.matches ? 'Tap to fight' : 'Click to carry on';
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
  if (what === 'slip') sounds.slip(); else sounds.key();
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
  } else if (e.key === 'Escape' || (e.key === 'Backspace' && current?.rows)) {
    release();
  } else if (/^Arrow|^Enter$/.test(e.key) || (e.repeat && e.key.length === 1)) e.preventDefault();
}, true);
addEventListener('keyup', (e) => { held.delete(DIRS[e.code]); });

/** Wait for a phrase to be typed. `time` in seconds puts it against the clock; `vanish` hides letters. */
function phrase(text, { time = 0, vanish = false, heading, draw = true } = {}) {
  return new Promise((done) => {
    const typer = makeTyper([{ id: 'phrase', text }]);
    const node = el('div', 'rpg-text');
    const left = time ? el('i') : null;
    const clock = time ? el('div', 'rpg-time', left) : null;
    if (draw) show(el('div', 'rpg-defend', el('p', 'rpg-quiet', heading), node, clock));
    const finish = () => { current = null; clearBox(); done(typer); };
    current = {
      typer, since: performance.now(), time, gone: null, vanishAt: vanish ? 0.9 + text.length * 0.045 : Infinity, spent: 0,
      onDone: finish,
      draw() { drawPhrase(node, text, { ...typer, gone: this.gone }); },
      tick(dt) {
        if (!time || waitingForKeys()) return;
        this.spent += dt;
        if (this.spent > this.vanishAt && !this.gone) {
          this.gone = new Set([...text].map((_, i) => i).filter((i) => text[i] !== ' ' && Math.random() < 0.45));
          this.draw();
        }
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
  const { hero, tally } = G;
  const text = typer.locked?.text ?? '';
  if (!text || !typer.strokes.length) return;
  tally.right += typer.pos;
  tally.slips += typer.slips;
  keyStats = load(STORE.keys, keyStats); // the typing test may be open in another tab
  recordKeys(keyStats, typer.strokes);
  store(STORE.keys, keyStats);
  if (!typer.done) return;
  tally.words += text.split(' ').length;
  tally.chars += text.length - 1;
  tally.ms += typer.ms;
  hero.pace = nextPace(hero.pace, typerWpm(typer), text.length);
  hero.clean = typer.slips ? 0 : hero.clean + 1;
  tally.best = Math.max(tally.best, hero.clean);
}

// ---------------------------------------------------------------- fights

let fight = null; // { foe, theme, and how each side is drawn }

const foeWords = (foe) => {
  if (foe.lines) {
    foe.said ??= [];
    const fresh = foe.lines.filter((l) => !foe.said.includes(l));
    const line = pick(fresh.length ? fresh : foe.lines);
    foe.said = [...foe.said, line].slice(-(foe.lines.length - 2));
    return line;
  }
  const [count, min, max] = foe.words;
  return someWords(rowWords(WIDE, MAPS[G.map].row, { min, max }), count).join(' ');
};

function myMoves(foe) {
  const { hero } = G;
  const row = MAPS[G.map].row;
  const pool = rowWords(WIDE, row, { min: 4, max: 6 });
  const letters = weak();
  let firsts = 'cr'; // coffee and run
  const options = [];
  // Focus picks first, as its words have the least choice
  for (const id of ['focus', 'strike', 'thock', 'mend']) {
    const move = MOVES[id];
    const words = id === 'focus' ? weakWords(WIDE, letters, move.words, { not: firsts }) : someWords(pool, move.words, { not: firsts });
    if (!words.length) continue;
    firsts += words[0][0];
    const about = document.createDocumentFragment();
    about.append(el('span', 'long', id === 'focus' ? `${weakLetters(keyStats).length ? 'Your weak keys' : 'Tricky keys'}: ${letters.slice(0, 4).map((l) => l.toUpperCase()).join(' ')}  ` : `${move.about}  `));
    if (move.mp) about.append(el('b', '', move.mp > 0 ? `${move.mp} MP` : `+${-move.mp} MP`));
    options.push({ id, name: move.name, word: words.join(' '), about, off: move.mp > hero.mp });
  }
  options.sort((a, b) => Object.keys(MOVES).indexOf(a.id) - Object.keys(MOVES).indexOf(b.id));
  const small = [];
  if (hero.coffee) small.push({ id: 'coffee', name: 'Drink', word: 'coffee', about: `${hero.coffee} left` });
  if (!foe.boss) small.push({ id: 'run', name: 'Flee', word: 'run away', about: '' });
  return { options, small };
}

function myTurn(foe) {
  return new Promise((done) => {
    const { options, small } = myMoves(foe);
    const typer = makeTyper([...options, ...small].filter((o) => !o.off).map((o) => ({ id: o.id, text: o.word })));
    typer.only = false;
    const rows = options.map((o) => makeRow(o)), extra = small.map((o) => makeRow(o));
    show(el('div', 'rpg-rows', ...rows.map((r) => r.node)), extra.length ? el('div', 'rpg-small', ...extra.map((r) => r.node)) : null);
    current = { typer, rows: [...rows, ...extra], since: performance.now(), onDone() { current = null; clearBox(); done(typer); } };
    drawRows();
    announce(`Your turn. ${[...options, ...small].filter((o) => !o.off).map((o) => `${o.name}: ${o.word}`).join('. ')}`);
    clearBox();
    focusGame();
  });
}

const act = (side, pose, ms) => { fight[side] = { pose, at: performance.now(), ms }; return wait(ms); };

async function heroAct(foe, typer) {
  const { hero } = G;
  const id = typer.locked.id, s = heroStats(hero);
  if (id === 'run') return 'fled';
  if (id === 'coffee') {
    hero.coffee--;
    const drink = Math.round(s.maxHp * 0.45);
    hero.hp = Math.min(s.maxHp, hero.hp + drink);
    hero.mp = Math.min(s.maxMp, hero.mp + 4);
    sounds.heal();
    pop(`+${drink}`, 'hero', 'good');
    drawPlates();
    await wait(450);
    return null;
  }
  const move = MOVES[id];
  const r = moveResult(hero, id, typer, foe);
  tallyUp(typer);
  hero.mp = Math.max(0, Math.min(s.maxMp, hero.mp - move.mp));
  if (r.heal) {
    hero.hp = Math.min(s.maxHp, hero.hp + r.heal);
    sounds.heal();
    pop(`+${r.heal}`, 'hero', 'good');
    drawPlates();
    await wait(450);
    return null;
  }
  const soaked = foe.special === 'mush' && !r.crit;
  const damage = soaked ? Math.max(1, Math.round(r.damage / 2)) : r.damage;
  act('heroPose', 'strike', 320);
  await wait(130);
  foe.hp -= damage;
  act('foePose', 'hurt', 300);
  if (r.crit) sounds.crit(); else sounds.hit();
  pop(String(damage), 'foe', r.crit ? 'crit' : '');
  pop(soaked ? 'Soaked up' : r.crit ? 'Critical' : `${typer.slips} ${typer.slips === 1 ? 'slip' : 'slips'}`, 'foe', 'small');
  if (r.speed >= 1.15) pop('Fast', 'hero', 'small');
  drawPlates();
  await wait(420);
  return foe.hp <= 0 ? 'won' : null;
}

async function foeAct(foe, turn) {
  const { hero } = G;
  const twice = foe.special === 'double' && turn % 3 === 0;
  const vanish = foe.special === 'vanish' && foe.hp < foe.maxHp / 2;
  for (let hit = 0; hit < (twice ? 2 : 1); hit++) {
    const text = foeWords(foe);
    act('foePose', 'ready', 200);
    const heading = vanish ? `${foe.name} strikes. Read it before it fades!` : hit ? 'It springs back! Block again!' : `${foe.name} attacks. Type to block!`;
    const typer = await phrase(text, { time: blockTime(hero, foe, text) + (vanish ? 1 : 0), vanish, heading });
    const damage = blockResult(hero, foe, typer);
    tallyUp(typer);
    if (!typer.done) hero.clean = 0;
    act('foePose', 'strike', 300);
    await wait(140);
    hero.hp -= damage;
    if (damage) {
      act('heroPose', 'hurt', 320);
      sounds.hurt();
      pop(`-${damage}`, 'hero', 'bad');
      pop(typer.done ? 'Scuffed' : 'Too slow', 'hero', 'small');
    } else {
      sounds.block();
      pop('Blocked', 'hero', 'good');
    }
    drawPlates();
    await wait(420);
    if (hero.hp <= 0) return 'lost';
  }
  return null;
}

/** A whole fight. Resolves 'won', 'lost' or 'fled'. */
async function startFight(kind, level) {
  const { hero, tally } = G;
  mode = 'fight';
  held.clear();
  me.path = [];
  sounds.meet();
  show(el('p', '', `${FOES[kind].boss ? '' : /^[AEIOU]/.test(FOES[kind].name) ? 'An ' : 'A '}${FOES[kind].name} ${FOES[kind].boss ? 'bars the way.' : 'jumps out!'}`));
  await fade(true);
  const foe = makeFoe(FOES[kind], level);
  fight = { foe, kind, theme: MAPS[G.map].theme, heroPose: null, foePose: null };
  const before = { chars: tally.chars, ms: tally.ms, right: tally.right, slips: tally.slips };
  game.classList.add('fight');
  document.body.classList.add('rpg-fighting');
  size();
  drawPlates();
  await fade(false);
  if (foe.intro) await talk(foe.name, foe.tip ? [...foe.intro, foe.tip] : foe.intro);
  if (narrow.matches) game.scrollIntoView({ block: 'start' });
  let end = null;
  for (let turn = 1; !end; turn++) end = await heroAct(foe, await myTurn(foe)) ?? await foeAct(foe, turn);

  current = null;
  if (end === 'won') {
    act('foePose', 'gone', 600);
    sounds.win();
    tally.foes++;
    hero.caps += foe.caps;
    const speed = (tally.chars - before.chars) / 5 / ((tally.ms - before.ms) / 60000) || 0;
    const right = tally.right - before.right, slips = tally.slips - before.slips;
    await wait(500);
    if (foe.beaten) await talk(null, foe.beaten);
    const ups = gainXp(hero, foe.xp);
    drawPlates();
    await talk('Victory', [`${foe.xp} XP and ${foe.caps} caps. You typed at ${Math.round(speed)} wpm with ${Math.round((100 * right) / Math.max(1, right + slips))}% accuracy.`]);
    for (let i = ups; i > 0; i--) await levelUp(hero.level - i + 1);
  } else if (end === 'lost') {
    hero.hp = 0;
    act('heroPose', 'gone', 600);
    sounds.lose();
    await wait(500);
    const s = heroStats(hero);
    hero.hp = s.maxHp;
    hero.mp = s.maxMp;
    await talk('Down but not out', ['Everything goes quiet. Somebody carries you back to Homerow, tuts, and puts the kettle on.']);
  }
  await fade(true);
  fight = null;
  game.classList.remove('fight');
  document.body.classList.remove('rpg-fighting');
  size();
  return end;
}

async function levelUp(level) {
  const { hero } = G;
  sounds.level();
  const id = await choose([el('div', 'rpg-who', `Level ${level}`), el('p', '', 'You feel sturdier. Type what to work on.')],
    Object.entries(BOOSTS).map(([key, b]) => ({ id: key, name: b.name, word: key, about: b.about })));
  hero.boosts[id]++;
  const s = heroStats(hero);
  hero.hp = s.maxHp;
  hero.mp = s.maxMp;
  drawPlates();
}

// ---------------------------------------------------------------- the map

const me = { x: 0, y: 0, dir: 'down', from: null, t: 0, steps: 0, path: [], target: null, pressed: null };
let world = null; // the current map: its things, foes and painted ground
const STEP_MS = 150;

function fade(on) {
  $('fade').classList.toggle('on', on);
  return wait(still.matches ? 0 : 210);
}

function enter(id, at) {
  G.map = id;
  const map = MAPS[id];
  const list = things(map).filter((t) => t.type !== 'boss' || !G.beaten.includes(t.kind));
  const foes = list.filter((t) => t.type === 'foe');
  foes.forEach((f, i) => Object.assign(f, { home: [f.x, f.y], from: null, t: 0, wait: 0.5 + Math.random(), level: map.level + Math.floor((i * 3) / foes.length), flip: false }));
  let house = 0;
  const upright = [];
  map.tiles.forEach((row, y) => [...row].forEach((c, x) => {
    if ('T^OSHG$'.includes(c)) upright.push({ c, x, y, sort: y + (c === 'H' ? 2 : c === 'G' ? 1 : 0), house: c === 'H' ? house++ : 0, id: c === '$' ? list.find((t) => t.type === 'chest' && t.x === x && t.y === y).id : null });
  }));
  const tile = (x, y) => tileAt(map, x, y);
  world = { id, map, list, foes, upright, tile, ground: [groundArt(map, tile, 0), groundArt(map, tile, 1)] };
  const [x, y] = Array.isArray(at) ? at : findTile(map, at) ?? findTile(map, '@');
  Object.assign(me, { x, y, from: null, t: 0, path: [], target: null, pressed: null });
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
function backToMap() {
  mode = 'map';
  drawMapPanel();
  drawPlates();
  save();
  focusGame();
  if (narrow.matches && game.getBoundingClientRect().top < 58) game.scrollIntoView({ block: 'start' }); // out from under the site's bar
}

const thingAt = (x, y) => world.list.find((t) => t.type !== 'foe' && t.x === x && t.y === y);
const foeAt = (x, y) => world.foes.find((f) => f.x === x && f.y === y);
const open = (x, y) => {
  const [w, h] = mapSize(world.map);
  return x >= 0 && y >= 0 && x < w && y < h && !SOLID.has(world.tile(x, y));
};

function tryStep(dir) {
  me.dir = dir;
  const [dx, dy] = STEP[dir];
  const x = me.x + dx, y = me.y + dy;
  const thing = thingAt(x, y);
  if (thing) { use(thing); return; }
  const foe = foeAt(x, y);
  if (foe && !foe.calm) { meet(foe); return; }
  if (!open(x, y) || foe) { me.path = []; return; }
  Object.assign(me, { from: [me.x, me.y], x, y, t: 0 });
}

function arrive() {
  const c = world.tile(me.x, me.y);
  if (c === '>' && world.map.east) go(world.map.east, '@');
  else if (c === '<' && world.map.west) go(world.map.west, '%');
}

async function use(thing) {
  held.clear();
  me.path = [];
  if (thing.type === 'boss') return meet(thing);
  mode = 'busy';
  if (thing.type === 'shrine') {
    const s = heroStats(G.hero);
    G.hero.hp = s.maxHp;
    G.hero.mp = s.maxMp;
    sounds.heal();
    drawPlates();
    await talk('Hot-swap shrine', ['Fresh switches, full health. You’re ready for anything.']);
  } else if (thing.type === 'chest') await openChest(thing);
  else {
    await talk(thing.name, thing.talk({ beaten: G.beaten, weak: weakLetters(keyStats, 5) }));
    if (thing.does === 'shop') await shop();
    if (thing.does === 'rack') await rack();
    if (thing.does === 'travel' && G.beaten.length) { if (await travel()) return; }
  }
  backToMap();
}

async function openChest({ id }) {
  const key = `${G.map}${id}`;
  if (G.opened.includes(key)) return talk('Chest', ['Empty. You already had everything in here.']);
  const typer = await phrase(CHEST_LINES[G.map][id], { heading: 'It has a word lock. Type it without a slip for everything inside.' });
  const { hero } = G;
  const rich = (MAP_ORDER.indexOf(G.map) + 1) * 16;
  const caps = typer.slips ? Math.round(rich / 2) : rich;
  hero.caps += caps;
  G.opened.push(key);
  sounds.coin();
  const coffee = !typer.slips && hero.coffee < COFFEE_MOST;
  if (coffee) hero.coffee++;
  drawPlates();
  await talk('Chest', [typer.slips ? `The lock jams halfway. You fish out ${caps} caps.` : `It springs open: ${caps} caps${coffee ? ' and a coffee' : ''}.`]);
}

async function shop() {
  const { hero } = G;
  while (true) {
    const options = Object.entries(GEAR).map(([id, g]) => {
      const tier = hero.gear[id], price = gearPrice(tier);
      return { id, name: g.name, word: g.word, about: price ? `${g.about}. ${price} caps` : 'As good as it gets', off: !price || price > hero.caps };
    });
    options.push({ id: 'mug', name: 'Coffee', word: 'mug', about: hero.coffee >= COFFEE_MOST ? 'Your hands are full' : `Heals you in a fight. ${COFFEE_PRICE} caps`, off: hero.coffee >= COFFEE_MOST || hero.caps < COFFEE_PRICE });
    options.push({ id: 'done', name: 'Leave', word: 'done', about: '' });
    const id = await choose([el('div', 'rpg-who', `Molly’s bench: ${hero.caps} caps, ${hero.coffee} coffee`)], options);
    if (id === 'done') return;
    if (id === 'mug') { hero.caps -= COFFEE_PRICE; hero.coffee++; } else { hero.caps -= gearPrice(hero.gear[id]); hero.gear[id] = Math.min(GEAR_TIERS, hero.gear[id] + 1); }
    drawPlates();
  }
}

const weaponRows = () => Object.entries(WEAPONS).map(([id, w]) => ({ id, name: w.name, word: w.word, about: w.about }));
async function rack() {
  const { hero } = G;
  hero.weapon = await choose([el('div', 'rpg-who', `You’re carrying the ${WEAPONS[hero.weapon].name}`)], weaponRows());
  const s = heroStats(hero);
  hero.mp = Math.min(hero.mp, s.maxMp);
  drawPlates();
}

async function travel() {
  const words = { vale: 'vale', reaches: 'reaches', mire: 'mire', keep: 'keep' };
  const reach = MAP_ORDER.slice(1, G.beaten.length + 2);
  const id = await choose([el('div', 'rpg-who', 'Where to?')], [
    ...reach.map((m) => ({ id: m, name: MAPS[m].name.replace(/^The (Ghost’s )?/, ''), word: words[m], about: G.beaten.includes(MAPS[m].boss) ? 'Cleared' : `Level ${MAPS[m].level} and up` })),
    { id: 'stay', name: 'Nowhere', word: 'stay', about: '' }]);
  if (id === 'stay') return false;
  await go(id, '@');
  return true;
}

async function meet(foe) {
  if (mode !== 'map' && mode !== 'busy') return;
  const boss = foe.type === 'boss';
  const end = await startFight(foe.kind, boss ? world.map.bossLevel : foe.level);
  if (end === 'lost') {
    enter('village', '@');
  } else {
    if (end === 'won') {
      world.foes = world.foes.filter((f) => f !== foe);
      world.list = world.list.filter((t) => t !== foe);
      if (boss) {
        G.beaten.push(foe.kind);
        const s = heroStats(G.hero);
        G.hero.hp = s.maxHp;
        G.hero.mp = s.maxMp;
      }
    } else foe.calm = 4;
    mode = 'map';
    if (boss && end === 'won') {
      if (foe.kind === 'ghosting') { await finale(); return; }
      enter('village', '@');
      await fade(false);
      const row = BOSSES.find(([b]) => b === foe.kind)[1];
      sounds.level();
      await talk('The Great Board', [
        `Back in Homerow, the ${row === 'home' ? 'middle' : row} row lights up, key by key. ${[...ROWS[row]].join(' ').toUpperCase()}.`,
        `Linnea’s cart, by the road east, can take you straight on to ${placeName(MAP_ORDER[G.beaten.length + 1])}.`,
      ]);
    }
  }
  backToMap();
  await fade(false);
}

async function finale() {
  G.won = true;
  enter('village', '@');
  await fade(false);
  sounds.win();
  const t = G.tally;
  await talk('The end', [
    'You walk back into Homerow and somebody starts typing. Then somebody else. Before long the whole village is at it.',
    `It took you ${duration(t.seconds)} and ${t.words.toLocaleString('en-AU')} words, at ${Math.round(t.chars / 5 / (t.ms / 60000))} wpm and ${((100 * t.right) / (t.right + t.slips)).toFixed(1)}% accuracy.`,
    'Thank you for playing. You can keep wandering, or start again with a different keyboard.',
  ]);
  backToMap();
}

function moveFoes(dt) {
  for (const f of world.foes) {
    if (f.calm) f.calm = Math.max(0, f.calm - dt);
    if (f.from) { f.t += (dt * 1000) / 380; if (f.t >= 1) f.from = null; continue; }
    f.wait -= dt;
    if (f.wait > 0) continue;
    f.wait = 0.5 + Math.random() * 1.1;
    const near = Math.abs(f.x - me.x) + Math.abs(f.y - me.y);
    let [dx, dy] = STEP[pick(['up', 'down', 'left', 'right'])];
    if (near <= 4 && !f.calm && Math.random() < 0.65) {
      const path = findPath([f.x, f.y], [me.x, me.y], open);
      if (path?.length) [dx, dy] = [path[0][0] - f.x, path[0][1] - f.y];
    }
    const x = f.x + dx, y = f.y + dy;
    if (x === me.x && y === me.y) { if (!f.calm) { meet(f); return; } continue; }
    const strays = Math.abs(x - f.home[0]) + Math.abs(y - f.home[1]) > 4;
    if (!open(x, y) || strays || '<>@%'.includes(world.tile(x, y)) || foeAt(x, y) || thingAt(x, y)) continue;
    if (dx) f.flip = dx > 0;
    Object.assign(f, { from: [f.x, f.y], x, y, t: 0 });
  }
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
/**
 * Fit the drawing to the page: fewer, bigger pixels in fights and on a phone. Each one is a whole
 * number of the screen's own pixels, so they all come out the same size; how much of the map shows
 * gives way a little instead.
 */
function size() {
  const across = Math.round(view.clientWidth * devicePixelRatio), down = Math.round(view.clientHeight * devicePixelRatio);
  if (!across || !down) return;
  const k = Math.max(1, Math.round(across / (fight ? (narrow.matches ? 124 : 160) : narrow.matches ? 176 : 320)));
  Object.assign(screen, { w: Math.ceil(across / k), h: Math.ceil(down / k) });
  view.width = across;
  view.height = down;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', size);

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
    const art = standing(world.map, u.c, u.x, u.y, { frame: slow, opened: u.c === '$' && G.opened.includes(`${world.id}${u.id}`), rows: rowsBack(), house: u.house });
    all.push({ sort: u.sort, art: art[0], x: u.x * 16 + art[1], y: u.y * 16 + art[2] });
  }
  for (const t of world.list) {
    if (t.type === 'person') { const a = personOrSign(t.look, (Math.floor(now / 700) + t.x) % 2); all.push({ sort: t.y, art: a, x: t.x * 16 - 1, y: t.y * 16 + 15 - a.height }); }
    if (t.type === 'boss') { const a = foeArt(t.kind, 0.62); all.push({ sort: t.y + 0.1, art: a, x: t.x * 16 + 8 - a.width / 2, y: t.y * 16 + 16 - a.height + slow }); }
  }
  for (const f of world.foes) {
    const [x, y] = place(f), a = foeArt(f.kind, 0.6);
    all.push({ sort: y + 0.05, art: a, x: x * 16 + 8 - a.width / 2, y: y * 16 + 15 - a.height - (f.from ? Math.abs(Math.sin(f.t * Math.PI)) * 3 : 0), flip: f.flip, faint: f.calm > 0 });
  }
  const [mx, my] = place(me);
  const hero = personArt('hero', me.dir, me.from ? (me.steps % 2) * 2 + (me.t > 0.5 ? 1 : 0) : 0);
  all.push({ sort: my + 0.07, art: hero, x: mx * 16 - 1, y: my * 16 + 15 - hero.height, shadow: true });
  all.sort((a, b) => a.sort - b.sort);
  for (const o of all) {
    const x = Math.round(o.x - cam.x), y = Math.round(o.y - cam.y), { width: w, height: h } = o.art;
    if (x > screen.w || y > screen.h || x + w < 0 || y + h < 0) continue;
    ctx.globalAlpha = o.faint && Math.floor(now / 150) % 2 ? 0.45 : 1;
    if (o.flip) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(o.art, 0, 0); ctx.restore(); } else ctx.drawImage(o.art, x, y);
  }
  ctx.globalAlpha = 1;
  if (world.map.theme === 'keep') {
    world.map.tiles.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'I') flame(ctx, x * 16 - cam.x, y * 16 - cam.y, now); }));
  }
  drawWeather(now, world.map.theme);
}

/** Snow, fireflies or drifting leaves. */
function drawWeather(now, theme) {
  if (still.matches || theme === 'keep' || theme === 'meadow') return;
  const { w, h } = screen;
  ctx.fillStyle = theme === 'snow' ? '#ffffff' : '#d9f07a';
  for (let i = 0; i < w / 9; i++) {
    const a = i * 73.7, speed = 8 + (i % 5) * 4;
    if (theme === 'snow') ctx.fillRect(Math.floor((a * 3 + Math.sin(now / 900 + i) * 6 + w) % w), Math.floor((a + (now / 1000) * speed) % h), i % 4 ? 1 : 2, i % 4 ? 1 : 2);
    else if (i % 3 === 0 && Math.sin(now / 500 + i) > 0) ctx.fillRect(Math.floor((a * 2 + Math.sin(now / 1700 + i) * 14) % w), Math.floor((a * 1.3 + Math.cos(now / 1300 + i) * 9) % h), 1, 1);
  }
}

function drawFight(now) {
  const { w, h } = screen, { foe, kind, theme } = fight;
  ctx.drawImage(backdrop(theme, w, h), 0, 0);
  const calm = still.matches;
  const phase = (p) => (p ? Math.min(1, (now - p.at) / p.ms) : 1);
  const busy = (p) => p && phase(p) < 1;
  {
    const p = fight.heroPose, k = phase(p);
    const pose = busy(p) && (p.pose === 'strike' || p.pose === 'hurt') ? p.pose : 'ready';
    const art = heroArt(G.hero.weapon, pose);
    let x = Math.round(w * 0.23) - 18, y = h - 7 - art.height + (calm ? 0 : Math.floor(now / 500) % 2);
    if (pose === 'strike' && !calm) x += Math.round(Math.sin(k * Math.PI) * w * 0.2);
    if (pose === 'hurt' && !calm) x -= Math.round(Math.sin(k * Math.PI) * 5);
    if (p?.pose !== 'gone' || k < 1) {
      ctx.globalAlpha = p?.pose === 'gone' ? 1 - k : 1;
      ctx.drawImage(art, x, y);
      if (pose === 'hurt' && k < 0.35 && !calm) ctx.drawImage(flat(art, '#ff7a70'), x, y);
      ctx.globalAlpha = 1;
    }
  }
  {
    const p = fight.foePose, k = phase(p);
    const small = foe.boss && h < 60 ? 0.82 : 1;
    const art = foeArt(kind, small);
    let x = Math.round(w * 0.74 - art.width / 2), y = h - 5 - art.height + (calm ? 0 : Math.floor(now / 420 + 1) % 2);
    if (kind === 'bat' || kind === 'sprite') y -= 5 + (calm ? 0 : Math.round(Math.sin(now / 260) * 2));
    if (busy(p) && !calm) {
      if (p.pose === 'strike') x -= Math.round(Math.sin(k * Math.PI) * w * 0.22);
      if (p.pose === 'hurt') x += Math.round(Math.sin(k * 20) * 2);
    }
    if (p?.pose === 'gone') { // falls apart from the bottom up
      const left = Math.round(art.height * (1 - k));
      if (left > 0) ctx.drawImage(art, 0, 0, art.width, left, x, y + art.height - left, art.width, left);
    } else {
      ctx.globalAlpha = foe.special === 'vanish' && foe.hp < foe.maxHp / 2 ? 0.72 : 1;
      ctx.drawImage(art, x, y);
      if (busy(p) && p.pose === 'hurt' && k < 0.4 && !calm) ctx.drawImage(flat(art, '#ffffff'), x, y);
      ctx.globalAlpha = 1;
    }
  }
  drawWeather(now, theme);
}

function drawTitle(now) {
  const { w, h } = screen;
  ctx.drawImage(backdrop('meadow', w, h), 0, 0);
  const board = boardArt(['home', 'top', 'bottom']);
  const x = Math.round(w / 2 - board.width / 2), y = h - 58;
  ctx.fillStyle = THEMES.meadow.ground[2];
  ctx.fillRect(x + 3, y + 34, board.width - 6, 4);
  ctx.drawImage(board, x, y);
  const step = Math.floor(now / 500) % 2, hero = personArt('hero', 'down', step), foes = ['bunny', 'crumb', 'bat', 'squelch'];
  ctx.drawImage(hero, Math.round(w / 2 - 9), h - 22);
  foes.slice(0, w > 200 ? 4 : 2).forEach((f, i) => {
    const a = foeArt(f, 0.7), side = i % 2 ? 1 : -1;
    ctx.drawImage(a, Math.round(w / 2 + side * (w > 200 ? 78 + Math.floor(i / 2) * 42 : 66) - a.width / 2), h - 8 - a.height + ((step + i) % 2));
  });
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); // a hidden tab stops the clock
  last = now;
  if (G && mode !== 'title' && document.hasFocus()) G.tally.seconds += dt;
  if (mode === 'map') {
    walk(dt);
    // foes wait while the player's hands are elsewhere
    if (mode === 'map' && (touch.matches || document.activeElement === typed)) moveFoes(dt);
  }
  current?.tick?.(dt);
  if (fight) drawFight(performance.now());
  else if (world && mode !== 'title') drawMap(now);
  else drawTitle(now);
}

// ---------------------------------------------------------------- the title

async function title() {
  mode = 'title';
  let saved = loadGame();
  while (true) {
    const id = saved ? await choose([el('p', '', `Level ${saved.hero.level}, in ${placeName(saved.map)}${saved.won ? ', with every letter home' : ''}.`)], [
      { id: 'continue', name: 'Carry on', word: 'continue', about: 'From where you left off' }, { id: 'new', name: 'Start again', word: 'new', about: 'From the very beginning' },
    ]) : await choose([el('p', '', 'The letters have been stolen from every keycap in the land. You are a very small Escape key, and you are going to get them back.')], [
      { id: 'begin', name: 'Play', word: 'begin', about: touch.matches ? 'Tap, or type it' : 'Type it, or click' },
    ]);
    started = true;
    if (id === 'continue') { G = saved; break; }
    if (id === 'new') {
      const sure = await choose([el('p', '', 'This clears your saved game when you set out.')], [{ id: 'sure', name: 'Go ahead', word: 'sure', about: 'Choose a keyboard' }, { id: 'back', name: 'Go back', word: 'back', about: '' }]);
      if (sure === 'back') continue;
    }
    const weapon = await choose([el('p', '', 'Every hero needs a keyboard. Type the one you’ll carry.')], weaponRows());
    G = newGame(weapon);
    saved = null;
    break;
  }
  const fresh = G.x == null;
  await fade(true);
  $('title').hidden = true;
  game.classList.remove('intro');
  me.dir = G.dir;
  enter(G.map, fresh || !canStand(G) ? '@' : [G.x, G.y]);
  size();
  await fade(false);
  if (fresh) {
    await talk(null, ['Homerow, a village in the land of Thockmoor. It is much too quiet.', 'By the pond stands the Great Board. Yesterday it had a letter on every key.']);
  }
  backToMap();
  game.scrollIntoView({ block: 'nearest' });
}
/** Whether the saved spot can still be stood on. */
const canStand = (g) => { const c = tileAt(MAPS[g.map], g.x, g.y); return Boolean(MAPS[g.map].tiles[g.y]?.[g.x]) && !SOLID.has(c) && c !== 'B'; };

let soundOn = load(STORE.sound, true) !== false;
function drawSound() { setSound(soundOn); $('sound').textContent = soundOn ? 'Sound: on' : 'Sound: off'; $('sound').setAttribute('aria-pressed', String(soundOn)); }
$('sound').addEventListener('click', () => { soundOn = !soundOn; store(STORE.sound, soundOn); drawSound(); if (soundOn) sounds.coin(); focusGame(); });
fullScreen($('full'), game, () => { started = true; size(); focusGame(!touch.matches); });

drawSound();
G = loadGame();
drawDeeds();
G = null;
clearBox();
size();
requestAnimationFrame(frame);
title();
document.querySelector('.wrap').classList.remove('filling');
