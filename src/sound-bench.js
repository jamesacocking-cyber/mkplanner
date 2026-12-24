// The sound test bench on New Tactile Switches: up to four YouTube players side by side.
// One plays at a time, keys 1–4 play a slot (0 pauses all), and "Keep the time" starts the next
// video where the last one was, so the same passage can be heard on different switches.
// The bench is kept in the page link (?v=id,id,…).

export const MAX = 4;
const $ = (id) => document.getElementById(id);
const isId = (s) => /^[\w-]{11}$/.test(s);

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}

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

// info(id) → { title, source, detail } for a slot's caption; onChange() runs after every change.
export function createBench({ ids = [], info, onChange }) {
  const bench = ids.filter(isId).slice(0, MAX);
  const players = new Map();
  let lastPlaying = null;

  const pauseOthers = (id) => {
    for (const [other, p] of players) if (other !== id && p?.pauseVideo) try { p.pauseVideo(); } catch { /* not ready */ }
  };

  function play(n) {
    const id = bench[n];
    const p = id && players.get(id);
    if (!p?.playVideo) return;
    const from = lastPlaying && lastPlaying !== id ? players.get(lastPlaying) : null;
    if ($('sync').checked && from?.getCurrentTime) try { p.seekTo(from.getCurrentTime(), true); } catch { /* not ready */ }
    pauseOthers(id);
    p.playVideo();
    lastPlaying = id;
  }

  function flash(text) {
    $('hint').textContent = text;
    $('hint').classList.add('warn');
    setTimeout(() => $('hint').classList.remove('warn'), 1800);
  }

  function slot(id, n) {
    const v = info(id);
    const caption = el('div', { class: 'cap' },
      el('div', { class: 'src' }, el('span', { class: 'key' }, String(n + 1)), v.source),
      el('div', { class: 'ttl', title: v.title }, v.title),
      v.detail && el('div', { class: 'det' }, v.detail));
    const btn = (label, title, fn, disabled) => {
      const b = el('button', { type: 'button', class: 'btn' + (label.length < 3 ? ' icon' : ''), title, 'aria-label': title }, label);
      b.disabled = !!disabled;
      b.addEventListener('click', fn);
      return b;
    };
    return el('article', { class: 'slot' },
      el('div', { class: 'player' }, el('div', { id: `yt-${n}-${id}` })),
      el('div', { class: 'slot-foot' }, caption, el('div', { class: 'acts' },
        btn('▶ Play', `Play this one (key ${n + 1})`, () => play(n)),
        btn('←', 'Move left', () => { [bench[n - 1], bench[n]] = [bench[n], bench[n - 1]]; render(); }, n === 0),
        btn('✕', 'Remove', () => toggle(id)))));
  }

  function render() {
    for (const p of players.values()) try { p?.destroy?.(); } catch { /* gone */ }
    players.clear();
    lastPlaying = null;
    const box = $('slots');
    box.dataset.n = String(bench.length);
    $('bench').hidden = !bench.length;
    box.replaceChildren(...bench.map(slot));
    $('hint').textContent = bench.length < MAX ? `${MAX - bench.length} more slot${MAX - bench.length === 1 ? '' : 's'} free: press ▶ on a switch to add its sound test.` : 'The bench is full: remove one to add another.';
    bench.forEach((id, n) => {
      const mount = $(`yt-${n}-${id}`);
      const plain = () => mount.isConnected && mount.replaceWith(el('iframe', {
        src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, title: info(id).title,
        allow: 'encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', loading: 'lazy',
      }));
      loadYT().then((YT) => {
        if (!mount.isConnected) return;
        const p = new YT.Player(mount, {
          videoId: id, host: 'https://www.youtube-nocookie.com',
          playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
          events: {
            onStateChange: (e) => {
              if (e.data !== YT.PlayerState.PLAYING) return;
              lastPlaying = id;
              if ($('solo').checked) pauseOthers(id);
            },
          },
        });
        players.set(id, p);
      }).catch(plain);
    });
    onChange?.();
  }

  function toggle(id) {
    const i = bench.indexOf(id);
    if (i >= 0) bench.splice(i, 1);
    else if (bench.length < MAX) bench.push(id);
    else { flash(`The bench holds ${MAX}. Remove one first.`); $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' }); return false; }
    render();
    return true;
  }

  $('clear').addEventListener('click', () => { bench.length = 0; render(); });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); flash('Link copied.'); } catch { flash('Copy the address bar to share this comparison.'); }
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey || !bench.length) return;
    if (/^[1-4]$/.test(e.key)) { play(Number(e.key) - 1); e.preventDefault(); }
    if (e.key === '0') { pauseOthers(null); e.preventDefault(); }
  });
  render();
  return { ids: bench, has: (id) => bench.includes(id), toggle, load: (list) => { bench.splice(0, bench.length, ...list.filter(isId).slice(0, MAX)); render(); } };
}
