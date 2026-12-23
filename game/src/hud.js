// HUD and screens: lap counter, live position, standings tower, minimap,
// item slot, countdown, banners and the podium results panel.

import { TRACK, TOTAL_LAPS } from './track.js';
import { ITEM_DEFS, drawItemIcon } from './items.js';
import { VIEW_W, VIEW_H } from './render.js';

export function fmtTime(sec) {
  if (sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(18,18,36,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawMinimap(ctx, state) {
  const x = VIEW_W - 252, y = VIEW_H - 252, w = 228, h = 228;
  panel(ctx, x, y, w, h, 0.5);
  const sx = (v) => x + w / 2 + v * 0.046;
  const sy = (v) => y + h / 2 + v * 0.046;
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  TRACK.samples.forEach((p, i) => { if (i % 4 === 0) ctx[i ? 'lineTo' : 'moveTo'](sx(p.x), sy(p.y)); });
  ctx.closePath(); ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k.player ? '#ffffff' : 'rgba(0,0,0,.5)';
    ctx.lineWidth = k.player ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.player ? 8 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

function drawStandings(ctx, state) {
  panel(ctx, 18, 108, 196, 8 * 30 + 16);
  ctx.font = '700 19px Arial, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  state.order.forEach((k, i) => {
    const y = 108 + 23 + i * 30;
    if (k.player) {
      ctx.fillStyle = 'rgba(255,214,10,.28)';
      ctx.beginPath(); ctx.roundRect(24, y - 13, 184, 26, 8); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${i + 1}`, 34, y);
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(58, y - 8, 22, 16, 5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(k.finished ? `${k.name} 🏁` : k.name, 88, y);
  });
}

export function drawHud(ctx, state) {
  const player = state.karts.find((k) => k.player);
  const pos = state.order.indexOf(player) + 1;

  // Lap + position, top-left, readable at thumbnail size.
  panel(ctx, 18, 16, 300, 80);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 40px Arial, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText(`TIME ${fmtTime(state.raceTime)}`, 34, 78);
  panel(ctx, VIEW_W - 218, 16, 200, 80);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = '900 44px Arial, sans-serif';
  ctx.fillText(`${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'}`, VIEW_W - 140, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillText(`of ${state.karts.length}`, VIEW_W - 140, 78);
  ctx.fillStyle = player.color;
  ctx.beginPath(); ctx.roundRect(VIEW_W - 208, 34, 34, 24, 7); ctx.fill();

  drawStandings(ctx, state);
  drawMinimap(ctx, state);

  // Item slot + speed, bottom-left.
  panel(ctx, 18, VIEW_H - 128, 196, 110);
  ctx.textAlign = 'center';
  if (player.item) {
    const def = ITEM_DEFS[player.item];
    drawItemIcon(ctx, player.item, 116, VIEW_H - 94, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 17px Arial, sans-serif';
    ctx.fillText(def.label, 116, VIEW_H - 48);
    ctx.fillStyle = '#ffd60a';
    ctx.font = '700 15px Arial, sans-serif';
    ctx.fillText('[SPACE] use', 116, VIEW_H - 28);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = '700 19px Arial, sans-serif';
    ctx.fillText('ITEM', 116, VIEW_H - 92);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillText('grab a ? crate', 116, VIEW_H - 58);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px Arial, sans-serif';
  ctx.fillText(`${Math.round(Math.abs(player.speed) * 0.32)}`, VIEW_W - 292, VIEW_H - 52);
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillText('km/h', VIEW_W - 292, VIEW_H - 24);
  if (player.driftCharge > 0.05) {
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.beginPath(); ctx.roundRect(VIEW_W - 452, VIEW_H - 96, 160, 14, 7); ctx.fill();
    ctx.fillStyle = player.driftCharge > 0.45 ? '#ffd60a' : '#4cc9f0';
    ctx.beginPath(); ctx.roundRect(VIEW_W - 452, VIEW_H - 96, 160 * player.driftCharge, 14, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '700 14px Arial, sans-serif';
    ctx.fillText('DRIFT BOOST', VIEW_W - 292, VIEW_H - 108);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillText('WASD / Arrows drive · SHIFT drift · SPACE item · P pause · R restart · M mute', VIEW_W / 2, VIEW_H - 16);
}

export function drawBanner(ctx, text, sub, color = '#ffd60a') {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 92px Arial, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = '#22223b';
  ctx.strokeText(text, VIEW_W / 2, 190);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, 190);
  if (sub) {
    ctx.font = '700 30px Arial, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeText(sub, VIEW_W / 2, 258);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, VIEW_W / 2, 258);
  }
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(16,14,40,.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 96px Arial, sans-serif';
  ctx.lineWidth = 16; ctx.strokeStyle = '#22223b';
  ctx.strokeText('PALM LOOP', VIEW_W / 2, 150);
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('PALM LOOP', VIEW_W / 2, 150);
  ctx.font = '900 54px Arial, sans-serif';
  ctx.strokeText('GRAND PRIX', VIEW_W / 2, 228);
  ctx.fillStyle = '#ff8c1a';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 228);
  ctx.font = '700 26px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('8 karts · 3 laps · items, drifts and one sandy shortcut', VIEW_W / 2, 292);
  // Start button (also clickable with the mouse).
  const pulse = 1 + Math.sin(state.now * 4) * 0.03;
  ctx.save();
  ctx.translate(VIEW_W / 2, 560);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.roundRect(-190, -42, 380, 84, 20); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px Arial, sans-serif';
  ctx.fillText('START RACE', 0, 2);
  ctx.restore();
  ctx.font = '600 20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.fillText('Press ENTER or click START · WASD drive · SHIFT drift · SPACE item', VIEW_W / 2, 648);
}

export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(16,14,40,.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = state.karts.find((k) => k.player);
  const pos = state.order.indexOf(player) + 1;
  panel(ctx, VIEW_W / 2 - 330, 92, 660, 520, 0.88);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 58px Arial, sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd60a' : '#ffffff';
  ctx.fillText(pos === 1 ? '🏆 YOU WIN!' : `FINISHED ${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'}`, VIEW_W / 2, 152);
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`Your time ${fmtTime(player.finishTime)} · Best lap ${fmtTime(state.bestLap)}`, VIEW_W / 2, 202);
  // Podium blocks for the top three.
  const heights = [86, 58, 40], order = [1, 0, 2];
  order.forEach((rank, col) => {
    const k = state.order[rank];
    if (!k) return;
    const x = VIEW_W / 2 - 210 + col * 150, base = 392, h = heights[rank];
    ctx.fillStyle = ['#ffd60a', '#ced4da', '#e09f3e'][rank];
    ctx.beginPath(); ctx.roundRect(x, base - h, 120, h, 8); ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(x + 28, base - h - 40, 64, 34, 10); ctx.fill();
    ctx.fillStyle = '#22223b';
    ctx.font = '900 34px Arial, sans-serif';
    ctx.fillText(String(rank + 1), x + 60, base - h / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 19px Arial, sans-serif';
    ctx.fillText(k.name, x + 60, base + 22);
  });
  ctx.font = '700 21px Arial, sans-serif'; ctx.textAlign = 'left';
  state.order.forEach((k, i) => {
    const x = VIEW_W / 2 - 280 + (i % 2) * 300;
    const y = 452 + Math.floor(i / 2) * 34;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(x, y - 10, 26, 20, 6); ctx.fill();
    ctx.fillStyle = k.player ? '#ffd60a' : '#ffffff';
    ctx.fillText(`${i + 1}. ${k.name}  ${k.finishTime ? fmtTime(k.finishTime) : 'racing…'}`, x + 38, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText('Press R or ENTER to race again', VIEW_W / 2, 578);
}
