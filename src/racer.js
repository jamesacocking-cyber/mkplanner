// Typing racer page (typing-racer.html): the typing, the race and the results.
// The rules are in racer-lib.js and the picture in racer-scene.js; everything is kept in this
// browser's localStorage.
import { LISTS } from '../data/typing/words.js';
import { fullScreen } from './fullscreen.js';
import { recordKeys, wordStream } from './typing-lib.js';
import {
  NITRO_EVERY, TRACKS, back, distAt, ghostOf, keepGhost, lapTime, newRace, ordinal, paceTimes, placeOf, press, summary, topUp,
  unpackTimes, usualSpeed,
} from './racer-lib.js';
import { LIVERIES } from './racer-sprites.js';
import { PER_KEY, RUN_OUT, makeScene } from './racer-scene.js';
import { sound } from './racer-sound.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const button = (text, onClick, cls = 'btn') => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};
const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const seconds = (ms) => { const s = (ms / 1000).toFixed(1); return `${s} ${s === '1.0' ? 'second' : 'seconds'}`; };
const percent = (n) => `${String(n).replace(/\.0$/, '')}%`;
const touch = matchMedia('(pointer: coarse)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- saved things

const STORE = { settings: 'mkplanner-racer', ghosts: 'mkplanner-racer-ghosts', tests: 'mkplanner-typing', results: 'mkplanner-typing-results', keys: 'mkplanner-typing-keys' };
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or unavailable */ }
};

const BOARDS = { 'pangea-fullsize': 'Pangea', neo65: 'Neo65', constellation: 'Constellation', other: 'Another keyboard' };
const PACES = [20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140];
const known = usualSpeed(load(STORE.results, [])), usual = known ?? 40;

const settings = { track: TRACKS[0].id, board: '', pace: 'usual', sound: true };
{
  const saved = load(STORE.settings, {});
  if (TRACKS.some((t) => t.id === saved.track)) settings.track = saved.track;
  const board = saved.board ?? load(STORE.tests, {}).board; // to begin with, the one picked on the typing test
  if (board in BOARDS) settings.board = board;
  if (saved.pace === 'off' || PACES.includes(saved.pace)) settings.pace = saved.pace;
  if (saved.sound === false) settings.sound = false;
}
const saveSettings = () => save(STORE.settings, settings);
sound.on = settings.sound;

let ghosts = load(STORE.ghosts, {});
const trackNow = () => TRACKS.find((t) => t.id === settings.track);
const onBoard = (id) => (id ? ` on ${id === 'other' ? 'another keyboard' : `the ${BOARDS[id]}`}` : '');

// ---------------------------------------------------------------- the other cars

const LANES = [-0.34, 0.34, -0.68, 0.68];

/** The pace car, this keyboard's ghost, then the fastest of the other keyboards' ghosts. */
function lineUp(track) {
  const cars = [];
  const ghost = (id) => {
    const g = ghostOf(ghosts, track, id);
    if (!g) return;
    const mine = id === settings.board, name = mine ? 'Your best' : id ? `${BOARDS[id]} best` : 'Best with no keyboard set';
    const called = mine || !id ? 'your best' : id === 'other' ? 'the other keyboard' : `the ${BOARDS[id]}`;
    cars.push({ name, called, car: id || 'other', ms: g.ms, times: unpackTimes(g.gaps) });
  };
  ghost(settings.board);
  if (settings.pace !== 'off') {
    const wpm = settings.pace === 'usual' ? usual : settings.pace, times = paceTimes(track.keys, wpm);
    cars.push({ name: `Pace car, ${wpm} wpm`, called: 'the pace car', car: 'pace', ms: times[track.keys], times });
  }
  const others = ['', ...Object.keys(BOARDS)].filter((id) => id !== settings.board && ghostOf(ghosts, track, id));
  others.sort((a, b) => ghostOf(ghosts, track, a).ms - ghostOf(ghosts, track, b).ms).forEach(ghost);
  return cars.slice(0, LANES.length).map((c, i) => ({ ...c, x: LANES[i], pos: 0, v: 0, passed: false }));
}

// ---------------------------------------------------------------- choosing

function drawSetup() {
  for (const b of $('tracks').children) b.setAttribute('aria-pressed', String(b.dataset.track === settings.track));
  $('board').value = settings.board;
  $('pace').value = settings.pace;
  $('sound').textContent = settings.sound ? 'Sound on' : 'Sound off';
}
/** The mouse was used last, so focus may move to the race, where Enter starts it; from the keyboard it stays put. */
let byPointer = false;
document.addEventListener('pointerdown', () => { byPointer = true; }, true);
document.addEventListener('keydown', () => { byPointer = false; }, true);
const focusRace = () => { if (byPointer && !$('panel').hidden) $('panel').focus({ preventScroll: true }); };

function choose(change) {
  Object.assign(settings, change);
  saveSettings();
  drawSetup();
  ready();
  focusRace();
}
$('tracks').append(...TRACKS.map((t) => { const b = button(t.name, () => choose({ track: t.id }), ''); b.dataset.track = t.id; return b; }));
$('board').append(new Option('Not set', ''), ...Object.entries(BOARDS).map(([id, name]) => new Option(name, id)));
$('pace').append(new Option(`${known ? 'My usual' : 'Starter'} (${usual} wpm)`, 'usual'), ...PACES.map((n) => new Option(`${n} wpm`, n)), new Option('None', 'off'));
$('board').addEventListener('change', (e) => choose({ board: e.target.value }));
$('pace').addEventListener('change', (e) => choose({ pace: Number(e.target.value) || e.target.value }));
$('sound').addEventListener('click', () => {
  settings.sound = sound.on = !settings.sound;
  if (!sound.on) sound.stop();
  saveSettings();
  drawSetup();
  focusRace();
});
// Esc leaves the full screen, so that pauses a race; on the way in, Enter starts or carries on
fullScreen($('full'), $('game'), (on) => {
  if (!on) away();
  if (state === 'ready') drawStart(trackNow());
  if (!$('panel').hidden) $('panel').focus({ preventScroll: true });
});

// ---------------------------------------------------------------- the race

const typed = $('typed');
const wordsEl = $('words');
const MARK = '\u200b'; // keeps the box from being empty, so phones report Backspace at the start of a word
const LIGHT = 700; // ms between the start lights
const COAST = 2600; // ms the car rolls on after the line before the results

let scene = null, sceneFor = null;
let race = null, rivals = [];
let state = 'ready'; // ready, lights, racing, paused, coasting, over
let me = { pos: 0, v: 0 };
let goAt = 0, pausedAt = 0, frameAt = 0, raf = 0, lit = -1;
let skid = null, nitro = 0, shoutUntil = 0;

/** Set up a race on the chosen track and wait for the start. */
function ready() {
  cancelAnimationFrame(raf);
  raf = 0;
  sound.stop();
  state = 'ready';
  const track = trackNow();
  race = newRace(track.keys, wordStream(LISTS[track.list][1], { punct: track.punct }));
  rivals = lineUp(track);
  me = { pos: 0, v: 0 };
  skid = null;
  nitro = 0;
  lit = -1;
  wordsEl.replaceChildren();
  addWords(race.words);
  $('prompt').textContent = `Type: ${race.words.map((w) => w.want).join(' ')}`;
  $('way').replaceChildren(...[...rivals, { car: settings.board || 'other', me: true }].map((r) => {
    const dot = el('i', r.me ? 'me' : '');
    dot.style.setProperty('--c', LIVERIES[r.car].css);
    r.dot = dot;
    if (r.me) me.dot = dot;
    return dot;
  }));
  shout('');
  document.body.classList.remove('rc-racing');
  $('game').classList.add('waiting');
  sync();
  drawCaret();
  drawHud(0);
  drawStart(track);
  buildScene(track);
}

/** Signs beside the road use the site's pixel font, so the scene waits for it. */
async function buildScene(track) {
  if (sceneFor !== track.id) {
    await document.fonts?.load('400 20px "Geist Pixel"').catch(() => {});
    if (trackNow() !== track || sceneFor === track.id) return;
    scene = makeScene($('view'), track, 7 + TRACKS.indexOf(track) * 31);
    sceneFor = track.id;
  }
  scene.resize();
  drawScene(0);
}

function start() {
  if (state !== 'ready') ready();
  state = 'lights';
  goAt = performance.now() + LIGHT * 3;
  $('panel').hidden = true;
  $('game').classList.remove('waiting');
  document.body.classList.add('rc-racing');
  focusWords();
  const box = $('game').getBoundingClientRect();
  if (!touch.matches && (box.top < 0 || box.bottom > innerHeight)) $('game').scrollIntoView({ block: 'center' });
  sound.start();
  run();
}

function pause() {
  if (state !== 'racing') return;
  state = 'paused';
  pausedAt = performance.now();
  cancelAnimationFrame(raf);
  raf = 0;
  sound.stop();
  document.body.classList.remove('rc-racing');
  $('game').classList.add('waiting');
  const go = button('Carry on', carryOn, 'btn primary');
  const row = el('div', 'rc-buttons');
  row.append(go, button('Start over', start));
  showPanel(el('h2', '', 'Paused'), row);
}

function carryOn() {
  if (state !== 'paused') return;
  goAt += performance.now() - pausedAt;
  race.lastKeyAt = 0;
  state = 'racing';
  $('panel').hidden = true;
  $('game').classList.remove('waiting');
  document.body.classList.add('rc-racing');
  focusWords();
  sound.start();
  run();
}

function run() {
  cancelAnimationFrame(raf);
  frameAt = performance.now();
  raf = requestAnimationFrame(frame);
}

/** Ease a car towards where its typing has got it to, so separate keys make a smooth drive. */
function follow(car, target, dt) {
  const EASE = 4;
  for (let left = dt; left > 0; left -= 1 / 120) {
    const step = Math.min(left, 1 / 120);
    car.v = Math.max(0, car.v + (EASE * EASE * (target - car.pos) - 2 * EASE * car.v) * step);
    car.pos += car.v * step;
  }
}
/** Where a car's typing puts it `t` ms in; past the finish it rolls on at its average speed. */
const roadAt = (keys, ms, t) => (ms != null && t >= ms ? Math.min(RUN_OUT * 0.95, ((t - ms) / ms) * race.length * PER_KEY) : 0) + keys * PER_KEY;

function frame(stamp) {
  raf = 0;
  const now = Math.max(stamp, frameAt); // a frame's time can be from just before the race carried on
  const dt = Math.min(0.1, (now - frameAt) / 1000), t = now - goAt;
  frameAt = now;
  if (state === 'lights') {
    const step = Math.min(3, Math.max(0, Math.floor(t / LIGHT) + 3));
    if (step !== lit) {
      lit = step;
      sound.light(step === 3);
      if (step === 3) state = 'racing';
      shout(['3', '2', '1', 'Go!'][step], step === 3 ? 700 : Infinity);
    }
  }
  if (state === 'racing' || state === 'coasting') {
    follow(me, roadAt(race.dist, race.ms, t), dt);
    for (const r of rivals) {
      follow(r, roadAt(distAt(r.times, t), r.ms, t), dt);
      if (state === 'racing' && !r.passed && me.pos > r.pos + PER_KEY && race.dist > 10) {
        r.passed = true;
        if (now > shoutUntil) shout(`Past ${r.called}`, 900, 'small');
      } else if (r.passed && me.pos < r.pos - PER_KEY) r.passed = false;
    }
  }
  if (now > shoutUntil) shout('');
  sound.rev(me.v);
  drawHud(t);
  drawScene(dt);
  if (state === 'coasting' && t > race.ms + COAST) return finish();
  raf = requestAnimationFrame(frame);
}

function drawScene(dt) {
  if (!scene || sceneFor !== settings.track) return;
  nitro = Math.max(0, nitro - dt / 1.2);
  const bend = me.v > 1 ? scene.bendAt(me.pos) : 0;
  let yaw = bend * 0.005, x = -bend * 0.012;
  if (skid) {
    skid.at += dt / skid.long;
    if (skid.at >= 1) skid = null;
    else {
      const p = skid.at, soft = calm.matches ? 0.25 : 1;
      yaw += skid.spin && !calm.matches ? skid.way * (0.5 - Math.cos(p * Math.PI) / 2) : skid.way * 0.17 * Math.sin(p * Math.PI * 2.5) * (1 - p) * 1.4 * soft;
      x += skid.way * 0.14 * Math.sin(p * Math.PI) * soft;
    }
  }
  scene.draw({
    pos: me.pos, speed: me.v, player: { car: settings.board || 'other', x, yaw }, rivals, nitro, skidding: skid && skid.at < 0.75 ? 1 : 0, dt, calm: calm.matches,
    waiting: state === 'ready',
  });
}

function drawHud(t) {
  const clock = race.ms ?? Math.max(0, t);
  const place = race.ms != null ? placeOf(race.ms, rivals) : 1 + rivals.filter((r) => r.pos > me.pos + 0.5).length;
  set($('place'), rivals.length ? `${state === 'ready' || state === 'lights' ? '-' : place}/${rivals.length + 1}` : 'Solo');
  set($('time'), lapTime(clock));
  set($('speed'), clock > 1500 ? String(Math.round(race.right / 5 / (clock / 60000))) : '-');
  const along = (pos) => Math.min(1, pos / (race.length * PER_KEY)).toFixed(3);
  for (const r of [me, ...rivals]) r.dot.style.setProperty('--at', along(r.pos));
  $('nitro').style.setProperty('--n', ((race.streak % NITRO_EVERY) / NITRO_EVERY).toFixed(3));
}

function shout(text, long = 0, cls = '') {
  set($('shout'), text);
  $('shout').className = `rc-shout ${cls}`;
  shoutUntil = text ? performance.now() + long : Infinity;
}

// ---------------------------------------------------------------- typing

function addWords(words) {
  for (const word of words) {
    word.node = el('span', 'rc-word');
    for (const c of word.want) word.node.append(el('span', '', c));
    wordsEl.append(word.node);
  }
}

/** Show a word's letters as typed, wrong, extra or still to come. */
function paint(word, done) {
  const { node, want, got } = word;
  while (node.children.length > Math.max(want.length, got.length)) node.lastElementChild.remove();
  while (node.children.length < got.length) node.append(el('span'));
  [...node.children].forEach((c, i) => {
    if (i >= want.length) { c.textContent = got[i]; c.className = 'extra'; } else c.className = i >= got.length ? '' : got[i] === want[i] ? 'right' : 'wrong';
  });
  node.classList.toggle('off', done && got !== want);
}

/** Slide the words so the next letter sits at the caret. */
function drawCaret() {
  const word = race.words[race.at], next = word.node.children[word.got.length], last = word.node.lastElementChild;
  for (const n of wordsEl.querySelectorAll('.now')) if (n !== word.node) n.classList.remove('now');
  word.node.classList.add('now');
  const x = next ? next.offsetLeft : last.offsetLeft + last.offsetWidth;
  wordsEl.style.transform = `translateX(${-(word.node.offsetParent === wordsEl || !next || next.offsetParent === wordsEl ? x : word.node.offsetLeft + x)}px)`;
}

/** Keep the hidden box holding exactly the word being typed. */
function sync() {
  const value = MARK + (state === 'racing' ? race.words[race.at].got : '');
  if (typed.value !== value) typed.value = value;
  if (document.activeElement === typed) typed.setSelectionRange(value.length, value.length);
}

/** Phones and Macs like to turn quotes and dashes into typographic ones. */
const plain = (text) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replaceAll('…', '...').replaceAll('\u00a0', ' ').replaceAll(MARK, '');

typed.addEventListener('input', (e) => {
  if (state !== 'racing') return sync();
  if (e.isComposing && /[´`¨ˆ˜^]$/.test(typed.value)) return; // half an accented letter: wait for the rest
  const t = Math.max(0, (e.timeStamp || performance.now()) - goAt);
  const value = plain(typed.value);
  let word = race.words[race.at], same = 0;
  while (same < word.got.length && word.got[same] === value[same]) same++;
  if (same < word.got.length) back(race, same);
  for (const char of value.slice(same)) {
    word = race.words[race.at];
    const wasSkidding = race.skid > 0, did = press(race, char, t);
    if (!did) continue;
    if (did.skid) {
      skid = { at: 0, long: wasSkidding ? 1.3 : 1, way: Math.random() < 0.5 ? -1 : 1, spin: wasSkidding };
      shout(wasSkidding ? 'Spin!' : 'Skid!', 650, 'small skid');
      sound.skid();
    }
    if (did.nitro) {
      nitro = 1;
      shout('Nitro!', 800, 'small nitro');
      sound.nitro();
    }
    if (did.next) { paint(word, true); addWords(topUp(race)); }
    if (race.ms != null) {
      state = 'coasting';
      shout('Finish!', Infinity);
      sound.finish(placeOf(race.ms, rivals) === 1);
      break;
    }
  }
  paint(race.words[race.at], false);
  sync();
  drawCaret();
});

typed.addEventListener('keydown', (e) => {
  if (e.key === 'Backspace' && (e.ctrlKey || e.altKey || e.metaKey)) { // the whole word
    e.preventDefault();
    if (state !== 'racing') return;
    back(race, 0);
    paint(race.words[race.at], false);
    sync();
    drawCaret();
  } else if (/^(Arrow(Left|Right|Up|Down)|Home|End)$/.test(e.key) || (e.repeat && e.key.length === 1)) e.preventDefault();
});
for (const type of ['paste', 'drop']) typed.addEventListener(type, (e) => e.preventDefault());
for (const type of ['pointerup', 'select']) typed.addEventListener(type, () => { if (typed.selectionStart !== typed.value.length) sync(); });
typed.addEventListener('focus', () => {
  sync();
  // a phone's keyboard takes the bottom half, so bring the road up once it has opened
  if (touch.matches) setTimeout(() => { if (document.activeElement === typed) $('game').scrollIntoView({ block: 'start' }); }, 350);
});
const away = () => { if (state === 'lights') ready(); else pause(); };
typed.addEventListener('blur', away);
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
function focusWords() { typed.focus({ preventScroll: true }); }

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.repeat) return;
  const free = e.target === document.body || e.target === typed || e.target === $('panel');
  if (!free) return;
  if (e.key === 'Escape' && state !== 'ready') {
    e.preventDefault();
    start();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (state === 'ready' || state === 'over') start();
    else if (state === 'paused') carryOn();
  }
}, true);

// ---------------------------------------------------------------- the panel over the road

function showPanel(...parts) {
  $('panel').replaceChildren(...parts);
  $('panel').hidden = false;
}

const orderList = (cars) => {
  const list = el('ol', 'rc-order');
  list.append(...cars.map((c) => {
    const li = el('li', c.me ? 'me' : ''), dot = el('i');
    dot.style.setProperty('--c', LIVERIES[c.car].css);
    li.append(dot, `${c.name}, ${lapTime(c.ms)}`);
    return li;
  }));
  return list;
};

function hints(pairs) {
  const p = el('p', 'rc-keys');
  pairs.forEach(([key, does], i) => p.append(i ? '   ' : '', el('kbd', '', key), ` ${does}`));
  return p;
}

function drawStart(track) {
  const row = el('div', 'rc-buttons');
  row.append(button('Start race', start, 'btn primary'));
  showPanel(el('h2', '', track.name), el('p', '', `${track.about}. Every right key drives the car. Slip up and you skid; ${NITRO_EVERY} clean keys in a row fire the nitro.`),
    ...(rivals.length ? [orderList([...rivals].sort((a, b) => a.ms - b.ms))] : []), row, hints([['Enter', 'start'], ['Esc', document.fullscreenElement ? 'leave full screen' : 'start over']]));
}

function finish() {
  state = 'over';
  sound.stop();
  typed.blur();
  shout('');
  document.body.classList.remove('rc-racing');
  $('game').classList.add('waiting');

  const track = trackNow(), run = { at: Date.now(), ...summary(race) }, place = placeOf(run.ms, rivals);
  ghosts = load(STORE.ghosts, ghosts); // another tab may have added some
  const before = ghostOf(ghosts, track, settings.board);
  const best = keepGhost(ghosts, track, settings.board, run, race.times);
  if (best) save(STORE.ghosts, ghosts);
  save(STORE.keys, recordKeys(load(STORE.keys, {}), race.strokes)); // the typing test's key map

  const where = onBoard(settings.board);
  const said = !before ? `Your first time here${where}. It’s now a ghost you can race.`
    : best ? `Your best time here${where}, by ${seconds(before.ms - run.ms)}. Your ghost now drives this run.`
      : before.ms === run.ms ? `Level with your best${where}.` : `${seconds(run.ms - before.ms)} off your best${where}.`;
  const title = rivals.length ? `${ordinal(place)} of ${rivals.length + 1}` : 'Finished';
  const facts = el('dl', 'rc-bigs');
  for (const [name, value] of [['Time', lapTime(run.ms)], ['Wpm', String(Math.round(run.wpm))], ['Accuracy', percent(run.acc)], [run.skids === 1 ? 'Skid' : 'Skids', String(run.skids)]]) {
    const d = el('div');
    d.append(el('dt', '', name), el('dd', '', value));
    facts.append(d);
  }
  const next = TRACKS[(TRACKS.indexOf(track) + 1) % TRACKS.length];
  const row = el('div', 'rc-buttons');
  row.append(button('Race again', start, 'btn primary'), button(`Next: ${next.name}`, () => { choose({ track: next.id }); $('panel').focus({ preventScroll: true }); }));
  const order = [...rivals, { me: true, name: 'You', car: settings.board || 'other', ms: run.ms }].sort((a, b) => a.ms - b.ms || (a.me ? -1 : 1));
  showPanel(el('h2', '', title), facts, el('p', '', said), ...(rivals.length ? [orderList(order)] : []), row, hints([['Enter', 'race again']]));
  $('panel').focus({ preventScroll: true });
  $('say').textContent = `${title}. ${lapTime(run.ms)}, ${Math.round(run.wpm)} words per minute, ${percent(run.acc)} accuracy. ${said}`;
  drawBests();
}

// ---------------------------------------------------------------- best times

function drawBests() {
  const used = ['', ...Object.keys(BOARDS)].filter((id) => TRACKS.some((t) => ghostOf(ghosts, t, id)));
  $('noBests').hidden = used.length > 0;
  $('bestTable').hidden = $('wipe').hidden = !used.length;
  const table = el('table'), head = el('tr'), body = el('tbody'), thead = el('thead');
  const th = (text, scope, id) => {
    const cell = el('th');
    cell.scope = scope;
    if (id != null) { const dot = el('i'); dot.style.setProperty('--c', LIVERIES[id || 'other'].css); cell.append(dot); }
    cell.append(text);
    return cell;
  };
  head.append(th('Track', 'col'), ...used.map((id) => th(BOARDS[id] ?? 'Not set', 'col', id)));
  thead.append(head);
  for (const track of TRACKS) {
    const row = el('tr'), times = used.map((id) => ghostOf(ghosts, track, id)), quickest = Math.min(...times.filter(Boolean).map((g) => g.ms));
    row.append(th(track.name, 'row'), ...times.map((g) => {
      const cell = el('td', g && g.ms === quickest && times.filter(Boolean).length > 1 ? 'best' : '');
      if (g) cell.append(el('b', '', lapTime(g.ms)), ' ', el('small', '', `${Math.round(g.wpm)} wpm, ${percent(g.acc)}`)); else cell.append('–');
      return cell;
    }));
    body.append(row);
  }
  table.append(thead, body);
  $('bestTable').replaceChildren(table);
}

{ // two presses to delete, as there's no way back
  const wipe = $('wipe'), text = wipe.textContent;
  let sure = 0;
  wipe.addEventListener('click', () => {
    clearTimeout(sure);
    if (wipe.textContent === text) {
      wipe.textContent = 'Press again to delete them all';
      sure = setTimeout(() => { wipe.textContent = text; }, 4000);
      return;
    }
    wipe.textContent = text;
    ghosts = {};
    save(STORE.ghosts, ghosts);
    drawBests();
    if (state === 'ready' || state === 'over') ready();
  });
}

new ResizeObserver(() => {
  if (!scene) return;
  scene.resize();
  drawCaret();
  if (!raf) drawScene(0);
}).observe($('screen'));
document.fonts?.ready.then(() => drawCaret());

drawSetup();
drawBests();
ready();
document.querySelector('.filling')?.classList.remove('filling');
