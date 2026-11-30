// config.js — every tuning number of Emberwake in one place, so the
// balance of a run can be read (and changed) without hunting through
// the simulation files.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const TILE = 40;
export const WORLD_COLS = 84;
export const WORLD_ROWS = 62;
export const WORLD_W = WORLD_COLS * TILE;
export const WORLD_H = WORLD_ROWS * TILE;

// One full day: morning and afternoon to gather, a short dusk to get
// home, the night to defend, a short dawn to breathe again.
export const DAY_SECONDS = 84;
export const DUSK_SECONDS = 14;
export const NIGHT_SECONDS = 46;
export const DAWN_SECONDS = 12;
export const CYCLE_SECONDS = DAY_SECONDS + DUSK_SECONDS + NIGHT_SECONDS + DAWN_SECONDS;

export const NIGHTS_TO_WIN = 7;

export const PLAYER_SPEED = 178;
export const PLAYER_RADIUS = 14;
export const REACH = 58;          // how far the keeper's hands and tools reach
export const SWING_SECONDS = 0.38;

export const HUNGER_FULL_SECONDS = 260;   // an empty belly after this long unfed
export const THIRST_FULL_SECONDS = 190;
export const STARVE_HP_PER_SEC = 2.2;     // hp lost while hunger or thirst is empty
export const WARM_REGEN_PER_SEC = 1.6;    // hp regained warm and fed beside a fire

export const FIRE_LIGHT_RADIUS = 185;
export const TORCH_LIGHT_RADIUS = 118;
export const FIRE_FUEL_SECONDS = 150;     // one full fuel load of a campfire
export const RAIN_FUEL_MULT = 2.1;        // rain eats an open fire's fuel faster

export const STALKER_BASE = 2;            // stalkers on night one
export const STALKER_HP = 34;
export const STALKER_SPEED = 121;
export const STALKER_DAMAGE = 9;

export const SCORE_PER_NIGHT = 500;
export const SCORE_PER_KILL = 40;
export const SCORE_PER_BUILD = 60;
export const SCORE_PER_GATHER = 3;
