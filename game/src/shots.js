// shots.js — the screenshot poses. A page opened with ?shot=<name>
// arranges one honest moment of the game — real state, real render,
// nothing composited — freezes the simulation there, and raises
// window.__shotReady so the maker's camera knows when to fire.
// The four poses are the four beats of a run: the base by day, the
// gathering, the building at dusk, and the night the fire must hold.

import { DAY_SECONDS, DUSK_SECONDS, NIGHT_SECONDS } from './config.js';
import { makeHare, makeStalker } from './creatures.js';
import { makeStructure } from './items.js';
import { phaseAt } from './weather.js';

function stockInventory(game, goods) {
  Object.assign(game.inv, { wood: 0, stone: 0, berry: 0, rawMeat: 0, cookedMeat: 0 }, goods);
}

function buildBase(game, cx, cy, withWalls) {
  const fire = makeStructure('campfire', cx + 64, cy + 26);
  fire.fuel = 0.85;
  game.structures.push(fire);
  game.structures.push(makeStructure('torch', cx - 74, cy + 44));
  if (withWalls) {
    game.structures.push(makeStructure('wall', cx + 64, cy - 42));
    game.structures.push(makeStructure('wall', cx + 26, cy - 52));
    game.structures.push(makeStructure('wall', cx + 102, cy - 52));
  }
  return fire;
}

function nearestTree(game) {
  const p = game.player;
  let best = null;
  let bestD = Infinity;
  for (const n of game.world.nodes) {
    if (n.kind !== 'tree') continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

export function poseShot(game, name) {
  const p = game.player;
  game.state = 'play';
  if (name === 'cover') {
    game.weather.t = DAY_SECONDS * 0.34;
    stockInventory(game, { wood: 14, stone: 9, berry: 4, rawMeat: 1, cookedMeat: 2 });
    game.inv.axe = true;
    game.inv.spear = true;
    buildBase(game, p.x, p.y, true);
    game.hares.push(makeHare(p.x - 120, p.y + 70));
    game.score = 640;
    game.floats.push({ x: p.x + 60, y: p.y - 8, text: '+3 Wood', t: 0.2, life: 1.4, color: '#ffe9a8' });
  } else if (name === 'gather') {
    game.weather.t = DAY_SECONDS * 0.52;
    const tree = nearestTree(game);
    p.x = tree.x - 40;
    p.y = tree.y + 16;
    p.faceX = 1;
    p.faceY = -0.2;
    p.swingT = 0.22;
    tree.hp = 1;
    stockInventory(game, { wood: 6, stone: 2, berry: 3 });
    game.floats.push({ x: tree.x, y: tree.y - 34, text: '+2 Wood', t: 0.3, life: 1.4, color: '#ffe9a8' });
    game.score = 120;
  } else if (name === 'build') {
    game.weather.t = DAY_SECONDS + DUSK_SECONDS * 0.35;
    stockInventory(game, { wood: 8, stone: 6, berry: 2, cookedMeat: 1 });
    game.inv.axe = true;
    buildBase(game, p.x, p.y, true);
    game.structures.push(makeStructure('torch', p.x + 128, p.y - 6));
    game.craftOpen = true;
    game.score = 1180;
    game.night = 3;
  } else if (name === 'night') {
    game.weather.t = DAY_SECONDS + DUSK_SECONDS + NIGHT_SECONDS * 0.45;
    stockInventory(game, { wood: 5, stone: 3, berry: 1, cookedMeat: 1 });
    game.inv.spear = true;
    game.inv.axe = true;
    const fire = buildBase(game, p.x, p.y, true);
    p.hp = 78;
    p.hunger = 52;
    p.thirst = 64;
    p.faceX = 1;
    p.faceY = 0.1;
    const s1 = makeStalker(fire.x + 218, fire.y - 30);
    const s2 = makeStalker(fire.x + 246, fire.y + 66);
    s2.hp = 19;
    game.stalkers.push(s1, s2);
    game.night = 4;
    game.score = 2310;
    game.banner = { text: 'Night 4', sub: 'Stay in the light', t: 1.2, life: 3 };
  }
  game.weather.phase = phaseAt(game.weather.t);
}
