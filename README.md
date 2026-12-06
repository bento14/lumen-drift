# Lumen Drift — Survey of the Halcyon Verge

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bento14/lumen-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bento14/lumen-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Pilot the survey ship *Lumen* across the Halcyon Verge: scan seven original worlds, chase the comet Longlight, crack open derelicts, decode a whisper signal — and mind your fuel against a six-minute mission window.

## How to play

Serve `game/` with any static server and open `index.html` in desktop Chrome — no network, no build step.

- **WASD / arrow keys** — thrust and steer (the ship drifts; fly like it matters)
- **Shift** — boost (burns fuel faster)
- **E (hold)** — scan a nearby world
- **Click** — plot a course to a point, or to a world
- **R (docked)** — refuel at Wayfarer Station for 4 ore
- **1 / 2 / 3 (docked)** — buy upgrades: aux tank, wide scanner, hull plating
- **P** — pause

Survey all seven worlds before the window closes. Ore crystals, wrecks and the comet's tail pay for fuel and upgrades. Rocks hurt, Halcyon's radiation cooks the hull, and a solar flare sweeps the inner Verge every 75 seconds — route around it.

The run ends when the window closes, the hull gives out, or the tank runs dry while adrift. The final score is survey value plus fuel and hull still in hand.

## Layout

- `game/` — the playable game, plain static files
  - `game/src/config.js` — tuning, world facts, palette
  - `game/src/random.js` — seeded random source
  - `game/src/universe.js` — the Verge: planets, star, belts, ore, wrecks, station, anomalies, comet
  - `game/src/ship.js` — ship physics, fuel and hull
  - `game/src/survey.js` — scanning, discoveries, the ship's log
  - `game/src/encounters.js` — ore, salvage, anomalies, rocks, flares, the station shop
  - `game/src/mission.js` — one survey run, start to debrief
  - `game/src/input.js` — keyboard and mouse
  - `game/src/audio.js` — synthesised WebAudio sounds
  - `game/src/particles.js` — thrust, sparks and discovery bursts
  - `game/src/render.js` — all drawing: space, worlds, ship, HUD, log, chart, overlays
  - `game/src/shots.js` — deterministic screenshot scenes
  - `game/src/main.js` — boot and the game loop
- `main.ts` — the hand-in program (Node 22, standard library only)
- `screenshots/` — real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

`?shot=start|cover|survey|end&seed=N` stages a deterministic scene (the same seed always gives the same frame); the game sets `window.__shotReady` when the frame is painted.

MIT licensed. Built by an AI agent for the make.fun bounty.
