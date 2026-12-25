// Backing up and restoring the games' progress, at the bottom of games.html. The file itself is dealt
// with in games-backup-lib.js.
import { makeBackup, partsOf, putSaves, readBackup, readSaves } from './games-backup-lib.js';
import { showProgress } from './games.js';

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
const say = (...what) => $('said').replaceChildren(...what);
const saved = () => { try { return readSaves(localStorage); } catch { return {}; } }; // storage may be blocked

$('download').addEventListener('click', () => {
  const saves = saved();
  if (!Object.keys(saves).length) { say('There’s nothing to back up yet. Play a game first.'); return; }
  const now = new Date(), two = (n) => String(n).padStart(2, '0');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([makeBackup(saves, now)], { type: 'application/json' }));
  a.download = `mkplanner-games-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  say(`Backup made: ${a.download}. Keep it somewhere safe, like a cloud drive.`);
});

$('choose').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  if (!file) return;
  say();
  close();
  try { offer(readBackup(await file.text())); } catch (error) { say(error.message); }
  e.target.value = ''; // so the same file can be picked again
});

function close() {
  $('restore').hidden = true;
  $('restore').replaceChildren();
}

/** Show what's in the backup next to what's here, and let each part be left out. */
function offer({ at, saves }) {
  const here = new Map(partsOf(saved()).map((p) => [p.id, p]));
  const parts = partsOf(saves).map((part) => {
    const tick = el('input');
    tick.type = 'checkbox';
    tick.checked = true;
    tick.addEventListener('change', () => { go.disabled = !parts.some((p) => p.tick.checked); });
    const nothing = 'settings only';
    return { ...part, tick, row: el('label', 'gm-part', tick, el('b', '', part.name), el('span', '', `In the backup: ${part.about ?? nothing}`), el('span', '', `Here now: ${here.has(part.id) ? here.get(part.id).about ?? nothing : 'nothing'}`)) };
  });
  const go = button('Restore', () => restore(saves, parts.filter((p) => p.tick.checked)), 'btn primary');
  const title = el('h3', '', at ? `Backup from ${at.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Your backup');
  title.tabIndex = -1;
  $('restore').replaceChildren(
    title,
    el('p', '', 'Whatever you tick replaces what’s in this browser now. Close any games open in other tabs first.'),
    ...parts.map((p) => p.row),
    el('div', 'gm-buttons', go, button('Cancel', () => { close(); $('choose').focus(); })),
  );
  $('restore').hidden = false;
  title.focus();
}

function restore(saves, parts) {
  let undo;
  try { undo = putSaves(localStorage, saves, parts.map((p) => p.id)); } catch {
    say('This browser wouldn’t save the backup, so nothing has changed.');
    return;
  }
  close();
  showProgress();
  say(`Restored: ${parts.map((p) => p.name).join(', ')}.`, button('Undo', () => {
    try { undo(); showProgress(); say('Undone. Your progress is back as it was.'); } catch { say('This browser wouldn’t undo it.'); }
  }));
}
