// player-movement.js — smooth lantern-bearer movement with wall sliding,
// plus click-to-walk waypoints (BFS path following) for mouse players.

import { isSolidTile, findTilePath, nearestFloorTile } from './maze-generator.js';

export const TILE = 48;
export const PLAYER_RADIUS = 14;

function circleHitsWall(maze, x, y) {
  const r = PLAYER_RADIUS;
  const minTx = Math.floor((x - r) / TILE), maxTx = Math.floor((x + r) / TILE);
  const minTy = Math.floor((y - r) / TILE), maxTy = Math.floor((y + r) / TILE);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (!isSolidTile(maze, tx, ty)) continue;
      const nearX = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
      const nearY = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
      const dx = x - nearX, dy = y - nearY;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

// Move with acceleration; resolve X then Y so the player slides along walls.
export function movePlayer(state, dt, inputX, inputY, sprinting) {
  const p = state.player;
  const oilFactor = state.oil <= 0 ? 0.62 : 1;      // groping in the dark
  const topSpeed = (sprinting ? 392 : 252) * oilFactor;
  const accel = 1900, friction = 7.5;
  if (inputX !== 0 || inputY !== 0) {
    const len = Math.hypot(inputX, inputY) || 1;
    p.vx += (inputX / len) * accel * dt;
    p.vy += (inputY / len) * accel * dt;
    p.facing = Math.atan2(inputY, inputX);
  } else {
    const damp = Math.max(0, 1 - friction * dt);
    p.vx *= damp; p.vy *= damp;
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > topSpeed) { p.vx *= topSpeed / speed; p.vy *= topSpeed / speed; }

  const beforeX = p.x, beforeY = p.y;
  p.x += p.vx * dt;
  if (circleHitsWall(state.maze, p.x, p.y)) { p.x = beforeX; p.vx = 0; }
  p.y += p.vy * dt;
  if (circleHitsWall(state.maze, p.x, p.y)) { p.y = beforeY; p.vy = 0; }

  const travelled = Math.hypot(p.x - beforeX, p.y - beforeY);
  state.distanceAccumulator += travelled;
  while (state.distanceAccumulator >= 44) {
    state.distanceAccumulator -= 44;
    state.steps += 1;                       // one counted step per stride
    state.stepPulse = 1;
  }
  p.moving = travelled > 0.4;
  p.bobPhase += travelled * 0.055;
  return travelled;
}

// Click a corridor and the bearer walks the shortest known route there.
export function setClickWaypoint(state, worldX, worldY) {
  const goal = nearestFloorTile(state.maze, Math.floor(worldX / TILE), Math.floor(worldY / TILE));
  if (!goal) return false;
  const startTx = Math.floor(state.player.x / TILE);
  const startTy = Math.floor(state.player.y / TILE);
  const path = findTilePath(state.maze, startTx, startTy, goal[0], goal[1]);
  if (!path || path.length < 2) return false;
  state.waypointPath = path.slice(1).map(([tx, ty]) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE }));
  state.waypointMarker = { x: worldX, y: worldY, timer: 1.4 };
  return true;
}

// Returns the steering input for this frame while following a waypoint.
export function followWaypoint(state) {
  if (!state.waypointPath || !state.waypointPath.length) return null;
  const target = state.waypointPath[0];
  const dx = target.x - state.player.x, dy = target.y - state.player.y;
  if (Math.hypot(dx, dy) < 10) {
    state.waypointPath.shift();
    return followWaypoint(state);
  }
  return { x: dx, y: dy };
}
