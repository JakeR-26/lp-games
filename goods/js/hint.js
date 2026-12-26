// Finds the next useful moves. No DOM, so tests can use it in Node.
//
// Why it is fast: with one free place on the open shelves, the front items can be rearranged in any order.
// So what decides a board is only which layers have been uncovered and how many places are free:
//   uncovering a shelf's next layer needs 3 free places, taking from a dispenser needs 1, a set gives 3 back.
// `solve` searches that small model all the way to the end; `findHint` turns its next step into real moves.
import { createGame, move, undo, removeSet, shuffle, isWon, isStuck, canMove, canTake } from './engine.js';

const BUDGET_MS = 28;
const plans = new WeakMap(); // game -> last winning plan, so that hints asked one by one stay on course

const now = () => performance.now();
const isEmpty = l => l.every(v => v === null);

// ---- The small model ----

function modelOf(g) {
  const ids = new Map();
  const code = v => { if (!ids.has(v)) ids.set(v, ids.size); return ids.get(v); };
  const shelves = g.shelves.map(s => ({
    wide: s.w === 3, lock: s.lock, key: s.lock && s.key ? code(s.key) : -1,
    layers: s.layers.map(l => l.filter(v => v !== null).map(code)).filter(l => l.length),
  }));
  const st = { pool: new Uint8Array(ids.size), next: new Uint8Array(shelves.length), free: 0, done: new Uint8Array(ids.size), matches: 0, left: 0, owed: 0 };
  shelves.forEach(s => s.layers.forEach(l => { st.left += l.length; }));
  const m = { shelves, st };
  g.shelves.forEach((s, i) => {
    if (!shelves[i].lock && shelves[i].wide) {
      st.free += 3;
      if (!isEmpty(s.layers[0])) uncover(m, st, i);
    }
  });
  tidy(m, st);
  return m;
}

const copy = st => ({ ...st, pool: st.pool.slice(), next: st.next.slice(), done: st.done.slice() });

// Shut shelves open after a number of sets, or after a set of their key item.
const isOpen = (s, st) => (s.key >= 0 ? st.done[s.key] > 0 : s.lock <= st.matches);

function uncover(m, st, i) {
  const { layers } = m.shelves[i];
  while (st.next[i] < layers.length) {
    const l = layers[st.next[i]++];
    if (l.length === 3 && l[0] === l[1] && l[1] === l[2]) { matched(m, st, l[0]); continue; }
    for (const v of l) st.pool[v]++;
    st.free -= l.length;
    return;
  }
}

function matched(m, st, v) {
  st.matches++;
  st.done[v]++;
  st.left -= 3;
  m.shelves.forEach((s, i) => {
    if (s.wide && (s.key >= 0 ? s.key === v && st.done[v] === 1 : s.lock === st.matches)) { st.free += 3; uncover(m, st, i); }
  });
}

const topOf = (m, st, i) => {
  const s = m.shelves[i];
  return !s.wide && isOpen(s, st) && st.next[i] < s.layers.length ? s.layers[st.next[i]][0] : -1;
};

// Make every set that can be made. Doing so never hurts: each one gives back at least as much room as it uses.
function tidy(m, st) {
  const reach = new Uint8Array(st.pool.length);
  while (!st.owed) {
    reach.set(st.pool);
    for (let i = 0; i < m.shelves.length; i++) { const v = topOf(m, st, i); if (v >= 0) reach[v]++; }
    let best = -1;
    for (let v = 0; v < reach.length; v++) {
      if (reach[v] < 3 || st.free < Math.max(1, 3 - st.pool[v])) continue;
      if (best < 0 || st.pool[v] > st.pool[best]) best = v;
    }
    if (best < 0) return;
    const took = Math.min(3, st.pool[best]);
    st.pool[best] -= took;
    st.free += took;
    for (let i = 0, need = 3 - took; need > 0; i++) if (topOf(m, st, i) === best) { st.next[i]++; need--; }
    // The set empties the shelf it was made on. If every shelf has more behind it, one has to come forward
    // before anything else can happen.
    if (!m.shelves.some((s, i) => s.wide && isOpen(s, st) && st.next[i] === s.layers.length)) st.owed = 1;
    matched(m, st, best);
  }
}

/** Uncover shelf i (or take from dispenser i). Returns the new state, or null when impossible or a dead end. */
function step(m, st, i) {
  const s = m.shelves[i];
  if (!isOpen(s, st) || st.next[i] >= s.layers.length || st.free < (s.wide ? 3 : 1)) return null;
  if (st.owed && !s.wide) return null;
  const n = copy(st);
  if (s.wide) { n.owed = 0; uncover(m, n, i); }
  else { n.pool[s.layers[n.next[i]++][0]]++; n.free--; }
  tidy(m, n);
  return n.free > 0 || n.left === 0 ? n : null;
}

const hidden = (m, st, i) => m.shelves[i].layers.length - st.next[i];

function rate(st, noise, rnd) {
  let pairs = 0;
  for (const c of st.pool) if (c === 2) pairs++;
  return st.free + pairs * 0.7 + (noise ? rnd() * noise : 0);
}

function replay(m, plan) {
  let st = m.st;
  for (const { i, rest } of plan) {
    if (st.left === 0) break;
    if (hidden(m, st, i) <= rest) continue;
    st = step(m, st, i);
    if (!st) return false;
  }
  return st.left === 0;
}

/** A full plan [{ i: shelf, rest: hidden layers after }], or null when none is found in time. */
function solve(m, until) {
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let round = 0; round < 12; round++) {
    const seen = new Set(), path = [], limit = 200 << Math.min(round, 5);
    let nodes = 0, cut = false;
    const dfs = st => {
      if (st.left === 0) return true;
      const key = st.next.join();
      if (seen.has(key)) return false;
      if (++nodes > limit || now() > until) { cut = true; return false; }
      seen.add(key);
      const next = [];
      for (let i = 0; i < m.shelves.length; i++) {
        const n = step(m, st, i);
        if (n) next.push({ i, n, r: rate(n, round * 1.5, rnd) });
      }
      next.sort((a, b) => b.r - a.r);
      for (const { i, n } of next) {
        path.push({ i, rest: hidden(m, st, i) - 1 });
        if (dfs(n)) return true;
        path.pop();
        if (cut) return false;
      }
      return false;
    };
    if (dfs(m.st)) return path;
    if (!cut || now() > until) return null; // everything tried, or out of time
  }
  return null;
}

/** True when a way to clear the whole board is found within `ms`. */
export function canFinish(g, ms = 10) {
  return isWon(g) || !!solve(modelOf(g), now() + ms);
}

// ---- Real moves ----

const clone = g => createGame(g);

function spotsOf(g, item) {
  const out = [];
  g.shelves.forEach((s, shelf) => {
    if (!s.lock) s.layers[0].forEach((v, slot) => { if (v === item) out.push({ shelf, slot }); });
  });
  return out;
}

// Best free place for an item that has to get out of the way.
function parkingFor(g, item, notShelf, avoid) {
  let best = null, top = -Infinity;
  g.shelves.forEach((s, shelf) => {
    if (s.w !== 3 || s.lock || shelf === notShelf) return;
    const f = s.layers[0], slot = f.indexOf(null);
    if (slot < 0) return;
    const others = f.filter(v => v !== null && v !== item);
    let r = f.filter(v => v === item).length * 6;
    if (others.length === 2 && others[0] === others[1]) r -= 5; // keep a pair's last place open
    r -= others.length + (s.layers.length > 1 ? 2 : 0) + (shelf === avoid ? 8 : 0);
    if (r > top) { top = r; best = { shelf, slot }; }
  });
  return best;
}

// Bring three of `item` together on shelf `host`. Works on a copy; returns { g, moves } or null.
function gather(g0, item, host) {
  const g = clone(g0), moves = [];
  while (moves.length < 9) {
    const f = g.shelves[host].layers[0], slot = f.indexOf(null);
    let from, to;
    if (slot >= 0) {
      // Leave until last any source that gives no place back.
      const cost = p => {
        const s = g.shelves[p.shelf];
        return s.w === 1 ? 2 : s.layers.length > 1 && s.layers[0].filter(v => v !== null).length === 1 ? 1 : 0;
      };
      from = spotsOf(g, item).filter(p => p.shelf !== host).sort((a, b) => cost(a) - cost(b))[0];
      to = { shelf: host, slot };
    } else {
      const s = f.findIndex(v => v !== item);
      from = { shelf: host, slot: s };
      to = parkingFor(g, f[s], host, -1);
    }
    if (!from || !to) return null;
    const events = move(g, from, to);
    if (!events) return null;
    moves.push({ from, to });
    if (events.some(e => e.type === 'match')) return { g, moves };
  }
  return null;
}

function bestSet(g, plan, until) {
  const options = [], items = new Set();
  g.shelves.forEach(s => { if (!s.lock) s.layers[0].forEach(v => { if (v !== null) items.add(v); }); });
  for (const item of items) {
    if (spotsOf(g, item).length < 3) continue;
    g.shelves.forEach((s, host) => {
      if (s.w !== 3 || s.lock) return;
      const f = s.layers[0], have = f.filter(v => v === item).length, other = f.filter(v => v !== null).length - have;
      // A deeper host is worth half a move, as the set also uncovers its next layer.
      options.push({ item, host, cost: 3 - have + other - (s.layers.length > 1 ? 0.5 : 0) });
    });
  }
  options.sort((a, b) => a.cost - b.cost);
  let fallback = null, tried = 0;
  for (const o of options) {
    if (tried >= 40 || (fallback && now() > until)) break;
    const r = gather(g, o.item, o.host);
    if (!r) continue;
    tried++;
    if (isWon(r.g)) return r;
    if (isStuck(r.g)) continue;
    fallback ||= r;
    const m = modelOf(r.g);
    if (!plan) return r;
    if (replay(m, plan)) return r;
    const other = solve(m, Math.min(until, now() + 4));
    if (other) return { ...r, plan: other };
  }
  return fallback;
}

// Empty the front of shelf i, or take one item from dispenser i.
function open(g0, i, avoid) {
  const g = clone(g0), moves = [], w = g.shelves[i].w, depth = g.shelves[i].layers.length;
  while (moves.length < 3 && g.shelves[i].layers.length === depth) {
    const slot = g.shelves[i].layers[0].findIndex(v => v !== null);
    if (slot < 0) break;
    const from = { shelf: i, slot }, to = parkingFor(g, g.shelves[i].layers[0][slot], i, avoid);
    if (!to) return null;
    const events = move(g, from, to);
    moves.push({ from, to });
    if (w === 1 || events.some(e => e.type === 'match')) break;
  }
  return moves.length ? { g, moves } : null;
}

/** The next useful moves as [{ from, to }, ...], in order, up to the next set (at most a handful). Null when
 *  nothing can move. Asking again after each move carries on with the same plan. */
export function findHint(g, ms = BUDGET_MS) {
  if (isWon(g) || isStuck(g)) return null;
  const until = now() + ms;
  let cur = clone(g), plan = plans.get(g);
  const all = [];
  while (all.length < 8 && !isWon(cur) && !isStuck(cur)) {
    const m = modelOf(cur);
    if (!plan || !replay(m, plan)) plan = solve(m, all.length ? until : now() + ms * 0.7);
    const set = bestSet(cur, plan, until);
    if (set) {
      if (set.plan) plan = set.plan;
      all.push(...set.moves);
      break;
    }
    const st = m.st;
    let todo = (plan || []).filter(p => hidden(m, st, p.i) > p.rest).map(p => p.i);
    if (!todo.length) { // no way to finish is known, so uncover whatever leaves most room
      todo = m.shelves.map((s, i) => ({ i, n: step(m, st, i) })).filter(o => o.n)
        .sort((a, b) => rate(b.n) - rate(a.n)).map(o => o.i);
    }
    const r = todo.length ? open(cur, todo[0], todo[1] ?? -1) : null;
    if (!r) break;
    all.push(...r.moves);
    cur = r.g;
  }
  if (plan) plans.set(g, plan); else plans.delete(g);
  if (!all.length) { // lost position: still offer something legal
    g.shelves.some((s, shelf) => s.layers[0].some((v, slot) => {
      const from = { shelf, slot };
      if (!canTake(g, from)) return false;
      const to = parkingFor(g, v, shelf, -1);
      if (to) all.push({ from, to });
      return !!to;
    }));
  }
  return all.length && canMove(g, all[0].from, all[0].to) ? all : null;
}

/** The item most worth removing with the booster: leaves a board that can be finished, digs deepest, and
 *  frees most room. Null when no item has three left. */
export function bestRemoval(g) {
  const items = new Set(g.shelves.flatMap(s => s.layers.flat()).filter(Boolean));
  let best = null, top = -Infinity;
  for (const item of items) {
    const after = clone(g), events = removeSet(after, item);
    if (!events) continue;
    const buried = events[0].at.reduce((sum, p) => sum + p.layer + (g.shelves[p.shelf].lock ? 2 : 0), 0);
    const r = buried * 2 + modelOf(after).st.free + (canFinish(after, 3) ? 1000 : 0) - (isStuck(after) ? 1000 : 0);
    if (r > top) { top = r; best = item; }
  }
  return best;
}

/** Shuffle for the booster. Returns the engine's events, or null when there is nothing to mix. */
export function usefulShuffle(g) {
  // A mix keeps the same places filled, so with no room left first step back to where there was some.
  while (isStuck(g) && undo(g));
  let events = null;
  for (let i = 0; i < 10; i++) { // keep the first mix that can still be finished
    if (events) undo(g);
    events = shuffle(g);
    if (!events || (!isStuck(g) && canFinish(g, 4))) break;
  }
  return events;
}
