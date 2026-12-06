// Lumen Drift v4 — boot and the game loop.
// One job: build the state, run frames, and hand the screen to render.js.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';
import { buildUniverse } from './universe.js';
import { createShip, stepShip, clampToWorld } from './ship.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles, spawnThrust, stepParticles } from './particles.js';
import { createSurvey, stepSurvey } from './survey.js';
import { createEncounters, stepEncounters } from './encounters.js';
import { createMission, startRun, stepMission } from './mission.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

function buildState() {
  const universe = buildUniverse(seed);
  const ship = createShip(universe.station.x + 90, universe.station.y + 40);
  return {
    seed,
    universe,
    ship,
    survey: createSurvey(),
    mission: createMission(),
    enc: createEncounters(),
    particles: createParticles(),
    audio: createAudio(),
    input: createInput(canvas),
    cam: { x: ship.x, y: ship.y, zoom: 1 },
    waypoint: null,
    whisper: false,
    inputFrame: null,
    uiTime: 0, // always advances; drives blinking and the title pan
  };
}

let state = buildState();

function viewFor() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.floor(window.innerWidth * dpr);
  const h = Math.floor(window.innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const scale = Math.min(w / VIEW_W, h / VIEW_H);
  return {
    w, h, scale,
    ox: (w - VIEW_W * scale) / 2,
    oy: (h - VIEW_H * scale) / 2,
    dpr,
  };
}

function screenToWorld(view, mx, my) {
  const z = view.scale * state.cam.zoom;
  return {
    x: state.cam.x + ((mx * view.dpr - view.ox) / view.scale - VIEW_W / 2) / state.cam.zoom,
    y: state.cam.y + ((my * view.dpr - view.oy) / view.scale - VIEW_H / 2) / state.cam.zoom,
  };
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function step(dt) {
  state.uiTime += dt;
  const f = state.input.frame();
  state.inputFrame = f;
  const m = state.mission;

  if (f.confirm && m.phase === 'title') {
    state.audio.unlock();
    startRun(state);
    setStatus('Survey run started. Chart all seven worlds.');
  } else if (f.confirm && m.phase === 'end') {
    state = buildState();
    window.__game = state;
    startRun(state);
  }
  if (f.pause && m.phase === 'play') m.phase = 'pause';
  else if (f.pause && m.phase === 'pause') m.phase = 'play';

  if (m.phase === 'play') {
    // Click plots a course: a dashed line to the point, or to a world.
    if (f.click) {
      const view = viewFor();
      const wp = screenToWorld(view, f.click.x, f.click.y);
      let label = 'COURSE';
      for (const w of state.universe.worlds) {
        if (Math.hypot(w.x - wp.x, w.y - wp.y) < w.r + 60) label = w.name.toUpperCase();
      }
      state.waypoint = { ...wp, label };
    }
    if (state.waypoint) {
      const d = Math.hypot(state.waypoint.x - state.ship.x, state.waypoint.y - state.ship.y);
      if (d < 36) state.waypoint = null;
    }

    stepShip(state.ship, f, dt);
    clampToWorld(state.ship, WORLD_W, WORLD_H);
    if (state.ship.thrusting) {
      spawnThrust(
        state.particles,
        state.ship.x - Math.cos(state.ship.angle) * 14,
        state.ship.y - Math.sin(state.ship.angle) * 14,
        state.ship.angle,
      );
    }
    stepSurvey(state, dt);
    stepEncounters(state, dt);
    stepMission(state, dt);
  }

  stepParticles(state.particles, dt);

  // Camera: follow the ship in play, slow pan on the title screen.
  const cam = state.cam;
  if (m.phase === 'title') {
    cam.zoom = 0.62;
    cam.x = 3500 + 180 * Math.sin(state.uiTime * 0.05);
    cam.y = 1450 + 120 * Math.cos(state.uiTime * 0.04);
  } else {
    cam.zoom = 1;
    const k = 1 - Math.pow(0.001, dt);
    cam.x += (state.ship.x - cam.x) * k;
    cam.y += (state.ship.y - cam.y) * k;
  }
  cam.x = Math.max(640, Math.min(WORLD_W - 640, cam.x));
  cam.y = Math.max(360, Math.min(WORLD_H - 360, cam.y));
  if (m.phase === 'title') {
    cam.x = Math.max(900, Math.min(WORLD_W - 900, cam.x));
    cam.y = Math.max(600, Math.min(WORLD_H - 600, cam.y));
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  drawGame(ctx, state, viewFor());
  requestAnimationFrame(loop);
}

window.__game = state;

if (shotName) {
  // Deterministic screenshot: stage the scene, paint once, signal readiness.
  applyShot(state, shotName);
  drawGame(ctx, state, viewFor());
  window.__shotReady = true;
} else {
  setStatus('Lumen Drift: survey seven worlds in the Halcyon Verge.');
  requestAnimationFrame(loop);
}
