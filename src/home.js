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
const STILL = 2.6; // the moment the still picture shows, so the film takes over from it unseen
// The still picture stays, unless they press Play, for people who ask for less motion or less data
let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches
  && !navigator.connection?.saveData && !matchMedia('(prefers-reduced-data: reduce)').matches;
let pageReady = false, inView = true;
let at = STILL; // where the film should be, kept while it has no file yet
let showing = -1;

const bars = BOARDS.map((b, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', `Show the ${b.name}`);
  btn.append(document.createElement('i'));
  btn.addEventListener('click', () => { open(); seek(i * SCENE + 1.6); });
  $('reel').append(btn);
  return btn;
});
function tick() {
  const t = position() % (SCENE * BOARDS.length);
  const i = Math.floor(t / SCENE);
  bars.forEach((b, j) => b.style.setProperty('--p', j < i ? 1 : j > i ? 0 : (t % SCENE) / SCENE));
  if (i === showing) return;
  showing = i;
  $('caption').textContent = `${BOARDS[i].name} in ${BOARDS[i].set}`;
  $('cta').href = `viewer.html?${BOARDS[i].q}`; // opens the board on screen
  bars.forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
}
const label = () => { pause.textContent = film.paused ? 'Play' : 'Pause'; };
const position = () => (film.readyState ? film.currentTime : at);
function seek(t) {
  at = t;
  if (film.readyState) film.currentTime = t;
  tick();
}
// Gives the video its file (2 to 4 MB). Nothing is downloaded before this.
function open() {
  const shape = narrow.matches ? 'tall' : 'wide';
  if (film.dataset.shape === shape) return;
  at = position();
  film.dataset.shape = shape;
  film.src = `src/img/home/hero-${shape}.mp4`;
}
function play() { open(); film.play().catch(label); }
film.addEventListener('loadedmetadata', () => { film.currentTime = at; });
for (const e of ['seeked', 'playing']) film.addEventListener(e, () => film.classList.add('on')); // over the still picture
for (const e of ['play', 'pause']) film.addEventListener(e, label);
pause.addEventListener('click', () => { wanted = film.paused; if (wanted) play(); else film.pause(); });
narrow.addEventListener('change', () => { if (!film.dataset.shape) return; open(); if (wanted && inView) play(); });
// no need to play it while it is scrolled out of view
new IntersectionObserver(([e]) => {
  inView = e.isIntersecting;
  if (!inView) film.pause(); else if (wanted && pageReady) play();
}).observe($('hero'));
const loop = () => { if (!film.paused) tick(); requestAnimationFrame(loop); };
label(); tick(); loop();

// ---- happening now
const day = (d) => new Date(d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
// A shop's or site's own picture (`small`: a card-sized copy of it, if known); if neither can
// load, the panel keeps its plain colour.
function picture(url, width, small = url) {
  const img = document.createElement('img');
  img.alt = '';
  img.referrerPolicy = 'no-referrer';
  let retried = false; // once more at the original address, in case the sized one is refused
  img.addEventListener('error', () => { if (retried) img.remove(); else { retried = true; img.src = url; } });
  let src = small.replace(/^https?:\/\/imgur\.com\//, 'https://i.imgur.com/');
  if (/cdn\.shopify\.com|\/cdn\/shop\//.test(src)) { // Shopify serves any size asked for
    const u = new URL(src);
    u.searchParams.set('width', width);
    src = u.href;
  }
  img.src = src;
  return img;
}
function today(id, { title, note, href, image, small, soon = false }) {
  const a = $(id);
  a.querySelector('b').textContent = title;
  a.querySelector('small').textContent = note;
  a.querySelector('small').classList.toggle('soon', soon);
  a.querySelector('.pic').replaceChildren(...(image ? [picture(image, 900, small)] : []));
  a.href = href;
  a.classList.remove('filling');
}
const ROWS = 5;
function list(id, rows) {
  $(id).replaceChildren(...rows.slice(0, ROWS).map(({ title, note, href, image }) => {
    const [li, a, pic, b, small] = ['li', 'a', 'span', 'b', 'small'].map((t) => document.createElement(t));
    pic.className = 'pic';
    if (image) pic.append(picture(image, 240));
    b.textContent = title;
    small.textContent = note;
    a.href = href;
    a.append(pic, b, small);
    li.append(a);
    return li;
  }));
  $(id).classList.remove('filling');
}
const json = async (url) => (await fetch(url, { cache: 'no-cache' })).json();

async function groupBuys() {
  const { statusNow, inScope, onTracker, closesOn } = await import('./groupbuys-lib.js');
  const items = (await json('data/groupbuys/groupbuys.json')).items.filter((i) => inScope(i) && onTracker(i));
  const open = items.filter((i) => statusNow(i) === 'live').sort((a, b) => (closesOn(a) ?? '9').localeCompare(closesOn(b) ?? '9'));
  const soon = items.filter((i) => statusNow(i) === 'upcoming').sort((a, b) => (a.start ?? '9').localeCompare(b.start ?? '9'));
  const row = (i, note) => ({ title: i.name, note, image: i.image, href: `groupbuys.html?q=${encodeURIComponent(i.name)}` });
  $('n-gb').textContent = open.length;
  const [first, ...rest] = open;
  if (first) {
    const end = closesOn(first);
    const left = end ? Math.round((new Date(`${end}T00:00:00`) - new Date().setHours(0, 0, 0, 0)) / 864e5) : null;
    const when = left === null ? 'Open now' : left <= 0 ? 'Closes today' : left === 1 ? 'Closes tomorrow' : left < 7 ? `Closes in ${left} days` : `Closes ${day(`${end}T00:00:00`)}`;
    today('t-gb', { ...row(first, when), soon: left !== null && left < 4 });
  }
  // the rest that are open, then the next to open
  list('l-gb', [
    ...rest.map((i) => row(i, closesOn(i) ? `Closes ${day(`${closesOn(i)}T00:00:00`)}` : 'Open now')),
    ...soon.map((i) => row(i, i.start ? `Opens ${day(`${i.start.slice(0, 10)}T00:00:00`)}` : 'Opening soon')),
  ]);
}
async function switches() {
  const { DATA_URL, groupSwitches } = await import('./switch-groups.js');
  const live = groupSwitches(await json(DATA_URL)).filter((g) => !g.gone)
    .sort((a, b) => String(b.listedAt ?? '').localeCompare(String(a.listedAt ?? '')));
  const stock = (g) => { const n = g.offers.filter((o) => !o.gone && o.available).length; return n ? `In stock at ${n} shop${n === 1 ? '' : 's'}` : 'Out of stock'; };
  const row = (g, note) => ({ title: g.name, note, image: g.image, href: `switches.html?show=all&q=${encodeURIComponent(g.name)}` });
  $('n-sw').textContent = live.length;
  const [first, ...rest] = live;
  if (first) today('t-sw', row(first, `${stock(first)}${first.listedAt ? `, listed ${day(first.listedAt)}` : ''}`));
  list('l-sw', rest.map((g) => row(g, stock(g))));
}
async function news() {
  const { leads, headline, sourceOf, cardImage } = await import('./news-lib.js');
  const [first] = leads((await json('data/news/news.json')).items);
  if (first) today('t-news', { title: headline(first), note: sourceOf(first.source).name, href: first.url, image: first.image, small: cardImage(first.image) ?? undefined });
}
// Each panel and list keeps its place on the page (class `filling`, src/hub.css) until it is filled.
const parts = [groupBuys, switches, news].map((part) => part().catch(() => { /* not fetched yet */ }));

// ---- the film starts last, once the page and its panels are in
Promise.all(parts).then(() => { for (const a of document.querySelectorAll('.panel.filling')) a.hidden = true; }); // nothing to show there
const loaded = new Promise((r) => { if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true }); });
Promise.all([loaded, ...parts]).then(() => { pageReady = true; if (wanted && inView) play(); });
