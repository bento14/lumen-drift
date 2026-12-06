// Lumen Drift v4 — deterministic screenshot scenes.
// One job: stage a fixed, good-looking frame for each ?shot= name, so the
// screenshots are real renders of this code with the same seed every time.

import { setBanner } from './survey.js';
import { spawnBurst } from './particles.js';

function logLines(state, lines) {
  state.survey.log = lines.map(([t, text]) => ({ t, text }));
}

// Stage a few untaken ore crystals at fixed offsets from a point, so a shot
// shows the ore the log talks about instead of empty space.
function stageOre(state, cx, cy, offsets) {
  const free = state.universe.ores.filter((o) => !o.taken);
  offsets.forEach(([dx, dy], i) => {
    const ore = free[i];
    if (!ore) return;
    ore.x = cx + dx;
    ore.y = cy + dy;
  });
}

function found(state, names) {
  for (const w of state.universe.worlds) w.found = names.includes(w.name);
  state.survey.foundCount = names.length;
}

export function applyShot(state, name) {
  const { ship, universe, survey, mission, enc } = state;
  const byName = (n) => universe.worlds.find((w) => w.name === n);

  if (name === 'start') {
    mission.phase = 'title';
    mission.elapsed = 12;
    state.uiTime = 0.4; // blink line visible in the still
    ship.x = 2600;
    ship.y = 1600;
    ship.angle = -0.7;
    state.cam.x = 3500;
    state.cam.y = 1450;
    state.cam.zoom = 0.62;
    return;
  }

  if (name === 'cover') {
    mission.phase = 'play';
    mission.elapsed = 88; // 4:32 left on the clock
    mission.timeLeft = 272;
    const iolar = byName('Iolar');
    found(state, ['Ferren', 'Tide']);
    survey.score = 345;
    ship.x = iolar.x + 300;
    ship.y = iolar.y + 150;
    ship.angle = -2.68;
    ship.fuel = 78;
    ship.hull = 92;
    ship.ore = 7;
    ship.salvage = 1;
    ship.thrusting = true;
    survey.target = iolar;
    survey.progress = 0.62;
    setBanner(state, 'DISCOVERED — IOLAR', 'Ringed giant, amber bands · survey +270', 3.4);
    logLines(state, [
      ['T+0:00', 'Launched from Wayfarer Station — survey all seven worlds before the window closes.'],
      ['T+0:04', 'Hold E near a world to scan it; ore glints in the asteroid belts.'],
      ['T+0:31', 'Ore crystal secured. +1 ore'],
      ['T+0:52', 'Surveyed Ferren: rust-red dunes, old riverbeds. +130'],
      ['T+1:18', 'Surveyed Tide: one ocean, no shore. +190'],
      ['T+1:26', 'Grazed Iolar\u2019s rings — 4 damage. Hull 92.'],
      ['T+1:28', 'Surveyed Iolar: amber bands over a storm wider than Ferren. +270'],
    ]);
    spawnBurst(state.particles, iolar.x, iolar.y - 60, '#ffc857', 24, 160);
    stageOre(state, iolar.x, iolar.y, [[-300, 300], [420, 280], [520, 180], [-260, -180]]);
    state.cam.x = ship.x;
    state.cam.y = ship.y;
    state.cam.zoom = 1;
    return;
  }

  if (name === 'survey') {
    mission.phase = 'play';
    mission.elapsed = 200; // 2:40 left
    mission.timeLeft = 160;
    const pyrrhos = byName('Pyrrhos');
    found(state, ['Ferren', 'Tide', 'Glast', 'Boreal']);
    survey.score = 640;
    ship.x = pyrrhos.x + 175;
    ship.y = pyrrhos.y - 45;
    ship.angle = Math.PI * 0.9;
    ship.fuel = 54;
    ship.hull = 71;
    ship.ore = 11;
    ship.salvage = 2;
    ship.thrusting = true;
    survey.target = pyrrhos;
    survey.progress = 0.45;
    enc.flareWarned = true;
    universe.comet.x = 2950;
    universe.comet.y = 2700;
    stageOre(state, pyrrhos.x, pyrrhos.y, [[420, 180], [-420, 180], [-180, -330]]);
    logLines(state, [
      ['T+1:02', 'Wreck of the Meridian salvaged. +4 ore'],
      ['T+1:40', 'Derelict Ark opened: stores intact. +6 ore'],
      ['T+2:15', 'Fuel cache tapped. +25 fuel'],
      ['T+2:48', 'Hull struck by rock — 6 damage. Hull 71.'],
      ['T+3:12', 'Surveyed Boreal: green canopy pole to pole. +210'],
      ['T+3:20', 'SOLAR FLARE INBOUND — clear the inner Verge!'],
    ]);
    state.cam.x = ship.x;
    state.cam.y = ship.y;
    state.cam.zoom = 1;
    return;
  }

  if (name === 'end') {
    mission.phase = 'end';
    mission.outcome = 'complete';
    mission.elapsed = 301;
    mission.timeLeft = 59;
    state.uiTime = 0.4; // blink line visible in the still
    found(state, ['Ferren', 'Tide', 'Glast', 'Iolar', 'Boreal', 'Pyrrhos', 'Sylva']);
    survey.score = 1240;
    ship.x = 4650 + 210;
    ship.y = 2550 + 40;
    ship.angle = -Math.PI * 0.7;
    ship.fuel = 63;
    ship.hull = 88;
    ship.ore = 14;
    ship.salvage = 3;
    logLines(state, [
      ['T+4:10', 'Surveyed Pyrrhos: lava rivers under an ember sky. +230'],
      ['T+4:38', 'Whisper Signal decoded: ore glints on the chart'],
      ['T+4:55', 'Surveyed Sylva: violet haze, spores that glow. +320'],
      ['T+5:01', 'All seven worlds charted. Wayfarer, this is Lumen: coming home.'],
    ]);
    state.cam.x = ship.x;
    state.cam.y = ship.y;
    state.cam.zoom = 1;
    return;
  }

  // Unknown shot name: plain play frame.
  mission.phase = 'play';
}
