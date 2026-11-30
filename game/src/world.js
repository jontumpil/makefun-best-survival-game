// world.js — grows the valley of Emberwake from a seed: a tile field
// of grass, dirt, sand and one lake, dotted with the trees, rocks and
// berry bushes the keeper lives on. Nothing here moves; it only
// answers questions about the ground and what stands on it.

import { TILE, WORLD_COLS, WORLD_ROWS } from './config.js';
import { makeNoise, makeRng } from './random.js';

export const GROUND = { GRASS: 0, DIRT: 1, SAND: 2, WATER: 3, FLOWER: 4 };

const NODE_KINDS = {
  tree: { hp: 3, gives: 'wood', amount: 3, radius: 17 },
  rock: { hp: 3, gives: 'stone', amount: 3, radius: 16 },
  bush: { hp: 1, gives: 'berry', amount: 2, radius: 15 },
};

export function nodeSpec(kind) {
  return NODE_KINDS[kind];
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const noise = makeNoise(rng);
  const tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);

  // The lake: one soft blob in a corner quadrant, with a sand shore.
  const lakeX = rng.range(14, WORLD_COLS - 14);
  const lakeY = rng.range(12, WORLD_ROWS - 12);
  const lakeR = rng.range(6.2, 8.4);

  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      const i = y * WORLD_COLS + x;
      const dLake = Math.hypot(x - lakeX, y - lakeY) + (noise(x * 0.3, y * 0.3) - 0.5) * 2.4;
      if (dLake < lakeR) { tiles[i] = GROUND.WATER; continue; }
      if (dLake < lakeR + 1.4) { tiles[i] = GROUND.SAND; continue; }
      const n = noise(x * 0.16, y * 0.16);
      if (n > 0.66) tiles[i] = GROUND.DIRT;
      else if (n < 0.3 && rng.chance(0.24)) tiles[i] = GROUND.FLOWER;
      else tiles[i] = GROUND.GRASS;
    }
  }

  // The keeper wakes in a clearing near the middle, never in the lake.
  const spawn = { x: WORLD_COLS * TILE / 2, y: WORLD_ROWS * TILE / 2 };
  clearAround(tiles, spawn, 3);

  const nodes = [];
  const scatter = (kind, count, minLakeDist) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 60) {
      const x = rng.range(60, WORLD_COLS * TILE - 60);
      const y = rng.range(60, WORLD_ROWS * TILE - 60);
      const t = tileAt(tiles, x, y);
      if (t === GROUND.WATER || t === GROUND.SAND) continue;
      if (Math.hypot(x - lakeX * TILE, y - lakeY * TILE) < minLakeDist) continue;
      if (Math.hypot(x - spawn.x, y - spawn.y) < 120) continue;
      if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 52)) continue;
      const spec = NODE_KINDS[kind];
      nodes.push({ kind, x, y, hp: spec.hp, maxHp: spec.hp, radius: spec.radius, regrowT: 0, sway: rng.range(0, 6.28) });
      placed++;
    }
  };
  scatter('tree', 95, 130);
  scatter('rock', 46, 90);
  scatter('bush', 38, 90);

  return { tiles, nodes, spawn, lake: { x: lakeX * TILE, y: lakeY * TILE } };
}

function clearAround(tiles, point, r) {
  const cx = Math.floor(point.x / TILE);
  const cy = Math.floor(point.y / TILE);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= WORLD_COLS || y >= WORLD_ROWS) continue;
      if (tiles[y * WORLD_COLS + x] === GROUND.WATER) tiles[y * WORLD_COLS + x] = GROUND.GRASS;
    }
  }
}

export function tileAt(tiles, px, py) {
  const x = Math.floor(px / TILE);
  const y = Math.floor(py / TILE);
  if (x < 0 || y < 0 || x >= WORLD_COLS || y >= WORLD_ROWS) return GROUND.GRASS;
  return tiles[y * WORLD_COLS + x];
}

export function isWaterAt(world, px, py) {
  return tileAt(world.tiles, px, py) === GROUND.WATER;
}

// Solid things a body may not walk through: node trunks and rocks.
export function nodeBlocks(node) {
  return node.hp > 0 && (node.kind === 'tree' || node.kind === 'rock');
}

export function nearestNode(world, px, py, reach) {
  let best = null;
  let bestD = reach;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - px, n.y - py);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}
