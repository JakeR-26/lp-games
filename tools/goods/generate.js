// Makes goods/levels/*.json and tools/goods/solutions.json.  node tools/goods/generate.js [count] [seed]
// Same seed, same levels: nothing here depends on the clock.
import { writeFileSync, mkdirSync } from 'node:fs';
import { decodeLevel } from '../../goods/js/levels.js';
import { createGame, move } from '../../goods/js/engine.js';
import { rng, winRate, solve, MOVE_CHARS } from './solver.js';

const COUNT = +process.argv[2] || 1000, SEED = +process.argv[3] || 26, CHUNK = 100;
const LETTERS = '.ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef';
// Early levels use things nobody could mix up (numbers are positions in CODES, plus one).
const EARLY = [1, 3, 18, 19, 26, 27, 28, 21, 24, 14, 7, 30, 12, 20, 22, 29];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const curve = (points, n) => {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < n) i++;
  const [[a, p], [b, q]] = [points[i - 1], points[i]];
  return p + (q - p) * clamp((n - a) / (b - a), 0, 1);
};
const SETS = [[1, 3], [2, 7], [4, 9], [10, 13], [20, 14], [50, 16], [100, 20], [300, 27], [600, 32], [1000, 36]];

/** What level n should be like. The tenth of every ten is hard, the one after it is a rest. */
function plan(n, r) {
  const pos = n % 10, hard = pos === 0, rest = pos === 1 && n > 10;
  const size = hard ? 1.1 : rest ? 0.72 : 0.85 + pos * 0.02 + (r() - 0.5) * 0.16;
  const sets = n < 4 ? [3, 7, 8][n - 1] : Math.round(curve(SETS, n) * size);
  const normal = curve([[1, 1], [10, 0.97], [50, 0.9], [200, 0.82], [1000, 0.72]], n) + (5 - pos) * 0.012;
  const want = n < 4 ? 1 : hard ? curve([[10, 0.88], [50, 0.72], [200, 0.55], [1000, 0.45]], n)
    : rest ? curve([[10, 1], [200, 0.95], [1000, 0.9]], n) : normal;
  const maxLayers = n < 2 ? 1 : n < 4 ? 2 : n < 40 ? 3 : 4;
  return { n, hard, rest, sets, want: Math.min(want, 1), maxLayers };
}

function pickLayout(p, r) {
  const { n, sets } = p, items = sets * 3;
  const chance = c => r() < c;
  let disp = 0, locks = 0;
  if (n === 12 || n === 13) disp = 1;
  else if (n > 13 && chance(n < 40 ? 0.35 : 0.45)) disp = 1 + Math.floor(r() * (n > 150 ? 3 : 2));
  if (n === 20 || n === 22) locks = 1;
  else if (n > 22 && !p.rest && chance(p.hard ? 0.6 : 0.4)) locks = 1 + Math.floor(r() * (n > 200 ? 3 : n > 60 ? 2 : 1));
  const queue = Array.from({ length: disp }, () => 3 + Math.floor(r() * (n > 100 ? 4 : 2)));
  const rest = items - queue.reduce((a, b) => a + b, 0);
  const deep = n < 2 ? 0.8 : curve([[2, 1.15], [10, 1.6], [30, 1.8], [100, 2], [400, 2.25], [1000, 2.4]], n) + (r() - 0.5) * 0.5 + (p.hard && n > 20 ? 0.3 : 0);
  const shelves = clamp(Math.round(rest / (deep * 2.5)), n < 2 ? sets + 1 : 5, 22 - disp);
  if (rest < shelves * 1.5) return pickLayout(p, r);
  return { disp, locks, queue, shelves, rest };
}

// Every shelf's layer sizes. Null when the pieces do not fit.
function pickSizes(p, lay, free, r) {
  const { shelves: S, locks, rest } = lay;
  const front = Array(S).fill(3);
  const lockAt = new Set();
  while (lockAt.size < Math.min(locks, S - 4)) lockAt.add(Math.floor(r() * S));
  let cut = p.maxLayers === 1 ? S * 3 - rest : Math.max(free, S * 3 - rest);
  for (let guard = 0; cut && guard < 999; guard++) {
    const i = Math.floor(r() * S);
    // Bare shelves only in the first few levels, where room to play matters more than looks.
    if (!lockAt.has(i) && front[i] > (p.n < 6 ? 0 : 1)) { front[i]--; cut--; }
  }
  if (cut) return null;
  const sizes = front.map(f => [f]);
  let left = rest - front.reduce((a, b) => a + b, 0);
  for (let guard = 0; left > 0; guard++) {
    if (guard > 500) return null;
    const i = Math.floor(r() * S);
    if (sizes[i].length >= p.maxLayers || !sizes[i][0]) continue;
    const x = r(), want = Math.min(left, x < 0.6 ? 3 : x < 0.9 ? 2 : 1);
    sizes[i].push(want);
    left -= want;
  }
  return left < 0 ? null : { sizes, lockAt: [...lockAt] };
}

function fill(p, lay, sz, spread, r) {
  const { n, sets } = p;
  const pool = n < 16 ? EARLY.slice() : Array.from({ length: 32 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const types = Math.min(pool.length, sets, n < 4 || p.hard ? sets : Math.max(4, Math.round(sets * curve([[4, 1], [30, 0.85], [100, 0.8], [1000, 0.88]], n))));
  const shelves = sz.sizes.map((s, i) => ({ w: 3, lock: 0, layers: s.map(() => [0, 0, 0]), sizes: s }));
  // Longer waits on the later locks, all well within the sets the rest of the board can give.
  sz.lockAt.forEach((i, k) => { shelves[i].lock = 1 + Math.floor(r() * 2) + k * 2 + (n > 100 ? Math.floor(r() * 3) : 0); });
  for (const q of lay.queue) shelves.push({ w: 1, lock: 0, layers: Array.from({ length: q }, () => [0]), sizes: Array(q).fill(1) });
  const slots = [];
  for (const s of shelves) s.layers.forEach((l, d) => {
    const at = s.w === 1 ? [0] : [0, 1, 2];
    while (at.length > s.sizes[d]) at.splice(Math.floor(r() * at.length), 1);
    const late = s.w === 1 ? d * 0.6 : d + (s.lock ? s.lock / 6 : 0);
    for (const k of at) slots.push({ l, k, late: late + r() * 0.5 });
  });
  slots.sort((a, b) => a.late - b.late);
  // Each set gets a place in line and its three pieces land near it. A bigger spread buries pieces deeper apart.
  const bag = [];
  for (let s = 0; s < sets; s++) {
    const type = pool[s < types ? s : Math.floor(r() * types)], home = r();
    for (let c = 0; c < 3; c++) bag.push({ type, key: home + (r() - 0.5) * spread });
  }
  bag.sort((a, b) => a.key - b.key);
  slots.forEach((s, i) => { s.v = bag[i].type; s.l[s.k] = s.v; });
  const triple = l => l.length === 3 && l[0] && l[0] === l[1] && l[1] === l[2];
  for (let i = 0; i < slots.length; i++) {
    for (let tries = 0; triple(slots[i].l); tries++) {
      if (tries > 60) return null;
      const o = slots[clamp(i + Math.floor((r() - 0.5) * 24), 0, slots.length - 1)], s = slots[i];
      [s.l[s.k], o.l[o.k]] = [o.l[o.k], s.l[s.k]];
      if (triple(o.l)) [s.l[s.k], o.l[o.k]] = [o.l[o.k], s.l[s.k]];
    }
  }
  // Three alike in a row in a dispenser is a gift, not a puzzle.
  const gift = s => s.w === 1 && s.layers.some((l, i) => i > 1 && l[0] === s.layers[i - 1][0] && l[0] === s.layers[i - 2][0]);
  return shelves.some(s => s.layers.some(triple) || gift(s)) ? null : shelves;
}

// Outlines. Rows hold 1 to 3 cells; most boards mirror top to bottom or left to right.
function outline(cells, cols, r) {
  const least = Math.max(3, Math.ceil(cells / cols)), most = Math.min(8, cells);
  const rows = clamp(least + (r() < 0.35 ? 0 : r() < 0.65 ? 1 : 2), least, Math.max(least, most));
  const counts = Array(rows).fill(cols);
  let cut = rows * cols - cells;
  const style = Math.floor(r() * 6);
  const mid = (rows - 1) / 2;
  const weight = i => [
    Math.abs(i - mid),            // diamond
    -Math.abs(i - mid),           // hourglass
    -i,                           // narrow at the top
    i,                            // narrow at the bottom
    i % 2 ? 1 : 0,                // zigzag
    r(),                          // anything
  ][style] + r() * 0.01;
  const order = counts.map((_, i) => [weight(i), i]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  for (let k = 0; cut; k++) { const i = order[k % rows]; if (counts[i] > 1) { counts[i]--; cut--; } }
  const gap = r() < 0.4, side = r();
  const out = [];
  counts.forEach((c, y) => {
    let xs;
    if (c === cols) xs = Array.from({ length: c }, (_, i) => i);
    else if (cols === 3 && c === 2 && gap) xs = [0, 2];                          // hole in the middle
    else if (side < 0.12) xs = Array.from({ length: c }, (_, i) => i);            // steps on the left
    else if (side < 0.24) xs = Array.from({ length: c }, (_, i) => cols - c + i); // steps on the right
    else xs = Array.from({ length: c }, (_, i) => (cols - c) / 2 + i);
    xs.forEach(x => out.push([x, y]));
  });
  return { rows, spots: out };
}

function encode(p, shelves, moves, r) {
  const cols = p.n < 2 ? 2 : 3;
  const { rows, spots } = outline(shelves.length, cols, r);
  // Dispensers sit together, at the bottom or the top.
  const boxes = shelves.filter(s => s.w === 3), qs = shelves.filter(s => s.w === 1), top = qs.length && r() < 0.3;
  const order = top ? [...qs, ...boxes] : [...boxes, ...qs];
  const items = p.sets * 3;
  // A calm player: 1.5 s a move, and a little looking around for each item. Then 2.5 times that.
  const t = Math.max(p.n < 2 ? 60 : 120, Math.round((1.5 * moves + 0.4 * items) * 2.5 / 5) * 5);
  const sixths = v => Math.round(v * 6).toString(36);
  return [t, cols, rows, ...order.map((s, i) => {
    const [x, y] = spots[i];
    return sixths(x + (s.w === 1 ? DISPENSER_NUDGE : 0)) + y.toString(36) + s.lock.toString(36) + s.w + s.layers.flat().map(v => LETTERS[v]).join('');
  })].join(',');
}
const DISPENSER_NUDGE = 0;

// Same puzzle with other item names still counts as a repeat.
const shapeOf = shelves => {
  const names = new Map();
  return shelves.map(s => s.lock + ':' + s.layers.flat().map(v => (v ? names.get(v) ?? (names.set(v, names.size), names.size - 1) : '.')).join(' ')).join('|');
};

const file = v => new URL(v, import.meta.url);
const seen = new Set(), levels = [], solutions = [], stats = [];
const began = Date.now();
for (let n = 1; n <= COUNT; n++) {
  const r = rng(SEED * 1000003 + n * 7919), p = plan(n, r);
  let lay = pickLayout(p, r), best = null;
  let free = Math.round(lay.shelves * curve([[1, 1.2], [10, 1], [50, 0.8], [200, 0.65], [1000, 0.55]], n));
  let spread = curve([[1, 0.4], [50, 0.5], [300, 0.7]], n) * (p.hard && n > 20 ? 2 : 1);
  if (p.hard && n > 20) free = Math.round(free * 0.7);
  const floor = n < 4 ? 1 : p.hard ? 0.35 : 0.55;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (attempt % 15 === 14) { lay = pickLayout(p, r); if (best && best.off < 0.1) break; }
    const sz = pickSizes(p, lay, free, r);
    if (!sz) { lay = pickLayout(p, r); continue; }
    const shelves = fill(p, lay, sz, spread, r);
    if (!shelves || seen.has(shapeOf(shelves))) continue;
    let rate = winRate(shelves, r, 24);
    if (Math.abs(rate - p.want) < 0.15) rate = (rate * 24 + winRate(shelves, r, 96) * 96) / 120;
    const off = Math.abs(rate - p.want);
    if (rate >= floor && (!best || off < best.off)) best = { shelves, rate, off, free };
    if (off < 0.04) break;
    if (rate < p.want) { spread *= 0.88; if (attempt % 2) free++; }
    else { spread = Math.min(3, spread * 1.2); if (attempt % 2) free = Math.max(n < 30 ? 3 : 2, free - 1); }
  }
  if (!best) throw new Error(`Level ${n}: nothing good enough`);
  const { shelves } = best, order = [...shelves];
  const log = solve(shelves, r, 40);
  if (!log) throw new Error(`Level ${n}: no solution`);
  const text = encode(p, shelves, log.length / 2, r);
  // encode() may list dispensers first, so renumber the solution to match.
  const isTop = text.split(',')[3][3] === '1', qn = shelves.filter(s => s.w === 1).length;
  const to = i => (!isTop ? i : i >= order.length - qn ? i - (order.length - qn) : i + qn);
  const moves = log.map(v => to(Math.floor(v / 3)) * 3 + v % 3);
  // The real rules have the last word.
  const g = createGame(decodeLevel(text));
  let ev = [];
  for (let i = 0; i < moves.length; i += 2) {
    const at = v => ({ shelf: Math.floor(v / 3), slot: v % 3 });
    ev = move(g, at(moves[i]), at(moves[i + 1]));
    if (!ev) throw new Error(`Level ${n}: illegal move ${i / 2}`);
  }
  if (!ev.some(e => e.type === 'win')) throw new Error(`Level ${n}: solution does not win`);
  seen.add(shapeOf(shelves));
  levels.push(text);
  solutions.push(moves.map(v => MOVE_CHARS[v]).join(''));
  stats.push({
    n, win: +best.rate.toFixed(2), want: +p.want.toFixed(2), items: p.sets * 3,
    types: new Set(shelves.flatMap(s => s.layers.flat())).size - 1,
    shelves: shelves.length, free: shelves.reduce((a, s) => a + (s.w === 3 ? s.layers[0].filter(v => !v).length : 0), 0),
    layers: Math.max(...shelves.filter(s => s.w === 3).map(s => s.layers.length)),
    disp: qn, locks: shelves.filter(s => s.lock).length, moves: log.length / 2, t: +text.split(',')[0],
  });
  if (n % 100 === 0) console.log(n, ((Date.now() - began) / 1000).toFixed(0) + 's');
}

mkdirSync(file('../../goods/levels/'), { recursive: true });
for (let i = 0; i < levels.length; i += CHUNK) writeFileSync(file(`../../goods/levels/${i / CHUNK + 1}.json`), '[\n' + levels.slice(i, i + CHUNK).map(l => JSON.stringify(l)).join(',\n') + '\n]\n');
writeFileSync(file('../../goods/levels/index.json'), JSON.stringify({ count: levels.length, chunk: CHUNK }) + '\n');
writeFileSync(file('solutions.json'), '[\n' + solutions.map(l => JSON.stringify(l)).join(',\n') + '\n]\n');
console.table(stats.filter(s => [1, 2, 3, 5, 10, 11, 20, 50, 100, 101, 300, 600, 1000].includes(s.n)));
const avg = (l, k) => (l.reduce((a, s) => a + s[k], 0) / l.length).toFixed(2);
for (const [name, f] of [['normal', s => s.n % 10 > 1], ['hard', s => s.n % 10 === 0], ['rest', s => s.n % 10 === 1]]) {
  for (let a = 0; a < COUNT; a += 200) {
    const l = stats.filter(s => f(s) && s.n > a && s.n <= a + 200);
    if (l.length) console.log(name, a + 1, 'win', avg(l, 'win'), 'min', Math.min(...l.map(s => s.win)), 'worst miss', Math.max(...l.map(s => Math.abs(s.win - s.want))).toFixed(2), 'items', avg(l, 'items'), 'free', avg(l, 'free'));
  }
}
