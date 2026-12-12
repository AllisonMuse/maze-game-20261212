// main.js — EMBERLIGHT boot, game state, main loop, and world rendering.
// Dark stone maze, one lantern, three depths: oil drains as you walk,
// flasks hide in dead ends, the minimap fills in, the exit gate glows.

import { generateMaze, findTilePath } from './maze-generator.js';
import { TILE, movePlayer, setClickWaypoint, followWaypoint } from './player-movement.js';
import { placeOilFlasks, lanternRadiusForOil, drainOil, collectFlaskIfNear, OIL_START, FLARE_COST } from './oil-and-flasks.js';
import { exitGatePosition, drawExitGate, drawExitBeacon } from './exit-gate.js';
import { drawDarknessVeil, updateAndDrawEmbers } from './lantern-lighting.js';
import { drawMinimap, markExploredAround, exploredFraction } from './minimap.js';
import { drawHud } from './hud.js';
import { drawTitleScreen, drawDepthCard, drawWinScreen } from './title-and-win-screens.js';
import { stageScreenshot } from './shot-staging.js';
import * as sfx from './sound.js';

const VIEW_W = 1280, VIEW_H = 800;
const DEPTHS = [
  { cellW: 21, cellH: 15, flasks: 6, braid: 0.22 },
  { cellW: 27, cellH: 19, flasks: 8, braid: 0.18 },
  { cellW: 33, cellH: 23, flasks: 10, braid: 0.14 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedBase = parseInt(params.get('seed') || '7', 10) || 7;

const state = {
  screen: 'title',           // title | play | card | win
  depth: 1, maze: null, gate: null, flasks: [],
  player: { x: 0, y: 0, vx: 0, vy: 0, facing: 0, moving: false, bobPhase: 0 },
  camera: { x: 0, y: 0 },
  explored: new Uint8Array(0),
  oil: OIL_START, elapsed: 0, steps: 0, flasksCollected: 0,
  distanceAccumulator: 0, stepPulse: 0,
  flareTimer: 0, cardTimer: 0, time: 0,
  waypointPath: null, waypointMarker: null,
  embers: [], frozen: false, lowOilWarned: false,
};

function startDepth(depth) {
  const spec = DEPTHS[depth - 1];
  state.depth = depth;
  state.maze = generateMaze(spec.cellW, spec.cellH, seedBase * 1000 + depth * 77, spec.braid);
  state.gate = exitGatePosition(state.maze, TILE);
  state.flasks = placeOilFlasks(state.maze, spec.flasks, state.maze.rand, TILE);
  state.explored = new Uint8Array(state.maze.tileW * state.maze.tileH);
  state.player.x = 1.5 * TILE; state.player.y = 1.5 * TILE;
  state.player.vx = 0; state.player.vy = 0; state.player.facing = 0;
  state.waypointPath = null; state.waypointMarker = null;
  state.embers = [];
  markExploredAround(state, state.player.x, state.player.y, TILE, 3.1);
  snapCamera();
}

function startRun() {
  state.elapsed = 0; state.steps = 0; state.flasksCollected = 0;
  state.oil = OIL_START; state.flareTimer = 0; state.lowOilWarned = false;
  startDepth(1);
  state.screen = 'play';
}

function snapCamera() {
  const worldW = state.maze.tileW * TILE, worldH = state.maze.tileH * TILE;
  state.camera.x = clamp(state.player.x - VIEW_W / 2, 0, Math.max(0, worldW - VIEW_W));
  state.camera.y = clamp(state.player.y - VIEW_H / 2, 0, Math.max(0, worldH - VIEW_H));
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ---------- input ----------
const keys = new Set();
addEventListener('keydown', (e) => {
  sfx.ensureAudio();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'enter' && (state.screen === 'title' || state.screen === 'win')) { startRun(); return; }
  if (k === 'm') { sfx.toggleMute(); return; }
  if (k === 'r' && state.screen === 'play') {
    state.oil = Math.max(state.oil, 45);
    startDepth(state.depth);
    return;
  }
  if (k === ' ' && state.screen === 'play' && state.oil > 2 && state.flareTimer <= 0) {
    state.oil = Math.max(0, state.oil - FLARE_COST);
    state.flareTimer = 1.25;
    sfx.playFlareWhoosh();
    return;
  }
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  sfx.ensureAudio();
  if (state.screen === 'title' || state.screen === 'win') { startRun(); return; }
  if (state.screen !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
  setClickWaypoint(state, sx + state.camera.x, sy + state.camera.y);
});

function readKeyboardInput() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  return { x, y, sprint: keys.has('shift') };
}

// ---------- update ----------
function update(dt) {
  state.time += dt;
  if (state.flareTimer > 0) state.flareTimer -= dt;
  if (state.waypointMarker && (state.waypointMarker.timer -= dt) <= 0) state.waypointMarker = null;

  if (state.screen === 'card') {
    state.cardTimer -= dt;
    if (state.cardTimer <= 0) state.screen = 'play';
    return;
  }
  if (state.screen !== 'play') return;

  state.elapsed += dt;
  const kb = readKeyboardInput();
  let input = kb;
  if (kb.x !== 0 || kb.y !== 0) {
    state.waypointPath = null;               // keyboard takes over
  } else {
    const steer = followWaypoint(state);
    if (steer) input = { x: steer.x, y: steer.y, sprint: kb.sprint };
  }
  const beforeSteps = state.steps;
  movePlayer(state, dt, input.x, input.y, input.sprint);
  if (state.steps > beforeSteps && state.steps % 2 === 0) sfx.playFootstep();
  drainOil(state, dt, input.sprint, state.player.moving);
  if (state.oil < 18 && !state.lowOilWarned) { state.lowOilWarned = true; sfx.playLowOilWarning(); }
  if (state.oil > 30) state.lowOilWarned = false;

  const flask = collectFlaskIfNear(state);
  if (flask) sfx.playFlaskChime();
  markExploredAround(state, state.player.x, state.player.y, TILE, 3.1);
  for (const f of state.flasks) {
    if (!f.seen && Math.hypot(f.x - state.player.x, f.y - state.player.y) < 300) f.seen = true;
  }

  // Camera eases after the player.
  const worldW = state.maze.tileW * TILE, worldH = state.maze.tileH * TILE;
  const targetX = clamp(state.player.x - VIEW_W / 2, 0, Math.max(0, worldW - VIEW_W));
  const targetY = clamp(state.player.y - VIEW_H / 2, 0, Math.max(0, worldH - VIEW_H));
  state.camera.x += (targetX - state.camera.x) * Math.min(1, dt * 7);
  state.camera.y += (targetY - state.camera.y) * Math.min(1, dt * 7);

  // Reached the gate?
  if (Math.hypot(state.gate.x - state.player.x, state.gate.y - state.player.y) < 40) {
    if (state.depth >= 3) {
      state.screen = 'win';
      sfx.playWinArpeggio();
    } else {
      sfx.playGateChime();
      state.oil = Math.min(100, state.oil + 30);
      startDepth(state.depth + 1);
      state.screen = 'card';
      state.cardTimer = 1.7;
    }
  }
}

// ---------- world rendering ----------
function tileHash(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawWorld() {
  const maze = state.maze;
  const camX = state.camera.x, camY = state.camera.y;
  ctx.fillStyle = '#070a16';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const minTx = Math.max(0, Math.floor(camX / TILE)), maxTx = Math.min(maze.tileW - 1, Math.floor((camX + VIEW_W) / TILE));
  const minTy = Math.max(0, Math.floor(camY / TILE)), maxTy = Math.min(maze.tileH - 1, Math.floor((camY + VIEW_H) / TILE));

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const x = tx * TILE - camX, y = ty * TILE - camY;
      const hash = tileHash(tx, ty);
      if (maze.solid[ty * maze.tileW + tx] === 1) {
        // Chunky stone block: body, lit top edge, mortar seams, speckle.
        const shade = 52 + Math.floor(hash * 16);
        ctx.fillStyle = 'rgb(' + shade + ',' + (shade + 12) + ',' + (shade + 44) + ')';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(175,200,255,0.75)';
        ctx.fillRect(x, y, TILE, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(x, y + TILE - 5, TILE, 5);
        ctx.fillRect(x + TILE - 3, y, 3, TILE);
        ctx.fillStyle = 'rgba(190,210,255,0.16)';
        ctx.fillRect(x + 6 + hash * 30, y + 12 + hash * 22, 7, 4);
        if (hash > 0.72) { // occasional crack
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 10 + hash * 20, y + 8);
          ctx.lineTo(x + 18 + hash * 14, y + 26);
          ctx.lineTo(x + 12 + hash * 18, y + 42);
          ctx.stroke();
        }
      } else {
        // Corridor floor: flagstones with a warm-grey checker.
        const base = (tx + ty) % 2 === 0 ? 74 : 64;
        ctx.fillStyle = 'rgb(' + (base + 26) + ',' + (base + 6) + ',' + (base - 18) + ')';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
        if (hash > 0.8) {
          ctx.fillStyle = 'rgba(255,220,170,0.10)';
          ctx.beginPath();
          ctx.arc(x + 12 + hash * 24, y + 14 + hash * 20, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawExitGate(ctx, state.gate, camX, camY, state.time);
  for (const flask of state.flasks) if (!flask.taken) drawOilFlask(flask, camX, camY);
  if (state.waypointMarker) drawWaypointMarker(camX, camY);
  drawLanternBearer(camX, camY);
}

function drawOilFlask(flask, camX, camY) {
  const x = flask.x - camX, y = flask.y - camY + Math.sin(state.time * 2.4 + flask.x) * 3;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
  glow.addColorStop(0, 'rgba(255,160,50,0.55)');
  glow.addColorStop(1, 'rgba(255,160,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff9a2e';
  ctx.strokeStyle = '#ffe0ae'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 16); ctx.lineTo(x + 5, y - 16);
  ctx.lineTo(x + 5, y - 8);
  ctx.quadraticCurveTo(x + 13, y - 2, x + 12, y + 9);
  ctx.quadraticCurveTo(x + 11, y + 18, x, y + 18);
  ctx.quadraticCurveTo(x - 11, y + 18, x - 12, y + 9);
  ctx.quadraticCurveTo(x - 13, y - 2, x - 5, y - 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(x - 3, y + 4, 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawWaypointMarker(camX, camY) {
  const m = state.waypointMarker;
  const x = m.x - camX, y = m.y - camY;
  ctx.strokeStyle = 'rgba(125,255,216,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 14 + Math.sin(state.time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#7dffd8'; ctx.fill();
}

// The hooded bearer: cloak, hood shadow, and the lantern held out front.
function drawLanternBearer(camX, camY) {
  const p = state.player;
  const x = p.x - camX, y = p.y - camY;
  const bob = p.moving ? Math.abs(Math.sin(p.bobPhase)) * 3.5 : Math.sin(state.time * 2) * 1.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.28, 1.28);
  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(0, 18, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = '#7a3b2e';
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -22 - bob);
  ctx.quadraticCurveTo(17, -14 - bob, 15, 8);
  ctx.quadraticCurveTo(13, 20, 0, 20);
  ctx.quadraticCurveTo(-13, 20, -15, 8);
  ctx.quadraticCurveTo(-17, -14 - bob, 0, -22 - bob);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Hood + face shadow
  ctx.fillStyle = '#5d2b20';
  ctx.beginPath(); ctx.arc(0, -15 - bob, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c0f0a';
  ctx.beginPath(); ctx.arc(Math.cos(p.facing) * 3, -14 - bob + Math.sin(p.facing) * 2, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  const eyeX = Math.cos(p.facing) * 4, eyeY = -15 - bob + Math.sin(p.facing) * 2.4;
  ctx.beginPath(); ctx.arc(eyeX - 2.4, eyeY, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeX + 2.4, eyeY, 1.5, 0, Math.PI * 2); ctx.fill();
  // Lantern held toward facing
  const lx = Math.cos(p.facing) * 24, ly = Math.sin(p.facing) * 18 + 2 - bob * 0.5;
  ctx.strokeStyle = '#3a2415'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(lx, ly - 8); ctx.stroke();
  const flame = 0.85 + 0.15 * Math.sin(state.time * 13);
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30 * flame);
  glow.addColorStop(0, 'rgba(255,210,110,0.95)');
  glow.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, 30 * flame, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c1c10';
  ctx.fillRect(lx - 6, ly - 9, 12, 17);
  ctx.fillStyle = '#ffcf7d';
  ctx.fillRect(lx - 4, ly - 6, 8, 11);
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.arc(lx, ly, 3 * flame, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- render ----------
function render(dt) {
  drawWorld();
  const radius = lanternRadiusForOil(state.oil, state.flareTimer);
  drawDarknessVeil(ctx, state, VIEW_W, VIEW_H, radius, state.time);
  updateAndDrawEmbers(ctx, state, state.frozen ? 0 : dt, state.time);
  if (state.screen === 'play' || state.screen === 'card') {
    drawExitBeacon(ctx, state, VIEW_W, VIEW_H, state.time);
  }
  drawHud(ctx, state, VIEW_H);
  drawMinimap(ctx, state, TILE, state.time);
  if (state.screen === 'title') drawTitleScreen(ctx, VIEW_W, VIEW_H, state.time);
  if (state.screen === 'card') {
    const a = Math.min(1, state.cardTimer / 0.5, (1.7 - state.cardTimer) / 0.35);
    drawDepthCard(ctx, VIEW_W, VIEW_H, state.depth, a);
  }
  if (state.screen === 'win') drawWinScreen(ctx, state, VIEW_W, VIEW_H, state.time);
}

// ---------- boot ----------
startDepth(1);
const shot = params.get('shot');
if (shot) stageScreenshot(state, shot, { TILE, startDepth, snapCamera });

let lastStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  if (!state.frozen) update(dt);
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug/testing handle: read-only snapshot for automated playthroughs.
window.__emberlight = {
  getState() {
    return {
      screen: state.screen, depth: state.depth,
      elapsed: Math.round(state.elapsed * 10) / 10,
      steps: state.steps, oil: Math.round(state.oil * 10) / 10,
      flasksCollected: state.flasksCollected,
      playerX: Math.round(state.player.x), playerY: Math.round(state.player.y),
      gateX: Math.round(state.gate.x), gateY: Math.round(state.gate.y),
      exploredPct: Math.round(exploredFraction(state) * 100),
      flareTimer: Math.round(state.flareTimer * 100) / 100,
      gateScreenX: Math.round(state.gate.x - state.camera.x),
      gateScreenY: Math.round(state.gate.y - state.camera.y),
      playerScreenX: Math.round(state.player.x - state.camera.x),
      playerScreenY: Math.round(state.player.y - state.camera.y),
    };
  },
  // Test helper: place the bearer a few corridor tiles from the gate,
  // on the real solution path, so a genuine walk finishes the depth.
  stageNearGate() {
    const path = findTilePath(state.maze, 1, 1, state.gate.tileX, state.gate.tileY);
    const [tx, ty] = path[Math.max(0, path.length - 7)];
    state.player.x = (tx + 0.5) * TILE;
    state.player.y = (ty + 0.5) * TILE;
    state.player.vx = 0; state.player.vy = 0;
    state.waypointPath = null;
    snapCamera();
  },
  // Test helper: stand a few corridor tiles from the first oil flask.
  stageNearFlask() {
    const flask = state.flasks.find(f => !f.taken);
    if (!flask) return null;
    const ftx = Math.floor(flask.x / TILE), fty = Math.floor(flask.y / TILE);
    const path = findTilePath(state.maze, 1, 1, ftx, fty);
    const [tx, ty] = path[Math.max(0, path.length - 5)];
    state.player.x = (tx + 0.5) * TILE;
    state.player.y = (ty + 0.5) * TILE;
    state.player.vx = 0; state.player.vy = 0;
    state.waypointPath = null;
    snapCamera();
    return { flaskScreenX: Math.round(flask.x - state.camera.x), flaskScreenY: Math.round(flask.y - state.camera.y) };
  },
};
