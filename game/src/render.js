// Lumen Drift — everything on screen.
// One renderer owns the camera, the letterboxed view, the world painting,
// and every HUD panel. It never touches simulation state; it only reads it.

import { FONT, PALETTE, SHIP, STAR, VIEW, WORLD } from './config.js';
import { surveyedCount } from './survey.js';
import { shipSpeed } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

// Parallax drift per star layer, and how bright each layer reads.
const LAYER_DRIFT = [0.12, 0.25, 0.45];
const LAYER_ALPHA = [0.5, 0.7, 1];

function clamp(value, low, high) {
  return Math.min(Math.max(value, low), high);
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: STAR.x, y: STAR.y };
  // The letterboxed view inside the canvas, in CSS pixels.
  const view = { scale: 1, ox: 0, oy: 0, w: VIEW.width, h: VIEW.height };
  // This frame's shake offset, applied at draw time without moving the camera.
  let shakeX = 0;
  let shakeY = 0;

  function resize() {
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.floor(cssW * ratio);
    const height = Math.floor(cssH * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    view.scale = Math.min(cssW / VIEW.width, cssH / VIEW.height);
    view.w = VIEW.width * view.scale;
    view.h = VIEW.height * view.scale;
    view.ox = (cssW - view.w) / 2;
    view.oy = (cssH - view.h) / 2;
  }

  // World point -> screen point, through the camera and the letterbox.
  function toScreen(wx, wy) {
    return {
      x: view.ox + (wx - camera.x + shakeX) * view.scale + view.w / 2,
      y: view.oy + (wy - camera.y + shakeY) * view.scale + view.h / 2,
    };
  }

  function onScreen(x, y, margin) {
    return (
      x > view.ox - margin && x < view.ox + view.w + margin &&
      y > view.oy - margin && y < view.oy + view.h + margin
    );
  }

  // Text helper. Coordinates are in the caller's space: screen pixels for
  // the world pass, view units (1280x720) for the HUD pass.
  function text(str, x, y, size, color, weight, align) {
    ctx.font = `${weight ? `${weight} ` : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function drawBackdrop() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
    ctx.fillStyle = PALETTE.deep;
    ctx.fillRect(view.ox, view.oy, view.w, view.h);
  }

  function drawStarfield(mission) {
    const layers = mission.universe.starLayers;
    for (let layer = 0; layer < layers.length; layer++) {
      const drift = LAYER_DRIFT[layer];
      const base = LAYER_ALPHA[layer];
      for (const star of layers[layer]) {
        let sx = (star.x - camera.x * drift) % VIEW.width;
        if (sx < 0) sx += VIEW.width;
        let sy = (star.y - camera.y * drift) % VIEW.height;
        if (sy < 0) sy += VIEW.height;
        const twinkle = 0.6 + 0.4 * Math.sin(mission.elapsed * 2 + star.phase);
        ctx.globalAlpha = base * twinkle;
        ctx.fillStyle = '#dfe9f5';
        ctx.beginPath();
        ctx.arc(view.ox + sx * view.scale, view.oy + sy * view.scale, Math.max(0.5, star.r * view.scale * 0.8), 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawNebulae(mission) {
    for (const cloud of mission.universe.nebulae) {
      const at = toScreen(cloud.x, cloud.y);
      const radius = cloud.radius * view.scale;
      if (!onScreen(at.x, at.y, radius)) continue;
      const glow = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
      glow.addColorStop(0, cloud.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius, 0, TAU);
      ctx.fill();
    }
  }

  function drawSun() {
    const at = toScreen(STAR.x, STAR.y);
    const radius = STAR.radius * view.scale;
    const glow = ctx.createRadialGradient(at.x, at.y, radius * 0.3, at.x, at.y, radius * 3);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius * 3, 0, TAU);
    ctx.fill();
    const body = ctx.createRadialGradient(at.x - radius * 0.3, at.y - radius * 0.3, radius * 0.1, at.x, at.y, radius);
    body.addColorStop(0, '#ffe9a8');
    body.addColorStop(0.6, '#f2a94c');
    body.addColorStop(1, '#d97b2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, TAU);
    ctx.fill();
    text(STAR.name, at.x, at.y + radius + 22, 15, PALETTE.gold, '600', 'center');
  }

  function drawPlanets(mission) {
    for (const planet of mission.universe.planets) {
      const at = toScreen(planet.x, planet.y);
      const radius = planet.radius * view.scale;
      if (!onScreen(at.x, at.y, radius * 2.2)) continue;
      // Atmosphere halo.
      const halo = ctx.createRadialGradient(at.x, at.y, radius * 0.8, at.x, at.y, radius * 1.35);
      halo.addColorStop(0, planet.atmo);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius * 1.35, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Lit body.
      ctx.fillStyle = planet.color;
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius, 0, TAU);
      ctx.fill();
      // Surface blotches.
      ctx.fillStyle = planet.dark;
      ctx.globalAlpha = 0.55;
      for (const blotch of planet.blotches) {
        ctx.beginPath();
        ctx.arc(at.x + blotch.dx * view.scale, at.y + blotch.dy * view.scale, Math.max(1, blotch.r * view.scale), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Night side shading on the far side from the sun.
      const shadeAngle = Math.atan2(planet.y - STAR.y, planet.x - STAR.x);
      ctx.save();
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius, 0, TAU);
      ctx.clip();
      const shade = ctx.createLinearGradient(
        at.x - Math.cos(shadeAngle) * radius, at.y - Math.sin(shadeAngle) * radius,
        at.x + Math.cos(shadeAngle) * radius, at.y + Math.sin(shadeAngle) * radius
      );
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,10,0.45)');
      ctx.fillStyle = shade;
      ctx.fillRect(at.x - radius, at.y - radius, radius * 2, radius * 2);
      ctx.restore();
      // Tilted double ring for the ringed giant.
      if (planet.ring) {
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.rotate(-0.42);
        ctx.strokeStyle = planet.atmo;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = Math.max(2, 5 * view.scale);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.55, radius * 0.42, 0, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = Math.max(1, 2.5 * view.scale);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 1.95, radius * 0.55, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      // Name, with a green check once surveyed.
      const label = planet.surveyed ? `✓ ${planet.name}` : planet.name;
      text(label, at.x, at.y + radius + 20, 14, planet.surveyed ? PALETTE.green : PALETTE.text, '600', 'center');
    }
  }

  function drawAsteroids(mission) {
    ctx.fillStyle = '#8a7f74';
    ctx.strokeStyle = '#5d564e';
    ctx.lineWidth = 1;
    for (const rock of mission.universe.asteroids) {
      const at = toScreen(rock.x, rock.y);
      const radius = rock.radius * view.scale;
      if (!onScreen(at.x, at.y, radius + 8)) continue;
      ctx.beginPath();
      for (let i = 0; i < rock.corners.length; i++) {
        const angle = rock.heading + (i / rock.corners.length) * TAU;
        const px = at.x + Math.cos(angle) * radius * rock.corners[i];
        const py = at.y + Math.sin(angle) * radius * rock.corners[i];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawOres(mission) {
    for (const ore of mission.universe.ores) {
      if (ore.taken) continue;
      const at = toScreen(ore.x, ore.y);
      if (!onScreen(at.x, at.y, 24)) continue;
      const pulse = 1 + 0.18 * Math.sin(mission.elapsed * 3 + ore.phase);
      const size = 7 * view.scale * pulse;
      const gold = ore.kind === 'gold';
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(Math.PI / 4 + mission.elapsed * 0.4);
      ctx.fillStyle = gold ? PALETTE.gold : PALETTE.cyan;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWrecks(mission) {
    for (const wreck of mission.universe.wrecks) {
      const at = toScreen(wreck.x, wreck.y);
      if (!onScreen(at.x, at.y, 60)) continue;
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(0.5);
      ctx.fillStyle = wreck.salvaged ? '#4a4f5e' : '#7d838f';
      ctx.beginPath();
      ctx.moveTo(-22 * view.scale, -6 * view.scale);
      ctx.lineTo(4 * view.scale, -10 * view.scale);
      ctx.lineTo(20 * view.scale, 0);
      ctx.lineTo(2 * view.scale, 9 * view.scale);
      ctx.lineTo(-18 * view.scale, 7 * view.scale);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3a3f4a';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      if (!wreck.salvaged) {
        const blink = 0.45 + 0.55 * Math.sin(mission.elapsed * 4 + wreck.x * 0.01);
        ctx.globalAlpha = blink;
        ctx.fillStyle = PALETTE.orange;
        ctx.beginPath();
        ctx.arc(at.x + 14 * view.scale, at.y - 12 * view.scale, 3.5 * view.scale, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      text(wreck.name, at.x, at.y + 30, 12, wreck.salvaged ? PALETTE.dim : PALETTE.muted, '', 'center');
    }
  }

  function drawStations(mission) {
    for (const station of mission.universe.stations) {
      const at = toScreen(station.x, station.y);
      if (!onScreen(at.x, at.y, 90)) continue;
      const radius = 34 * view.scale;
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius * 0.55, 0, TAU);
      ctx.stroke();
      // Cross spars.
      ctx.beginPath();
      ctx.moveTo(at.x - radius * 1.25, at.y);
      ctx.lineTo(at.x + radius * 1.25, at.y);
      ctx.moveTo(at.x, at.y - radius * 1.25);
      ctx.lineTo(at.x, at.y + radius * 1.25);
      ctx.stroke();
      // Blinking green dock light.
      const blink = 0.5 + 0.5 * Math.sin(mission.elapsed * 3 + station.phase);
      ctx.globalAlpha = blink;
      ctx.fillStyle = PALETTE.green;
      ctx.beginPath();
      ctx.arc(at.x, at.y - radius, 3.5 * view.scale, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      text(station.name, at.x, at.y - radius - 14, 13, PALETTE.text, '600', 'center');
      text('dock slow and close to refuel', at.x, at.y + radius + 18, 11, PALETTE.muted, '', 'center');
    }
  }

  function drawShip(mission) {
    const ship = mission.ship;
    const at = toScreen(ship.x, ship.y);
    const scale = view.scale;
    ctx.save();
    ctx.translate(at.x, at.y);
    // Blink while invulnerable after a hit.
    if (ship.invulnerable > 0 && Math.floor(mission.elapsed * 12) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }
    // Exhaust flame while thrusting, flickering with the flame value.
    if (ship.thrusting) {
      const length = (12 + 16 * Math.max(0, ship.flame)) * scale;
      const flicker = 0.8 + 0.2 * Math.sin(mission.elapsed * 42);
      ctx.fillStyle = ship.boosting ? PALETTE.orange : '#ffd76a';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(-10 * scale, -4.5 * scale);
      ctx.lineTo(-10 * scale - length * flicker, 0);
      ctx.lineTo(-10 * scale, 4.5 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = ship.invulnerable > 0 && Math.floor(mission.elapsed * 12) % 2 === 0 ? 0.35 : 1;
    }
    ctx.rotate(ship.angle);
    // Dart hull with swept wings.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(18 * scale, 0);
    ctx.lineTo(-10 * scale, -12 * scale);
    ctx.lineTo(-5 * scale, 0);
    ctx.lineTo(-10 * scale, 12 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.shipAccent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Cyan spine and dark cockpit.
    ctx.strokeStyle = PALETTE.shipAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8 * scale, 0);
    ctx.lineTo(14 * scale, 0);
    ctx.stroke();
    ctx.fillStyle = '#16233d';
    ctx.beginPath();
    ctx.arc(5 * scale, 0, 3.5 * scale, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawScanRing(mission) {
    const target = mission.scan.planet;
    if (!target) return;
    const at = toScreen(target.x, target.y);
    const radius = (target.radius + 30) * view.scale;
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, -Math.PI / 2, -Math.PI / 2 + mission.scan.progress * TAU);
    ctx.stroke();
  }

  function drawWaypoint(mission) {
    if (!mission.waypoint) return;
    const from = toScreen(mission.ship.x, mission.ship.y);
    const to = toScreen(mission.waypoint.x, mission.waypoint.y);
    ctx.save();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(to.x, to.y, 8, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(to.x - 12, to.y);
    ctx.lineTo(to.x + 12, to.y);
    ctx.moveTo(to.x, to.y - 12);
    ctx.lineTo(to.x, to.y + 12);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles(mission) {
    for (const particle of mission.particles) {
      const at = toScreen(particle.x, particle.y);
      ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = particle.color;
      const size = particle.size * view.scale;
      ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function drawWorld(mission) {
    // Shake is a render-time offset only; the camera itself never moves.
    if (mission.shake > 0) {
      shakeX = (Math.random() - 0.5) * mission.shake;
      shakeY = (Math.random() - 0.5) * mission.shake;
    } else {
      shakeX = 0;
      shakeY = 0;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.ox, view.oy, view.w, view.h);
    ctx.clip();
    drawStarfield(mission);
    drawNebulae(mission);
    drawSun();
    drawPlanets(mission);
    drawAsteroids(mission);
    drawOres(mission);
    drawWrecks(mission);
    drawStations(mission);
    drawScanRing(mission);
    drawWaypoint(mission);
    drawParticles(mission);
    drawShip(mission);
    ctx.restore();
    shakeX = 0;
    shakeY = 0;
  }

  // ---- HUD, title, and debrief: drawn in view units (1280x720) under a
  // transform applied by draw(), so they scale with the letterbox. ----

  function drawBar(x, y, w, h, fraction, color, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(fraction, 0, 1), h);
    text(label, x, y - 6, 11, PALETTE.muted, '600');
  }

  function wrapLines(lines, maxWidth, size) {
    ctx.font = `${size}px ${FONT}`;
    const wrapped = [];
    for (const line of lines) {
      const words = line.split(' ');
      let current = '';
      for (const word of words) {
        const trial = current ? `${current} ${word}` : word;
        if (ctx.measureText(trial).width > maxWidth && current) {
          wrapped.push(current);
          current = word;
        } else {
          current = trial;
        }
      }
      if (current) wrapped.push(current);
    }
    return wrapped;
  }

  function drawHud(mission, screen) {
    // Top bar.
    ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, 56);
    text('LUMEN DRIFT', 16, 30, 20, PALETTE.text, '700');
    text('Survey of the Halcyon Verge', 16, 48, 11, PALETTE.muted, '');
    const statY = 22;
    const statLabel = (label, value, x) => {
      text(label, x, statY, 11, PALETTE.muted, '600');
      text(String(value), x, statY + 20, 16, PALETTE.text, '700');
    };
    statLabel('SCORE', mission.score, 420);
    statLabel('ORE', mission.ore, 545);
    statLabel('SALVAGE', mission.salvage, 640);
    statLabel('WORLDS', `${surveyedCount(mission)} / 7`, 770);
    const lowTime = mission.clock < 60;
    text('TIME', 900, statY, 11, PALETTE.muted, '600');
    text(formatClock(mission.clock), 900, statY + 20, 16, lowTime ? PALETTE.red : PALETTE.text, '700');
    drawBar(1000, 30, 110, 8, mission.fuel / SHIP.fuelMax, PALETTE.fuel, 'FUEL');
    drawBar(1000, 48, 110, 8, mission.hull / SHIP.hullMax, PALETTE.hull, 'HULL');

    // Docked / out-of-fuel notices.
    if (mission.docked) {
      text(`DOCKED — refuelling at ${mission.docked.name}`, VIEW.width / 2, 78, 15, PALETTE.green, '700', 'center');
    } else if (mission.fuel <= 0 && screen === SCREEN_PLAY) {
      text('OUT OF FUEL — find a station or drift', VIEW.width / 2, 78, 15, PALETTE.red, '700', 'center');
    }

    // Survey checklist, left.
    panel(16, 70, 228, 218);
    text('SURVEY', 30, 94, 12, PALETTE.gold, '700');
    mission.universe.planets.forEach((planet, i) => {
      const y = 118 + i * 26;
      text(planet.surveyed ? '✓' : '○', 30, y, 14, planet.surveyed ? PALETTE.green : PALETTE.dim, '700');
      text(planet.name, 52, y, 13, planet.surveyed ? PALETTE.text : PALETTE.muted, '');
      text(`+${planet.value}`, 228, y, 13, PALETTE.gold, '600', 'right');
    });

    // Ship's log, right.
    panel(960, 70, 304, 250);
    text("SHIP'S LOG", 974, 94, 12, PALETTE.gold, '700');
    const logLines = wrapLines(mission.log, 276, 12);
    const lineHeight = 16;
    const maxLines = Math.floor((250 - 44) / lineHeight);
    const visible = logLines.slice(-maxLines);
    visible.forEach((line, i) => {
      text(line, 974, 114 + i * lineHeight, 12, PALETTE.muted, '');
    });

    // Scanning progress under the log.
    if (mission.scan.planet) {
      const scanY = 330;
      text(`Scanning ${mission.scan.planet.name}…`, 974, scanY, 13, PALETTE.gold, '600');
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(974, scanY + 8, 276, 6);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(974, scanY + 8, 276 * clamp(mission.scan.progress, 0, 1), 6);
    }

    // Controls hint along the bottom.
    text(
      'WASD / arrows — steer · Shift — boost · E — scan · Click — plot course · P — pause',
      VIEW.width / 2, VIEW.height - 12, 12, PALETTE.dim, '', 'center'
    );

    // Minimap, bottom right.
    const mapX = 1024;
    const mapY = 536;
    panel(mapX, mapY, 240, 168);
    text('CHART — THE HALCYON VERGE', mapX + 10, mapY + 18, 10, PALETTE.gold, '700');
    const mapW = 220;
    const mapH = 132;
    const mapOX = mapX + 10;
    const mapOY = mapY + 26;
    const toMap = (wx, wy) => ({
      x: mapOX + (wx / WORLD.width) * mapW,
      y: mapOY + (wy / WORLD.height) * mapH,
    });
    const sunAt = toMap(STAR.x, STAR.y);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(sunAt.x, sunAt.y, 4, 0, TAU);
    ctx.fill();
    for (const planet of mission.universe.planets) {
      const at = toMap(planet.x, planet.y);
      ctx.fillStyle = planet.surveyed ? PALETTE.green : planet.color;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 3, 0, TAU);
      ctx.fill();
    }
    for (const station of mission.universe.stations) {
      const at = toMap(station.x, station.y);
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillRect(at.x - 3, at.y - 3, 6, 6);
    }
    for (const wreck of mission.universe.wrecks) {
      if (wreck.salvaged) continue;
      const at = toMap(wreck.x, wreck.y);
      ctx.fillStyle = PALETTE.orange;
      ctx.fillRect(at.x - 2, at.y - 2, 4, 4);
    }
    const shipAt = toMap(mission.ship.x, mission.ship.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shipAt.x, shipAt.y, 3.5, 0, TAU);
    ctx.fill();
    // Camera frame, clamped so it never spills outside the chart.
    const frameX = clamp(mapOX + ((camera.x - VIEW.width / 2) / WORLD.width) * mapW, mapOX, mapOX + mapW - (VIEW.width / WORLD.width) * mapW);
    const frameY = clamp(mapOY + ((camera.y - VIEW.height / 2) / WORLD.height) * mapH, mapOY, mapOY + mapH - (VIEW.height / WORLD.height) * mapH);
    ctx.strokeStyle = 'rgba(232, 238, 252, 0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      frameX,
      frameY,
      (VIEW.width / WORLD.width) * mapW,
      (VIEW.height / WORLD.height) * mapH
    );

    // Discovery banner.
    if (mission.banner) {
      const bannerY = 96;
      ctx.fillStyle = 'rgba(10, 16, 34, 0.85)';
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.5;
      const bw = 460;
      const bx = (VIEW.width - bw) / 2;
      ctx.beginPath();
      ctx.roundRect(bx, bannerY, bw, 64, 8);
      ctx.fill();
      ctx.stroke();
      text(mission.banner.title, VIEW.width / 2, bannerY + 28, 20, PALETTE.gold, '700', 'center');
      text(mission.banner.sub, VIEW.width / 2, bannerY + 50, 13, PALETTE.text, '', 'center');
    }

    // Gold flash overlay.
    if (mission.flash > 0) {
      ctx.fillStyle = `rgba(242, 201, 76, ${(mission.flash * 0.3).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    // Pause veil.
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(5, 7, 15, 0.65)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      text('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10, 44, PALETTE.text, '700', 'center');
      text('Press P or click to keep flying', VIEW.width / 2, VIEW.height / 2 + 28, 16, PALETTE.muted, '', 'center');
    }
  }

  function drawTitle(mission, best) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    text('LUMEN DRIFT', cx, 190, 64, PALETTE.text, '800', 'center');
    text('SURVEY OF THE HALCYON VERGE', cx, 228, 18, PALETTE.gold, '600', 'center');
    text('Pilot the Lumen across a living star system.', cx, 300, 16, PALETTE.muted, '', 'center');
    text('Scan seven worlds, gather ore, salvage three wrecks — and mind your fuel.', cx, 326, 16, PALETTE.muted, '', 'center');
    text('You have six minutes on the clock. Make them count.', cx, 352, 16, PALETTE.muted, '', 'center');
    text('WASD / arrows — steer · Shift — boost · E — scan · Click — plot course', cx, 410, 14, PALETTE.text, '', 'center');
    const blink = 0.6 + 0.4 * Math.sin(mission.elapsed * 4);
    ctx.globalAlpha = blink;
    text('PRESS ENTER OR CLICK TO LAUNCH', cx, 470, 20, PALETTE.gold, '700', 'center');
    ctx.globalAlpha = 1;
    if (best > 0) {
      text(`BEST SCORE — ${best}`, cx, 510, 15, PALETTE.green, '600', 'center');
    }
    text('7 worlds · 46 ore crystals · 3 wrecks · 2 stations · 6:00 on the clock', cx, VIEW.height - 30, 13, PALETTE.dim, '', 'center');
  }

  function drawDebrief(mission, best) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    const final = mission.score + Math.round(mission.fuel);
    text('MISSION DEBRIEF', cx, 190, 40, PALETTE.text, '800', 'center');
    text(mission.endReason || 'The window has closed.', cx, 232, 16, PALETTE.gold, '', 'center');
    text(`FINAL SCORE — ${final}`, cx, 300, 28, PALETTE.gold, '700', 'center');
    text(
      `${surveyedCount(mission)} / 7 worlds surveyed · ${mission.ore} ore · ${mission.salvage} salvage · ${Math.round(mission.fuel)} fuel left`,
      cx, 340, 15, PALETTE.muted, '', 'center'
    );
    if (best > 0) {
      text(`BEST SCORE — ${best}`, cx, 376, 15, PALETTE.green, '600', 'center');
    }
    const blink = 0.6 + 0.4 * Math.sin(mission.elapsed * 4);
    ctx.globalAlpha = blink;
    text('PRESS ENTER OR CLICK TO FLY AGAIN', cx, 440, 18, PALETTE.gold, '700', 'center');
    ctx.globalAlpha = 1;
  }

  function draw(mission, screen, best, dt) {
    resize();
    if (!mission) return;
    // Ease the camera toward its target; on the title screen it drifts
    // in a slow ellipse around the sun instead of following the ship.
    let targetX = mission.ship.x;
    let targetY = mission.ship.y;
    if (screen === SCREEN_TITLE) {
      const drift = mission.elapsed * 0.08;
      targetX = STAR.x + Math.cos(drift) * 900;
      targetY = STAR.y + Math.sin(drift) * 620;
    }
    const ease = Math.min(1, (dt || 0) * 3);
    camera.x += (targetX - camera.x) * ease;
    camera.y += (targetY - camera.y) * ease;

    drawBackdrop();
    if (screen === SCREEN_TITLE) {
      drawWorld(mission);
      ctx.save();
      ctx.translate(view.ox, view.oy);
      ctx.scale(view.scale, view.scale);
      drawTitle(mission, best);
      ctx.restore();
      return;
    }
    drawWorld(mission);
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    drawHud(mission, screen);
    if (screen === SCREEN_OVER) {
      drawDebrief(mission, best);
    }
    ctx.restore();
  }

  function snapCamera(mission) {
    camera.x = mission.ship.x;
    camera.y = mission.ship.y;
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const vx = (px - view.ox) / view.scale;
    const vy = (py - view.oy) / view.scale;
    return {
      x: camera.x + vx - VIEW.width / 2,
      y: camera.y + vy - VIEW.height / 2,
    };
  }

  return { draw, snapCamera, screenToWorld };
}
