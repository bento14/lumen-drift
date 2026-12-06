// Lumen Drift v4 — particles.
// One job: short-lived sparks, thrust and discovery bursts, drawn in world space.

export function createParticles() {
  return { list: [] };
}

export function spawnBurst(p, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    p.list.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.7, age: 0,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
}

export function spawnThrust(p, x, y, angle) {
  const spread = 0.5;
  const a = angle + Math.PI + (Math.random() - 0.5) * spread;
  const v = 90 + Math.random() * 90;
  p.list.push({
    x, y,
    vx: Math.cos(a) * v, vy: Math.sin(a) * v,
    life: 0.35 + Math.random() * 0.25, age: 0,
    size: 2 + Math.random() * 2,
    color: Math.random() < 0.5 ? '#ffb347' : '#5fe3e0',
  });
}

export function spawnRing(p, x, y, color) {
  p.list.push({ x, y, vx: 0, vy: 0, life: 0.9, age: 0, size: 6, color, ring: true });
}

export function stepParticles(p, dt) {
  for (const q of p.list) {
    q.age += dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= 0.98;
    q.vy *= 0.98;
  }
  p.list = p.list.filter((q) => q.age < q.life);
}

export function drawParticles(ctx, p) {
  for (const q of p.list) {
    const t = 1 - q.age / q.life;
    if (q.ring) {
      ctx.globalAlpha = t * 0.9;
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size + (1 - t) * 130, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    ctx.globalAlpha = t;
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.size * t + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
