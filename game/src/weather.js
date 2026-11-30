// weather.js — the sky of Emberwake: a day-night clock that decides
// how dark the valley is and when the pack comes down, drifting
// clouds for mood, and rain that rolls in uninvited and eats the
// fuel of any fire left open to it.

import { CYCLE_SECONDS, DAY_SECONDS, DAWN_SECONDS, DUSK_SECONDS, NIGHT_SECONDS } from './config.js';

export function makeWeather() {
  return {
    t: DAY_SECONDS * 0.22,   // the run opens mid-morning
    phase: 'day',
    rain: false,
    rainT: 0,
    nextRainIn: 55,
    cloudSeed: Math.random() * 1000,
  };
}

export function phaseAt(t) {
  if (t < DAY_SECONDS) return 'day';
  if (t < DAY_SECONDS + DUSK_SECONDS) return 'dusk';
  if (t < DAY_SECONDS + DUSK_SECONDS + NIGHT_SECONDS) return 'night';
  return 'dawn';
}

export function isDarkPhase(phase) {
  return phase === 'night' || phase === 'dusk';
}

// 0 in full day, up to 0.82 at the bottom of the night. Dusk and dawn
// are ramps, so the valley darkens and lifts gradually.
export function darknessAt(t) {
  const phase = phaseAt(t);
  if (phase === 'day') return 0;
  if (phase === 'dusk') {
    const k = (t - DAY_SECONDS) / DUSK_SECONDS;
    return 0.82 * k * k;
  }
  if (phase === 'night') return 0.82;
  const k = (t - DAY_SECONDS - DUSK_SECONDS - NIGHT_SECONDS) / DAWN_SECONDS;
  return 0.82 * (1 - k) * (1 - k);
}

export function phaseLabel(t) {
  const phase = phaseAt(t);
  if (phase === 'day') {
    const k = t / DAY_SECONDS;
    return k < 0.45 ? 'Morning' : k < 0.8 ? 'Afternoon' : 'Golden hour';
  }
  if (phase === 'dusk') return 'Dusk — get home';
  if (phase === 'night') return 'Night — stay in the light';
  return 'Dawn';
}

// Advances the sky. Reports the two moments the rest of the game
// plans around: the fall of night and the coming of dawn.
export function updateWeather(w, dt, rng) {
  const before = w.phase;
  w.t = (w.t + dt) % CYCLE_SECONDS;
  w.phase = phaseAt(w.t);

  if (!w.rain) {
    w.nextRainIn -= dt;
    if (w.nextRainIn <= 0) {
      w.rain = true;
      w.rainT = rng.range(26, 48);
    }
  } else {
    w.rainT -= dt;
    if (w.rainT <= 0) {
      w.rain = false;
      w.nextRainIn = rng.range(50, 110);
    }
  }
  return {
    nightFell: before !== 'night' && w.phase === 'night',
    dawnCame: before !== 'dawn' && w.phase === 'dawn',
  };
}
