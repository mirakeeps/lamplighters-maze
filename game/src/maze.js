// maze.js — procedural maze generation for Lamplighter's Maze.
// Recursive-backtracker carving on a cell grid, a few extra loops knocked
// through so the maze is not a pure tree, lamp-oil flasks placed at far
// dead ends, and reachability helpers the rest of the game relies on.

export const DIRECTIONS = [
  { key: 'n', dx: 0, dy: -1, opposite: 's' },
  { key: 'e', dx: 1, dy: 0, opposite: 'w' },
  { key: 's', dx: 0, dy: 1, opposite: 'n' },
  { key: 'w', dx: -1, dy: 0, opposite: 'e' },
];

export function cellIndex(width, x, y) {
  return y * width + x;
}

export function cellKey(x, y) {
  return x + ',' + y;
}

export function createCellGrid(width, height) {
  const cells = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true } });
    }
  }
  return cells;
}

export function getCell(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return null;
  return maze.cells[cellIndex(maze.width, x, y)];
}

export function canMove(maze, x, y, dirKey) {
  const cell = getCell(maze, x, y);
  if (!cell) return false;
  if (cell.walls[dirKey]) return false;
  const dir = DIRECTIONS.find((d) => d.key === dirKey);
  return getCell(maze, x + dir.dx, y + dir.dy) !== null;
}

export function openNeighbours(maze, x, y) {
  const result = [];
  for (const dir of DIRECTIONS) {
    if (canMove(maze, x, y, dir.key)) {
      result.push({ x: x + dir.dx, y: y + dir.dy, dir: dir.key });
    }
  }
  return result;
}

export function bfsDistances(maze, startX, startY) {
  const dist = new Map();
  const queue = [{ x: startX, y: startY }];
  dist.set(cellKey(startX, startY), 0);
  while (queue.length > 0) {
    const cur = queue.shift();
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const next of openNeighbours(maze, cur.x, cur.y)) {
      const k = cellKey(next.x, next.y);
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

function carvePassages(maze, rng) {
  const visited = new Set([cellKey(0, 0)]);
  const stack = [{ x: 0, y: 0 }];
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (getCell(maze, nx, ny) && !visited.has(cellKey(nx, ny))) {
        options.push({ dir, nx, ny });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    const here = getCell(maze, cur.x, cur.y);
    const there = getCell(maze, pick.nx, pick.ny);
    here.walls[pick.dir.key] = false;
    there.walls[pick.dir.opposite] = false;
    visited.add(cellKey(pick.nx, pick.ny));
    stack.push({ x: pick.nx, y: pick.ny });
  }
}

// knockLoops — the loop-knocking step, its own named stage of generation.
// A perfect maze is a tree: exactly one route between any two cells, so a
// wrong turn is only ever backtracked the same way. Knocking a handful of
// extra walls through creates loops and alternate routes, which is what
// makes route choice (and the beam's revealed shortcuts) actually matter.
export function knockLoops(maze, rng, loopCount) {
  let knocked = 0;
  let guard = 0;
  while (knocked < loopCount && guard < loopCount * 40) {
    guard++;
    const x = Math.floor(rng() * maze.width);
    const y = Math.floor(rng() * maze.height);
    const dir = DIRECTIONS[Math.floor(rng() * DIRECTIONS.length)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    const here = getCell(maze, x, y);
    const there = getCell(maze, nx, ny);
    if (!here || !there || !here.walls[dir.key]) continue;
    here.walls[dir.key] = false;
    there.walls[dir.opposite] = false;
    knocked++;
  }
  return knocked;
}

function countOpenWalls(cell) {
  let open = 0;
  for (const dir of DIRECTIONS) if (!cell.walls[dir.key]) open++;
  return open;
}

export function placeFlasks(maze, flaskCount) {
  const dist = bfsDistances(maze, maze.start.x, maze.start.y);
  const deadEnds = maze.cells.filter((c) => countOpenWalls(c) === 1);
  const candidates = deadEnds
    .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y))
    .filter((c) => !(c.x === maze.exit.x && c.y === maze.exit.y))
    .sort((a, b) => (dist.get(cellKey(b.x, b.y)) || 0) - (dist.get(cellKey(a.x, a.y)) || 0));
  const chosen = [];
  for (const cand of candidates) {
    if (chosen.length >= flaskCount) break;
    const farFromOthers = chosen.every(
      (c) => Math.abs(c.x - cand.x) + Math.abs(c.y - cand.y) >= 5
    );
    if (farFromOthers) chosen.push(cand);
  }
  for (const cand of candidates) {
    if (chosen.length >= flaskCount) break;
    if (!chosen.includes(cand)) chosen.push(cand);
  }
  if (chosen.length < flaskCount) {
    const farCells = [...maze.cells]
      .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y))
      .filter((c) => !(c.x === maze.exit.x && c.y === maze.exit.y))
      .sort((a, b) => (dist.get(cellKey(b.x, b.y)) || 0) - (dist.get(cellKey(a.x, a.y)) || 0));
    for (const cand of farCells) {
      if (chosen.length >= flaskCount) break;
      if (!chosen.includes(cand)) chosen.push(cand);
    }
  }
  return chosen.map((c) => ({ x: c.x, y: c.y, collected: false }));
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMaze(width, height, flaskCount, seed) {
  const rng = mulberry32(seed);
  const maze = {
    width,
    height,
    cells: createCellGrid(width, height),
    start: { x: 0, y: 0 },
    exit: { x: width - 1, y: height - 1 },
    flasks: [],
    visited: new Set(),
  };
  carvePassages(maze, rng);
  const loopCount = Math.max(2, Math.floor((width * height) / 28));
  knockLoops(maze, rng, loopCount);
  maze.flasks = placeFlasks(maze, flaskCount);
  maze.visited.add(cellKey(maze.start.x, maze.start.y));
  return maze;
}

export function isSolvable(maze) {
  const dist = bfsDistances(maze, maze.start.x, maze.start.y);
  if (!dist.has(cellKey(maze.exit.x, maze.exit.y))) return false;
  for (const flask of maze.flasks) {
    if (!dist.has(cellKey(flask.x, flask.y))) return false;
  }
  return dist.size === maze.width * maze.height;
}
