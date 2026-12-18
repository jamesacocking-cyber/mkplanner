// Sound test library: board videos from data/sounds/library.json, switch videos from the
// switch tracker's data/switches/tactile.json, and a bench of up to four YouTube players.
import { PREFERRED, tiersFor } from './weights.js';
import { DATA_URL, groupSwitches } from './switch-groups.js';

const MAX = 4;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const MINE_KEY = 'mkplanner-sound-links';

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}

// A YouTube id from a watch, youtu.be, Shorts, embed or live link, or a bare id.
export function videoId(text) {
  const s = String(text ?? '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (!/(^|\.)youtube(-nocookie)?\.com$|(^|\.)youtu\.be$/.test(u.hostname)) return null;
    const v = u.searchParams.get('v');
    if (v && /^[\w-]{11}$/.test(v)) return v;
    const m = u.pathname.match(/^\/(?:shorts\/|embed\/|live\/|v\/)?([\w-]{11})(?:[/?]|$)/);
    return m ? m[1] : null;
  } catch { return null; }
}

const state = {
  tab: ['boards', 'switches', 'presets', 'mine'].includes(params.get('tab')) ? params.get('tab') : 'boards',
  q: params.get('q') ?? '',
  pref: params.get('pref') !== '0',
  soundOnly: params.get('sound') === '1',
  onNeo: params.get('neo') === '1',
  bench: (params.get('v') ?? '').split(',').map(videoId).filter(Boolean).slice(0, MAX),
};

const videos = new Map(); // id -> { id, title, kind, source, detail, tags }
let boards = [];
let switches = [];
let presets = [];
let mine = [];
try { mine = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]'); } catch { /* storage unavailable */ }

// UniKeys' video captions are often marketing snippets; keep only the ones that say something.
// Keep a caption as the title only when it describes the video itself.
const usefulLabel = (l) => (l && /sound test|review|typing|neo\s?65|tested by/i.test(l) ? l.replace(/^●\s*/, '').trim() : null);
const onNeo65 = (v) => /neo\s?65/i.test(`${v.label ?? ''} ${v.title ?? ''} ${v.board ?? ''}`);

function register(v) {
  const prev = videos.get(v.id);
  // the same video can sit on several listings: keep the first, note the others
  if (prev) { if (!v.custom && prev.source !== v.source && !prev.also.includes(v.source)) prev.also.push(v.source); return prev; }
  const entry = { also: [], ...v };
  videos.set(v.id, entry);
  return entry;
}

const thumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/* ---------- bench ---------- */

let ytReady = null;
function loadYT() {
  if (ytReady) return ytReady;
  ytReady = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = el('script', { src: 'https://www.youtube.com/iframe_api' });
    s.onerror = reject;
    document.head.append(s);
    setTimeout(() => reject(new Error('timeout')), 15000);
  });
  return ytReady;
}

const players = new Map(); // id -> YT.Player (or null for a plain iframe fallback)
let lastPlaying = null;

function pauseOthers(id) {
  for (const [other, p] of players) if (other !== id && p?.pauseVideo) try { p.pauseVideo(); } catch { /* not ready */ }
}

function playSlot(n) {
  const id = state.bench[n];
  if (!id) return;
  const p = players.get(id);
  if (!p?.playVideo) return;
  const from = lastPlaying && lastPlaying !== id ? players.get(lastPlaying) : null;
  if ($('sync').checked && from?.getCurrentTime) {
    try { p.seekTo(from.getCurrentTime(), true); } catch { /* not ready */ }
  }
  pauseOthers(id);
  p.playVideo();
  lastPlaying = id;
}

function slot(id, n) {
  const v = videos.get(id) ?? { id, title: 'YouTube video', kind: 'other', source: 'Your link', custom: true };
  const holder = el('div', { class: 'player' }, el('div', { id: `yt-${n}-${id}` }));
  const caption = el('div', { class: 'cap' },
    el('div', { class: 'src' }, el('span', { class: 'key' }, String(n + 1)), v.source),
    el('div', { class: 'ttl', id: `ttl-${n}`, title: v.title }, v.title),
    v.detail && el('div', { class: 'det' }, v.detail),
  );
  const play = el('button', { type: 'button', class: 'btn', title: `Play this one (key ${n + 1})` }, '▶ Play');
  play.addEventListener('click', () => playSlot(n));
  const left = el('button', { type: 'button', class: 'btn icon', title: 'Move left', 'aria-label': 'Move left' }, '←');
  left.disabled = n === 0;
  left.addEventListener('click', () => { const b = state.bench; [b[n - 1], b[n]] = [b[n], b[n - 1]]; renderBench(); renderList(); });
  const rm = el('button', { type: 'button', class: 'btn icon', title: 'Remove', 'aria-label': 'Remove' }, '✕');
  rm.addEventListener('click', () => toggle(id));
  return el('article', { class: 'slot' }, holder, el('div', { class: 'slot-foot' }, caption, el('div', { class: 'acts' }, play, left, rm)));
}

function renderBench() {
  for (const p of players.values()) try { p?.destroy?.(); } catch { /* gone */ }
  players.clear();
  lastPlaying = null;
  const box = $('slots');
  box.dataset.n = String(state.bench.length);
  if (!state.bench.length) {
    box.replaceChildren(el('div', { class: 'empty' }, 'Add up to four videos from the library below to play them side by side. Try a ready-made comparison to start.'));
    $('hint').textContent = '';
    saveUrl();
    return;
  }
  box.replaceChildren(...state.bench.map(slot));
  $('hint').textContent = state.bench.length < MAX ? `${MAX - state.bench.length} more slot${MAX - state.bench.length === 1 ? '' : 's'} free.` : 'The bench is full: remove one to add another.';
  state.bench.forEach((id, n) => {
    const mount = $(`yt-${n}-${id}`);
    const plain = () => mount.replaceWith(el('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, title: videos.get(id)?.title ?? 'YouTube video',
      allow: 'encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', loading: 'lazy',
    }));
    loadYT().then((YT) => {
      if (!mount.isConnected) return;
      const p = new YT.Player(mount, {
        videoId: id, host: 'https://www.youtube-nocookie.com',
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: () => {
            // fill in titles for pasted links
            const t = p.getVideoData?.().title;
            const v = videos.get(id);
            if (t && v?.custom && v.title === 'YouTube video') {
              v.title = t;
              const cap = $(`ttl-${n}`);
              if (cap) { cap.textContent = t; cap.title = t; }
              const m = mine.find((x) => x.id === id);
              if (m && !m.title) { m.title = t; saveMine(); }
              if (state.tab === 'mine') renderList();
            }
          },
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) {
              lastPlaying = id;
              if ($('solo').checked) pauseOthers(id);
            }
          },
        },
      });
      players.set(id, p);
    }).catch(plain);
  });
  saveUrl();
}

function toggle(id) {
  const i = state.bench.indexOf(id);
  if (i >= 0) state.bench.splice(i, 1);
  else if (state.bench.length < MAX) state.bench.push(id);
  else { flash(`The bench holds ${MAX}. Remove one first.`); return; }
  renderBench();
  renderList();
}

function flash(text) {
  $('hint').textContent = text;
  $('hint').classList.add('warn');
  setTimeout(() => $('hint').classList.remove('warn'), 1600);
}

/* ---------- library ---------- */

function videoRow(v, showSource = false) {
  const on = state.bench.includes(v.id);
  const add = el('button', { type: 'button', class: 'btn add' + (on ? ' on' : ''), 'aria-pressed': String(on) }, on ? '✓ On bench' : '+ Compare');
  add.addEventListener('click', () => toggle(v.id));
  const tags = [
    showSource && v.source && el('span', { class: 'tag who' }, v.source),
    el('span', { class: 'kind ' + v.kind }, v.kind === 'sound' ? 'Sound test' : v.kind === 'review' ? 'Review' : 'Video'),
    ...(v.tags ?? []).map((t) => el('span', { class: 'tag' }, t)),
  ];
  return el('li', { class: 'vid' + (on ? ' on' : '') },
    el('a', { class: 'th', href: `https://www.youtube.com/watch?v=${v.id}`, target: '_blank', rel: 'noopener', tabindex: '-1' },
      el('img', { src: thumb(v.id), alt: '', loading: 'lazy', width: '120', height: '68', onerror: "this.style.visibility='hidden'" })),
    el('div', { class: 'vt' },
      el('div', { class: 'tags' }, tags),
      el('a', { href: `https://www.youtube.com/watch?v=${v.id}`, target: '_blank', rel: 'noopener' }, v.title),
      v.also?.length > 0 && el('div', { class: 'det' }, `Also on: ${v.also.join(', ')}`),
    ),
    add,
  );
}

const matches = (words, ...texts) => { const t = texts.join(' ').toLowerCase(); return words.every((w) => t.includes(w)); };

function group(title, sub, vids, extra) {
  return el('section', { class: 'grp' },
    el('div', { class: 'grp-head' }, el('h3', {}, title), sub && el('div', { class: 'det' }, sub)),
    extra,
    el('ul', { class: 'vids' }, vids.map(videoRow)),
  );
}

function renderList() {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = $('list');
  $('swopts').hidden = state.tab !== 'switches';
  $('addlink').hidden = state.tab !== 'mine';
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === state.tab));
  let out = [];

  if (state.tab === 'boards') {
    for (const b of boards) {
      const vids = b.videos.map((v) => videos.get(v.id)).filter((v) => matches(words, b.name, v.title, ...(v.tags ?? [])));
      if (!vids.length) continue;
      let extra = null;
      if (b.id === 'neo65') {
        const n = switches.filter((s) => s.vids.some(onNeo65)).length;
        if (n) {
          const a = el('a', { href: '?tab=switches&neo=1&pref=0' }, `${n} switch sound test${n === 1 ? '' : 's'} recorded on a Neo65`);
          a.addEventListener('click', (e) => { e.preventDefault(); Object.assign(state, { tab: 'switches', onNeo: true, pref: false, q: '' }); syncControls(); renderList(); });
          extra = el('p', { class: 'det xref' }, 'See also: ', a, '.');
        }
      }
      out.push(group(b.name, b.blurb, vids, extra));
    }
  } else if (state.tab === 'switches') {
    for (const s of switches) {
      if (state.pref && !s.tiers.some((t) => PREFERRED.includes(t.id))) continue;
      // the title shown is this listing's own (a shared UniKeys video may be registered under another switch)
      let vids = s.vids.filter((v) => videos.has(v.id)).map((v) => {
        const r = videos.get(v.id);
        return { ...r, title: v.title, also: [r.source, ...r.also].filter((a) => a !== s.name) };
      });
      if (state.soundOnly) vids = vids.filter((v) => v.kind === 'sound');
      if (state.onNeo) vids = vids.filter(onNeo65);
      if (!vids.length) continue;
      if (!matches(words, s.name, s.vendor, s.tiers.map((t) => t.label).join(' '), ...vids.map((v) => v.title))) continue;
      const sub = el('span', {}, [s.tiers.map((t) => t.label).join(' / '), s.bottomOut && `${s.bottomOut} bottom-out`].filter(Boolean).join(' · '), ' · ',
        el('a', { href: `switches.html?show=all&w=all&q=${encodeURIComponent(s.name)}` }, 'In the tracker'));
      out.push(group(s.name, sub, vids));
    }
    if (!out.length) out = [el('div', { class: 'empty' }, state.pref ? 'Nothing here at medium to heavy weights. Untick “Medium to heavy only” to see the rest.' : 'Nothing matches.')];
  } else if (state.tab === 'presets') {
    const auto = switches.flatMap((s) => s.vids.filter((v) => v.kind === 'sound' && onNeo65(v) && /standard|unfoamed/i.test(v.label ?? '')).slice(0, 1).map((v) => v.id));
    const all = [...presets];
    if (auto.length >= 2) all.push({ name: 'Tactiles on the same Neo65 (aluminium, no foam)', ids: auto.slice(0, MAX), note: 'Same board and same recording setup, so only the switch changes.' });
    out = all.filter((p) => matches(words, p.name, ...p.ids.map((id) => videos.get(id)?.title ?? ''))).map((p) => {
      const load = el('button', { type: 'button', class: 'btn' }, 'Load onto bench');
      load.addEventListener('click', () => { state.bench = p.ids.slice(0, MAX); renderBench(); renderList(); scrollTo({ top: 0, behavior: 'smooth' }); });
      return el('section', { class: 'grp' },
        el('div', { class: 'grp-head' }, el('h3', {}, p.name), p.note && el('div', { class: 'det' }, p.note), load),
        el('ul', { class: 'vids' }, p.ids.map((id) => videos.get(id)).filter(Boolean).map((v) => videoRow(v, true))));
    });
  } else if (state.tab === 'mine') {
    const vids = mine.map((m) => videos.get(m.id)).filter((v) => v && matches(words, v.title, v.source));
    out = vids.length
      ? [el('ul', { class: 'vids' }, vids.map((v) => {
        const row = videoRow(v);
        const rm = el('button', { type: 'button', class: 'btn icon', title: 'Forget this link', 'aria-label': 'Forget this link' }, '✕');
        rm.addEventListener('click', () => { mine = mine.filter((m) => m.id !== v.id); videos.delete(v.id); saveMine(); renderList(); });
        row.append(rm);
        return row;
      }))]
      : [el('div', { class: 'empty' }, 'Paste any YouTube sound test above to keep it here, on this device, and put it on the bench.')];
  }
  list.replaceChildren(...out);
  saveUrl();
}

function saveMine() { try { localStorage.setItem(MINE_KEY, JSON.stringify(mine)); } catch { /* storage unavailable */ } }

function registerMine(m) {
  const v = register({ id: m.id, title: 'YouTube video', kind: 'other', source: 'Your link', tags: ['Your link'], custom: true });
  if (!v.custom) return; // already in the library
  if (m.name || m.title) v.title = m.name || m.title;
  if (m.name) v.source = m.name;
}

function saveUrl() {
  const q = new URLSearchParams();
  if (state.bench.length) q.set('v', state.bench.join(','));
  if (state.tab !== 'boards') q.set('tab', state.tab);
  if (state.q) q.set('q', state.q);
  if (!state.pref) q.set('pref', '0');
  if (state.soundOnly) q.set('sound', '1');
  if (state.onNeo) q.set('neo', '1');
  if (params.get('theme')) q.set('theme', params.get('theme'));
  try { history.replaceState(null, '', q.size ? '?' + String(q).replace(/%2C/g, ',') : location.pathname); } catch { /* sandboxed */ }
}

function syncControls() {
  $('q').value = state.q;
  $('pref').checked = state.pref;
  $('soundonly').checked = state.soundOnly;
  $('onneo').checked = state.onNeo;
}

async function main() {
  const [lib, sw] = await Promise.all([
    fetch('data/sounds/library.json', { cache: 'no-cache' }).then((r) => r.json()),
    fetch(DATA_URL, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] })),
  ]);

  boards = lib.boards;
  presets = lib.presets ?? [];
  for (const b of boards) {
    for (const v of b.videos) {
      const tags = [v.variant, v.plate && `${v.plate} plate`, v.switches, v.keycaps && `${v.keycaps} keycaps`].filter(Boolean);
      register({ id: v.id, title: v.title, kind: v.kind, source: b.name, detail: tags.join(' · ') || null, tags });
    }
  }

  const extras = lib.switchExtras ?? [];
  switches = groupSwitches(sw).filter((i) => !i.gone).map((i) => {
    const vids = [
      ...(i.videos ?? []).map((v) => ({ ...v, title: usefulLabel(v.label) ?? `${i.name} ${v.kind === 'sound' ? 'sound test' : 'video review'}` })),
      ...extras.filter((x) => x.switch === i.name).map((x) => ({ ...x, label: x.board })),
    ];
    // number repeated titles: "… video review", "… video review 2"
    const seen = {};
    for (const v of vids) { const n = (seen[v.title] = (seen[v.title] ?? 0) + 1); if (n > 1) v.title += ` ${n}`; }
    const bottomOut = i.specs?.bottomOutForce;
    for (const v of vids) {
      register({ id: v.id, title: v.title, kind: v.kind, source: i.name, detail: [onNeo65(v) && 'On a Neo65', bottomOut && `${bottomOut} bottom-out`].filter(Boolean).join(' · ') || null,
        tags: onNeo65(v) ? ['On a Neo65'] : [] });
    }
    return { name: i.name, vendor: i.vendor, tiers: tiersFor(i.specs), bottomOut, vids, publishedAt: i.publishedAt };
  }).filter((s) => s.vids.length)
    .sort((a, b) => Number(b.vids.some((v) => v.kind === 'sound')) - Number(a.vids.some((v) => v.kind === 'sound')) || String(b.publishedAt).localeCompare(String(a.publishedAt)));

  for (const m of mine) registerMine(m);
  // links shared from another device: make sure every bench id has an entry
  for (const id of state.bench) if (!videos.has(id)) register({ id, title: 'YouTube video', kind: 'other', source: 'Your link', custom: true });

  const boardCount = boards.reduce((n, b) => n + b.videos.length, 0);
  const swSound = switches.filter((s) => s.vids.some((v) => v.kind === 'sound')).length;
  $('summary').textContent = `${boardCount} videos of your three boards and ${switches.length} tracked tactile switches with videos (${swSound} with a sound test). Put up to ${MAX} on the bench to hear them side by side.`;

  syncControls();
  $('q').addEventListener('input', (e) => { state.q = e.target.value; renderList(); });
  $('pref').addEventListener('change', (e) => { state.pref = e.target.checked; renderList(); });
  $('soundonly').addEventListener('change', (e) => { state.soundOnly = e.target.checked; renderList(); });
  $('onneo').addEventListener('change', (e) => { state.onNeo = e.target.checked; renderList(); });
  for (const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click', () => { state.tab = b.dataset.tab; renderList(); });
  $('clear').addEventListener('click', () => { state.bench = []; renderBench(); renderList(); });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); flash('Link copied.'); } catch { flash('Copy the address bar to share this comparison.'); }
  });
  $('addlink').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = videoId($('url').value);
    if (!id) { flash('That doesn’t look like a YouTube link.'); return; }
    const name = $('urlname').value.trim();
    if (!mine.some((m) => m.id === id)) { mine.unshift({ id, name }); saveMine(); }
    registerMine({ id, name });
    $('url').value = ''; $('urlname').value = '';
    if (!state.bench.includes(id)) toggle(id); else renderList();
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) { playSlot(Number(e.key) - 1); e.preventDefault(); }
    if (e.key === '0') { pauseOthers(null); e.preventDefault(); }
  });

  renderBench();
  renderList();
}
main().catch((err) => {
  console.error(err);
  $('summary').textContent = 'The sound test library couldn’t load.';
});
