// Typing test page (typing.html): runs the tests, then shows scores and per-key figures.
// Word making and scoring are in typing-lib.js; everything is kept in this browser's localStorage.
import { LISTS, WIDE } from '../data/typing/words.js';
import { QUOTES, QUOTE_SIZES } from '../data/typing/quotes.js';
import { boards } from '../data/boards/index.js';
import { resolveKeys } from '../data/lib/layout.js';
import { lineChart } from './line-chart.js';
import { choice, menu, redraw, stats as counts, tabs } from './page.js';
import {
  LETTER_ORDER, START_LETTERS, byKey, compare, duration, lesson, letterModel, makeBackup, perSecond, practiceWords, recordKeys,
  readBackup, records, rolling, score, takeWords, testKey, testName, toCsv, whyNotKept, wordStream,
} from './typing-lib.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const button = (text, onClick, cls = 'pg-chip') => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};
const whole = (n) => String(Math.round(n));
const percent = (n) => `${n >= 99.95 ? 100 : n.toFixed(1).replace(/\.0$/, '')}%`;
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-AU')} ${n === 1 ? one : many}`;
const touch = matchMedia('(pointer: coarse)');

// ---------------------------------------------------------------- saved things

const STORE = { settings: 'mkplanner-typing', results: 'mkplanner-typing-results', keys: 'mkplanner-typing-keys' };
const KEEP = 3000; // scores; the oldest go first
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or unavailable */ }
};

const SIZES = { time: [15, 30, 60, 120], words: [10, 25, 50, 100], quote: Object.keys(QUOTE_SIZES) };
const TARGETS = [25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120];
const PRACTICE_WORDS = 30;
const BOARDS = [
  ...boards.map((b) => [b.id, b.name.replace('Bowl Keyboards ', '').replace('Qwertykeys ', '').replace('AEBoards ', '').replace(' (full size)', '')]),
  ['other', 'Another keyboard'],
];
const boardName = (id) => BOARDS.find(([b]) => b === id)?.[1] ?? 'Not set';
const TABS = ['progress', 'keys', 'keyboards', 'recent'];

const settings = { mode: 'time', time: 30, words: 25, quote: 'medium', list: 'common', punct: false, nums: false, board: '', target: 40, unlocked: START_LETTERS, measure: 'wpm', tab: 'progress' };
{
  const saved = load(STORE.settings, {});
  const ok = {
    mode: (v) => ['time', 'words', 'quote', 'practice', 'flawless'].includes(v), time: (v) => SIZES.time.includes(v),
    words: (v) => SIZES.words.includes(v), quote: (v) => SIZES.quote.includes(v), list: (v) => v in LISTS,
    punct: (v) => typeof v === 'boolean', nums: (v) => typeof v === 'boolean', board: (v) => v === '' || BOARDS.some(([b]) => b === v),
    target: (v) => TARGETS.includes(v), unlocked: Number.isInteger, measure: (v) => v === 'wpm' || v === 'acc', tab: (v) => TABS.includes(v),
  };
  for (const [k, fits] of Object.entries(ok)) if (fits(saved[k])) settings[k] = saved[k];
}
const saveSettings = () => save(STORE.settings, settings);

let results = load(STORE.results, []);
let keyStats = load(STORE.keys, {});

// ---------------------------------------------------------------- choosing a test

const config = () => {
  const { mode, list, punct, nums } = settings;
  if (mode === 'practice') return { mode };
  if (mode === 'quote') return { mode, size: settings.quote };
  return { mode, ...(mode === 'flawless' ? {} : { size: settings[mode] }), list, punct, nums };
};

/** The mouse was used last, so focus may move to the words; from the keyboard it stays put. */
let byPointer = false;
document.addEventListener('pointerdown', () => { byPointer = true; }, true);
document.addEventListener('keydown', () => { byPointer = false; }, true);

/** Once a control has been clicked, typing can carry straight on. */
function backToWords() {
  if (byPointer && !touch.matches && !test.over) focusWords();
}

function choose(change) {
  Object.assign(settings, change);
  saveSettings();
  redraw(drawSetup);
  newTest();
}

// what the words button calls each list; a phone has room for the first part
const LIST_LABELS = { common: ['Common', ' words'], everyday: ['Everyday', ' words'], wide: ['Harder', ' words'], keyboard: ['Keyboard', ' talk'] };

function drawSetup() {
  const { mode } = settings;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  const sizes = SIZES[mode] ?? [];
  $('sizes').hidden = !sizes.length;
  $('sizes').replaceChildren(...sizes.map((size) => {
    const b = choice(`size-${size}`, settings[mode] === size, '', () => { choose({ [mode]: size }); backToWords(); }, mode === 'quote' ? QUOTE_SIZES[size][0] : String(size));
    if (mode === 'time') {
      b.append(el('span', 'pg-wide', ' s'));
      b.setAttribute('aria-label', `${size} seconds`);
    }
    return b;
  }));

  $('wordMenu').hidden = mode === 'quote' || mode === 'practice';
  const [short, rest] = LIST_LABELS[settings.list];
  const added = [settings.punct && 'punctuation', settings.nums && 'numbers'].filter(Boolean);
  $('wordButton').replaceChildren(short, el('span', 'pg-wide', [rest, ...added].join(' + ')), el('span', 'pg-phone', added.length ? ` +${added.length}` : ''));
  $('wordButton').setAttribute('aria-label', `Words: ${[short + rest, ...added].join(', ')}`);
  $('wordChoices').replaceChildren(
    el('span', 'pg-lab', 'Words'),
    ...Object.entries(LISTS).map(([id, [name]]) => choice(`list-${id}`, settings.list === id, 'pg-chip', () => {
      choose({ list: id });
      openWords(false);
      if (byPointer) backToWords(); else $('wordButton').focus();
    }, name)),
    el('span', 'pg-lab', 'Add'),
    ...[['punct', 'Punctuation'], ['nums', 'Numbers']].map(([key, name]) => choice(key, settings[key], 'pg-chip', () => choose({ [key]: !settings[key] }), name)),
  );
  $('target').hidden = mode !== 'practice';
  $('target').value = settings.target;
  $('board').value = settings.board;
}

const openWords = menu($('wordMenu'));
$('target').append(...TARGETS.map((n) => new Option(`Target ${n} wpm`, n)));
$('board').append(new Option('Keyboard not set', ''), ...BOARDS.map(([id, name]) => new Option(name, id)));
for (const b of $('modes').children) b.addEventListener('click', () => { choose({ mode: b.dataset.mode }); backToWords(); });
$('target').addEventListener('change', (e) => { choose({ target: Number(e.target.value) }); backToWords(); });
$('board').addEventListener('change', (e) => {
  settings.board = e.target.value; // only a label on the scores, so the words can stay
  saveSettings();
  drawKeys();
  backToWords();
});

// ---------------------------------------------------------------- a run

const typed = $('typed');
const wordsEl = $('words');
const caret = el('span', 'ty-caret');
// Sits at the start of the hidden box so Backspace at the start of a word can be noticed on phones
// too, where there are no useful key events.
const MARK = '\u200b';
const MOST_EXTRA = 8; // letters shown past the end of a word

let test = null;
let model = null; // letterModel(WIDE), made when letter practice first needs it
let lastQuotes = [];
let nowPractising = null;

function pickQuote(size) {
  const [, min, max] = QUOTE_SIZES[size];
  const fits = QUOTES.filter((q) => q.text.length >= min && q.text.length <= max);
  const fresh = fits.filter((q) => !lastQuotes.includes(q));
  const quote = fresh[Math.floor(Math.random() * fresh.length)];
  lastQuotes = [...lastQuotes, quote].slice(-Math.floor(fits.length / 2));
  return quote;
}

/** Set up a run. `words` replays a list of words; such a run isn't kept. */
function newTest({ words = null, source = null } = {}) {
  if (test) { clearInterval(test.timer); clearTimeout(test.deadline); }
  const cfg = config();
  test = {
    cfg, repeat: Boolean(words), source, words: [], at: 0, presses: [], strokes: [], startedAt: null, lastKeyAt: 0,
    timeline: [], over: false, more: null,
  };
  nowPractising = cfg.mode === 'practice' ? lesson(keyStats, settings.target, settings.unlocked) : null;
  if (!words) {
    if (cfg.mode === 'quote') {
      const quote = pickQuote(cfg.size);
      test.source = `${quote.by}, ${quote.work}`;
      words = quote.text.split(' ');
    } else if (cfg.mode === 'practice') {
      settings.unlocked = nowPractising.count;
      saveSettings();
      model ??= letterModel(WIDE);
      words = practiceWords(WIDE, model, { letters: LETTER_ORDER.slice(0, nowPractising.count), focus: nowPractising.focus, count: PRACTICE_WORDS });
    } else {
      const stream = wordStream(LISTS[cfg.list][1], cfg);
      if (cfg.mode === 'words') words = takeWords(stream, cfg.size, cfg);
      else {
        words = takeWords(stream, 80);
        test.more = () => takeWords(stream, 40);
      }
    }
  }
  wordsEl.replaceChildren(caret);
  addWords(words);
  $('prompt').textContent = `Type: ${words.slice(0, 80).join(' ')}`;
  $('source').textContent = test.source ?? '';
  $('restart').textContent = cfg.mode === 'quote' ? 'New quote' : 'New words';
  $('run').hidden = false;
  $('result').hidden = true;
  document.body.classList.remove('ty-running');
  drawAbout();
  drawLive();
  typed.value = MARK;
  layout();
  drawHint();
}

function addWords(words) {
  for (const want of words) {
    const node = el('span', 'ty-word');
    for (const c of want) node.append(el('span', '', c));
    test.words.push({ want, got: '', done: false, slips: 0, node });
    wordsEl.append(node);
  }
}

function drawAbout() {
  const { mode } = test.cfg;
  const about = $('about');
  about.hidden = mode !== 'practice' && mode !== 'flawless';
  $('letters').hidden = mode !== 'practice';
  if (mode === 'flawless') about.textContent = 'Keep going until your first wrong key. There is no going back to fix it.';
  if (mode !== 'practice') return;
  const { letters, locked, focus, mastered } = nowPractising;
  about.replaceChildren(
    mastered ? `Every letter is at ${settings.target} wpm. Working on your slowest, ` : locked.length
      ? `A new letter joins when all of these reach ${settings.target} wpm at 90% accuracy. Working on ` : `The last few to reach ${settings.target} wpm at 90% accuracy. Working on `,
    el('b', '', focus.toUpperCase()), '.',
  );
  $('letters').replaceChildren(...letters.map((l) => {
    const chip = el('span', `ty-letter${l.letter === focus ? ' focus' : ''}${l.done ? ' done' : ''}`, l.letter.toUpperCase());
    chip.style.setProperty('--p', l.progress.toFixed(2));
    chip.title = l.wpm ? `${l.letter.toUpperCase()}: ${whole(l.wpm)} wpm, ${percent(100 * l.acc)} right` : `${l.letter.toUpperCase()}: not typed yet`;
    return chip;
  }), ...locked.map((l) => {
    const chip = el('span', 'ty-letter locked', l.toUpperCase());
    chip.title = `${l.toUpperCase()}: still to come`;
    return chip;
  }));
}

const elapsed = (now = performance.now()) => (test.startedAt == null ? 0 : now - test.startedAt);
const typedSoFar = () => test.words.slice(0, test.at + 1);

function drawLive() {
  const { mode, size } = test.cfg;
  const ms = elapsed();
  $('clock').textContent = mode === 'time' ? String(Math.max(0, Math.ceil(size - ms / 1000)))
    : mode === 'flawless' ? plural(test.presses.filter((p) => p.ok).length, 'key')
      : `${test.at}/${test.words.length}`;
  $('speed').textContent = ms > 2000 ? `${whole(score(typedSoFar(), test.presses, ms).wpm)} wpm` : '';
}

/** Fill in the speed so far at every whole second that has gone by. */
function mark(now) {
  while (elapsed(now) >= (test.timeline.length + 1) * 1000) {
    test.timeline.push(score(typedSoFar(), test.presses, (test.timeline.length + 1) * 1000).wpm);
  }
}

function begin(now) {
  test.startedAt = now;
  test.timer = setInterval(() => { mark(performance.now()); drawLive(); }, 200);
  if (test.cfg.mode === 'time') test.deadline = setTimeout(() => finish(), test.cfg.size * 1000 - (performance.now() - now));
  document.body.classList.add('ty-running');
}

/** One character typed at time `now`. */
function press(char, now) {
  const word = test.words[test.at];
  const at = word.got.length;
  if (char === ' ' && at === 0) return; // a stray second space isn't a mistake
  if (test.startedAt == null) begin(now);
  const want = word.want[at] ?? ' ';
  const ok = char === want;
  test.presses.push({ t: now - test.startedAt, ok });
  if (at <= word.want.length) test.strokes.push({ want, got: char, ms: test.lastKeyAt ? now - test.lastKeyAt : 0 });
  test.lastKeyAt = now;
  if (!ok) word.slips++;

  const last = test.at === test.words.length - 1;
  if (char === ' ' && (ok || test.cfg.mode !== 'flawless')) {
    word.done = true;
    paint(word);
    if (last) return finish(now);
    test.at++;
    if (test.more && test.words.length - test.at < 50) addWords(test.more());
  } else {
    if (at < word.want.length + MOST_EXTRA) word.got += char;
    paint(word);
    if (!ok && test.cfg.mode === 'flawless') return finish(now);
    if (last && word.got === word.want) {
      word.done = true;
      return finish(now);
    }
  }
}

/** Backspace at the start of a word goes back to the one before, if that has something to fix. */
function stepBack() {
  const before = test.words[test.at - 1];
  if (!before || before.got === before.want) return false;
  before.done = false;
  test.at--;
  test.lastKeyAt = 0;
  paint(before);
  return true;
}

/** Show a word's letters as typed, wrong, extra or still to come. */
function paint(word) {
  const { node, want, got, done } = word;
  while (node.children.length > Math.max(want.length, got.length)) node.lastElementChild.remove();
  while (node.children.length < got.length) node.append(el('span'));
  [...node.children].forEach((c, i) => {
    if (i >= want.length) { c.textContent = got[i]; c.className = 'extra'; } else c.className = i >= got.length ? (done ? 'missed' : '') : got[i] === want[i] ? 'right' : 'wrong';
  });
  node.classList.toggle('off', done && got !== want);
}

let lineHeight = 0;
function layout() {
  lineHeight = parseFloat(getComputedStyle(wordsEl).lineHeight);
  drawCaret();
}

/** Put the caret before the next letter and keep the line being typed second of the three shown. */
function drawCaret() {
  const word = test.words[Math.min(test.at, test.words.length - 1)];
  const next = word.node.children[word.got.length];
  const last = word.node.lastElementChild;
  const x = next ? next.offsetLeft : last.offsetLeft + last.offsetWidth;
  const y = word.node.offsetTop;
  caret.style.transform = `translate(${x}px, ${y}px)`;
  const row = Math.round(y / lineHeight);
  wordsEl.style.transform = `translateY(${-Math.max(0, row - 1) * lineHeight}px)`;
}

/** Keep the hidden box holding exactly the word being typed. */
function sync() {
  const value = MARK + (test.over ? '' : test.words[test.at].got);
  if (typed.value !== value) typed.value = value;
  if (document.activeElement === typed) typed.setSelectionRange(value.length, value.length);
}

/** Phones and Macs like to turn quotes and dashes into typographic ones. */
const plain = (text) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replaceAll('…', '...').replaceAll('\u00a0', ' ').replaceAll(MARK, '');

typed.addEventListener('input', (e) => {
  if (test.over) return sync();
  // half an accented letter: wait for the rest of it
  if (e.isComposing && /[´`¨ˆ˜^]$/.test(typed.value)) return;
  const now = e.timeStamp || performance.now();
  if (test.cfg.mode === 'time' && test.startedAt != null && elapsed(now) >= test.cfg.size * 1000) return finish();
  mark(now);
  const word = test.words[test.at];
  const value = plain(typed.value);
  if (!typed.value.startsWith(MARK) && !value && !word.got) {
    if (test.cfg.mode !== 'flawless') stepBack();
  } else {
    let same = 0;
    while (same < word.got.length && word.got[same] === value[same]) same++;
    if (same < word.got.length) {
      word.got = word.got.slice(0, same);
      test.lastKeyAt = 0; // the next key follows a correction, so its time says nothing
      paint(word);
    }
    for (const char of value.slice(same)) {
      press(char, now);
      if (test.over) return;
    }
  }
  sync();
  drawCaret();
  drawLive();
  document.body.classList.toggle('ty-running', test.startedAt != null);
});

typed.addEventListener('keydown', (e) => {
  if (test.over) return;
  if (e.key === 'Backspace' && (e.ctrlKey || e.altKey || e.metaKey)) { // the whole word
    e.preventDefault();
    const word = test.words[test.at];
    if (test.cfg.mode === 'flawless') return;
    if (word.got || stepBack()) {
      const target = test.words[test.at];
      target.got = '';
      test.lastKeyAt = 0;
      paint(target);
      sync();
      drawCaret();
    }
  } else if (/^(Arrow(Left|Right|Up|Down)|Home|End)$/.test(e.key) || (e.repeat && e.key.length === 1)) e.preventDefault();
});
for (const type of ['paste', 'drop']) typed.addEventListener(type, (e) => e.preventDefault());
for (const type of ['pointerup', 'select']) typed.addEventListener(type, () => { if (typed.selectionStart !== typed.value.length) sync(); });

function drawHint() {
  const focused = document.activeElement === typed;
  const hint = $('startHint');
  hint.hidden = focused || test.over;
  hint.textContent = test.startedAt != null ? (touch.matches ? 'Tap to carry on' : 'Click to carry on')
    : touch.matches ? 'Tap here to start' : 'Click here or start typing';
  $('card').classList.toggle('waiting', !hint.hidden);
}
typed.addEventListener('focus', () => {
  sync();
  drawHint();
  // a phone's keyboard takes the bottom half, so bring the words up once it has opened
  if (touch.matches) setTimeout(() => { if (document.activeElement === typed) $('card').scrollIntoView({ block: 'start' }); }, 350);
});
typed.addEventListener('blur', drawHint);
function focusWords() { typed.focus({ preventScroll: true }); }

/** Scroll back to the test when it's out of sight. */
function showCard() {
  const { top } = $('card').getBoundingClientRect();
  if (top < 0 || top > innerHeight * 0.6) $('card').scrollIntoView({ block: 'center' });
}

/** Start over from a key or button, ready to type. */
function restart(options) {
  newTest(options);
  focusWords();
  showCard();
}
$('restart').addEventListener('click', () => restart());

let finishedAt = -Infinity;
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  const on = e.target;
  const field = on !== typed && on.closest?.('select, textarea, input:not([type=checkbox])');
  if (test.over && performance.now() - finishedAt < 1200 && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')) {
    e.preventDefault(); // still typing when the time ran out
  } else if (e.key === 'Escape' && !field) {
    if (on.closest?.('.pg-menu.open')) return; // that closes the menu
    e.preventDefault();
    restart();
  } else if (test.over) {
    if (e.key === 'Enter' && (on === document.body || on === $('result'))) { e.preventDefault(); restart(); }
  } else if (e.key.length === 1 && on !== typed && !field && !(e.key === ' ' && on !== document.body)) {
    focusWords(); // and the key lands in the box
    showCard();
  }
}, true);

// everything but the words fades while typing; moving the mouse brings it back
document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') document.body.classList.remove('ty-running'); });
addEventListener('resize', () => { if (!test.over) layout(); });
document.fonts?.ready.then(() => { if (!test.over) layout(); });

// ---------------------------------------------------------------- the end of a run

function finish(now = performance.now()) {
  if (test.over) return;
  test.over = true;
  clearInterval(test.timer);
  clearTimeout(test.deadline);
  finishedAt = performance.now();
  const { cfg } = test;
  const ms = cfg.mode === 'time' ? cfg.size * 1000 : Math.max(1, now - test.startedAt);
  const words = typedSoFar();
  const s = score(words, test.presses, ms);
  const two = (n) => Math.round(n * 100) / 100;
  const result = {
    at: Date.now(), ...cfg, wpm: two(s.wpm), raw: two(s.raw), acc: two(s.acc), cons: two(s.cons), ms: Math.round(ms),
    keys: test.presses.length, slips: s.slips, board: settings.board,
  };
  if (cfg.mode === 'flawless') {
    result.streak = test.presses.length - s.slips;
    result.wpm = result.raw = two(result.streak / 5 / (ms / 60000));
  }
  if (test.source) result.source = test.source;

  const times = [0, ...test.presses.map((p) => p.t), ms];
  const idleMs = Math.max(...times.slice(1).map((t, i) => t - times[i]));
  const notKept = whyNotKept(result, { repeat: test.repeat, idleMs });
  results = load(STORE.results, results); // another tab may have added some
  keyStats = load(STORE.keys, keyStats);
  const compared = compare(result, results);
  if (!notKept) {
    results = [...results, result].slice(-KEEP);
    save(STORE.results, results);
  }
  let joined = [];
  if (cfg.mode === 'flawless' || result.acc >= 50) {
    recordKeys(keyStats, test.strokes);
    save(STORE.keys, keyStats);
    if (cfg.mode === 'practice') {
      const next = lesson(keyStats, settings.target, settings.unlocked);
      joined = LETTER_ORDER.slice(settings.unlocked, next.count);
      settings.unlocked = next.count;
      saveSettings();
    }
  }

  document.body.classList.remove('ty-running');
  typed.blur();
  drawResult({ result, chars: s.chars, words, ms, notKept, compared, joined });
  drawScores();
  drawKeys();
}

const spoken = (char) => (char === ' ' ? 'space' : char);

/** One or two sentences on how the run went. */
function verdict({ result, notKept, compared, joined }) {
  const out = [];
  if (joined.length) out.push(`${joined.map((l) => l.toUpperCase()).join(', ')} ${joined.length === 1 ? 'joins' : 'join'} your letters.`);
  if (notKept) return [...out, notKept];
  const { before, best, avgWpm, avgAcc } = compared;
  if (result.mode === 'flawless') {
    if (compared.longest) out.push(`Your longest run yet. The best before was ${best.streak}.`);
    else if (before) out.push(`Your best is ${plural(best.streak, 'key')}.`);
    return out;
  }
  if (!before) return [...out, 'Your first go at this test. Do a few more to see how you compare.'];
  if (compared.fastest) out.push(`Your fastest yet. The best before was ${whole(best.wpm)} wpm.`);
  if (compared.cleanest) out.push('Your most accurate yet.');
  if (!compared.fastest) {
    const d = Math.round(result.wpm) - Math.round(avgWpm); // so it adds up with the numbers shown
    out.push(`${d ? `${Math.abs(d)} wpm ${d > 0 ? 'faster' : 'slower'} than` : 'Level with'} your recent average of ${whole(avgWpm)} wpm and ${percent(avgAcc)}.`);
  }
  return out;
}

function wrongKeys(strokes) {
  const pairs = new Map();
  for (const { want, got } of strokes) if (want !== got) pairs.set(want + got, (pairs.get(want + got) ?? 0) + 1);
  return [...pairs].sort((a, b) => b[1] - a[1]).map(([[want, got], n]) => ({ want, got, n }));
}

function drawResult({ result, chars, words, ms, notKept, compared, joined }) {
  const box = $('result');
  const flawless = result.mode === 'flawless';
  const { strokes, presses, timeline, source } = test;

  const big = (value, unit, badge) => {
    const n = el('div', 'ty-big');
    n.append(el('b', '', value), el('span', '', unit));
    if (badge) n.lastChild.append(el('em', 'badge new', badge));
    return n;
  };
  const bigs = el('div', 'ty-bigs');
  if (flawless) bigs.append(big(whole(result.streak), result.streak === 1 ? 'key without a mistake' : 'keys without a mistake', !notKept && compared.longest && 'New best'), big(whole(result.wpm), 'wpm'));
  else bigs.append(big(whole(result.wpm), 'wpm', !notKept && compared.fastest && 'Fastest yet'), big(percent(result.acc), 'accuracy', !notKept && compared.cleanest && 'Cleanest yet'));

  const said = verdict({ result, notKept, compared, joined });
  const facts = el('dl', 'ty-facts');
  const fact = (name, value) => { const d = el('div'); d.append(el('dt', '', name), el('dd', '', value)); facts.append(d); };
  fact('Test', testName(result));
  if (!flawless) {
    fact('Raw speed', `${whole(result.raw)} wpm`);
    fact('Consistency', `${whole(result.cons)} / 100`);
    fact('Letters', [`${chars.right} right`, chars.wrong && `${chars.wrong} wrong`, chars.extra && `${chars.extra} extra`, chars.missed && `${chars.missed} missed`].filter(Boolean).join(', '));
  }
  if (result.mode !== 'time') fact('Time', ms < 60000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`);
  if (result.board) fact('Keyboard', boardName(result.board));
  if (source) fact('From', source);

  const top = el('div', 'ty-top');
  top.append(bigs);
  if (said.length) top.append(el('p', 'ty-verdict', said.join(' ')));
  const more = el('div', 'ty-more');
  more.append(facts);

  const wrong = wrongKeys(strokes);
  if (wrong.length) {
    const p = el('p', 'ty-wrong');
    if (flawless) {
      const w = words[words.length - 1];
      p.append('You pressed ', el('kbd', '', spoken(wrong[0].got)), ' instead of ', el('kbd', '', spoken(wrong[0].want)), ` in “${w.want}”.`);
    } else {
      p.append('Wrong keys: ');
      wrong.slice(0, 4).forEach(({ want, got, n }, i) => p.append(i ? ', ' : '', el('kbd', '', spoken(got)), ' for ', el('kbd', '', spoken(want)), n > 1 ? ` ${n} times` : ''));
      if (wrong.length > 4) p.append(` and ${wrong.length - 4} more`);
      p.append('.');
    }
    more.append(p);
  }

  const seconds = perSecond(presses, ms);
  const pace = el('div', 'ty-pace');
  let plot = null;
  if (!flawless && seconds.length >= 5) {
    const raw = seconds.map((_, i) => {
      const near = seconds.slice(Math.max(0, i - 1), i + 2); // evened out a little, or it's all spikes
      return near.reduce((n, s) => n + s.raw, 0) / near.length;
    });
    const sofar = seconds.map((_, i) => (i === seconds.length - 1 ? result.wpm : timeline[i] ?? result.wpm));
    plot = el('div');
    const table = el('details', 'pg-more ty-details');
    table.append(el('summary', '', 'Second by second'), makeTable(['Second', 'Speed so far', 'Speed right then', 'Wrong keys'],
      seconds.map((s, i) => [String(i + 1), `${whole(sofar[i])} wpm`, `${whole(raw[i])} wpm`, s.slips ? String(s.slips) : ''])));
    pace.append(plot, table);
    plot.draw = () => lineChart(plot, {
      title: 'Your pace, in words per minute', label: `Speed through the test, ending at ${whole(result.wpm)} words per minute. The table below has every second.`,
      points: seconds.map((_, i) => ({ name: `Second ${i + 1}`, short: String(i + 1) })),
      series: [{ name: 'Speed right then', values: raw, as: 'line', tone: 'quiet' }, { name: 'Speed so far', values: sofar, as: 'line', tone: 'main' }],
      slips: seconds.map((s) => s.slips), unit: ' wpm', min: 0,
    });
  }

  const missed = [...new Set(words.filter((w) => w.slips || (w.done && w.got !== w.want)).map((w) => w.want))];
  const all = test.words.map((w) => w.want);
  const buttons = el('div', 'ty-acts');
  buttons.append(button('Next test', () => restart(), 'pg-chip big dark'));
  buttons.lastChild.append(el('kbd', 'pg-wide', 'Enter'));
  if (!flawless) buttons.append(button('Same words again', () => restart({ words: all, source }), 'pg-chip big'));
  if (missed.length && !flawless) {
    buttons.append(button(missed.length === 1 ? 'Practise the missed word' : `Practise ${missed.length} missed words`, () => {
      // each word three times over, never twice running unless it's the only one
      restart({ words: [0, 1, 2].flatMap((i) => [...missed.slice(i % missed.length), ...missed.slice(0, i % missed.length)]) });
    }, 'pg-chip big'));
  }

  box.replaceChildren(top, buttons, more, ...(plot ? [pace] : []));
  box.classList.toggle('two', Boolean(plot));
  $('run').hidden = true;
  box.hidden = false;
  plot?.draw();
  box.focus({ preventScroll: true });
  if ($('card').getBoundingClientRect().top < 0 || $('card').getBoundingClientRect().bottom > innerHeight) $('card').scrollIntoView({ block: 'nearest' });
  $('say').textContent = `${flawless ? plural(result.streak, 'key') + ' without a mistake' : `${whole(result.wpm)} words per minute, ${percent(result.acc)} accuracy`}. ${said.join(' ')}`;
}

// ---------------------------------------------------------------- scores

/** Rows of text (or nodes) under headings; the first column names the row. A phone skips headings ending in *. */
function makeTable(heads, rows, caption) {
  const extra = heads.map((h) => h.endsWith('*'));
  const wrap = el('div', 'ty-table');
  const table = el('table');
  if (caption) table.append(el('caption', '', caption));
  const tr = el('tr');
  tr.append(...heads.map((h, i) => { const th = el('th', extra[i] ? 'extra' : '', h.replace('*', '')); th.scope = 'col'; return th; }));
  const thead = el('thead');
  thead.append(tr);
  const body = el('tbody');
  for (const row of rows) {
    const line = el('tr');
    row.forEach((cell, i) => {
      const td = el(i ? 'td' : 'th', extra[i] ? 'extra' : '');
      if (!i) td.scope = 'row';
      td.append(typeof cell === 'string' ? cell.replace(/ (wpm|keys?)$/, '\u00a0$1') : cell);
      line.append(td);
    });
    body.append(line);
  }
  table.append(thead, body);
  wrap.append(table);
  return wrap;
}

const when = (at) => new Date(at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const day = (at) => new Date(at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
const average = (list, k) => list.reduce((n, r) => n + r[k], 0) / list.length;
let shown = 10; // rows of history

// ---- the four tabs

const showTab = tabs($('tabs'), openTab);

function openTab(id) {
  settings.tab = id;
  saveSettings();
  showTab(id);
  drawTools();
  backToWords();
}

/** What sits beside the tabs: which scores to show, or how to colour the keys. */
function drawTools() {
  $('filters').hidden = settings.tab === 'keys' || !results.length;
  $('keyTools').hidden = settings.tab !== 'keys' || $('keyBody').hidden;
}

/** A link such as typing.html#keys opens that tab. */
function followLink() {
  const id = location.hash.slice(1);
  if (!TABS.includes(id)) return;
  openTab(id);
  $('scores').scrollIntoView({ block: 'start' });
}
addEventListener('hashchange', followLink);

function fillFilter(select, first, options) {
  const was = select.value;
  select.replaceChildren(new Option(first, 'all'), ...options.map(([v, name]) => new Option(name, v)));
  select.value = options.some(([v]) => v === was) ? was : 'all';
}

const nothing = (text) => el('p', 'ty-empty', text);
const NO_MATCH = 'No scores match. Try a longer time or another test.';

function tile(name, value, unit, ...notes) {
  const t = el('div', 'ty-tile');
  const v = el('div', 'ty-value', value);
  if (unit) v.append(el('span', '', unit));
  t.append(el('div', 'ty-name', name), v, ...notes.map((note) => el('div', 'ty-note', note)));
  return t;
}

function drawScores() {
  drawTools();
  const all = records(results);
  const lately = results.filter((r) => r.mode !== 'flawless').slice(-10);
  $('summary').replaceChildren(...counts([
    results.length && [results.length.toLocaleString('en-AU'), results.length === 1 ? 'test' : 'tests'],
    all.fastest && [whole(all.fastest.wpm), 'wpm best'],
    lately.length > 1 && [whole(average(lately, 'wpm')), `wpm last ${lately.length}`],
  ].filter(Boolean)));
  for (const id of ['csv', 'wipe']) $(id).hidden = !results.length;
  $('backup').hidden = !results.length && !Object.keys(keyStats).length;
  if (!results.length) {
    $('tiles').replaceChildren(nothing('Finish a test and your speed, accuracy and personal bests show up here.'));
    $('trends').hidden = true;
    $('bests').replaceChildren();
    $('keyboards').replaceChildren(nothing('Pick the keyboard you’re typing on, above the test, and its scores show up here to compare with your others.'));
    $('history').replaceChildren(nothing('Every test you finish is listed here.'));
    $('more').hidden = true;
    return;
  }

  const kinds = new Map();
  for (const r of results) {
    const key = testKey(r);
    const kind = kinds.get(key) ?? { name: testName(r), n: 0 };
    kind.n++;
    kinds.set(key, kind);
  }
  fillFilter($('fTest'), 'All tests', [...kinds].sort((a, b) => b[1].n - a[1].n).map(([key, k]) => [key, k.name]));
  const used = [...new Set(results.map((r) => r.board))];
  fillFilter($('fBoard'), 'All keyboards', used.map((id) => [id || 'none', boardName(id)]));
  $('fBoard').hidden = used.length < 2;

  const days = Number($('fSince').value);
  const list = results.filter((r) => ($('fTest').value === 'all' || testKey(r) === $('fTest').value)
    && ($('fBoard').value === 'all' || (r.board || 'none') === $('fBoard').value)
    && (!days || Date.now() - r.at < days * 86400000));

  const best = records(list);
  const runs = list.filter((r) => r.mode !== 'flawless');
  const tiles = [];
  if (runs.length) {
    const last = runs.slice(-10);
    tiles.push(
      tile('Fastest', whole(best.fastest.wpm), 'wpm', `${testName(best.fastest)}, ${day(best.fastest.at)}`),
      tile('Most accurate', percent(best.cleanest.acc), '', `at ${whole(best.cleanest.wpm)} wpm, ${testName(best.cleanest)}`),
      tile(last.length === 1 ? 'Last test' : `Last ${last.length} tests`, whole(average(last, 'wpm')), 'wpm', `${percent(average(last, 'acc'))} accuracy on average`),
    );
  }
  if (best.longest) tiles.push(tile('Longest without a mistake', whole(best.longest.streak), best.longest.streak === 1 ? 'key' : 'keys', `at ${whole(best.longest.wpm)} wpm, ${day(best.longest.at)}`));
  if (list.length) tiles.push(tile('Tests', list.length.toLocaleString('en-AU'), '', `${duration(list.reduce((n, r) => n + r.ms, 0))} of typing`));
  $('tiles').replaceChildren(...(tiles.length ? tiles : [nothing(NO_MATCH)]));

  drawTrends(list, runs);
  drawBests(list, kinds);
  drawBoards(runs);
  drawRecent(list);
}

function drawTrends(list, runs) {
  const box = $('trends');
  const streaks = !runs.length;
  const data = streaks ? list : runs;
  box.hidden = data.length < 3;
  if (box.hidden) return;
  if (!box.children.length) {
    for (let i = 0; i < 2; i++) { const card = el('div', 'ty-card'); card.append(el('div')); box.append(card); }
  }
  const [left, right] = [...box.children].map((card) => card.firstChild);
  const points = data.map((r, i) => ({ name: `${testName(r)}, ${when(r.at)}`, short: String(i + 1) }));
  const chart = (holder, title, key, more) => {
    const values = data.map((r) => r[key]);
    const mean = rolling(values);
    lineChart(holder, {
      title, label: `${title}, test by test. The average of the last ten is ${(more.format ?? whole)(mean.at(-1))}. The table of recent tests has each one.`,
      points, room: 10,
      series: [{ name: 'Each test', values, as: 'dots', tone: 'quiet' }, { name: 'Average of 10', values: mean, as: 'line', tone: 'main' }], ...more,
    });
  };
  if (streaks) chart(left, 'Keys without a mistake', 'streak', { min: 0 });
  else chart(left, 'Speed, in words per minute', 'wpm', { unit: ' wpm' });
  if (streaks) chart(right, 'Speed, in words per minute', 'wpm', { unit: ' wpm' });
  else {
    const lowest = Math.min(...data.map((r) => r.acc));
    chart(right, 'Accuracy', 'acc', { max: 100, min: Math.floor(Math.min(90, lowest) / 5) * 5, format: percent });
  }
}

/** Each kind of test's records, once there's more than one kind. */
function drawBests(list, kinds) {
  const byTest = new Map();
  for (const r of list) byTest.set(testKey(r), [...(byTest.get(testKey(r)) ?? []), r]);
  $('bests').replaceChildren(...(byTest.size < 2 ? [] : [makeTable(['Test', 'Fastest', 'Most accurate', 'Average*', 'Done'], [...byTest].sort((a, b) => b[1].length - a[1].length).map(([key, rs]) => {
    const r = records(rs);
    return [kinds.get(key).name, ...(rs[0].mode === 'flawless' ? [`${whole(r.longest.wpm)} wpm`, plural(r.longest.streak, 'key'), `${whole(average(rs, 'streak'))} keys`]
      : [`${whole(r.fastest.wpm)} wpm`, percent(r.cleanest.acc), `${whole(average(rs, 'wpm'))} wpm, ${percent(average(rs, 'acc'))}`]), String(rs.length)];
  }), 'Personal bests')]));
}

/** My keyboards side by side, the fastest on average first. */
function drawBoards(runs) {
  const mine = [...new Set(runs.filter((r) => r.board).map((r) => r.board))]
    .map((id) => ({ id, rs: runs.filter((r) => r.board === id) }))
    .sort((a, b) => average(b.rs, 'wpm') - average(a.rs, 'wpm'));
  const tiles = el('div', 'ty-tiles');
  tiles.append(...mine.map(({ id, rs }) => tile(boardName(id), whole(average(rs, 'wpm')), 'wpm',
    `${rs.length > 1 ? `Average of ${rs.length} tests` : 'One test'}, ${percent(average(rs, 'acc'))} accuracy`, `Fastest ${whole(Math.max(...rs.map((r) => r.wpm)))} wpm`)));
  $('keyboards').replaceChildren(...(mine.length ? [tiles] : []), ...(mine.length > 1 ? [] : [nothing(
    !runs.length ? NO_MATCH : mine.length ? 'Pick another keyboard above the test, and its scores show up here beside these.' : 'Pick the keyboard you’re typing on, above the test, and its scores show up here to compare with your others.',
  )]));
}

function drawRecent(list) {
  $('history').replaceChildren(!list.length ? nothing(NO_MATCH) : makeTable(['When', 'Test', 'Speed', 'Accuracy', 'Consistency*', 'Keyboard*', ''], list.slice(-shown).reverse().map((r) => {
    const drop = button('×', () => {
      results = load(STORE.results, results).filter((x) => x.at !== r.at);
      save(STORE.results, results);
      drawScores();
    }, 'x');
    drop.setAttribute('aria-label', `Delete the score from ${when(r.at)}`);
    drop.title = 'Delete this score';
    return [when(r.at), testName(r), `${whole(r.wpm)} wpm`, r.mode === 'flawless' ? plural(r.streak, 'key') : percent(r.acc), r.mode === 'flawless' ? '' : whole(r.cons), r.board ? boardName(r.board) : '', drop];
  })));
  $('more').hidden = list.length <= shown;
  $('more').textContent = `Show ${Math.min(20, list.length - shown)} more`;
}

$('more').addEventListener('click', () => { shown += 20; drawScores(); });
for (const id of ['fTest', 'fBoard', 'fSince']) $(id).addEventListener('change', () => { shown = 10; drawScores(); backToWords(); });

$('csv').addEventListener('click', () => {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([toCsv(results, (id) => (id ? boardName(id) : ''))], { type: 'text/csv' }));
  a.download = 'typing-scores.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('backup').addEventListener('click', () => {
  const now = new Date(), two = (n) => String(n).padStart(2, '0');
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([makeBackup({ results, keys: keyStats, unlocked: settings.unlocked }, now)], { type: 'application/json' }));
  a.download = `typing-backup-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

const tell = (text, ...buttons) => $('restoring').replaceChildren(...(text ? [el('span', '', text)] : []), ...buttons);
$('restore').addEventListener('click', () => $('backupFile').click());
$('backupFile').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  if (!file) return;
  tell();
  try {
    const back = readBackup(await file.text());
    const from = back.at ? ` from ${back.at.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
    const go = button('Replace my scores', () => restore(back), 'pg-chip dark');
    tell(`This backup${from} has ${plural(back.results.length, 'test')} and ${plural(Object.keys(back.keys).length, 'key')}. It replaces the ${plural(results.length, 'test')} here now.`,
      go, button('Cancel', () => { tell(); $('restore').focus(); }, 'pg-chip'));
    go.focus();
  } catch (error) { tell(error.message); }
  e.target.value = ''; // so the same file can be picked again
});

/** Put scores and key figures in place of the ones here. All or nothing, in case the browser is out of room. */
function putBack({ results: runs, keys, unlocked }) {
  const names = [STORE.results, STORE.keys], before = names.map((name) => localStorage.getItem(name));
  try {
    localStorage.setItem(STORE.results, JSON.stringify(runs));
    localStorage.setItem(STORE.keys, JSON.stringify(keys));
  } catch (error) {
    names.forEach((name) => localStorage.removeItem(name));
    names.forEach((name, i) => { if (before[i] !== null) localStorage.setItem(name, before[i]); });
    throw error;
  }
  results = runs;
  keyStats = keys;
  settings.unlocked = unlocked;
  saveSettings();
  drawScores();
  drawKeys();
}

function restore(back) {
  const was = { results, keys: keyStats, unlocked: settings.unlocked };
  try { putBack(back); } catch { tell('This browser wouldn’t save the backup, so nothing has changed.'); return; }
  const undo = button('Undo', () => {
    try { putBack(was); tell('Undone. Your scores are back as they were.'); } catch { tell('This browser wouldn’t undo it.'); }
  }, 'pg-chip');
  tell('Restored.', undo);
  undo.focus();
}

let sure = 0;
$('wipe').addEventListener('click', (e) => {
  clearTimeout(sure);
  if (!e.target.dataset.sure) { // ask once more, on the button itself
    e.target.dataset.sure = '1';
    e.target.textContent = 'Really delete them all?';
    sure = setTimeout(() => { delete e.target.dataset.sure; e.target.textContent = 'Delete all scores'; }, 4000);
    return;
  }
  delete e.target.dataset.sure;
  e.target.textContent = 'Delete all scores';
  results = [];
  keyStats = {};
  settings.unlocked = START_LETTERS;
  save(STORE.results, results);
  save(STORE.keys, keyStats);
  saveSettings();
  drawScores();
  drawKeys();
});

// ---------------------------------------------------------------- keys

const LABELS = { space: 'space', semicolon: ';', quote: "'", comma: ',', period: '.', slash: '/', minus: '-', equal: '=', lbracket: '[', rbracket: ']', backslash: '\\', grave: '`' };
const keyLabel = (id) => LABELS[id] ?? id.toUpperCase();
const ENOUGH = { wpm: 5, acc: 10 }; // presses before a key gets a colour
const tip = $('tip');
const small = matchMedia('(max-width: 1023px)'); // room for just the main block of keys
small.addEventListener('change', () => drawKeys());

function drawKeys() {
  const stats = byKey(keyStats);
  const measure = settings.measure;
  const known = [...stats.values()].filter((k) => (measure === 'wpm' ? k.tn : k.n) >= ENOUGH[measure]);
  $('noKeys').hidden = known.length > 0;
  $('keyBody').hidden = !known.length;
  drawTools();
  if (!known.length) return;
  for (const b of $('measure').children) b.setAttribute('aria-pressed', String(b.dataset.measure === measure));

  // 0 (best) to 1 (worst). Speed is spread over your own range, on the time each key takes, less
  // the slowest few so that one odd key doesn't wash out the rest; accuracy runs from no mistakes
  // to 10% missed, or worse if there is worse.
  const slow = known.map((k) => k.ms).sort((a, b) => a - b);
  const from = slow[0], to = slow[Math.max(0, Math.ceil(slow.length * 0.95) - 1)];
  const worst = Math.max(0.1, ...known.map((k) => k.er));
  const heat = (k) => (measure === 'wpm' ? (to > from ? Math.min(1, (k.ms - from) / (to - from)) : 0) : k.er / worst);
  const scale = el('span', 'ty-ramp');
  const slowEnd = `${whole(12000 / to)} ${whole(12000 / slow.at(-1)) < whole(12000 / to) ? 'or slower' : 'wpm'}`;
  $('scale').replaceChildren(measure === 'wpm' ? `${whole(12000 / from)} wpm` : '100%', scale, measure === 'wpm' ? slowEnd : percent(100 - 100 * worst));

  const map = $('map');
  const board = boards.find((b) => b.id === settings.board) ?? boards.find((b) => b.id === 'neo65');
  const keys = resolveKeys(board).filter((k) => !small.matches || k.cluster === 'main');
  const x0 = Math.min(...keys.map((k) => k.x)), y0 = Math.min(...keys.map((k) => k.y));
  const w = Math.max(...keys.map((k) => k.x + k.w)) - x0, h = Math.max(...keys.map((k) => k.y + k.h)) - y0;
  const plate = el('div', 'ty-plate');
  plate.style.aspectRatio = `${w} / ${h}`;
  plate.style.setProperty('--u', String(w));
  plate.tabIndex = 0;
  plate.setAttribute('role', 'img');
  plate.setAttribute('aria-label', `${boardName(board.id)} with each key coloured by ${measure === 'wpm' ? 'speed' : 'accuracy'}. The table below has the figures.`);
  const live = [];
  let on = null; // the key picked with the arrow keys or a tap, whose figures stay up
  const pick = (next) => { on?.node.classList.remove('on'); on = next; if (on) { on.node.classList.add('on'); showTip(on.node, on.s); } else hideTip(); };
  for (const k of keys) {
    const node = el('div', 'ty-key', k.id === 'space' ? '' : k.label);
    Object.assign(node.style, { left: `${(100 * (k.x - x0)) / w}%`, top: `${(100 * (k.y - y0)) / h}%`, width: `${(100 * k.w) / w}%`, height: `${(100 * k.h) / h}%` });
    const s = k.cluster === 'numpad' ? null : stats.get(k.id);
    if (s && known.includes(s)) {
      const t = heat(s);
      node.style.setProperty('--t', t.toFixed(3));
      node.classList.add('known');
      if (t > 0.7) node.classList.add('hot');
      const key = { node, s, cx: k.x + k.w / 2, cy: k.y };
      live.push(key);
      node.addEventListener('pointerenter', () => showTip(node, s));
      node.addEventListener('pointerleave', () => { if (on) showTip(on.node, on.s); else hideTip(); });
      node.addEventListener('click', () => pick(key));
    } else if (k.label.length > 1 || k.cluster !== 'main') node.classList.add('dull');
    plate.append(node);
  }
  plate.addEventListener('blur', () => pick(null));
  plate.addEventListener('keydown', (e) => { // arrow keys walk over the keys
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    if (!on) return pick(live[0]);
    const ahead = live.filter((k) => (d[0] ? k.cy === on.cy && (k.cx - on.cx) * d[0] > 0 : (k.cy - on.cy) * d[1] > 0));
    if (ahead.length) pick(ahead.reduce((a, b) => (Math.hypot(b.cx - on.cx, 3 * (b.cy - on.cy)) < Math.hypot(a.cx - on.cx, 3 * (a.cy - on.cy)) ? b : a)));
  });
  map.replaceChildren(plate);

  /** The four keys that most need work: each one's figure, and what gets hit instead. */
  const toFix = (title, list, figure) => {
    const box = el('div');
    const rows = el('ul');
    for (const k of list) {
      const row = el('li');
      row.append(el('kbd', '', keyLabel(k.id)), el('b', '', figure(k)));
      rows.append(row);
    }
    box.append(el('h3', 'pg-lab', title), rows);
    return box;
  };
  const slowest = [...stats.values()].filter((k) => k.tn >= ENOUGH.wpm).sort((a, b) => a.wpm - b.wpm).slice(0, 4);
  const missed = [...stats.values()].filter((k) => k.n >= ENOUGH.acc && k.er >= 0.02).sort((a, b) => b.er - a.er).slice(0, 4);
  $('weak').replaceChildren(...[
    slowest.length > 3 && toFix('Slowest', slowest, (k) => `${whole(k.wpm)} wpm`),
    missed.length && toFix('Most missed', missed, (k) => `${percent(100 * k.er)}${k.instead ? `, often ${keyLabel(k.instead)}` : ''}`),
  ].filter(Boolean));
  $('drawn').textContent = settings.board === board.id ? `Shown on your ${boardName(board.id)}.` : `Shown on a ${boardName(board.id)}. Pick your keyboard above the test to see it on that.`;

  $('keyTable').replaceChildren(makeTable(['Key', 'Speed', 'Accuracy', 'Presses', 'Often hit instead'], [...stats.values()].sort((a, b) => b.n - a.n)
    .map((k) => [keyLabel(k.id), k.tn ? `${whole(k.wpm)} wpm` : '', percent(k.acc), k.n.toLocaleString('en-AU'), k.instead ? keyLabel(k.instead) : ''])));
}

function showTip(node, s) {
  tip.replaceChildren(el('b', '', `${keyLabel(s.id)}  ${s.tn ? `${whole(s.wpm)} wpm` : ''}`), el('div', '', `${percent(s.acc)} right lately, ${plural(s.n, 'press', 'presses')}`));
  if (s.instead) tip.append(el('div', '', `Often ${keyLabel(s.instead)} instead`));
  tip.hidden = false;
  const r = node.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
  tip.style.top = `${r.top - tip.offsetHeight - 6 < 8 ? r.bottom + 6 : r.top - tip.offsetHeight - 6}px`;
}
function hideTip() { tip.hidden = true; }
addEventListener('scroll', hideTip, { passive: true });

for (const b of $('measure').children) b.addEventListener('click', () => { settings.measure = b.dataset.measure; saveSettings(); drawKeys(); backToWords(); });
$('drill').addEventListener('click', () => {
  settings.mode = 'practice';
  saveSettings();
  drawSetup();
  restart();
});

// scores added in another tab
addEventListener('storage', (e) => {
  if (e.key === STORE.results) { results = load(STORE.results, []); drawScores(); }
  if (e.key === STORE.keys) { keyStats = load(STORE.keys, {}); drawKeys(); }
});

// ---------------------------------------------------------------- start

document.querySelector('.filling')?.classList.remove('filling'); // before focusWords: hidden things can't take focus
drawSetup();
newTest();
showTab(settings.tab);
drawScores();
drawKeys();
followLink();
if (!touch.matches) focusWords();
