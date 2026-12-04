// Lumen Drift — one run of the mission: setup, reset, and the fixed step.
// This module owns the mission object and the order of operations inside a
// tick. The pieces it calls — ship, survey, encounters — own their details.

import { MISSION_SECONDS, SHIP, STATIONS, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createUniverse } from './universe.js';
import { createShip, stepShip } from './ship.js';
import { addLog, updateScan } from './survey.js';
import { EVENT_HIT, EVENT_ORE, EVENT_OVER, EVENT_SALVAGE, updateEncounters } from './encounters.js';

// Where a fresh run puts the Lumen: just off Wayfarer Station's dock.
function spawnPoint() {
  const home = STATIONS[0];
  return { x: home.x + 110, y: home.y + 40 };
}

function launchLines(mission) {
  addLog(mission, 'Launched from Wayfarer Station — survey all seven worlds before the window closes.');
  addLog(mission, 'Hold E near a world to scan it; ore glints in the asteroid belts.');
}

export function createMission(seed) {
  const random = createRandom(seed);
  const universe = createUniverse(random);
  const spot = spawnPoint();
  const mission = {
    universe,
    seed,
    ship: createShip(spot.x, spot.y),
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    clock: MISSION_SECONDS,
    elapsed: 0,
    score: 0,
    ore: 0,
    salvage: 0,
    discoveries: 0,
    log: [],
    banner: null,
    flash: 0,
    shake: 0,
    scan: { planet: null, progress: 0 },
    particles: [],
    waypoint: null,
    docked: null,
    over: false,
    endReason: '',
    outOfFuel: 0,
  };
  launchLines(mission);
  return mission;
}

export function resetMission(mission) {
  const spot = spawnPoint();
  mission.ship = createShip(spot.x, spot.y);
  mission.fuel = SHIP.fuelMax;
  mission.hull = SHIP.hullMax;
  mission.clock = MISSION_SECONDS;
  mission.elapsed = 0;
  mission.score = 0;
  mission.ore = 0;
  mission.salvage = 0;
  mission.discoveries = 0;
  mission.log = [];
  mission.banner = null;
  mission.flash = 0;
  mission.shake = 0;
  mission.scan = { planet: null, progress: 0 };
  mission.particles = [];
  mission.waypoint = null;
  mission.docked = null;
  mission.over = false;
  mission.endReason = '';
  mission.outOfFuel = 0;
  for (const planet of mission.universe.planets) planet.surveyed = false;
  for (const ore of mission.universe.ores) ore.taken = false;
  for (const wreck of mission.universe.wrecks) wreck.salvaged = false;
  launchLines(mission);
}

export function finalScore(mission) {
  return mission.score + Math.round(mission.fuel);
}

// One fixed step. Control is { turn: -1 | 0 | 1, thrust, boost, scan }.
// Audio may be null — screenshots run silent. Returns encounter events.
export function stepMission(mission, control, dt, audio) {
  if (mission.over) return 0;

  mission.elapsed += dt;
  mission.clock = Math.max(0, mission.clock - dt);

  // stepShip only burns the engines when its fourth argument carries the
  // thrust flag: a dry tank means no thrust, so the Lumen truly drifts.
  const burned = stepShip(mission.ship, control, dt, mission.fuel > 0 ? 1 : 0);
  mission.fuel = Math.max(0, mission.fuel - burned);

  if (mission.fuel <= 0) {
    mission.outOfFuel += dt;
    if (mission.outOfFuel > 12) {
      mission.over = true;
      mission.endReason = 'Out of fuel — drifting, waiting for a tug.';
      addLog(mission, 'Fuel exhausted — the Lumen drifts, waiting for a tug.');
      return EVENT_OVER;
    }
  } else {
    mission.outOfFuel = 0;
  }

  const found = updateScan(mission, dt, control.scan);
  if (found && audio) audio.chime();

  const events = updateEncounters(mission, dt);
  if (audio) {
    if (events & EVENT_ORE) audio.blip();
    if (events & EVENT_SALVAGE) audio.salvage();
    if (events & EVENT_HIT) audio.thud();
  }

  if (mission.ship.thrusting) {
    const ship = mission.ship;
    const backX = ship.x - Math.cos(ship.angle) * (SHIP.radius + 8);
    const backY = ship.y - Math.sin(ship.angle) * (SHIP.radius + 8);
    mission.particles.push({
      x: backX,
      y: backY,
      vx: -Math.cos(ship.angle) * 70 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(ship.angle) * 70 + (Math.random() - 0.5) * 30,
      life: 0.35,
      maxLife: 0.35,
      size: 2.5,
      color: ship.boosting ? '#ff9a4d' : '#5fd4e8',
    });
  }

  for (const particle of mission.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
  mission.particles = mission.particles.filter((p) => p.life > 0);

  if (mission.banner) {
    mission.banner.timer -= dt;
    if (mission.banner.timer <= 0) mission.banner = null;
  }

  mission.flash = Math.max(0, mission.flash - dt * 2);
  mission.shake = Math.max(0, mission.shake - dt * 40);

  for (const rock of mission.universe.asteroids) {
    rock.heading += rock.spin * dt;
    rock.x += Math.cos(rock.driftAngle) * rock.drift * dt;
    rock.y += Math.sin(rock.driftAngle) * rock.drift * dt;
    if (rock.x < 0) rock.x += WORLD.width;
    if (rock.x > WORLD.width) rock.x -= WORLD.width;
    if (rock.y < 0) rock.y += WORLD.height;
    if (rock.y > WORLD.height) rock.y -= WORLD.height;
  }

  return events;
}
