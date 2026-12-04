// Lumen Drift — tuning and world data.
// Every number the game runs on lives here, so balancing is a one-file job.
// Nothing in this module imports anything else.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5400, height: 4000 };

// One fixed simulation tick: sixty updates per second.
export const STEP = 1 / 60;

// A run lasts six minutes on the clock.
export const MISSION_SECONDS = 360;

// The sun at the heart of the Halcyon Verge.
export const STAR = { x: 2700, y: 2000, radius: 160, name: 'Solmar' };

// How the Lumen handles: turn, thrust, fuel burn, and hull.
export const SHIP = {
  radius: 14,
  turn: 3.8,
  thrust: 310,
  boost: 1.9,
  drag: 0.15,
  maxSpeed: 440,
  fuelMax: 100,
  thrustDrain: 0.8,
  boostDrain: 2.1,
  hullMax: 100,
  invulnerable: 2.0,
};

// How scanning a world works.
export const SCAN = {
  range: 340,
  seconds: 2.4,
  decay: 1.6,
};

// Scoring and docking.
export const ORE_VALUE = 10;
export const SALVAGE_VALUE = 40;
export const REFUEL_RATE = 26;
export const DOCK_RANGE = 150;
export const DOCK_SPEED = 90;

// The seven survey worlds, in order out from the sun. Each entry carries
// its orbit, look, survey value, resource, and a one-line field note.
// Angles are in radians, measured from the sun, and never change mid-run.
export const PLANETS = [
  {
    name: 'Ferren', orbit: 520, angle: 1.1, radius: 46,
    color: '#d97b4f', dark: '#7e4526', atmo: '#eda06e',
    ring: false, value: 130, resource: 'Ferric dunes',
    blurb: 'rust-red dunes, old riverbeds, no water left',
  },
  {
    name: 'Tide', orbit: 800, angle: 2.9, radius: 60,
    color: '#3fae9e', dark: '#1d6a60', atmo: '#7fd8c8',
    ring: false, value: 190, resource: 'Shallow seas',
    blurb: 'algae seas under thin cloud, kelp forests below',
  },
  {
    name: 'Glast', orbit: 1080, angle: 4.8, radius: 52,
    color: '#d9b36a', dark: '#8a6a30', atmo: '#ecd096',
    ring: false, value: 160, resource: 'Glass plains',
    blurb: 'a plain fused to glass by an old impact',
  },
  {
    name: 'Iolar', orbit: 1420, angle: 1.9, radius: 94,
    color: '#9a7fd0', dark: '#5a4485', atmo: '#c3aef0',
    ring: true, value: 270, resource: 'Ring ice',
    blurb: 'a banded giant, its rings bright with water ice',
  },
  {
    name: 'Boreal', orbit: 1780, angle: 3.7, radius: 64,
    color: '#a8c8e8', dark: '#5d7fa8', atmo: '#d4e6f8',
    ring: false, value: 210, resource: 'Glacier fields',
    blurb: 'ice plains cracked into blue canyons',
  },
  {
    name: 'Pyrrhos', orbit: 2100, angle: 5.9, radius: 56,
    color: '#e05a4a', dark: '#8a2a1e', atmo: '#f08a6a',
    ring: false, value: 230, resource: 'Lava vents',
    blurb: 'a young world, still cooling, vents glowing',
  },
  {
    name: 'Sylva', orbit: 2400, angle: 0.5, radius: 40,
    color: '#8ac07a', dark: '#4a7038', atmo: '#b5dd9a',
    ring: false, value: 320, resource: 'Spore meadows',
    blurb: 'the far green dwarf, meadows that glow at dusk',
  },
];

// The two places a pilot can refuel.
export const STATIONS = [
  { name: 'Wayfarer Station', x: 2150, y: 1520 },
  { name: 'Duskmere Depot', x: 4500, y: 3150 },
];

// The three derelicts worth a salvage run.
export const WRECK_SPOTS = [
  { name: 'Wreck of the Candle', x: 3250, y: 1000 },
  { name: 'Wreck of the Kite', x: 1600, y: 3000 },
  { name: 'Wreck of the Northwind', x: 4400, y: 1600 },
];

// Interface colours.
export const PALETTE = {
  backdrop: '#05070f',
  deep: '#0a0e22',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2a3a5e',
  text: '#e8eefc',
  muted: '#93a3c4',
  dim: '#5d6c8c',
  gold: '#f2c94c',
  cyan: '#5fd4e8',
  green: '#7ddc8a',
  red: '#ff6a5a',
  orange: '#ff9a4d',
  ship: '#dfe9f5',
  shipAccent: '#5fd4e8',
  fuel: '#5fd4e8',
  hull: '#7ddc8a',
};

// The interface typeface.
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Where the best score is kept between runs.
export const BEST_KEY = 'lumen-drift.best';
