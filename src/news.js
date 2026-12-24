// Renders data/news/news.json (written by tools/update-news.mjs) and data/news/picks.json.
import { SOURCES, TOPICS, FOR_YOU, relevance, topicOf, sourceOf, kindOf, headline, leads, cardImage } from './news-lib.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const now = new Date();
const PAGE = 24;
const VISIT = 'mkplanner-news-visit';
const state = { q: params.get('q') ?? '', view: params.get('view') === 'all' ? 'all' : 'you', topic: topicOf(params.get('topic')) ? params.get('topic') : null, shown: PAGE };

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}
const fmt = (d) => new Date(d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', ...(new Date(d).getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
const midnight = (d) => new Date(d).setHours(0, 0, 0, 0);
function ago(at) {
  const d = Math.round((midnight(now) - midnight(at)) / 864e5);
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? `${d} days ago` : fmt(at);
}

// "New" is anything gathered since the last visit. A reload within the hour is the same visit.
let since = null;
try {
  const v = JSON.parse(localStorage.getItem(VISIT) ?? 'null');
  const same = v && now - v.at < 36e5;
  since = same ? v.since : v?.at ?? null;
  localStorage.setItem(VISIT, JSON.stringify({ at: same ? v.at : now.getTime(), since }));
} catch { /* storage unavailable */ }
const isNew = (i) => since && Date.parse(i.added) > since;

const link = (i, ...kids) => el('a', { href: i.url, target: '_blank', rel: 'noopener' }, ...kids);
function card(i, lead) {
  // a small copy of the picture, else the whole one; no picture, or none that loads: the site's name in its place
  const name = () => el('span', {}, sourceOf(i.source).name);
  const pic = i.image && el('img', { src: cardImage(i.image), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
  if (pic) pic.addEventListener('error', () => { if (pic.src !== i.image && !pic.dataset.full) { pic.dataset.full = '1'; pic.src = i.image; } else pic.replaceWith(name()); });
  const box = el('a', { class: 'pic', href: i.url, target: '_blank', rel: 'noopener', tabindex: '-1', 'aria-hidden': 'true' }, pic || name());
  const chips = i.topics.filter((t) => t !== 'switches' || !i.topics.includes('tactile'));
  return el('article', { class: `sw story${lead ? ' lead' : ''}` }, box,
    el('div', { class: 'body' },
      el('div', { class: 'meta' },
        isNew(i) && el('span', { class: 'badge new' }, 'New'),
        i.from ? el('span', { title: `via ${sourceOf(i.source).name}` }, i.from) : el('span', {}, sourceOf(i.source).name),
        el('time', { datetime: i.at, title: new Date(i.at).toLocaleString('en-AU') }, ago(i.at)),
        el('span', {}, kindOf(i))),
      el('h2', {}, link(i, headline(i))),
      i.summary && el('p', { class: 'overview' }, i.summary),
      chips.length ? el('ul', { class: 'chips', 'aria-label': 'Topics' }, chips.map((t) => el('li', {}, topicOf(t).label))) : null));
}
const pick = (p) => el('article', { class: 'sw story pick' }, el('div', { class: 'body' },
  el('div', { class: 'meta' }, el('span', {}, p.source), el('time', { datetime: p.at }, fmt(p.at)), el('span', {}, p.kind)),
  el('h2', {}, link(p, p.title)),
  el('p', { class: 'overview' }, p.why)));

function render(all) {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const inView = all.filter((i) => state.view === 'all' || i.points >= FOR_YOU);
  const list = inView.filter((i) => (!state.topic || i.topics.includes(state.topic))
    && words.every((w) => `${i.title} ${i.summary ?? ''} ${i.from ?? ''} ${sourceOf(i.source).name} ${new URL(i.url).host}`.toLowerCase().includes(w)));

  for (const b of $('view').children) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  const topics = TOPICS.map((t) => [t, inView.filter((i) => i.topics.includes(t.id)).length]).filter(([t, n]) => n || t.id === state.topic);
  $('topics').replaceChildren(...topics.map(([t, n]) => {
    const b = el('button', { type: 'button', 'aria-pressed': String(state.topic === t.id) }, t.label, el('span', { class: 'n' }, String(n)));
    b.addEventListener('click', () => { state.topic = state.topic === t.id ? null : t.id; state.shown = PAGE; render(all); });
    return b;
  }));

  const first = state.view === 'you' && !state.topic && !words.length ? leads(all, now) : [];
  $('first').hidden = !first.length;
  $('first-list').replaceChildren(...first.map((i) => card(i, true)));
  const rest = list.filter((i) => !first.includes(i));
  $('latest-title').textContent = state.view === 'all' ? 'Everything' : 'Latest for you';
  $('grid').replaceChildren(...rest.slice(0, state.shown).map((i) => card(i)));
  if (!rest.length) $('grid').append(el('p', { class: 'empty' }, state.view === 'you' && (words.length || state.topic) ? 'Nothing matches here. Try Everything.' : 'Nothing matches.'));
  $('more').hidden = rest.length <= state.shown;

  const url = new URL(location.href);
  for (const [k, v] of [['q', state.q], ['view', state.view === 'all' ? 'all' : ''], ['topic', state.topic]]) v ? url.searchParams.set(k, v) : url.searchParams.delete(k);
  history.replaceState(null, '', url);
}

const json = async (path) => { const r = await fetch(path, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };

const picksShown = json('data/news/picks.json').then(({ picks }) => {
  const live = picks.filter((p) => !p.until || now <= new Date(`${p.until}T23:59:59`));
  $('picks').hidden = !live.length;
  $('picks-list').replaceChildren(...live.map(pick));
}).catch(() => { /* the news still shows */ });

try {
  const data = await json('data/news/news.json');
  const all = data.items.filter((i) => sourceOf(i.source)).map((i) => ({ ...i, ...relevance(i) }));
  const you = all.filter((i) => i.points >= FOR_YOU);
  const fresh = you.filter(isNew).length;
  $('summary').textContent = `${you.length} stories picked for you out of ${all.length} from the last four months.`
    + `${since ? ` ${fresh || 'None'} new since your last visit.` : ''} Checked twice a day, last change ${new Date(data.updatedAt).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.`;
  $('controls').hidden = false;
  $('q').value = state.q;
  $('q').addEventListener('input', () => { state.q = $('q').value.trim(); state.shown = PAGE; render(all); });
  for (const b of $('view').children) b.addEventListener('click', () => { state.view = b.dataset.view; state.topic = null; state.shown = PAGE; render(all); });
  $('more').addEventListener('click', () => { state.shown += PAGE; render(all); });
  render(all);
  const down = SOURCES.filter((s) => data.sources?.[s.id]?.ok === false).map((s) => s.name);
  $('sources').replaceChildren(...SOURCES.flatMap((s, n) => [n ? ', ' : '', el('a', { href: s.site, target: '_blank', rel: 'noopener' }, s.name)]), '.',
    ...(down.length ? [` Couldn't be read last time: ${down.join(', ')}.`] : []));
} catch {
  $('latest').hidden = true;
  $('summary').textContent = "The news hasn't been gathered yet. It fills in after the first run of the Keyboard news Action.";
}
await picksShown;
document.querySelector('.filling')?.classList.remove('filling');
