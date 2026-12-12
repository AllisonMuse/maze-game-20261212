// oil-and-flasks.js — the lantern economy. Oil drains as you walk, so a
// wrong turn literally costs light. Flasks hide in dead ends: exploring
// is rewarded, sprinting and flares trade oil for speed and sight.

import { findDeadEndCells } from './maze-generator.js';

export const OIL_MAX = 100;
export const OIL_START = 82;
export const FLASK_REFILL = 38;
export const FLARE_COST = 8;

export function placeOilFlasks(maze, count, rand, tileSize) {
  const deadEnds = findDeadEndCells(maze)
    .filter(c => !(c.x <= 1 && c.y <= 1) && !(c.x >= maze.cellW - 2 && c.y >= maze.cellH - 2));
  // Shuffle with the maze's own seeded random so layouts stay deterministic.
  for (let i = deadEnds.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deadEnds[i], deadEnds[j]] = [deadEnds[j], deadEnds[i]];
  }
  const chosen = [];
  for (const cell of deadEnds) {
    if (chosen.length >= count) break;
    if (chosen.some(c => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 4)) continue;
    chosen.push(cell);
  }
  return chosen.map(cell => ({
    cellX: cell.x, cellY: cell.y,
    x: (cell.x * 2 + 1.5) * tileSize,
    y: (cell.y * 2 + 1.5) * tileSize,
    taken: false, seen: false,
  }));
}

// Light radius follows oil: a full lantern throws a wide warm circle,
// an empty one leaves a candle-glow you must nurse to the next flask.
export function lanternRadiusForOil(oil, flareTimer) {
  let radius = 112 + 282 * Math.pow(Math.max(0, oil) / OIL_MAX, 0.72);
  if (flareTimer > 0) radius *= 1 + 0.95 * Math.min(1, flareTimer / 0.35);
  return radius;
}

export function drainOil(state, dt, sprinting, moving) {
  let rate = 0.62;                       // the flame always eats
  if (moving) rate += 0.28;              // walking fans it
  if (sprinting && moving) rate += 1.5;  // sprinting burns bright and fast
  state.oil = Math.max(0, state.oil - rate * dt);
}

export function collectFlaskIfNear(state) {
  for (const flask of state.flasks) {
    if (flask.taken) continue;
    const dx = flask.x - state.player.x, dy = flask.y - state.player.y;
    if (dx * dx + dy * dy < 34 * 34) {
      flask.taken = true;
      state.oil = Math.min(OIL_MAX, state.oil + FLASK_REFILL);
      state.flasksCollected += 1;
      state.flareTimer = Math.max(state.flareTimer, 0.55); // happy surge of light
      return flask;
    }
  }
  return null;
}
