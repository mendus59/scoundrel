// Procedural sound effects and ambience with the Web Audio API (no audio files needed).

let ctx = null;
let master = null;
let sfxBus = null;
let ambienceBus = null;
let noiseBuffer = null;
let ambienceNodes = null;
let muted = localStorage.getItem('scoundrel.muted') === '1';

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.8;
  sfxBus.connect(master);
  ambienceBus = ctx.createGain();
  ambienceBus.gain.value = 0;
  ambienceBus.connect(master);
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlock() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
  startAmbience();
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  localStorage.setItem('scoundrel.muted', value ? '1' : '0');
  if (master) master.gain.setTargetAtTime(value ? 0 : 0.9, ctx.currentTime, 0.05);
}

// ---- building blocks ----

function env(gainNode, t, attack, peak, decay) {
  gainNode.gain.setValueAtTime(0.0001, t);
  gainNode.gain.exponentialRampToValueAtTime(peak, t + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone({ type = 'sine', freq = 440, to = null, at = 0, attack = 0.005, decay = 0.3, peak = 0.3, dest = sfxBus, detune = 0 }) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.detune.value = detune;
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  env(g, t, attack, peak, decay);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

function noise({ at = 0, attack = 0.005, decay = 0.2, peak = 0.3, filter = 'bandpass', freq = 1000, to = null, q = 1, dest = sfxBus }) {
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, attack, peak, decay);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random());
  src.stop(t + attack + decay + 0.05);
}

// ---- effects ----

const SFX = {
  hover() {
    tone({ type: 'triangle', freq: 1800, decay: 0.05, peak: 0.03 });
  },
  flip() {
    noise({ freq: 3000, q: 0.8, decay: 0.07, peak: 0.25, filter: 'highpass' });
    tone({ type: 'triangle', freq: 600, to: 900, decay: 0.05, peak: 0.04 });
  },
  deal() {
    noise({ freq: 800, to: 4000, q: 0.6, attack: 0.03, decay: 0.15, peak: 0.18 });
  },
  whoosh() {
    noise({ freq: 300, to: 2500, q: 1.2, attack: 0.1, decay: 0.35, peak: 0.35 });
  },
  equip() {
    noise({ freq: 5000, q: 2, decay: 0.12, peak: 0.25 });
    tone({ type: 'square', freq: 220, decay: 0.08, peak: 0.08 });
    [1320, 1980, 2640].forEach((f, i) => tone({ type: 'sine', freq: f, at: 0.02, decay: 0.6 - i * 0.1, peak: 0.08 }));
    tone({ type: 'sine', freq: 3300, at: 0.15, attack: 0.05, decay: 0.5, peak: 0.04 });
  },
  slash() {
    noise({ freq: 1500, to: 7000, q: 1.5, attack: 0.02, decay: 0.18, peak: 0.45, filter: 'bandpass' });
    tone({ type: 'sawtooth', freq: 900, to: 300, at: 0.05, decay: 0.12, peak: 0.06 });
    noise({ freq: 400, at: 0.08, q: 1, decay: 0.15, peak: 0.3, filter: 'lowpass' });
  },
  punch() {
    tone({ type: 'sine', freq: 150, to: 45, decay: 0.25, peak: 0.7 });
    noise({ freq: 900, q: 0.7, decay: 0.1, peak: 0.4, filter: 'lowpass' });
  },
  roar() {
    tone({ type: 'sawtooth', freq: 110, to: 70, attack: 0.05, decay: 0.5, peak: 0.12 });
    tone({ type: 'sawtooth', freq: 116, to: 66, attack: 0.05, decay: 0.5, peak: 0.1 });
    noise({ freq: 500, to: 200, q: 3, attack: 0.05, decay: 0.5, peak: 0.25 });
  },
  hurt() {
    tone({ type: 'square', freq: 220, to: 80, decay: 0.35, peak: 0.12 });
    tone({ type: 'sine', freq: 90, to: 40, decay: 0.4, peak: 0.5 });
  },
  heal() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      tone({ type: 'sine', freq: f, at: i * 0.07, attack: 0.02, decay: 0.6, peak: 0.12 }));
    noise({ freq: 6000, q: 4, attack: 0.2, decay: 0.6, peak: 0.05 });
  },
  gulp() {
    [0, 0.12].forEach((at) => tone({ type: 'sine', freq: 180, to: 420, at, attack: 0.01, decay: 0.08, peak: 0.25 }));
  },
  fizzle() {
    noise({ freq: 3000, to: 500, q: 2, attack: 0.02, decay: 0.6, peak: 0.2 });
    tone({ type: 'triangle', freq: 400, to: 120, decay: 0.5, peak: 0.08 });
  },
  shatter() {
    for (let i = 0; i < 6; i++) tone({ type: 'sine', freq: 2000 + Math.random() * 3000, at: i * 0.03, decay: 0.15, peak: 0.05 });
    noise({ freq: 5000, q: 1, decay: 0.3, peak: 0.2, filter: 'highpass' });
  },
  block() {
    tone({ type: 'triangle', freq: 1200, decay: 0.3, peak: 0.12 });
    noise({ freq: 4000, q: 3, decay: 0.15, peak: 0.2 });
  },
  denied() {
    tone({ type: 'square', freq: 160, decay: 0.12, peak: 0.08 });
    tone({ type: 'square', freq: 120, at: 0.1, decay: 0.15, peak: 0.08 });
  },
  death() {
    tone({ type: 'sawtooth', freq: 196, to: 49, attack: 0.05, decay: 2.2, peak: 0.15 });
    tone({ type: 'sawtooth', freq: 233, to: 58, attack: 0.05, decay: 2.2, peak: 0.12 });
    tone({ type: 'sine', freq: 65, to: 30, decay: 2.5, peak: 0.5 });
    noise({ freq: 300, to: 80, q: 1, attack: 0.3, decay: 2, peak: 0.2, filter: 'lowpass' });
  },
  victory() {
    const notes = [392, 523.25, 659.25, 783.99, 659.25, 1046.5];
    notes.forEach((f, i) => {
      tone({ type: 'triangle', freq: f, at: i * 0.14, attack: 0.01, decay: i === notes.length - 1 ? 1.2 : 0.25, peak: 0.15 });
      tone({ type: 'sine', freq: f * 2, at: i * 0.14, attack: 0.01, decay: 0.2, peak: 0.04 });
    });
  },
  rewind() {
    noise({ freq: 4000, to: 300, q: 1.2, attack: 0.05, decay: 0.35, peak: 0.3 });
    [1046.5, 783.99, 659.25, 523.25].forEach((f, i) => tone({ type: 'sine', freq: f, at: i * 0.05, decay: 0.25, peak: 0.07 }));
  },
  click() {
    tone({ type: 'triangle', freq: 900, to: 600, decay: 0.06, peak: 0.08 });
  },
};

export function play(name) {
  if (!ensure() || muted) return;
  const fn = SFX[name];
  if (fn) fn();
}

// Low dungeon drone with wind and occasional torch crackle.
function startAmbience() {
  if (!ctx || ambienceNodes) return;
  const nodes = [];
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 400;
  lp.connect(ambienceBus);
  [55, 82.4, 55.4].forEach((f) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    o.connect(g).connect(lp);
    o.start();
    nodes.push(o);
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain).connect(lp.frequency);
  lfo.start();
  nodes.push(lfo);

  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuffer;
  wind.loop = true;
  const wf = ctx.createBiquadFilter();
  wf.type = 'bandpass';
  wf.frequency.value = 500;
  wf.Q.value = 0.8;
  const wg = ctx.createGain();
  wg.gain.value = 0.08;
  const wlfo = ctx.createOscillator();
  wlfo.frequency.value = 0.11;
  const wlg = ctx.createGain();
  wlg.gain.value = 300;
  wlfo.connect(wlg).connect(wf.frequency);
  wind.connect(wf).connect(wg).connect(ambienceBus);
  wind.start();
  wlfo.start();
  nodes.push(wind, wlfo);

  ambienceNodes = nodes;
  ambienceBus.gain.setTargetAtTime(0.5, ctx.currentTime, 2);

  const crackle = () => {
    if (!muted && ctx.state === 'running') {
      noise({ freq: 2000 + Math.random() * 3000, q: 4, decay: 0.03, peak: 0.02 + Math.random() * 0.03, dest: ambienceBus });
    }
    setTimeout(crackle, 80 + Math.random() * 700);
  };
  crackle();
}
