// Kart physics and rival AI. Arcade model: velocity is split into forward
// and sideways parts; grip kills the sideways part, drifting keeps it and
// charges a mini-boost. Off-road grass and sand cap the top speed.

import { TRACK, ROAD_HALF, TOTAL_LAPS, pointAt, locate, onShortcut, gridSlot } from './track.js';

export const RACERS = [
  { name: 'Mango', color: '#ff8c1a', dark: '#c25e00', skill: 0.97 },
  { name: 'Pip', color: '#2ec4b6', dark: '#178f83', skill: 0.94 },
  { name: 'Ziggy', color: '#e63946', dark: '#a51f2c', skill: 0.99 },
  { name: 'YOU', color: '#ffd60a', dark: '#c79a00', skill: 1, player: true },
  { name: 'Noodle', color: '#7b5ea7', dark: '#553d78', skill: 0.93 },
  { name: 'Bibi', color: '#ff5d8f', dark: '#c22a5c', skill: 0.96 },
  { name: 'Otter', color: '#4cc9f0', dark: '#2a7fa3', skill: 0.92 },
  { name: 'Sable', color: '#4361ee', dark: '#2b3f9e', skill: 0.95 },
];

const MAX_SPEED = 430;        // world units per second on asphalt
const BOOST_SPEED = 620;
const ACCEL = 330;
const TURN = 2.55;            // radians per second at full lock

export function makeKart(spec, slot) {
  const p = gridSlot(slot);
  return {
    ...spec, slot,
    x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
    hint: Math.floor(TRACK.samples.length * 0.99),
    progress: -76 - Math.floor(slot / 2) * 98,  // arc length, grows past laps
    lastS: null, lap: 1, finished: false, finishTime: null,
    item: null, boostT: 0, shieldT: 0, spinT: 0, driftCharge: 0, drifting: false,
    lane: (slot % 2 ? 0.45 : -0.45), laneT: Math.random() * 4,
    itemT: 2 + Math.random() * 5, offroad: false, speed: 0, steerVis: 0,
  };
}

export function resetGrid(karts) {
  karts.forEach((k, i) => Object.assign(k, makeKart(RACERS[i], i)));
}

function wrapDelta(d) {
  const L = TRACK.length;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  return d;
}

// Advance one kart. input: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(k, input, dt, raceTime) {
  const loc = locate(k.x, k.y, k.hint);
  k.hint = loc.index;
  if (k.lastS !== null && !k.finished) {
    const d = Math.max(-30, Math.min(320, wrapDelta(loc.s - k.lastS)));
    k.progress += d;
  }
  k.lastS = loc.s;
  const newLap = Math.min(TOTAL_LAPS, Math.max(1, Math.floor(k.progress / TRACK.length) + 1));
  k.lapChanged = newLap > k.lap && k.progress > 0;
  k.lap = newLap;
  if (!k.finished && k.progress >= TOTAL_LAPS * TRACK.length) {
    k.finished = true;
    k.finishTime = raceTime;
  }

  const onSand = onShortcut(k.x, k.y);
  k.offroad = Math.abs(loc.side) > ROAD_HALF && !onSand;
  k.onSand = onSand && Math.abs(loc.side) > ROAD_HALF;

  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fwd = k.vx * fx + k.vy * fy;
  let lat = -k.vx * fy + k.vy * fx;

  if (k.spinT > 0) {
    k.spinT -= dt;
    k.angle += 9 * dt;
    fwd *= Math.max(0, 1 - 3.2 * dt);
    lat *= Math.max(0, 1 - 3.2 * dt);
    input = { throttle: 0, steer: 0, drift: false };
  }

  const boosting = k.boostT > 0;
  if (boosting) k.boostT -= dt;
  if (k.shieldT > 0) k.shieldT -= dt;

  let cap = boosting ? BOOST_SPEED : MAX_SPEED;
  if (k.offroad && !boosting) cap = 185;
  if (k.onSand && !boosting) cap = 300;
  if (!k.player) cap *= k.skill;

  if (input.throttle > 0) fwd += ACCEL * input.throttle * dt * (fwd < cap ? 1 : 0.15);
  else if (input.throttle < 0) fwd += (fwd > 12 ? -560 : -190) * dt;
  if (boosting) fwd += 520 * dt;
  fwd -= fwd * (k.offroad ? 0.9 : 0.22) * dt;
  if (fwd > cap) fwd = Math.max(cap, fwd - 260 * dt);
  if (fwd < -150) fwd = -150;

  const speedFrac = Math.min(1, Math.abs(fwd) / 240);
  k.drifting = !!input.drift && Math.abs(fwd) > 200 && Math.abs(input.steer) > 0.25 && k.spinT <= 0;
  if (k.spinT <= 0) {
    const turnRate = TURN * (k.drifting ? 1.45 : 1) * (0.35 + 0.65 * speedFrac);
    k.angle += input.steer * turnRate * dt * Math.sign(fwd || 1);
  }
  k.steerVis += (input.steer - k.steerVis) * Math.min(1, 10 * dt);

  if (k.drifting) {
    k.driftCharge = Math.min(1, k.driftCharge + dt / 1.15);
  } else if (k.driftCharge > 0) {
    if (k.driftCharge > 0.45) k.boostT = Math.max(k.boostT, 0.55 + k.driftCharge * 0.7);
    k.driftCharge = 0;
  }

  const grip = k.drifting ? 2.1 : 9.5;
  lat *= Math.exp(-grip * dt);
  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fwd - nfy * lat;
  k.vy = nfy * fwd + nfx * lat;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  k.speed = fwd;
  k.latSpeed = lat;
}

// Rival brain: chase a point ahead on the racing line, brake for curvature,
// wander lanes, grab crates, and use items when someone is in range.
export function aiInput(k, karts, dt) {
  k.laneT -= dt;
  if (k.laneT <= 0) { k.laneT = 2.5 + Math.random() * 4; k.lane = (Math.random() * 2 - 1) * 0.62; }
  // Mild rubber-banding keeps the pack honest without teleporting anyone.
  const player = karts.find((r) => r.player);
  const gap = player ? k.progress - player.progress : 0;
  const pace = gap > 900 ? 0.94 : gap < -900 ? 1.045 : 1;

  const look = 150 + Math.abs(k.speed) * 0.55;
  const target = pointAt(k.progress + look, k.lane);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  let diff = want - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const ahead = pointAt(k.progress + 430, k.lane);
  const curve = Math.abs(((ahead.angle - target.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  let throttle = curve > 0.85 && k.speed > 300 ? -0.4 : 1;
  if (Math.abs(diff) > 1.15 && k.speed > 240) throttle = -0.6;
  const drift = curve > 0.55 && k.speed > 300 && Math.abs(steer) > 0.6;
  return { throttle: throttle * pace, steer, drift };
}

// Soft kart-to-kart bumps: separate overlapping karts, trade a little speed.
export function collideKarts(karts) {
  const hits = [];
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 46 * 46 && d2 > 0.01) {
        const d = Math.sqrt(d2), push = (46 - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
          b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
          if (Math.abs(rel) > 130) hits.push(a.player || b.player);
        }
      }
    }
  }
  return hits;
}

export function standings(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
