// render.js — everything the eye meets. The valley is painted in
// flat shapes with soft shadows from one palette, and the HUD is
// painted in the same hand: parchment text on dark wood panels, so
// the interface never looks pasted onto the world. Night is a sheet
// of darkness laid over the scene with holes of lamplight cut out.

import { CYCLE_SECONDS, TILE, VIEW_H, VIEW_W, WORLD_COLS } from './config.js';
import { GOOD_NAMES, RECIPES, canAfford, costText, fuelSecondsLeft, structureLightRadius } from './items.js';
import { GROUND } from './world.js';
import { darknessAt, phaseLabel } from './weather.js';

const INK = '#e9dcbc';
const PARCHMENT_DIM = '#b8a888';
const PANEL = 'rgba(26, 19, 12, 0.78)';
const PANEL_EDGE = '#6d5133';

let lightCanvas = null;

export function drawScene(ctx, game) {
  const { world, player } = game;
  const camX = game.camX;
  const camY = game.camY;
  ctx.save();
  ctx.translate(-camX, -camY);
  drawGround(ctx, game, camX, camY);
  drawPickupsAndGhost(ctx, game);
  const things = collectDrawables(game);
  for (const t of things) t.draw(ctx, game);
  drawFloats(ctx, game);
  ctx.restore();

  drawNightAndRain(ctx, game);
  drawVignette(ctx, game);
}

function collectDrawables(game) {
  const list = [];
  for (const n of game.world.nodes) {
    if (n.hp > 0) list.push({ y: n.y + 10, draw: (c) => drawNode(c, game, n) });
  }
  for (const s of game.structures) {
    list.push({ y: s.y + 12, draw: (c) => drawStructure(c, game, s) });
  }
  for (const h of game.hares) {
    if (!h.dead) list.push({ y: h.y + 8, draw: (c) => drawHare(c, game, h) });
  }
  for (const s of game.stalkers) {
    if (!s.dead) list.push({ y: s.y + 10, draw: (c) => drawStalker(c, game, s) });
  }
  list.push({ y: game.player.y + 12, draw: (c) => drawPlayer(c, game) });
  list.sort((a, b) => a.y - b.y);
  return list;
}

const GROUND_FILL = ['#69984c', '#8a6f47', '#c2ab72', '#3f6d8c', '#74a253'];

function drawGround(ctx, game, camX, camY) {
  const { tiles } = game.world;
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const x1 = Math.min(WORLD_COLS - 1, Math.ceil((camX + VIEW_W) / TILE));
  const y1 = Math.min(game.world.tiles.length / WORLD_COLS - 1, Math.ceil((camY + VIEW_H) / TILE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = tiles[y * WORLD_COLS + x];
      ctx.fillStyle = GROUND_FILL[t];
      ctx.fillRect(x * TILE, y * TILE, TILE + 1, TILE + 1);
      // A whisper of texture: one deterministic fleck per tile.
      const fleck = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      if (t === GROUND.GRASS && fleck % 5 === 0) {
        ctx.fillStyle = 'rgba(46, 84, 34, 0.35)';
        ctx.fillRect(x * TILE + (fleck % 29), y * TILE + ((fleck >> 4) % 29), 5, 2);
      } else if (t === GROUND.WATER && fleck % 7 === 0) {
        ctx.fillStyle = 'rgba(220, 240, 255, 0.28)';
        ctx.fillRect(x * TILE + (fleck % 27), y * TILE + ((fleck >> 4) % 31), 9, 2);
      } else if (t === GROUND.FLOWER) {
        ctx.fillStyle = fleck % 2 ? '#e8e4f2' : '#e5b7d0';
        ctx.beginPath();
        ctx.arc(x * TILE + 10 + (fleck % 18), y * TILE + 10 + ((fleck >> 4) % 18), 2.4, 0, 6.29);
        ctx.fill();
      }
    }
  }
  // Cloud shadows drift over the valley, slow and soft.
  ctx.fillStyle = 'rgba(20, 30, 20, 0.10)';
  for (let i = 0; i < 5; i++) {
    const cx = ((game.time * 9 + i * 620 + game.weather.cloudSeed * 3) % (VIEW_W + 700)) + camX - 350;
    const cy = camY + ((i * 173 + game.weather.cloudSeed) % VIEW_H);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 190, 62, 0, 0, 6.29);
    ctx.fill();
  }
}

function drawNode(ctx, game, n) {
  const sway = Math.sin(game.time * 1.3 + n.sway) * 1.6;
  if (n.kind === 'tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(n.x, n.y + 12, 20, 6, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(n.x - 4, n.y - 6, 8, 20);
    const greens = ['#3e6b2f', '#4a7a37', '#578a41'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.arc(n.x + sway + (i - 1) * 11, n.y - 18 - (i % 2) * 9, 17 - i * 2, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,220,0.13)';
    ctx.beginPath(); ctx.arc(n.x + sway - 6, n.y - 26, 7, 0, 6.29); ctx.fill();
  } else if (n.kind === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(n.x, n.y + 10, 19, 5, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#8d9299';
    ctx.beginPath();
    ctx.moveTo(n.x - 16, n.y + 10);
    ctx.lineTo(n.x - 10, n.y - 8);
    ctx.lineTo(n.x + 2, n.y - 14);
    ctx.lineTo(n.x + 15, n.y - 4);
    ctx.lineTo(n.x + 16, n.y + 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9aeb5';
    ctx.beginPath();
    ctx.moveTo(n.x - 10, n.y - 8);
    ctx.lineTo(n.x + 2, n.y - 14);
    ctx.lineTo(n.x + 6, n.y - 2);
    ctx.lineTo(n.x - 4, n.y + 1);
    ctx.closePath(); ctx.fill();
    if (n.hp < n.maxHp) drawDamageCracks(ctx, n.x, n.y - 4, 1 - n.hp / n.maxHp);
  } else {
    // Berry bush: green mounds, red fruit while it still carries any.
    ctx.fillStyle = '#3c6330';
    ctx.beginPath(); ctx.arc(n.x - 8, n.y + 4, 12, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(n.x + 8, n.y + 4, 12, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#477539';
    ctx.beginPath(); ctx.arc(n.x, n.y - 4, 13, 0, 6.29); ctx.fill();
    if (n.hp > 0) {
      ctx.fillStyle = '#c93a4a';
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4 + n.sway;
        ctx.beginPath();
        ctx.arc(n.x + Math.cos(a) * 8, n.y - 2 + Math.sin(a) * 6, 2.6, 0, 6.29);
        ctx.fill();
      }
    }
  }
  if (n.hp < n.maxHp && n.kind === 'tree') drawDamageCracks(ctx, n.x, n.y - 16, 1 - n.hp / n.maxHp);
}

function drawDamageCracks(ctx, x, y, amount) {
  ctx.strokeStyle = 'rgba(30, 22, 16, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 6);
  ctx.lineTo(x - 1, y);
  ctx.lineTo(x - 5, y + 7);
  if (amount > 0.5) {
    ctx.moveTo(x + 6, y - 5);
    ctx.lineTo(x + 2, y + 2);
    ctx.lineTo(x + 7, y + 8);
  }
  ctx.stroke();
}

function drawStructure(ctx, game, s) {
  if (s.kind === 'campfire') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 10, 26, 8, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7c8288';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.29;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 8 + 4, 4.6, 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d4028';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 8); ctx.lineTo(s.x + 11, s.y + 1);
    ctx.moveTo(s.x + 12, s.y + 8); ctx.lineTo(s.x - 11, s.y + 1);
    ctx.stroke();
    if (s.fuel > 0) {
      const flick = Math.sin(game.time * 11 + s.x) * 0.16 + Math.sin(game.time * 23 + s.y) * 0.08;
      const h = 26 * (0.55 + s.fuel * 0.45) * (1 + flick);
      flame(ctx, s.x, s.y + 4, 13, h);
      // Embers rise and wander.
      ctx.fillStyle = 'rgba(255, 190, 90, 0.8)';
      for (let i = 0; i < 3; i++) {
        const ph = (game.time * 0.7 + i * 0.37 + s.x * 0.01) % 1;
        ctx.fillRect(s.x + Math.sin(ph * 9 + i) * 7, s.y - ph * 34, 2, 2);
      }
    } else {
      ctx.fillStyle = 'rgba(40, 36, 34, 0.9)';
      ctx.beginPath(); ctx.arc(s.x, s.y + 2, 6, 0, 6.29); ctx.fill();
    }
    if (s.fuel < 0.999) drawMiniBar(ctx, s.x - 18, s.y - 34, 36, s.fuel, '#e08a3c');
  } else if (s.kind === 'wall') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(s.x - 19, s.y + 8, 38, 7);
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(s.x - 19, s.y - 16, 38, 30);
    ctx.fillStyle = '#77572f';
    ctx.fillRect(s.x - 19, s.y - 6, 38, 3);
    ctx.fillRect(s.x - 19, s.y + 4, 38, 3);
    ctx.fillStyle = '#654824';
    ctx.fillRect(s.x - 19, s.y - 16, 5, 30);
    ctx.fillRect(s.x + 14, s.y - 16, 5, 30);
    if (s.hp < s.maxHp * 0.55) drawDamageCracks(ctx, s.x, s.y - 2, 1 - s.hp / s.maxHp);
    if (s.hp < s.maxHp) drawMiniBar(ctx, s.x - 18, s.y - 26, 36, s.hp / s.maxHp, '#9db36a');
  } else if (s.kind === 'torch') {
    ctx.fillStyle = '#5d4028';
    ctx.fillRect(s.x - 2.5, s.y - 12, 5, 24);
    ctx.fillStyle = '#3f2c1a';
    ctx.fillRect(s.x - 5, s.y - 16, 10, 6);
    const flick = Math.sin(game.time * 13 + s.x * 2) * 0.14;
    flame(ctx, s.x, s.y - 14, 8, 17 * (1 + flick));
  }
}

function flame(ctx, x, baseY, w, h) {
  const layers = [
    ['rgba(232, 116, 40, 0.95)', 1],
    ['rgba(245, 176, 65, 0.95)', 0.68],
    ['rgba(255, 232, 160, 0.98)', 0.4],
  ];
  for (const [color, k] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w * k, baseY);
    ctx.quadraticCurveTo(x - w * k * 0.7, baseY - h * k * 0.55, x, baseY - h * k);
    ctx.quadraticCurveTo(x + w * k * 0.7, baseY - h * k * 0.55, x + w * k, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawMiniBar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
  ctx.fillRect(x - 1, y - 1, w + 2, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * frac), 4);
}

function drawHare(ctx, game, h) {
  const bob = Math.abs(Math.sin(h.hopPhase)) * 4;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath(); ctx.ellipse(h.x, h.y + 8, 11, 3.6, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = h.flashT > 0 ? '#e8e0d0' : '#b8a88e';
  ctx.beginPath(); ctx.ellipse(h.x, h.y - bob, 10, 7.6, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(h.x + 8, h.y - 4 - bob, 5.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = h.flashT > 0 ? '#e8e0d0' : '#a08e6e';
  ctx.fillRect(h.x + 5, h.y - 16 - bob, 3.4, 9);
  ctx.fillRect(h.x + 10, h.y - 15 - bob, 3.4, 8);
  ctx.fillStyle = '#241d16';
  ctx.beginPath(); ctx.arc(h.x + 11, h.y - 5 - bob, 1.4, 0, 6.29); ctx.fill();
}

function drawStalker(ctx, game, s) {
  const prowl = Math.sin(s.prowlPhase) * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 11, 20, 6, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = s.flashT > 0 ? '#5a5468' : '#23202e';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + prowl * 0.3, 19, 12.5, 0, 0, 6.29); ctx.fill();
  // A ridge of spines down the back.
  ctx.fillStyle = s.flashT > 0 ? '#6a6480' : '#17141f';
  for (let i = 0; i < 4; i++) {
    const bx = s.x - 12 + i * 8;
    ctx.beginPath();
    ctx.moveTo(bx, s.y - 8);
    ctx.lineTo(bx + 4, s.y - 17 - (i % 2) * 3);
    ctx.lineTo(bx + 8, s.y - 8);
    ctx.closePath(); ctx.fill();
  }
  const fx = Math.sign(game.player.x - s.x) || 1;
  ctx.beginPath(); ctx.arc(s.x + fx * 15, s.y - 3 + prowl * 0.3, 9, 0, 6.29); ctx.fill();
  // The eyes are what you see first in the dark: two amber coals.
  ctx.save();
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 9;
  ctx.fillStyle = '#ffc266';
  ctx.beginPath(); ctx.arc(s.x + fx * 19, s.y - 5 + prowl * 0.3, 2.3, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(s.x + fx * 13, s.y - 5 + prowl * 0.3, 2.3, 0, 6.29); ctx.fill();
  ctx.restore();
  if (s.hp < 34) drawMiniBar(ctx, s.x - 16, s.y - 26, 32, s.hp / 34, '#a03c4e');
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const bob = Math.sin(p.stepPhase) * 1.4;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 14, 5, 0, 0, 6.29); ctx.fill();
  // Cloak: a teal hood and shoulders, the keeper's whole silhouette.
  ctx.fillStyle = p.hurtT > 0 ? '#a04a3c' : '#2e6f6a';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 16 + bob * 0.4);
  ctx.quadraticCurveTo(p.x + 13, p.y - 6, p.x + 10, p.y + 12);
  ctx.lineTo(p.x - 10, p.y + 12);
  ctx.quadraticCurveTo(p.x - 13, p.y - 6, p.x, p.y - 16 + bob * 0.4);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(p.x + p.faceX * 3, p.y - 7 + bob * 0.4, 5.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1d4a46';
  ctx.beginPath(); ctx.arc(p.x + p.faceX * 3, p.y - 10 + bob * 0.4, 6.2, Math.PI, 6.29); ctx.fill();
  // Satchel strap.
  ctx.strokeStyle = '#6d4c2f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(p.x - 7, p.y - 2);
  ctx.lineTo(p.x + 8, p.y + 9);
  ctx.stroke();
  drawSwing(ctx, game);
}

function drawSwing(ctx, game) {
  const p = game.player;
  if (p.swingT <= 0) return;
  const total = 0.38;
  const k = 1 - p.swingT / total;
  const base = Math.atan2(p.faceY, p.faceX);
  const ang = base - 1.15 + k * 2.3;
  const reach = game.inv.spear ? 46 : 36;
  const hx = p.x + Math.cos(ang) * reach;
  const hy = p.y + Math.sin(ang) * reach;
  ctx.strokeStyle = 'rgba(240, 236, 220, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, reach, base - 1.15, ang);
  ctx.stroke();
  ctx.strokeStyle = game.inv.spear ? '#c8ccd4' : '#8a6844';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(ang) * 12, p.y + Math.sin(ang) * 12);
  ctx.lineTo(hx, hy);
  ctx.stroke();
}

function drawPickupsAndGhost(ctx, game) {
  if (!game.placing) return;
  const gx = game.mouseWorld.x;
  const gy = game.mouseWorld.y;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = game.placingValid ? '#bfe3a8' : '#e39a9a';
  ctx.beginPath(); ctx.arc(gx, gy, 20, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '600 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click to build — Esc to cancel', gx, gy - 30);
}

function drawFloats(ctx, game) {
  ctx.textAlign = 'center';
  ctx.font = '700 14px Verdana, sans-serif';
  for (const f of game.floats) {
    const k = f.t / f.life;
    ctx.globalAlpha = 1 - k * k;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - k * 34);
  }
  ctx.globalAlpha = 1;
}

function drawNightAndRain(ctx, game) {
  const dark = darknessAt(game.weather.t) + (game.weather.rain ? 0.05 : 0);
  if (dark > 0.01) {
    if (!lightCanvas) {
      lightCanvas = document.createElement('canvas');
      lightCanvas.width = VIEW_W;
      lightCanvas.height = VIEW_H;
    }
    const lc = lightCanvas.getContext('2d');
    lc.clearRect(0, 0, VIEW_W, VIEW_H);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = `rgba(10, 12, 30, ${Math.min(0.86, dark)})`;
    lc.fillRect(0, 0, VIEW_W, VIEW_H);
    lc.globalCompositeOperation = 'destination-out';
    const cut = (wx, wy, r, strength) => {
      const x = wx - game.camX;
      const y = wy - game.camY;
      if (x < -r || y < -r || x > VIEW_W + r || y > VIEW_H + r) return;
      const g = lc.createRadialGradient(x, y, r * 0.12, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(x, y, r, 0, 6.29); lc.fill();
    };
    // The keeper always carries a little of the fire with them.
    cut(game.player.x, game.player.y, 74, 0.5);
    for (const s of game.structures) {
      const r = structureLightRadius(s);
      if (r > 0) cut(s.x, s.y, r * (1 + Math.sin(game.time * 9 + s.x) * 0.02), 0.96);
    }
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm tint pooled inside the light, so lit ground feels lit.
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    for (const s of game.structures) {
      const r = structureLightRadius(s);
      if (r <= 0) continue;
      const x = s.x - game.camX;
      const y = s.y - game.camY;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, 'rgba(255, 166, 66, 0.20)');
      g.addColorStop(1, 'rgba(255, 166, 66, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  if (game.weather.rain) {
    ctx.strokeStyle = 'rgba(190, 215, 240, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const t = game.time * 620;
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173 + t * 0.4) % (VIEW_W + 120)) - 60;
      const y = ((i * 311 + t) % (VIEW_H + 60)) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 15);
    }
    ctx.stroke();
  }
}

function drawVignette(ctx, game) {
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Danger breathes at the edges: a stalker close, or a body failing.
  let danger = 0;
  for (const s of game.stalkers) {
    if (!s.dead && Math.hypot(s.x - game.player.x, s.y - game.player.y) < 240) danger = 1;
  }
  if (game.player.hp < 30) danger = 1;
  if (danger && game.state === 'play') {
    const a = 0.10 + 0.07 * Math.sin(game.time * 5);
    const rg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.36, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.8);
    rg.addColorStop(0, 'rgba(140, 20, 20, 0)');
    rg.addColorStop(1, `rgba(140, 20, 20, ${a})`);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// ---------- HUD and overlays ----------

export function drawHud(ctx, game) {
  drawStatPanel(ctx, game);
  drawClockDial(ctx, game);
  drawInventoryBar(ctx, game);
  if (game.craftOpen) drawCraftPanel(ctx, game);
  if (game.banner) drawBanner(ctx, game);
  ctx.fillStyle = PARCHMENT_DIM;
  ctx.font = '12px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.placing ? 'Placing: click to build, Esc to cancel' : 'WASD move · E gather/drink/refuel · Mouse attack · F eat · C craft & build', 14, VIEW_H - 12);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function statBar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * frac), 13, 6); ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = '700 9.5px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + 10);
}

function drawStatPanel(ctx, game) {
  const p = game.player;
  panel(ctx, 14, 14, 218, 86);
  statBar(ctx, 26, 24, 194, p.hp / 100, p.hp < 30 ? '#c93a3a' : '#b84a52', `HEALTH ${Math.ceil(p.hp)}`);
  statBar(ctx, 26, 45, 194, p.hunger / 100, '#d99a3c', `HUNGER ${Math.ceil(p.hunger)}`);
  statBar(ctx, 26, 66, 194, p.thirst / 100, '#4a86c9', `THIRST ${Math.ceil(p.thirst)}`);
}

function drawClockDial(ctx, game) {
  const cx = VIEW_W / 2;
  panel(ctx, cx - 118, 14, 236, 52);
  ctx.fillStyle = INK;
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'center';
  const night = Math.min(game.night, 7);
  ctx.fillText(game.weather.phase === 'night' ? `Night ${night} of 7` : `Day ${game.night}`, cx, 36);
  ctx.font = '12px Verdana, sans-serif';
  ctx.fillStyle = PARCHMENT_DIM;
  ctx.fillText(`${phaseLabel(game.weather.t)}${game.weather.rain ? ' · Rain' : ''} · Score ${game.score}`, cx, 56);
  // The sun and moon ride one small arc across the panel's right end.
  const t = game.weather.t;
  const k = (t % CYCLE_SECONDS) / CYCLE_SECONDS;
  const ax = cx + 92;
  const ay = 40 - Math.sin(k * Math.PI * 2 - 0.6) * 12;
  ctx.fillStyle = darknessAt(t) > 0.4 ? '#dfe6f2' : '#f2c14e';
  ctx.beginPath(); ctx.arc(ax, ay, 6, 0, 6.29); ctx.fill();
}

function drawGoodIcon(ctx, good, x, y) {
  if (good === 'wood') {
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(x - 9, y - 3.5, 18, 7);
    ctx.fillStyle = '#c9a86e';
    ctx.beginPath(); ctx.arc(x + 9, y, 3.5, 0, 6.29); ctx.fill();
  } else if (good === 'stone') {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 5); ctx.lineTo(x - 4, y - 5); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 9, y + 3); ctx.lineTo(x + 4, y + 6);
    ctx.closePath(); ctx.fill();
  } else if (good === 'berry') {
    ctx.fillStyle = '#c93a4a';
    ctx.beginPath(); ctx.arc(x - 4, y + 1, 4.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 4, y + 1, 4.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 4, 4.6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#477539';
    ctx.fillRect(x - 1, y - 11, 2.4, 4);
  } else if (good === 'rawMeat') {
    ctx.fillStyle = '#c97a86';
    ctx.beginPath(); ctx.ellipse(x - 2, y, 8, 5.6, -0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#efe6da';
    ctx.fillRect(x + 4, y + 2, 7, 3);
  } else if (good === 'cookedMeat') {
    ctx.fillStyle = '#8a5a30';
    ctx.beginPath(); ctx.ellipse(x - 2, y, 8, 5.6, -0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#efe6da';
    ctx.fillRect(x + 4, y + 2, 7, 3);
  }
}

function drawInventoryBar(ctx, game) {
  const goods = ['wood', 'stone', 'berry', 'rawMeat', 'cookedMeat'];
  const w = goods.length * 62 + 12;
  const x0 = VIEW_W / 2 - w / 2;
  const y0 = VIEW_H - 66;
  panel(ctx, x0, y0, w, 52);
  goods.forEach((good, i) => {
    const x = x0 + 16 + i * 62;
    drawGoodIcon(ctx, good, x + 14, y0 + 20);
    ctx.fillStyle = INK;
    ctx.font = '700 14px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(game.inv[good]), x + 26, y0 + 26);
    ctx.fillStyle = PARCHMENT_DIM;
    ctx.font = '8.5px Verdana, sans-serif';
    ctx.fillText(GOOD_NAMES[good].toUpperCase(), x, y0 + 44);
  });
  // Tools ride at the panel's right shoulder.
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillStyle = PARCHMENT_DIM;
  const tools = [game.inv.axe ? 'AXE' : null, game.inv.spear ? 'SPEAR' : null].filter(Boolean).join(' · ');
  ctx.textAlign = 'right';
  ctx.fillText(tools, VIEW_W - 16, y0 + 4);
}

function drawCraftPanel(ctx, game) {
  const w = 308;
  const h = 40 + RECIPES.length * 56;
  const x = VIEW_W - w - 14;
  const y = 84;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = INK;
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft & Build', x + 16, y + 26);
  RECIPES.forEach((r, i) => {
    const ry = y + 40 + i * 56;
    const owned = (r.id === 'axe' && game.inv.axe) || (r.id === 'spear' && game.inv.spear);
    const afford = canAfford(game.inv, r);
    ctx.fillStyle = owned ? 'rgba(120, 160, 90, 0.16)' : afford ? 'rgba(233, 220, 188, 0.08)' : 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 48, 6); ctx.fill();
    ctx.fillStyle = owned ? '#9db36a' : afford ? INK : '#8d8272';
    ctx.font = '700 13.5px Verdana, sans-serif';
    ctx.fillText(`${r.hotkey}  ${r.name}${owned ? ' — owned' : ''}`, x + 20, ry + 19);
    ctx.font = '11px Verdana, sans-serif';
    ctx.fillStyle = PARCHMENT_DIM;
    ctx.fillText(owned ? r.blurb : `${costText(r)} — ${r.blurb}`, x + 20, ry + 37);
    game.craftRects[i] = { x: x + 10, y: ry, w: w - 20, h: 48, id: r.id };
  });
}

function drawBanner(ctx, game) {
  const b = game.banner;
  const a = Math.min(1, b.t / 0.6, (b.life - b.t) / 0.8);
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '700 40px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 12;
  ctx.fillText(b.text, VIEW_W / 2, 150);
  if (b.sub) {
    ctx.font = '16px Verdana, sans-serif';
    ctx.fillStyle = '#f2c14e';
    ctx.fillText(b.sub, VIEW_W / 2, 180);
  }
  ctx.restore();
}

export function drawTitle(ctx, game) {
  drawScene(ctx, game);
  ctx.fillStyle = 'rgba(8, 10, 18, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '700 84px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText('EMBERWAKE', VIEW_W / 2, 218);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('You are the last keeper of the fire. Keep it alive for seven nights.', VIEW_W / 2, 258);
  panel(ctx, VIEW_W / 2 - 265, 300, 530, 196);
  ctx.fillStyle = INK;
  ctx.font = '15px Verdana, sans-serif';
  const lines = [
    'WASD / arrows — walk the valley',
    'E — gather, drink at the lake, feed the fire, cook',
    'Mouse — aim · Click — swing your tool',
    'F — eat · C — craft & build · 1–5 — quick craft',
    '',
    'By day: chop, mine, pick, hunt. By dusk: be home.',
    'By night: the Hollow Stalkers hunt — and fear your light.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 336 + i * 24));
  ctx.fillStyle = '#f2c14e';
  ctx.font = '700 19px Verdana, sans-serif';
  ctx.fillText('Click or press Enter to wake', VIEW_W / 2, 548);
}

export function drawEndScreen(ctx, game, won) {
  drawScene(ctx, game);
  ctx.fillStyle = won ? 'rgba(10, 16, 8, 0.55)' : 'rgba(16, 6, 6, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#bfe3a8' : '#e39a9a';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText(won ? 'THE VALLEY LETS YOU GO' : 'THE FIRE WENT OUT', VIEW_W / 2, 268);
  ctx.fillStyle = INK;
  ctx.font = '19px Georgia, serif';
  ctx.fillText(
    won ? 'Seven nights kept. The dawn is yours again.' : `Night ${Math.min(game.night, 7)} took the last keeper.`,
    VIEW_W / 2, 312,
  );
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillText(`Score ${game.score} · Nights survived ${game.nightsSurvived} · Stalkers felled ${game.stats.kills} · Things built ${game.stats.built} · Goods gathered ${game.stats.gathered}`, VIEW_W / 2, 356);
  ctx.fillStyle = '#f2c14e';
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.fillText('Click or press Enter to wake again', VIEW_W / 2, 410);
}
