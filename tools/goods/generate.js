// Makes goods/levels/*.json and tools/goods/solutions.json.  node tools/goods/generate.js [count] [seed]
// Same seed, same levels: nothing here depends on the clock.
import { writeFileSync, mkdirSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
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
const SETS = [[1, 3], [2, 7], [4, 9], [10, 13], [20, 14], [50, 16], [100, 18], [300, 21], [600, 23], [1000, 25]];

// What makes a level more than sorting. Each twist has a level where it first appears, on its own.
// After that levels take turns: some have none, most have one or two, and neighbours differ.
const FIRST = { chute: 12, belt: 15, lock: 20, parcel: 25, key: 32, side: 40, door: 50, dark: 60, pair: 75 };
const MOVING = ['belt', 'side', 'pair'];
const TWISTS = (() => {
  const all = [[]], r = rng(SEED + 5), recent = [];
  for (let n = 1; n <= 2000; n++) {
    const intro = Object.keys(FIRST).find(k => FIRST[k] === n);
    const known = Object.keys(FIRST).filter(k => FIRST[k] < n);
    let pick = intro ? [intro] : [];
    if (!intro && known.length) {
      const x = r(), most = n % 10 === 1 ? 1 : n < 60 ? 1 : n < 150 ? 2 : 3;
      const want = x < 0.22 && n % 10 ? 0 : Math.min(most, 1 + Math.floor(r() * most));
      // The longer since a twist was used, the likelier it is to turn up.
      const order = known.map(k => {
        const ago = recent.lastIndexOf(k) < 0 ? 40 : recent.length - recent.lastIndexOf(k);
        return [Math.min(ago, 40) * (0.4 + r()) * (all[n - 1].includes(k) ? 0.15 : 1), k];
      }).sort((a, b) => b[0] - a[0]).map(o => o[1]);
      for (const k of order) {
        if (pick.length >= want) break;
        if (!(MOVING.includes(k) && pick.some(o => MOVING.includes(o)))) pick.push(k);
      }
    }
    all.push(pick);
    recent.push(...pick);
  }
  return all;
})();

// How a level feels. Most of the goods should be in plain sight, so that players plan rather than dig:
//   wide has many shelves and little behind them, even sits in between, and deep, now and then, is a few tall stacks.
//   cells is the most cabinets, layers the most goods one behind another, each the goods per cabinet to aim for.
const FEELS = {
  wide: { cells: 15, layers: 2, each: 4.7 },
  even: { cells: 12, layers: 3, each: 5.9 },
  deep: { cells: 8, layers: 5, each: 9.5 },
};
const FEEL = (() => {
  const all = [], r = rng(SEED + 9);
  for (let n = 0; n <= 2000; n++) {
    const x = r(), settled = n >= 20 && !Object.values(FIRST).includes(n);
    all.push(!settled ? 'even' : x < 0.12 && !all.slice(-5).includes('deep') ? 'deep' : x < 0.58 ? 'wide' : 'even');
  }
  return all;
})();

/** What level n should be like. The tenth of every ten is hard, the one after it is a rest. */
function plan(n, r) {
  const pos = n % 10, hard = pos === 0, rest = pos === 1 && n > 10;
  const size = hard ? 1.1 : rest ? 0.72 : 0.85 + pos * 0.02 + (r() - 0.5) * 0.16;
  const sets = n < 4 ? [3, 7, 8][n - 1] : Math.round(curve(SETS, n) * size);
  const normal = curve([[1, 1], [10, 0.97], [50, 0.9], [200, 0.82], [1000, 0.72]], n) + (5 - pos) * 0.012;
  const want = n < 4 ? 1 : hard ? curve([[10, 0.88], [50, 0.72], [200, 0.55], [1000, 0.45]], n)
    : rest ? curve([[10, 1], [200, 0.95], [1000, 0.9]], n) : normal;
  const feel = FEEL[n], maxLayers = n < 2 ? 1 : n < 4 ? 2 : FEELS[feel].layers;
  return { n, hard, rest, feel, most: sets, sets, twists: TWISTS[n], want: Math.min(want, 1), maxLayers };
}

function pickLayout(p, r) {
  const { n } = p, feel = FEELS[p.feel];
  const has = k => p.twists.includes(k);
  const disp = !has('chute') ? 0 : n < 40 ? 1 : 1 + Math.floor(r() * (n > 150 && !p.twists.some(k => MOVING.includes(k)) ? 3 : 2));
  const locks = !has('lock') ? 0 : n < 40 ? 1 : 1 + Math.floor(r() * (n > 200 && !has('pair') ? 3 : 2));
  const queue = Array.from({ length: disp }, () => 3 + Math.floor(r() * (n > 100 ? 4 : 2)));
  // Moving rows are strips of one-item shelves, mostly full, with more of them than fit on screen at once.
  const strips = Array.from({ length: has('pair') ? 2 : has('belt') || has('side') ? 1 : 0 }, () => {
    const side = has('side'), len = side ? 9 + Math.floor(r() * 3) : 11 + Math.floor(r() * 4);
    return { dir: side ? 'v' : 'h', len, goods: Math.round(len * (0.7 + r() * 0.18)) };
  });
  const stripGoods = strips.reduce((a, b) => a + b.goods, 0);
  // Moving rows take up room too, so there are fewer cabinets beside them, but always few enough that goods stay big on a phone.
  const most = feel.cells - (p.feel === 'deep' ? 0 : has('pair') ? 4 : has('side') ? 3 : strips.length ? 2 : 0) - Math.ceil(disp / 2);
  const extra = queue.reduce((a, b) => a + b, 0) + stripGoods;
  p.sets = n < 20 ? p.most : Math.min(p.most, Math.floor((most * feel.each + extra) / 3));
  const rest = p.sets * 3 - extra;
  const each = n < 2 ? 2 : n < 20 ? curve([[2, 2.9], [10, 4], [20, 4.4]], n) : feel.each * (0.92 + r() * 0.12) * (p.feel === 'deep' ? 1 : curve([[20, 0.74], [150, 0.97]], n));
  const shelves = clamp(Math.round(rest / each), n < 2 ? p.sets + 1 : 6, most);
  if (rest < shelves * 1.5) return pickLayout(p, r);
  return { disp, locks, queue, shelves, rest, strips };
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
  lay.strips.forEach((b, i) => {
    const full = mix(Array.from({ length: b.len }, (_, k) => +(k < b.goods)), r);
    for (const f of full) shelves.push({ w: 1, spot: true, belt: i + 1, lock: 0, layers: [[0]], sizes: [f] });
  });
  const slots = [];
  for (const s of shelves) s.layers.forEach((l, d) => {
    const at = s.w === 1 ? [0] : [0, 1, 2];
    while (at.length > s.sizes[d]) at.splice(Math.floor(r() * at.length), 1);
    const late = s.spot ? r() * 1.2 : s.w === 1 ? d * 0.6 : d + (s.lock ? s.lock / 6 : 0);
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
  if (shelves.some(s => s.layers.some(triple) || gift(s))) return null;
  return addTwists(p, lay, shelves, r) ? shelves : null;
}

const mix = (list, r) => list.map(v => [r(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

// Mark the shelves that open and close, need a key, or hide what is on them. False when it cannot be done.
function addTwists(p, lay, shelves, r) {
  const has = k => p.twists.includes(k), { n } = p;
  const plain = () => mix(shelves.filter(s => s.w === 3 && !s.lock && !s.door), r);
  if (has('key')) {
    for (let k = n < 60 ? 1 : 1 + Math.floor(r() * 2); k > 0; k--) {
      const s = plain()[0];
      s.lock = 1;
      // The key item needs a full set outside every shut shelf, so it can always be reached.
      const out = new Map();
      for (const o of shelves) if (!o.lock) for (const v of o.layers.flat()) if (v) out.set(v, (out.get(v) || 0) + 1);
      const used = shelves.map(o => o.key), keys = mix([...out].filter(([v, c]) => c >= 3 && !used.includes(v)), r);
      if (!keys.length) return false;
      s.key = keys[0][0];
    }
  }
  p.rows = lay.strips.map((b, i) => ({ ...b, back: r() < 0.5, mine: shelves.filter(s => s.belt === i + 1) }));
  const still = shelves.filter(s => s.w === 3 && !s.lock);
  if (still.length < 2) return false;
  if (has('door')) {
    const ds = plain().slice(0, Math.min(still.length - 2, n < 80 ? 2 : 2 + Math.floor(r() * 3)));
    if (!ds.length) return false;
    ds.forEach((s, i) => { s.door = 1 + ((i * 5 + Math.floor(r() * 3)) % 12); });
  }
  // Nothing goes back on a moving shelf, so there must be room on shelves that stay put and stay open.
  const room = plain().reduce((a, s) => a + s.layers[0].filter(v => !v).length, 0);
  if (room < (n < 60 ? 3 : 2)) return false;
  if (has('dark')) {
    const ds = mix(shelves.filter(s => s.w === 3 && s.layers.length > 1 && !s.lock), r).slice(0, n < 90 ? 3 : 3 + Math.floor(r() * 4));
    if (!ds.length) return false;
    ds.forEach(s => { s.dark = true; });
  }
  if (has('parcel')) {
    const spots = mix(shelves.flatMap(s => s.layers.flat().map((v, k) => (v && k < 36 ? [s, k] : null)).filter(Boolean)), r);
    spots.slice(0, Math.max(3, Math.round(spots.length * (n < 50 ? 0.12 : 0.1 + r() * 0.12)))).forEach(([s, k]) => { (s.wraps ??= []).push(k); });
  }
  return true;
}

// Returns { text, order }: order lists the shelves as they are numbered in the level.
function encode(p, shelves, moves) {
  const b36 = v => v.toString(36), two = v => b36(v).padStart(2, '0');
  const order = [...shelves.filter(s => !s.belt), ...p.rows.flatMap(b => b.mine)];
  const items = p.sets * 3;
  // A calm player: 1.5 s a move, and a little looking around for each item. Then 2.5 times that,
  // and more again when shelves are not always there or goods are hidden.
  const waiting = 1 + (p.rows.length ? 0.35 : 0) + (p.twists.includes('door') ? 0.15 : 0) + (p.twists.includes('dark') || p.twists.includes('parcel') ? 0.1 : 0);
  const t = Math.max(p.n < 2 ? 60 : 120, Math.round((1.5 * moves + 0.4 * items) * 2.5 * waiting / 5) * 5);
  const text = [t, ...order.map(s => b36(s.lock) + (s.spot ? 0 : s.w) + s.layers.flat().map(v => LETTERS[v]).join('')
      + (s.key ? '+' + LETTERS[s.key] : '') + (s.door ? '!' + b36(s.door) : '') + (s.dark ? '*' : '')
      + (s.wraps ? '~' + s.wraps.sort((a, b) => a - b).map(b36).join('') : '')),
  ...p.rows.map(b => '=' + (b.back ? b.dir.toUpperCase() : b.dir) + two(b.dir === 'v' ? 24 : 16) + two(order.indexOf(b.mine[0])) + two(b.mine.length))].join(',');
  return { text, order };
}

// Same puzzle with other item names still counts as a repeat.
const shapeOf = shelves => {
  const names = new Map();
  return shelves.map(s => s.lock + (s.key ? 'k' : '') + ':' + s.layers.flat().map(v => (v ? names.get(v) ?? (names.set(v, names.size), names.size - 1) : '.')).join(' ')).join('|');
};

function make(n, again = 0) {
  const r = rng(SEED * 1000003 + n * 7919 + again * 104729), p = plan(n, r);
  let lay = pickLayout(p, r), best = null;
  let free = Math.round(lay.shelves * curve([[1, 1.2], [10, 1], [50, 0.8], [200, 0.65], [1000, 0.55]], n));
  let spread = curve([[1, 0.4], [50, 0.5], [300, 0.7]], n) * (p.hard && n > 20 ? 2 : 1);
  if (p.hard && n > 20) free = Math.round(free * 0.7);
  const floor = n < 4 ? 1 : p.hard ? 0.35 : 0.55;
  for (let attempt = 0; attempt < 90; attempt++) {
    if (attempt % 15 === 14) { lay = pickLayout(p, r); if (best && best.off < 0.1) break; }
    if (attempt >= 60 && best) break;
    const sz = pickSizes(p, lay, free, r);
    if (!sz) { lay = pickLayout(p, r); continue; }
    const shelves = fill(p, lay, sz, spread, r);
    if (!shelves) continue;
    const rows = p.rows;
    let rate = winRate(shelves, r, 24);
    if (Math.abs(rate - p.want) < 0.15) rate = (rate * 24 + winRate(shelves, r, 96) * 96) / 120;
    const off = Math.abs(rate - p.want);
    if (rate >= floor && (!best || off < best.off)) best = { shelves, rate, off, rows, sets: p.sets };
    if (off < 0.04) break;
    if (rate < p.want) { spread *= 0.88; if (attempt % 2) free++; }
    else { spread = Math.min(3, spread * 1.2); if (attempt % 2) free = Math.max(n < 30 ? 3 : 2, free - 1); }
  }
  if (!best && again < 5) return make(n, again + 1);
  if (!best) throw new Error(`Level ${n}: nothing good enough (${p.twists})`);
  const { shelves } = best;
  p.rows = best.rows;
  p.sets = best.sets;
  const log = solve(shelves, r, 40);
  if (!log && again < 5) return make(n, again + 1);
  if (!log) throw new Error(`Level ${n}: no solution`);
  const { text, order } = encode(p, shelves, log.length / 2);
  const moves = log.map(v => order.indexOf(shelves[Math.floor(v / 3)]) * 3 + v % 3);
  // The real rules have the last word.
  const g = createGame(decodeLevel(text));
  let ev = [];
  for (let i = 0; i < moves.length; i += 2) {
    const at = v => ({ shelf: Math.floor(v / 3), slot: v % 3 });
    ev = move(g, at(moves[i]), at(moves[i + 1]));
    if (!ev) throw new Error(`Level ${n}: illegal move ${i / 2}`);
  }
  if (!ev.some(e => e.type === 'win')) throw new Error(`Level ${n}: solution does not win`);
  return {
    n, text, shape: shapeOf(shelves), solution: moves.map(v => MOVE_CHARS[v]).join(''),
    stats: {
      n, feel: p.feel, twists: p.twists.join('+'), win: +best.rate.toFixed(2), want: +p.want.toFixed(2), items: p.sets * 3, shelves: shelves.length, still: shelves.filter(s => s.w === 3).length,
      layers: shelves.filter(s => s.w === 3).reduce((a, s, _, all) => a + s.layers.length / all.length, 0),
      free: shelves.reduce((a, s) => a + (s.w === 3 ? s.layers[0].filter(v => !v).length : 0), 0), moves: log.length / 2, t: +text.split(',')[0],
    },
  };
}

// Each level depends only on its number and the seed, so they can be made in any order, on several threads.
const THREADS = 4;
if (!isMainThread) {
  for (let n = workerData + 1; n <= COUNT; n += THREADS) parentPort.postMessage(make(n));
} else {
  const made = [];
  let count = 0;
  await Promise.all(Array.from({ length: THREADS }, (_, i) => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: i, argv: process.argv.slice(2) });
    w.on('message', m => { made[m.n - 1] = m; if (++count % 100 === 0) console.log(`${count} made`); });
    w.on('error', reject);
    w.on('exit', resolve);
  })));
  if (new Set(made.map(m => m.shape)).size !== COUNT) throw new Error('two levels are the same: change the seed');
  const file = v => new URL(v, import.meta.url), lines = l => '[\n' + l.map(x => JSON.stringify(x)).join(',\n') + '\n]\n';
  mkdirSync(file('../../goods/levels/'), { recursive: true });
  for (let i = 0; i < COUNT; i += CHUNK) writeFileSync(file(`../../goods/levels/${i / CHUNK + 1}.json`), lines(made.slice(i, i + CHUNK).map(m => m.text)));
  writeFileSync(file('../../goods/levels/index.json'), JSON.stringify({ count: COUNT, chunk: CHUNK }) + '\n');
  writeFileSync(file('solutions.json'), lines(made.map(m => m.solution)));
  const stats = made.map(m => m.stats);
  console.table(stats.filter(s => Object.values(FIRST).includes(s.n) || [1, 2, 10, 100, 300, 600, 1000].includes(s.n)));
  const avg = (l, k) => (l.reduce((a, s) => a + s[k], 0) / l.length).toFixed(2);
  for (const [name, f] of [['normal', s => s.n % 10 > 1], ['hard', s => s.n % 10 === 0], ['rest', s => s.n % 10 === 1]]) {
    for (let a = 0; a < COUNT; a += 200) {
      const l = stats.filter(s => f(s) && s.n > a && s.n <= a + 200);
      if (l.length) console.log(name, a + 1, 'win', avg(l, 'win'), 'min', Math.min(...l.map(s => s.win)), 'worst miss', Math.max(...l.map(s => Math.abs(s.win - s.want))).toFixed(2), 'items', avg(l, 'items'), 'free', avg(l, 'free'));
    }
  }
  for (const name of Object.keys(FEELS)) {
    const l = stats.filter(s => s.feel === name && s.n >= 20);
    if (l.length) console.log(name, l.length, 'cabinets', avg(l, 'still'), 'layers', avg(l, 'layers'), 'items', avg(l, 'items'), 'worst miss', Math.max(...l.map(s => Math.abs(s.win - s.want))).toFixed(2));
  }
  const uses = {};
  stats.forEach(s => (s.twists || 'none').split('+').forEach(k => { uses[k] = (uses[k] || 0) + 1; }));
  console.log(uses);
}
