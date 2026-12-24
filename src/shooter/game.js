// The shooter itself: walking, foes, typing and points. Knows nothing about the page or the drawing,
// so tools/test-typing-shooter.mjs can play it. Tell it about time with update(seconds) and about keys
// with type(letter); it reports what happened through `on(event, details)`.
import { buildLevel, FLOORS, NIGHT } from './levels.js';
import { COFFEE, DRUM, SPEECHES, STREAK_STEP, WordDeck, bonuses, figures, multiplier, secondsFor } from './rules.js';

/** tall: height in cells. hover: how far off the floor. letters: how long its word is. hurts: per blow. */
export const KINDS = {
  fluff: { name: 'Fluff', tall: 0.72, letters: [3, 4], hurts: 8 },
  rattler: { name: 'Rattler', tall: 0.62, letters: [4, 6], hurts: 10 },
  ghost: { name: 'Ghost key', tall: 0.72, hover: 0.18, letters: [5, 6], hurts: 8, spits: true },
  spill: { name: 'Spill', tall: 0.92, letters: [6, 7], hurts: 12 },
  solderer: { name: 'Solderer', tall: 1.08, letters: [8, 11], hurts: 16 },
  bigfluff: { name: 'Big Fluff', tall: 1.22, hurts: 18, boss: true },
  foreman: { name: 'The Foreman', tall: 1.3, hurts: 20, boss: true, spits: true },
  motherboard: { name: 'The Motherboard', tall: 1.32, hurts: 22, boss: true, spits: true },
};
const REACH = 1.15; // how close a foe gets before it hits you
const SPAWN = 0.55; // seconds to climb out of the floor
export const DYING = 0.5;
const WALK = 3.1; // cells a second
const ease = (k) => k * k * (3 - 2 * k);
const between = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; // the short way round

export class Game {
  /**
   * mode is 'floors' or 'night'; pace is the typing speed, in words a minute, that just keeps up;
   * carry is the { health, score } brought from the floor before; steady keeps the view from turning.
   */
  constructor({ mode = 'floors', floor = 0, pace = 30, list = 'everyday', random = Math.random, on = () => {}, carry = null, steady = false }) {
    Object.assign(this, { mode, floor, pace, startPace: pace, random, on, steady });
    this.deck = new WordDeck(list, random);
    this.level = buildLevel(mode === 'night' ? NIGHT : FLOORS[floor]);
    this.health = Math.min(100, (carry?.health ?? 100) + (carry ? 35 : 0));
    this.score = carry?.score ?? 0;
    this.streak = 0;
    this.strokes = [];
    this.keyAt = 0; // when the last right letter of the word in hand was pressed
    this.tally = { right: 0, wrong: 0, fighting: 0, kills: 0, hurt: 0, bestStreak: 0, missed: {} };
    this.time = 0;
    this.wave = 0;
    this.foes = [];
    this.bolts = [];
    this.items = [];
    this.specks = [];
    this.shots = [];
    this.target = null;
    this.state = 'walk';
    this.nextStop = 0;
    this.path = this.level.plan.path;
    this.leg = 0; // which stretch of the path, and how far along it
    this.along = 0;
    const [[x, y], [x1, y1]] = this.path;
    this.me = { x, y, angle: Math.atan2(y1 - y, x1 - x), bob: 0, speed: 0 };
  }

  // ------------------------------------------------------------ time

  update(dt) {
    this.time += dt;
    for (const s of this.specks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vz -= 5 * dt; if (s.z < 0.02) { s.z = 0.02; s.vz *= -0.4; s.vx *= 0.6; s.vy *= 0.6; } }
    this.specks = this.specks.filter((s) => s.t < s.life);
    for (const s of this.shots) s.t += dt;
    this.shots = this.shots.filter((s) => s.t < s.life);
    for (const f of this.foes) if (f.dying != null) f.dying += dt;
    this.foes = this.foes.filter((f) => f.dying == null || f.dying < DYING);
    this.slideDoors(dt);
    if (this.state === 'walk') this.walk(dt);
    else if (this.state === 'fight') this.fight(dt);
    else if (this.state === 'dead') this.me.fallen = Math.min(1, (this.me.fallen ?? 0) + dt * 1.6);
  }

  slideDoors(dt) {
    for (const [cell, d] of this.level.doors) {
      const near = this.state === 'walk' && Math.hypot(d.x - this.me.x, d.y - this.me.y) < 2.6;
      if (near && !d.open) this.on('door');
      d.open = Math.max(0, Math.min(1, d.open + (near ? dt * 2.2 : -dt * 2)));
      this.level.cells[cell] = d.open >= 0.98 ? 0 : 255;
    }
  }

  walk(dt) {
    const stop = this.level.stops[this.nextStop];
    const { me } = this;
    let left = Math.hypot(this.path[this.leg + 1][0] - me.x, this.path[this.leg + 1][1] - me.y);
    for (let i = this.leg + 1; i < stop.at; i++) left += Math.hypot(this.path[i + 1][0] - this.path[i][0], this.path[i + 1][1] - this.path[i][1]);
    // wait for a door that hasn't slid open yet
    const shut = [...this.level.doors.values()].some((d) => d.open < 0.55 && Math.hypot(d.x - me.x, d.y - me.y) < 1.2 && (d.x - me.x) * Math.cos(me.angle) + (d.y - me.y) * Math.sin(me.angle) > 0);
    const want = shut ? 0 : Math.min(WALK, 0.5 + left * 1.8);
    me.speed += (want - me.speed) * Math.min(1, dt * 7);
    let go = me.speed * dt;
    me.bob += go;
    while (go > 0) {
      const [bx, by] = this.path[this.leg + 1];
      const d = Math.hypot(bx - me.x, by - me.y);
      if (d > go) { me.x += (bx - me.x) / d * go; me.y += (by - me.y) / d * go; break; }
      go -= d;
      [me.x, me.y] = [bx, by];
      if (this.leg + 1 >= stop.at) return this.arrive(stop);
      this.leg++;
    }
    // look a little way ahead, and towards the room as the stop comes up
    let ahead = 1.8, [ax, ay] = [me.x, me.y];
    for (let i = this.leg + 1; i <= stop.at && ahead > 0; i++) {
      const [bx, by] = this.path[i];
      const d = Math.hypot(bx - ax, by - ay);
      const k = Math.min(1, ahead / Math.max(d, 1e-6));
      ax += (bx - ax) * k; ay += (by - ay) * k;
      ahead -= d;
    }
    const face = left < 1.3 ? stop.angle : Math.atan2(ay - me.y, ax - me.x);
    me.angle = between(me.angle, face, Math.min(1, dt * 5));
  }

  arrive(stop) {
    this.state = 'fight';
    this.me.speed = 0;
    this.stop = stop;
    this.leg = Math.min(stop.at, this.path.length - 2);
    this.queue = [...stop.foes];
    this.items = [];
    this.sinceSpawn = 9;
    this.untilWave = 0;
    if (stop.coffee && this.health < 100) this.place('coffee');
    if (stop.drum) this.place('drum');
    this.on('fight', { boss: stop.boss ? KINDS[stop.foes[0]].name : null });
  }

  fight(dt) {
    const { me, stop, target } = this;
    // face the room, turning a little towards whatever is being shot at
    const aim = target ? between(stop.angle, Math.atan2(target.y - me.y, target.x - me.x), 0.3) : stop.angle;
    me.angle = between(me.angle, this.steady ? stop.angle : aim, Math.min(1, dt * 5));
    const living = this.alive();
    if (living.length || this.bolts.length) this.tally.fighting += dt;
    this.sinceSpawn += dt;
    if (stop.endless && !this.queue.length && !living.length) this.nextWave(dt);
    const boss = living.find((f) => f.boss);
    const together = boss ? Math.min(2, stop.together) : stop.together;
    // the next one comes when there's room, sooner if there's nothing left to shoot
    if (this.queue.length && living.length < together && (this.sinceSpawn > secondsFor(7, this.pace) || !living.length)) this.spawn(this.queue.shift());
    for (const f of living) this.moveFoe(f, dt);
    for (const b of this.bolts) {
      b.t += dt;
      if (b.t >= b.flight) { b.gone = true; this.hurt(7, 'bolt'); }
    }
    this.bolts = this.bolts.filter((b) => !b.gone);
    if (this.state === 'fight' && !this.queue.length && !this.foes.length && !this.bolts.length && !stop.endless) this.cleared();
  }

  cleared() {
    this.items = [];
    this.target = null;
    this.nextStop++;
    if (this.nextStop < this.level.stops.length) {
      this.state = 'walk';
      this.on('cleared');
      return;
    }
    this.state = 'won';
    this.bonus = bonuses({ ...this.tally, health: this.health });
    this.score += this.bonus.accuracy + this.bonus.health;
    this.on('won');
  }

  nextWave(dt) {
    this.untilWave -= dt;
    if (this.untilWave > 0) return;
    this.untilWave = 1.6;
    this.wave++;
    this.pace = Math.round(this.startPace * (1 + (this.wave - 1) * 0.12));
    const mix = ['fluff', 'fluff', 'rattler', 'rattler', 'ghost', 'spill', 'solderer'].slice(0, 2 + this.wave);
    this.queue = Array.from({ length: Math.min(12, 3 + this.wave) }, () => mix[Math.floor(this.random() * mix.length)]);
    this.stop.together = Math.min(4, 2 + Math.floor(this.wave / 3));
    if (this.wave % 5 === 0) this.queue.push(['bigfluff', 'foreman', 'motherboard'][(this.wave / 5 - 1) % 3]);
    if (this.wave % 2 === 0 && this.health < 100) this.place('coffee');
    if (this.wave % 3 === 0) this.place('drum');
    this.on('wave', { wave: this.wave, pace: this.pace });
  }

  // ------------------------------------------------------------ foes

  alive() { return this.foes.filter((f) => f.dying == null); }

  /** First letters that would be ambiguous. */
  taken() {
    const out = new Set([...this.alive(), ...this.items, ...this.bolts].map((x) => x.word[x.at ?? 0]));
    for (const x of [...this.alive(), ...this.items]) out.add(x.word[0]);
    for (const f of this.alive()) for (const s of f.speech ?? []) out.add(s[0]); // what a boss will say next
    return out;
  }

  /** Take a boss's next line, passing over one that starts like something else on the screen. */
  nextLine(speech, but) {
    const others = this.alive().filter((f) => f !== but);
    const starts = new Set([...others, ...this.items, ...this.bolts].map((x) => x.word[0]));
    const free = speech.findIndex((s) => !starts.has(s[0]));
    const [line] = speech.splice(Math.max(0, free), 1);
    if (free < 0) { // the boss gets its way: whatever starts the same gives up its word
      this.items = this.items.filter((i) => i.word[0] !== line[0] || i === this.target);
      for (const f of others) if (f.word[0] === line[0] && f !== this.target) f.word = this.deck.deal(f.letters, new Set([...starts, line[0]]));
    }
    return line;
  }

  spot(where = () => true) {
    const free = this.stop.spots.filter((s) => [...this.alive(), ...this.items].every((f) => Math.hypot(f.x - s.x, f.y - s.y) > 1.1));
    const pool = free.filter(where);
    const from = pool.length ? pool : free.length ? free : this.stop.spots;
    return from[Math.floor(this.random() * from.length)];
  }

  /** Long enough to type everything on the screen at the chosen pace, with a little to spare. */
  timeFor(word) {
    const waiting = this.alive().reduce((n, f) => n + f.word.length - f.at, 0);
    return Math.max(2.2, secondsFor(word.length + waiting, this.pace) * 1.2 + 0.55 * (this.alive().length + 1) + 0.6);
  }

  spawn(kind) {
    const k = KINDS[kind];
    const speech = k.boss ? [...SPEECHES[kind]] : null;
    const taken = this.taken();
    const word = speech ? this.nextLine(speech) : this.deck.deal(k.letters, taken);
    const spot = this.spot(k.boss ? (s) => Math.abs(s.off) < 0.16 && s.d > 6.5 : (s) => s.d > 5.4);
    const f = {
      kind, ...k, word, at: 0, speech, parts: speech ? speech.length + 1 : 1, x: spot.x, y: spot.y, born: 0, step: this.random(), hitAt: -9, biteAt: -9,
      side: this.freeSide(), untilBlow: 0, untilSpit: k.boss ? 5 : 2.2, hover: k.hover ?? 0,
    };
    f.speed = this.speedFor(f);
    this.foes.push(f);
    this.sinceSpawn = 0;
    this.on('spawn', f);
  }

  /** Foes stop side by side, not on top of each other. */
  freeSide() {
    const used = new Set(this.alive().map((f) => f.side));
    return [0, 1, -1, 2, -2].find((s) => !used.has(s)) ?? 0;
  }

  goal(f) {
    const near = f.boss ? 1.5 : f.spits ? 3.6 : REACH;
    const a = this.stop.angle + f.side * (f.spits && !f.boss ? 0.2 : 0.42);
    return [this.me.x + Math.cos(a) * near, this.me.y + Math.sin(a) * near];
  }

  speedFor(f) {
    const [gx, gy] = this.goal(f);
    return Math.hypot(gx - f.x, gy - f.y) / this.timeFor(f.word);
  }

  moveFoe(f, dt) {
    f.born += dt;
    if (f.born < SPAWN) return;
    if (f.knock > 0) { // sent reeling, bosses only
      const k = Math.min(dt, f.knock);
      f.knock -= k;
      f.x += f.kx * k; f.y += f.ky * k;
      return;
    }
    const [gx, gy] = this.goal(f);
    const d = Math.hypot(gx - f.x, gy - f.y);
    const go = Math.min(d, f.speed * dt);
    if (d > 0.02) {
      f.x += (gx - f.x) / d * go; f.y += (gy - f.y) / d * go;
      f.step += dt * (0.7 + f.speed * 0.8);
    } else f.step += dt * 0.5;
    if (f.spits) {
      f.untilSpit -= dt;
      if (f.untilSpit <= 0 && this.bolts.length < 2) this.spit(f);
    }
    if (d < 0.05 && (!f.spits || f.boss)) {
      f.untilBlow -= dt;
      if (f.untilBlow <= 0) {
        f.untilBlow = Math.max(1.3, secondsFor(4, this.pace) + 0.7);
        f.biteAt = this.time;
        this.hurt(f.hurts, f.kind);
        if (f.boss) this.shove(f, 2.6);
      }
    }
  }

  /** Knock a boss back up the room, and give it time enough for the words it has left. */
  shove(f, far) {
    let x = f.x, y = f.y;
    for (let k = 0; k < far; k += 0.2) { // as far as there's room
      const nx = f.x + Math.cos(this.stop.angle) * k, ny = f.y + Math.sin(this.stop.angle) * k;
      if (this.level.cells[Math.floor(ny + Math.sin(this.stop.angle) * 0.7) * this.level.w + Math.floor(nx + Math.cos(this.stop.angle) * 0.7)]) break;
      [x, y] = [nx, ny];
    }
    f.knock = 0.45;
    f.kx = (x - f.x) / f.knock; f.ky = (y - f.y) / f.knock;
    const [gx, gy] = this.goal(f);
    const rest = { length: f.word.length - f.at };
    f.speed = Math.hypot(gx - x, gy - y) / (this.timeFor(rest) - (rest.length * 12 * 1.2) / this.pace); // timeFor counts this foe already
  }

  spit(f) {
    f.untilSpit = Math.max(3.4, secondsFor(9, this.pace)) + this.random() * 1.5;
    f.biteAt = this.time;
    const taken = this.taken();
    if (this.target) taken.add(this.target.word[this.target.at + 1]);
    this.bolts.push({ word: this.deck.letter(taken), x: f.x, y: f.y, z: f.hover + f.tall * 0.55, t: 0, flight: 2 + secondsFor(6, this.pace) });
    this.on('spit', f);
  }

  /** Where a bolt is now, on its way from whoever spat it to your face. */
  boltAt(b) {
    const k = Math.min(1, b.t / b.flight);
    const tx = this.me.x + Math.cos(this.me.angle) * 0.4, ty = this.me.y + Math.sin(this.me.angle) * 0.4;
    return [b.x + (tx - b.x) * k, b.y + (ty - b.y) * k, b.z + (0.52 - b.z) * k + Math.sin(k * Math.PI) * 0.16];
  }

  hurt(amount, by) {
    if (this.state !== 'fight') return;
    this.health = Math.max(0, this.health - amount);
    this.tally.hurt += amount;
    this.hurtAt = this.time;
    this.on('hurt', { amount, by });
    if (this.health > 0) return;
    this.state = 'dead';
    this.target = null;
    this.beatenBy = by;
    this.on('dead');
  }

  place(kind) {
    if (this.items.some((i) => i.kind === kind)) return; // one left from before will do
    const word = this.deck.choose(kind === 'coffee' ? COFFEE : DRUM, this.taken());
    if (!word) return;
    const spot = this.spot((s) => Math.abs(s.off) > 0.2 && s.d < 8);
    this.items.push({ kind, word, at: 0, x: spot.x, y: spot.y, hover: 0, tall: kind === 'drum' ? 0.6 : 0.42 });
  }

  // ------------------------------------------------------------ typing

  /** Everything that can be typed at now, nearest first. */
  targets() {
    const far = (t) => Math.hypot(t.x - this.me.x, t.y - this.me.y);
    return [...this.alive(), ...this.items].sort((a, b) => far(a) - far(b));
  }

  /** A letter was pressed, `at` milliseconds on any steady clock. */
  type(letter, at = this.time * 1000) {
    if (this.state !== 'fight') return;
    const c = letter.toLowerCase();
    const bolt = this.bolts.filter((b) => b.word === c).sort((a, b) => a.flight - a.t - (b.flight - b.t))[0];
    let t = this.target;
    if (t && t.word[t.at] !== c && bolt) return this.shootBolt(bolt);
    if (!t) {
      if (bolt) return this.shootBolt(bolt);
      if (c === ' ') return; // the habit of a space after each word costs nothing
      t = this.targets().find((x) => x.word[0] === c);
      if (!t && !this.targets().length) return;
      if (t) { this.target = t; t.at = 0; this.on('lock', t); }
    }
    if (t?.at) this.note(t.word[t.at], c, at);
    this.keyAt = t && t.word[t.at] === c ? at : 0;
    if (!t || t.word[t.at] !== c) return this.miss(t?.word[t.at], c);
    this.right();
    t.at++;
    t.hitAt = this.time;
    this.shoot(t.x, t.y, t.hover + t.tall * 0.55);
    if (t.at < t.word.length) return this.on('hit', t);
    this.target = null;
    if (t.kind === 'coffee') this.drink(t);
    else if (t.kind === 'drum') this.explode(t);
    else this.beat(t);
  }

  /**
   * Keep a press for the typing test's key map. Only letters inside a word count, since the first is
   * as much about finding the word; a time of 0 means it says nothing about the key's speed.
   */
  note(want, got, at) {
    this.strokes.push({ want, got, ms: want === got && this.keyAt ? at - this.keyAt : 0 });
  }

  right() {
    this.tally.right++;
    this.streak++;
    this.tally.bestStreak = Math.max(this.tally.bestStreak, this.streak);
    if (this.streak % STREAK_STEP === 0 && this.streak <= STREAK_STEP * 7) this.on('streak', { times: multiplier(this.streak) });
  }

  miss(want, got) {
    this.tally.wrong++;
    if (want) this.tally.missed[want] = (this.tally.missed[want] ?? 0) + 1;
    this.streak = 0;
    this.missAt = this.time;
    this.on('miss', { want, got });
  }

  /** Let go of the word being typed. It has to be started again. */
  drop() {
    if (!this.target) return;
    this.target.at = 0;
    this.target = null;
    this.on('drop');
  }

  shoot(x, y, z) {
    this.shotAt = this.time;
    this.shots.push({ x, y, z, t: 0, life: 0.13, spin: Math.floor(this.random() * 6) });
  }

  shootBolt(b) {
    this.keyAt = 0;
    this.right();
    const [x, y, z] = this.boltAt(b);
    b.gone = true;
    this.bolts = this.bolts.filter((o) => o !== b);
    this.shoot(x, y, z);
    this.burst(x, y, z, 10, 'hot');
    this.gain(15, x, y, z);
    this.on('bolt', b);
  }

  gain(points, x, y, z) {
    const n = points * multiplier(this.streak);
    this.score += n;
    this.on('points', { n, x, y, z });
  }

  /** A foe's words are all typed. Bosses have more to say. */
  beat(f) {
    this.gain(f.word.length * 10, f.x, f.y, f.tall);
    if (f.speech?.length) {
      f.word = this.nextLine(f.speech, f);
      f.at = 0;
      this.burst(f.x, f.y, f.tall * 0.6, 26, 'caps');
      this.shove(f, 3.4);
      if (f.speech.length % 2 === 0 && this.floor + (this.mode === 'night' ? 1 : 0) > 0) this.queue.push('fluff');
      this.on('stagger', f);
      return;
    }
    this.kill(f);
    if (f.boss) { // everything it brought goes with it
      this.queue = this.queue.filter((k) => KINDS[k].boss);
      for (const o of this.alive()) this.kill(o);
      this.bolts = [];
    }
  }

  kill(f) {
    if (f.dying != null) return;
    f.dying = 0;
    this.killAt = this.time;
    if (this.target === f) this.target = null;
    this.tally.kills++;
    this.burst(f.x, f.y, f.hover + f.tall * 0.55, f.boss ? 90 : 24, 'caps');
    this.on('kill', f);
  }

  drink(t) {
    this.items = this.items.filter((i) => i !== t);
    this.health = Math.min(100, this.health + 30);
    this.healAt = this.time;
    this.on('drink');
  }

  explode(t) {
    this.items = this.items.filter((i) => i !== t);
    this.burst(t.x, t.y, 0.4, 50, 'hot');
    this.boomAt = { t: this.time, x: t.x, y: t.y };
    for (const f of this.alive()) if (!f.boss) { this.gain(f.word.length * 10, f.x, f.y, f.tall); this.kill(f); }
    this.on('boom');
  }

  burst(x, y, z, n, colours) {
    for (let i = 0; i < n; i++) {
      const a = this.random() * Math.PI * 2, s = 0.4 + this.random() * 1.8;
      this.specks.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 0.6 + this.random() * 2.4, t: 0, life: 0.5 + this.random() * 0.9, size: 0.02 + this.random() * 0.045, colours, pick: this.random() });
    }
  }

  // ------------------------------------------------------------ how it went

  figures() { return figures(this.tally); }
  multiplier() { return multiplier(this.streak); }
}
