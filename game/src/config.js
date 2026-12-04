// LUMEN DRIFT — every tuning number, world fact and colour in one place.
// The playfield is a fixed 1280x720 logical view; the camera pans across a
// much larger star system, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5400, height: 4000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One survey run lasts six minutes of mission clock. */
export const MISSION_SECONDS = 360;

/** The star everything orbits. */
export const STAR = { x: 2700, y: 2000, radius: 160, name: 'Solmar' };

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

/** Scanning: hold E inside range of an unsurveyed world for this long. */
export const SCAN = { range: 340, seconds: 2.4, decay: 1.6 };

export const ORE_VALUE = 10;
export const SALVAGE_VALUE = 40;
export const REFUEL_RATE = 26;
export const DOCK_RANGE = 150;
export const DOCK_SPEED = 90;

/**
 * The seven worlds of the Halcyon Verge, in orbit order. `orbit` is the
 * distance from Solmar, `angle` the starting bearing; the value is the survey
 * payout. The far world pays the most, so the map rewards going further.
 */
export const PLANETS = [
  { name: 'Ferren', orbit: 520, angle: 1.1, radius: 46, color: '#d97b4f', dark: '#7e4526', atmo: '#eda06e', ring: false, value: 130, resource: 'Ferric dunes', blurb: 'rust-red dunes, old riverbeds, no water left' },
  { name: 'Tide', orbit: 800, angle: 2.9, radius: 60, color: '#3fae9e', dark: '#1d6a60', atmo: '#7fd8c8', ring: false, value: 190, resource: 'Shallow seas', blurb: 'algae seas under thin cloud, kelp forests below' },
  { name: 'Glast', orbit: 1080, angle: 4.8, radius: 52, color: '#d9b36a', dark: '#8a6a30', atmo: '#ecd096', ring: false, value: 160, resource: 'Glass plains', blurb: 'a plain fused to glass by an old impact' },
  { name: 'Iolar', orbit: 1420, angle: 1.9, radius: 94, color: '#9a7fd0', dark: '#5a4485', atmo: '#c3aef0', ring: true, value: 270, resource: 'Ring ice', blurb: 'a banded giant, its rings bright with water ice' },
  { name: 'Boreal', orbit: 1780, angle: 3.7, radius: 64, color: '#a8c8e8', dark: '#5d7fa8', atmo: '#d4e6f8', ring: false, value: 210, resource: 'Glacier fields', blurb: 'ice plains cracked into blue canyons' },
  { name: 'Pyrrhos', orbit: 2100, angle: 5.9, radius: 56, color: '#e05a4a', dark: '#8a2a1e', atmo: '#f08a6a', ring: false, value: 230, resource: 'Lava vents', blurb: 'a young world, still cooling, vents glowing' },
  { name: 'Sylva', orbit: 2400, angle: 0.5, radius: 40, color: '#8ac07a', dark: '#4a7038', atmo: '#b5dd9a', ring: false, value: 320, resource: 'Spore meadows', blurb: 'the far green dwarf, meadows that glow at dusk' },
];

/** The two places a ship can refuel. */
export const STATIONS = [
  { name: 'Wayfarer Station', x: 2150, y: 1520 },
  { name: 'Duskmere Depot', x: 4500, y: 3150 },
];

/** The derelict hulks worth salvage, placed by hand so each run has them. */
export const WRECK_SPOTS = [
  { x: 3250, y: 1000, name: 'Wreck of the Candle' },
  { x: 1600, y: 3000, name: 'Wreck of the Kite' },
  { x: 4400, y: 1600, name: 'Wreck of the Northwind' },
];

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

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-drift.best';
