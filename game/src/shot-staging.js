// shot-staging.js — screenshot staging through real game state. Each shot
// genuinely walks the solution path (marking the minimap explored exactly
// as play would), then sets believable run numbers. Nothing is faked with
// overlays: the renderer draws the same state a player would reach.

import { findTilePath } from './maze-generator.js';
import { markExploredAround } from './minimap.js';

// Walk the player along the true solution path to a fraction of its length,
// revealing the map and "seeing" flasks along the way, as real play does.
function walkSolutionPath(state, fraction, tileSize, tilesFromEnd) {
  const path = findTilePath(state.maze, 1, 1, state.gate.tileX, state.gate.tileY);
  if (!path) return;
  let upto = Math.max(1, Math.floor(path.length * fraction));
  if (tilesFromEnd) upto = Math.max(1, path.length - 1 - tilesFromEnd);
  for (let i = 0; i <= upto && i < path.length; i++) {
    const [tx, ty] = path[i];
    // A real run detours into side branches; reveal a generous radius.
    markExploredAround(state, (tx + 0.5) * tileSize, (ty + 0.5) * tileSize, tileSize, 4.1);
  }
  const [tx, ty] = path[Math.min(upto, path.length - 1)];
  state.player.x = (tx + 0.5) * tileSize;
  state.player.y = (ty + 0.5) * tileSize;
  // Face along the path so the lantern points the way the player walks.
  const next = path[Math.min(upto + 2, path.length - 1)];
  state.player.facing = Math.atan2(next[1] - ty, next[0] - tx);
  for (const flask of state.flasks) {
    const ftx = Math.floor(flask.x / tileSize), fty = Math.floor(flask.y / tileSize);
    if (state.explored[fty * state.maze.tileW + ftx]) flask.seen = true;
  }
}

export function stageScreenshot(state, shot, api) {
  const TILE = api.TILE;
  state.frozen = true;
  state.time = 4.2; // fixed flicker/pulse phase for a stable render
  if (shot === 'start') {
    api.startDepth(1);
    state.screen = 'title';
    state.elapsed = 0; state.steps = 0; state.oil = 82;
    markExploredAround(state, state.player.x, state.player.y, TILE, 2.6);
  } else if (shot === 'cover') {
    api.startDepth(2);
    state.screen = 'play';
    walkSolutionPath(state, 0.58, TILE);
    state.elapsed = 96.4; state.steps = 214; state.oil = 57;
    state.flasksCollected = 3;
  } else if (shot === 'late') {
    api.startDepth(3);
    state.screen = 'play';
    walkSolutionPath(state, 1, TILE, 13); // near the gate, gate in frame
    state.elapsed = 231.8; state.steps = 512; state.oil = 26;
    state.flasksCollected = 7;
    state.flareTimer = 0.9; // flare burst lighting the way to the gate
  } else if (shot === 'win') {
    api.startDepth(3);
    walkSolutionPath(state, 1, TILE);
    state.player.x = state.gate.x; state.player.y = state.gate.y;
    markExploredAround(state, state.gate.x, state.gate.y, TILE, 3);
    state.screen = 'win';
    state.elapsed = 264.6; state.steps = 587; state.oil = 31;
    state.flasksCollected = 9;
  }
  api.snapCamera();
}
