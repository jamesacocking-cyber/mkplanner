// The typing racer's sounds, made on the spot: an engine that follows the car's speed, a skid, the
// nitro, the start lights and a short tune at the finish.
let ctx = null, out = null, engine = null, hiss = null;

/** Browsers only allow sound once something has been pressed, so this runs from the start button. */
function wake() {
  if (!ctx) {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return false;
    ctx = new Audio();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hiss = noise;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

function note(freq, at, long, { type = 'square', loud = 0.12, to = freq } = {}) {
  const t = ctx.currentTime + at, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + long);
  gain.gain.setValueAtTime(loud, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + long);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + long);
}

function rush(freq, to, long, loud, q) {
  const t = ctx.currentTime, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = hiss;
  src.loop = true;
  band.type = 'bandpass';
  band.Q.value = q;
  band.frequency.setValueAtTime(freq, t);
  band.frequency.exponentialRampToValueAtTime(to, t + long);
  gain.gain.setValueAtTime(loud, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + long);
  src.connect(band).connect(gain).connect(out);
  src.start(t);
  src.stop(t + long);
}

export const sound = {
  on: true,
  /** Start the engine. */
  start() {
    if (!this.on || !wake() || engine) return;
    const gain = ctx.createGain(), low = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator();
    a.type = 'sawtooth';
    b.type = 'square';
    a.frequency.value = 42;
    b.frequency.value = 21;
    low.type = 'lowpass';
    low.frequency.value = 260;
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.4);
    a.connect(low);
    b.connect(low);
    low.connect(gain).connect(out);
    a.start();
    b.start();
    engine = { gain, low, a, b };
  },
  /** Engine note for a speed in road pieces a second. */
  rev(speed) {
    if (!engine) return;
    const t = ctx.currentTime, gear = speed % 26, f = 42 + Math.min(speed, 26) * 0.9 + gear * 2.1 + speed * 0.3; // climbs, drops, climbs, like changing gear
    engine.a.frequency.setTargetAtTime(f, t, 0.06);
    engine.b.frequency.setTargetAtTime(f / 2, t, 0.06);
    engine.low.frequency.setTargetAtTime(240 + speed * 7, t, 0.1);
  },
  stop() {
    if (!engine) return;
    const { gain, a, b } = engine, t = ctx.currentTime;
    engine = null;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0, t, 0.12);
    a.stop(t + 0.7);
    b.stop(t + 0.7);
  },
  light(go) { if (this.on && wake()) note(go ? 880 : 440, 0, go ? 0.5 : 0.18); },
  skid() { if (this.on && wake()) rush(1500, 700, 0.45, 0.16, 5); },
  nitro() { if (this.on && wake()) { rush(300, 2600, 0.7, 0.2, 1.2); note(330, 0, 0.35, { type: 'sawtooth', loud: 0.05, to: 990 }); } },
  finish(won) { if (this.on && wake()) (won ? [523, 659, 784, 1047, 784, 1047] : [523, 494, 440, 392]).forEach((f, i) => note(f, i * 0.12, i === (won ? 5 : 3) ? 0.6 : 0.14, { loud: 0.09 })); },
};
