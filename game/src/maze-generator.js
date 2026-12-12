// maze-generator.js — seeded maze carving, braiding, and pathfinding.
// A maze is a grid of cells; each cell knows its four walls. For movement and
// rendering we also expand cells into a tile grid (wall tiles between cells).

export function makeSeededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const DIRS = [
  { dx: 0, dy: -1, wall: 0, opposite: 2 },
  { dx: 1, dy: 0, wall: 1, opposite: 3 },
  { dx: 0, dy: 1, wall: 2, opposite: 0 },
  { dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function generateMaze(cellW, cellH, seed, braidChance) {
  const rand = makeSeededRandom(seed);
  const cells = [];
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cellW || y >= cellH) ? null : cells[y * cellW + x];

  // Recursive backtracker: carve a perfect maze.
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter(d => {
      const n = at(cur.x + d.dx, cur.y + d.dy);
      return n && !n.visited;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rand() * options.length)];
    const next = at(cur.x + d.dx, cur.y + d.dy);
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: knock through some dead-end walls so loops exist and a wrong
  // turn can sometimes shortcut home instead of always backtracking.
  for (const cell of cells) {
    const wallCount = cell.walls.filter(Boolean).length;
    if (wallCount === 3 && rand() < braidChance) {
      const closed = DIRS.filter(d => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
      if (closed.length) {
        const d = closed[Math.floor(rand() * closed.length)];
        cell.walls[d.wall] = false;
        at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
      }
    }
  }

  // Expand to tiles: odd coordinates are cell floors, even are wall lines.
  const tileW = cellW * 2 + 1;
  const tileH = cellH * 2 + 1;
  const solid = new Uint8Array(tileW * tileH).fill(1);
  for (const cell of cells) {
    const tx = cell.x * 2 + 1, ty = cell.y * 2 + 1;
    solid[ty * tileW + tx] = 0;
    if (!cell.walls[1]) solid[ty * tileW + tx + 1] = 0;
    if (!cell.walls[2]) solid[(ty + 1) * tileW + tx] = 0;
  }
  return { cellW, cellH, cells, tileW, tileH, solid, rand };
}

export function isSolidTile(maze, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= maze.tileW || ty >= maze.tileH) return true;
  return maze.solid[ty * maze.tileW + tx] === 1;
}

export function findDeadEndCells(maze) {
  return maze.cells.filter(c => c.walls.filter(Boolean).length === 3);
}

// Breadth-first path over floor tiles; returns tile coordinates start..goal.
export function findTilePath(maze, startTx, startTy, goalTx, goalTy) {
  if (isSolidTile(maze, goalTx, goalTy)) return null;
  const key = (x, y) => y * maze.tileW + x;
  const prev = new Map([[key(startTx, startTy), null]]);
  const queue = [[startTx, startTy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === goalTx && y === goalTy) break;
    for (const d of DIRS) {
      const nx = x + d.dx, ny = y + d.dy;
      if (isSolidTile(maze, nx, ny) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(key(goalTx, goalTy))) return null;
  const path = [];
  let cur = [goalTx, goalTy];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
  return path.reverse();
}

// Nearest floor tile to a (possibly solid) tile — used for click waypoints.
export function nearestFloorTile(maze, tx, ty) {
  if (!isSolidTile(maze, tx, ty)) return [tx, ty];
  for (let r = 1; r < 6; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (!isSolidTile(maze, tx + dx, ty + dy)) return [tx + dx, ty + dy];
      }
    }
  }
  return null;
}
