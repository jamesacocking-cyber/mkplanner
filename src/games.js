// The cards on games.html, one for each typing game listed in src/nav.js, with how far you've got in it.
import { partsOf, readSaves } from './games-backup-lib.js';

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};

const soFar = new Map(); // the progress line on each game's card
document.getElementById('cards').append(...window.TYPING_GAMES.map(({ id, href, name, blurb }) => {
  const card = el('a', 'gm-card'), picture = el('img'), line = el('p', 'gm-sofar');
  card.href = href;
  picture.src = `src/img/games/${id}.png`;
  picture.alt = '';
  picture.width = 640;
  picture.height = 360;
  soFar.set(id, line);
  card.append(picture, el('h2', '', name), el('p', '', blurb), line);
  return card;
}));

/** Fill in the progress lines from what the games have saved in this browser. */
export function showProgress() {
  let parts = [];
  try { parts = partsOf(readSaves(localStorage)); } catch { /* storage may be blocked */ }
  for (const [id, line] of soFar) {
    const about = parts.find((p) => p.id === id)?.about;
    line.hidden = !about;
    line.textContent = about ? `So far: ${about}` : '';
  }
}
showProgress();
window.addEventListener('storage', showProgress); // a game played in another tab
window.addEventListener('pageshow', (e) => { if (e.persisted) showProgress(); }); // back from a game
document.querySelector('.wrap').classList.remove('filling');
