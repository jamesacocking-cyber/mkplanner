// The world of the typing RPG: maps, who lives there, what attacks you and what they say.
//
// Map letters
//   . ground   , flowers   = path   # bridge   T tree   ^ rock   O half-buried keycap   ~ water   W wall   I brazier
//   @ where you arrive from the west   % where you arrive from the east   < > ways out
//   S shrine   $ chest   a b c wandering foes   B boss   1-9 people and signs
//   H and h a house (3 x 3 from H), G and g the Great Board (6 x 2 from G)

export const SOLID = new Set([...'T^O~WIHhGgS$123456789']);

export const FOES = {
  bunny: { name: 'Dust Bunny', hp: 0.8, atk: 0.85, slack: 1.7, words: [1, 4, 5] },
  crumb: { name: 'Crumb Goblin', hp: 1, atk: 1, slack: 1.65, words: [1, 4, 6] },
  rattlebug: { name: 'Rattlebug', hp: 0.9, atk: 1.15, slack: 1.6, words: [1, 5, 7] },
  bat: { name: 'Chatter Bat', hp: 0.8, atk: 1, slack: 1.5, words: [1, 5, 7] },
  sprite: { name: 'Ping Sprite', hp: 0.95, atk: 1.05, slack: 1.45, words: [1, 6, 8] },
  ram: { name: 'Wobble Ram', hp: 1.25, atk: 1.1, slack: 1.5, words: [2, 4, 6] },
  squelch: { name: 'Squelch', hp: 1.2, atk: 0.9, slack: 1.4, words: [1, 5, 8] },
  toad: { name: 'Rust Toad', hp: 1, atk: 1.1, slack: 1.4, words: [2, 4, 6] },
  spill: { name: 'Coffee Spill', hp: 1, atk: 1.15, slack: 1.35, words: [2, 4, 7] },
  phantom: { name: 'Phantom Press', hp: 0.9, atk: 1.05, slack: 1.35, words: [2, 4, 7] },
  armour: { name: 'Empty Case', hp: 1.3, atk: 1, def: 3, slack: 1.35, words: [2, 5, 8] },
  wraith: { name: 'Rollover Wraith', hp: 1.05, atk: 1.15, slack: 1.3, words: [3, 4, 7] },

  rattler: {
    name: 'The Rattler', boss: true, hp: 3.6, atk: 1.25, slack: 1.45, row: 'home',
    intro: ['Hsss. A loose wire is a happy wire.', 'The middle row is mine, little cap. Come and hear it rattle.'],
    lines: [
      'all your keys shall rattle', 'hear the space bar clatter', 'no clips and no grease for you', 'a loose wire is a happy wire',
      'i had the last legend for lunch', 'half a coil and then i lash', 'this vale is glad to be loud', 'slash and hiss and slash again',
    ],
    beaten: ['The snake falls quiet, and nine stolen legends roll out of its coils.'],
  },
  pingwyrm: {
    name: 'Pingwyrm', boss: true, hp: 3.9, atk: 1.05, slack: 1.35, row: 'top', special: 'double',
    tip: 'It springs back: every third turn it strikes twice.',
    intro: ['Piiing. Did you hear that? It never, ever stops.', 'Your top row makes a lovely nest.'],
    lines: [
      'every spring up here sings for me', 'your quiet typing hurts my ears', 'wait for the ringing to return', 'i will write my own story, retyped',
      'the weather up top is terribly sharp', 'try to outrun a tightly wound spring', 'we were quiet once, it was terrible', 'your upper row is property of the wyrm',
    ],
    beaten: ['The great spring winds down with one last ping. Ten more legends fall from the peak.'],
  },
  mushmaw: {
    name: 'Mushmaw', boss: true, hp: 3.2, atk: 1.25, slack: 1.3, row: 'bottom', special: 'mush',
    tip: 'Its mush soaks up sloppy hits: only clean typing does full damage.',
    intro: ['Blorp. No click. No clack. Only mush.', 'Press harder, tiny cap. Bottom out. Sink in.'],
    lines: [
      'one membrane, many mushy moments', 'sink in, become calm, never move', 'crisp switches cannot exist down here', 'come and be numb, my brave number',
      'maximum mush, minimum bounce', 'my cavern consumes even bronze combs', 'nobody has ever climbed back above me', 'zero bumps, zero clicks, much comfort',
    ],
    beaten: ['The bog belches, bubbles and goes still. The last seven legends float to the top.'],
  },
  ghosting: {
    name: 'Lord Ghosting', boss: true, hp: 5, atk: 1.3, slack: 1.25, row: null, special: 'vanish',
    tip: 'Below half health he makes letters vanish. Read the line before they fade.',
    intro: ['So. Three rows undone, and by a single keycap.', 'I am every press that never arrived. Type, then. See what reaches the page.'],
    lines: [
      'You pressed it. Nobody saw.', 'Three keys down, and I take the fourth.', 'Your best words were never sent.', 'I was here before the first letter.',
      'Hold Shift and hope, little cap.', 'What is a board without its legends?', 'Blank keys, blank pages, blank days.', 'Type faster. I can wait forever.',
      'No rollover will save you now.', 'Every typo you ever made was mine.',
    ],
    beaten: ['Lord Ghosting thins to a wisp, then to a flicker, then to nothing at all.', 'Somewhere far off, for the first time in years, every key on the Great Board goes down and every letter arrives.'],
  },
};

/** Each legend a boss gives back, and the bosses in the order they stand in the way. */
export const BOSSES = [['rattler', 'home'], ['pingwyrm', 'top'], ['mushmaw', 'bottom'], ['ghosting', null]];

export const MAPS = {
  village: {
    name: 'Homerow', theme: 'meadow', level: 1, foes: {}, east: 'vale',
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TT,..........,..........,.TT',
      'T..Hhh..Gggggg...Hhh.......T',
      'T..hhh..gggggg...hhh..~~~..T',
      'T..hhh.....1.....hhh..~~~~.T',
      'T,..=..2...=......=3...~~..T',
      'T...=......@......=......,.T',
      'T...================.......T',
      'T...4......=.......=....T..T',
      'T..,.......=.......=...5...T',
      'T..Hhh...,.=...S...======%=>',
      'T..hhh.....=...............T',
      'T..hhh======..,......6..,..T',
      'T.,.............T.........TT',
      'TT.....T..............T..TTT',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    people: {
      1: { name: 'Elder Escher', look: 'elder', talk: (s) => {
        const n = s.beaten.length;
        if (n === 0) return [
          'You there, little cap! Thank goodness. Look at the Great Board: every legend gone.',
          'Lord Ghosting took the letters off all three rows, and now nobody in Thockmoor can type a word.',
          'His first thief, the Rattler, went east into Homing Vale. Your words are your weapon: type them quickly, and type them clean.',
        ];
        if (n === 1) return ['The middle row is home! A to L, just as I remember.', 'The top row went up into the Upper Reaches, past the Vale. Mind your ears.'];
        if (n === 2) return ['Two rows back. My old switches are tingling.', 'The bottom row sank into the Mire, beyond the Reaches. Only clean typing gets through down there.'];
        if (n === 3) return ['Every letter is home, and still the Board stays dark. He is holding the last of it himself.', 'The Ghost’s Keep lies past the Mire. When letters vanish, trust what you read before they went.'];
        return ['Listen to that. Every key, every letter. You did it, little cap.', 'The roads are still full of dust and crumbs, if you want the practice.'];
      } },
      2: { name: 'Molly the modder', look: 'smith', does: 'shop', talk: () => ['Lube, foam, cables, coffee. What does your board need?'] },
      3: { name: 'Rackham', look: 'keeper', does: 'rack', talk: () => ['Three fine boards on the rack. Swap whenever you like; they never mind.'] },
      4: { name: 'Pip', look: 'child', talk: (s) => [
        s.weak.length ? `When I use Focus, the words are full of my worst letters. Yours would be ${s.weak.slice(0, 3).map((l) => l.toUpperCase()).join(', ')}!` : 'Focus learns which letters trip you up. Then it makes you type them. It is very rude and very good for you.',
      ] },
      5: { name: 'Linnea the ferrier', look: 'guide', does: 'travel', talk: (s) => [s.beaten.length ? 'My cart runs anywhere you have cleared the road to.' : 'Roads are shut until somebody deals with that snake. Then I can take you further.'] },
      6: { name: 'Sign', look: 'sign', talk: () => ['East: Homing Vale. Beware of crumbs.'] },
    },
  },
  vale: {
    name: 'Homing Vale', theme: 'meadow', level: 1, row: 'home', west: 'village', east: 'reaches', foes: { a: 'bunny', b: 'crumb', c: 'rattlebug' }, boss: 'rattler', bossLevel: 4,
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TT.......TT.......TTTT...$..TTTT',
      'T..,..a...T..,.O...TT.......TTTT',
      'T..........T.......T....c...TTTT',
      'T..====....T...b.......====.TTTT',
      '<@==..===......====.====..=..TTT',
      'T.......==..====..===.....=..TTT',
      'T..O.....====......~~.....=..TTT',
      'T........~#~......~~~~....==.^^^',
      'T.a......~#~...O...~~......==B%>',
      'TT....~~~~#~~......~........1^^^',
      'TTT..~~...==.~~~~~~~...O.....TTT',
      'T$........,=..................TT',
      'T....b.....====...c......S....TT',
      'TT.....O......==..........,..TTT',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    people: { 1: { name: 'Sign', look: 'sign', talk: () => ['Something rattles ahead. Rest at the shrine first: it heals you as often as you like.'] } },
  },
  reaches: {
    name: 'The Upper Reaches', theme: 'snow', level: 4, row: 'top', west: 'vale', east: 'mire', foes: { a: 'bat', b: 'sprite', c: 'ram' }, boss: 'pingwyrm', bossLevel: 7,
    tiles: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^.......^^^^......$^^^^^^^^',
      '^^^^....T..a...^^..T.....^^..^^^',
      '^^^...====.......b......^^...^^^',
      '^^...==..===..T......====...1^^^',
      '^^..==.....======..===..=====B%>',
      '^..==..T...^^...====....S....^^^',
      '^.==.......^^^....=..T......^^^^',
      '^.=..^^^..^^^^^...=....c...^^^^^',
      '<@=.^^^^^..^^^^...==........^^^^',
      '^....^^^.....^^....=...^^....^^^',
      '^..T....T..........==..^^^....^^',
      '^^.....c.....T......=...^..a..^^',
      '^^^......b.......O..==......$.^^',
      '^^^^^..,.....^^^......,...^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
    ],
    people: { 1: { name: 'Sign', look: 'sign', talk: () => ['Quiet please. The wyrm springs back: every third turn it strikes twice.'] } },
  },
  mire: {
    name: 'The Bottom Mire', theme: 'swamp', level: 7, row: 'bottom', west: 'reaches', east: 'keep', foes: { a: 'squelch', b: 'toad', c: 'spill' }, boss: 'mushmaw', bossLevel: 10,
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TTT..$..TT~~~~TT.......TTTT..TTT',
      'TT.......~~~~~~...a.......T...TT',
      'T..a...~~~~..~~~......O.......TT',
      'T.....~~~.......~~......~~~..1TT',
      '<@==..~~...b.....~~~...~~~===B%>',
      'T..==.~~.........~~~~..~~~=..TTT',
      'T...==##====.....~~~~~..~~=.TTTT',
      'T,...=~~...====####~~~....=...TT',
      'TT.....~~.....=..~~~~..====..TTT',
      'T...b...~~~......~~~...=.S....TT',
      'T.........~~~..c..~~..==......TT',
      'T..O..T.....~~.....##==....c..TT',
      'TT......a....~~~...~~......T.$TT',
      'TTT..T..........~~~~~..T....TTTT',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    people: { 1: { name: 'Sign', look: 'sign', talk: () => ['Mind the mush. It soaks up sloppy hits, and only clean typing does full damage.'] } },
  },
  keep: {
    name: 'The Ghost’s Keep', theme: 'keep', level: 10, row: null, west: 'mire', foes: { a: 'phantom', b: 'armour', c: 'wraith' }, boss: 'ghosting', bossLevel: 13,
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWIWWWWWWIWWWWWWWWWWWWWWIWWWWWW',
      'W.......W......a...W.......WWWWW',
      'W...a...W..........W..c....WWWWW',
      'W.......W...WWWW...W.......WWWWW',
      'W.......=...W$.W...=.......WIWIW',
      'W..WWWWWW...W..W...WWWW.WWWW...W',
      'W..I....W...W.WW......I.I......W',
      '<@======I.........b....====..B.W',
      'W..I....W...WW.W......I.I......W',
      'W..WWWWWW...W..W...WWWW.WWWW...W',
      'W.......=...W..W...=.......WIWIW',
      'W..b....W...WWWW...W..c.S..WWWWW',
      'W.....$.W..........W.......WWWWW',
      'W.......W..a.....1.W.....$.WWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    people: { 1: { name: 'Lost legend', look: 'legend', talk: () => ['I fell off a Q, I think. He hides letters when he is losing. Read quickly, then trust your fingers.'] } },
  },
};
export const MAP_ORDER = ['village', 'vale', 'reaches', 'mire', 'keep'];

/** Locks on chests: type one cleanly for everything inside. */
export const CHEST_LINES = {
  vale: ['a small glass flask', 'half a salad and a flag'],
  reaches: ['two pretty tower keys', 'your quiet upper route'],
  mire: ['maximum bronze combinations', 'seven convex music boxes'],
  keep: ['Nothing in here is haunted.', 'Quartz, jade & 9 violet gems', 'Finders, keepers; read the label.'],
};

export const mapSize = (map) => [map.tiles[0].length, map.tiles.length];
export const tileAt = (map, x, y) => map.tiles[y]?.[x] ?? 'T';

/** Everything on a map that isn't ground: [{ type, x, y, id }]. */
export function things(map) {
  const out = [];
  map.tiles.forEach((row, y) => [...row].forEach((c, x) => {
    if ('abc'.includes(c)) out.push({ type: 'foe', kind: map.foes[c], x, y });
    else if (c === 'B') out.push({ type: 'boss', kind: map.boss, x, y });
    else if (c === 'S') out.push({ type: 'shrine', x, y });
    else if (c === '$') out.push({ type: 'chest', id: out.filter((t) => t.type === 'chest').length, x, y });
    else if (/[1-9]/.test(c)) out.push({ type: 'person', id: c, x, y, ...map.people[c] });
  }));
  return out;
}
export function findTile(map, char) {
  const y = map.tiles.findIndex((r) => r.includes(char));
  return y < 0 ? null : [map.tiles[y].indexOf(char), y];
}
