// Lumen Drift v4 — the Verge itself.
// One job: build every place in the map from a seed — worlds, star, belts,
// ore, wrecks, the station, anomalies and the comet.

import { WORLDS, WORLD_W, WORLD_H } from './config.js';
import { mulberry32, range, pick } from './random.js';

const BELT_DEFS = [
  { cx: 1900, cy: 1750, rx: 620, ry: 260, rocks: 46 },
  { cx: 3900, cy: 1750, rx: 560, ry: 230, rocks: 40 },
];

const WRECK_DEFS = [
  { name: 'Wreck of the Kestrel', x: 950, y: 1900, salvage: 3 },
  { name: 'Wreck of the Meridian', x: 2950, y: 1350, salvage: 4 },
  { name: 'Wreck of the Gull', x: 4400, y: 1750, salvage: 3 },
];

const ANOMALY_DEFS = [
  { kind: 'ark', name: 'Derelict Ark', x: 700, y: 3100 },
  { kind: 'whisper', name: 'Whisper Signal', x: 4900, y: 1500 },
  { kind: 'cache', name: 'Fuel Cache', x: 3400, y: 3300 },
];

export function buildUniverse(seed) {
  const rng = mulberry32(seed);

  const worlds = WORLDS.map((w) => ({
    ...w,
    found: false,
    // Per-world surface marks, fixed by the world's own seed: craters for
    // Ferren, swirl arcs for Tide, cracks for Glast, bands for Iolar.
    marks: Array.from({ length: w.kind === 'giant' ? 7 : 14 }, (_, i) => ({
      a: rng() * Math.PI * 2,
      d: Math.sqrt(rng()) * (w.r - 14),
      r: range(rng, 4, w.kind === 'giant' ? 22 : 13),
      k: i % 3,
    })),
    moon: w.kind === 'ocean' || w.kind === 'giant'
      ? { orbit: w.r + 46, size: w.kind === 'giant' ? 20 : 13, phase: rng() * Math.PI * 2, speed: 0.12 }
      : null,
  }));

  const star = { x: WORLD_W / 2, y: WORLD_H / 2, r: 130, danger: 340 };

  const belts = BELT_DEFS.map((b) => ({
    ...b,
    rocks: Array.from({ length: b.rocks }, () => {
      const a = rng() * Math.PI * 2;
      const e = Math.sqrt(rng());
      return {
        x: b.cx + Math.cos(a) * b.rx * e,
        y: b.cy + Math.sin(a) * b.ry * e,
        r: range(rng, 7, 26),
        rot: rng() * Math.PI * 2,
        spin: range(rng, -0.25, 0.25),
        shade: Math.floor(range(rng, 0, 3)),
      };
    }),
  }));

  const ores = [];
  for (let i = 0; i < 26; i++) {
    ores.push({
      x: range(rng, 250, WORLD_W - 250),
      y: range(rng, 250, WORLD_H - 250),
      amount: pick(rng, [1, 1, 2]),
      taken: false,
      tw: rng() * Math.PI * 2,
    });
  }

  const wrecks = WRECK_DEFS.map((w) => ({ ...w, taken: false }));
  const anomalies = ANOMALY_DEFS.map((a) => ({ ...a, found: false }));

  const station = { x: 2700, y: 1150, name: 'Wayfarer Station' };

  // The comet Longlight crosses the whole map on a slow diagonal, carrying
  // rich ore in its tail: a moving reason to change course.
  const comet = {
    x: 500, y: 600, vx: 26, vy: 17,
    name: 'Comet Longlight', ore: 5,
  };

  // Three layers of stars for depth, plus soft nebula clouds.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const n = [150, 110, 60][layer];
    for (let i = 0; i < n; i++) {
      stars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        r: [0.8, 1.4, 2.2][layer] * (0.7 + rng() * 0.6),
        layer,
        tint: pick(rng, ['#ffffff', '#cfe4ff', '#ffe9c4', '#ffc4c4', '#c4ffe9']),
        tw: rng() * Math.PI * 2,
      });
    }
  }
  const nebulae = [
    { x: 900, y: 2600, r: 900, c: '38, 90, 140' },
    { x: 4300, y: 700, r: 800, c: '110, 60, 160' },
    { x: 2900, y: 3200, r: 750, c: '160, 90, 40' },
    { x: 1800, y: 500, r: 650, c: '30, 120, 110' },
  ];

  return { seed, worlds, star, belts, ores, wrecks, anomalies, station, comet, stars, nebulae };
}

export function nearestWorld(universe, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const w of universe.worlds) {
    const d = Math.hypot(w.x - x, w.y - y) - w.r;
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return { world: best, gap: bestD };
}
