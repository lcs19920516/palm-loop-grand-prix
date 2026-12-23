// Palm Loop Grand Prix — race director: countdown, laps, items, camera,
// particles, pause/restart, and deterministic ?shot= scenes for screenshots.

import { TRACK, TOTAL_LAPS, BOOST_PADS, pointAt } from './track.js';
import { RACERS, makeKart, resetGrid, stepKart, aiInput, collideKarts, standings } from './karts.js';
import { makeCrates, makeItemWorld, useItem, stepItems, cratePickup } from './items.js';
import { drawWorld, VIEW_W, VIEW_H } from './render.js';
import { drawHud, drawBanner, drawTitle, drawResults } from './hud.js';
import { unlockAudio, toggleMute, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  phase: 'title',           // title | countdown | racing | paused | results
  karts: RACERS.map((r, i) => makeKart(r, i)),
  crates: makeCrates(),
  world: makeItemWorld(),
  particles: [],
  order: [],
  raceTime: 0,
  countdown: 0,
  countShown: 4,
  banner: null,             // {text, sub, until, color}
  camera: { x: 0, y: -900, zoom: 0.62 },
  now: 0,
  lapStart: 0,
  bestLap: null,
  confettiDone: false,
};
state.order = standings(state.karts);
const player = () => state.karts.find((k) => k.player);

const keys = new Set();
let mouseSteer = 0, mouseDown = false;

function banner(text, sub = '', secs = 2.2, color) {
  state.banner = { text, sub, until: state.now + secs, color };
}

function startRace() {
  resetGrid(state.karts);
  state.crates = makeCrates();
  state.world = makeItemWorld();
  state.particles = [];
  state.raceTime = 0;
  state.lapStart = 0;
  state.bestLap = null;
  state.confettiDone = false;
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.countShown = 4;
  state.order = standings(state.karts);
  snapCameraToGrid();
}

function snapCameraToGrid() {
  const p = pointAt(-190, 0);
  state.camera = { x: p.x, y: p.y, zoom: 0.56 };
}

function playerInput() {
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  return {
    throttle: up || mouseDown ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0) + mouseSteer,
    drift: keys.has('shift'),
  };
}

function spawnParticles(x, y, n, color, speed = 160, life = 0.7, r = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.5 + Math.random()), maxLife: life, color, r: r * (0.6 + Math.random()),
    });
  }
}

function confetti() {
  const p = player();
  for (const color of ['#ffd60a', '#ff5d8f', '#4cc9f0', '#2ec4b6', '#ff8c1a']) {
    spawnParticles(p.x, p.y - 40, 26, color, 330, 1.5, 6);
  }
}

function tryUseItem(kart) {
  const used = useItem(kart, state.world, state.karts);
  if (!used) return;
  if (kart.player) {
    if (used === 'chili') sfx.boost();
    else if (used === 'bubble') sfx.shield();
    else if (used === 'star') sfx.launch();
    else sfx.pickup();
  }
  if (used === 'chili') spawnParticles(kart.x, kart.y, 14, '#ff8c1a', 200, 0.5, 6);
}

function update(dt) {
  state.now += dt;
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown - 0.6);
    if (shown !== state.countShown && shown >= 0) {
      state.countShown = shown;
      if (shown > 0) sfx.countBeep();
    }
    if (state.countdown <= 0.6 && state.phase === 'countdown') {
      state.phase = 'racing';
      banner('GO!', '', 1.1, '#2ec4b6');
      sfx.goBeep();
    }
    updateCamera(dt);
    return;
  }
  if (state.phase !== 'racing') { updateCamera(dt); return; }

  state.raceTime += dt;
  const nowSec = performance.now() / 1000;

  for (const k of state.karts) {
    const input = k.player ? playerInput() : aiInput(k, state.karts, dt);
    stepKart(k, input, dt, state.raceTime);

    // Boost pads.
    for (const pad of BOOST_PADS) {
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 52 && k.boostT < 0.4) {
        k.boostT = 1.15;
        if (k.player) { sfx.boost(); banner('', '', 0); state.banner = null; }
        spawnParticles(k.x, k.y, 8, '#ffd60a', 170, 0.4, 5);
      }
    }
    // Item crates.
    const pos = state.order.indexOf(k) + 1;
    if (cratePickup(state.crates, k, nowSec, pos, state.karts.length) && k.player) sfx.pickup();
    // AI item use on a timer when it matters.
    if (!k.player && k.item) {
      k.itemT -= dt;
      if (k.itemT <= 0) { k.itemT = 2.5 + Math.random() * 5; tryUseItem(k); }
    }
    // Drift smoke and off-road dust.
    if (k.drifting && Math.random() < 0.75) {
      state.particles.push({
        x: k.x - Math.cos(k.angle) * 26, y: k.y - Math.sin(k.angle) * 26,
        vx: -k.vx * 0.12, vy: -k.vy * 0.12 - 22,
        life: 0.55, maxLife: 0.55,
        color: k.driftCharge > 0.45 ? '#ffd60a' : 'rgba(240,240,240,.9)', r: 7,
      });
    }
    if (k.offroad && Math.abs(k.speed) > 120 && Math.random() < 0.5) {
      spawnParticles(k.x, k.y, 1, '#8a9a5b', 90, 0.5, 6);
    }
    if (k.lapChanged && k.player && !k.finished) {
      const lapTime = state.raceTime - state.lapStart;
      state.lapStart = state.raceTime;
      if (state.bestLap === null || lapTime < state.bestLap) state.bestLap = lapTime;
      sfx.lap();
      banner(k.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${k.lap}`, '', 1.8);
    }
  }

  const bumps = collideKarts(state.karts);
  if (bumps.includes(true)) sfx.bump();

  const events = stepItems(state.world, state.karts, dt, nowSec);
  for (const e of events) {
    if (e.kart.player) { if (e.type === 'spun') sfx.spin(); else sfx.shield(); }
    else if (e.type === 'spun') sfx.hit();
    spawnParticles(e.kart.x, e.kart.y, 16, e.type === 'spun' ? '#ffd60a' : '#4cc9f0', 230, 0.6, 6);
  }

  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.life -= dt / p.maxLife;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  state.order = standings(state.karts);
  const me = player();
  if (me.finished && state.phase === 'racing') {
    if (!state.confettiDone) { confetti(); state.confettiDone = true; }
    sfx.fanfare();
    banner('FINISH!', '', 2.4);
    state.phase = 'results';
    state.resultsAt = state.now;
  }
  updateCamera(dt);
}

function updateCamera(dt) {
  const me = player();
  const racing = state.phase === 'racing' || state.phase === 'results' || state.phase === 'paused';
  const targetZoom = racing ? 0.92 : 0.56;
  const lead = racing ? 0.32 : 0;
  const tx = me.x + me.vx * lead, ty = me.y + me.vy * lead;
  const ease = Math.min(1, (racing ? 3.4 : 1.6) * dt);
  state.camera.x += (tx - state.camera.x) * ease;
  state.camera.y += (ty - state.camera.y) * ease;
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, 1.8 * dt);
}

// ---- deterministic screenshot scenes (real renders of this same code) ----
function placeKart(k, progress, lane, opts = {}) {
  const p = pointAt(progress, lane);
  k.x = p.x; k.y = p.y; k.angle = p.angle;
  k.progress = progress;
  k.lastS = ((progress % TRACK.length) + TRACK.length) % TRACK.length;
  k.lap = Math.min(TOTAL_LAPS, Math.floor(Math.max(0, progress) / TRACK.length) + 1);
  Object.assign(k, opts);
}

function setupShot(name) {
  state.phase = 'racing';
  state.now = 12.4;
  if (name === 'grid') {
    resetGrid(state.karts);
    state.phase = 'countdown';
    state.countdown = 2.6;
    state.countShown = 3;
    state.raceTime = 0;
    snapCameraToGrid();
    player().item = null;
  } else if (name === 'race') {
    const base = TRACK.length * 1.34;
    const lanes = [-0.5, 0.42, -0.12, 0.18, -0.68, 0.66, -0.3, 0.05];
    const gaps = [210, 130, 60, 0, -95, -180, -270, -370];
    state.karts.forEach((k, i) => placeKart(k, base + gaps[i], lanes[i], {
      speed: 390, item: [null, 'bubble', null, 'chili', null, 'star', null, null][i],
    }));
    player().boostT = 1.2;
    state.karts[2].shieldT = 5;
    state.raceTime = 41.2;
    state.camera = { x: player().x + 90, y: player().y - 30, zoom: 0.92 };
    spawnParticles(player().x - 60, player().y + 30, 18, '#ffffff', 120, 0.8, 7);
    player().driftCharge = 0.8;
  } else if (name === 'finish') {
    const line = TOTAL_LAPS * TRACK.length;
    const gaps = [-150, -260, -90, 26, -380, -470, -560, -660];
    const lanes = [-0.45, 0.5, 0.12, -0.08, -0.66, 0.68, -0.25, 0.3];
    state.karts.forEach((k, i) => placeKart(k, line + gaps[i], lanes[i], { speed: 430 }));
    player().finished = true;
    player().finishTime = 86.4;
    player().boostT = 0.9;
    state.raceTime = 86.4;
    state.bestLap = 27.8;
    state.camera = { x: player().x - 40, y: player().y, zoom: 0.78 };
    confetti();
    banner('FINISH!', 'You cross the line first!', 99);
  } else if (name === 'podium') {
    const line = TOTAL_LAPS * TRACK.length;
    const times = [88.1, 89.4, 87.2, 86.4, 90.8, 92.3, 94.0, 95.6];
    state.karts.forEach((k, i) => {
      placeKart(k, line + 300 - i * 60, (i % 3 - 1) * 0.45, { speed: 200 });
      k.finished = true;
      k.finishTime = times[i];
    });
    state.phase = 'results';
    state.raceTime = 86.4;
    state.bestLap = 27.8;
    state.camera = { x: player().x, y: player().y, zoom: 0.7 };
  }
  state.order = standings(state.karts);
}

function draw() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, state, state.now);
  if (state.phase !== 'title' && state.phase !== 'results') drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'countdown') {
    const n = Math.ceil(state.countdown - 0.6);
    if (n >= 1 && n <= 3) drawBanner(ctx, String(n), 'Get ready…');
  }
  if (state.banner && state.now < state.banner.until && state.banner.text) {
    drawBanner(ctx, state.banner.text, state.banner.sub, state.banner.color);
  }
  if (state.phase === 'paused') drawBanner(ctx, 'PAUSED', 'Press P to resume');
  if (state.phase === 'results') drawResults(ctx, state);
  if (isMuted()) {
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.font = '700 16px Arial, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', VIEW_W - 20, VIEW_H - 44);
  }
}

// ---- input ----
addEventListener('keydown', (e) => {
  unlockAudio();
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  keys.add(key === ' ' ? 'space' : key);
  if (key === 'enter' && (state.phase === 'title' || state.phase === 'results')) startRace();
  if (key === 'r' && state.phase !== 'title') startRace();
  if (key === 'p' && state.phase === 'racing') state.phase = 'paused';
  else if (key === 'p' && state.phase === 'paused') state.phase = 'racing';
  if (key === 'm') toggleMute();
  if (key === ' ' && state.phase === 'racing') tryUseItem(player());
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase() === ' ' ? 'space' : e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * VIEW_W;
  const y = (e.clientY - rect.top) / rect.height * VIEW_H;
  if (state.phase === 'title' && Math.abs(x - VIEW_W / 2) < 200 && Math.abs(y - 560) < 52) { startRace(); return; }
  if (state.phase === 'results') { startRace(); return; }
  mouseDown = true;
  mouseSteer = x < VIEW_W / 2 ? -0.85 : 0.85;
  if (y > VIEW_H - 140 && x < 230) tryUseItem(player());
});
addEventListener('pointerup', () => { mouseDown = false; mouseSteer = 0; });

// ---- boot ----
if (shot) {
  setupShot(shot);
  draw();
} else {
  snapCameraToGrid();
  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(0.033, (t - last) / 1000);
    last = t;
    if (state.phase !== 'paused') update(dt);
    else state.now += dt;
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
