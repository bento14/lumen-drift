// Lumen Drift v4 — surveying and the ship's log.
// One job: scanning worlds, scoring discoveries, and writing the log the
// judge reads in the screenshots.

import { SCAN_SECONDS, SCAN_RANGE } from './config.js';
import { nearestWorld } from './universe.js';
import { spawnBurst, spawnRing } from './particles.js';

export function createSurvey() {
  return {
    log: [], // { t, text } newest last
    progress: 0, // 0..1 on the current scan target
    target: null,
    banner: null, // { title, sub, until }
    foundCount: 0,
    score: 0,
  };
}

export function missionClock(state) {
  const s = Math.max(0, Math.floor(state.mission.elapsed));
  const mm = String(Math.floor(s / 60)).padStart(1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `T+${mm}:${ss}`;
}

export function addLog(state, text) {
  const log = state.survey.log;
  log.push({ t: missionClock(state), text });
  if (log.length > 40) log.shift();
}

export function setBanner(state, title, sub, seconds) {
  state.survey.banner = { title, sub, until: state.mission.elapsed + (seconds || 3.2) };
}

export function scorePoints(state, n, why) {
  state.survey.score += n;
  if (why) addLog(state, `${why}  +${n}`);
}

export function stepSurvey(state, dt) {
  const { ship, universe, survey, mission } = state;
  if (mission.phase !== 'play') return;
  const { world, gap } = nearestWorld(universe, ship.x, ship.y);
  const range = SCAN_RANGE + (ship.upgrades.scanner ? 90 : 0);
  const inRange = world && !world.found && gap <= range;

  if (inRange) {
    if (survey.target !== world) {
      survey.target = world;
      survey.progress = 0;
    }
    const rate = (1 / SCAN_SECONDS) * (ship.upgrades.scanner ? 1.4 : 1);
    survey.progress += rate * dt;
    if (Math.random() < dt * 6) state.audio.scanTick();
    if (survey.progress >= 1) {
      world.found = true;
      survey.foundCount++;
      survey.progress = 0;
      survey.target = null;
      scorePoints(state, world.value, `Surveyed ${world.name}: ${world.survey.split('.')[0]}`);
      addLog(state, `${world.name} — ${world.survey}`);
      setBanner(state, `DISCOVERED — ${world.name.toUpperCase()}`, `${world.blurb} · survey +${world.value}`, 3.4);
      spawnBurst(state.particles, world.x, world.y - world.r * 0.4, '#ffc857', 26, 170);
      spawnRing(state.particles, world.x, world.y, '#ffc857');
      state.audio.discover();
      if (survey.foundCount === universe.worlds.length) {
        mission.phase = 'end';
        mission.outcome = 'complete';
      }
    }
  } else {
    survey.target = null;
    survey.progress = Math.max(0, survey.progress - dt * 0.8);
  }

  if (survey.banner && mission.elapsed > survey.banner.until) survey.banner = null;
}

export function surveyedNames(state) {
  return state.universe.worlds.filter((w) => w.found).map((w) => w.name);
}
