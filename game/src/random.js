// random.js — a small seeded random source (mulberry32) plus the
// helpers the world builder leans on. A seed always grows the same
// valley, which is what makes the screenshot poses reproducible.

export function makeRng(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => Math.floor(lo + next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
}

// A cheap value-noise field over tile coordinates, so grass, dirt and
// shore blend in patches instead of confetti.
export function makeNoise(rng) {
  const grid = new Float32Array(64 * 64);
  for (let i = 0; i < grid.length; i++) grid[i] = rng.next();
  const at = (x, y) => grid[((y & 63) << 6) + (x & 63)];
  return function noise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const smooth = (t) => t * t * (3 - 2 * t);
    const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * smooth(xf);
    const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * smooth(xf);
    return top + (bot - top) * smooth(yf);
  };
}
