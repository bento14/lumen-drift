// Lumen Drift v4 — one survey run, start to debrief.
// One job: phases, the mission clock, and how a run ends.

import { MISSION_SECONDS, RANKS } from './config.js';

export function createMission() {
  return {
    phase: 'title', // title | play | pause | end
    elapsed: 0,
    timeLeft: MISSION_SECONDS,
    outcome: null, // complete | time | hull | fuel | flare
    endAt: 0,
  };
}

export function startRun(state) {
  state.mission.phase = 'play';
  state.mission.elapsed = 0;
  state.mission.timeLeft = MISSION_SECONDS;
  state.mission.outcome = null;
}

export function stepMission(state, dt) {
  const m = state.mission;
  if (m.phase !== 'play') return;
  m.elapsed += dt;
  m.timeLeft = Math.max(0, MISSION_SECONDS - m.elapsed);
  if (m.timeLeft <= 0) {
    m.phase = 'end';
    m.outcome = 'time';
    m.endAt = m.elapsed;
  }
}

export function rankFor(score) {
  for (const r of RANKS) if (score >= r.min) return r;
  return RANKS[RANKS.length - 1];
}

export function outcomeLine(outcome) {
  switch (outcome) {
    case 'complete': return 'SURVEY COMPLETE — ALL SEVEN WORLDS CHARTED';
    case 'time': return 'MISSION WINDOW CLOSED';
    case 'hull': return 'HULL FAILURE — THE LUMEN IS LOST';
    case 'fuel': return 'ADRIFT — TANK DRY, DRIFT SPENT';
    case 'flare': return 'CAUGHT IN THE FLARE';
    default: return 'RUN OVER';
  }
}

export function finalScore(state) {
  // survey.score already banks every survey, ore, salvage and upgrade point
  // as it happens; the debrief only adds what is left in the tanks.
  const { ship, survey } = state;
  const fuelBonus = Math.round(ship.fuel * 0.5);
  const hullBonus = Math.round(ship.hull * 0.3);
  return {
    survey: survey.score,
    fuelBonus,
    hullBonus,
    total: survey.score + fuelBonus + hullBonus,
  };
}
