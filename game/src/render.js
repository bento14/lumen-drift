// Drawing only: the mission's state and the current screen in, pixels out.
// The camera follows the ship across the Verge; the HUD, the ship's log and
// the minimap are drawn in screen space on top.
import { FONT, PALETTE, SHIP, STAR, VIEW, WORLD } from './config.js';
import { surveyedCount } from './survey.js';
import { shipSpeed } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOG_PANEL = { x: 960, y: 70, width: 304, height: 250 };
const MAP_BOX = { x: 1024, y: 536, width: 240, height: 168 };
const LIST_BOX = { x: 16, y: 70, width: 228, height: 218 };
const BAR_HEIGHT = 54;

/** Clamp `v` between `low` and `high`. */
function clamp(v, low, high) {
  return Math.min(high, Math.max(low, v));
}

/** Wrap `v` into [0, size): for the parallax starfield. */
function wrap(v, size) {
  return ((v % size) + size) % size;
}

/** A mm:ss reading for the mission clock. */
function clockText(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };
  const fonts = new Map();
  let titleAngle = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Where the camera should sit for this screen; eased toward each frame. */
  function updateCamera(mission, screen, dt) {
    let targetX = camera.x;
    let targetY = camera.y;
    if (screen === SCREEN_TITLE) {
      titleAngle += dt * 0.05;
      targetX = STAR.x + Math.cos(titleAngle) * 900;
      targetY = STAR.y + Math.sin(titleAngle) * 620;
    } else {
      targetX = mission.ship.x;
      targetY = mission.ship.y;
    }
    const ease = 1 - Math.pow(0.001, dt);
    camera.x += (targetX - camera.x) * ease;
    camera.y += (targetY - camera.y) * ease;
  }

  function drawStars(mission) {
    const layers = mission.universe.starLayers;
    const pars = [0.12, 0.25, 0.45];
    const alphas = [0.5, 0.7, 1];
    for (let layer = 0; layer < 3; layer += 1) {
      context.fillStyle = '#ffffff';
      for (const star of layers[layer]) {
        const sx = wrap(star.x - camera.x * pars[layer], VIEW.width);
        const sy = wrap(star.y - camera.y * pars[layer], VIEW.height);
        context.globalAlpha = alphas[layer] * (0.75 + 0.25 * Math.sin(star.twinkle + mission.elapsed * 2));
        context.fillRect(sx, sy, star.r, star.r);
      }
    }
    context.globalAlpha = 1;
  }

  function drawNebulae(mission) {
    for (const nebula of mission.universe.nebulae) {
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
  }

  function drawSun() {
    const glow = context.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    context.fillStyle = glow;
    context.fillRect(STAR.x - STAR.radius * 3.2, STAR.y - STAR.radius * 3.2, STAR.radius * 6.4, STAR.radius * 6.4);
    const core = context.createRadialGradient(STAR.x - 30, STAR.y - 30, 10, STAR.x, STAR.y, STAR.radius);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, '#ffb84d');
    core.addColorStop(1, '#e86a2a');
    context.fillStyle = core;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    text(STAR.name, STAR.x, STAR.y + STAR.radius + 26, 15, PALETTE.muted, 'center');
  }

  function drawPlanet(planet) {
    const sunDx = STAR.x - planet.x;
    const sunDy = STAR.y - planet.y;
    const sunDistance = Math.hypot(sunDx, sunDy) || 1;
    const lightX = planet.x + (sunDx / sunDistance) * planet.radius * 0.35;
    const lightY = planet.y + (sunDy / sunDistance) * planet.radius * 0.35;
    // A soft atmosphere halo first, then the lit body.
    const halo = context.createRadialGradient(planet.x, planet.y, planet.radius * 0.9, planet.x, planet.y, planet.radius * 1.35);
    halo.addColorStop(0, planet.atmo + '55');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius * 1.35, 0, Math.PI * 2);
    context.fill();
    const body = context.createRadialGradient(lightX, lightY, planet.radius * 0.1, planet.x, planet.y, planet.radius);
    body.addColorStop(0, planet.color);
    body.addColorStop(1, planet.dark);
    context.fillStyle = body;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = planet.dark;
    for (const blotch of planet.blotches) {
      context.globalAlpha = 0.55;
      context.beginPath();
      context.arc(planet.x + blotch.x, planet.y + blotch.y, blotch.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (planet.ring) {
      context.save();
      context.translate(planet.x, planet.y);
      context.rotate(-0.42);
      context.strokeStyle = 'rgba(220, 200, 255, 0.75)';
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(220, 200, 255, 0.35)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(0, 0, planet.radius * 1.95, planet.radius * 0.5, 0, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
    // The name rides under the world; surveyed worlds get a check.
    text(planet.name, planet.x, planet.y + planet.radius + 24, 15, planet.surveyed ? PALETTE.green : PALETTE.text, 'center');
    if (planet.surveyed) {
      text('✓ SURVEYED', planet.x, planet.y + planet.radius + 44, 11, PALETTE.green, 'center');
    }
  }

  function drawRock(rock) {
    context.save();
    context.translate(rock.x, rock.y);
    context.rotate(rock.heading);
    context.fillStyle = '#6d7688';
    context.beginPath();
    for (let index = 0; index < rock.corners.length; index += 1) {
      const angle = (index / rock.corners.length) * Math.PI * 2;
      const radius = rock.radius * rock.corners[index];
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.strokeStyle = '#3a4152';
    context.lineWidth = 2;
    context.stroke();
    context.restore();
  }

  function drawOre(mission, ore) {
    if (ore.taken) return;
    const pulse = 0.7 + 0.3 * Math.sin(mission.elapsed * 3 + ore.phase);
    const color = ore.kind === 'gold' ? '#f2c94c' : '#5fd4e8';
    context.save();
    context.translate(ore.x, ore.y);
    context.rotate(Math.PI / 4);
    context.globalAlpha = pulse;
    context.fillStyle = color;
    context.fillRect(-5, -5, 10, 10);
    context.globalAlpha = 1;
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.strokeRect(-9, -9, 18, 18);
    context.restore();
  }

  function drawWreck(mission, wreck) {
    if (wreck.salvaged) return;
    const blink = 0.5 + 0.5 * Math.sin(mission.elapsed * 2 + wreck.x);
    context.save();
    context.translate(wreck.x, wreck.y);
    context.rotate(0.5);
    context.fillStyle = '#8a93a8';
    context.fillRect(-22, -7, 44, 14);
    context.fillStyle = '#5a6274';
    context.fillRect(-12, -13, 24, 6);
    context.fillStyle = '#2a3040';
    context.fillRect(10, -4, 12, 8);
    context.restore();
    context.globalAlpha = 0.4 + 0.6 * blink;
    context.fillStyle = PALETTE.orange;
    context.beginPath();
    context.arc(wreck.x, wreck.y - 22, 3.5, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    text(wreck.name, wreck.x, wreck.y + 34, 13, PALETTE.muted, 'center');
  }

  function drawStation(mission, station) {
    const blink = 0.5 + 0.5 * Math.sin(mission.elapsed * 2.5 + station.blink);
    context.save();
    context.translate(station.x, station.y);
    context.strokeStyle = PALETTE.cyan;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, 34, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#1a2440';
    context.beginPath();
    context.arc(0, 0, 26, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.ship;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-40, 0);
    context.lineTo(40, 0);
    context.stroke();
    context.beginPath();
    context.moveTo(0, -40);
    context.lineTo(0, 40);
    context.stroke();
    context.restore();
    context.globalAlpha = 0.5 + 0.5 * blink;
    context.fillStyle = PALETTE.green;
    context.beginPath();
    context.arc(station.x + 30, station.y - 30, 3.5, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    text(station.name, station.x, station.y + 58, 14, PALETTE.text, 'center');
    text('DOCK: slow + close to refuel', station.x, station.y + 78, 11, PALETTE.muted, 'center');
  }

  function drawShip(mission) {
    const ship = mission.ship;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    // Exhaust flame, flickering with the burn.
    if (ship.thrusting) {
      const flame = 16 + ship.flame * 14;
      const flameGrad = context.createLinearGradient(-12, 0, -12 - flame, 0);
      flameGrad.addColorStop(0, ship.boosting ? '#ffb84d' : '#5fd4e8');
      flameGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = flameGrad;
      context.beginPath();
      context.moveTo(-12, -6);
      context.lineTo(-12 - flame, 0);
      context.lineTo(-12, 6);
      context.closePath();
      context.fill();
    }
    // The Lumen: a dart hull with swept wings and a cyan spine.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-10, -7);
    context.lineTo(-16, -14);
    context.lineTo(-12, -4);
    context.lineTo(-16, 0);
    context.lineTo(-12, 4);
    context.lineTo(-16, 14);
    context.lineTo(-10, 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipAccent;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-8, -3.5);
    context.lineTo(-8, 3.5);
    context.closePath();
    context.fill();
    context.fillStyle = '#0a0e22';
    context.beginPath();
    context.arc(6, 0, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Scan ring while the scanner is working.
    if (mission.scan.planet !== null) {
      const planet = mission.scan.planet;
      context.strokeStyle = 'rgba(95, 212, 232, 0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 12, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 12, -Math.PI / 2, -Math.PI / 2 + mission.scan.progress * Math.PI * 2);
      context.stroke();
    }
    // Waypoint course line.
    if (mission.waypoint !== null) {
      context.setLineDash([8, 8]);
      context.strokeStyle = 'rgba(242, 201, 76, 0.7)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(mission.waypoint.x, mission.waypoint.y);
      context.stroke();
      context.setLineDash([]);
      context.strokeStyle = PALETTE.gold;
      context.beginPath();
      context.arc(mission.waypoint.x, mission.waypoint.y, 8, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawParticles(mission) {
    for (const particle of mission.particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    context.globalAlpha = 1;
  }

  function drawWorld(mission) {
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    const shakeX = mission.shake > 0 ? (Math.random() - 0.5) * mission.shake * 18 : 0;
    const shakeY = mission.shake > 0 ? (Math.random() - 0.5) * mission.shake * 18 : 0;
    context.translate(-camera.x + VIEW.width / 2 + shakeX, -camera.y + VIEW.height / 2 + shakeY);
    drawNebulae(mission);
    drawSun();
    for (const planet of mission.universe.planets) drawPlanet(planet);
    for (const rock of mission.universe.asteroids) drawRock(rock);
    for (const ore of mission.universe.ores) drawOre(mission, ore);
    for (const wreck of mission.universe.wrecks) drawWreck(mission, wreck);
    for (const station of mission.universe.stations) drawStation(mission, station);
    drawShip(mission);
    drawParticles(mission);
    context.restore();
  }

  /** Split `value` into lines that fit `width` pixels at the current font. */
  function wrapLines(value, width) {
    const words = value.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (context.measureText(test).width > width && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawBar(value, max, x, y, width, height, color, label) {
    context.fillStyle = 'rgba(255, 255, 255, 0.12)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * clamp(value / max, 0, 1), height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, height);
    text(label, x, y - 6, 11, PALETTE.muted);
  }

  function drawHud(mission, screen, best) {
    // Top bar.
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, VIEW.width, BAR_HEIGHT);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, BAR_HEIGHT);
    context.lineTo(VIEW.width, BAR_HEIGHT);
    context.stroke();
    text('LUMEN DRIFT', 16, 32, 20, PALETTE.text);
    text('Survey of the Halcyon Verge', 170, 32, 13, PALETTE.muted);
    text(`SCORE ${mission.score}`, 430, 32, 17, PALETTE.gold);
    text(`ORE ${mission.ore}`, 560, 32, 15, PALETTE.text);
    text(`SALVAGE ${mission.salvage}`, 640, 32, 15, PALETTE.text);
    text(`WORLDS ${surveyedCount(mission)}/7`, 770, 32, 15, PALETTE.text);
    text(`TIME ${clockText(mission.clock)}`, 900, 32, 17, mission.clock < 60 ? PALETTE.red : PALETTE.text);
    drawBar(mission.fuel, 100, 1010, 26, 110, 10, PALETTE.fuel, 'FUEL');
    drawBar(mission.hull, 100, 1140, 26, 110, 10, PALETTE.hull, 'HULL');
    if (mission.docked !== null) {
      text(`DOCKED — ${mission.docked.name} · refuelling`, VIEW.width / 2, 92, 14, PALETTE.green, 'center');
    }
    if (mission.fuel <= 0 && screen === SCREEN_PLAY) {
      text('OUT OF FUEL — drifting', VIEW.width / 2, 116, 14, PALETTE.red, 'center');
    }
    // Survey checklist, left.
    context.fillStyle = PALETTE.panel;
    context.fillRect(LIST_BOX.x, LIST_BOX.y, LIST_BOX.width, LIST_BOX.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(LIST_BOX.x, LIST_BOX.y, LIST_BOX.width, LIST_BOX.height);
    text('SURVEY LIST — 7 WORLDS', LIST_BOX.x + 12, LIST_BOX.y + 22, 12, PALETTE.gold);
    mission.universe.planets.forEach((planet, index) => {
      const y = LIST_BOX.y + 46 + index * 24;
      text(planet.surveyed ? '✓' : '○', LIST_BOX.x + 12, y, 13, planet.surveyed ? PALETTE.green : PALETTE.muted);
      text(planet.name, LIST_BOX.x + 34, y, 13, planet.surveyed ? PALETTE.green : PALETTE.text);
      text(`+${planet.value}`, LIST_BOX.x + LIST_BOX.width - 14, y, 12, PALETTE.muted, 'right');
    });
    // Ship's log, right.
    context.fillStyle = PALETTE.panel;
    context.fillRect(LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.width, LOG_PANEL.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.width, LOG_PANEL.height);
    text("SHIP'S LOG", LOG_PANEL.x + 12, LOG_PANEL.y + 22, 12, PALETTE.gold);
    // Log lines wrap inside the panel; keep only what fits.
    const wrapped = [];
    for (const line of mission.log) wrapped.push(...wrapLines(line, LOG_PANEL.width - 24));
    const maxLogLines = Math.floor((LOG_PANEL.height - 40) / 18);
    const shown = wrapped.slice(Math.max(0, wrapped.length - maxLogLines));
    shown.forEach((line, index) => {
      text(line, LOG_PANEL.x + 12, LOG_PANEL.y + 46 + index * 18, 12, PALETTE.text);
    });
    // Scan progress, under the log.
    if (mission.scan.planet !== null) {
      const y = LOG_PANEL.y + LOG_PANEL.height + 18;
      text(`SCANNING ${mission.scan.planet.name}…`, LOG_PANEL.x + 12, y, 13, PALETTE.cyan);
      drawBar(mission.scan.progress, 1, LOG_PANEL.x + 12, y + 8, LOG_PANEL.width - 24, 8, PALETTE.cyan, '');
    }
    // Controls hint, bottom left.
    text('WASD / arrows thrust · Shift boost · E scan · click plot course · P pause', 16, VIEW.height - 16, 12, PALETTE.muted);
    drawMinimap(mission);
    // Discovery banner.
    if (mission.banner !== null) {
      const alpha = clamp(mission.banner.timer, 0, 1);
      context.globalAlpha = alpha;
      context.fillStyle = PALETTE.panel;
      const bw = 520;
      context.fillRect((VIEW.width - bw) / 2, 120, bw, 64);
      context.strokeStyle = PALETTE.gold;
      context.strokeRect((VIEW.width - bw) / 2, 120, bw, 64);
      text(mission.banner.title, VIEW.width / 2, 146, 20, PALETTE.gold, 'center');
      text(mission.banner.sub, VIEW.width / 2, 170, 13, PALETTE.text, 'center');
      context.globalAlpha = 1;
    }
    if (mission.flash > 0) {
      context.fillStyle = `rgba(242, 201, 76, ${mission.flash * 0.25})`;
      context.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(5, 7, 15, 0.6)';
      context.fillRect(0, 0, VIEW.width, VIEW.height);
      text('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10, 44, PALETTE.text, 'center');
      text('Press P or click to keep flying', VIEW.width / 2, VIEW.height / 2 + 30, 15, PALETTE.muted, 'center');
    }
    void best;
  }

  function drawMinimap(mission) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(MAP_BOX.x, MAP_BOX.y, MAP_BOX.width, MAP_BOX.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(MAP_BOX.x, MAP_BOX.y, MAP_BOX.width, MAP_BOX.height);
    text('CHART — THE HALCYON VERGE', MAP_BOX.x + 10, MAP_BOX.y + 18, 11, PALETTE.gold);
    const sx = MAP_BOX.width / WORLD.width;
    const sy = MAP_BOX.height / WORLD.height;
    const ox = MAP_BOX.x;
    const oy = MAP_BOX.y + 6;
    const dot = (x, y) => [ox + x * sx, oy + y * sy];
    context.fillStyle = '#ffb84d';
    let [px, py] = dot(STAR.x, STAR.y);
    context.beginPath();
    context.arc(px, py, 4, 0, Math.PI * 2);
    context.fill();
    for (const planet of mission.universe.planets) {
      [px, py] = dot(planet.x, planet.y);
      context.fillStyle = planet.surveyed ? PALETTE.green : planet.color;
      context.beginPath();
      context.arc(px, py, planet.surveyed ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.cyan;
    for (const station of mission.universe.stations) {
      [px, py] = dot(station.x, station.y);
      context.fillRect(px - 3, py - 3, 6, 6);
    }
    context.fillStyle = PALETTE.orange;
    for (const wreck of mission.universe.wrecks) {
      if (wreck.salvaged) continue;
      [px, py] = dot(wreck.x, wreck.y);
      context.fillRect(px - 2, py - 2, 4, 4);
    }
    [px, py] = dot(mission.ship.x, mission.ship.y);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(px, py, 3.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#ffffff';
    context.beginPath();
    context.arc(px, py, 6, 0, Math.PI * 2);
    context.stroke();
    // Camera frame on the chart.
    context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    const [cx, cy] = dot(camera.x, camera.y);
    context.strokeRect(cx - VIEW.width * sx / 2, cy - VIEW.height * sy / 2, VIEW.width * sx, VIEW.height * sy);
  }

  function drawTitle(mission, best) {
    drawStars(mission);
    context.fillStyle = 'rgba(5, 7, 15, 0.45)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('LUMEN DRIFT', VIEW.width / 2, 200, 64, PALETTE.text, 'center');
    text('SURVEY OF THE HALCYON VERGE', VIEW.width / 2, 244, 20, PALETTE.cyan, 'center');
    text('Pilot the survey ship Lumen across a living star system.', VIEW.width / 2, 300, 16, PALETTE.text, 'center');
    text('Scan seven worlds, gather ore from the belts, salvage three wrecks —', VIEW.width / 2, 326, 16, PALETTE.text, 'center');
    text('and mind your fuel against a six-minute mission window.', VIEW.width / 2, 352, 16, PALETTE.text, 'center');
    text('WASD / arrows — thrust and steer      Shift — boost      E — scan a world', VIEW.width / 2, 420, 15, PALETTE.muted, 'center');
    text('Click — plot a course      P — pause      Dock slow at a station to refuel', VIEW.width / 2, 446, 15, PALETTE.muted, 'center');
    text('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 520, 18, PALETTE.gold, 'center');
    if (best > 0) text(`Best survey score: ${best}`, VIEW.width / 2, 560, 14, PALETTE.muted, 'center');
    text('7 worlds · 46 ore crystals · 3 wrecks · 2 stations · 6:00 on the clock', VIEW.width / 2, 600, 13, PALETTE.dim, 'center');
  }

  function drawOver(mission, best) {
    context.fillStyle = 'rgba(5, 7, 15, 0.72)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('MISSION DEBRIEF', VIEW.width / 2, 170, 40, PALETTE.text, 'center');
    text(mission.endReason, VIEW.width / 2, 214, 16, PALETTE.muted, 'center');
    const score = mission.score + Math.round(mission.fuel);
    text(`SCORE ${score}`, VIEW.width / 2, 290, 32, PALETTE.gold, 'center');
    text(`Worlds surveyed ${surveyedCount(mission)} / 7      Ore ${mission.ore}      Salvage ${mission.salvage}      Fuel left ${Math.round(mission.fuel)}`, VIEW.width / 2, 336, 15, PALETTE.text, 'center');
    text(`Best score ${best}`, VIEW.width / 2, 372, 14, PALETTE.muted, 'center');
    text('PRESS ENTER OR CLICK TO FLY AGAIN', VIEW.width / 2, 450, 16, PALETTE.gold, 'center');
  }

  /** Paint one frame. `screen` is one of SCREEN_TITLE / PLAY / PAUSED / OVER. */
  function draw(mission, screen, best, dt) {
    resize();
    updateCamera(mission, screen, dt);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    drawStars(mission);
    context.restore();
    if (screen === SCREEN_TITLE) {
      drawWorld(mission);
      drawTitle(mission, best);
      return;
    }
    drawWorld(mission);
    drawHud(mission, screen, best);
    if (screen === SCREEN_OVER) drawOver(mission, best);
  }

  /** Centre the camera on the ship at once (screenshot scenes). */
  function snapCamera(mission) {
    camera.x = mission.ship.x;
    camera.y = mission.ship.y;
  }

  /** Convert a screen-pixel click into world coordinates. */
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - view.x) / view.scale - VIEW.width / 2 + camera.x;
    const y = (clientY - rect.top - view.y) / view.scale - VIEW.height / 2 + camera.y;
    return { x, y };
  }

  return { draw, snapCamera, screenToWorld };
}
