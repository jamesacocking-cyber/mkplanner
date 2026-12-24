// Renders data/news/news.json (written by tools/update-news.mjs) and data/news/picks.json: one lead
// story with two beside it, the rest as headline rows, and the hand-picked longer reads alongside.
import { SOURCES, TOPICS, FOR_YOU, relevance, topicOf, sourceOf, kindOf, headline, leads, cardImage } from './news-lib.js';
import { el, picture, stats } from './page.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const now = new Date();
const PAGE = 24;
const VISIT = 'mkplanner-news-visit';
const state = { q: params.get('q') ?? '', view: params.get('view') === 'all' ? 'all' : 'you', topic: topicOf(params.get('topic')) ? params.get('topic') : null, shown: PAGE };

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

// The headline is the link, and its click area covers the whole story.
const link = (i, text) => el('a', { class: 'pg-open', href: i.url, target: '_blank', rel: 'noopener' }, text);
// a small copy of the picture, else the whole one; no picture, or none that loads: the site's name in its place
const photo = (i) => picture(i.image, 'nw-pic', { small: i.image && cardImage(i.image), text: sourceOf(i.source).name });
function meta(i, { topic = true } = {}) {
  const [first] = i.topics.filter((t) => t !== 'switches' || !i.topics.includes('tactile'));
  return el('p', { class: 'pg-sub nw-meta' }, isNew(i) && el('b', { class: 'badge new' }, 'New'),
    el('span', { class: 'pg-cut' }, el('span', { title: i.from ? `via ${sourceOf(i.source).name}` : null }, i.from ?? sourceOf(i.source).name),
      ' · ', el('time', { datetime: i.at, title: new Date(i.at).toLocaleString('en-AU') }, ago(i.at)),
      topic && first ? ` · ${topicOf(first).label}` : kindOf(i) !== 'News' ? ` · ${kindOf(i)}` : ''));
}
const lead = (i, n) => el('article', { class: `nw-lead${n ? ' small' : ''}` }, photo(i),
  el('div', { class: 'in' }, meta(i, { topic: !n }), el('h2', {}, link(i, headline(i))), !n && i.summary && el('p', { class: 'pg-note' }, i.summary)));
const row = (i) => el('article', { class: 'pg-row nw-row' }, photo(i), el('div', {}, el('h3', {}, link(i, headline(i))), meta(i)));
const pick = (p) => el('article', { class: 'nw-read' },
  el('p', { class: 'pg-sub' }, [p.source, fmt(p.at), p.kind].filter(Boolean).join(' · ')),
  el('h3', {}, link(p, p.title)),
  el('p', { class: 'pg-note' }, p.why));

function render(all) {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const inView = all.filter((i) => state.view === 'all' || i.points >= FOR_YOU);
  const list = inView.filter((i) => (!state.topic || i.topics.includes(state.topic))
    && words.every((w) => `${i.title} ${i.summary ?? ''} ${i.from ?? ''} ${sourceOf(i.source).name} ${new URL(i.url).host}`.toLowerCase().includes(w)));

  for (const b of $('view').children) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  const topics = TOPICS.map((t) => [t, inView.filter((i) => i.topics.includes(t.id)).length]).filter(([t, n]) => n || t.id === state.topic);
  const left = $('topics').scrollLeft;
  $('topics').replaceChildren(...topics.map(([t, n]) => {
    const b = el('button', { type: 'button', class: 'pg-chip', 'aria-pressed': String(state.topic === t.id), title: `${n} ${n === 1 ? 'story' : 'stories'}` }, t.label, el('span', { class: 'n' }, String(n)));
    b.addEventListener('click', () => { state.topic = state.topic === t.id ? null : t.id; state.shown = PAGE; render(all); });
    return b;
  }));
  $('topics').scrollLeft = left;

  const first = state.view === 'you' && !state.topic && !words.length ? leads(all, now) : [];
  $('first').hidden = !first.length;
  $('first').replaceChildren(...first.slice(0, 1).map((i) => lead(i, 0)), first.length > 1 ? el('div', { class: 'nw-two' }, first.slice(1).map((i) => lead(i, 1))) : '');
  const rest = list.filter((i) => !first.includes(i));
  $('latest-title').replaceChildren(state.topic ? topicOf(state.topic).label : state.view === 'all' ? 'Everything' : 'Latest for you',
    el('small', {}, `${rest.length} ${rest.length === 1 ? 'story' : 'stories'}`));
  $('grid').replaceChildren(...rest.slice(0, state.shown).map(row));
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
  $('summary').replaceChildren(...stats([...(fresh ? [[fresh, 'new']] : []), [you.length, 'for you'], [all.length, 'in four months']]));
  $('checked').textContent = `Updated ${new Date(data.updatedAt).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`;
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
  $('latest').replaceChildren(el('p', { class: 'empty' }, 'The news hasn’t been gathered yet. It fills in after the first run of the Keyboard news Action.'));
}
await picksShown;
document.querySelector('.filling')?.classList.remove('filling');
