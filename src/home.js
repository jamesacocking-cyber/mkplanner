// Home page: plays the film in the opening and fills in what is happening now.
const $ = (id) => document.getElementById(id);

// ---- the film (made by tools/film-hero.mjs; each board holds the screen for SCENE seconds)
const SCENE = 7;
const BOARDS = [
  { name: 'Bowl Pangea', set: 'GMK CYL Prussian Alert', q: 'board=pangea-fullsize&set=prussian-alert' },
  { name: 'Neo65', set: 'GMK CYL Analog Dreams R3', q: 'board=neo65&set=analog-dreams-r3&accent=yellow' },
  { name: 'AEBoards Constellation', set: 'GMK CYL Prussian Alert, Cyrillic', q: 'board=constellation&set=prussian-alert&alphas=cyrillic&accent=blue&plate=blue' },
];
const film = $('film'), pause = $('pause'), narrow = matchMedia('(max-width: 760px)');
let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches; // still picture unless they press Play
let showing = -1;

const bars = BOARDS.map((b, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', `Show the ${b.name}`);
  btn.append(document.createElement('i'));
  btn.addEventListener('click', () => { film.currentTime = i * SCENE + 1.6; tick(); });
  $('reel').append(btn);
  return btn;
});
function tick() {
  const t = film.currentTime % (SCENE * BOARDS.length);
  const i = Math.floor(t / SCENE);
  bars.forEach((b, j) => b.style.setProperty('--p', j < i ? 1 : j > i ? 0 : (t % SCENE) / SCENE));
  if (i === showing) return;
  showing = i;
  $('caption').textContent = `${BOARDS[i].name} in ${BOARDS[i].set}`;
  $('cta').href = `viewer.html?${BOARDS[i].q}`; // opens the board on screen
  bars.forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
}
const label = () => { pause.textContent = film.paused ? 'Play' : 'Pause'; };
const play = () => film.play().catch(label);
function source() {
  const shape = narrow.matches ? 'tall' : 'wide', t = film.currentTime;
  film.poster = `src/img/home/hero-${shape}.jpg`;
  film.src = `src/img/home/hero-${shape}.mp4`;
  if (t) film.addEventListener('loadedmetadata', () => { film.currentTime = t; }, { once: true });
  if (wanted) play();
}
pause.addEventListener('click', () => { wanted = film.paused; if (wanted) play(); else film.pause(); });
for (const e of ['play', 'pause']) film.addEventListener(e, label);
const loop = () => { if (!film.paused) tick(); requestAnimationFrame(loop); };
narrow.addEventListener('change', source);
// no need to play it while it is scrolled out of view
new IntersectionObserver(([e]) => { if (!e.isIntersecting) film.pause(); else if (wanted) play(); }).observe($('hero'));
source(); label(); tick(); loop();

// ---- happening now
const day = (d) => new Date(d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
function today(id, title, note, href, soon = false) {
  const a = $(id);
  a.querySelector('b').textContent = title;
  a.querySelector('small').textContent = note;
  a.querySelector('small').classList.toggle('soon', soon);
  a.href = href;
  a.hidden = false;
}
function list(id, rows) {
  $(id).replaceChildren(...rows.map(([name, note, href]) => {
    const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small');
    s.textContent = note;
    a.href = href;
    a.append(name, s);
    li.append(a);
    return li;
  }));
}
const json = async (url) => (await fetch(url, { cache: 'no-cache' })).json();

async function groupBuys() {
  const { statusNow, inScope, onTracker, closesOn } = await import('./groupbuys-lib.js');
  const items = (await json('data/groupbuys/groupbuys.json')).items.filter((i) => inScope(i) && onTracker(i));
  const open = items.filter((i) => statusNow(i) === 'live').sort((a, b) => (closesOn(a) ?? '9').localeCompare(closesOn(b) ?? '9'));
  const href = (i) => `groupbuys.html?q=${encodeURIComponent(i.name)}`;
  $('n-gb').textContent = open.length;
  const [first, ...rest] = open;
  if (first) {
    const end = closesOn(first);
    const left = end ? Math.round((new Date(`${end}T00:00:00`) - new Date().setHours(0, 0, 0, 0)) / 864e5) : null;
    const when = left === null ? 'Open now' : left <= 0 ? 'Closes today' : left === 1 ? 'Closes tomorrow' : left < 7 ? `Closes in ${left} days` : `Closes ${day(`${end}T00:00:00`)}`;
    today('t-gb', first.name, when, href(first), left !== null && left < 4);
  }
  list('l-gb', rest.slice(0, 3).map((i) => [i.name, closesOn(i) ? `to ${day(`${closesOn(i)}T00:00:00`)}` : 'open', href(i)]));
}
async function switches() {
  const { DATA_URL, groupSwitches } = await import('./switch-groups.js');
  const live = groupSwitches(await json(DATA_URL)).filter((g) => !g.gone)
    .sort((a, b) => String(b.listedAt ?? '').localeCompare(String(a.listedAt ?? '')));
  const shops = (g) => { const n = g.offers.filter((o) => !o.gone && o.available).length; return n ? `in stock at ${n} shop${n === 1 ? '' : 's'}` : 'out of stock'; };
  const href = (g) => `switches.html?show=all&q=${encodeURIComponent(g.name)}`;
  $('n-sw').textContent = live.length;
  const [first, ...rest] = live;
  if (first) today('t-sw', first.name, `${first.listedAt ? `Listed ${day(first.listedAt)}, ` : ''}${shops(first)}`, href(first));
  list('l-sw', rest.slice(0, 3).map((g) => [g.name, g.listedAt ? day(g.listedAt) : '', href(g)]));
}
async function news() {
  const { leads, sourceOf } = await import('./news-lib.js');
  const [first] = leads((await json('data/news/news.json')).items);
  if (first) today('t-news', first.title, sourceOf(first.source).name, first.url);
}
async function typing() {
  const results = JSON.parse(localStorage.getItem('mkplanner-typing-results')) ?? [];
  const { records } = await import('./typing-lib.js');
  const { fastest } = records(results);
  if (fastest) $('typing-best').textContent = `Your best: ${Math.round(fastest.wpm)} wpm`;
}
for (const part of [groupBuys, switches, news, typing]) part().catch(() => { /* not fetched yet, or nothing saved */ });
