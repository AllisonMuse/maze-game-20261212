// title-and-win-screens.js — title card, depth-descent card, and the win
// screen with run stats and a grade. Drawn over the live maze so the game
// is visible behind every screen.

import { roundRect } from './minimap.js';
import { formatRunTime } from './hud.js';
import { drawStar } from './exit-gate.js';

export function gradeForRun(elapsed, steps, flasks) {
  const score = elapsed + steps * 0.22 - flasks * 6;
  if (score < 330) return 'S';
  if (score < 450) return 'A';
  if (score < 600) return 'B';
  return 'C';
}

export function drawTitleScreen(ctx, viewW, viewH, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,16,0.55)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  // Lantern glow behind the title.
  const glow = ctx.createRadialGradient(viewW / 2, 240, 10, viewW / 2, 240, 380);
  glow.addColorStop(0, 'rgba(255,170,60,0.38)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.fillStyle = '#ffcf7d';
  ctx.font = '900 96px Georgia, serif';
  ctx.shadowColor = 'rgba(255,140,30,0.8)';
  ctx.shadowBlur = 34;
  ctx.fillText('EMBERLIGHT', viewW / 2, 252);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '600 27px system-ui, sans-serif';
  ctx.fillText('the lantern maze — three depths down, one flame between you and the dark', viewW / 2, 302);

  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,246,224,0.95)';
  const lines = [
    'Your lantern burns oil as you walk — wrong turns cost light.',
    'Grab oil flasks in dead ends, watch the map fill in,',
    'and follow the teal glow to the exit gate. ★',
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, 372 + i * 34));

  ctx.fillStyle = 'rgba(8,10,22,0.85)';
  ctx.strokeStyle = 'rgba(255,190,90,0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, viewW / 2 - 360, 492, 720, 86, 14);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · Shift sprint · Space flare · Click = walk there', viewW / 2, 528);
  ctx.fillText('R restart depth · M mute', viewW / 2, 558);

  const blink = 0.65 + 0.35 * Math.sin(time * 3.2);
  ctx.fillStyle = 'rgba(255,207,125,' + blink + ')';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('▶  Click or press Enter to descend', viewW / 2, 652);
  ctx.restore();
}

export function drawDepthCard(ctx, viewW, viewH, depth, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(3,4,12,0.88)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf7d';
  ctx.font = '900 72px Georgia, serif';
  ctx.fillText('DEPTH ' + depth, viewW / 2, viewH / 2 - 8);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '600 26px system-ui, sans-serif';
  const sub = depth === 2 ? 'the dark deepens — the maze grows' :
    depth === 3 ? 'the deepest dark — the last gate waits' : 'light your lantern';
  ctx.fillText(sub, viewW / 2, viewH / 2 + 44);
  ctx.restore();
}

export function drawWinScreen(ctx, state, viewW, viewH, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,14,0.62)';
  ctx.fillRect(0, 0, viewW, viewH);
  const panelW = 620, panelH = 470;
  const px = (viewW - panelW) / 2, py = (viewH - panelH) / 2;
  ctx.fillStyle = 'rgba(8,14,22,0.94)';
  ctx.strokeStyle = '#2ee6b0';
  ctx.lineWidth = 3;
  roundRect(ctx, px, py, panelW, panelH, 20);
  ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  drawStar(ctx, viewW / 2, py + 62, 24 + Math.sin(time * 3) * 2, '#2ee6b0');
  ctx.fillStyle = '#d8fff2';
  ctx.font = '900 58px Georgia, serif';
  ctx.fillText('YOU ESCAPED!', viewW / 2, py + 140);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('three depths, one flame — still burning', viewW / 2, py + 178);

  const grade = gradeForRun(state.elapsed, state.steps, state.flasksCollected);
  ctx.fillStyle = '#ffcf7d';
  ctx.font = '900 92px Georgia, serif';
  ctx.shadowColor = 'rgba(255,140,30,0.75)';
  ctx.shadowBlur = 26;
  ctx.fillText(grade, viewW / 2, py + 282);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffb84d';
  ctx.fillText('GRADE', viewW / 2, py + 310);

  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('⏱ ' + formatRunTime(state.elapsed) + '    👣 ' + state.steps + ' steps    🫙 ' + state.flasksCollected + ' flasks',
    viewW / 2, py + 362);
  const blink = 0.65 + 0.35 * Math.sin(time * 3.2);
  ctx.fillStyle = 'rgba(125,255,216,' + blink + ')';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press Enter to play again', viewW / 2, py + 420);
  ctx.restore();
}
