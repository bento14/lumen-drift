import { MISSION_SECONDS, PALETTE, SHIP, STATIONS } from './config.js';
import { createRandom } from './random.js';
import { createUniverse } from './universe.js';
import { createShip, stepShip } from './ship.js';
import { addLog, updateScan } from './survey.js';
import { EVENT_OVER, updateEncounters } from './encounters.js';

// One run of the game: a fresh system, a fresh ship, a full tank and six
// minutes. Everything about the run lives on this one object so the
// renderer, the input and the screenshots all look at the same state.

// How long the Lumen can drift on empty tanks before the run is over.
const OUT_OF_FUEL_LIMIT = 12;

// Where a run starts: just off Wayfarer Station's dock.
function launchSpot() {
  return { x: STATIONS[0].x + 110, y: STATIONS[0].y + 40 };
}

function logLaunch(mission) {
  addLog(mission, 'Launched from Wayfarer Station. Survey the seven worlds.');
  addLog(mission, 'Hold E near a world to scan it. Ore glints in the belts.');
}

export function createMission(seed) {
  const rng = createRandom(seed);
  const universe = createUniverse(rng);
  const spot = launchSpot();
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
  logLaunch(mission);
  return mission;
}

export function resetMission(mission) {
  const spot = launchSpot();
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
  for (const world of mission.universe.planets) world.surveyed = false;
  for (const crystal of mission.universe.ores) crystal.taken = false;
  for (const wreck of mission.universe.wrecks) wreck.salvaged = false;
  logLaunch(mission);
}

export function finalScore(mission) {
  return mission.score + Math.round(mission.fuel);
}

// One exhaust puff behind the ship. The flame points backwards, the puff
// drifts backwards, and it lives just long enough to read as motion.
function puffExhaust(mission) {
  const ship = mission.ship;
  const back = ship.angle + Math.PI;
  const jitter = () => (Math.random() - 0.5) * 4;
  const spread = () => (Math.random() - 0.5) * 24;
  mission.particles.push({
    x: ship.x + Math.cos(back) * 20 + jitter(),
    y: ship.y + Math.sin(back) * 20 + jitter(),
    vx: Math.cos(back) * 115 + spread(),
    vy: Math.sin(back) * 115 + spread(),
    life: 0.35,
    maxLife: 0.35,
    color: ship.boosting ? PALETTE.orange : PALETTE.cyan,
    size: 2.5,
  });
}

export function stepMission(mission, control, dt, audio) {
  if (mission.over) return 0;

  mission.elapsed += dt;
  mission.clock = Math.max(0, mission.clock - dt);

  const burned = stepShip(mission.ship, control, dt, mission.fuel);
  mission.fuel = Math.max(0, mission.fuel - burned);

  if (mission.fuel <= 0) {
    mission.outOfFuel += dt;
    if (mission.outOfFuel >= OUT_OF_FUEL_LIMIT) {
      mission.over = true;
      mission.endReason = 'Out of fuel — drifting, waiting for a tug.';
      addLog(mission, 'Fuel exhausted. The Lumen drifts.');
      return EVENT_OVER;
    }
  } else {
    mission.outOfFuel = 0;
  }

  const found = updateScan(mission, dt, control.scan);
  if (found && audio) audio.chime();

  const events = updateEncounters(mission, dt);
  if (audio) {
    if (events & 1) audio.blip();
    if (events & 2) audio.salvage();
    if (events & 4) audio.thud();
  }

  if (mission.ship.thrusting) puffExhaust(mission);

  for (const mote of mission.particles) {
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt;
    mote.life -= dt;
  }
  mission.particles = mission.particles.filter((mote) => mote.life > 0);

  if (mission.banner) {
    mission.banner.timer -= dt;
    if (mission.banner.timer <= 0) mission.banner = null;
  }

  mission.flash = Math.max(0, mission.flash - dt);
  mission.shake = Math.max(0, mission.shake - dt);

  for (const rock of mission.universe.asteroids) {
    rock.heading += rock.spin * dt;
    rock.x += Math.cos(rock.driftAngle) * rock.drift * dt;
    rock.y += Math.sin(rock.driftAngle) * rock.drift * dt;
  }

  return events;
}
