// audio.js — every sound in Emberwake is synthesised on the spot
// with WebAudio: no audio files, nothing borrowed. Short shaped
// bursts of tone and noise — a chop's thock, a pickup's blip, the
// low growl that means a stalker has found you. All of it is
// best-effort: a browser that refuses audio never breaks the game.

let ctx = null;
let master = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

function noiseBurst(seconds, filterFreq, gainPeak, delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = gainPeak;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

const SOUNDS = {
  chop: () => noiseBurst(0.09, 700, 0.7),
  mine: () => { noiseBurst(0.07, 1600, 0.5); tone(220, 140, 0.07, 'square', 0.12); },
  pickup: () => tone(620, 940, 0.1, 'sine', 0.35),
  craft: () => { tone(440, 440, 0.09, 'triangle', 0.3); tone(660, 660, 0.12, 'triangle', 0.3, 0.09); },
  place: () => noiseBurst(0.12, 420, 0.8),
  eat: () => { noiseBurst(0.06, 500, 0.4); noiseBurst(0.06, 450, 0.35, 0.09); },
  drink: () => tone(300, 520, 0.16, 'sine', 0.25),
  swing: () => noiseBurst(0.08, 2400, 0.22),
  hit: () => { noiseBurst(0.08, 900, 0.6); tone(160, 70, 0.1, 'sawtooth', 0.2); },
  hurt: () => tone(200, 60, 0.22, 'sawtooth', 0.4),
  growl: () => tone(72, 48, 0.7, 'sawtooth', 0.5),
  stalkerDie: () => tone(320, 40, 0.4, 'sawtooth', 0.35),
  dawn: () => { tone(523, 523, 0.14, 'sine', 0.25); tone(784, 784, 0.2, 'sine', 0.25, 0.13); },
  nightfall: () => tone(392, 196, 0.5, 'sine', 0.3),
  win: () => { tone(523, 523, 0.16, 'triangle', 0.3); tone(659, 659, 0.16, 'triangle', 0.3, 0.15); tone(784, 784, 0.3, 'triangle', 0.3, 0.3); },
  lose: () => tone(330, 55, 1.1, 'sine', 0.4),
};

export function sfx(name) {
  const fn = SOUNDS[name];
  if (fn) {
    try { fn(); } catch { /* sound is decoration, never a crash */ }
  }
}
