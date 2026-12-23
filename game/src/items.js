// Items: crates on the road grant one of four tools. Comeback weighting —
// racers further back draw stronger items more often. A hit spins a kart
// exactly once (1.1 s) unless its bubble shield absorbs it.

import { TRACK, ITEM_ROWS, pointAt } from './track.js';

export const ITEM_DEFS = {
  chili: { label: 'Turbo Chili', icon: '🌶', color: '#e63946' },
  bubble: { label: 'Bubble Shield', icon: '🫧', color: '#4cc9f0' },
  slick: { label: 'Slick Puddle', icon: '🛢', color: '#3a3a4a' },
  star: { label: 'Seeker Star', icon: '⭐', color: '#ffd60a' },
};

// Vector item icons (no emoji font needed): chili flame, bubble, slick, star.
export function drawItemIcon(ctx, item, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 24;
  ctx.scale(s, s);
  if (item === 'chili') {
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(2, -14);
    ctx.quadraticCurveTo(16, -2, 8, 12);
    ctx.quadraticCurveTo(2, 20, -6, 16);
    ctx.quadraticCurveTo(-16, 8, -8, -6);
    ctx.quadraticCurveTo(-4, -14, 2, -14);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(8, 4, 3, 12);
    ctx.quadraticCurveTo(-4, 14, -6, 6);
    ctx.quadraticCurveTo(-6, -2, 0, -4);
    ctx.fill();
    ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -14); ctx.quadraticCurveTo(6, -20, 12, -20); ctx.stroke();
  } else if (item === 'bubble') {
    ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(76,201,240,.25)';
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(-6, -7, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7, 8, 3, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'slick') {
    ctx.fillStyle = '#2b2b3a';
    ctx.beginPath(); ctx.ellipse(0, 4, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(11, -2, 8, 5);
    ctx.quadraticCurveTo(4, 11, 0, 11);
    ctx.quadraticCurveTo(-4, 11, -8, 5);
    ctx.quadraticCurveTo(-11, -2, 0, -18);
    ctx.fill();
    ctx.fillStyle = 'rgba(140,180,255,.65)';
    ctx.beginPath(); ctx.ellipse(-6, 1, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'star') {
    ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#ff8c1a'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 8 : 18, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function makeCrates() {
  const crates = [];
  for (const s of ITEM_ROWS) {
    for (const lane of [-0.62, -0.21, 0.21, 0.62]) {
      const p = pointAt(s, lane);
      crates.push({ x: p.x, y: p.y, s, lane, readyAt: 0, bob: Math.random() * 6 });
    }
  }
  return crates;
}

export function drawItem(position, fieldSize) {
  // position 1 = leading. Leaders get defence, trailers get comebacks.
  const back = (position - 1) / Math.max(1, fieldSize - 1);
  const table = [
    ['slick', 0.34 - back * 0.18],
    ['bubble', 0.30 - back * 0.08],
    ['chili', 0.20 + back * 0.30],
    ['star', 0.16 + back * 0.22],
  ];
  let roll = Math.random();
  for (const [name, w] of table) { if ((roll -= w) <= 0) return name; }
  return 'chili';
}

// World state for things items leave behind or send flying.
export function makeItemWorld() {
  return { slicks: [], stars: [], bursts: [] };
}

export function useItem(kart, world, karts) {
  const item = kart.item;
  if (!item || kart.spinT > 0) return null;
  kart.item = null;
  if (item === 'chili') kart.boostT = Math.max(kart.boostT, 1.7);
  if (item === 'bubble') kart.shieldT = 9;
  if (item === 'slick') {
    world.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 52,
      y: kart.y - Math.sin(kart.angle) * 52,
      born: performance.now() / 1000, owner: kart,
    });
  }
  if (item === 'star') {
    const ahead = karts
      .filter((r) => r !== kart && !r.finished && r.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    world.stars.push({
      x: kart.x + Math.cos(kart.angle) * 40,
      y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle, target: ahead || null, owner: kart, life: 6,
    });
  }
  return item;
}

function hitKart(kart, world) {
  if (kart.spinT > 0 || kart.finished) return false;
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    world.bursts.push({ x: kart.x, y: kart.y, t: 0, color: '#4cc9f0' });
    return 'blocked';
  }
  kart.spinT = 1.1;
  kart.boostT = 0;
  world.bursts.push({ x: kart.x, y: kart.y, t: 0, color: '#ffd60a' });
  return 'spun';
}

// Move stars, spring slicks, age bursts. Returns events for sound/HUD.
export function stepItems(world, karts, dt, now) {
  const events = [];
  for (const star of world.stars) {
    star.life -= dt;
    if (star.target && !star.target.finished) {
      const want = Math.atan2(star.target.y - star.y, star.target.x - star.x);
      let diff = want - star.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      star.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
    }
    star.x += Math.cos(star.angle) * 560 * dt;
    star.y += Math.sin(star.angle) * 560 * dt;
    for (const k of karts) {
      if (k === star.owner || star.life <= 0) continue;
      if (Math.hypot(k.x - star.x, k.y - star.y) < 40) {
        const r = hitKart(k, world);
        if (r) events.push({ type: r, kart: k });
        star.life = 0;
      }
    }
  }
  world.stars = world.stars.filter((s) => s.life > 0);

  for (const slick of world.slicks) {
    for (const k of karts) {
      if (now - slick.born < 0.8 && k === slick.owner) continue;
      if (Math.hypot(k.x - slick.x, k.y - slick.y) < 36 && Math.abs(k.speed) > 60) {
        const r = hitKart(k, world);
        if (r) { events.push({ type: r, kart: k }); slick.dead = true; }
      }
    }
  }
  world.slicks = world.slicks.filter((s) => !s.dead && now - s.born < 45);
  for (const b of world.bursts) b.t += dt;
  world.bursts = world.bursts.filter((b) => b.t < 0.55);
  return events;
}

export function cratePickup(crates, kart, now, position, fieldSize) {
  if (kart.item || kart.finished) return false;
  for (const c of crates) {
    if (now < c.readyAt) continue;
    if (Math.hypot(kart.x - c.x, kart.y - c.y) < 44) {
      c.readyAt = now + 6;
      kart.item = drawItem(position, fieldSize);
      return true;
    }
  }
  return false;
}

export { TRACK };
