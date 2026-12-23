// All drawing: sunset coast circuit, karts, items and particles.
// Camera follows the player (north-up), zooming out on the start grid so
// every kart on the grid is visible in the opening shot.

import { TRACK, ROAD_HALF, SHORTCUT, BOOST_PADS, pointAt } from './track.js';
import { drawItemIcon } from './items.js';

export const VIEW_W = 1280, VIEW_H = 720;

// Deterministic scenery so every run of the game looks the same.
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const TREES = (() => {
  const rand = seeded(20261223);
  const out = [];
  for (let i = 0; i < 900 && out.length < 240; i++) {
    const x = (rand() * 2 - 1) * 2700, y = (rand() * 2 - 1) * 2450;
    let near = Infinity;
    for (let j = 0; j < TRACK.samples.length; j += 6) {
      const p = TRACK.samples[j];
      near = Math.min(near, Math.hypot(x - p.x, y - p.y));
    }
    if (near > ROAD_HALF + 55) out.push({ x, y, r: 20 + rand() * 26, palm: rand() < 0.45, hue: rand() });
  }
  return out;
})();

function pathFromSamples(ctx, step = 2) {
  const s = TRACK.samples;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = step; i < s.length; i += step) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}

function drawGround(ctx, cam) {
  // Mown grass stripes + a sandy beach band on the west edge and a pond.
  ctx.fillStyle = '#58a34c';
  ctx.fillRect(cam.x - cam.w / 2, cam.y - cam.h / 2, cam.w, cam.h);
  ctx.fillStyle = '#4f9a44';
  const stripe = 150;
  const x0 = Math.floor((cam.x - cam.w / 2) / stripe) * stripe;
  for (let x = x0; x < cam.x + cam.w / 2; x += stripe * 2) {
    ctx.fillRect(x, cam.y - cam.h / 2, stripe, cam.h);
  }
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.ellipse(-2560, 110, 770, 2250, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#37b6d9';
  ctx.beginPath(); ctx.ellipse(-2970, 70, 770, 2340, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5cc8e6';
  ctx.beginPath(); ctx.ellipse(140, 110, 540, 380, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8fd8ef';
  ctx.beginPath(); ctx.ellipse(50, 40, 340, 220, -0.4, 0, Math.PI * 2); ctx.fill();
}

function drawShortcut(ctx) {
  const { a, b, mid } = SHORTCUT;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c9a35f';
  ctx.lineWidth = ROAD_HALF * 1.35;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#dcb877';
  ctx.lineWidth = ROAD_HALF * 1.12;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y); ctx.stroke();
  ctx.fillStyle = 'rgba(120,85,35,.55)';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.save();
  ctx.translate(mid.x, mid.y);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  ctx.textAlign = 'center';
  ctx.fillText('SHORTCUT →', 0, 10);
  ctx.restore();
}

function drawRoad(ctx) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Kerbs: alternating red/white segments just outside the asphalt.
  const s = TRACK.samples;
  for (let i = 0; i < s.length; i += 4) {
    const a = s[i], b = s[(i + 4) % s.length];
    ctx.strokeStyle = (i / 4) % 2 ? '#e63946' : '#f8f9fa';
    ctx.lineWidth = ROAD_HALF * 2 + 26;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  pathFromSamples(ctx);
  ctx.strokeStyle = '#3d405b';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  pathFromSamples(ctx);
  ctx.strokeStyle = '#464a68';
  ctx.lineWidth = ROAD_HALF * 2 - 26;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 40]);
  pathFromSamples(ctx);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx) {
  const p = pointAt(0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const cols = 8, rows = 3, w = (ROAD_HALF * 2) / cols, h = 17;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#16161e' : '#ffffff';
      ctx.fillRect(-h * rows / 2 + r * h, -ROAD_HALF + c * w, h, w);
    }
  }
  // Painted grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 5;
  for (let row = 0; row < 4; row++) {
    for (const lane of [-0.45, 0.45]) {
      const gx = -76 - row * 98, gy = lane * ROAD_HALF * 0.72;
      ctx.strokeRect(gx - 34, gy - 27, 68, 54);
    }
  }
  ctx.restore();
  // Start gantry with the circuit name.
  const left = pointAt(0, -1.25), right = pointAt(0, 1.25);
  ctx.strokeStyle = '#22223b'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(right.x, right.y); ctx.stroke();
  ctx.fillStyle = '#ff8c1a';
  for (const e of [left, right]) { ctx.beginPath(); ctx.arc(e.x, e.y, 20, 0, Math.PI * 2); ctx.fill(); }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PALM LOOP', 0, 12);
  ctx.restore();
}

function drawBoostPads(ctx, now) {
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + 0.25 * Math.sin(now * 6);
    ctx.fillStyle = `rgba(255,140,26,${0.85 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(-42, -34); ctx.lineTo(6, 0); ctx.lineTo(-42, 34); ctx.lineTo(-18, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,214,10,${pulse})`;
    ctx.beginPath();
    ctx.moveTo(-8, -34); ctx.lineTo(40, 0); ctx.lineTo(-8, 34); ctx.lineTo(16, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawScenery(ctx, cam) {
  for (const t of TREES) {
    if (Math.abs(t.x - cam.x) > cam.w / 2 + 80 || Math.abs(t.y - cam.y) > cam.h / 2 + 80) continue;
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + 10, t.r, t.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    if (t.palm) {
      ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + t.hue * 3;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.quadraticCurveTo(t.x + Math.cos(a) * t.r, t.y + Math.sin(a) * t.r - 8,
          t.x + Math.cos(a) * t.r * 1.5, t.y + Math.sin(a) * t.r * 1.5 + 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.arc(t.x, t.y, 7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = t.hue < 0.5 ? '#2d6a4f' : '#40916c';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Grandstand by the start straight.
  const g = pointAt(TRACK.length * 0.985, -2.85);
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.angle);
  ctx.fillStyle = '#22223b'; ctx.fillRect(-190, -52, 380, 104);
  const rand = seeded(77);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = ['#ffd60a', '#ff5d8f', '#4cc9f0', '#f8f9fa', '#ff8c1a'][i % 5];
    ctx.fillRect(-180 + rand() * 360, -44 + rand() * 88, 7, 7);
  }
  ctx.fillStyle = '#e63946'; ctx.fillRect(-200, -66, 400, 16);
  ctx.restore();
}

function drawCrates(ctx, crates, now) {
  for (const c of crates) {
    if (now < c.readyAt) continue;
    const bob = Math.sin(now * 3.2 + c.bob) * 5;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(now * 1.6 + c.bob);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#ffe66d'); grad.addColorStop(0.5, '#ff8c1a'); grad.addColorStop(1, '#ff5d8f');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -27); ctx.lineTo(27, 0); ctx.lineTo(0, 27); ctx.lineTo(-27, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.rotate(-(now * 1.6 + c.bob));
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawKart(ctx, k, now) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow + boost flames under the body.
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(5, 8, 34, 24, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  if (k.boostT > 0) {
    const flick = 34 + Math.sin(now * 40 + k.slot * 9) * 12;
    for (const oy of [-11, 11]) {
      const grad = ctx.createLinearGradient(-30, oy, -30 - flick - 26, oy);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff8c1a'); grad.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-28, oy - 8); ctx.lineTo(-30 - flick - 26, oy); ctx.lineTo(-28, oy + 8);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels.
  ctx.fillStyle = '#16161e';
  for (const [wx, wy] of [[20, -24], [20, 24], [-20, -25], [-20, 25]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(k.steerVis * 0.42);
    ctx.beginPath(); ctx.roundRect(-11, -7, 22, 14, 5); ctx.fill();
    ctx.fillStyle = '#adb5bd'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16161e';
    ctx.restore();
  }
  // Body: nose, side pods, seat, spoiler.
  ctx.fillStyle = k.dark;
  ctx.beginPath(); ctx.roundRect(-34, -27, 16, 54, 6); ctx.fill();          // spoiler
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.roundRect(-26, -21, 56, 42, 13); ctx.fill();        // tub
  ctx.beginPath();
  ctx.moveTo(24, -15); ctx.lineTo(46, -6); ctx.lineTo(46, 6); ctx.lineTo(24, 15);
  ctx.closePath(); ctx.fill();                                              // nose
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.roundRect(2, -6, 30, 12, 6); ctx.fill();            // stripe
  ctx.fillStyle = '#22223b';
  ctx.beginPath(); ctx.roundRect(-20, -14, 24, 28, 8); ctx.fill();         // seat
  // Driver: suit + helmet with visor.
  ctx.fillStyle = k.dark;
  ctx.beginPath(); ctx.arc(-8, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.arc(-6, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath(); ctx.arc(-1, 0, 7.5, -1.15, 1.15); ctx.lineTo(-1, 0); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.slot + 1), -27, 0);
  ctx.restore();

  if (k.shieldT > 0) {
    ctx.strokeStyle = `rgba(76,201,240,${0.65 + 0.3 * Math.sin(now * 7)})`;
    ctx.lineWidth = 5;
    ctx.fillStyle = 'rgba(76,201,240,.14)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // Name plate (player gets a bouncing marker instead).
  ctx.font = '700 17px Arial, sans-serif'; ctx.textAlign = 'center';
  if (k.player) {
    const bob = Math.sin(now * 5) * 4;
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = '#22223b'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(k.x - 13, k.y - 62 + bob); ctx.lineTo(k.x + 13, k.y - 62 + bob); ctx.lineTo(k.x, k.y - 44 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(20,20,35,.55)';
    const w = ctx.measureText(k.name).width + 14;
    ctx.beginPath(); ctx.roundRect(k.x - w / 2, k.y - 58, w, 22, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(k.name, k.x, k.y - 42);
  }
  if (k.item) drawItemIcon(ctx, k.item, k.x + 34, k.y - 36, 30);
}

function drawItemWorld(ctx, world, now) {
  for (const s of world.slicks) {
    ctx.fillStyle = 'rgba(28,28,40,.82)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 34, 24, s.x % 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(140,180,255,.35)';
    ctx.beginPath(); ctx.ellipse(s.x - 9, s.y - 6, 13, 7, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const star of world.stars) {
    ctx.save();
    ctx.translate(star.x, star.y);
    ctx.rotate(now * 9);
    ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#ff8c1a'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 24, a = (i / 10) * Math.PI * 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  for (const b of world.bursts) {
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 1 - b.t / 0.55;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(b.x, b.y, 20 + b.t * 130, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export function drawWorld(ctx, state, now) {
  const cam = state.camera;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const view = { x: cam.x, y: cam.y, w: VIEW_W / cam.zoom + 200, h: VIEW_H / cam.zoom + 200 };
  drawGround(ctx, view);
  drawShortcut(ctx);
  drawRoad(ctx);
  drawStartLine(ctx);
  drawBoostPads(ctx, now);
  drawScenery(ctx, view);
  drawItemWorld(ctx, state.world, now);
  drawCrates(ctx, state.crates, now);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, now);
  ctx.restore();
  // Sunset vignette.
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  grad.addColorStop(0, 'rgba(255,140,66,0)');
  grad.addColorStop(1, 'rgba(70,20,80,.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
