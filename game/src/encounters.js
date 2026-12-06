// Lumen Drift v4 — everything the ship bumps into out there.
// One job: ore, wrecks, anomalies, the comet, the station, rocks and flares.

import {
  PICKUP_RANGE, DOCK_RANGE, REFUEL_COST_ORE, FUEL_CACHE_VALUE,
  FLARE_PERIOD, FLARE_WARN, UPGRADES,
} from './config.js';
import { damageHull, addFuel, addOre } from './ship.js';
import { addLog, scorePoints, setBanner } from './survey.js';
import { spawnBurst } from './particles.js';

export function createEncounters() {
  return {
    flareAt: FLARE_PERIOD, // next flare lands at this mission time
    flareWarned: false,
    flareActive: 0, // seconds of flare still burning
    lastHitAt: -10, // throttle rock damage
    docked: false,
    dockMessage: null,
  };
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function stepEncounters(state, dt) {
  const { ship, universe, mission, enc } = state;
  if (mission.phase !== 'play') return;
  const now = mission.elapsed;

  // --- ore crystals: fly over one and it is yours ---
  for (const ore of universe.ores) {
    if (ore.taken) continue;
    if (dist(ship.x, ship.y, ore.x, ore.y) < PICKUP_RANGE) {
      ore.taken = true;
      addOre(ship, ore.amount);
      scorePoints(state, ore.amount * 5, `Ore crystal secured. +${ore.amount} ore`);
      spawnBurst(state.particles, ore.x, ore.y, '#5fe3e0', 10, 90);
      state.audio.pickup();
    }
  }

  // --- wrecks: salvage for ore and score ---
  for (const wreck of universe.wrecks) {
    if (wreck.taken) continue;
    if (dist(ship.x, ship.y, wreck.x, wreck.y) < PICKUP_RANGE + 14) {
      wreck.taken = true;
      ship.salvage += 1;
      addOre(ship, wreck.salvage);
      scorePoints(state, wreck.salvage * 10, `${wreck.name} salvaged. +${wreck.salvage} ore`);
      spawnBurst(state.particles, wreck.x, wreck.y, '#ffc857', 16, 120);
      state.audio.salvage();
    }
  }

  // --- anomalies: one-off discoveries that change the next move ---
  for (const a of universe.anomalies) {
    if (a.found) continue;
    if (dist(ship.x, ship.y, a.x, a.y) < PICKUP_RANGE + 20) {
      a.found = true;
      if (a.kind === 'ark') {
        addOre(ship, 6);
        scorePoints(state, 90, 'Derelict Ark opened: stores intact. +6 ore');
        setBanner(state, 'DERELICT ARK', 'Ancient stores intact — +6 ore, +90', 3.2);
      } else if (a.kind === 'whisper') {
        state.whisper = true;
        scorePoints(state, 70, 'Whisper Signal decoded: ore glints on the chart');
        setBanner(state, 'WHISPER SIGNAL', 'Decoded — every ore crystal now glints on the chart', 3.2);
      } else {
        addFuel(ship, FUEL_CACHE_VALUE);
        scorePoints(state, 50, `Fuel cache tapped. +${FUEL_CACHE_VALUE} fuel`);
        setBanner(state, 'FUEL CACHE', `Drifting tank tapped — +${FUEL_CACHE_VALUE} fuel`, 3.2);
      }
      spawnBurst(state.particles, a.x, a.y, '#b48ce8', 22, 150);
      state.audio.discover();
    }
  }

  // --- the comet: ore rides in its tail ---
  const c = universe.comet;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  if (c.x > 5400 + 200 || c.y > 3800 + 200) { c.x = 300; c.y = 400; }
  if (c.ore > 0 && dist(ship.x, ship.y, c.x, c.y) < PICKUP_RANGE + 26) {
    c.ore -= 1;
    addOre(ship, 2);
    scorePoints(state, 15, 'Comet Longlight tail mined. +2 ore');
    spawnBurst(state.particles, c.x, c.y, '#9db4d4', 12, 110);
    state.audio.pickup();
  }

  // --- asteroid belts: rocks hurt, and they knock you off course ---
  for (const belt of universe.belts) {
    for (const rock of belt.rocks) {
      rock.rot += rock.spin * dt;
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + 12) {
        const push = (rock.r + 14 - d) || 1;
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.x += nx * push;
        ship.y += ny * push;
        ship.vx = nx * 130 + ship.vx * 0.4;
        ship.vy = ny * 130 + ship.vy * 0.4;
        if (now - enc.lastHitAt > 1.2) {
          enc.lastHitAt = now;
          const dmg = ship.upgrades.plating ? 4 : 6;
          damageHull(ship, dmg);
          addLog(state, `Hull struck by rock — ${dmg} damage. Hull ${Math.round(ship.hull)}.`);
          spawnBurst(state.particles, ship.x, ship.y, '#ff7a6e', 14, 140);
          state.audio.thud();
          if (ship.hull <= 0) {
            mission.phase = 'end';
            mission.outcome = 'hull';
          }
        }
      }
    }
  }

  // --- the star's radiation: close in, the hull cooks ---
  const sd = dist(ship.x, ship.y, universe.star.x, universe.star.y);
  if (sd < universe.star.danger && sd > universe.star.r + 10) {
    damageHull(ship, 4 * dt);
    if (Math.random() < dt * 2) addLog(state, 'Radiation alarm — Halcyon is cooking the hull.');
    if (ship.hull <= 0) {
      mission.phase = 'end';
      mission.outcome = 'hull';
    }
  }

  // --- solar flares: a warning, then a wave that punishes the careless ---
  if (!enc.flareWarned && now > enc.flareAt - FLARE_WARN) {
    enc.flareWarned = true;
    addLog(state, 'SOLAR FLARE INBOUND — clear the inner Verge!');
    setBanner(state, 'SOLAR FLARE INBOUND', 'Halcyon is about to spit fire — get clear', 3.0);
    state.audio.alarm();
  }
  if (now >= enc.flareAt && enc.flareActive <= 0) {
    enc.flareActive = 4;
    enc.flareAt = now + FLARE_PERIOD;
    enc.flareWarned = false;
    addLog(state, 'Solar flare! The inner Verge burns.');
  }
  if (enc.flareActive > 0) {
    enc.flareActive -= dt;
    const inner = sd < 1500;
    if (inner) {
      damageHull(ship, 5 * dt);
      if (ship.hull <= 0) {
        mission.phase = 'end';
        mission.outcome = 'flare';
      }
    }
  }

  // --- Wayfarer Station: dock, refuel for ore, buy upgrades ---
  const docked = dist(ship.x, ship.y, universe.station.x, universe.station.y) < DOCK_RANGE;
  if (docked && !enc.docked) {
    enc.docked = true;
    addLog(state, 'Docked at Wayfarer Station. R — refuel (4 ore). 1/2/3 — upgrades.');
    state.audio.dock();
  }
  if (!docked) enc.docked = false;
  enc.dockMessage = null;
  if (docked) {
    const f = state.inputFrame;
    if (f && f.refuel) {
      if (ship.fuel >= ship.maxFuel - 1) {
        enc.dockMessage = 'Tank already full.';
      } else if (ship.ore >= REFUEL_COST_ORE) {
        ship.ore -= REFUEL_COST_ORE;
        ship.fuel = ship.maxFuel;
        scorePoints(state, 10, `Refuelled at Wayfarer Station. −${REFUEL_COST_ORE} ore`);
        state.audio.buy();
      } else {
        enc.dockMessage = `Need ${REFUEL_COST_ORE} ore to refuel.`;
      }
    }
    const buyKeys = [f && f.buy1, f && f.buy2, f && f.buy3];
    UPGRADES.forEach((up, i) => {
      if (!buyKeys[i]) return;
      if (ship.upgrades[up.id]) {
        enc.dockMessage = `${up.name} already installed.`;
      } else if (ship.ore >= up.cost) {
        ship.ore -= up.cost;
        ship.upgrades[up.id] = 1;
        if (up.id === 'tank') { ship.maxFuel += 40; ship.fuel = ship.maxFuel; }
        if (up.id === 'plating') { ship.maxHull += 35; ship.hull = Math.min(ship.maxHull, ship.hull + 35); }
        scorePoints(state, 20, `${up.name} installed. −${up.cost} ore`);
        state.audio.buy();
      } else {
        enc.dockMessage = `${up.name} costs ${up.cost} ore.`;
      }
    });
  }

  // --- out of fuel, adrift: the run ends when the drift stops ---
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12) {
    mission.phase = 'end';
    mission.outcome = 'fuel';
  }
}
