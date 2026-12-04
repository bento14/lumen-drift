// The screenshot scenes behind ?shot=start|cover|survey|end. Each one plays
// the real rules forward from a fresh run for a fixed number of steps, steered
// by a simple autopilot (turn toward the target world, thrust when lined up,
// hold the scanner in range, dodge the nearest rock), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STAR, STEP } from './config.js';
import { resetMission, stepMission } from './mission.js';
import { nearestWorld } from './survey.js';
import { shipSpeed } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** How far ahead the pilot watches for rocks, and how close the sun may get. */
const ROCK_LOOKAHEAD = 300;
const SUN_CLEARANCE = 620;

/** Turn `angle` into the shortest signed turn from `heading`. */
function angleDiff(angle, heading) {
  let diff = angle - heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** True when a rock sits ahead of the ship, inside the pilot's watch cone. */
function rockAhead(mission, range) {
  const ship = mission.ship;
  for (const rock of mission.universe.asteroids) {
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < range && Math.abs(angleDiff(Math.atan2(dy, dx), ship.angle)) < 0.8) return rock;
  }
  return null;
}

/** Steer toward `target` and thrust when the nose is close to the bearing. */
function steerToward(mission, target) {
  const ship = mission.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const wanted = Math.atan2(dy, dx);
  const diff = angleDiff(wanted, ship.angle);
  const distance = Math.hypot(dx, dy);
  const control = { turn: 0, thrust: false, boost: false, scan: false };
  // Solmar is a wall of fire: curve around it instead of through it.
  const sunDx = ship.x - STAR.x;
  const sunDy = ship.y - STAR.y;
  const sunDistance = Math.hypot(sunDx, sunDy);
  if (sunDistance < SUN_CLEARANCE) {
    const away = Math.atan2(sunDy, sunDx);
    const awayDiff = angleDiff(away, ship.angle);
    control.turn = awayDiff > 0 ? 1 : -1;
    control.thrust = Math.abs(awayDiff) < 1.2;
    return control;
  }
  if (diff > 0.12) control.turn = 1;
  else if (diff < -0.12) control.turn = -1;
  if (Math.abs(diff) < 0.6 && distance > 60) {
    control.thrust = true;
    control.boost = distance > 900 && Math.abs(diff) < 0.2 && rockAhead(mission, ROCK_LOOKAHEAD) === null;
  }
  // The nearest rock ahead is a reason to swerve early, not to brake late:
  // turn away, and cut the burn when it is close so the ship pivots instead
  // of ploughing on into it.
  const rock = rockAhead(mission, ROCK_LOOKAHEAD);
  if (rock !== null) {
    const rockDistance = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    const rockDiff = angleDiff(Math.atan2(rock.y - ship.y, rock.x - ship.x), ship.angle);
    control.turn = rockDiff > 0 ? -1 : 1;
    control.thrust = rockDistance > 150;
  }
  return control;
}

/** Turn to face against the velocity and burn: how a ship slows down. */
function brakeControl(mission) {
  const ship = mission.ship;
  const retro = Math.atan2(-ship.vy, -ship.vx);
  const diff = angleDiff(retro, ship.angle);
  const control = { turn: 0, thrust: false, boost: false, scan: false };
  if (diff > 0.12) control.turn = 1;
  else if (diff < -0.12) control.turn = -1;
  control.thrust = Math.abs(diff) < 0.6;
  return control;
}

/**
 * Fly at `target` but arrive slow: full speed far away, braking inside
 * `brakeRange`, gentle thrust only when nearly still. Without this the ship
 * overshoots stations and ploughs into the worlds it means to scan.
 */
function approachControl(mission, target, brakeRange, arriveSpeed) {
  const ship = mission.ship;
  const distance = Math.hypot(target.x - ship.x, target.y - ship.y);
  const speed = shipSpeed(ship);
  if (distance < brakeRange && speed > arriveSpeed) return brakeControl(mission);
  const control = steerToward(mission, target);
  if (distance < brakeRange) {
    control.boost = false;
    control.thrust = control.thrust && speed < arriveSpeed * 1.6;
  }
  return control;
}

/** The nearest station, for a thirsty ship. */
function nearestStation(mission) {
  const ship = mission.ship;
  let best = mission.universe.stations[0];
  let bestDistance = Infinity;
  for (const station of mission.universe.stations) {
    const distance = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = station;
    }
  }
  return { station: best, distance: bestDistance };
}

/** Play `steps` fixed steps with the autopilot steering at `target`. */
function flyTo(mission, target, steps, scanNear) {
  for (let index = 0; index < steps; index += 1) {
    const distance = Math.hypot(target.x - mission.ship.x, target.y - mission.ship.y);
    const control = approachControl(mission, target, 420, 70);
    // In scan range of a world, hold the scanner instead of flying on.
    if (scanNear && distance < 320) control.scan = true;
    stepMission(mission, control, STEP, null);
    if (mission.over) break;
  }
}

/**
 * Stage one named scene on a fresh run. Returns { screen, best } for the
 * renderer. `cover` flies to the first world and scans it mid-flight;
 * `survey` finishes a scan beside the ringed giant; `end` plays a full
 * run out to its debrief.
 */
export function stageShot(name, mission) {
  resetMission(mission);
  const planets = mission.universe.planets;
  if (name === 'start') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'cover') {
    const first = planets[0];
    flyTo(mission, { x: first.x - first.radius - 130, y: first.y - 60 }, 60 * 14, true);
    mission.waypoint = { x: planets[3].x, y: planets[3].y };
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'survey') {
    const giant = planets[3];
    flyTo(mission, { x: giant.x - giant.radius - 140, y: giant.y - 40 }, 60 * 26, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // A long run: survey the first two worlds, gather ore on the way, then
    // run the clock down to the debrief.
    flyTo(mission, { x: planets[0].x - planets[0].radius - 130, y: planets[0].y - 60 }, 60 * 14, true);
    flyTo(mission, { x: planets[1].x - planets[1].radius - 140, y: planets[1].y - 40 }, 60 * 22, true);
    const station = nearestStation(mission).station;
    flyTo(mission, station, 60 * 10, false);
    mission.clock = 0.05;
    stepMission(mission, { turn: 0, thrust: false, boost: false, scan: false }, STEP, null);
    return { screen: SCREEN_OVER, best: mission.score + Math.round(mission.fuel) };
  }
  // Unknown scene name: the title screen.
  return { screen: SCREEN_TITLE, best: 0 };
}

export { nearestWorld };
