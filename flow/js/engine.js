// Line-joining rules. No DOM here: the page, the level generator and the tests all use this file.
//
// Level: { w, h, p: [[startCell, endCell], ...], b?: [bridge cells], x?: [hole cells], s: ["RRDL...", ...] }
//   Cells are numbered row * w + column. s holds one solution route per pair, walked from its start cell.
//   A bridge carries one line straight across and another straight up/down. A hole is not part of the board.

const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };

export function createGame(level) {
  return {
    level, w: level.w, h: level.h, pairs: level.p,
    bridges: new Set(level.b || []), holes: new Set(level.x || []),
    dots: new Map(level.p.flatMap(([a, b], i) => [[a, i], [b, i]])),
    paths: level.p.map(() => []),   // paths[colour] = cells in drawing order, first one is always a dot
    active: null,                   // { colour, base } while a line is being drawn
    moves: 0, lastColour: null, history: [],
  };
}

/** Route from a "RRDL" string. */
export function walk(level, start, route) {
  const cells = [start];
  let x = start % level.w, y = Math.floor(start / level.w);
  for (const d of route) { x += DIRS[d][0]; y += DIRS[d][1]; cells.push(y * level.w + x); }
  return cells;
}

export function adjacent(g, a, b) {
  const dx = Math.abs(a % g.w - b % g.w), dy = Math.abs(Math.floor(a / g.w) - Math.floor(b / g.w));
  return dx + dy === 1;
}
const axis = (g, a, b) => Math.floor(a / g.w) === Math.floor(b / g.w) ? 'h' : 'v';

// The lanes a path uses: ordinary cells have one, bridges have a separate one for each direction.
function lanes(g, path) {
  return path.map((c, i) => {
    if (!g.bridges.has(c)) return `${c}`;
    return c + axis(g, c, i > 0 ? path[i - 1] : path[i + 1] ?? c);
  });
}

export const isComplete = (g, colour) => {
  const p = g.paths[colour];
  return p.length > 1 && g.dots.get(p[0]) === colour && g.dots.get(p.at(-1)) === colour && p[0] !== p.at(-1);
};

// The line to pick up at a cell, or null. A bridge can hold two: a loose end there wins, then the one drawn last.
function lineAt(g, cell) {
  const here = g.paths.flatMap((p, i) => p.includes(cell) ? [i] : []);
  if (here.length < 2) return here[0] ?? null;
  const recent = [g.lastColour, ...g.history.map(s => s.lastColour).reverse()].find(c => here.includes(c));
  return here.find(i => g.paths[i].at(-1) === cell) ?? recent ?? here[0];
}

/** Start drawing from a dot, or pick up an existing line where it was touched. False if nothing is there. */
export function begin(g, cell) {
  if (g.active || g.holes.has(cell)) return false;
  let colour = g.dots.get(cell) ?? null, keep;
  if (colour !== null) keep = [cell];
  else {
    colour = lineAt(g, cell);
    if (colour === null) return false;
    // A line can cross itself at a bridge: keep the loop, as when backing up along it.
    keep = g.paths[colour].slice(0, g.paths[colour].lastIndexOf(cell) + 1);
  }
  g.active = { colour, base: g.paths.map(p => [...p]), wasComplete: isComplete(g, colour) };
  g.paths[colour] = keep;
  return true;
}

function step(g, cell) {
  const { colour } = g.active, path = g.paths[colour], tip = path.at(-1);
  if (cell === tip) return true;
  const back = path.lastIndexOf(cell);
  if (back >= 0 && !(g.bridges.has(cell) && back !== path.length - 2 && adjacent(g, cell, tip))) {
    g.paths[colour] = path.slice(0, back + 1);
    return true;
  }
  if (isComplete(g, colour) || g.holes.has(cell) || !adjacent(g, tip, cell)) return false;
  const dot = g.dots.get(cell);
  if (dot !== undefined && dot !== colour) return false;
  if (g.bridges.has(tip) && path.length > 1 && axis(g, path.at(-2), tip) !== axis(g, tip, cell)) return false;
  const next = [...path, cell], used = lanes(g, next);
  if (new Set(used).size !== used.length) return false;
  g.paths[colour] = next;
  return true;
}

// Lines the active one crosses are cut there. Backing out in the same drag puts them back.
function cutOthers(g) {
  const { colour, base } = g.active, mine = new Set(lanes(g, g.paths[colour]));
  base.forEach((p, i) => {
    if (i === colour) return;
    const hit = lanes(g, p).findIndex(l => mine.has(l));
    let kept = hit < 0 ? p : p.slice(0, hit);
    while (hit >= 0 && kept.length && g.bridges.has(kept.at(-1))) kept = kept.slice(0, -1);
    g.paths[i] = kept.length > 1 || (kept.length && hit < 0) ? [...kept] : [];
  });
}

/** Drag the active line towards a cell. Fills in cells a fast finger skipped. True if the board changed. */
export function dragTo(g, cell) {
  if (!g.active) return false;
  const before = JSON.stringify(g.paths), { colour } = g.active;
  if (g.paths[colour].includes(cell)) step(g, cell);
  else {
    for (let guard = g.w + g.h; guard > 0; guard--) {
      const tip = g.paths[colour].at(-1);
      if (tip === cell) break;
      const dx = cell % g.w - tip % g.w, dy = Math.floor(cell / g.w) - Math.floor(tip / g.w);
      const across = dx ? [tip + Math.sign(dx)] : [], down = dy ? [tip + Math.sign(dy) * g.w] : [];
      const order = Math.abs(dx) >= Math.abs(dy) ? [...across, ...down] : [...down, ...across];
      if (!order.some(c => step(g, c))) break;
    }
  }
  cutOthers(g);
  return JSON.stringify(g.paths) !== before;
}

/** Finish the drag. Returns { changed, connected: colour|null, won }. */
export function end(g) {
  if (!g.active) return { changed: false, connected: null, won: false };
  const { colour, base, wasComplete } = g.active;
  if (g.paths[colour].length === 1) g.paths[colour] = [];
  g.active = null;
  const changed = JSON.stringify(base) !== JSON.stringify(g.paths);
  if (changed) {
    g.history.push({ paths: base, moves: g.moves, lastColour: g.lastColour });
    if (g.lastColour !== colour) { g.moves++; g.lastColour = colour; }
  }
  return { changed, connected: changed && !wasComplete && isComplete(g, colour) ? colour : null, won: isWon(g) };
}

export function undo(g) {
  if (g.active || !g.history.length) return false;
  const prev = g.history.pop();
  Object.assign(g, prev);
  return true;
}

export function totalLanes(g) { return g.w * g.h - g.holes.size + g.bridges.size; }
export function filled(g) { return new Set(g.paths.flatMap(p => lanes(g, p))).size; }
export const connectedCount = g => g.paths.filter((_, i) => isComplete(g, i)).length;
export const isWon = g => connectedCount(g) === g.pairs.length && filled(g) === totalLanes(g);

/** Draw one colour's solution route, cutting anything in its way. */
export function applyHint(g, colour) {
  if (g.active) return false;
  g.active = { colour, base: g.paths.map(p => [...p]), wasComplete: isComplete(g, colour) };
  g.paths[colour] = walk(g.level, g.pairs[colour][0], g.level.s[colour]);
  cutOthers(g);
  end(g);
  return true;
}
