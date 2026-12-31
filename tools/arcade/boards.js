// Works out boards for the Snakes and Ladders machine that differ to look at but pay like the first one, and compares the boards there are.
//   node tools/arcade/boards.js                    how each board in pusher/js/snakes-boards.js plays
//   node tools/arcade/boards.js <seed> <ladders> <snakes>    a new one. Ladders and snakes: how many rows each spans, such as 2,2,3,4,8
import { BOARDS, JACKPOT, WEIGHT, cellOf, ride, land, rollDice, takeTurn } from '../../pusher/js/snakes-rules.js';
import { seeded } from './page.js';

/** What a trip from start to finish gives on average, worked out exactly: every place the light can be, with and without a doubled ticket square to come. */
export function odds(board, close = 1e-7) {
  const { jumps, squares } = board;
  // Every move there is: from which place, to which, how likely, and what it gives.
  const from = [], to = [], chance = [], o = { rolls: 0, tickets: 0, pot: 0, shower: 0, bundle: 0, snakes: 0, ladders: 0 }, keys = Object.keys(o), gives = keys.map(() => new Float64Array(202));
  let met = 0; const meets = new Float64Array(202);
  for (let s = 1; s < 100; s++) {
    const w = [1, 2, 3, 4, 5, 6].map(r => s >= WEIGHT.from && s + r < 100 && land(board, jumps, s + r, r).at < s ? WEIGHT.snake : 1), all = w.reduce((a, b) => a + b);
    for (const d of [0, 1]) {
      const i = s * 2 + d, give = (k, n) => { gives[keys.indexOf(k)][i] += n; }; give('rolls', 1);
      for (let r = 1; r <= 6; r++) {
        const x = w[r - 1] / all, on = s + r; if (on >= 100) continue;
        const l = land(board, jumps, on, r), way = [on, ...l.way], at = l.at, sq = squares[at]; let e = d, high = false;
        for (let j = 1; j < way.length; j++) if (way[j] < way[j - 1]) { give('snakes', x); high ||= way[j - 1] > 90; } else give('ladders', x);
        if (l.on) { give('snakes', x); high ||= way.at(-1) > 90 && at < s; }
        if (high) meets[i] += x;
        if (sq?.kind === 'tickets') { give('tickets', x * sq.n * (1 + d)); e = 0; }
        if (sq?.kind === 'double') e = 1;
        if (sq?.kind === 'jackpot') give('pot', x * sq.n);
        if (sq?.kind === 'shower') give('shower', x);
        if (sq?.kind === 'bundle') give('bundle', x);
        if (sq?.kind === 'again') give('rolls', -x);     // that throw is free
        from.push(i); to.push(at * 2 + e); chance.push(high ? -x : x);
      }
    }
  }
  const F = Int16Array.from(from), T = Int16Array.from(to), C = Float64Array.from(chance), N = F.length;
  // p: the chance of being at each place. m: the same for trips that have not met one of the snakes near the end.
  let p = new Float64Array(202), m = new Float64Array(202), left = 1; p[2] = m[2] = 1;
  const been = new Float64Array(202);
  while (left > close) {
    const q = new Float64Array(202), n = new Float64Array(202);
    for (let i = 2; i < 200; i++) { been[i] += p[i]; met += m[i] * meets[i]; }
    for (let k = 0; k < N; k++) { const c = C[k]; if (c > 0) { q[T[k]] += p[F[k]] * c; n[T[k]] += m[F[k]] * c; } else q[T[k]] -= p[F[k]] * c; }
    p = q; m = n; left = 0; for (let i = 2; i < 200; i++) left += p[i];
  }
  keys.forEach((k, j) => { for (let i = 2; i < 200; i++) o[k] += been[i] * gives[j][i]; });
  o.top = met;                                   // how likely a trip is to meet one of the snakes near the end
  return o;
}
/** The same for any board, measured by playing this many trips: for the boards whose snakes do something of their own, which odds knows nothing of. snakes counts rides on the giant snake and times caught too. trip: how many rolls the shortest tenth, the middle one and the longest tenth of trips take at most, or at least. */
export function measure(which, trips = 20000, random = seeded(1)) {
  const o = { rolls: 0, tickets: 0, pot: 0, shower: 0, bundle: 0, snakes: 0, ladders: 0 }, long = [];
  for (let k = 0; k < trips; k++) {
    const game = { board: which, square: 1, jackpot: JACKPOT, double: false };
    for (let n = 1, free = false; ; n++) {
      const t = takeTurn(game, rollDice(game, random), random);
      if (!free) o.rolls++;
      free = t.kind === 'again';
      if (t.kind === 'tickets') o.tickets += t.n; else if (t.kind === 'jackpot') o.pot += t.n; else if (t.kind in o) o[t.kind]++;
      let at = t.path.at(-1); for (const to of t.jumps) { if (to < at) o.snakes++; else o.ladders++; at = to; }
      if (t.ridden || t.chase?.out) o.snakes++;
      if (t.won) { long.push(n); break; }
    }
  }
  long.sort((a, b) => a - b);
  for (const k in o) o[k] /= trips;
  return { ...o, trip: [.1, .5, .9].map(q => long[trips * q | 0]).join(' / ') };
}
const TALL = .72;                                                  // a square's height for its width
const spot = n => { const [c, r] = cellOf(n); return [c, r * TALL]; }, row = n => cellOf(n)[1];
/** How near two straight lines come to each other. */
function gap(a, b) {
  let best = 9;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const f = (l, t) => l[0].map((v, k) => v + (l[1][k] - v) * t), [x, y] = f(a, i / 12), [X, Y] = f(b, j / 12); best = Math.min(best, Math.hypot(x - X, y - Y)); }
  return best;
}
const known = new Map();
/** The squares that the line between two squares passes over. */
function under([a, b]) {
  const key = Math.min(a, b) * 100 + Math.max(a, b); if (known.has(key)) return known.get(key);
  const on = []; for (let n = 2; n < 100; n++) if (n !== a && n !== b && gap([spot(n), spot(n)], [spot(a), spot(b)]) < .4) on.push(n);
  known.set(key, on); return on;
}
const list = b => Object.entries(b.jumps).map(([a, z]) => [+a, z]);
const near = (a, b) => { const [x, y] = cellOf(a), [X, Y] = cellOf(b); return Math.max(Math.abs(x - X), Math.abs(y - Y)); };

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [seed, up, down] = process.argv.slice(2);
  if (!seed) { console.table(BOARDS.map((b, i) => ({ name: b.name, ...Object.fromEntries(Object.entries(b.places || b.chaser ? measure(i, 50000) : odds(b)).map(([k, v]) => [k, v.toFixed ? +v.toFixed(2) : v])) }))); process.exit(); }
  const random = seeded(+seed * 7919), any = n => random() * n | 0, goal = odds(BOARDS[0]), spans = [up, down].map(s => s.split(',').map(Number));
  // The prizes are those of the first board, in the same order up the board: only the squares they are on change.
  const first = BOARDS[0].squares, groups = {}; first.forEach((s, n) => { if (n !== 99) (groups[s.kind] ??= []).push(s.n); });
  const others = Object.entries(groups).flatMap(([k, l]) => l.map(() => k));
  const pick = (rows, ladder, i) => {                               // a snake or ladder that spans this many rows
    for (;;) { const low = 2 + any(88), high = ladder || i > 1 ? 11 + any(79) : i ? 91 + any(6) : 98; if (row(high) - row(low) === rows && Math.abs(cellOf(high)[0] - cellOf(low)[0]) <= Math.min(5, rows + 1)) return ladder ? [low, high] : [high, low]; }
  };
  const fresh = () => ({ lines: [...spans[0].map((r, i) => pick(r, true, i)), ...spans[1].map((r, i) => pick(r, false, i))], places: Array.from({ length: 97 }, (_, i) => i + 2).filter(n => n < 99).sort(() => random() - .5) });
  function made(g) {
    const jumps = Object.fromEntries(g.lines), ends = new Set(g.lines.flat()), squares = []; squares[99] = first[99];
    const free = g.places.filter(n => !ends.has(n)), kinds = {}; others.forEach((k, i) => (kinds[k] ??= []).push(free[i]));
    for (const [k, at] of Object.entries(kinds)) at.sort((a, b) => a - b).forEach((n, i) => { squares[n] = { kind: k, n: groups[k][i] }; });
    return { jumps, squares, kinds, ends };
  }
  function cost(g) {
    const b = made(g); if (b.ends.size < 20) return 1e6;
    let c = 0; const L = g.lines.map(l => l.map(spot));
    for (let i = 0; i < 10; i++) for (let j = 0; j < i; j++) c += Math.max(0, .95 - gap(L[i], L[j])) * 9;       // they should not cross or touch
    for (const [k, at] of Object.entries(b.kinds)) if (k !== 'tickets') for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) c += Math.max(0, 3 - near(at[i], at[j])) * .8;
    for (const l of g.lines) for (const n of under(l)) if (b.squares[n]) c += .3;            // a snake or ladder with prizes all along it is hard to follow
    if (c > 40) return c + 20;                                      // too crowded to be worth playing
    const o = odds(b, 3e-4), off = (k, w) => { c += Math.max(0, Math.abs(o[k] / goal[k] - 1) - .01) * w; };
    off('rolls', 60); off('tickets', 60); off('pot', 50); off('shower', 25); off('bundle', 20); c += Math.max(0, Math.abs(o.top - goal.top) - .015) * 60;
    return c;
  }
  let g = fresh(), c = cost(g), best = [c, g];
  for (let k = 0, N = 30000; k < N && best[0] > .05; k++) {
    const h = { lines: [...g.lines], places: [...g.places] }, n = any(10);
    if (random() < .4) h.lines[n] = n < 5 ? pick(spans[0][n], true) : pick(spans[1][n - 5], false, n - 5); else { const i = any(58), j = any(h.places.length); [h.places[i], h.places[j]] = [h.places[j], h.places[i]]; }
    const d = cost(h); if (d < c || random() < Math.exp((c - d) / (3 * (1 - k / N) ** 2 + .01))) { g = h; c = d; if (c < best[0]) best = [c, g]; }
  }
  const b = made(best[1]), kinds = {}; b.squares.forEach((s, n) => { (kinds[s.kind] ??= []).push(`${n}: ${s.n}`); });
  console.log(`// cost ${best[0].toFixed(2)}`, JSON.stringify(Object.fromEntries(Object.entries(odds(b)).map(([k, v]) => [k, +v.toFixed(2)]))));
  console.log(`  jumps: { ${list(b).map(l => l.join(': ')).join(', ')} },`); for (const [k, l] of Object.entries(kinds)) console.log(`  ${k}: { ${l.join(', ')} },`);
}
