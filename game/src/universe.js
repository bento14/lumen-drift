import { PLANETS, STAR, STATIONS, WORLD, WRECK_SPOTS } from './config.js';
import { range } from './random.js';

// Builds the whole star system for one run. Every placement comes from the
// seeded random function handed in, so the same seed always grows the same
// Verge: same worlds, same belts, same crystals in the same places.

const TAU = Math.PI * 2;

// The two rock belts, as orbit distance plus belt width.
const BELTS = [
  { orbit: 1250, width: 250 },
  { orbit: 1940, width: 270 },
];

const ROCK_COUNT_PER_BELT = 36;
const SCATTERED_ROCKS = 12;
const ORE_COUNT = 46;
const CLEAR_FROM_STATION = 380;

// The five soft clouds hanging behind everything.
const CLOUDS = [
  { x: 950, y: 750, r: 720, color: 'rgba(80, 60, 160, 0.20)' },
  { x: 4400, y: 850, r: 820, color: 'rgba(30, 110, 140, 0.18)' },
  { x: 4700, y: 3300, r: 660, color: 'rgba(160, 70, 110, 0.16)' },
  { x: 750, y: 3200, r: 760, color: 'rgba(40, 90, 120, 0.18)' },
  { x: 2700, y: 2000, r: 920, color: 'rgba(200, 120, 40, 0.10)' },
];

function pointOnOrbit(rng, orbit, width) {
  const heading = range(rng, 0, TAU);
  const distance = orbit + range(rng, -width / 2, width / 2);
  return { x: STAR.x + Math.cos(heading) * distance, y: STAR.y + Math.sin(heading) * distance };
}

function makeRock(rng, spot) {
  const corners = Math.floor(range(rng, 7, 11));
  const shape = [];
  for (let i = 0; i < corners; i++) shape.push(range(rng, 0.7, 1.25));
  return {
    x: spot.x,
    y: spot.y,
    radius: range(rng, 11, 26),
    corners: shape,
    spin: range(rng, -0.5, 0.5),
    heading: range(rng, 0, TAU),
    drift: range(rng, 4, 14),
    driftAngle: range(rng, 0, TAU),
  };
}

// Shove a rock radially away from a station until it sits clear of the dock.
function clearOfStations(rng, rock) {
  for (const station of STATIONS) {
    const dx = rock.x - station.x;
    const dy = rock.y - station.y;
    const gap = Math.hypot(dx, dy);
    if (gap >= CLEAR_FROM_STATION) continue;
    if (gap < 0.001) {
      const push = range(rng, 0, TAU);
      rock.x = station.x + Math.cos(push) * CLEAR_FROM_STATION;
      rock.y = station.y + Math.sin(push) * CLEAR_FROM_STATION;
      continue;
    }
    rock.x = station.x + (dx / gap) * CLEAR_FROM_STATION;
    rock.y = station.y + (dy / gap) * CLEAR_FROM_STATION;
  }
  return rock;
}

function buildWorlds(rng) {
  return PLANETS.map((world) => {
    const blotches = [];
    for (let i = 0; i < 9; i++) {
      const heading = range(rng, 0, TAU);
      const reach = range(rng, 0, world.radius * 0.62);
      blotches.push({
        x: Math.cos(heading) * reach,
        y: Math.sin(heading) * reach,
        r: range(rng, world.radius * 0.1, world.radius * 0.3),
      });
    }
    return {
      ...world,
      x: STAR.x + Math.cos(world.angle) * world.orbit,
      y: STAR.y + Math.sin(world.angle) * world.orbit,
      surveyed: false,
      blotches,
    };
  });
}

function buildRocks(rng) {
  const rocks = [];
  for (const belt of BELTS) {
    for (let i = 0; i < ROCK_COUNT_PER_BELT; i++) {
      rocks.push(clearOfStations(rng, makeRock(rng, pointOnOrbit(rng, belt.orbit, belt.width))));
    }
  }
  for (let i = 0; i < SCATTERED_ROCKS; i++) {
    const orbit = range(rng, 500, 2400);
    const width = range(rng, 200, 900);
    rocks.push(clearOfStations(rng, makeRock(rng, pointOnOrbit(rng, orbit, width))));
  }
  return rocks;
}

// Is this spot far enough from everything a crystal must keep clear of?
function spotIsClear(x, y, worlds) {
  for (const world of worlds) {
    if (Math.hypot(x - world.x, y - world.y) < world.radius + 60) return false;
  }
  if (Math.hypot(x - STAR.x, y - STAR.y) < STAR.radius + 120) return false;
  for (const station of STATIONS) {
    if (Math.hypot(x - station.x, y - station.y) < CLEAR_FROM_STATION) return false;
  }
  return true;
}

function buildCrystals(rng, worlds) {
  const crystals = [];
  for (let i = 0; i < ORE_COUNT; i++) {
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 200; attempt++) {
      if (i % 5 === 4) {
        // Every fifth crystal hides near a world, cycling through them.
        const world = worlds[Math.floor(i / 5) % worlds.length];
        const heading = range(rng, 0, TAU);
        const reach = range(rng, world.radius + 60, 220);
        x = world.x + Math.cos(heading) * reach;
        y = world.y + Math.sin(heading) * reach;
      } else {
        // Otherwise crystals ride the belts, alternating between them.
        const belt = BELTS[i % 2];
        const spot = pointOnOrbit(rng, belt.orbit, belt.width);
        x = spot.x;
        y = spot.y;
      }
      if (spotIsClear(x, y, worlds)) break;
    }
    crystals.push({
      x,
      y,
      taken: false,
      phase: range(rng, 0, TAU),
      kind: i % 3 === 0 ? 'gold' : 'crystal',
    });
  }
  return crystals;
}

function buildStars(rng) {
  const counts = [170, 110, 60];
  return counts.map((count, layer) =>
    Array.from({ length: count }, () => ({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      r: range(rng, 0.6, 1.4) + layer * 0.5,
      twinkle: range(rng, 0, TAU),
    })),
  );
}

export function createUniverse(rng) {
  const planets = buildWorlds(rng);
  return {
    planets,
    asteroids: buildRocks(rng),
    ores: buildCrystals(rng, planets),
    wrecks: WRECK_SPOTS.map((spot) => ({ ...spot, salvaged: false })),
    stations: STATIONS.map((station) => ({ ...station, blink: range(rng, 0, TAU) })),
    starLayers: buildStars(rng),
    nebulae: CLOUDS.map((cloud) => ({ ...cloud })),
  };
}
