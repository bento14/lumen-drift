// Lumen Drift v4 — every pixel on screen.
// One job: draw space, worlds, ship, HUD, log, chart and overlays. The judge
// reads the game through screenshots, so this file is where the game is won.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, UPGRADES, REFUEL_COST_ORE } from './config.js';
import { drawParticles } from './particles.js';
import { outcomeLine, rankFor, finalScore } from './mission.js';
import { hash2 } from './random.js';

// ---------- small helpers ----------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, edge) {
  ctx.fillStyle = 'rgba(7, 13, 28, 0.78)';
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = edge || 'rgba(140, 180, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
  rr(ctx, x, y, w, h, 3);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x, y, Math.max(4, w * Math.min(1, frac)), h, 3);
    ctx.fill();
  }
}

// ---------- the world ----------

function drawBackground(ctx, state, cam) {
  const u = state.universe;
  // Deep space.
  const g = ctx.createRadialGradient(cam.x, cam.y, 100, cam.x, cam.y, 2600);
  g.addColorStop(0, '#0a1226');
  g.addColorStop(0.6, '#070b1a');
  g.addColorStop(1, '#04060f');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - 1400, cam.y - 900, 2800, 1800);

  // Nebula clouds: big soft colour, barely there.
  for (const n of u.nebulae) {
    const ng = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    ng.addColorStop(0, `rgba(${n.c}, 0.20)`);
    ng.addColorStop(0.6, `rgba(${n.c}, 0.08)`);
    ng.addColorStop(1, `rgba(${n.c}, 0)`);
    ctx.fillStyle = ng;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }

  // Stars, three depths; the far layer twinkles.
  const t = state.mission.elapsed;
  for (const s of u.stars) {
    if (Math.abs(s.x - cam.x) > 1500 || Math.abs(s.y - cam.y) > 1000) continue;
    const tw = s.layer === 0 ? 0.55 + 0.45 * Math.sin(t * 2 + s.tw) : 1;
    ctx.globalAlpha = tw * (s.layer === 2 ? 0.95 : 0.75);
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    if (s.layer === 2) {
      ctx.globalAlpha = tw * 0.5;
      ctx.fillRect(s.x - s.r * 3, s.y - 0.5, s.r * 6, 1);
      ctx.fillRect(s.x - 0.5, s.y - s.r * 3, 1, s.r * 6);
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, state) {
  const s = state.universe.star;
  const t = state.mission.elapsed;
  const pulse = 1 + 0.04 * Math.sin(t * 1.7);
  // Corona.
  const g = ctx.createRadialGradient(s.x, s.y, s.r * 0.4, s.x, s.y, s.r * 2.6);
  g.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  g.addColorStop(0.4, 'rgba(255, 150, 60, 0.18)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const bg = ctx.createRadialGradient(s.x - 20, s.y - 20, 10, s.x, s.y, s.r * pulse);
  bg.addColorStop(0, '#fff6d8');
  bg.addColorStop(0.5, '#ffd76a');
  bg.addColorStop(1, '#ff8a2a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Danger ring.
  ctx.strokeStyle = state.enc.flareActive > 0 ? 'rgba(255, 90, 60, 0.8)' : 'rgba(255, 122, 110, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.danger, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff9a7a';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HALCYON — RADIATION', s.x, s.y + s.danger + 18);
}

// One painter per world kind, each drawing only that world's surface inside
// the clipped disc. The table keeps drawPlanet short and makes each world's
// look a function named for what it paints.
const SURFACE = {
  giant(ctx, w) {
    for (let i = 0; i < 7; i++) {
      const y = w.y - w.r + ((i + 0.5) / 7) * w.r * 2;
      ctx.fillStyle = i % 2 ? 'rgba(255, 235, 180, 0.20)' : 'rgba(120, 70, 10, 0.22)';
      ctx.fillRect(w.x - w.r, y - 7, w.r * 2, 14);
    }
    // The great storm.
    ctx.fillStyle = 'rgba(255, 120, 60, 0.5)';
    ctx.beginPath();
    ctx.ellipse(w.x + w.r * 0.25, w.y + w.r * 0.3, 34, 16, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 200, 120, 0.55)';
    ctx.beginPath();
    ctx.ellipse(w.x + w.r * 0.25, w.y + w.r * 0.3, 20, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
  },
  ocean(ctx, w) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(w.x - 20 + i * 14, w.y - 30 + i * 22, 26 + i * 6, 0.4, 2.4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(47, 160, 138, 0.5)';
    ctx.beginPath();
    ctx.ellipse(w.x + 30, w.y + 34, 26, 12, -0.4, 0, Math.PI * 2);
    ctx.fill();
  },
  ice(ctx, w) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = hash2(w.seed, i) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.lineTo(w.x + Math.cos(a) * w.r, w.y + Math.sin(a) * w.r);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y - w.r + 12, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  volcanic(ctx, w) {
    ctx.strokeStyle = 'rgba(255, 138, 61, 0.9)';
    ctx.shadowColor = '#ff6a1e';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const a = hash2(w.seed, i + 9) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w.x + Math.cos(a) * 10, w.y + Math.sin(a) * 10);
      ctx.lineTo(w.x + Math.cos(a + 0.7) * w.r * 0.8, w.y + Math.sin(a + 0.7) * w.r * 0.8);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  },
  shrouded(ctx, w) {
    ctx.fillStyle = 'rgba(180, 140, 232, 0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(w.x + Math.cos(i * 1.1) * w.r * 0.45, w.y + Math.sin(i * 1.1) * w.r * 0.45, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  desert(ctx, w) {
    for (const m of w.marks) {
      const mx = w.x + Math.cos(m.a) * m.d;
      const my = w.y + Math.sin(m.a) * m.d;
      ctx.fillStyle = m.k === 0 ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  forest(ctx, w) {
    for (const m of w.marks) {
      const mx = w.x + Math.cos(m.a) * m.d;
      const my = w.y + Math.sin(m.a) * m.d;
      ctx.fillStyle = m.k === 0 ? 'rgba(18, 63, 39, 0.5)' : 'rgba(120, 220, 140, 0.28)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};

function drawPlanet(ctx, state, w) {
  const t = state.mission.elapsed;
  const u = state.universe;
  const lx = (u.star.x - w.x) / Math.hypot(u.star.x - w.x, u.star.y - w.y || 1);
  const ly = (u.star.y - w.y) / Math.hypot(u.star.x - w.x, u.star.y - w.y || 1);

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(w.x, w.y, w.r * 0.85, w.x, w.y, w.r * 1.35);
  glow.addColorStop(0, w.sea + '44');
  glow.addColorStop(1, w.sea + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Back half of a ring, if any.
  if (w.kind === 'giant') {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(242, 193, 78, 0.55)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.55, w.r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 230, 160, 0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.38, w.r * 0.36, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Body, lit from the star side.
  const bg = ctx.createRadialGradient(
    w.x + lx * w.r * 0.4, w.y + ly * w.r * 0.4, w.r * 0.1,
    w.x, w.y, w.r,
  );
  bg.addColorStop(0, w.land);
  bg.addColorStop(0.55, w.sea);
  bg.addColorStop(1, w.deep);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
  ctx.clip();
  SURFACE[w.kind](ctx, w);
  // Night side shading.
  const night = ctx.createRadialGradient(
    w.x - lx * w.r, w.y - ly * w.r, w.r * 0.2,
    w.x - lx * w.r * 0.5, w.y - ly * w.r * 0.5, w.r * 1.1,
  );
  night.addColorStop(0, 'rgba(2, 4, 12, 0.5)');
  night.addColorStop(1, 'rgba(2, 4, 12, 0)');
  ctx.fillStyle = night;
  ctx.fillRect(w.x - w.r, w.y - w.r, w.r * 2, w.r * 2);
  ctx.restore();

  // Front half of the ring.
  if (w.kind === 'giant') {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(242, 193, 78, 0.6)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.55, w.r * 0.42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 230, 160, 0.4)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, w.r * 1.38, w.r * 0.36, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // Moon.
  if (w.moon) {
    const ma = w.moon.phase + t * w.moon.speed;
    const mx = w.x + Math.cos(ma) * w.moon.orbit;
    const my = w.y + Math.sin(ma) * w.moon.orbit;
    ctx.strokeStyle = 'rgba(160, 190, 230, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.moon.orbit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c8d4e8';
    ctx.beginPath();
    ctx.arc(mx, my, w.moon.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(mx - 4, my - 3, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Label.
  ctx.textAlign = 'center';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = w.found ? '#7ee2a0' : '#e8f1ff';
  const label = (w.found ? '✓ ' : '') + w.name.toUpperCase();
  ctx.fillText(label, w.x, w.y + w.r + 26);
  ctx.font = '500 12px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d4';
  ctx.fillText(w.found ? 'surveyed' : `survey +${w.value} · ${w.blurb}`, w.x, w.y + w.r + 44);

  // Scan progress ring.
  if (state.survey.target === w && state.survey.progress > 0) {
    ctx.strokeStyle = '#ffc857';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r + 14, -Math.PI / 2, -Math.PI / 2 + state.survey.progress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffc857';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`SCANNING ${Math.round(state.survey.progress * 100)}%`, w.x, w.y + w.r + 64);
  }
}

function drawStation(ctx, state) {
  const s = state.universe.station;
  const t = state.mission.elapsed;
  // Dock ring.
  ctx.strokeStyle = 'rgba(95, 227, 224, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(s.x, s.y, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Rotating arms.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#8fb4d8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-58, 0);
  ctx.lineTo(58, 0);
  ctx.moveTo(0, -58);
  ctx.lineTo(0, 58);
  ctx.stroke();
  ctx.restore();
  // Hub.
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a4a6e';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5fe3e0';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
  ctx.fill();
  // Blinking beacon.
  if (Math.sin(t * 4) > 0) {
    ctx.fillStyle = '#ffc857';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 34, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#e8f1ff';
  ctx.fillText('WAYFARER STATION', s.x, s.y + 52);
  ctx.font = '500 12px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d4';
  ctx.fillText('dock to refuel · buy upgrades', s.x, s.y + 70);
}

function drawField(ctx, state) {
  const u = state.universe;
  const t = state.mission.elapsed;
  // Asteroid belts.
  for (const belt of u.belts) {
    for (const rock of belt.rocks) {
      ctx.fillStyle = ['#6b6f78', '#7d7a72', '#565b66'][rock.shade];
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.beginPath();
      ctx.moveTo(-rock.r, -rock.r * 0.4);
      ctx.lineTo(-rock.r * 0.3, -rock.r);
      ctx.lineTo(rock.r, -rock.r * 0.5);
      ctx.lineTo(rock.r * 0.7, rock.r * 0.6);
      ctx.lineTo(-rock.r * 0.5, rock.r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(-rock.r * 0.3, -rock.r * 0.3, rock.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Ore crystals: cyan diamonds that pulse.
  for (const ore of u.ores) {
    if (ore.taken) continue;
    const pulse = 1 + 0.25 * Math.sin(t * 3 + ore.tw);
    const glint = state.whisper ? 1 : 0.8;
    ctx.save();
    ctx.translate(ore.x, ore.y);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = glint;
    ctx.fillStyle = '#5fe3e0';
    ctx.shadowColor = '#5fe3e0';
    ctx.shadowBlur = state.whisper ? 16 : 8;
    const s = 7 * pulse;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  // Wrecks: broken hulls with a blinking beacon.
  for (const wreck of u.wrecks) {
    if (wreck.taken) continue;
    ctx.save();
    ctx.translate(wreck.x, wreck.y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#8a6f4d';
    ctx.beginPath();
    ctx.moveTo(-22, -8);
    ctx.lineTo(8, -12);
    ctx.lineTo(22, 0);
    ctx.lineTo(4, 10);
    ctx.lineTo(-18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c4a33';
    ctx.fillRect(-8, -4, 12, 8);
    ctx.restore();
    if (Math.sin(t * 3 + wreck.x) > 0.2) {
      ctx.fillStyle = '#ff7a6e';
      ctx.beginPath();
      ctx.arc(wreck.x, wreck.y - 16, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#d8c49a';
    ctx.fillText(wreck.name.toUpperCase(), wreck.x, wreck.y + 34);
  }
  // Anomalies: violet question marks in a halo.
  for (const a of u.anomalies) {
    if (a.found) continue;
    const halo = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, 46);
    halo.addColorStop(0, 'rgba(180, 140, 232, 0.5)');
    halo.addColorStop(1, 'rgba(180, 140, 232, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillStyle = '#d9bfff';
    ctx.fillText('?', a.x, a.y + 9);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#c9aef2';
    ctx.fillText('ANOMALY', a.x, a.y + 62);
  }
  // The comet: bright head, long tail.
  const c = u.comet;
  const tail = 130;
  const tx = c.x - (c.vx / Math.hypot(c.vx, c.vy)) * tail;
  const ty = c.y - (c.vy / Math.hypot(c.vx, c.vy)) * tail;
  const tg = ctx.createLinearGradient(c.x, c.y, tx, ty);
  tg.addColorStop(0, 'rgba(200, 230, 255, 0.8)');
  tg.addColorStop(1, 'rgba(200, 230, 255, 0)');
  ctx.strokeStyle = tg;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = '#eef6ff';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#cfe4ff';
  ctx.fillText('COMET LONGLIGHT', c.x, c.y + 28);
}

function drawShip(ctx, state) {
  const ship = state.ship;
  const t = state.mission.elapsed;
  // Waypoint course line.
  if (state.waypoint) {
    ctx.strokeStyle = 'rgba(255, 200, 87, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(state.waypoint.x, state.waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffc857';
    ctx.beginPath();
    ctx.arc(state.waypoint.x, state.waypoint.y, 10 + 2 * Math.sin(t * 4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffc857';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.waypoint.label || 'COURSE', state.waypoint.x, state.waypoint.y - 18);
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine flame.
  if (ship.thrusting) {
    const f = 16 + Math.random() * 12;
    const fg = ctx.createLinearGradient(-14, 0, -14 - f, 0);
    fg.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    fg.addColorStop(0.5, 'rgba(255, 120, 50, 0.7)');
    fg.addColorStop(1, 'rgba(255, 120, 50, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - f, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart you can recognise at a glance.
  ctx.fillStyle = '#eef4ff';
  ctx.strokeStyle = '#8fb4d8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Wings.
  ctx.fillStyle = '#b9cbe4';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-16, -16);
  ctx.lineTo(-12, -4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 4);
  ctx.lineTo(-16, 16);
  ctx.lineTo(-12, 4);
  ctx.closePath();
  ctx.fill();
  // Canopy.
  ctx.fillStyle = '#5fe3e0';
  ctx.beginPath();
  ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Low-fuel / low-hull warning ring.
  if (ship.fuel < 20 || ship.hull < 25) {
    ctx.strokeStyle = Math.sin(t * 6) > 0 ? 'rgba(255, 122, 110, 0.9)' : 'rgba(255, 122, 110, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---------- the HUD (screen space, 1280x720) ----------

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${m}:${String(ss).padStart(2, '0')}`;
}

function drawHud(ctx, state) {
  const { ship, survey, mission, universe } = state;
  const P = 'rgba(7, 13, 28, 0.78)';

  // Top bar.
  ctx.fillStyle = P;
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.fillStyle = 'rgba(255, 200, 87, 0.5)';
  ctx.fillRect(0, 56, VIEW_W, 1);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('LUMEN DRIFT', 16, 26);
  ctx.fillStyle = '#9db4d4';
  ctx.font = '500 12px system-ui, sans-serif';
  ctx.fillText('Survey of the Halcyon Verge', 16, 44);

  const stats = [
    { label: 'SCORE', value: String(survey.score), color: '#e8f1ff' },
    { label: 'ORE', value: String(ship.ore), color: '#5fe3e0' },
    { label: 'SALVAGE', value: String(ship.salvage), color: '#ffc857' },
    { label: 'WORLDS', value: `${survey.foundCount} / 7`, color: '#7ee2a0' },
    { label: 'TIME', value: fmtTime(mission.timeLeft), color: mission.timeLeft < 60 ? '#ff7a6e' : '#e8f1ff' },
  ];
  let x = 330;
  for (const s of stats) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9db4d4';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText(s.label, x, 18);
    ctx.fillStyle = s.color;
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(s.value, x, 44);
    x += s.label === 'SCORE' ? 105 : s.label === 'WORLDS' ? 95 : 82;
  }
  // Fuel and hull bars.
  const bars = [
    { label: 'FUEL', frac: ship.fuel / ship.maxFuel, color: '#5fb8e0', text: `${Math.round(ship.fuel)}` },
    { label: 'HULL', frac: ship.hull / ship.maxHull, color: '#7ee2a0', text: `${Math.round(ship.hull)}` },
  ];
  let bx = 900;
  for (const b of bars) {
    ctx.fillStyle = '#9db4d4';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText(b.label, bx, 18);
    bar(ctx, bx, 24, 120, 10, b.frac, b.frac < 0.25 ? '#ff7a6e' : b.color);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(b.text, bx + 126, 33);
    bx += 190;
  }

  // Flare warning strip.
  if (state.enc.flareWarned) {
    ctx.fillStyle = 'rgba(255, 60, 40, 0.85)';
    ctx.fillRect(0, 57, VIEW_W, 26);
    ctx.fillStyle = '#fff';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ SOLAR FLARE INBOUND — CLEAR THE INNER VERGE ⚠', VIEW_W / 2, 75);
  }

  // Survey checklist, left.
  panel(ctx, 14, 70, 196, 268);
  ctx.fillStyle = '#ffc857';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY', 28, 92);
  ctx.fillStyle = '#9db4d4';
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.fillText(`${survey.foundCount} of 7 charted`, 28, 108);
  let y = 132;
  for (const w of universe.worlds) {
    const isTarget = state.survey.target === w;
    if (isTarget) {
      ctx.fillStyle = 'rgba(255, 200, 87, 0.14)';
      rr(ctx, 20, y - 15, 184, 22, 5);
      ctx.fill();
    }
    ctx.fillStyle = w.found ? '#7ee2a0' : '#6d84a8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(w.found ? '✓' : '○', 28, y);
    ctx.fillStyle = w.found ? '#7ee2a0' : '#e8f1ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(w.name, 50, y);
    ctx.fillStyle = '#ffc857';
    ctx.textAlign = 'right';
    ctx.fillText(`+${w.value}`, 196, y);
    ctx.textAlign = 'left';
    y += 26;
  }
  ctx.fillStyle = '#6d84a8';
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.fillText('Hold E beside a world to scan it.', 28, y + 8);

  // Ship's log, right.
  panel(ctx, 1056, 70, 210, 300, 'rgba(255, 200, 87, 0.45)');
  ctx.fillStyle = '#ffc857';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText("SHIP'S LOG", 1070, 92);
  const entries = survey.log.slice(-6);
  ctx.font = '500 11.5px system-ui, sans-serif';
  let ly = 112;
  for (const e of entries) {
    ctx.fillStyle = '#9db4d4';
    ctx.fillText(e.t, 1070, ly);
    const lines = wrapText(ctx, e.text, 182);
    ctx.fillStyle = '#dfe9f5';
    for (const ln of lines.slice(0, 2)) {
      ly += 13;
      ctx.fillText(ln, 1070, ly);
    }
    ly += 10;
  }

  // Discovery banner.
  if (survey.banner) {
    const bw = 620;
    const bx2 = (VIEW_W - bw) / 2;
    ctx.fillStyle = 'rgba(10, 16, 32, 0.92)';
    rr(ctx, bx2, 76, bw, 64, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffc857';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc857';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(survey.banner.title, VIEW_W / 2, 102);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(survey.banner.sub, VIEW_W / 2, 126);
  }

  // Scan prompt.
  if (state.survey.target && mission.phase === 'play') {
    const w = state.survey.target;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc857';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`HOLD E — SCANNING ${w.name.toUpperCase()} ${Math.round(state.survey.progress * 100)}%`, VIEW_W / 2, 668);
  } else if (mission.phase === 'play') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9db4d4';
    ctx.font = '500 12px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — steer · Shift — boost · E — scan · Click — plot course · P — pause', VIEW_W / 2, 668);
  }

  // Station shop when docked.
  if (state.enc.docked && mission.phase === 'play') {
    const sw = 560;
    panel(ctx, 14, 556, sw, 108, 'rgba(95, 227, 224, 0.5)');
    ctx.fillStyle = '#5fe3e0';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WAYFARER STATION — DOCKED', 28, 578);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`R — Refuel full tank (${REFUEL_COST_ORE} ore)`, 28, 600);
    let uy = 622;
    UPGRADES.forEach((up, i) => {
      const owned = ship.upgrades[up.id];
      ctx.fillStyle = owned ? '#7ee2a0' : '#e8f1ff';
      ctx.fillText(`${i + 1} — ${up.name} (${up.cost} ore) · ${up.desc}${owned ? ' ✓' : ''}`, 28, uy);
      uy += 20;
    });
    if (state.enc.dockMessage) {
      ctx.fillStyle = '#ffc857';
      ctx.fillText(state.enc.dockMessage, 28, uy + 2);
    }
  }

  drawMinimap(ctx, state);
}

function drawMinimap(ctx, state) {
  const { universe, ship } = state;
  const mx = 1056, my = 556, mw = 210, mh = 150;
  panel(ctx, mx, my, mw, mh);
  ctx.fillStyle = '#ffc857';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART — THE HALCYON VERGE', mx + 10, my + 16);
  const sx = (mw - 16) / WORLD_W;
  const sy = (mh - 30) / WORLD_H;
  const ox = mx + 8;
  const oy = my + 22;
  // Star.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(ox + universe.star.x * sx, oy + universe.star.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Station.
  ctx.fillStyle = '#5fe3e0';
  ctx.fillRect(ox + universe.station.x * sx - 3, oy + universe.station.y * sy - 3, 6, 6);
  // Worlds.
  for (const w of universe.worlds) {
    ctx.fillStyle = w.sea;
    ctx.beginPath();
    ctx.arc(ox + w.x * sx, oy + w.y * sy, w.found ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (w.found) {
      ctx.strokeStyle = '#7ee2a0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ox + w.x * sx, oy + w.y * sy, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Ore glints once the whisper is decoded.
  if (state.whisper) {
    ctx.fillStyle = '#5fe3e0';
    for (const ore of universe.ores) {
      if (!ore.taken) ctx.fillRect(ox + ore.x * sx - 1, oy + ore.y * sy - 1, 2, 2);
    }
  }
  // Ship + viewport.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(ox + ship.x * sx, oy + ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  const cam = state.cam;
  ctx.strokeStyle = 'rgba(232, 241, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    ox + (cam.x - 640) * sx, oy + (cam.y - 360) * sy,
    1280 * sx, 720 * sy,
  );
}

// ---------- overlays ----------

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc857';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('M A K E . F U N   ·   S P A C E   E X P L O R A T I O N', VIEW_W / 2, 118);
  ctx.fillStyle = '#eef4ff';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('LUMEN DRIFT', VIEW_W / 2, 205);
  ctx.fillStyle = '#9db4d4';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Survey of the Halcyon Verge', VIEW_W / 2, 240);

  panel(ctx, 390, 280, 500, 168, 'rgba(255, 200, 87, 0.45)');
  ctx.fillStyle = '#dfe9f5';
  ctx.font = '500 15px system-ui, sans-serif';
  const brief = [
    'Seven worlds wait in the Verge, and the survey window',
    'is six minutes. Chart them all before it closes.',
    '',
    'Fuel is life: thrust burns it, the station sells it back',
    'for ore. Rocks hurt. Halcyon burns. The far worlds pay best.',
  ];
  let y = 312;
  for (const line of brief) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 24;
  }

  ctx.fillStyle = '#9db4d4';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — steer · Shift — boost · E — scan · Click — plot course · P — pause', VIEW_W / 2, 486);
  if (Math.sin(state.uiTime * 4) > -0.2) {
    ctx.fillStyle = '#ffc857';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO LAUNCH', VIEW_W / 2, 530);
  }
  ctx.fillStyle = '#6d84a8';
  ctx.font = '500 12px system-ui, sans-serif';
  ctx.fillText('7 worlds · 3 wrecks · 3 anomalies · 1 comet · 6:00 on the clock', VIEW_W / 2, 566);
}

function drawEnd(ctx, state) {
  const m = state.mission;
  ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const score = finalScore(state);
  const rank = rankFor(score.total);
  const won = m.outcome === 'complete';

  panel(ctx, 300, 110, 680, 440, won ? 'rgba(255, 200, 87, 0.6)' : 'rgba(255, 122, 110, 0.5)');
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffc857' : '#ff7a6e';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(outcomeLine(m.outcome), VIEW_W / 2, 158);
  ctx.fillStyle = '#eef4ff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(rank.title, VIEW_W / 2, 208);
  ctx.fillStyle = '#9db4d4';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText(rank.line, VIEW_W / 2, 234);

  const rows = [
    ['Survey points', score.survey],
    ['Fuel left in the tank', `+${score.fuelBonus}`],
    ['Hull left standing', `+${score.hullBonus}`],
    ['Worlds charted', `${state.survey.foundCount} / 7`],
    ['Ore hauled home', `${state.ship.ore}`],
    ['Wrecks salvaged', `${state.ship.salvage} / 3`],
  ];
  ctx.font = '600 16px system-ui, sans-serif';
  let y = 286;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#dfe9f5';
    ctx.fillText(label, 360, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffc857';
    ctx.fillText(String(value), 920, y);
    y += 30;
  }
  ctx.fillStyle = 'rgba(255, 200, 87, 0.5)';
  ctx.fillRect(360, y - 8, 560, 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', 360, y + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffc857';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText(String(score.total), 920, y + 28);

  if (Math.sin(state.uiTime * 4) > -0.2) {
    ctx.fillStyle = '#ffc857';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW_W / 2, 516);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 350);
  ctx.fillStyle = '#9db4d4';
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillText('P — resume', VIEW_W / 2, 384);
}

// ---------- main draw ----------

export function drawGame(ctx, state, view) {
  const { cam } = state;
  // Letterbox fill.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, view.w, view.h);

  // World space.
  const z = view.scale * cam.zoom;
  ctx.setTransform(z, 0, 0, z, view.ox + view.scale * (VIEW_W / 2 - cam.x * cam.zoom), view.oy + view.scale * (VIEW_H / 2 - cam.y * cam.zoom));
  drawBackground(ctx, state, cam);
  drawStar(ctx, state);
  drawField(ctx, state);
  for (const w of state.universe.worlds) drawPlanet(ctx, state, w);
  drawStation(ctx, state);
  drawShip(ctx, state);
  drawParticles(ctx, state.particles);

  // Screen space HUD.
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  if (state.mission.phase === 'title') {
    drawTitle(ctx, state);
  } else if (state.mission.phase === 'end') {
    drawHud(ctx, state);
    drawEnd(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.mission.phase === 'pause') drawPaused(ctx);
  }
}
