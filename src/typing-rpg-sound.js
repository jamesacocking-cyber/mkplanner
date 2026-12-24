// Sounds for the typing RPG, made on the spot with a few oscillators: no files to fetch.
let ctx = null;
let on = true;
export const setSound = (value) => { on = value; };

function ready() {
  if (!on) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}

export function note(freq, at, length, { type = 'square', volume = 0.05, to = freq } = {}) {
  const c = ready();
  if (!c) return;
  const osc = c.createOscillator(), gain = c.createGain(), t = c.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

let hiss = null;
function burst(length, cutoff, volume) {
  const c = ready();
  if (!c) return;
  if (!hiss) {
    hiss = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), t = c.currentTime;
  src.buffer = hiss;
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t);
  src.stop(t + length);
}
export const tune = (notes, gap, options) => notes.forEach((f, i) => f && note(f, i * gap, gap * 1.7, options));

export const sounds = {
  /** A soft thock under each right key. */
  key() { burst(0.045, 900, 0.16); note(170 + Math.random() * 25, 0, 0.05, { type: 'sine', volume: 0.09, to: 90 }); },
  slip() { note(130, 0, 0.12, { volume: 0.045, to: 80 }); },
  hit() { burst(0.16, 1800, 0.22); note(220, 0, 0.16, { volume: 0.05, to: 60 }); },
  crit() { burst(0.2, 3200, 0.24); tune([523, 784, 1047], 0.05, { volume: 0.045 }); },
  hurt() { burst(0.2, 700, 0.3); note(180, 0, 0.25, { type: 'sawtooth', volume: 0.05, to: 50 }); },
  block() { note(660, 0, 0.08, { type: 'triangle', volume: 0.12 }); note(990, 0.05, 0.14, { type: 'triangle', volume: 0.1 }); },
  heal() { tune([392, 494, 587, 784], 0.07, { type: 'triangle', volume: 0.1 }); },
  meet() { tune([196, 233, 277, 330, 277, 330], 0.06, { volume: 0.045 }); },
  win() { tune([523, 523, 523, 659, 784, 0, 659, 784], 0.1, { volume: 0.045 }); },
  level() { tune([392, 523, 659, 784, 1047], 0.09, { volume: 0.05 }); },
  lose() { tune([330, 294, 262, 196], 0.18, { type: 'triangle', volume: 0.1 }); },
  coin() { tune([988, 1319], 0.07, { volume: 0.04 }); },
  talk() { note(440, 0, 0.04, { volume: 0.025 }); },
};
