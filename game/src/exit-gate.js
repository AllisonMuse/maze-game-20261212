// exit-gate.js — the way out: a teal glowing gate, its light spilling into
// the dark, and a soft beacon glow at the screen edge pointing toward it
// so the exit always feels worth finding even before you can see it.

export function exitGatePosition(maze, tileSize) {
  return {
    x: (maze.cellW * 2 - 0.5) * tileSize,
    y: (maze.cellH * 2 - 0.5) * tileSize,
    tileX: maze.cellW * 2 - 1,
    tileY: maze.cellH * 2 - 1,
  };
}

export function drawExitGate(ctx, gate, camX, camY, time) {
  const x = gate.x - camX, y = gate.y - camY;
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.6);

  // Halo of teal light on the floor.
  const halo = ctx.createRadialGradient(x, y, 4, x, y, 120 * pulse);
  halo.addColorStop(0, 'rgba(64,255,196,0.55)');
  halo.addColorStop(0.5, 'rgba(32,220,170,0.22)');
  halo.addColorStop(1, 'rgba(32,220,170,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, 120 * pulse, 0, Math.PI * 2); ctx.fill();

  // Stone arch with a bright doorway.
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#123b33';
  ctx.strokeStyle = '#2ee6b0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 30); ctx.lineTo(-26, -8);
  ctx.quadraticCurveTo(-26, -38, 0, -38);
  ctx.quadraticCurveTo(26, -38, 26, -8);
  ctx.lineTo(26, 30); ctx.closePath();
  ctx.fill(); ctx.stroke();
  const door = ctx.createLinearGradient(0, -34, 0, 30);
  door.addColorStop(0, '#d8fff2');
  door.addColorStop(0.6, '#4dffc9');
  door.addColorStop(1, '#0e9c72');
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.moveTo(-16, 30); ctx.lineTo(-16, -6);
  ctx.quadraticCurveTo(-16, -28, 0, -28);
  ctx.quadraticCurveTo(16, -28, 16, -6);
  ctx.lineTo(16, 30); ctx.closePath();
  ctx.fill();
  // Star above the arch — the same star that marks the minimap.
  drawStar(ctx, 0, -52 + Math.sin(time * 3) * 3, 11, '#7dffd8');
  ctx.restore();
}

export function drawStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// When the gate is off-screen, its glow bleeds in from that screen edge
// with a small star — a compass made of light, not an arrow UI.
export function drawExitBeacon(ctx, state, viewW, viewH, time) {
  const gx = state.gate.x - state.camera.x;
  const gy = state.gate.y - state.camera.y;
  if (gx > -40 && gx < viewW + 40 && gy > -40 && gy < viewH + 40) return;
  const cx = viewW / 2, cy = viewH / 2;
  const angle = Math.atan2(gy - cy, gx - cx);
  const edgeX = Math.max(46, Math.min(viewW - 46, cx + Math.cos(angle) * viewW));
  const edgeY = Math.max(46, Math.min(viewH - 46, cy + Math.sin(angle) * viewH));
  const pulse = 0.7 + 0.3 * Math.sin(time * 2.6);
  const glow = ctx.createRadialGradient(edgeX, edgeY, 2, edgeX, edgeY, 150 * pulse);
  glow.addColorStop(0, 'rgba(64,255,196,0.5)');
  glow.addColorStop(1, 'rgba(64,255,196,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(edgeX, edgeY, 150 * pulse, 0, Math.PI * 2); ctx.fill();
  drawStar(ctx, edgeX, edgeY, 13, '#7dffd8');
  ctx.fillStyle = 'rgba(216,255,242,0.95)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', edgeX, edgeY + 34);
}
