import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, STEP } from '../pusher/js/physics.js';
import { BEDS } from '../pusher/js/snakes-start.js';
import { SNAKES, putIn, rollOn, leave, blocked, settle, landed } from '../pusher/js/snakes-machine.js';
import { JACKPOT, BOARDS, cellOf, takeTurn, rollDice, ride, land, jumpsOf } from '../pusher/js/snakes-rules.js';
import { odds as payout, measure } from '../tools/arcade/boards.js';

const physics = await WebAssembly.compile(readFileSync(new URL('../pusher/js/physics.wasm', import.meta.url)));
const seeded = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SQUARES = BOARDS[0].squares, game = (square, more) => ({ square, jackpot: JACKPOT, double: false, ...more });

BOARDS.forEach(({ jumps, squares, silly }, i) => !silly && test(`board ${i}: no two snakes or ladders share a square, and none hides a prize`, () => {
  const ends = Object.entries(jumps).flatMap(([a, b]) => [+a, b]);
  assert.equal(new Set(ends).size, 20); assert.equal(Object.entries(jumps).filter(([a, b]) => b > a).length, 5); assert.ok(jumps[98] < 98);
  for (const n of ends) { assert.ok(n > 1 && n < 100); assert.equal(squares[n], undefined, `square ${n}`); }
  assert.equal(new Set(Array.from({ length: 100 }, (_, i) => String(cellOf(i + 1)))).size, 100);
  assert.deepEqual([cellOf(1), cellOf(10), cellOf(11), cellOf(100)], [[0, 0], [9, 0], [9, 1], [0, 9]]);
  squares.forEach(s => { if (s.kind === 'tickets') assert.ok(s.n >= 2 && s.n <= 30); });
  const count = b => b.squares.reduce((o, s) => ({ ...o, [s.kind]: (o[s.kind] ?? 0) + s.n }), {}); assert.deepEqual(count({ squares }), count(BOARDS[0]));
}));

BOARDS.forEach((b, i) => b.silly && test(`silly board ${i}: it can be played, hides no prize and pays like the first`, () => {
  const { jumps, squares } = b, lines = Object.entries(jumps).map(([a, z]) => [+a, z]);
  assert.ok(b.places || b.giant || b.chaser || jumps[98] < 98); assert.deepEqual(squares[99], { kind: 'tickets', n: 30 }); assert.equal(squares[1] ?? squares[100], undefined);
  assert.equal(new Set(lines.map(l => l[1])).size, lines.length, 'two end on one square');
  for (const [a, z] of lines) { assert.ok(a > 1 && a < 100 && z > 1 && z < 100 && a !== z); assert.equal(squares[a], undefined, `a prize is hidden on ${a}`); assert.ok(ride(jumps, a).length <= 6, `too long a ride from ${a}`); }
  squares.forEach(s => { if (s.kind === 'tickets') assert.ok(s.n >= 2 && s.n <= 30); if (s.kind === 'jackpot') assert.ok(s.n >= 50 && s.n <= 200); });
  const first = payout(BOARDS[0]), o = b.places || b.chaser ? measure(i, 20000, seeded(i)) : payout(b); for (const k of ['rolls', 'tickets', 'pot', 'shower', 'bundle']) assert.ok(Math.abs(o[k] / first[k] - 1) < (b.places || b.chaser ? .08 : .05), `${k}: ${o[k]}, not ${first[k]}`);
}));

BOARDS.forEach((b, i) => (b.places || b.chaser || b.giant) && test(`silly board ${i}: prizes are clear of what moves, and it can be won`, () => {
  for (const n of [...Object.entries(b.jumps).flat().map(Number), ...(b.places ?? []).flat().map(s => s[0]), ...(b.giant ?? [])]) assert.equal(b.squares[n], undefined, `${b.name} ${n}`);
  const g = game(98, { board: i, trip: b.places ? { place: 2 } : b.chaser ? { head: 90 } : null }); assert.ok(takeTurn(g, 6).won); assert.equal(g.square, 1);
}));

test('every normal board pays like the first', () => {
  const [first, ...others] = BOARDS.filter(b => !b.silly).map(b => payout(b));
  for (const o of others) { for (const k of ['rolls', 'tickets', 'pot', 'shower', 'bundle']) assert.ok(Math.abs(o[k] / first[k] - 1) < .03, `${k}: ${o[k]}, not ${first[k]}`); assert.ok(Math.abs(o.top - first.top) < .06); }
});

test('winning gives a normal board and a silly one to pick from, never the one that is up', () => {
  const random = seeded(3), seen = new Set();
  for (let i = 0; i < 400; i++) { const now = i % BOARDS.length, g = game(99, { board: now }); takeTurn(g, 1, random); const [a, b] = g.choice; assert.ok(a !== b && a !== now && b !== now && !BOARDS[a].silly && BOARDS[b].silly); seen.add(a); seen.add(b); assert.equal(g.board, now); }
  assert.equal(seen.size, BOARDS.length);
  assert.deepEqual(takeTurn({ ...game(97), board: 1 }, 1).jumps, [BOARDS[1].jumps[98]]);
});

// ---- the boards whose snakes do something of their own ----
const SLITHER = BOARDS.findIndex(b => b.places), CHASE = BOARDS.findIndex(b => b.chaser), GIANT = BOARDS.findIndex(b => b.giant);
test('slithering snakes go somewhere else after every roll, never onto the light, and bite where they are', () => {
  const { places, jumps } = BOARDS[SLITHER], random = seeded(5), g = game(1, { board: SLITHER });
  assert.equal(new Set(places.map(p => p.length)).size, 1);
  for (const p of places) { const ends = [...Object.entries(jumps).flat().map(Number), ...p.flat()]; assert.equal(new Set(ends).size, ends.length); for (const [head, tail] of p) assert.ok(head > tail && head < 100 && tail > 1); }
  for (let i = 0; i < 5000; i++) {
    const now = JSON.parse(JSON.stringify(g)), was = jumpsOf(g), t = takeTurn(g, rollDice(g, random), random);
    assert.deepEqual(jumpsOf(now), was);                                  // what is saved is all there is to know
    if (t.won) continue;
    assert.deepEqual(t.jumps, ride(was, t.path.at(-1)));
    assert.notEqual(t.slither.to, t.slither.from); assert.equal(g.trip.place, t.slither.to); assert.ok(!places[g.trip.place].some(([head]) => head === g.square));
  }
});
test('the hungry snake moves as far as its own dice says, and after a catch goes half way back to the start, or further to leave a gap', () => {
  const { jumps, chaser: { long, lead, gap } } = BOARDS[CHASE], at = (square, head) => game(square, { board: CHASE, trip: { head } }), throws = n => () => (n - 1) / 6 + .01;
  const start = game(1, { board: CHASE }); takeTurn(start, 6, throws(3)); assert.deepEqual(start.trip, { head: 1 - lead + 3 });
  const away = at(46, 40), t = takeTurn(away, 6, throws(6)); assert.deepEqual(t.chase, { from: 40, to: 46, rolls: [6] }); assert.equal(away.square, 52);
  const near = at(46, 43), c = takeTurn(near, 2, throws(6)); assert.deepEqual(c.chase, { from: 43, to: 48, rolls: [6], out: 48 - long, back: (48 - long) / 2 });
  assert.equal(near.square, 48 - long); assert.deepEqual(near.trip, { head: (48 - long) / 2 });
  const low = at(3, 1); takeTurn(low, 1, throws(4)); assert.equal(low.square, 1); assert.deepEqual(low.trip, { head: 1 - gap });
  const early = at(4 + long, 6 + long - 4); takeTurn(early, 2, throws(6)); assert.equal(early.square, 6); assert.deepEqual(early.trip, { head: 6 - gap });
  const past = at(97, 90), p = takeTurn(past, 1, throws(6)); assert.equal(past.square, jumps[98]); assert.deepEqual(p.chase, { from: 90, to: 90, rolls: [], back: jumps[98] - gap });
  const random = seeded(8), g = game(1, { board: CHASE }); for (let i = 0; i < 5000; i++) { if (takeTurn(g, rollDice(g, random), random).won) g.trip = null; assert.ok(g.square >= 1 && g.square < 100 && (g.trip?.head ?? -9) < g.square); }
});
test('the giant snake takes the light down its back as far as was thrown, and no further than its tail', () => {
  const { giant, jumps } = BOARDS[GIANT]; assert.equal(new Set(giant).size, giant.length); assert.equal(giant.at(-1), 98);
  for (let i = 1; i < giant.length; i++) { const [a, b] = [cellOf(giant[i - 1]), cellOf(giant[i])]; assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1); }
  giant.forEach((n, i) => { for (let r = 1; r <= 6; r++) {
    const g = game(n - r, { board: GIANT }), t = takeTurn(g, r), to = Math.max(0, i - r);
    assert.equal(g.square, giant[to]); assert.equal(land(BOARDS[GIANT], jumps, n, r).at, giant[to]); assert.deepEqual(t.ridden, i ? { from: i, to } : undefined);
  } });
});

test('a snake or ladder that ends where another starts carries you on', () => {
  assert.deepEqual(ride({ 5: 30, 30: 12, 12: 40 }, 5), [30, 12, 40]); assert.deepEqual(ride({ 5: 30 }, 6), []);
  for (const { jumps } of BOARDS) for (const a in jumps) assert.ok(ride(jumps, a).length < 8, `goes round for ever from ${a}`);
});

test('a turn walks, climbs, slides, pays and doubles once', () => {
  const g = game(6);
  assert.deepEqual(takeTurn(g, 2), { roll: 2, from: 6, path: [7, 8], jumps: [27], kind: null, n: 0, won: 0, doubled: false });
  assert.equal(g.square, 27);
  const s = game(36); takeTurn(s, 1); assert.equal(s.square, 3);
  const j = game(9), at10 = SQUARES[10].n; takeTurn(j, 1); assert.equal(j.jackpot, JACKPOT + at10);
  const d = game(15); assert.equal(takeTurn(d, 1).kind, 'double'); assert.ok(d.double);
  const t = takeTurn(d, 1); assert.equal(t.n, SQUARES[17].n * 2); assert.ok(t.doubled && !d.double);
});

test('reaching the end wins the jackpot without an exact roll, and starts again', () => {
  for (const [from, roll] of [[99, 1], [96, 6], [98, 5]]) {
    const g = game(from, { jackpot: JACKPOT + 70, double: true }), t = takeTurn(g, roll, () => 0);
    assert.equal(t.won, JACKPOT + 70); assert.equal(t.path.at(-1), 100);
    assert.deepEqual(g, { square: 1, jackpot: JACKPOT, double: false, choice: [1, 8] });
  }
});

test('a trip round the board takes about 30 rolls', () => {
  const random = seeded(4), g = game(1); let rolls = 0, trips = 0;
  while (trips < 4000) { const t = takeTurn(g, 1 + Math.floor(random() * 6)); if (t.kind !== 'again') rolls++; if (t.won) trips++; }
  assert.ok(rolls / trips > 24 && rolls / trips < 35, `${rolls / trips}`);
});

for (const [gap, share] of [[29, .06], [90, .06]]) test(`coins put in every ${gap} steps all come out, spread over the tray and never jam`, () => {
  const random = seeded(9), w = createWorld(physics, random, SNAKES), c = BEDS[0], rolling = [], out = new Map(), where = [0, 0, 0, 0];
  for (let i = 0; i + 6 < c.length; i += 7) { const q = c.slice(i + 3, i + 7), l = Math.hypot(...q); w.add(c[i], c[i + 1], c[i + 2], q.map(v => v / l)); }
  w.settle();
  let put = 0, settled = 0;
  for (let k = 0, after = 0; after < 240 * 5 && k < 240 * 120; k++) {      // however long the coins that wait for the pile behind the screen take
    if (put === 120 && !rolling.length) after++;
    if (k % gap === 0 && put < 120) { rolling.push(putIn(put++ % 2, random)); }
    for (let i = 0; i < rolling.length;) { if (!rollOn(rolling[i], STEP, rolling.slice(0, i).findLast(o => o.slot === rolling[i].slot) ?? blocked(w, rolling[i].slot))) { i++; continue; } const how = leave(rolling.splice(i, 1)[0]), at = w.throwIn(how); assert.ok(at >= 0); out.set(at, how); }
    w.step();
    for (const [i, how] of out) if (!landed(w, i)) settle(w, i, how); else { out.delete(i); settled++; where[Math.max(0, Math.min(3, Math.floor((w.pos[i * 4] + 11) / 5.5)))]++; }
  }
  assert.equal(rolling.length, 0); assert.equal(put, 120);
  assert.ok(settled > 105, `only ${settled} came to rest`);
  for (const n of where) assert.ok(n / settled > share, `uneven: ${where}`);
  for (let k = 0; k < w.count; k++) { const p = w.order[k] * 4; assert.ok(Number.isFinite(w.pos[p]) && Math.abs(w.pos[p]) < 14 && w.pos[p + 2] < 9); }
});

test('coins roll out of the channels and fall over: many reach the backboard, but it throws none back or up', () => {
  const random = seeded(5), w = createWorld(physics, random, SNAKES), c = BEDS[1], rolling = [], out = new Map(), turned = [];
  for (let i = 0; i + 6 < c.length; i += 7) { const q = c.slice(i + 3, i + 7), l = Math.hypot(...q); w.add(c[i], c[i + 1], c[i + 2], q.map(v => v / l)); }
  w.settle();
  let back = 0, reached = 0, high = 0;
  for (let k = 0, put = 0; k < 60 * 45 + 960; k++) {
    if (k % 45 === 0 && put < 60) rolling.push(putIn(put++ % 2, random));
    for (let i = 0; i < rolling.length;) { if (!rollOn(rolling[i], STEP, rolling.slice(0, i).findLast(o => o.slot === rolling[i].slot) ?? blocked(w, rolling[i].slot))) { i++; continue; } const how = leave(rolling.splice(i, 1)[0]); out.set(w.throwIn(how), { how, turn: 0 }); }
    const before = [...out].map(([i, o]) => [i, o, w.nor.slice(i * 4, i * 4 + 3), w.lin[i * 4 + 1]]);
    w.step();
    for (const [i, o, n, fast] of before) {
      o.turn += Math.acos(Math.max(-1, Math.min(1, n[0] * w.nor[i * 4] + n[1] * w.nor[i * 4 + 1] + n[2] * w.nor[i * 4 + 2])));
      if (w.pos[i * 4 + 1] > SNAKES.back - 1.2) o.reached = true;
      if (o.reached && fast > -5 && w.lin[i * 4 + 1] < -9) back++;
      high = Math.max(high, w.pos[i * 4 + 2] - o.how.z);
      if (landed(w, i)) { out.delete(i); turned.push(o.turn); reached += !!o.reached; } else settle(w, i, o.how);
    }
  }
  turned.sort((a, b) => a - b);
  assert.ok(turned.length > 50, `only ${turned.length} came to rest`);
  assert.ok(reached > 20 && reached < 58, `${reached} reached the backboard`); assert.ok(back <= 3, `${back} thrown back`); assert.ok(high < .6, `thrown ${high} up`);
  assert.ok(turned[turned.length >> 1] < 5.5, `half turn over more than ${turned[turned.length >> 1]}`);
});

test('the dice is fair until the last snakes are in reach, then leans towards them and still throws every number', () => {
  const odds = square => { const n = Array(7).fill(0), N = 8400; for (let i = 0; i < N; i++) n[rollDice({ square }, () => (i + .5) / N)]++; return n.slice(1).map(x => x / N); };
  for (const square of [1, 33, 70, 88]) for (const p of odds(square)) assert.ok(Math.abs(p - 1 / 6) < .001);
  assert.deepEqual(odds(90).map(p => Math.round(p * 7)), [1, 1, 1, 1, 2, 1]);      // 95 is five on
  assert.deepEqual(odds(94).map(p => Math.round(p * 8)), [2, 1, 1, 2, 1, 1]);      // 95 and 98
  assert.deepEqual(odds(98).map(p => Math.round(p * 6)), [1, 1, 1, 1, 1, 1]);
  const g = game(97, { jackpot: 900 }); takeTurn(g, 3); assert.equal(g.jackpot, JACKPOT);
});
