// Line-joining rules. No DOM here: the page, the level generator and the tests all use this file.
//
// Level: { w, h, p: [[startCell, endCell], ...], b?: [bridge cells], x?: [hole cells], box?: [left, right, height], s: ["RRDL...", ...] }
//   Cells are numbered row * w + column. s holds one solution route per pair, walked from its start cell.
//   A bridge carries one line straight across and another straight up/down. A hole is not part of the board.
//   A box is three sides seen from one corner, laid out flat: the top at the upper left, the left side below it and the
//   right side next to that. The empty upper right corner is a hole, and the edge that the layout pulls apart, from the
//   top to the right side, is joined again by beside().

const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };

/** Cells of the layout that a box does not use. */
function unused({ w, box: [left, right] }) {
  return Array.from({ length: right * right }, (_, i) => Math.floor(i / right) * w + left + i % right);
}
/** The hole cells of a level. */
export const holesOf = level => level.box ? unused(level) : level.x || [];

/** The cell next to c in direction U, D, L or R, or -1 at the end of the board. */
export function beside(level, c, d) {
  const { w, h, box } = level, x = c % w, y = Math.floor(c / w);
  if (box) {
    const [left, right] = box;
    if (d === 'R' && y < right && x === left - 1) return right * w + w - 1 - y;    // off the top, down the right side
    if (d === 'U' && y === right && x >= left) return (w - 1 - x) * w + left - 1;  // and back
  }
  const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
  return nx < 0 || ny < 0 || nx >= w || ny >= h ? -1 : ny * w + nx;
}
const around = (level, c) => ['U', 'D', 'L', 'R'].map(d => beside(level, c, d)).filter(n => n >= 0);

export function createGame(level) {
  return {
    level, w: level.w, h: level.h, pairs: level.p,
    bridges: new Set(level.b || []), holes: new Set(holesOf(level)),
    dots: new Map(level.p.flatMap(([a, b], i) => [[a, i], [b, i]])),
    paths: level.p.map(() => []),   // paths[colour] = cells in drawing order, first one is always a dot
    active: null,                   // { colour, base } while a line is being drawn
    moves: 0, lastColour: null, history: [],
  };
}

/** Route from a "RRDL" string. */
export function walk(level, start, route) {
  const cells = [start];
  for (const d of route) cells.push(beside(level, cells.at(-1), d));
  return cells;
}

export function adjacent(g, a, b) {
  if (g.level.box) return around(g.level, a).includes(b);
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
  // Finished lines of other colours are walls to this one. Only touching a finished line itself can change it.
  const walls = new Set(g.paths.flatMap((p, i) => i !== colour && isComplete(g, i) ? lanes(g, p) : []));
  g.active = { colour, base: g.paths.map(p => [...p]), wasComplete: isComplete(g, colour), walls };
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
  if (new Set(used).size !== used.length || g.active.walls.has(used.at(-1))) return false;
  g.paths[colour] = next;
  return true;
}

// Unfinished lines the active one crosses are cut there. Backing out in the same drag puts them back.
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

// Steps from every cell of a box to the target, going round over the edges.
function stepsTo(g, target, tip) {
  const far = new Map([[target, 0]]);
  for (const c of far.keys()) if (!far.has(tip)) for (const n of around(g.level, c)) if (!far.has(n) && !g.holes.has(n)) far.set(n, far.get(c) + 1);
  return far;
}

/** Drag the active line towards a cell. Fills in cells a fast finger skipped. True if the board changed. */
export function dragTo(g, cell) {
  if (!g.active) return false;
  const before = JSON.stringify(g.paths), { colour } = g.active;
  let far;
  if (g.paths[colour].includes(cell)) step(g, cell);
  else {
    for (let guard = g.w + g.h; guard > 0; guard--) {
      const tip = g.paths[colour].at(-1);
      if (tip === cell) break;
      if (g.level.box) {
        far ??= stepsTo(g, cell, tip);
        const closer = around(g.level, tip).filter(c => far.get(c) < far.get(tip));
        if (!closer.some(c => step(g, c))) break;
        continue;
      }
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
