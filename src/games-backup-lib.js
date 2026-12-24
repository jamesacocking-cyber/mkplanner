// The backup file for the typing games: what goes in it, reading one back, and putting it in place.
// `storage` is localStorage, or anything with the same methods.

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (value) => (Array.isArray(value) ? value : []);

/**
 * What a backup is made of, a line each on the restore screen. A saved key belongs to the first part
 * it fits. `about` tells how far along the saves in it are, or gives null when there's nothing to tell.
 */
export const PARTS = [
  {
    id: 'racer', name: 'Racer', fits: (key) => key.startsWith('mkplanner-racer'),
    about: (saves) => {
      const times = Object.values(saves['mkplanner-racer-ghosts'] ?? {}).reduce((n, track) => n + Object.keys(track ?? {}).length, 0);
      return times ? count(times, 'best time') : null;
    },
  },
  {
    id: 'shooter', name: 'Shooter', fits: (key) => key.startsWith('mkplanner-shooter'),
    about: (saves) => {
      const runs = list(saves['mkplanner-shooter-runs']).length, next = saves['mkplanner-shooter-checkpoint']?.floor;
      return [runs ? count(runs, 'saved score') : null, next ? `a run waiting at floor ${next + 1}` : null].filter(Boolean).join(', ') || null;
    },
  },
  {
    id: 'rpg', name: 'RPG', fits: (key) => key.startsWith('mkplanner-typing-rpg'),
    about: (saves) => {
      const game = saves['mkplanner-typing-rpg'];
      return game?.hero ? `level ${game.hero.level}, ${count(list(game.beaten).length, 'boss', 'bosses')} beaten` : null;
    },
  },
  {
    id: 'monsters', name: 'Wildcaps', fits: (key) => key.startsWith('mkplanner-typing-monsters'),
    about: (saves) => {
      const game = saves['mkplanner-typing-monsters'];
      return game ? `${count(list(game.caught).length, 'monster')} caught, ${game.champion === true ? 'champion' : `${list(game.badges).length} of 6 legends`}` : null;
    },
  },
  {
    id: 'typing', name: 'Typing test and key map', fits: (key) => ['mkplanner-typing', 'mkplanner-typing-results', 'mkplanner-typing-keys'].includes(key),
    about: (saves) => {
      const tests = list(saves['mkplanner-typing-results']).length, keys = Object.keys(saves['mkplanner-typing-keys'] ?? {}).length;
      return [tests ? count(tests, 'test') : null, keys ? count(keys, 'key') + ' on the map' : null].filter(Boolean).join(', ') || null;
    },
  },
  { id: 'other', name: 'Other games', fits: (key) => key.startsWith('mkplanner-typing-'), about: () => 'some progress' },
];
const partOf = (key) => PARTS.find((p) => p.fits(key));
const isSave = (value) => typeof value === 'boolean' || (typeof value === 'object' && value !== null);

/** Everything the games have saved: { key: value }. */
export function readSaves(storage) {
  const saves = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!partOf(key)) continue;
    try {
      const value = JSON.parse(storage.getItem(key));
      if (isSave(value)) saves[key] = value;
    } catch { /* not something a game saved */ }
  }
  return saves;
}

export const makeBackup = (saves, now = new Date()) => JSON.stringify({ app: 'mkplanner', kind: 'games', v: 1, at: now.toISOString(), saves });

/** What a backup file holds, { at, saves }. Throws an Error whose message can be shown. */
export function readBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch { /* told below */ }
  if (file?.app !== 'mkplanner' || file.kind !== 'games' || typeof file.saves !== 'object' || !file.saves) throw new Error('That isn’t a backup file from this page.');
  if (file.v !== 1) throw new Error('That backup was made by a newer version of this page. Reload the page and try again.');
  const saves = Object.fromEntries(Object.entries(file.saves).filter(([key, value]) => partOf(key) && isSave(value)));
  if (!Object.keys(saves).length) throw new Error('There’s no progress in that backup.');
  const at = new Date(file.at);
  return { at: Number.isNaN(at.getTime()) ? null : at, saves };
}

/** The parts that some saves cover: [{ id, name, about, saves }]. */
export function partsOf(saves) {
  return PARTS.map((part) => {
    const mine = Object.fromEntries(Object.entries(saves).filter(([key]) => partOf(key) === part));
    let about = null;
    try { about = part.about(mine); } catch { /* an odd save: the game decides what to do with it */ }
    return { id: part.id, name: part.name, about, saves: mine };
  }).filter((part) => Object.keys(part.saves).length);
}

/**
 * Make some parts exactly what they are in `saves`, leaving the others alone. All or nothing: if the
 * browser runs out of room, what was there is put back and this throws. Gives a function that undoes it.
 */
export function putSaves(storage, saves, ids) {
  const mine = (key) => ids.includes(partOf(key)?.id);
  const keys = () => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(mine);
  const before = keys().map((key) => [key, storage.getItem(key)]);
  const put = (entries) => {
    for (const key of keys()) storage.removeItem(key);
    for (const [key, text] of entries) storage.setItem(key, text);
  };
  try { put(Object.entries(saves).filter(([key]) => mine(key)).map(([key, value]) => [key, JSON.stringify(value)])); } catch (e) {
    put(before);
    throw e;
  }
  return () => put(before);
}
