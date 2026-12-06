// Lumen Drift v4 — the survey ship Lumen.
// One job: thrust, drift, fuel and hull. Nothing else decides those numbers.

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, maxFuel: 100,
    hull: 100, maxHull: 100,
    ore: 0, salvage: 0,
    upgrades: { tank: 0, scanner: 0, plating: 0 },
    thrusting: false, boosting: false,
    trail: 0, // frames since thrust, for the engine glow
  };
}

const THRUST = 250;
const BOOST_MULT = 1.9;
const DRAG = 0.55; // per second of velocity kept
const TURN = 3.4; // radians per second
const FUEL_BURN = 2.4; // per second of thrust
const BOOST_BURN = 5.2; // extra per second while boosting

export function stepShip(ship, keys, dt) {
  ship.thrusting = false;
  ship.boosting = false;
  if (keys.left) ship.angle -= TURN * dt;
  if (keys.right) ship.angle += TURN * dt;

  const wantThrust = keys.thrust && ship.fuel > 0;
  if (wantThrust) {
    ship.thrusting = true;
    ship.boosting = keys.boost && ship.fuel > 1;
    const power = THRUST * (ship.boosting ? BOOST_MULT : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - (FUEL_BURN + (ship.boosting ? BOOST_BURN : 0)) * dt);
    ship.trail = 0;
  } else {
    ship.trail += dt;
  }

  // Drift: velocity decays slowly, so the ship keeps gliding after thrust.
  const keep = Math.pow(DRAG, dt);
  ship.vx *= keep;
  ship.vy *= keep;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = ship.boosting ? 420 : 260;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return speed;
}

export function clampToWorld(ship, w, h) {
  const m = 30;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > w - m) { ship.x = w - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > h - m) { ship.y = h - m; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

export function damageHull(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
  return ship.hull;
}

export function addFuel(ship, amount) {
  ship.fuel = Math.min(ship.maxFuel, ship.fuel + amount);
}

export function addOre(ship, amount) {
  ship.ore += amount;
}
