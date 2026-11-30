// player.js — the keeper: one small figure with a hood, a swing, and
// three numbers that are always falling. Movement, hunger, thirst,
// starvation and the warmth of a nearby fire all live here.

import {
  HUNGER_FULL_SECONDS, PLAYER_RADIUS, PLAYER_SPEED, STARVE_HP_PER_SEC,
  THIRST_FULL_SECONDS, WARM_REGEN_PER_SEC, WORLD_H, WORLD_W,
} from './config.js';
import { isLit } from './items.js';
import { isWaterAt, nodeBlocks } from './world.js';

export function makePlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, radius: PLAYER_RADIUS,
    faceX: 1, faceY: 0,
    hp: 100, hunger: 100, thirst: 100,
    swingT: 0,          // seconds left in the current swing
    swingHitDone: true, // whether this swing has landed yet
    hurtT: 0,           // brief invulnerability + red flash after a hit
    stepPhase: 0,       // walk-cycle clock for the little legs
  };
}

// Circle against everything solid: water, trunks, rocks and walls.
function collides(world, structures, x, y, r) {
  if (x < r || y < r || x > WORLD_W - r || y > WORLD_H - r) return true;
  if (isWaterAt(world, x, y)) return true;
  for (const n of world.nodes) {
    if (nodeBlocks(n) && Math.hypot(n.x - x, n.y - y) < n.radius + r - 4) return true;
  }
  for (const s of structures) {
    if (s.kind === 'wall' && Math.hypot(s.x - x, s.y - y) < 20 + r - 4) return true;
  }
  return false;
}

export function updatePlayer(p, dt, input, world, structures) {
  let mx = 0;
  let my = 0;
  if (input.left()) mx -= 1;
  if (input.right()) mx += 1;
  if (input.up()) my -= 1;
  if (input.down()) my += 1;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len; my /= len;
    p.faceX = mx; p.faceY = my;
    const nx = p.x + mx * PLAYER_SPEED * dt;
    if (!collides(world, structures, nx, p.y, p.radius)) p.x = nx;
    const ny = p.y + my * PLAYER_SPEED * dt;
    if (!collides(world, structures, p.x, ny, p.radius)) p.y = ny;
    p.stepPhase += dt * 9;
  }
  if (input.aimX !== 0 || input.aimY !== 0) { p.faceX = input.aimX; p.faceY = input.aimY; }

  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;

  // The three falling numbers.
  p.hunger = Math.max(0, p.hunger - (100 / HUNGER_FULL_SECONDS) * dt);
  p.thirst = Math.max(0, p.thirst - (100 / THIRST_FULL_SECONDS) * dt);
  const starving = p.hunger <= 0 || p.thirst <= 0;
  if (starving) {
    p.hp -= STARVE_HP_PER_SEC * dt;
  } else if (p.hunger > 55 && p.thirst > 35 && isLit(structures, p.x, p.y, 26)) {
    p.hp = Math.min(100, p.hp + WARM_REGEN_PER_SEC * dt);
  }
  return { moving: len > 0, starving };
}

export function startSwing(p, seconds) {
  if (p.swingT > 0) return false;
  p.swingT = seconds;
  p.swingHitDone = false;
  return true;
}

// Eating prefers the better meal. Returns what was eaten, or null.
export function eatBestFood(p, inv) {
  if (inv.cookedMeat > 0 && p.hunger < 92) {
    inv.cookedMeat -= 1;
    p.hunger = Math.min(100, p.hunger + 55);
    p.hp = Math.min(100, p.hp + 6);
    return 'cookedMeat';
  }
  if (inv.berry > 0 && p.hunger < 97) {
    inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + 24);
    return 'berry';
  }
  return null;
}
