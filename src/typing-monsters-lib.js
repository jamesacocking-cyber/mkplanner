// Rules of Wildcaps, the monster-catching typing game (typing-monsters.html): the elements, the
// monsters, how typing becomes damage, catching and growing. Nothing here touches the page, so
// tools/test-typing-monsters.mjs can check it and play whole battles. Typing itself (what counts
// as a slip, a player's usual pace) is shared with the RPG in typing-rpg-lib.js.
import { clamp, nextPace, pick, typerWpm } from './typing-rpg-lib.js';

// ---------------------------------------------------------------- elements

/**
 * In a ring, each one beats the next two and loses to the two before it, so no element is better
 * than another. `why` says why it beats each. `words` are typed for its moves.
 */
export const ELEMENTS = {
  fire: { name: 'Fire', colour: '#f2701d', quick: 'Singe', heavy: 'Wildfire', cover: 'Flare',
    why: { frost: 'melts it', leaf: 'burns it' }, clean: 'burns for three turns',
    words: 'ash blaze boil burn candle char coal cook ember fever fire flame flare forge fuel furnace glow grill heat hearth ignite kiln kindle lantern lava light match molten oven phoenix red roast scorch sear simmer smoke spark stove sun sunburn torch toast volcano warm wick wildfire' },
  frost: { name: 'Frost', colour: '#7cc8ea', quick: 'Nip', heavy: 'Whiteout', cover: 'Sleet',
    why: { leaf: 'withers it', spark: 'drains its battery' }, clean: 'slows its next turn',
    words: 'arctic bitter blizzard brisk chill cold crystal drift flake flurry freeze frost frozen glacier glaze hail ice iceberg icicle igloo jacket kelvin melt mitten nip north pale penguin polar powder quiver rime scarf shiver sleet slush snow snowfall storm thaw tundra winter white wool zero' },
  leaf: { name: 'Leaf', colour: '#5fae3f', quick: 'Lash', heavy: 'Overgrow', cover: 'Thorn',
    why: { spark: 'earths it', water: 'drinks it' }, clean: 'drains health for you',
    words: 'acorn bark bloom blossom bramble branch bud bush clover daisy fern flower forest garden grass grove growth hedge herb ivy jungle kale leaf lichen lily meadow mint moss nettle oak olive orchard petal pine plant pollen reed root seed shrub sprout stem thicket thorn tree tulip twig undergrowth vine willow wood' },
  spark: { name: 'Spark', colour: '#f2c230', quick: 'Zap', heavy: 'Blackout', cover: 'Static',
    why: { water: 'runs right through it', stone: 'splits it' }, clean: 'leaves it open to harder hits',
    words: 'amp anode arc battery bolt bulb buzz cable cell charge circuit coil copper crackle current diode dynamo electric energy flash flicker fuse grid hum input jolt kilowatt lamp lightning live magnet motor neon ohm outlet plug power pulse radio relay shock signal socket static surge switch thunder volt watt wire zap' },
  water: { name: 'Water', colour: '#3f8fdc', quick: 'Douse', heavy: 'Flood', cover: 'Rinse',
    why: { stone: 'wears it down', fire: 'puts it out' }, clean: 'softens its next two hits',
    words: 'anchor aqua bay bath bubble canal cascade coral creek current deep dive drench drip drizzle drop fish flood flow foam gush harbour island jetty kelp lagoon lake marine mist ocean pond pool puddle rain reef rinse ripple river sail sea shore soak splash spray stream surf swim tide torrent undertow wash water wave well whirlpool' },
  stone: { name: 'Stone', colour: '#a98a62', quick: 'Chip', heavy: 'Rockfall', cover: 'Grit',
    why: { fire: 'smothers it', frost: 'cracks it' }, clean: 'hardens you against two hits',
    words: 'anvil ancient basalt bedrock boulder brick canyon cavern chalk cliff cobble crag crater crust dig dust earth fossil flint gem geode granite gravel grit ground hill iron jade karst ledge limestone marble mason metal mineral mountain obsidian ore pebble quarry quartz ridge rock rubble ruby sand sediment slate stone tunnel umber valley wall zinc' },
};
export const RING = Object.keys(ELEMENTS);
export const PLAIN = { name: 'Plain', colour: '#b8b0c2', quick: 'Tap', heavy: 'Keysmash', cover: 'Tap', why: {}, clean: 'gives both charges back', words: 'alt backspace caps control delete end enter escape function home insert key legend macro number option page question return shift space tab type undo wrist' };
export const element = (id) => ELEMENTS[id] ?? PLAIN;
for (const e of [...Object.values(ELEMENTS), PLAIN]) e.words = [...new Set(e.words.split(' '))];

export const STRONG = 1.4;
export const WEAK = 1 / STRONG;
/** How well an attack of one element does against another: 1.4, 1 or 0.7. */
export function matchup(attack, target) {
  const a = RING.indexOf(attack), b = RING.indexOf(target);
  if (a < 0 || b < 0) return 1;
  const ahead = (b - a + 6) % 6;
  return ahead === 1 || ahead === 2 ? STRONG : ahead === 4 || ahead === 5 ? WEAK : 1;
}

// ---------------------------------------------------------------- monsters

/**
 * `shape` is what a monster is good at: health, attack, guard and speed. The four multiplied
 * together come to 1 for every monster, because each is worth the same in a straight fight, so
 * different never means better. Grown monsters get `GROWN` on top. `cover` is the element of the
 * third move, which reaches things its own element doesn't.
 */
const line = (el, at, cover, support, [hp, atk, guard], young, grown) => {
  const shape = { hp, atk, guard, speed: 1 / (hp * atk * guard) };
  const [id, name, about] = young, [id2, name2, about2] = grown;
  return [
    [id, { id, name, el, cover, support, shape, about, stage: 1, into: id2, at }],
    [id2, { id: id2, name: name2, el, cover, support, shape, about: about2, stage: 2, from: id }],
  ];
};
export const SPECIES = Object.fromEntries([
  ...line('fire', 14, 'spark', 'rouse', [0.95, 1.14, 0.96],
    ['charlamb', 'Charlamb', 'Its wool smoulders all year. Never knit it.'], ['blazeram', 'Blazeram', 'Its horns glow like stove rings. It has strong views on gates.']),
  ...line('water', 14, 'frost', 'mend', [1.18, 0.96, 1.02],
    ['hippuddle', 'Hippuddle', 'Brings its own puddle wherever it goes, and sits in it.'], ['hippotide', 'Hippotide', 'When it yawns, the tide goes out.']),
  ...line('leaf', 14, 'stone', 'shell', [1.05, 0.98, 1.12],
    ['hedgling', 'Hedgling', 'Half hedgehog, half hedge. Wants a trim, bites if you try.'], ['hedgehulk', 'Hedgehulk', 'Birds nest in it. It pretends not to be pleased.']),
  ...line('fire', 15, 'water', 'shell', [0.96, 1.05, 1.13],
    ['pinchar', 'Pinchar', 'Snaps its claws to strike a light.'], ['crucicrab', 'Crucicrab', 'Carries a pot of molten brass on its back. Walks very carefully.']),
  ...line('water', 15, 'leaf', 'rouse', [0.92, 1.1, 0.98],
    ['squink', 'Squink', 'Writes rude notes in ink, then swims off.'], ['inkraken', 'Inkraken', 'Eight arms, 140 words a minute.']),
  ...line('leaf', 15, 'fire', 'mend', [0.95, 1.02, 0.96],
    ['mothyme', 'Mothyme', 'Smells of roast dinner. Drawn to lamps and stock pots.'], ['mothorn', 'Mothorn', 'Dust from its wings makes gardens grow overnight.']),
  ...line('spark', 14, 'fire', 'mend', [1.12, 0.94, 1.02],
    ['ampybara', 'Ampybara', 'Everyone wants to sit next to it. Everyone regrets it.'], ['zapybara', 'Zapybara', 'Perfectly calm at nine thousand volts.']),
  ...line('spark', 15, 'frost', 'rouse', [0.88, 1.1, 0.96],
    ['filamite', 'Filamite', 'Screws itself into empty lamps to nap.'], ['filamantis', 'Filamantis', 'Its bulbs dim just before it strikes.']),
  ...line('stone', 14, 'leaf', 'shell', [1.12, 1, 1.1],
    ['wombrick', 'Wombrick', 'Digs square holes. Stacks them, somehow.'], ['wombastion', 'Wombastion', 'Has been mistaken for a castle twice.']),
  ...line('stone', 15, 'spark', 'rouse', [0.96, 1.1, 1.02],
    ['geowlet', 'Geowlet', 'Looks like a pebble until it blinks.'], ['geodowl', 'Geodowl', 'Dull outside, all amethyst inside. Knows it.']),
  ...line('frost', 14, 'water', 'rouse', [0.92, 1.08, 0.94],
    ['frostoat', 'Frostoat', 'You see the footprints first. Then no footprints.'], ['blizzermine', 'Blizzermine', 'Wears the winter like a royal collar.']),
  ...line('frost', 15, 'stone', 'mend', [1.16, 1.02, 1.04],
    ['yakicle', 'Yakicle', 'Its fringe froze in spring and it kept the look.'], ['yaklanche', 'Yaklanche', 'Runs downhill only. Once is plenty.']),
  ['qwertyrant', { id: 'qwertyrant', name: 'Qwertyrant', el: 'plain', cover: 'fire', support: 'rouse', shape: { hp: 1.06, atk: 1.04, guard: 1, speed: 1 / (1.06 * 1.04) }, stage: 2, about: 'The first monster to live in a keycap. It took all 104.' }],
]);
export const DEX = Object.keys(SPECIES);
export const STARTERS = ['charlamb', 'hippuddle', 'hedgling'];
/** The starter that beats this one, which the rival takes. */
export const beats = (starter) => STARTERS.find((s) => matchup(SPECIES[s].el, SPECIES[starter].el) > 1);

const GROWN = 1.07; // on health, attack and guard, about 23% more fight in all
export const TOP_LEVEL = 40;

/** A monster you can own: { id, kind, level, xp, hp }. */
export function makeMon(kind, level) {
  const mon = { kind, level, xp: 0, hp: 0 };
  mon.hp = monStats(mon).maxHp;
  return mon;
}
export function monStats({ kind, level }) {
  const { shape, stage } = SPECIES[kind], grown = stage === 2 ? GROWN : 1;
  return { maxHp: Math.round((29 + level * 6) * shape.hp * grown), atk: (5.4 + level * 1.14) * shape.atk * grown, guard: shape.guard * grown, speed: shape.speed };
}

export const xpFor = (level) => Math.round(9 + level * 5.5);
/** What beating one is worth: more for something above your own level, so a new catch soon catches up. */
export const xpFrom = (foe, level, share = 1) => Math.round((7 + foe.level * 3.4) * (SPECIES[foe.kind].stage === 2 ? 1.2 : 1) * clamp((foe.level / level) ** 1.6, 0.35, 2.6) * share);

/** Add experience. Returns the levels gained; growing up is a separate step, see `readyToGrow`. */
export function gainXp(mon, xp) {
  let ups = 0;
  if (mon.level >= TOP_LEVEL) return 0;
  mon.xp += xp;
  while (mon.level < TOP_LEVEL && mon.xp >= xpFor(mon.level)) {
    mon.xp -= xpFor(mon.level);
    const before = monStats(mon).maxHp;
    mon.level++;
    ups++;
    if (mon.hp > 0) mon.hp += monStats(mon).maxHp - before;
  }
  return ups;
}
export const readyToGrow = (mon) => { const s = SPECIES[mon.kind]; return s.into && mon.level >= s.at ? s.into : null; };
export function grow(mon) {
  const into = readyToGrow(mon);
  if (!into) return null;
  const before = monStats(mon).maxHp;
  mon.kind = into;
  if (mon.hp > 0) mon.hp += monStats(mon).maxHp - before;
  return into;
}

// ---------------------------------------------------------------- moves

export const SUPPORT = {
  mend: { name: 'Mend', about: 'heals two fifths, less each time', cost: 2 },
  shell: { name: 'Shell', about: 'halves the next two hits', cost: 1 },
  rouse: { name: 'Rouse', about: 'makes the next two hits 40% harder', cost: 1 },
};
export const MOST_CHARGE = 5;
export const SUPPORT_LEVEL = 6, COVER_LEVEL = 9;

/** The moves a monster knows. `cost` is in charges; a quick hit earns one. */
export function movesOf({ kind, level }) {
  const s = SPECIES[kind], own = element(s.el);
  const out = [
    { id: 'quick', name: own.quick, el: s.el, power: 1, cost: -1, words: 1 },
    { id: 'heavy', name: own.heavy, el: s.el, power: 2.2, cost: 2, words: 3, clean: own.clean },
  ];
  if (level >= COVER_LEVEL) out.push({ id: 'cover', name: element(s.cover).cover, el: s.cover, power: 1.5, cost: 1, words: 2 });
  if (level >= SUPPORT_LEVEL) out.push({ id: 'support', does: s.support, el: null, power: 0, words: 2, ...SUPPORT[s.support] });
  return out;
}

/** A monster in a battle. Everything here but `mon` is forgotten when it ends or leaves. */
export const fighter = (mon, clock = 0) => ({ mon, charge: 2, clock: clock + 1 - monStats(mon).speed * 0.01, burn: 0, soaked: 0, open: 0, hard: 0, shell: 0, rouse: 0, mends: 0 });

/** Whoever has waited longest acts; a quicker monster now and then gets two turns running. From level, the quicker one starts. */
export const nextToAct = (a, b) => (a.clock <= b.clock + 1e-9 ? a : b);
export const spendTurn = (f) => { f.clock += 1 / monStats(f.mon).speed; };
/** The next `count` turns as true for `a`, false for `b`. */
export function turnsAhead(a, b, count = 5) {
  const x = { ...a }, y = { ...b };
  return Array.from({ length: count }, () => { const up = nextToAct(x, y); spendTurn(up); return up === x; });
}

/**
 * How hard finished typing hits: 1.15 for clean, less for each slip, a little either way for speed
 * against the player's own usual pace, so a 30 wpm typist does as well as a 120 wpm one.
 */
export function attackForce(typer, pace) {
  const speed = clamp(typerWpm(typer) / pace || 1, 0.88, 1.12);
  return speed * ([1.15, 0.95, 0.8, 0.7][typer.slips] ?? 0.6);
}
/** The player's usual pace after another phrase. The first few count for more, as it starts from a guess. */
export function settlePace(pace, typer, phrases) {
  const wpm = typerWpm(typer), { length } = typer.locked.text;
  let out = pace;
  for (let i = phrases < 8 ? 5 : phrases < 20 ? 2 : 1; i; i--) out = nextPace(out, wpm, length);
  return out;
}
/** The share of a hit that gets past a brace: 60% for a clean one in time, all of it for none. */
export function braceShare(typer) {
  const done = typer.done ? 1 : typer.pos / typer.targets[0].text.length;
  return typer.done ? Math.min(0.85, 0.6 + typer.slips * 0.08) : 1 - done * 0.25;
}
/** Seconds to type something, from the player's own pace. `slack` 1 is that pace exactly. */
export function timeFor(text, pace, slack) {
  const awkward = text.replace(/[a-z ]/g, '').length;
  return 1.1 + ((text.length + awkward * 1.5) * 12 * slack) / pace;
}

/** Mending does less each time in a battle, so two menders can't go on for ever. */
const mendShare = (f) => 0.42 * 0.6 ** f.mends;

/**
 * Do a move: changes both fighters and says what happened. `force` is how well it was typed (or, for
 * a wild monster, how good it is), `clean` whether the element's extra comes with a heavy hit, and
 * `taken` the share that gets past a brace.
 */
export function useMove(user, target, move, { force = 1, clean = true, taken = 1, random = Math.random } = {}) {
  const me = monStats(user.mon), them = monStats(target.mon);
  const out = { damage: 0, heal: 0, burn: 0, match: 1, extra: null };
  user.charge = clamp(user.charge - move.cost, 0, MOST_CHARGE);
  spendTurn(user);
  if (move.does === 'mend') out.heal = Math.min(me.maxHp - user.mon.hp, Math.round(me.maxHp * mendShare(user) * clamp(force, 0.7, 1.15)));
  else if (move.does === 'shell') user.shell = 2;
  else if (move.does === 'rouse') user.rouse = 2;
  else {
    out.match = matchup(move.el, SPECIES[target.mon.kind].el);
    let hit = (me.atk * move.power * out.match * force * taken * (0.94 + random() * 0.12)) / them.guard;
    if (user.rouse) { hit *= 1.4; user.rouse--; }
    if (user.soaked) { hit *= 0.75; user.soaked--; }
    if (target.open) { hit *= 1.25; target.open--; }
    if (target.hard) { hit *= 0.75; target.hard--; }
    if (target.shell) { hit *= 0.5; target.shell--; }
    out.damage = Math.min(target.mon.hp, Math.max(1, Math.round(hit)));
    target.mon.hp -= out.damage;
    if (move.id === 'heavy' && clean) {
      out.extra = move.el;
      if (move.el === 'fire') target.burn = 3;
      if (move.el === 'frost') target.clock += 0.45 / them.speed;
      if (move.el === 'leaf') out.heal = Math.min(me.maxHp - user.mon.hp, Math.round(out.damage * 0.38));
      if (move.el === 'spark') target.open = 2;
      if (move.el === 'water') target.soaked = 2;
      if (move.el === 'stone') user.hard = 2;
      if (move.el === 'plain') user.charge = Math.min(MOST_CHARGE, user.charge + 2);
    }
  }
  user.mon.hp += out.heal;
  if (move.does === 'mend') user.mends++;
  return out;
}
/** A burn bites after its victim's own turn. Returns the damage. */
export function burnBite(f) {
  if (!f.burn || f.mon.hp <= 0) return 0;
  f.burn--;
  const bite = Math.min(f.mon.hp, Math.max(1, Math.round(monStats(f.mon).maxHp * 0.045)));
  f.mon.hp -= bite;
  return bite;
}

/** What a monster without a player does. `wits` 0 picks anything it can afford, 1 the best it can see. */
export function foeMove(user, target, { wits = 1, random = Math.random } = {}) {
  const moves = movesOf(user.mon).filter((m) => m.cost <= user.charge);
  if (random() > wits) return pick(moves, random);
  const hpLeft = user.mon.hp / monStats(user.mon).maxHp, theirs = SPECIES[target.mon.kind].el;
  const worth = (m) => {
    if (m.does === 'mend') return hpLeft < 0.55 ? 5.7 * mendShare(user) : 0;
    if (m.does === 'shell') return user.shell || hpLeft < 0.2 ? 0 : 1.15;
    if (m.does === 'rouse') return user.rouse ? 0 : user.charge >= 3 ? 1.6 : 1.1;
    const hit = m.power * matchup(m.el, theirs);
    // a charge kept is worth a bit less than half a quick hit, unless there are plenty
    return hit - m.cost * (user.charge >= MOST_CHARGE ? 0.2 : 0.4) + (m.id === 'heavy' ? 0.35 : 0);
  };
  return moves.map((m) => [worth(m) + random() * 0.35, m]).sort((a, b) => b[0] - a[0])[0][1];
}

// ---------------------------------------------------------------- catching

export const CATCH_WORDS = 3;
/**
 * Catching is all typing: three words, each against its own bar, and a slip costs time. A tired
 * monster gives longer; at full health the bar runs at about the player's top speed.
 */
export function catchSlack(foe) {
  const { maxHp } = monStats(foe.mon), kind = SPECIES[foe.mon.kind];
  const tired = 1 - foe.mon.hp / maxHp;
  const shaken = foe.burn || foe.soaked || foe.open ? 0.12 : 0;
  return Math.max(0.5, 0.66 + tired * 1.15 + shaken - (kind.stage === 2 ? 0.14 : 0) - (kind.el === 'plain' ? 0.16 : 0));
}
/** The clock for one catching word; tighter than a brace, with less time to look at it first. */
export const catchTime = (word, pace, slack) => 0.75 + (word.length * 12 * slack) / pace;
export const SLIP_COST = 0.35;
export const catchOdds = (slack) => (slack > 1.45 ? 'Worn out' : slack > 1.1 ? 'Tiring' : 'Too lively');

// ---------------------------------------------------------------- words

/** `count` words for a move: one of its element's own first, then everyday ones. None starts with a letter in `not`. */
export function moveWords(el, count, pool, { not = '', random = Math.random } = {}) {
  const own = element(el).words.filter((w) => !not.includes(w[0]));
  const out = own.length ? [pick(own, random)] : [];
  for (let tries = 0; out.length < count && tries < 300; tries++) {
    const w = pick(pool, random);
    if (!out.includes(w) && (out.length || !not.includes(w[0]))) out.push(w);
  }
  return out;
}

// ---------------------------------------------------------------- the bag

export const TEAM_SIZE = 4;
export const PRICES = { blanks: 9, snacks: 12 };
export const MOST = { blanks: 20, snacks: 6 };
export const SNACK_HEALS = 0.6;
export const coinsFrom = (foe, trainer) => Math.round((3 + foe.level * 0.9) * (trainer ? 2 : 1));
