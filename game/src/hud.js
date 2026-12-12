// hud.js — the always-on run readout: time, steps, depth, oil, flasks.
// Big bold numbers so the run reads even in a thumbnail screenshot.

import { roundRect } from './minimap.js';
import { OIL_MAX } from './oil-and-flasks.js';

export function formatRunTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
}

export function drawHud(ctx, state, viewH) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,22,0.88)';
  ctx.strokeStyle = 'rgba(255,190,90,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, 18, 18, 316, 148, 12);
  ctx.fill(); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb84d';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('⏱ TIME', 36, 48);
  ctx.fillText('👣 STEPS', 186, 48);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(formatRunTime(state.elapsed), 34, 86);
  ctx.fillText(String(state.steps), 184, 86);

  ctx.fillStyle = '#ffb84d';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('DEPTH ' + state.depth + ' / 3', 36, 116);
  ctx.fillText('🫙 FLASKS ' + state.flasksCollected, 186, 116);

  // Oil bar: amber when healthy, red and flashing when the dark closes in.
  ctx.fillStyle = '#ffb84d';
  ctx.fillText('OIL', 36, 146);
  const barX = 78, barW = 238, barY = 132, barH = 16;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, barX, barY, barW, barH, 8); ctx.fill();
  const frac = Math.max(0, state.oil / OIL_MAX);
  const low = state.oil < 22;
  ctx.fillStyle = low ? (Math.sin(state.time * 8) > 0 ? '#ff4d3d' : '#b92c1e') : '#ffab2e';
  if (frac > 0) { roundRect(ctx, barX, barY, Math.max(14, barW * frac), barH, 8); ctx.fill(); }
  if (state.oil <= 0) {
    ctx.fillStyle = '#ff6b57';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('LANTERN DYING — find oil!', 36, 186);
  }

  // Controls reminder along the bottom.
  ctx.fillStyle = 'rgba(8,10,22,0.72)';
  roundRect(ctx, 18, viewH - 44, 742, 30, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,233,196,0.92)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · Shift sprint (burns oil) · Space flare · Click = walk there · R restart depth · M mute', 32, viewH - 24);
  ctx.restore();
}
