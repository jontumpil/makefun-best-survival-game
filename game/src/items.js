// items.js — what the keeper carries and what those things can
// become. The inventory is a count of five goods plus two tools that,
// once crafted, are simply owned. Recipes turn gathered goods into
// answers: an axe for faster gathering, a spear for the night, and
// three buildings — fire, wall and torch — that push the dark back.

import { FIRE_FUEL_SECONDS, FIRE_LIGHT_RADIUS, TORCH_LIGHT_RADIUS } from './config.js';

export const GOODS = ['wood', 'stone', 'berry', 'rawMeat', 'cookedMeat'];

export const GOOD_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Berries',
  rawMeat: 'Raw meat',
  cookedMeat: 'Cooked meat',
};

export function makeInventory() {
  return { wood: 0, stone: 0, berry: 0, rawMeat: 0, cookedMeat: 0, axe: false, spear: false };
}

export const RECIPES = [
  {
    id: 'axe', name: 'Stone Axe', kind: 'tool', hotkey: '1',
    cost: { stone: 2, wood: 2 },
    blurb: 'Chop and mine twice as fast.',
  },
  {
    id: 'spear', name: 'Spear', kind: 'tool', hotkey: '2',
    cost: { wood: 3, stone: 1 },
    blurb: 'Long reach, hard hits for the night.',
  },
  {
    id: 'campfire', name: 'Campfire', kind: 'build', hotkey: '3',
    cost: { wood: 5, stone: 3 },
    blurb: 'Light, warmth, cooking.',
  },
  {
    id: 'wall', name: 'Wooden Wall', kind: 'build', hotkey: '4',
    cost: { wood: 2 },
    blurb: 'Stalkers must chew through it.',
  },
  {
    id: 'torch', name: 'Torch', kind: 'build', hotkey: '5',
    cost: { wood: 3 },
    blurb: 'A small ring of light that never dies.',
  },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([good, n]) => (inv[good] || 0) >= n);
}

export function payCost(inv, recipe) {
  for (const [good, n] of Object.entries(recipe.cost)) inv[good] -= n;
}

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([good, n]) => `${n} ${GOOD_NAMES[good].toLowerCase()}`)
    .join(' + ');
}

// A placed building. Campfires carry fuel (a 0..1 fraction of a full
// load); walls carry hit points; torches just stand and shine.
export function makeStructure(kind, x, y) {
  const base = { kind, x, y, hp: 1, maxHp: 1, fuel: 0 };
  if (kind === 'campfire') { base.hp = 30; base.maxHp = 30; base.fuel = 1; }
  if (kind === 'wall') { base.hp = 70; base.maxHp = 70; }
  if (kind === 'torch') { base.hp = 20; base.maxHp = 20; }
  return base;
}

export function structureLightRadius(s) {
  if (s.kind === 'campfire') return s.fuel > 0 ? FIRE_LIGHT_RADIUS : 0;
  if (s.kind === 'torch') return TORCH_LIGHT_RADIUS;
  return 0;
}

// Is a point inside any circle of lamplight? The stalkers' courage
// and the keeper's warmth are both decided by this one question.
export function isLit(structures, x, y, pad = 0) {
  for (const s of structures) {
    const r = structureLightRadius(s);
    if (r > 0 && Math.hypot(s.x - x, s.y - y) < r + pad) return true;
  }
  return false;
}

export function nearestStructure(structures, kind, x, y, reach) {
  let best = null;
  let bestD = reach;
  for (const s of structures) {
    if (s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

export function fuelSecondsLeft(s) {
  return Math.round(s.fuel * FIRE_FUEL_SECONDS);
}
