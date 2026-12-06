// Lumen Drift v4 — tuning, world facts and palette.
// One job: every number and name the rest of the game reads, in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 5400;
export const WORLD_H = 3800;

export const MISSION_SECONDS = 360; // six-minute survey window
export const SCAN_SECONDS = 2.6; // hold E this long beside a world to survey it
export const SCAN_RANGE = 260; // scan works this far past a world's edge
export const PICKUP_RANGE = 34; // ore and salvage pickup radius
export const DOCK_RANGE = 150; // station dock radius
export const FLARE_PERIOD = 75; // seconds between solar flares
export const FLARE_WARN = 6; // warning seconds before a flare lands

export const PALETTE = {
  ink: '#e8f1ff',
  dim: '#9db4d4',
  faint: '#6d84a8',
  gold: '#ffc857',
  cyan: '#5fe3e0',
  green: '#7ee2a0',
  red: '#ff7a6e',
  amber: '#ffb347',
  panel: 'rgba(8, 14, 30, 0.78)',
  panelEdge: 'rgba(255, 200, 87, 0.45)',
  panelEdgeSoft: 'rgba(140, 180, 255, 0.28)',
};

// The seven survey worlds. Positions are fixed by hand so the map reads as a
// place: a ringed giant, a scorched world kissing the star, an ice world far
// out in the dark. Each world carries its own look, value and survey text.
export const WORLDS = [
  {
    id: 'ferren', name: 'Ferren', kind: 'desert', x: 1150, y: 1050, r: 96,
    value: 130, seed: 11,
    sea: '#b4552d', land: '#d97b4a', deep: '#7a2f16',
    blurb: 'Ferric dunes, rust-red',
    survey: 'Rust-red dunes, old riverbeds, no water left. +130',
  },
  {
    id: 'tide', name: 'Tide', kind: 'ocean', x: 2350, y: 750, r: 110,
    value: 190, seed: 23,
    sea: '#1d6fb8', land: '#2fa08a', deep: '#0b3d6e',
    blurb: 'One ocean, no shore',
    survey: 'One ocean, no shore. Something sings below the ice shelf. +190',
  },
  {
    id: 'glast', name: 'Glast', kind: 'ice', x: 4150, y: 950, r: 88,
    value: 160, seed: 37,
    sea: '#bfe6f2', land: '#e8f7ff', deep: '#5f9db8',
    blurb: 'Cracked ice, blue light',
    survey: 'Cracked ice over a black sea. Light gets in, nothing gets out. +160',
  },
  {
    id: 'iolar', name: 'Iolar', kind: 'giant', x: 3300, y: 2050, r: 168,
    value: 270, seed: 51,
    sea: '#d99a3d', land: '#f2c14e', deep: '#8a5a1d',
    blurb: 'Ringed giant, amber bands',
    survey: 'Amber bands over a storm wider than Ferren. Rings sing in radio. +270',
  },
  {
    id: 'boreal', name: 'Boreal', kind: 'forest', x: 1450, y: 2450, r: 104,
    value: 210, seed: 67,
    sea: '#2e7d4f', land: '#57b26e', deep: '#123f27',
    blurb: 'Green canopy, no cities',
    survey: 'Green canopy pole to pole, no cities, no roads. Only pollen. +210',
  },
  {
    id: 'pyrrhos', name: 'Pyrrhos', kind: 'volcanic', x: 2450, y: 2950, r: 92,
    value: 230, seed: 83,
    sea: '#c23b1e', land: '#ff8a3d', deep: '#4a0f05',
    blurb: 'Lava rivers, ember sky',
    survey: 'Lava rivers under an ember sky. The ground is still being born. +230',
  },
  {
    id: 'sylva', name: 'Sylva', kind: 'shrouded', x: 4650, y: 2550, r: 118,
    value: 320, seed: 97,
    sea: '#7a4fd0', land: '#b48ce8', deep: '#2c1454',
    blurb: 'Violet haze, far and rich',
    survey: 'Violet haze, spores that glow when scanned. The far prize. +320',
  },
];

// What the station sells, in ore. Upgrades change the next move: a bigger
// tank lets you reach Sylva, a faster scanner banks surveys under pressure.
export const UPGRADES = [
  { id: 'tank', name: 'Aux tank', cost: 6, desc: '+40 max fuel' },
  { id: 'scanner', name: 'Wide scanner', cost: 8, desc: 'scan 40% faster, +90 range' },
  { id: 'plating', name: 'Hull plating', cost: 8, desc: '+35 max hull' },
];
export const REFUEL_COST_ORE = 4; // ore per full tank at Wayfarer Station
export const FUEL_CACHE_VALUE = 25; // fuel in a drifting cache

export const RANKS = [
  { min: 1400, title: 'CARTOGRAPHER PRIME', line: 'The Verge has no secrets left from you.' },
  { min: 1000, title: 'MASTER SURVEYOR', line: 'A chart other pilots will fly by.' },
  { min: 650, title: 'JOURNEYMAN PILOT', line: 'A solid survey. The Verge keeps some secrets.' },
  { min: 300, title: 'ROOKIE DRIFTER', line: 'You saw the Verge. Next time, map it.' },
  { min: 0, title: 'LOST IN THE DARK', line: 'The log ends mid-sentence.' },
];
