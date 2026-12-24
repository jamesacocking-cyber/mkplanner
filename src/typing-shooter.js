// Typing shooter page (typing-shooter.html): menus, keys, sound and saved scores around the game in
// src/shooter/. Everything is kept in this browser's localStorage.
import { LISTS } from '../data/typing/words.js';
import { Game, KINDS } from './shooter/game.js';
import { FLOORS, NIGHT } from './shooter/levels.js';
import { PACES, addRun, bests, figures, goodCheckpoint, suggestPace } from './shooter/rules.js';
import { play, setSound, startTune, stopTune, wake } from './shooter/sound.js';
import { View } from './shooter/view.js';
import { recordKeys } from './typing-lib.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...inside) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...inside);
  return node;
};
const button = (text, onClick, cls = 'btn') => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};
const num = (n) => Math.round(n).toLocaleString('en-AU');
const touch = matchMedia('(pointer: coarse)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- saved things

const STORE = { settings: 'mkplanner-shooter', runs: 'mkplanner-shooter-runs', checkpoint: 'mkplanner-shooter-checkpoint', typing: 'mkplanner-typing-results', keys: 'mkplanner-typing-keys' };
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; /* storage full or unavailable */ }
};
const settings = { mode: 'floors', pace: suggestPace(load(STORE.typing, [])), list: 'everyday', sound: true, music: true };
{
  const saved = load(STORE.settings, {});
  const ok = {
    mode: (v) => v === 'floors' || v === 'night', pace: (v) => PACES.includes(v), list: (v) => Object.hasOwn(LISTS, v),
    sound: (v) => typeof v === 'boolean', music: (v) => typeof v === 'boolean',
  };
  for (const [k, fits] of Object.entries(ok)) if (fits(saved[k])) settings[k] = saved[k];
}
let runs = load(STORE.runs, []);
if (!Array.isArray(runs)) runs = [];
/** A three-floor run waiting to be carried on: { floor, pace, list, health, score, total }, or null. */
const checkpoint = () => goodCheckpoint(load(STORE.checkpoint, null), FLOORS.length);
const forget = () => { try { localStorage.removeItem(STORE.checkpoint); } catch { /* storage unavailable */ } };

// ---------------------------------------------------------------- settings above the game

$('floor').append(...FLOORS.map((f, i) => new Option(`${i + 1}. ${f.name}`, i)));
$('pace').append(...PACES.map((p) => new Option(`${p} wpm`, p)));
$('list').append(...Object.entries(LISTS).map(([id, [name]]) => new Option(name, id)));

function drawSetup() {
  for (const b of $('modes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === settings.mode));
  $('floorLabel').hidden = settings.mode !== 'floors';
  $('pace').value = settings.pace;
  $('list').value = settings.list;
  for (const k of ['sound', 'music']) {
    $(k).checked = settings[k];
    setSound(k, settings[k]);
  }
}
/** A change to the game's own settings goes back to the title, since they can't change mid-game. */
function choose(change) {
  Object.assign(settings, change);
  save(STORE.settings, settings);
  drawSetup();
  title();
}
for (const b of $('modes').children) b.addEventListener('click', () => choose({ mode: b.dataset.mode }));
$('pace').addEventListener('change', (e) => choose({ pace: Number(e.target.value) }));
$('list').addEventListener('change', (e) => choose({ list: e.target.value }));
$('floor').addEventListener('change', () => title());
for (const k of ['sound', 'music']) {
  $(k).addEventListener('change', (e) => {
    settings[k] = e.target.checked;
    save(STORE.settings, settings);
    drawSetup();
  });
}

$('full').hidden = !document.fullscreenEnabled;
$('full').addEventListener('click', () => {
  $('stage').requestFullscreen({ navigationUI: 'hide' }).then(() => $('panel').querySelector('button')?.focus()).catch(() => { $('full').hidden = true; });
});

// ---------------------------------------------------------------- playing

drawSetup();
drawScores();
document.querySelector('.filling')?.classList.remove('filling');
// making the art takes a moment, so let the rest of the page appear first
await new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });

const typed = $('typed');
const view = new View($('view'), { calm: calm.matches });
calm.addEventListener('change', () => { view.calm = calm.matches; dirty = true; });
let game = null; // the one on the screen: being played, or the scene behind the title
let phase = 'title'; // title, play, pause, over
let carry = null; // health and score brought from the floor before
let total = null; // figures added up over the floors of one go
let dirty = true; // the still picture behind a menu needs drawing again
let overTimer = 0;

function happened(event, about) {
  play(event);
  if (event === 'points') view.pop(`+${about.n}`, about.x, about.y, about.z + 0.1);
  else if (event === 'miss' && game.target) view.pop('miss', game.target.x, game.target.y, game.target.hover + game.target.tall * 0.5, '#fbf7ee');
  else if (event === 'streak') view.announce(`x${about.times}`, '', 0.9);
  else if (event === 'drink') view.announce('+30 health', '', 1);
  else if (event === 'fight' && about.boss) view.announce(about.boss, 'Type what it says', 2.2);
  else if (event === 'cleared') view.announce('Room clear', '', 1.4);
  else if (event === 'wave') view.announce(`Wave ${about.wave}`, `${about.pace} wpm`, 1.8);
  else if (event === 'won' || event === 'dead') {
    stopTune();
    clearTimeout(overTimer);
    overTimer = setTimeout(over, event === 'won' ? 900 : 1400);
  }
}

function start(floor) {
  wake();
  clearTimeout(overTimer);
  // a new run takes the place of one that was waiting, which still gets its score
  const waiting = settings.mode === 'floors' && !carry && checkpoint();
  if (waiting) {
    record({ ...waiting, mode: 'floors', floor: waiting.floor - 1, won: true });
    forget();
  }
  const { mode, pace, list } = settings;
  game = new Game({ mode, floor, pace, list, carry, steady: calm.matches, on: happened });
  if (!carry) total = { right: 0, wrong: 0, fighting: 0, kills: 0, bestStreak: 0, missed: {} };
  view.pops = [];
  const plan = mode === 'night' ? NIGHT : FLOORS[floor];
  const first = !runs.length && !carry;
  view.announce(plan.name, first ? 'Type the word on each creature to shoot it' : mode === 'night' ? 'How long can you last?' : `Floor ${floor + 1} of ${FLOORS.length}`, first ? 3.4 : 2.6);
  startTune(plan.tune);
  setPhase('play');
  $('stage').scrollIntoView({ block: 'nearest' });
}

/** Go on with the run that was waiting, at the pace and with the words it was started with. */
function carryOn() {
  const from = checkpoint(); // another tab may have finished it
  if (!from) { title(); return; }
  Object.assign(settings, { pace: from.pace, list: from.list });
  save(STORE.settings, settings);
  drawSetup();
  carry = { health: from.health, score: from.score };
  total = from.total;
  start(from.floor);
}

function setPhase(next) {
  phase = next;
  const playing = next === 'play';
  document.body.classList.toggle('ts-playing', playing);
  $('panel').hidden = playing;
  $('pause').hidden = !playing;
  typed.tabIndex = playing ? 0 : -1;
  dirty = true;
  fit();
  if (playing) {
    clearTyped();
    typed.focus({ preventScroll: true });
  } else {
    typed.blur();
    $('targets').textContent = '';
  }
}

function pause() {
  if (phase !== 'play' || game.state === 'won' || game.state === 'dead') return;
  stopTune();
  setPhase('pause');
  panel([el('h2', 'small', 'Paused')], [button('Carry on', resume, 'btn primary'), button('Start again', () => { carry = null; start(firstFloor()); }), button('Give up', () => { game.quit = true; over(); })]);
}
function resume() {
  wake();
  startTune(game.level.plan.tune);
  setPhase('play');
}

const firstFloor = () => (settings.mode === 'floors' ? Number($('floor').value) : 0);

// ---------------------------------------------------------------- menus over the game

let shownAt = -Infinity;
function panel(parts, buttons) {
  const row = el('div', 'ts-buttons', ...buttons);
  $('panel').classList.remove('title');
  $('panel').replaceChildren(...parts, row);
  row.firstElementChild?.focus({ preventScroll: true });
  shownAt = performance.now();
  // on a phone the game drops back into the page, which may have it half out of sight
  if (touch.matches) $('stage').scrollIntoView({ block: 'center' });
}
// The first button has the focus, so keys still being typed when the game ends mustn't press it.
for (const type of ['keydown', 'keyup']) {
  $('panel').addEventListener(type, (e) => {
    if (phase === 'over' && performance.now() - shownAt < 1000 && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
  });
}

/** The title, over a quiet corner of the floor that's about to be played. */
function title() {
  clearTimeout(overTimer);
  stopTune();
  carry = null;
  const night = settings.mode === 'night', floor = firstFloor();
  const plan = night ? NIGHT : FLOORS[floor];
  game = new Game({ mode: settings.mode, floor, pace: settings.pace });
  const stop = game.level.stops[0];
  Object.assign(game.me, { x: stop.x, y: stop.y, angle: stop.angle });
  view.banner = null;
  view.pops = [];
  // a few of the locals, standing about
  const cast = night ? ['solderer', 'ghost', 'spill', 'fluff'] : [['fluff', 'fluff', 'rattler'], ['spill', 'rattler', 'ghost'], ['ghost', 'solderer', 'fluff']][floor];
  game.foes = cast.map((kind, i) => {
    const a = stop.angle + (i - (cast.length - 1) / 2) * 0.36, d = 2.3 + (i % 2) * 0.8;
    return { kind, x: stop.x + Math.cos(a) * d, y: stop.y + Math.sin(a) * d, hover: KINDS[kind].hover ?? 0, tall: KINDS[kind].tall, step: i * 0.3, born: 9 };
  });
  const box = $('panel'), hadFocus = box.contains(document.activeElement);
  setPhase('title');
  const best = bests(runs).find((r) => r.mode === settings.mode && r.pace === settings.pace);
  const waiting = night ? null : checkpoint();
  const go = button(night ? 'Clock on' : waiting ? 'Start a new run' : 'Go down', () => start(firstFloor()), waiting ? 'btn' : 'btn primary');
  box.classList.add('title');
  box.replaceChildren(
    el('div', '', el('h2', '', 'Bottom Out'), el('p', '', night ? 'The factory never closes. Hold one room for as long as you can while the pace climbs.' : 'Something is living under the keycap factory. Your keyboard is loaded.')),
    waiting
      ? el('div', '', el('div', 'ts-buttons', button(`Carry on from floor ${waiting.floor + 1}`, carryOn, 'btn primary'), go), el('p', 'quiet', `Your run: ${FLOORS[waiting.floor].name} next, ${waiting.pace} wpm, score ${num(waiting.score)}`))
      : el('div', '', go, el('p', 'quiet', `${plan.name}, ${settings.pace} wpm${best ? `. Your best is ${num(best.score)}` : ''}`)),
  );
  if (hadFocus) box.querySelector('button').focus({ preventScroll: true });
}

function facts(list) {
  const dl = el('dl', 'ts-facts');
  for (const [name, value, big] of list) dl.append(el('div', big ? 'big' : '', el('dt', '', name), el('dd', '', value)));
  return dl;
}

/** The game has ended, well or badly, or a floor has. */
function over() {
  const { tally, mode, floor, score } = game;
  const won = game.state === 'won';
  for (const k of ['right', 'wrong', 'fighting', 'kills']) total[k] += tally[k];
  total.bestStreak = Math.max(total.bestStreak, tally.bestStreak);
  for (const [k, n] of Object.entries(tally.missed)) total.missed[k] = (total.missed[k] ?? 0) + n;
  // the typing test's map of slow and missed keys learns from these too
  if (game.strokes.length && game.figures().acc >= 50) save(STORE.keys, recordKeys(load(STORE.keys, {}), game.strokes));
  const last = mode === 'floors' && floor === FLOORS.length - 1;
  const here = game.figures();
  const parts = [];

  if (won && !last) {
    carry = { health: game.health, score };
    const kept = save(STORE.checkpoint, { floor: floor + 1, pace: settings.pace, list: settings.list, ...carry, total });
    parts.push(el('h2', 'small', `Floor ${floor + 1} clear`), facts([
      ['Speed', `${num(here.wpm)} wpm`], ['Accuracy', `${num(here.acc)}%`], ['Accuracy bonus', num(game.bonus.accuracy)], ['Health bonus', num(game.bonus.health)], ['Score', num(score), true],
    ]), el('p', 'quiet', `Next: ${FLOORS[floor + 1].name}. ${FLOORS[floor + 1].about}`), ...(kept ? [el('p', 'quiet', 'Your run is saved here, so you can close the page and carry on later.')] : []));
    setPhase('over');
    panel(parts, [button('Go deeper', () => start(floor + 1), 'btn primary'), kept ? button('Carry on later', title) : button('Stop here', () => { finish(); title(); })]);
    $('say').textContent = `Floor ${floor + 1} clear. Score ${num(score)}.`;
    return;
  }

  const { run, best } = finish();
  const by = game.beatenBy, place = `floor ${floor + 1}, ${FLOORS[floor].name}`;
  const fall = by === 'bolt' ? 'Something spat at you' : KINDS[by]?.boss ? `${KINDS[by].name} got you` : `A ${KINDS[by]?.name} got you`;
  const heading = won ? 'You made it out' : mode === 'night' ? 'Shift over' : game.quit ? 'You turned back' : 'Overrun';
  const line = mode === 'night' ? `You reached wave ${game.wave}, at ${game.pace} wpm.`
    : won ? 'The Motherboard is dark and the factory is quiet. For now.' : by ? `${fall} on ${place}.` : `You got as far as ${place}.`;
  parts.push(el('h2', 'small', heading), el('p', '', line), facts([
    ['Score', num(run.score), true], ['Speed', `${num(run.wpm)} wpm`], ['Accuracy', `${num(run.acc)}%`], ['Beaten', num(run.kills)], ['Longest streak', num(run.streak)],
  ]));
  const missed = Object.entries(total.missed).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => (k === ' ' ? 'space' : k.toUpperCase()));
  if (best) parts.push(el('p', '', best));
  if (missed.length) parts.push(el('p', 'quiet', `Keys you missed most: ${missed.join(', ')}`));
  setPhase('over');
  const again = () => { carry = null; start(mode === 'floors' && !won ? floor : firstFloor()); };
  panel(parts, [button(won || mode === 'night' ? 'Play again' : `Try floor ${floor + 1} again`, again, 'btn primary'), button('Back to the start', title)]);
  $('say').textContent = `${heading}. Score ${num(run.score)}, ${num(run.wpm)} words per minute, ${num(run.acc)}% accuracy.`;
}

/** Save the go that just ended. */
function finish() {
  const { mode, score, wave, floor } = game;
  if (mode === 'floors') forget();
  return record({ mode, score, wave, floor, total, pace: settings.pace, list: settings.list, won: game.state === 'won' });
}

/** Add a go to the saved scores. */
function record({ mode, score, wave, floor, total, pace, list, won }) {
  const { wpm, acc } = figures(total);
  const run = { at: Date.now(), mode, pace, list, score, wpm: Math.round(wpm * 10) / 10, acc: Math.round(acc * 10) / 10, kills: total.kills, streak: total.bestStreak, ...(mode === 'night' ? { wave } : { floor: floor + 1, won }) };
  runs = load(STORE.runs, runs); // another tab may have added some
  if (!Array.isArray(runs)) runs = [];
  const before = bests(runs).find((r) => r.mode === mode && r.pace === run.pace);
  if (total.right) {
    runs = addRun(runs, run);
    save(STORE.runs, runs);
  }
  drawScores();
  return { run, best: total.right && before && score > before.score ? `A new best at ${run.pace} wpm. The one before was ${num(before.score)}.` : null };
}

function drawScores() {
  const list = bests(runs);
  $('noScores').hidden = list.length > 0;
  $('table').hidden = !list.length;
  if (!list.length) return;
  const row = (tag, cells) => el('tr', '', ...cells.map((c, i) => {
    const cell = el(tag === 'th' || !i ? 'th' : 'td', i === 4 || i === 6 ? 'extra' : '', c);
    if (cell.tagName === 'TH') cell.scope = tag === 'th' ? 'col' : 'row';
    return cell;
  }));
  $('table').replaceChildren(el('table', '',
    el('thead', '', row('th', ['Game', 'Pace', 'Score', 'Speed', 'Accuracy', 'Got to', 'When'])),
    el('tbody', '', ...list.map((r) => row('td', [
      r.mode === 'night' ? 'Night shift' : 'Three floors', `${r.pace} wpm`, num(r.score), `${num(r.wpm)} wpm`, `${num(r.acc)}%`,
      r.mode === 'night' ? `Wave ${r.wave}` : r.won && r.floor === FLOORS.length ? 'The end' : `Floor ${r.floor}`,
      new Date(r.at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }),
    ])))));
}

// ---------------------------------------------------------------- keys

// Phones report no useful key events, so typing is read from what appears in a hidden box. A mark at
// its start lets Backspace be noticed when nothing else is there.
const MARK = '\u200b';
let was = MARK;
function clearTyped() { typed.value = was = MARK; }

typed.addEventListener('input', (e) => {
  const now = typed.value;
  let same = 0;
  while (same < was.length && same < now.length && was[same] === now[same]) same++;
  if (phase === 'play') {
    const fresh = now.slice(same).replaceAll(MARK, '');
    if (!fresh && now.length < was.length) game.drop();
    for (const c of fresh) game.type(c === '\u00a0' ? ' ' : c, e.timeStamp);
  }
  was = now;
  // start afresh now and then, but not while a phone's keyboard is still making up a word
  if (!now.startsWith(MARK) || (now.length > 40 && !e.isComposing)) clearTyped();
});
typed.addEventListener('compositionend', () => { if (was.length > 20) clearTyped(); });
typed.addEventListener('keydown', (e) => {
  if (/^(Arrow(Left|Right|Up|Down)|Home|End)$/.test(e.key) || (e.repeat && e.key.length === 1)) e.preventDefault();
});
for (const type of ['paste', 'drop']) typed.addEventListener(type, (e) => e.preventDefault());

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (phase === 'play') { e.preventDefault(); pause(); } else if (phase === 'pause') { e.preventDefault(); resume(); }
});
$('pause').addEventListener('click', pause);
typed.addEventListener('blur', () => { if (phase === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------------------------------------------------------------- the picture

/** Fit the game above a phone's keyboard, and the picture to the space it has. */
function fit() {
  const v = window.visualViewport;
  if (v && touch.matches) {
    $('stage').style.setProperty('--vh', `${v.height}px`);
    $('stage').style.setProperty('--vt', `${v.offsetTop}px`);
  }
  view.resize();
  // no word goes under the Pause button
  const pic = $('view').getBoundingClientRect(), b = $('pause').getBoundingClientRect(), { dpr } = view;
  view.keepClear = { left: (b.left - pic.left) * dpr, up: (b.top - pic.top) * dpr, wide: b.width * dpr, high: b.height * dpr };
  dirty = true;
}
new ResizeObserver(fit).observe($('stage'));
for (const type of ['resize', 'scroll']) window.visualViewport?.addEventListener(type, () => { if (touch.matches && phase === 'play') fit(); });
document.fonts?.load('20px "Geist Pixel"').then(() => { dirty = true; });

let onScreen = true;
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe($('stage'));

let before = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - before) / 1000));
  before = now;
  if (phase === 'title') {
    if (!onScreen || (view.calm && !dirty)) return;
    game.time += dt;
    if (!view.calm) {
      const stop = game.level.stops[0];
      game.me.angle = stop.angle + Math.sin(game.time * 0.35) * 0.16;
      for (const f of game.foes) f.step += dt * 0.6;
    }
    view.draw(game, dt, { bar: false });
  } else if (phase === 'play') {
    game.update(dt);
    view.draw(game, dt);
    const words = [...new Set([...game.bolts, ...(game.target ? [game.target] : []), ...game.targets()])].map((t) => t.word.slice(t.at ?? 0)).join(', ');
    if ($('targets').textContent !== words) $('targets').textContent = words;
  } else if (dirty) view.draw(game, 0, { words: false });
  dirty = false;
}

title();
requestAnimationFrame(frame);
