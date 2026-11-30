# Emberwake — keep the fire alive

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/jontumpil/makefun-best-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/jontumpil/makefun-best-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete survival game in the browser, with no library and no network: one valley, one keeper, one fire — and seven nights of things that hunt in the dark.

You are the last keeper of the fire in a valley the Hollow Stalkers have claimed. By day the valley provides: chop trees for wood, mine rocks for stone, pick berries, hunt pebble hares, drink from the lake. By dusk you should be home, because what you gathered becomes your answer to the night — a stone axe and a spear, a campfire that cooks your meat and warms you back to health, wooden walls the stalkers must chew through, torches that hold small rings of light. The stalkers fear lamplight and burn in a fire's heart, but a campfire eats fuel, rain eats it faster, and hunger and thirst never stop falling. Survive the seventh dawn and the valley lets you go.

**Play it:** serve `game/` with any static file server and open `game/index.html` in desktop Chrome. Everything it loads is a file in `game/`; every sound is synthesised live with WebAudio.

## How to play

- **WASD / arrows** — walk the valley
- **E** — gather, drink at the lake shore, feed the fire, put meat on to cook
- **Mouse** — aim · **Click** — swing your tool or weapon
- **F** — eat (cooked meat first, then berries)
- **C** — open craft & build · **1–5** — quick-craft · **Esc** — cancel

## The loop

Gather → craft → build → defend. Hunger empties in about four minutes and thirst faster; an empty meter drains health, while standing warm and fed beside a lit fire restores it. Each night sends a larger pack than the last. Score is nights survived, goods gathered, buildings raised and stalkers felled.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored library
- `game/src/` — the game, one job per file: `world.js` grows the valley, `player.js` is the keeper, `items.js` the inventory and recipes, `creatures.js` the hares and stalkers, `weather.js` the sky, `render.js` the painting and HUD, `input.js`, `audio.js`, `shots.js` the screenshot poses, `main.js` the loop
- `screenshots/` — four real renders of the game running: the base by day, the gathering, the building at dusk, and the night the fire must hold
