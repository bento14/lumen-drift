import { FONT, PALETTE, SHIP, STAR, VIEW, WORLD } from './config.js';
import { surveyedCount } from './survey.js';
import { shipSpeed } from './ship.js';

// Draws everything: the system, the ship, and every screen around them.
// The renderer owns the canvas, the letterbox and the camera, and nothing
// else. The mission object stays the single source of truth for the game.

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

// Parallax: how fast each star layer drifts against the camera, and how
// bright each layer is.
const LAYER_DRIFT = [0.12, 0.25, 0.45];
const LAYER_ALPHA = [0.5, 0.7, 1];

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const cam = { x: STAR.x, y: STAR.y };
  let scale = 1;
  let offX = 0;
  let offY = 0;
  let cssW = VIEW.width;
  let cssH = VIEW.height;
  let dpr = 1;
  let time = 0;

  function resize() {
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    scale = Math.min(cssW / VIEW.width, cssH / VIEW.height);
    offX = (cssW - VIEW.width * scale) / 2;
    offY = (cssH - VIEW.height * scale) / 2;
  }

  // World coordinates through the letterbox, in device pixels.
  function applyWorldTransform(shakeX, shakeY) {
    ctx.setTransform(
      dpr * scale,
      0,
      0,
      dpr * scale,
      dpr * (offX + (VIEW.width / 2 - cam.x + shakeX) * scale),
      dpr * (offY + (VIEW.height / 2 - cam.y + shakeY) * scale),
    );
  }

  // Plain view coordinates (1280 by 720) through the letterbox.
  function applyViewTransform() {
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
  }

  // Device pixels, for full-screen fills.
  function applyScreenTransform() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function text(str, x, y, size, color, align = 'left', weight = 'normal') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function wrapLine(str, maxWidth) {
    const words = String(str).split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawStars(mission) {
    applyViewTransform();
    mission.universe.starLayers.forEach((layer, index) => {
      const drift = LAYER_DRIFT[index];
      const alpha = LAYER_ALPHA[index];
      for (const star of layer) {
        const sx = (((star.x - cam.x * drift) % VIEW.width) + VIEW.width) % VIEW.width;
        const sy = (((star.y - cam.y * drift) % VIEW.height) + VIEW.height) % VIEW.height;
        const twinkle = 0.55 + 0.45 * Math.sin(time * 2 + star.twinkle);
        ctx.globalAlpha = alpha * twinkle;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, star.r, 0, TAU);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  function drawNebulae(mission) {
    for (const cloud of mission.universe.nebulae) {
      const glow = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r);
      glow.addColorStop(0, cloud.color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.r, 0, TAU);
      ctx.fill();
    }
  }

  function drawSun() {
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3);
    glow.addColorStop(0, hexToRgba(PALETTE.orange, 0.5));
    glow.addColorStop(0.4, hexToRgba(PALETTE.gold, 0.18));
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * 3, 0, TAU);
    ctx.fill();
    const body = ctx.createRadialGradient(
      STAR.x - STAR.radius * 0.25,
      STAR.y - STAR.radius * 0.25,
      STAR.radius * 0.1,
      STAR.x,
      STAR.y,
      STAR.radius,
    );
    body.addColorStop(0, '#ffe9a8');
    body.addColorStop(0.55, PALETTE.gold);
    body.addColorStop(1, PALETTE.orange);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius, 0, TAU);
    ctx.fill();
    text(STAR.name, STAR.x, STAR.y + STAR.radius + 20, 13, PALETTE.gold, 'center');
  }

  function drawPlanet(world) {
    const halo = ctx.createRadialGradient(world.x, world.y, world.radius * 0.8, world.x, world.y, world.radius * 2.1);
    halo.addColorStop(0, hexToRgba(world.atmo, 0.28));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.radius * 2.1, 0, TAU);
    ctx.fill();

    ctx.fillStyle = world.color;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.radius, 0, TAU);
    ctx.fill();

    // Shade the far side from the sun so the disc reads as a sphere.
    ctx.save();
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.radius, 0, TAU);
    ctx.clip();
    const shade = ctx.createRadialGradient(
      world.x + (STAR.x - world.x) * 0.02,
      world.y + (STAR.y - world.y) * 0.02,
      world.radius * 0.2,
      world.x,
      world.y,
      world.radius * 1.25,
    );
    shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, hexToRgba(world.dark, 0.55));
    ctx.fillStyle = shade;
    ctx.fillRect(world.x - world.radius, world.y - world.radius, world.radius * 2, world.radius * 2);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = world.dark;
    for (const blotch of world.blotches) {
      ctx.beginPath();
      ctx.arc(world.x + blotch.x, world.y + blotch.y, blotch.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    if (world.ring) {
      ctx.save();
      ctx.translate(world.x, world.y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = hexToRgba(world.atmo, 0.85);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, world.radius * 1.65, world.radius * 0.42, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(world.atmo, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, world.radius * 1.95, world.radius * 0.52, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    const label = world.surveyed ? `✓ ${world.name}` : world.name;
    const labelColor = world.surveyed ? PALETTE.green : PALETTE.muted;
    text(label, world.x, world.y + world.radius + 18, 12, labelColor, 'center');
  }

  function drawAsteroid(rock) {
    ctx.beginPath();
    const n = rock.corners.length;
    for (let i = 0; i < n; i++) {
      const ang = rock.heading + (i / n) * TAU;
      const px = rock.x + Math.cos(ang) * rock.radius * rock.corners[i];
      const py = rock.y + Math.sin(ang) * rock.radius * rock.corners[i];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#7d7468';
    ctx.fill();
    ctx.strokeStyle = '#57503f';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawOre(crystal) {
    if (crystal.taken) return;
    const pulse = 1 + 0.16 * Math.sin(time * 3 + crystal.phase);
    const size = 7 * pulse;
    const spin = time * 0.8 + crystal.phase;
    const color = crystal.kind === 'gold' ? PALETTE.gold : PALETTE.cyan;
    ctx.save();
    ctx.translate(crystal.x, crystal.y);
    ctx.rotate(spin);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.7, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.7, 0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawWreck(wreck) {
    ctx.save();
    ctx.translate(wreck.x, wreck.y);
    ctx.fillStyle = '#8d929c';
    ctx.rotate(-0.5);
    ctx.fillRect(-26, -6, 34, 12);
    ctx.restore();
    ctx.save();
    ctx.translate(wreck.x, wreck.y);
    ctx.fillStyle = '#6d727c';
    ctx.rotate(0.45);
    ctx.fillRect(-4, -5, 26, 10);
    ctx.restore();
    const blink = 0.25 + 0.75 * Math.abs(Math.sin(time * 2.4 + wreck.x * 0.01));
    ctx.globalAlpha = wreck.salvaged ? 0.15 : blink;
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.arc(wreck.x, wreck.y - 12, 4, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    text(wreck.name, wreck.x, wreck.y + 30, 11, wreck.salvaged ? PALETTE.dim : PALETTE.muted, 'center');
  }

  function drawStation(station, mission) {
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(station.x, station.y, 26, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(station.x, station.y, 17, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(station.x - 32, station.y);
    ctx.lineTo(station.x + 32, station.y);
    ctx.moveTo(station.x, station.y - 32);
    ctx.lineTo(station.x, station.y + 32);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(station.x, station.y, 4, 0, TAU);
    ctx.fill();
    const blink = 0.3 + 0.7 * Math.abs(Math.sin(time * 2 + station.blink));
    ctx.globalAlpha = blink;
    ctx.fillStyle = PALETTE.green;
    ctx.beginPath();
    ctx.arc(station.x + 20, station.y - 20, 3.5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    text(station.name, station.x, station.y + 46, 12, PALETTE.text, 'center');
    text('dock slow and close to refuel', station.x, station.y + 62, 10, PALETTE.dim, 'center');
    void mission;
  }

  function drawShip(mission) {
    const ship = mission.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.invulnerable > 0) ctx.globalAlpha = 0.45 + 0.4 * Math.sin(time * 18);
    if (ship.thrusting) {
      const speed = shipSpeed(ship);
      const flameLen = 14 + ship.flame * 16 + Math.random() * 6 + (speed / SHIP.maxSpeed) * 8;
      ctx.fillStyle = ship.boosting ? PALETTE.orange : PALETTE.cyan;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(-11, -5);
      ctx.lineTo(-11 - flameLen, 0);
      ctx.lineTo(-11, 5);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = '#5d6c8c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, 9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.shipAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, 0);
    ctx.stroke();
    ctx.fillStyle = '#101828';
    ctx.beginPath();
    ctx.arc(5, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawScanRing(mission) {
    const target = mission.scan.planet;
    if (!target) return;
    ctx.strokeStyle = hexToRgba(PALETTE.gold, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 24, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 24, -Math.PI / 2, -Math.PI / 2 + mission.scan.progress * TAU);
    ctx.stroke();
  }

  function drawWaypoint(mission) {
    const point = mission.waypoint;
    if (!point) return;
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = hexToRgba(PALETTE.gold, 0.8);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mission.ship.x, mission.ship.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.restore();
  }

  function drawParticles(mission) {
    for (const mote of mission.particles) {
      ctx.globalAlpha = Math.max(0, mote.life / mote.maxLife);
      ctx.fillStyle = mote.color;
      ctx.fillRect(mote.x - mote.size / 2, mote.y - mote.size / 2, mote.size, mote.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawWorld(mission, shakeX, shakeY) {
    applyWorldTransform(shakeX, shakeY);
    drawNebulae(mission);
    drawSun();
    for (const world of mission.universe.planets) drawPlanet(world);
    for (const rock of mission.universe.asteroids) drawAsteroid(rock);
    for (const crystal of mission.universe.ores) drawOre(crystal);
    for (const wreck of mission.universe.wrecks) drawWreck(wreck);
    for (const station of mission.universe.stations) drawStation(station, mission);
    drawScanRing(mission);
    drawWaypoint(mission);
    drawShip(mission);
    drawParticles(mission);
  }

  function drawTopBar(mission) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, 58);
    text('LUMEN DRIFT', 16, 26, 20, PALETTE.text, 'left', 'bold');
    text('Survey of the Halcyon Verge', 16, 46, 12, PALETTE.muted);
    const stats = [
      { label: 'SCORE ', value: String(mission.score) },
      { label: 'ORE ', value: String(mission.ore) },
      { label: 'SALVAGE ', value: String(mission.salvage) },
      { label: 'WORLDS ', value: `${surveyedCount(mission)}/7` },
    ];
    const clockColor = mission.clock < 60 ? PALETTE.red : PALETTE.text;
    stats.push({ label: 'TIME ', value: formatClock(mission.clock), color: clockColor });
    ctx.font = `13px ${FONT}`;
    let x = VIEW.width - 16;
    for (let i = stats.length - 1; i >= 0; i--) {
      const item = stats[i];
      const valueWidth = ctx.measureText(item.value).width;
      ctx.textAlign = 'right';
      ctx.fillStyle = item.color || PALETTE.text;
      ctx.fillText(item.value, x, 26);
      x -= valueWidth + 4;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(item.label, x, 26);
      x -= ctx.measureText(item.label).width + 18;
    }
    const barW = 110;
    const barX = VIEW.width - 16 - barW;
    text('HULL', barX - 8, 46, 11, PALETTE.muted, 'right');
    bar(barX, 37, barW, 9, mission.hull / SHIP.hullMax, PALETTE.hull);
    const fuelX = barX - 150;
    text('FUEL', fuelX - 8, 46, 11, PALETTE.muted, 'right');
    bar(fuelX, 37, barW, 9, mission.fuel / SHIP.fuelMax, mission.fuel <= 0 ? PALETTE.red : PALETTE.fuel);
  }

  function drawChecklist(mission) {
    panel(16, 70, 228, 218);
    text('SURVEY', 28, 94, 13, PALETTE.gold, 'left', 'bold');
    let y = 118;
    for (const world of mission.universe.planets) {
      const mark = world.surveyed ? '✓' : '○';
      const markColor = world.surveyed ? PALETTE.green : PALETTE.dim;
      text(mark, 28, y, 13, markColor);
      text(world.name, 48, y, 13, world.surveyed ? PALETTE.text : PALETTE.muted);
      text(String(world.value), 232, y, 13, world.surveyed ? PALETTE.green : PALETTE.dim, 'right');
      y += 24;
    }
  }

  function drawLog(mission) {
    panel(960, 70, 304, 250);
    text("SHIP'S LOG", 972, 94, 13, PALETTE.gold, 'left', 'bold');
    ctx.font = `12px ${FONT}`;
    const innerWidth = 280;
    const wrapped = [];
    for (const entry of mission.log) wrapped.push(...wrapLine(entry, innerWidth));
    const lineHeight = 16;
    const maxLines = Math.floor((250 - 34) / lineHeight);
    const visible = wrapped.slice(-maxLines);
    let y = 112;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    for (const line of visible) {
      ctx.fillText(line, 972, y);
      y += lineHeight;
    }
    const target = mission.scan.planet;
    if (target) {
      text(`Scanning ${target.name}…`, 960, 336, 12, PALETTE.gold);
      bar(960, 344, 304, 8, mission.scan.progress, PALETTE.gold);
    }
  }

  function drawMinimap(mission) {
    panel(1024, 536, 240, 168);
    text('CHART — THE HALCYON VERGE', 1144, 554, 10, PALETTE.muted, 'center');
    const plotX = 1032;
    const plotY = 560;
    const plotW = 224;
    const plotH = 136;
    const mapScale = Math.min(plotW / WORLD.width, plotH / WORLD.height);
    const ox = plotX + (plotW - WORLD.width * mapScale) / 2;
    const oy = plotY + (plotH - WORLD.height * mapScale) / 2;
    const px = (wx) => ox + wx * mapScale;
    const py = (wy) => oy + wy * mapScale;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(px(STAR.x), py(STAR.y), 3, 0, TAU);
    ctx.fill();
    for (const world of mission.universe.planets) {
      ctx.fillStyle = world.surveyed ? PALETTE.green : world.color;
      ctx.beginPath();
      ctx.arc(px(world.x), py(world.y), 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.cyan;
    for (const station of mission.universe.stations) {
      ctx.fillRect(px(station.x) - 2, py(station.y) - 2, 4, 4);
    }
    ctx.fillStyle = PALETTE.orange;
    for (const wreck of mission.universe.wrecks) {
      if (wreck.salvaged) continue;
      ctx.beginPath();
      ctx.arc(px(wreck.x), py(wreck.y), 2, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px(mission.ship.x), py(mission.ship.y), 2.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(PALETTE.text, 0.55);
    ctx.lineWidth = 1;
    ctx.strokeRect(
      px(cam.x - VIEW.width / 2),
      py(cam.y - VIEW.height / 2),
      VIEW.width * mapScale,
      VIEW.height * mapScale,
    );
  }

  function drawBanner(mission) {
    const banner = mission.banner;
    if (!banner) return;
    ctx.font = `bold 20px ${FONT}`;
    const titleWidth = ctx.measureText(banner.title).width;
    const w = Math.max(340, titleWidth + 56);
    const x = (VIEW.width - w) / 2;
    panel(x, 92, w, 66);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, 92.5, w, 66);
    text(banner.title, VIEW.width / 2, 120, 20, PALETTE.gold, 'center', 'bold');
    text(banner.sub, VIEW.width / 2, 144, 13, PALETTE.text, 'center');
  }

  function drawHud(mission, screen) {
    applyViewTransform();
    drawTopBar(mission);
    if (mission.docked) {
      text(`DOCKED — refuelling at ${mission.docked.name}`, VIEW.width / 2, 74, 14, PALETTE.green, 'center', 'bold');
    } else if (mission.fuel <= 0 && screen === SCREEN_PLAY) {
      text('OUT OF FUEL — find a station', VIEW.width / 2, 74, 14, PALETTE.red, 'center', 'bold');
    }
    drawChecklist(mission);
    drawLog(mission);
    text('WASD / arrows — fly · Shift — boost · E — scan · Click — plot course · P — pause', VIEW.width / 2, 706, 12, PALETTE.dim, 'center');
    drawMinimap(mission);
    drawBanner(mission);
    if (mission.flash > 0) {
      ctx.fillStyle = hexToRgba(PALETTE.gold, mission.flash * 0.22);
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(5, 7, 15, 0.62)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      text('PAUSED', VIEW.width / 2, 330, 44, PALETTE.text, 'center', 'bold');
      text('Press P or click to keep flying', VIEW.width / 2, 372, 16, PALETTE.muted, 'center');
    }
  }

  function drawTitle(mission, best) {
    applyViewTransform();
    ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('LUMEN DRIFT', VIEW.width / 2, 210, 64, PALETTE.text, 'center', 'bold');
    ctx.save();
    try {
      ctx.letterSpacing = '6px';
    } catch (err) {
      void err;
    }
    text('SURVEY OF THE HALCYON VERGE', VIEW.width / 2, 248, 18, PALETTE.gold, 'center');
    ctx.restore();
    text('Pilot the Lumen across the Halcyon Verge.', VIEW.width / 2, 306, 16, PALETTE.text, 'center');
    text('Scan seven worlds, gather ore, salvage three wrecks.', VIEW.width / 2, 334, 16, PALETTE.text, 'center');
    text('Mind your fuel — you have six minutes on the clock.', VIEW.width / 2, 362, 16, PALETTE.text, 'center');
    text('WASD / arrows — fly · Shift — boost · E — scan · Click — plot course · P — pause', VIEW.width / 2, 412, 13, PALETTE.muted, 'center');
    text('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 472, 18, PALETTE.gold, 'center', 'bold');
    if (best > 0) text(`BEST ${best.toLocaleString('en-US')}`, VIEW.width / 2, 512, 14, PALETTE.muted, 'center');
    text('7 worlds · 46 ore crystals · 3 wrecks · 2 stations · 6:00 on the clock', VIEW.width / 2, 688, 12, PALETTE.dim, 'center');
    void mission;
  }

  function drawDebrief(mission, best) {
    applyViewTransform();
    ctx.fillStyle = 'rgba(5, 7, 15, 0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('MISSION DEBRIEF', VIEW.width / 2, 180, 40, PALETTE.text, 'center', 'bold');
    if (mission.endReason) text(mission.endReason, VIEW.width / 2, 228, 16, PALETTE.muted, 'center');
    const total = mission.score + Math.round(mission.fuel);
    text(`FINAL SCORE ${total.toLocaleString('en-US')}`, VIEW.width / 2, 300, 28, PALETTE.gold, 'center', 'bold');
    const found = surveyedCount(mission);
    text(
      `Worlds ${found}/7 · Ore ${mission.ore} · Salvage ${mission.salvage} · Fuel ${Math.round(mission.fuel)}`,
      VIEW.width / 2,
      350,
      15,
      PALETTE.text,
      'center',
    );
    if (best > 0) text(`BEST ${best.toLocaleString('en-US')}`, VIEW.width / 2, 390, 14, PALETTE.muted, 'center');
    text('PRESS ENTER OR CLICK TO FLY AGAIN', VIEW.width / 2, 462, 16, PALETTE.gold, 'center', 'bold');
  }

  function draw(mission, screen, best, dt) {
    const step = typeof dt === 'number' && dt > 0 ? dt : 1 / 60;
    time += step;
    resize();
    applyScreenTransform();
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, cssW, cssH);
    if (!mission) return;

    let targetX;
    let targetY;
    if (screen === SCREEN_TITLE) {
      targetX = STAR.x + 900 * Math.cos(time * 0.05);
      targetY = STAR.y + 620 * Math.sin(time * 0.05);
    } else {
      targetX = mission.ship.x;
      targetY = mission.ship.y;
    }
    const ease = 1 - Math.exp(-2.5 * step);
    cam.x += (targetX - cam.x) * ease;
    cam.y += (targetY - cam.y) * ease;

    let shakeX = 0;
    let shakeY = 0;
    if (mission.shake > 0) {
      shakeX = (Math.random() - 0.5) * mission.shake * 30;
      shakeY = (Math.random() - 0.5) * mission.shake * 30;
    }

    drawStars(mission);
    drawWorld(mission, shakeX, shakeY);
    if (screen === SCREEN_TITLE) {
      drawTitle(mission, best);
    } else {
      drawHud(mission, screen);
      if (screen === SCREEN_OVER) drawDebrief(mission, best);
    }
  }

  function snapCamera(mission) {
    cam.x = mission.ship.x;
    cam.y = mission.ship.y;
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offX) / scale + cam.x - VIEW.width / 2,
      y: (clientY - rect.top - offY) / scale + cam.y - VIEW.height / 2,
    };
  }

  return { draw, snapCamera, screenToWorld };
}
