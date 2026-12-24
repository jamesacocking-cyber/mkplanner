// The shooter's noises and tunes, all made on the spot with Web Audio: no recordings.
let ctx = null, out = null, tunes = null, hiss = null;
const on = { sound: true, music: true };

/** Must be called from a click or key press, or browsers keep it quiet. */
export function wake() {
  if (!ctx) {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    const limit = ctx.createDynamicsCompressor();
    limit.connect(ctx.destination);
    out = ctx.createGain();
    tunes = ctx.createGain();
    out.connect(limit);
    tunes.connect(limit);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    levels();
  }
  ctx.resume?.();
}
function levels() {
  if (!ctx) return;
  out.gain.setTargetAtTime(on.sound ? 0.6 : 0, ctx.currentTime, 0.02);
  tunes.gain.setTargetAtTime(on.music ? 0.15 : 0, ctx.currentTime, 0.05);
}
export function setSound(which, yes) { on[which] = yes; levels(); }

/** A tone sliding from one pitch to another. */
function tone(from, to, long, { type = 'square', loud = 0.3, at = 0, to: dest = out } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + long);
  g.gain.setValueAtTime(loud, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + long);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + long);
}
/** A puff of noise through a filter. */
function noise(freq, long, { loud = 0.4, at = 0, type = 'lowpass', end = freq, dest = out } = {}) {
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = hiss;
  s.loop = true;
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + long);
  g.gain.setValueAtTime(loud, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + long);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + long);
}

const NOISES = {
  hit: () => { noise(2600, 0.07, { loud: 0.5, end: 400 }); tone(210 + Math.random() * 40, 70, 0.08, { loud: 0.35 }); }, // a thock
  miss: () => { tone(150, 110, 0.09, { loud: 0.22 }); noise(4000, 0.03, { type: 'highpass', loud: 0.12 }); },
  lock: () => tone(880, 1100, 0.04, { loud: 0.07 }),
  drop: () => tone(500, 250, 0.08, { loud: 0.1 }),
  spawn: () => tone(70, 190, 0.35, { type: 'sawtooth', loud: 0.12 }),
  kill: () => { noise(1800, 0.32, { loud: 0.6, end: 90 }); tone(320, 45, 0.3, { type: 'sawtooth', loud: 0.28 }); for (let i = 0; i < 4; i++) noise(3200, 0.03, { at: 0.12 + i * 0.06 + Math.random() * 0.03, loud: 0.12, type: 'bandpass' }); },
  boom: () => { noise(900, 0.9, { loud: 1, end: 40 }); tone(110, 28, 0.8, { type: 'triangle', loud: 0.8 }); },
  stagger: () => { noise(1200, 0.4, { loud: 0.6, end: 100 }); tone(180, 60, 0.45, { type: 'sawtooth', loud: 0.35 }); },
  spit: () => tone(700, 190, 0.25, { type: 'sawtooth', loud: 0.12 }),
  bolt: () => { noise(3500, 0.12, { loud: 0.4, end: 500 }); tone(900, 300, 0.1, { loud: 0.15 }); },
  hurt: () => { tone(170, 60, 0.28, { type: 'sawtooth', loud: 0.4 }); noise(700, 0.18, { loud: 0.5, end: 100 }); },
  drink: () => [392, 523, 659].forEach((f, i) => tone(f, f, 0.12, { at: i * 0.08, loud: 0.2 })),
  streak: () => [659, 880].forEach((f, i) => tone(f, f, 0.09, { at: i * 0.06, loud: 0.14 })),
  door: () => { noise(500, 0.55, { loud: 0.25, end: 1100, type: 'bandpass' }); tone(60, 95, 0.5, { type: 'sawtooth', loud: 0.12 }); },
  cleared: () => [330, 440, 554].forEach((f, i) => tone(f, f, 0.1, { at: i * 0.07, loud: 0.15 })),
  won: () => [262, 330, 392, 523, 392, 523, 659].forEach((f, i) => tone(f, f, i === 6 ? 0.5 : 0.13, { at: i * 0.11, loud: 0.22 })),
  dead: () => [220, 208, 175, 131].forEach((f, i) => tone(f, f * 0.94, 0.32, { at: i * 0.22, type: 'sawtooth', loud: 0.25 })),
};
/** Make the noise for something that happened in the game, if it has one. */
export function play(name) {
  if (ctx && on.sound && ctx.state === 'running') NOISES[name]?.();
}

// ---- tunes: 32 steps of bass and lead in semitones above a root ('.' is a rest), over a drum loop
const TUNES = [
  { root: 82.4, bpm: 128, bass: '0.0.3.0.0.5.3.0.0.0.3.0.7.6.5.3.', lead: '............c...........f...e...' },
  { root: 73.4, bpm: 136, bass: '0.001.0.0.003.1.0.001.0.5.4.3.1.', lead: '........c..d............c...a...' },
  { root: 87.3, bpm: 144, bass: '0.7.0.a.0.7.0.8.0.7.0.a.c.a.8.7.', lead: 'c...f...e...c...........j...h...' },
];
const KICK = 'x...x...x...x...x...x...x...x.x.', SNARE = '....x.......x.......x.......x..x';
let beat = null;

export function startTune(which) {
  stopTune();
  if (!ctx) return;
  const tune = TUNES[which % TUNES.length];
  const step = 60 / tune.bpm / 4;
  let i = 0, next = ctx.currentTime + 0.1;
  beat = setInterval(() => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // the tab was asleep
    while (next < ctx.currentTime + 0.25) {
      if (on.music) {
        const at = next - ctx.currentTime, k = i % 32;
        const b = parseInt(tune.bass[k], 36), l = parseInt(tune.lead[k], 36);
        const f = (n) => tune.root * 2 ** (n / 12);
        if (!Number.isNaN(b)) { tone(f(b), f(b), step * 1.7, { type: 'sawtooth', loud: 0.5, at, to: tunes }); tone(f(b) * 2, f(b) * 2, step, { loud: 0.12, at, to: tunes }); }
        if (!Number.isNaN(l) && i % 128 >= 64) tone(f(l) * 2, f(l) * 2, step * 3.5, { loud: 0.14, at, to: tunes });
        if (KICK[k] === 'x') tone(130, 38, 0.13, { type: 'sine', loud: 0.9, at, to: tunes });
        if (SNARE[k] === 'x') noise(2200, 0.11, { type: 'bandpass', loud: 0.5, at, dest: tunes });
        if (k % 2 === 0) noise(7000, 0.03, { type: 'highpass', loud: 0.13, at, dest: tunes });
      }
      next += step;
      i++;
    }
  }, 90);
}
export function stopTune() {
  clearInterval(beat);
  beat = null;
}
