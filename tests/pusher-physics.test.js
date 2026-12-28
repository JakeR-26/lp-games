import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, HALF, M, STEP } from '../pusher/js/physics.js';
import { BEDS } from '../pusher/js/start.js';

const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const run = (w, seconds) => { for (let i = 0; i < seconds / STEP; i++) w.step(); };
const still = () => { const w = createWorld(seeded(1)); w.running = false; return w; };

test('a wonky stack of coins stands still at its full height', () => {
  const w = still(), n = 8;
  for (let i = 0; i < n; i++) w.add((i * 7 % 5 - 2) * .05, 5 + (i * 3 % 5 - 2) * .05, .1 + i * .17);
  run(w, 3);
  assert.ok(Math.abs(w.pz[n - 1] - HALF * (2 * n - 1)) < .1);
  assert.ok(Math.max(...w.vel.slice(0, n * 6).map(Math.abs)) < .01);
});
test('a coin tips over the edge only once its middle is past it', () => {
  const w = still(); let won = 0; w.onWin = () => won++;
  w.add(-3, .08, HALF); w.add(3, -.08, HALF);
  run(w, 3);
  assert.equal(won, 1); assert.ok(w.live[0]); assert.ok(Math.abs(w.py[0] - .08) < .01);
});
test('a sliding coin is stopped by friction', () => {
  const w = still(); w.add(0, 9, HALF); w.vel[1] = -20;
  run(w, 2);
  const slid = 9 - w.py[0];                  // v squared over 2 x friction x gravity
  assert.ok(slid > 1.4 && slid < 2.3, `slid ${slid}`);
});
test('dropped coins never jam on the pegs, sink into each other or go astray', () => {
  const random = seeded(4), w = createWorld(random), waiting = new Map();
  let won = 0, lost = 0, dropped = 0; w.onWin = () => won++; w.onLost = () => lost++;
  for (let d = 0; d < 110; d++) {
    if (w.dropAt(d % 8 ? (random() - .5) * 14 : -2.8) >= 0) dropped++;
    for (let i = 0; i < 100; i++) {
      w.step();
      for (let k = 0; k < w.count; k++) {
        const c = w.order[k], t = w.pz[c] > 2 ? (waiting.get(c) || 0) + 1 : 0;
        waiting.set(c, t); assert.ok(t < 5 / STEP, 'a coin is stuck on the board');
      }
    }
    const c = w.contacts();
    for (let k = 0; k < c.n; k++) assert.ok(c.sep[k] > -.16, `overlap ${c.sep[k]}`);
  }
  assert.equal(w.count + won + lost, dropped);
  for (let k = 0; k < w.count; k++) { const i = w.order[k]; assert.ok(Math.abs(w.px[i]) < M.halfW + M.gutterW && w.py[i] < 20); }
});
test('the starting piles are settled', () => {
  for (const bed of BEDS) {
    const w = still(), n = bed.length / 7; let gone = 0; w.onWin = w.onLost = () => gone++;
    for (let i = 0; i < bed.length; i += 7) w.add(bed[i], bed[i + 1], bed[i + 2], bed.slice(i + 3, i + 7));
    run(w, 1.5);
    assert.ok(n > 80 && gone <= 3, `${gone} of ${n} fell`);
  }
});
