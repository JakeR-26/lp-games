// Fast model of the goods engine plus a player bot that thinks in whole actions: "finish a set" or "dig a shelf out".
// The bot only ever looks at front layers, as a person must, so its win rate is a fair guide to difficulty.
// Board: 5 bytes per shelf [slot, slot, slot, layer, lock]. A shelf with a key keeps lock 1 until its item is matched. Items are 1-32, 0 is empty. Moves are shelf*3+slot.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** shelves: [{ w, lock, key?: item, layers: number[][] }] */
export function start(shelves) {
  const b = new Uint8Array(shelves.length * 5);
  shelves.forEach((s, i) => {
    s.layers[0].forEach((v, k) => { b[i * 5 + k] = v; });
    b[i * 5 + 4] = s.lock || 0;
  });
  return { b, left: shelves.reduce((n, s) => n + s.layers.flat().filter(Boolean).length, 0) / 3, log: [] };
}
const clone = st => ({ b: st.b.slice(), left: st.left, log: st.log.slice() });

function reveal(sh, b, i) {
  const o = i * 5;
  if (b[o] || b[o + 1] || b[o + 2]) return;
  const next = sh[i].layers[b[o + 3] + 1];
  if (!next) return;
  b[o + 3]++;
  for (let k = 0; k < next.length; k++) b[o + k] = next[k];
}

function step(sh, st, i, k, j, m) {
  const { b } = st, o = j * 5;
  b[o + m] = b[i * 5 + k];
  b[i * 5 + k] = 0;
  st.log.push(i * 3 + k, j * 3 + m);
  if (b[o] && b[o] === b[o + 1] && b[o] === b[o + 2]) {
    const v = b[o];
    b[o] = b[o + 1] = b[o + 2] = 0;
    st.left--;
    for (let q = 0; q < sh.length; q++) if (b[q * 5 + 4] && (!sh[q].key || sh[q].key === v)) b[q * 5 + 4]--;
    reveal(sh, b, j);
  }
  reveal(sh, b, i);
}

const open = (sh, b, i) => sh[i].w === 3 && b[i * 5 + 4] === 0;
const slotIn = (b, i) => { const o = i * 5; return !b[o] ? 0 : !b[o + 1] ? 1 : !b[o + 2] ? 2 : -1; };

// Put the item at i,k somewhere other than its own shelf, next to its twin when possible.
function stash(sh, st, i, k, rnd) {
  const { b } = st, v = b[i * 5 + k];
  let best = -1, score = -99;
  for (let j = 0; j < sh.length; j++) {
    if (j === i || !open(sh, b, j) || slotIn(b, j) < 0) continue;
    const o = j * 5;
    let same = 0, n = 0;
    for (let q = 0; q < 3; q++) if (b[o + q]) { n++; if (b[o + q] === v) same++; }
    const more = b[o + 3] < sh[j].layers.length - 1;
    // Shelves already emptied out are the best place to park things.
    const s = same * 3 + (more ? n * 0.4 : 1) + rnd() * 0.8;
    if (s > score) { score = s; best = j; }
  }
  if (best < 0) return false;
  step(sh, st, i, k, best, slotIn(b, best));
  return true;
}

function finishSet(sh, from, v, j, rnd) {
  const st = clone(from), { b } = st, goal = st.left - 1, o = j * 5;
  for (let guard = 0; guard < 8 && st.left > goal; guard++) {
    const m = slotIn(b, j);
    if (m >= 0) {
      let bi = -1, bk = 0, score = -99;
      for (let i = 0; i < sh.length; i++) {
        if (i === j || b[i * 5 + 4]) continue;
        const n = (b[i * 5] ? 1 : 0) + (b[i * 5 + 1] ? 1 : 0) + (b[i * 5 + 2] ? 1 : 0);
        for (let k = 0; k < sh[i].w; k++) {
          if (b[i * 5 + k] !== v) continue;
          const s = rnd() - n;
          if (s > score) { score = s; bi = i; bk = k; }
        }
      }
      if (bi < 0) return null;
      step(sh, st, bi, bk, j, m);
    } else {
      const k = b[o] !== v ? 0 : b[o + 1] !== v ? 1 : 2;
      if (!stash(sh, st, j, k, rnd)) return null;
    }
  }
  return st.left <= goal ? st : null;
}

function dig(sh, from, i, rnd) {
  const st = clone(from), layer = st.b[i * 5 + 3];
  for (let k = 0; k < sh[i].w; k++) {
    if (st.b[i * 5 + 3] !== layer) break;
    if (st.b[i * 5 + k] && !stash(sh, st, i, k, rnd)) return null;
  }
  return st;
}

const depth = b => { let d = 0; for (let q = 3; q < b.length; q += 5) d += b[q]; return d; };

/** Play once. noise 0 = careful, 1 = casual. Returns the move log on a win, else null. */
export function play(sh, first, rnd, noise) {
  let st = clone(first);
  const seen = new Uint8Array(33);
  while (st.left) {
    const { b } = st, d0 = depth(b), len = st.log.length;
    if (noise && rnd() < 0.06 * noise) { // a careless move
      const i = Math.floor(rnd() * sh.length), k = Math.floor(rnd() * sh[i].w);
      if (b[i * 5 + k] && !b[i * 5 + 4]) stash(sh, st, i, k, rnd);
      if (!st.left) break;
    }
    seen.fill(0);
    for (let i = 0; i < sh.length; i++) if (!b[i * 5 + 4]) for (let k = 0; k < sh[i].w; k++) seen[b[i * 5 + k]]++;
    let best = null, score = -99;
    const lookDeeper = noise && rnd() < 0.1 * noise;
    if (!lookDeeper) for (let v = 1; v < 33; v++) {
      if (seen[v] < 3) continue;
      for (let j = 0; j < sh.length; j++) {
        if (!open(sh, b, j)) continue;
        const o = j * 5, same = (b[o] === v) + (b[o + 1] === v) + (b[o + 2] === v);
        const others = (b[o] ? 1 : 0) + (b[o + 1] ? 1 : 0) + (b[o + 2] ? 1 : 0) - same;
        if (!same && others) continue; // never the best place, skip for speed
        const c = finishSet(sh, st, v, j, rnd);
        if (!c) continue;
        const s = -(c.log.length - len) / 2 + (depth(c.b) - d0) * 0.8 + rnd() * (0.3 + noise * 1.5);
        if (s > score) { score = s; best = c; }
      }
    }
    if (!best) for (let i = 0; i < sh.length; i++) {
      if (b[i * 5 + 4] || b[i * 5 + 3] >= sh[i].layers.length - 1) continue;
      const c = dig(sh, st, i, rnd);
      if (!c) continue;
      let pairs = 0;
      for (let j = 0; j < sh.length; j++) {
        if (!open(sh, c.b, j)) continue;
        const o = j * 5;
        if ((c.b[o] && (c.b[o] === c.b[o + 1] || c.b[o] === c.b[o + 2])) || (c.b[o + 1] && c.b[o + 1] === c.b[o + 2])) pairs++;
      }
      const s = -(c.log.length - len) / 2 + pairs * 0.5 + rnd() * (0.5 + noise * 1.5);
      if (s > score) { score = s; best = c; }
    }
    if (!best) {
      if (lookDeeper) continue;
      return null;
    }
    st = best;
  }
  return st.log;
}

export function winRate(sh, rnd, runs) {
  const first = start(sh);
  let wins = 0;
  for (let i = 0; i < runs; i++) if (play(sh, first, rnd, 1)) wins++;
  return wins / runs;
}

/** Shortest win out of several careful tries, or null. */
export function solve(sh, rnd, runs) {
  const first = start(sh);
  let best = null;
  for (let i = 0; i < runs; i++) {
    const log = play(sh, first, rnd, i % 4 === 3 ? 0.5 : 0);
    if (log && (!best || log.length < best.length)) best = log;
  }
  return best;
}
// One character per place on the board, so a saved solution is a string: from, to, from, to...
export const MOVE_CHARS = Array.from({ length: 200 }, (_, i) => String.fromCharCode(i < 94 ? 33 + i : 98 + i)).filter(c => c !== '"' && c !== '\\').join('');
