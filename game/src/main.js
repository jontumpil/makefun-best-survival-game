// main.js — the loop and the referee. It owns the game's state,
// advances every system a frame at a time, resolves the keeper's
// swing and E-key into gathering, fighting, drinking, cooking and
// building, and decides when a run is won or lost. Drawing belongs
// to render.js; numbers belong to config.js; this file is the glue.

import {
  FIRE_FUEL_SECONDS, RAIN_FUEL_MULT, REACH, SCORE_PER_BUILD, SCORE_PER_GATHER,
  SCORE_PER_KILL, SCORE_PER_NIGHT, SWING_SECONDS, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { initAudio, sfx } from './audio.js';
import { hareCountFor, stalkersForNight, updateHare, updateStalker } from './creatures.js';
import { makeInput } from './input.js';
import {
  canAfford, makeInventory, makeStructure, nearestStructure, payCost, recipeById,
} from './items.js';
import { eatBestFood, makePlayer, startSwing, updatePlayer } from './player.js';
import { makeRng } from './random.js';
import { drawEndScreen, drawHud, drawScene, drawTitle } from './render.js';
import { poseShot } from './shots.js';
import { isWaterAt, nearestNode, nodeSpec, tileAt } from './world.js';
import { GROUND, buildWorld } from './world.js';
import { makeWeather, updateWeather } from './weather.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(location.search);
const input = makeInput(canvas);

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function newGame(seed) {
  const rng = makeRng(seed);
  const world = buildWorld(seed);
  const game = {
    state: 'title',
    seed,
    rng,
    world,
    player: makePlayer(world.spawn),
    inv: makeInventory(),
    structures: [],
    hares: hareCountFor(world, rng),
    stalkers: [],
    weather: makeWeather(),
    night: 1,
    nightsSurvived: 0,
    score: 0,
    stats: { gathered: 0, built: 0, kills: 0 },
    floats: [],
    cooking: [],
    craftOpen: false,
    craftRects: [],
    placing: null,
    placingValid: false,
    mouseWorld: { x: 0, y: 0 },
    camX: 0,
    camY: 0,
    time: 0,
    banner: null,
    shake: 0,
    fireOutWarned: false,
    hareRespawnT: 6,
  };
  return game;
}

let game = newGame(params.has('seed') ? Number(params.get('seed')) : (Date.now() % 100000) + 7);
const shotName = params.get('shot');
if (shotName) {
  poseShot(game, shotName);
  game.state = 'shot';
}

function addFloat(x, y, text, color = '#ffe9a8') {
  game.floats.push({ x, y, text, t: 0, life: 1.25, color });
}

function setBanner(text, sub) {
  game.banner = { text, sub, t: 0, life: 2.6 };
}

function startRun() {
  const seed = (Date.now() % 100000) + 7;
  const fresh = newGame(seed);
  fresh.state = 'play';
  game = fresh;
  initAudio();
  setBanner('Day 1', 'Gather before dark');
  announce('Emberwake begins. Day 1.');
}

// ---------- interaction ----------

function swingDamage() {
  if (game.inv.spear) return { dmg: 13, reach: REACH + 18 };
  if (game.inv.axe) return { dmg: 8, reach: REACH + 6 };
  return { dmg: 5, reach: REACH };
}

function resolveSwingHit() {
  const p = game.player;
  const { dmg, reach } = swingDamage();
  const hx = p.x + p.faceX * reach * 0.8;
  const hy = p.y + p.faceY * reach * 0.8;
  // A creature in the arc takes the hit before any tree does.
  const targets = [...game.stalkers, ...game.hares].filter((c) => !c.dead);
  for (const c of targets) {
    if (Math.hypot(c.x - hx, c.y - hy) < c.radius + 20) {
      c.hp -= dmg;
      c.flashT = 0.12;
      const kb = Math.atan2(c.y - p.y, c.x - p.x);
      c.x += Math.cos(kb) * 10;
      c.y += Math.sin(kb) * 10;
      sfx('hit');
      if (c.hp <= 0) killCreature(c);
      return;
    }
  }
  const node = nearestNode(game.world, hx, hy, 34);
  if (node) hitNode(node);
}

function hitNode(node) {
  node.hp -= game.inv.axe && node.kind !== 'bush' ? 2 : 1;
  sfx(node.kind === 'rock' ? 'mine' : 'chop');
  if (node.hp > 0) return;
  const spec = nodeSpec(node.kind);
  game.inv[spec.gives] += spec.amount;
  game.stats.gathered += spec.amount;
  game.score += SCORE_PER_GATHER * spec.amount;
  addFloat(node.x, node.y - 22, `+${spec.amount} ${spec.gives === 'wood' ? 'Wood' : spec.gives === 'stone' ? 'Stone' : 'Berries'}`, '#ffe9a8');
  sfx('pickup');
  if (node.kind === 'bush') node.regrowT = 45;
}

function killCreature(c) {
  c.dead = true;
  if (c.kind === 'stalker') {
    game.stats.kills += 1;
    game.score += SCORE_PER_KILL;
    addFloat(c.x, c.y - 20, `+${SCORE_PER_KILL} Stalker felled`, '#f2a8a8');
    sfx('stalkerDie');
  } else {
    game.inv.rawMeat += 1;
    addFloat(c.x, c.y - 16, '+1 Raw meat', '#f2c9c9');
    sfx('pickup');
  }
}

function nearWaterEdge() {
  const p = game.player;
  for (let a = 0; a < 8; a++) {
    const x = p.x + Math.cos(a * 0.785) * 34;
    const y = p.y + Math.sin(a * 0.785) * 34;
    if (isWaterAt(game.world, x, y)) return true;
  }
  return tileAt(game.world.tiles, p.x, p.y) === GROUND.SAND && isWaterAt(game.world, p.x + p.faceX * 40, p.y + p.faceY * 40);
}

function interact() {
  const p = game.player;
  const fire = nearestStructure(game.structures, 'campfire', p.x, p.y, 72);
  if (fire) {
    if (game.inv.rawMeat > 0) {
      game.inv.rawMeat -= 1;
      game.cooking.push({ t: 4, x: fire.x, y: fire.y });
      addFloat(fire.x, fire.y - 30, 'Cooking…', '#ffd9a8');
      sfx('place');
      return;
    }
    if (fire.fuel < 0.85 && game.inv.wood > 0) {
      game.inv.wood -= 1;
      fire.fuel = Math.min(1, fire.fuel + 0.3);
      game.fireOutWarned = false;
      addFloat(fire.x, fire.y - 30, '+ Fuel', '#ffd9a8');
      sfx('chop');
      return;
    }
  }
  if (nearWaterEdge() && p.thirst < 99) {
    p.thirst = 100;
    addFloat(p.x, p.y - 26, 'Drank deeply', '#a8cdf2');
    sfx('drink');
    return;
  }
  const node = nearestNode(game.world, p.x + p.faceX * 26, p.y + p.faceY * 26, REACH);
  if (node && startSwing(p, SWING_SECONDS)) sfx('swing');
}

function tryCraft(id) {
  const recipe = recipeById(id);
  if (!recipe || !canAfford(game.inv, recipe)) return;
  if (recipe.kind === 'tool') {
    if (game.inv[recipe.id]) return;
    payCost(game.inv, recipe);
    game.inv[recipe.id] = true;
    addFloat(game.player.x, game.player.y - 30, `${recipe.name} crafted`, '#bfe3a8');
    sfx('craft');
    return;
  }
  game.placing = recipe;
  game.craftOpen = false;
}

function placementValid(x, y) {
  if (isWaterAt(game.world, x, y)) return false;
  if (Math.hypot(x - game.player.x, y - game.player.y) > 330) return false;
  for (const s of game.structures) if (Math.hypot(s.x - x, s.y - y) < 30) return false;
  for (const n of game.world.nodes) if (n.hp > 0 && Math.hypot(n.x - x, n.y - y) < 26) return false;
  return true;
}

function placeStructure(x, y) {
  const recipe = game.placing;
  if (!recipe || !canAfford(game.inv, recipe)) { game.placing = null; return; }
  payCost(game.inv, recipe);
  game.structures.push(makeStructure(recipe.id, x, y));
  game.stats.built += 1;
  game.score += SCORE_PER_BUILD;
  addFloat(x, y - 26, `${recipe.name} built`, '#bfe3a8');
  sfx('place');
  game.placing = null;
}

function handleClick() {
  const m = input.mouse;
  if (game.state === 'title' || game.state === 'dead' || game.state === 'won') {
    startRun();
    return;
  }
  if (game.state !== 'play') return;
  initAudio();
  if (game.placing) {
    if (game.placingValid) placeStructure(game.mouseWorld.x, game.mouseWorld.y);
    return;
  }
  if (game.craftOpen) {
    for (const r of game.craftRects) {
      if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) {
        tryCraft(r.id);
        return;
      }
    }
  }
  // Aim the swing at the cursor and let it fly.
  const p = game.player;
  const dx = game.mouseWorld.x - p.x;
  const dy = game.mouseWorld.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  p.faceX = dx / d;
  p.faceY = dy / d;
  if (startSwing(p, SWING_SECONDS)) sfx('swing');
}

// ---------- per-frame update ----------

function updatePlay(dt) {
  const p = game.player;
  const sky = updateWeather(game.weather, dt, game.rng);
  if (sky.nightFell) {
    game.stalkers = stalkersForNight(game.world, game.night, p, game.rng);
    setBanner(`Night ${Math.min(game.night, 7)}`, 'Stay in the light');
    sfx('nightfall');
    setTimeout(() => sfx('growl'), 900);
    announce(`Night ${game.night} falls.`);
  }
  if (sky.dawnCame) {
    game.nightsSurvived += 1;
    game.score += SCORE_PER_NIGHT;
    game.stalkers = [];
    sfx('dawn');
    if (game.nightsSurvived >= 7) {
      game.state = 'won';
      game.score += 1000;
      sfx('win');
      announce('You survived seven nights.');
      return;
    }
    game.night += 1;
    setBanner(`Day ${game.night}`, `Night ${game.nightsSurvived} survived · +${SCORE_PER_NIGHT}`);
    announce(`Dawn of day ${game.night}.`);
  }

  const aimDx = game.mouseWorld.x - p.x;
  const aimDy = game.mouseWorld.y - p.y;
  const aimD = Math.hypot(aimDx, aimDy);
  input.aimX = 0;
  input.aimY = 0;
  if (input.mouse.down && aimD > 30 && !game.placing && !game.craftOpen) {
    input.aimX = aimDx / aimD;
    input.aimY = aimDy / aimD;
  }
  updatePlayer(p, dt, input, game.world, game.structures);
  if (p.hp <= 0) {
    game.state = 'dead';
    sfx('lose');
    announce('The fire went out.');
    return;
  }
  if (p.swingT > 0 && !p.swingHitDone && p.swingT < SWING_SECONDS * 0.55) {
    p.swingHitDone = true;
    resolveSwingHit();
  }

  if (input.interact()) interact();
  if (input.eat()) {
    const ate = eatBestFood(p, game.inv);
    if (ate) { addFloat(p.x, p.y - 26, ate === 'cookedMeat' ? 'Ate cooked meat' : 'Ate berries', '#bfe3a8'); sfx('eat'); }
  }
  if (input.craftToggle()) game.craftOpen = !game.craftOpen;
  if (input.cancel()) { game.placing = null; game.craftOpen = false; }
  const digit = input.recipeTap();
  if (digit) tryCraft(RECIPES_BY_DIGIT[digit]);

  // Campfires burn; cooking finishes; bushes grow back.
  for (const s of game.structures) {
    if (s.kind !== 'campfire' || s.fuel <= 0) continue;
    const burn = dt / FIRE_FUEL_SECONDS * (game.weather.rain ? RAIN_FUEL_MULT : 1);
    s.fuel = Math.max(0, s.fuel - burn);
    if (s.fuel === 0 && !game.fireOutWarned) {
      game.fireOutWarned = true;
      addFloat(s.x, s.y - 34, 'The fire is OUT — feed it wood', '#e39a9a');
    }
  }
  for (let i = game.cooking.length - 1; i >= 0; i--) {
    const c = game.cooking[i];
    c.t -= dt;
    if (c.t <= 0) {
      game.cooking.splice(i, 1);
      game.inv.cookedMeat += 1;
      addFloat(c.x, c.y - 30, '+1 Cooked meat', '#ffd9a8');
      sfx('pickup');
    }
  }
  for (const n of game.world.nodes) {
    if (n.kind === 'bush' && n.hp <= 0 && n.regrowT > 0) {
      n.regrowT -= dt;
      if (n.regrowT <= 0) n.hp = 1;
    }
  }

  for (const h of game.hares) if (!h.dead) updateHare(h, dt, p, game.world);
  game.hares = game.hares.filter((h) => !h.dead);
  game.hareRespawnT -= dt;
  if (game.hareRespawnT <= 0 && game.hares.length < 7) {
    game.hareRespawnT = 9;
    const fresh = hareCountFor(game.world, game.rng);
    if (fresh.length) game.hares.push(fresh[0]);
  }

  for (const s of game.stalkers) {
    if (s.dead) continue;
    const events = updateStalker(s, dt, p, game.world, game.structures);
    for (const e of events) {
      if (e.type === 'hitPlayer' && p.hurtT <= 0) {
        p.hp -= e.damage;
        p.hurtT = 0.7;
        game.shake = 6;
        sfx('hurt');
      } else if (e.type === 'hitWall') {
        e.wall.hp -= e.damage;
        sfx('hit');
        if (e.wall.hp <= 0) {
          game.structures = game.structures.filter((st) => st !== e.wall);
          addFloat(e.wall.x, e.wall.y - 20, 'Wall destroyed', '#e39a9a');
        }
      }
    }
    if (s.hp <= 0 && !s.dead) killCreature(s);
  }
  game.stalkers = game.stalkers.filter((s) => !s.dead);

  for (let i = game.floats.length - 1; i >= 0; i--) {
    game.floats[i].t += dt;
    if (game.floats[i].t > game.floats[i].life) game.floats.splice(i, 1);
  }
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t > game.banner.life) game.banner = null;
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 14);
}

const RECIPES_BY_DIGIT = { 1: 'axe', 2: 'spear', 3: 'campfire', 4: 'wall', 5: 'torch' };

function updateCamera() {
  const p = game.player;
  const lookX = (input.mouse.x - VIEW_W / 2) * 0.12;
  const lookY = (input.mouse.y - VIEW_H / 2) * 0.12;
  const tx = p.x + lookX - VIEW_W / 2;
  const ty = p.y + lookY - VIEW_H / 2;
  game.camX = Math.max(0, Math.min(WORLD_W - VIEW_W, tx));
  game.camY = Math.max(0, Math.min(WORLD_H - VIEW_H, ty));
  if (game.shake > 0) {
    game.camX += (Math.random() - 0.5) * game.shake;
    game.camY += (Math.random() - 0.5) * game.shake;
  }
  game.mouseWorld.x = input.mouse.x + game.camX;
  game.mouseWorld.y = input.mouse.y + game.camY;
  game.placingValid = game.placing ? placementValid(game.mouseWorld.x, game.mouseWorld.y) : false;
}

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  game.time += dt;

  if (input.mouse.clicked) handleClick();
  if ((game.state === 'title' || game.state === 'dead' || game.state === 'won') && input.confirm()) startRun();
  if (game.state === 'play') updatePlay(dt);
  updateCamera();

  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'dead') drawEndScreen(ctx, game, false);
  else if (game.state === 'won') drawEndScreen(ctx, game, true);
  else { drawScene(ctx, game); drawHud(ctx, game); }

  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (shotName) {
  setTimeout(() => { window.__shotReady = true; }, 700);
}
