// Synthesised sound: every effect is a few oscillators, no audio files to load.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx?.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 1400;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.08, 'triangle', 0.07),
  move: () => tone(220, 0.14, 'sine', 0.05, 330),
  step: () => noise(0.05, 0.03),
  swing: () => noise(0.16, 0.09),
  hit: () => { noise(0.14, 0.16); tone(140, 0.16, 'square', 0.07, 70); },
  crit: () => { noise(0.2, 0.2); tone(880, 0.22, 'sawtooth', 0.08, 220); },
  miss: () => tone(520, 0.16, 'sine', 0.06, 260),
  heal: () => { tone(523, 0.24, 'sine', 0.08); tone(784, 0.3, 'sine', 0.08, null, 0.1); },
  nova: () => { noise(0.45, 0.22); tone(90, 0.45, 'sawtooth', 0.1, 40); },
  death: () => tone(320, 0.5, 'triangle', 0.1, 60),
  turn: () => tone(440, 0.12, 'triangle', 0.06),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.17)),
};
