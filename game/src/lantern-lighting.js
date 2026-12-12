// lantern-lighting.js — darkness with holes punched in it. The world is
// drawn fully, then a near-black blue veil covers it; radial gradients
// erase the veil around the lantern, the exit gate, and oil flasks, and a
// warm amber wash is laid back over the lantern's circle.

let veilCanvas = null;

export function drawDarknessVeil(ctx, state, viewW, viewH, lanternRadius, time) {
  if (!veilCanvas) veilCanvas = document.createElement('canvas');
  if (veilCanvas.width !== viewW || veilCanvas.height !== viewH) {
    veilCanvas.width = viewW; veilCanvas.height = viewH;
  }
  const v = veilCanvas.getContext('2d');
  v.globalCompositeOperation = 'source-over';
  v.clearRect(0, 0, viewW, viewH);
  v.fillStyle = 'rgba(4,6,16,0.94)';
  v.fillRect(0, 0, viewW, viewH);

  const flicker = 1 + 0.035 * Math.sin(time * 11) + 0.025 * Math.sin(time * 23 + 1.7);
  const px = state.player.x - state.camera.x;
  const py = state.player.y - state.camera.y;
  const r = lanternRadius * flicker;

  v.globalCompositeOperation = 'destination-out';
  punchHole(v, px, py, r, 1);
  // The exit gate glows through the dark from a little way off.
  punchHole(v, state.gate.x - state.camera.x, state.gate.y - state.camera.y, 150, 0.92);
  // Oil flasks glint faintly so a dead end can call to you.
  for (const flask of state.flasks) {
    if (flask.taken) continue;
    const fx = flask.x - state.camera.x, fy = flask.y - state.camera.y;
    if (fx < -80 || fy < -80 || fx > viewW + 80 || fy > viewH + 80) continue;
    punchHole(v, fx, fy, 62, 0.55);
  }
  ctx.drawImage(veilCanvas, 0, 0);

  // Warm wash inside the lantern circle.
  const warm = ctx.createRadialGradient(px, py, 8, px, py, r);
  warm.addColorStop(0, 'rgba(255,190,90,0.30)');
  warm.addColorStop(0.55, 'rgba(255,150,60,0.14)');
  warm.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = warm;
  ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();

  // Vignette to seat the scene.
  const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}

function punchHole(v, x, y, radius, strength) {
  const g = v.createRadialGradient(x, y, radius * 0.12, x, y, radius);
  g.addColorStop(0, 'rgba(0,0,0,' + strength + ')');
  g.addColorStop(0.62, 'rgba(0,0,0,' + (strength * 0.88) + ')');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  v.fillStyle = g;
  v.beginPath(); v.arc(x, y, radius, 0, Math.PI * 2); v.fill();
}

// Ember motes drifting up from the lantern flame.
export function updateAndDrawEmbers(ctx, state, dt, time) {
  const px = state.player.x - state.camera.x;
  const py = state.player.y - state.camera.y;
  if (dt > 0 && state.embers.length < 46 && Math.random() < 0.55) {
    state.embers.push({
      x: px + (Math.random() - 0.5) * 26, y: py - 6,
      vx: (Math.random() - 0.5) * 16, vy: -26 - Math.random() * 34,
      life: 1, size: 1.4 + Math.random() * 2.4,
    });
  }
  state.embers = state.embers.filter(e => (e.life -= dt * 0.55) > 0);
  for (const e of state.embers) {
    e.x += (e.vx + Math.sin(time * 3 + e.y * 0.05) * 9) * dt;
    e.y += e.vy * dt;
    ctx.fillStyle = 'rgba(255,' + Math.floor(150 + 70 * e.life) + ',60,' + (0.75 * e.life) + ')';
    ctx.beginPath(); ctx.arc(e.x, e.y, e.size * e.life, 0, Math.PI * 2); ctx.fill();
  }
}
