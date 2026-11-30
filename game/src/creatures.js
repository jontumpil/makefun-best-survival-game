// creatures.js — the valley's other lives. By day, pebble hares
// graze and bolt from the keeper; they are dinner if caught. By
// night, hollow stalkers come down out of the dark with amber eyes:
// they hunt the keeper, fear lamplight, burn inside a fire's heart,
// and chew through walls that stand between them and their prey.

import { STALKER_DAMAGE, STALKER_HP, STALKER_SPEED, WORLD_H, WORLD_W } from './config.js';
import { isLit, structureLightRadius } from './items.js';
import { isWaterAt } from './world.js';

export function makeHare(x, y) {
  return {
    kind: 'hare', x, y, radius: 10, hp: 10,
    vx: 0, vy: 0, turnT: 0, hopPhase: Math.random() * 6,
    flashT: 0, dead: false,
  };
}

export function updateHare(h, dt, player, world) {
  h.turnT -= dt;
  if (h.flashT > 0) h.flashT -= dt;
  const fleeing = Math.hypot(player.x - h.x, player.y - h.y) < 130;
  if (h.turnT <= 0) {
    h.turnT = fleeing ? 0.25 : 1 + Math.random() * 2.4;
    let ang;
    if (fleeing) ang = Math.atan2(h.y - player.y, h.x - player.x) + (Math.random() - 0.5) * 0.9;
    else ang = Math.random() * Math.PI * 2;
    const speed = fleeing ? 168 : 42;
    h.vx = Math.cos(ang) * speed;
    h.vy = Math.sin(ang) * speed;
  }
  const nx = h.x + h.vx * dt;
  const ny = h.y + h.vy * dt;
  if (!isWaterAt(world, nx, h.y) && nx > 20 && nx < WORLD_W - 20) h.x = nx;
  if (!isWaterAt(world, h.x, ny) && ny > 20 && ny < WORLD_H - 20) h.y = ny;
  h.hopPhase += dt * (fleeing ? 13 : 6);
}

export function makeStalker(x, y) {
  return {
    kind: 'stalker', x, y, radius: 16, hp: STALKER_HP,
    attackT: 0, chewT: 0, flashT: 0, dead: false,
    prowlPhase: Math.random() * 6,
  };
}

function wallAt(structures, x, y, r) {
  for (const s of structures) {
    if (s.kind === 'wall' && Math.hypot(s.x - x, s.y - y) < 20 + r) return s;
  }
  return null;
}

// Moves one stalker for a step. Returns a list of events the caller
// applies: {type:'hitPlayer'} or {type:'hitWall', wall}.
export function updateStalker(s, dt, player, world, structures) {
  const events = [];
  if (s.flashT > 0) s.flashT -= dt;
  if (s.attackT > 0) s.attackT -= dt;
  s.prowlPhase += dt * 5;

  const lit = isLit(structures, s.x, s.y);
  if (lit) {
    // Inside the light the stalker shrinks back toward the dark, and
    // deep inside a fire's heart its hide smokes and burns.
    let nearest = null;
    let nearestD = Infinity;
    for (const st of structures) {
      const r = structureLightRadius(st);
      if (r <= 0) continue;
      const d = Math.hypot(st.x - s.x, st.y - s.y);
      if (d < nearestD) { nearestD = d; nearest = { st, r }; }
    }
    if (nearest && nearestD < nearest.r * 0.52) s.hp -= 9 * dt;
    const away = Math.atan2(s.y - player.y, s.x - player.x);
    s.x += Math.cos(away) * STALKER_SPEED * 0.55 * dt;
    s.y += Math.sin(away) * STALKER_SPEED * 0.55 * dt;
    return events;
  }

  const dx = player.x - s.x;
  const dy = player.y - s.y;
  const dist = Math.hypot(dx, dy);
  if (dist < s.radius + player.radius + 4) {
    if (s.attackT <= 0) {
      s.attackT = 0.95;
      events.push({ type: 'hitPlayer', damage: STALKER_DAMAGE });
    }
    return events;
  }
  const nx = s.x + (dx / dist) * STALKER_SPEED * dt;
  const ny = s.y + (dy / dist) * STALKER_SPEED * dt;
  const wall = wallAt(structures, nx, ny, s.radius - 4);
  if (wall) {
    s.chewT += dt;
    if (s.chewT > 0.5) {
      s.chewT = 0;
      events.push({ type: 'hitWall', wall, damage: 9 });
    }
    return events;
  }
  if (!isWaterAt(world, nx, ny)) { s.x = nx; s.y = ny; }
  else if (!isWaterAt(world, nx, s.y)) { s.x = nx; }
  else if (!isWaterAt(world, s.x, ny)) { s.y = ny; }
  return events;
}

// Nightfall sends the pack in from the valley rim, far from the fire.
export function stalkersForNight(world, night, player, rng) {
  const count = 2 + night;
  const pack = [];
  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 40; tries++) {
      const edge = rng.int(0, 3);
      x = edge === 0 ? 50 : edge === 1 ? WORLD_W - 50 : rng.range(50, WORLD_W - 50);
      y = edge === 2 ? 50 : edge === 3 ? WORLD_H - 50 : rng.range(50, WORLD_H - 50);
      if (Math.hypot(x - player.x, y - player.y) > 620 && !isWaterAt(world, x, y)) break;
    }
    pack.push(makeStalker(x, y));
  }
  return pack;
}

export function hareCountFor(world, rng) {
  const hares = [];
  for (let i = 0; i < 7; i++) {
    const x = rng.range(150, WORLD_W - 150);
    const y = rng.range(150, WORLD_H - 150);
    if (!isWaterAt(world, x, y)) hares.push(makeHare(x, y));
  }
  return hares;
}
