// Lumen Drift — building the star system for a run.
// Given one seeded random source, this lays out every world, rock, crystal,
// wreck, station, background star, and nebula exactly once. The layout is
// deterministic for a seed, so a screenshot can be reproduced.

import { PLANETS, STAR, STATIONS, WORLD, WRECK_SPOTS } from './config.js';
import { range } from './random.js';

// The two asteroid belts, as orbit distance plus belt width.
const BELTS = [
  { orbit: 1250, width: 250 },
  { orbit: 1940, width: 270 },
];

const TAU = Math.PI * 2;

// A point on a circular orbit around the sun, with a little radial slack.
function onOrbit(random, orbit, slack) {
  const heading = range(random, 0, TAU);
  const distance = orbit + range(random, -slack, slack);
  return {
    x: STAR.x + Math.cos(heading) * distance,
    y: STAR.y + Math.sin(heading) * distance,
  };
}

// Keep a point out of the clear bubble around every station, so a launch
// is never greeted by a rock sitting on the dock.
function pushClearOfStations(point, stations) {
  for (const station of stations) {
    const dx = point.x - station.x;
    const dy = point.y - station.y;
    const gap = Math.hypot(dx, dy);
    if (gap < 380 && gap > 0.001) {
      point.x = station.x + (dx / gap) * 380;
      point.y = station.y + (dy / gap) * 380;
    } else if (gap <= 0.001) {
      point.x = station.x + 380;
    }
  }
  return point;
}

function buildPlanets(random) {
  return PLANETS.map((entry) => {
    const blotches = [];
    for (let i = 0; i < 9; i++) {
      const reach = range(random, 0, entry.radius * 0.62);
      const bearing = range(random, 0, TAU);
      blotches.push({
        dx: Math.cos(bearing) * reach,
        dy: Math.sin(bearing) * reach,
        r: range(random, entry.radius * 0.1, entry.radius * 0.3),
      });
    }
    return {
      ...entry,
      x: STAR.x + Math.cos(entry.angle) * entry.orbit,
      y: STAR.y + Math.sin(entry.angle) * entry.orbit,
      surveyed: false,
      blotches,
    };
  });
}

function buildAsteroids(random, stations) {
  const rocks = [];
  const makeRock = (orbit, width) => {
    const spot = onOrbit(random, orbit, width / 2);
    const corners = [];
    const cornerCount = 7 + Math.floor(range(random, 0, 4));
    for (let i = 0; i < cornerCount; i++) {
      corners.push(range(random, 0.7, 1.25));
    }
    const rock = {
      x: spot.x,
      y: spot.y,
      radius: range(random, 11, 26),
      corners,
      spin: range(random, -0.5, 0.5),
      heading: range(random, 0, TAU),
      drift: range(random, 4, 14),
      driftAngle: range(random, 0, TAU),
    };
    return pushClearOfStations(rock, stations);
  };
  for (const belt of BELTS) {
    for (let i = 0; i < 36; i++) rocks.push(makeRock(belt.orbit, belt.width));
  }
  for (let i = 0; i < 12; i++) {
    rocks.push(makeRock(range(random, 500, 2400), range(random, 200, 900)));
  }
  return rocks;
}

function buildOres(random, planets, stations) {
  const ores = [];
  const clearOfEverything = (x, y) => {
    for (const planet of planets) {
      if (Math.hypot(x - planet.x, y - planet.y) < planet.radius + 60) return false;
    }
    if (Math.hypot(x - STAR.x, y - STAR.y) < STAR.radius + 120) return false;
    for (const station of stations) {
      if (Math.hypot(x - station.x, y - station.y) < 380) return false;
    }
    return true;
  };
  for (let i = 0; i < 46; i++) {
    let spot = null;
    for (let attempt = 0; attempt < 40; attempt++) {
      let candidate;
      if (i % 5 === 4) {
        // Every fifth crystal hides near a world, within 220 of it.
        const planet = planets[i % planets.length];
        const bearing = range(random, 0, TAU);
        const distance = range(random, planet.radius + 30, 220);
        candidate = {
          x: planet.x + Math.cos(bearing) * distance,
          y: planet.y + Math.sin(bearing) * distance,
        };
      } else {
        // Otherwise the crystal sits in one of the belts, cycling between them.
        const belt = BELTS[i % BELTS.length];
        candidate = onOrbit(random, belt.orbit, belt.width / 2);
      }
      if (clearOfEverything(candidate.x, candidate.y)) {
        spot = candidate;
        break;
      }
      spot = candidate;
    }
    ores.push({
      // Keep every crystal inside the charted system, whatever the dice say.
      x: Math.min(Math.max(spot.x, 40), WORLD.width - 40),
      y: Math.min(Math.max(spot.y, 40), WORLD.height - 40),
      taken: false,
      phase: range(random, 0, TAU),
      kind: i % 3 === 0 ? 'gold' : 'crystal',
    });
  }
  return ores;
}

function buildStarLayers(random) {
  const counts = [170, 110, 60];
  return counts.map((count, layer) =>
    Array.from({ length: count }, () => ({
      x: range(random, 0, WORLD.width),
      y: range(random, 0, WORLD.height),
      r: range(random, 0.6, 1.4) + layer / 2,
      phase: range(random, 0, TAU),
    }))
  );
}

// Five fixed, soft clouds of colour that never move.
function buildNebulae() {
  return [
    { x: 950, y: 750, radius: 720, color: 'rgba(80,60,160,0.20)' },
    { x: 4400, y: 850, radius: 820, color: 'rgba(30,110,140,0.18)' },
    { x: 4700, y: 3300, radius: 660, color: 'rgba(160,70,110,0.16)' },
    { x: 750, y: 3200, radius: 760, color: 'rgba(40,90,120,0.18)' },
    { x: 2700, y: 2000, radius: 920, color: 'rgba(200,120,40,0.10)' },
  ];
}

export function createUniverse(random) {
  const stations = STATIONS.map((entry) => ({
    ...entry,
    phase: range(random, 0, TAU),
  }));
  const planets = buildPlanets(random);
  const asteroids = buildAsteroids(random, stations);
  const ores = buildOres(random, planets, stations);
  const wrecks = WRECK_SPOTS.map((entry) => ({ ...entry, salvaged: false }));
  const starLayers = buildStarLayers(random);
  const nebulae = buildNebulae();
  return { planets, asteroids, ores, wrecks, stations, starLayers, nebulae };
}
