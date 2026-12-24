// The world of Wildcaps (typing-monsters.html): maps, who stands where, what lives in the grass.
//
// Map letters
//   . ground   , flowers   = path   # bridge   " tall grass   T tree   ^ rock   O half-buried keycap   ~ water
//   W wall   I brazier   @ where you arrive from the west   % where you arrive from the east   < > ways out
//   S shrine   $ chest   B the map's keeper, who bars the way east   1-9 people, signs and trainers
//   H and h a house (3 x 3 from H)

export const SOLID = new Set([...'T^O~WIHhS$B123456789']);

/**
 * How good each kind of opponent is: `force` is how hard its hits land, `wits` how often it picks its
 * best move, and `slack` the time to brace, as a multiple of what the words take at the player's own pace.
 */
export const SKILL = {
  wild: { force: 0.95, wits: 0.55, slack: 1.55 }, trainer: { force: 1.15, wits: 0.75, slack: 1.45 },
  keeper: { force: 1.35, wits: 0.95, slack: 1.35 }, champion: { force: 1.35, wits: 1, slack: 1.28 },
};

const trainer = (name, look, team, before, after) => ({ name, look, team, before, after });

export const MAPS = {
  town: {
    name: 'Baseplate', theme: 'meadow', east: 'grove', wild: [],
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TT,.........T....,.......,TT',
      'T..Hhh.....,....Hhh....~~..T',
      'T..hhh..........hhh...~~~~.T',
      'T..hhh.....1....hhh...~~~~.T',
      'T...=......=.....=.2...~~..T',
      'T...=......@.....=.........T',
      'T...================....,..T',
      'T.,........=.......=...T...T',
      'T..Hhh.....=..S....=.......T',
      'T..hhh.....=.......======%=>',
      'T..hhh======.3..,......4...T',
      'T.,.............T.........TT',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    people: {
      1: { name: 'Auntie Kit', look: 'elder', does: 'kit' },
      2: { name: 'Molly', look: 'smith', does: 'shop', talk: () => ['Blank caps for catching, snacks for mending. Coins on the bench, please.'] },
      3: { name: 'Pip', look: 'child', talk: (g) => [g.badges.length % 2
        ? 'If the monster you’re using is quick enough, it gets two turns in a row! Watch the row of arrows at the top.'
        : 'Don’t throw a blank cap at a monster that’s full of beans. Tire it out first, then you get longer to type.'] },
      4: { name: 'Sign', look: 'sign', talk: () => ['East: Gasket Grove. Wild monsters live in the tall grass.'] },
    },
  },
  grove: {
    name: 'Gasket Grove', theme: 'meadow', west: 'town', east: 'coast', badge: 'leaf',
    wild: [['mothyme', 4, 3, 5], ['wombrick', 3, 3, 5], ['ampybara', 2, 3, 5], ['pinchar', 2, 3, 5], ['hedgling', 1, 4, 5]],
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TTT....""""TT....,...TTT.$..TTTT',
      'TT....."""""T........"""....TTTT',
      'T..,...""""...O.....""""".....TT',
      'T........"....====..."""..T...TT',
      'T...====......=..=..........1.TT',
      '<@===..==..2===..==..========B%>',
      'T.......====......====......TTTT',
      'T.""".............."""".....TTTT',
      'T"""""...T..~~~....""""".....TTT',
      'T"""""..TT.~~~~~...."""..S...TTT',
      'TT"""...T..~~~~~..O.........TTTT',
      'TTT$........~~~...........,..TTT',
      'TTT...T..,........TT...T....TTTT',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    people: {
      1: { name: 'Sign', look: 'sign', talk: () => ['Keeper Fern uses Leaf. Fire burns it, Frost withers it.'] },
      2: trainer('Rory the rambler', 'guide', [['mothyme', 5], ['wombrick', 5]], ['First day out? Mine too. Let’s find out who read the manual.'], ['I did not read the manual.']),
      B: trainer('Keeper Fern', 'fern', [['mothyme', 7], ['hedgling', 8]], ['Six keepers, six legends to win. Mine is Leaf.', 'Type as if you’re pruning: quick, and nothing you’ll regret.'], ['Tidy work. The Leaf legend is yours, and the road to the coast is open.']),
    },
  },
  coast: {
    name: 'Clack Coast', theme: 'coast', west: 'grove', east: 'quarry', badge: 'water',
    wild: [['squink', 5, 7, 10], ['pinchar', 3, 7, 10], ['geowlet', 2, 8, 10], ['hippuddle', 1, 8, 10]],
    tiles: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~....~~~~~~~~~~~~..$.~~~~~',
      '~~~~.....""".~~~~~~~~.."""..~~~~',
      '~~~....."""""..~~~~~..""""".~~~~',
      '~~..O....""".....~~....""".....~',
      '~....====....,....~~........1.~~',
      '<@====..=....2====##====.====B%>',
      '~.......=====...=.~~...===...~~~',
      '~..""".............~~........~~~',
      '~.""""".....T....~~~~...."""..~~',
      '~~.""".....TT...~~~~~~.."""""..~',
      '~~~.....S.......~~~~~~..""""..~~',
      '~~~~.......,...~~~~~~~~...3..~~~',
      '~~~~~~~~..$..~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    people: {
      1: { name: 'Sign', look: 'sign', talk: () => ['Keeper Marina uses Water. Leaf drinks it, Spark runs right through it.'] },
      2: trainer('Tab', 'rival', 'rival', ['You took the last starter but one. I took the one that beats it. Nothing personal.'], ['Hm. Beaten by the board, not by the picture on it. I’ll be back.']),
      3: trainer('Sandy the beachcomber', 'guide', [['pinchar', 11], ['geowlet', 11], ['squink', 11]], ['Found three keycaps on the beach today. All three bite.'], ['Back to combing, then.']),
      B: trainer('Keeper Marina', 'marina', [['squink', 13], ['hippuddle', 13], ['hippotide', 15]], ['The Water legend is mine to give.', 'My monsters soften your hits. Hit them cleanly or don’t bother.'], ['Well, that sank me. Take the Water legend, and mind the quarry.']),
    },
  },
  quarry: {
    name: 'Brass Quarry', theme: 'quarry', west: 'coast', east: 'crater', badge: 'stone',
    wild: [['geowlet', 4, 11, 14], ['wombrick', 4, 11, 13], ['filamite', 3, 11, 14], ['yakicle', 1, 12, 14]],
    tiles: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^...""""..^^^^^....$..^^^^^^^',
      '^^.....""""""..^^^......"""..^^^',
      '^..O....""""....^^....."""""..^^',
      '^....====.....======....."""..^^',
      '^..===..===2===.^..==.........^^',
      '<@==......^^....^^..====..===B%>',
      '^......^^^^^^..^^^.....=..=1.^^^',
      '^."""..^^^^^^..^^^^....=..=..^^^',
      '^""""".^^^^...^^^^^....=..=..^^^',
      '^"""""..^^..S..^^^..T..====..^^^',
      '^^."""............."""........^^',
      '^^^....$.O...3....""""".....^^^^',
      '^^^^^.....^^.....^."""..^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
    ],
    people: {
      1: { name: 'Sign', look: 'sign', talk: () => ['Keeper Cliff uses Stone. Water wears it down, Spark splits it.'] },
      2: trainer('Dusty the digger', 'smith', [['wombrick', 15], ['filamite', 15], ['geowlet', 15]], ['I dig. They dig. You’re standing where we dig.'], ['Fine. We’ll dig over there.']),
      3: trainer('Gemma the jeweller', 'keeper', [['geowlet', 16], ['geodowl', 17]], ['Two geodes, one careful owner. Shall we?'], ['A flawless cut. Well typed.']),
      B: trainer('Keeper Cliff', 'cliff', [['wombrick', 18], ['geodowl', 18], ['wombastion', 20]], ['Stone doesn’t hurry. Stone doesn’t slip either.', 'Show me you can manage one of the two.'], ['You managed both. The Stone legend. It’s heavier than it looks.']),
    },
  },
  crater: {
    name: 'Solder Crater', theme: 'crater', west: 'quarry', east: 'pass', badge: 'fire',
    wild: [['pinchar', 4, 15, 18], ['charlamb', 2, 15, 17], ['ampybara', 3, 15, 18], ['crucicrab', 1, 17, 19]],
    tiles: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^..$.^^^~~~~~^^^..."""..^^^^',
      '^^^......^^~~~~~~~^^.."""""..^^^',
      '^^..""".....~~~~~~....""""....^^',
      '^..""""".....~~~~......""...1.^^',
      '^..""""..===2====.....====....^^',
      '<@==..====..~~..====..=..====B%>',
      '^..====....~~~~....====....^^^^^',
      '^..........~~~~..T........^^^^^^',
      '^^..O...S...~~......."""...^^^^^',
      '^^^............^^.."""""....^^^^',
      '^^^^.."""....^^^^^."""""..T.$^^^',
      '^^^^.""""".3...^^^.."""......^^^',
      '^^^^^.""".....^^^^^......^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
    ],
    people: {
      1: { name: 'Sign', look: 'sign', talk: () => ['Keeper Bernie uses Fire. Water puts it out, Stone smothers it.'] },
      2: trainer('Flux the solderer', 'smith', [['pinchar', 19], ['ampybara', 20], ['filamite', 20]], ['Stand back. No, further. Right, go.'], ['Cold joint. Every time.']),
      3: trainer('Roma the cook', 'elder', [['charlamb', 20], ['mothyme', 20], ['crucicrab', 21]], ['Lava is just a very good stove. Hungry?'], ['Overdone. I’ll try again tomorrow.']),
      B: trainer('Keeper Bernie', 'bernie', [['charlamb', 22], ['crucicrab', 23], ['blazeram', 24]], ['Ha! Another one who walked all this way to get toasted.', 'A burn takes its time. You won’t have any.'], ['Whoof. You put that out fast. The Fire legend is yours; it’s still warm.']),
    },
  },
  pass: {
    name: 'Ping Pass', theme: 'snow', west: 'crater', east: 'hall', badge: 'frost',
    wild: [['frostoat', 4, 19, 22], ['yakicle', 4, 19, 22], ['mothorn', 1, 20, 22], ['yaklanche', 1, 21, 23], ['geodowl', 1, 20, 22]],
    tiles: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^...""".^^^^..$.^^^^^^^^^^^',
      '^^^.....""""".^^^....T.."""..^^^',
      '^^..T...""""...^^......"""""..^^',
      '^^....====......2===..."""""..^^',
      '^...===..=...====..=....."""..^^',
      '^..==....=====.....====.......^^',
      '<@==..^^.....T..^^....====...1^^',
      '^....^^^^.....^^^^^......====B%>',
      '^..T..^^...S...^^^..T........^^^',
      '^."""...............""".....^^^^',
      '^""""".O...3......."""""..T..^^^',
      '^"""""..T.$...^^...."""".....^^^',
      '^^."""......^^^^^........^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
    ],
    people: {
      1: { name: 'Sign', look: 'sign', talk: () => ['Keeper Wynn uses Frost. Fire melts it, Stone cracks it.'] },
      2: trainer('Tab', 'rival', 'rival', ['There you are. We’ve both been practising. Mine’s been practising on you, mostly.'], ['Again! Right. The Static Hall. Last one up the steps loses.']),
      3: trainer('Skeet the skier', 'child', [['frostoat', 25], ['zapybara', 25], ['yakicle', 26]], ['I can’t stop! I mean it! I never learned how!'], ['Thanks. That stopped me.']),
      B: trainer('Keeper Wynn', 'wynn', [['yaklanche', 27], ['frostoat', 27], ['blizzermine', 29]], ['Quiet up here, isn’t it? You can hear every slip.', 'Let’s hear yours.'], ['Silence. Lovely. The Frost legend is yours. One more, then the hall.']),
    },
  },
  hall: {
    name: 'The Static Hall', theme: 'keep', west: 'pass', badge: 'spark',
    wild: [['filamantis', 3, 26, 29], ['zapybara', 3, 26, 29], ['inkraken', 1, 27, 29], ['blizzermine', 1, 27, 29], ['crucicrab', 1, 27, 29], ['hedgehulk', 1, 27, 29]],
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWIWWWWWWIWWWWWWWWIWWWWWWWIWWWW',
      'W..""...W...........W.........WW',
      'W."""...W..2........W..$......WW',
      'W."""...=...WWWW....W.........WW',
      'W..""...W...W$.W....=....WIWWIWW',
      'WWW..WWWW...W..W....W....W....WW',
      'W......I....W.WW..WWWWWWWI....WW',
      '<@==.......====..........B..3..W',
      'W......I....W.WW..WWWWWWWI....WW',
      'WWW..WWWW...W..W....W....W....WW',
      'W..""...W...W..W....=....WIWWIWW',
      'W."""...=...WWWW....W..S......WW',
      'W."""...W......1....W.........WW',
      'W..""...W...........W......$..WW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    people: {
      1: { name: 'Sign', look: 'sign', talk: () => ['Keeper Volta uses Spark. Leaf earths it, Frost drains its battery. Behind the last door: the champion.'] },
      2: trainer('Watts the electrician', 'keeper', [['filamantis', 29], ['geodowl', 29], ['zapybara', 29]], ['Hands off the walls. And the floor. And me.'], ['Tripped my breaker, that did.']),
      3: trainer('Champion Tab', 'rival', 'champion', ['Took your time. I’ve been champion for nearly an hour.', 'Everything you’ve caught, everything you’ve got. Go.'], ['…Fair. Completely fair. Champion.']),
      B: trainer('Keeper Volta', 'volta', [['ampybara', 31], ['filamantis', 31], ['zapybara', 33]], ['Last legend. Everyone gets this far with sweaty hands.', 'Sweat conducts.'], ['Discharged. The Spark legend is yours, and the door behind me is open. Good luck in there.']),
    },
  },
};
export const MAP_ORDER = Object.keys(MAPS);
/** After the champion falls, something is loose in the last room of the hall. */
export const LEGEND = { kind: 'qwertyrant', level: 35 };

/** The rival's team: the starter that beats yours, and company. */
export function rivalTeam(map, starter, grown) {
  if (map === 'coast') return [['filamite', 10], [starter, 11]];
  if (map === 'pass') return [['geodowl', 24], ['frostoat', 24], [grown, 25]];
  return [['yaklanche', 33], ['inkraken', 33], ['mothorn', 33], [grown, 35]];
}

/** What a chest holds; its lock is the line. */
export const CHESTS = {
  grove: ['the grass is full of eyes', 'a leaf on every branch'],
  coast: ['salt gets under every key', 'low tide, high spirits'],
  quarry: ['one good stone deserves another', 'dig twice, type once'],
  crater: ['do not touch the red part', 'warm hands, cool head'],
  pass: ['cold fingers miss the home row', 'snow makes no sound at all'],
  hall: ['please mind the live wires', 'every switch has its moment', 'nearly there now, champion'],
};

export const mapSize = (map) => [map.tiles[0].length, map.tiles.length];
export const tileAt = (map, x, y) => map.tiles[y]?.[x] ?? 'T';
export function findTile(map, char) {
  const y = map.tiles.findIndex((r) => r.includes(char));
  return y < 0 ? null : [map.tiles[y].indexOf(char), y];
}
/** Everyone and everything on a map that isn't ground: [{ type, id, x, y }]. */
export function things(map) {
  const out = [];
  map.tiles.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === 'S') out.push({ type: 'shrine', x, y });
    else if (c === '$') out.push({ type: 'chest', id: out.filter((t) => t.type === 'chest').length, x, y });
    else if (map.people?.[c]) out.push({ type: map.people[c].team ? 'trainer' : 'person', id: c, x, y, ...map.people[c] });
  }));
  return out;
}
/** Something from the grass: { kind, level }. */
export function wildOne(map, random = Math.random) {
  const all = map.wild.reduce((n, w) => n + w[1], 0);
  let at = random() * all;
  for (const [kind, weight, low, high] of map.wild) {
    at -= weight;
    if (at < 0) return { kind, level: low + Math.floor(random() * (high - low + 1)) };
  }
  return null;
}
