// minimap.js — the map that fills as you explore. Explored corridors glow
// warm, explored walls sit dark, unexplored stone is near-black. The exit
// star and seen oil flasks are marked; the player is a pulsing amber dot.

import { drawStar } from './exit-gate.js';

export const MINIMAP = { x: 1280 - 272, y: 18, w: 254, h: 196 };

export function markExploredAround(state, worldX, worldY, tileSize, radiusTiles) {
  const cx = Math.floor(worldX / tileSize), cy = Math.floor(worldY / tileSize);
  const r = Math.ceil(radiusTiles);
  for (let ty = cy - r; ty <= cy + r; ty++) {
    for (let tx = cx - r; tx <= cx + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= state.maze.tileW || ty >= state.maze.tileH) continue;
      const dx = tx - cx, dy = ty - cy;
      if (dx * dx + dy * dy <= radiusTiles * radiusTiles) {
        state.explored[ty * state.maze.tileW + tx] = 1;
      }
    }
  }
}

export function exploredFraction(state) {
  // Fraction of corridor floor seen (walls around it don't count).
  let seen = 0, floors = 0;
  for (let i = 0; i < state.explored.length; i++) {
    if (state.maze.solid[i] === 0) { floors++; if (state.explored[i]) seen++; }
  }
  return floors ? seen / floors : 0;
}

export function drawMinimap(ctx, state, tileSize, time) {
  const { x, y, w, h } = MINIMAP;
  ctx.save();
  // Panel
  ctx.fillStyle = 'rgba(8,10,22,0.88)';
  ctx.strokeStyle = 'rgba(255,190,90,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 8, y - 8, w + 16, h + 34, 12);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — fills as you explore', x, y + h + 20);
  const pct = Math.round(exploredFraction(state) * 100);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffbe5a';
  ctx.fillText(pct + '%', x + w, y + h + 20);

  const maze = state.maze;
  const scale = Math.min(w / maze.tileW, h / maze.tileH);
  const ox = x + (w - maze.tileW * scale) / 2;
  const oy = y + (h - maze.tileH * scale) / 2;
  const cell = Math.max(2, Math.ceil(scale));

  for (let ty = 0; ty < maze.tileH; ty++) {
    for (let tx = 0; tx < maze.tileW; tx++) {
      const idx = ty * maze.tileW + tx;
      if (!state.explored[idx]) continue;
      const solid = maze.solid[idx] === 1;
      ctx.fillStyle = solid ? '#232c47' : '#e8b96a';
      ctx.fillRect(ox + tx * scale, oy + ty * scale, cell, cell);
    }
  }
  // Seen, untaken flasks: amber dots.
  for (const flask of state.flasks) {
    if (flask.taken || !flask.seen) continue;
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath();
    ctx.arc(ox + (flask.x / tileSize) * scale, oy + (flask.y / tileSize) * scale, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Exit star — always marked, worth finding.
  drawStar(ctx, ox + (state.gate.tileX + 0.5) * scale, oy + (state.gate.tileY + 0.5) * scale,
    8 + Math.sin(time * 3) * 1.2, '#2ee6b0');
  // Player dot, pulsing.
  const px = ox + (state.player.x / tileSize) * scale;
  const py = oy + (state.player.y / tileSize) * scale;
  ctx.fillStyle = 'rgba(255,170,60,0.35)';
  ctx.beginPath(); ctx.arc(px, py, 8 + Math.sin(time * 4) * 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = '#ff9a2e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
