import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, HALF, M, STEP } from '../pusher/js/physics.js';
import { BEDS } from '../pusher/js/start.js';

const physics = new WebAssembly.Module(readFileSync(new URL('../pusher/js/physics.wasm', import.meta.url)));
const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const run = (w, seconds) => { for (let i = 0; i < seconds / STEP; i++) w.step(); };
const still = () => { const w = createWorld(physics, seeded(1)); w.running = false; return w; };

test('a wonky stack of coins stands still at its full height', () => {
  const w = still(), n = 8;
  for (let i = 0; i < n; i++) w.add((i * 7 % 5 - 2) * .05, 5 + (i * 3 % 5 - 2) * .05, .1 + i * .17);
  run(w, 3);
  assert.ok(Math.abs(w.pos[(n - 1) * 4 + 2] - HALF * (2 * n - 1)) < .1);
  assert.ok(Math.max(...w.lin.slice(0, n * 4).map(Math.abs)) < .01);
});
test('a coin tips over the edge only once its middle is past it', () => {
  const w = still(); let won = 0; w.onWin = () => won++;
  const top = HALF + M.rampZ + .01; w.add(-3, .08, top); w.add(3, -.08, top);
  run(w, 3);
  assert.equal(won, 1); assert.ok(w.live[0]); assert.ok(Math.abs(w.pos[1] - .08) < .03);
});
test('a sliding coin is stopped by friction', () => {
  const w = still(); w.add(0, 9, HALF); w.lin[1] = -14;
  run(w, 2);
  const slid = 9 - w.pos[1];                  // v squared over 2 x friction x gravity
  assert.ok(Math.abs(slid - 14 ** 2 / 2 / (M.muBed * 290)) < .15, `slid ${slid}`);
});
test('dropped coins never jam on the pegs, sink into each other or go astray', () => {
  const random = seeded(4), w = createWorld(physics, random), waiting = new Map();
  let won = 0, lost = 0, dropped = 0; w.onWin = () => won++; w.onLost = () => lost++;
  for (let d = 0; d < 300; d++) {
    const x = d % 8 ? (random() - .5) * 24 : -7.35;
    if (w.slotFree(x) && w.dropAt(x) >= 0) dropped++;
    for (let i = 0; i < 60; i++) {
      w.step();
      for (let k = 0; k < w.count; k++) {
        const c = w.order[k], t = w.pos[c * 4 + 2] > 4 ? (waiting.get(c) || 0) + 1 : 0;
        waiting.set(c, t); assert.ok(t < 5 / STEP, 'a coin is stuck on the board');
      }
    }
    const c = w.contacts();
    for (let k = 0; k < c.n; k++) assert.ok(c.gap(k) > -.6, `overlap ${c.gap(k)}`);
  }
  assert.equal(w.count + won + lost, dropped);
  for (let k = 0; k < w.count; k++) { const i = w.order[k]; assert.ok(Math.abs(w.pos[i * 4]) < M.halfW + M.gutterW && w.pos[i * 4 + 1] < 27); }
});
test('a coin bouncing down the pegs never gains energy', () => {
  const random = seeded(9), up = 290;        // gravity in physics.c
  for (let d = 0; d < 150; d++) {
    const w = createWorld(physics, random); w.running = false;
    const i = w.dropAt((random() - .5) * 22) * 4;
    const energy = () => {
      const [x, y, z] = w.lin.slice(i, i + 3), s = w.ang.slice(i, i + 3), along = s.reduce((t, v, k) => t + v * w.nor[i + k], 0);
      const all = s[0] ** 2 + s[1] ** 2 + s[2] ** 2;
      return (x * x + y * y + z * z) / 2 + up * w.pos[i + 2] + (.252 * (all - along ** 2) + .5 * along ** 2) / 2;
    };
    let before = energy();
    for (let k = 0; k < 500 && w.live[i / 4]; k++) {
      w.step(); const now = energy();
      assert.ok(now < before + 30, `drop ${d} step ${k}: ${before} to ${now}`);
      before = now;
    }
  }
});
test('the starting piles are settled', () => {
  for (const bed of BEDS) {
    const w = still(), n = bed.length / 7; let gone = 0; w.onWin = w.onLost = () => gone++;
    for (let i = 0; i < bed.length; i += 7) w.add(bed[i], bed[i + 1], bed[i + 2], bed.slice(i + 3, i + 7));
    run(w, 1.5);
    assert.ok(n > 300 && gone <= 4, `${gone} of ${n} fell`);
  }
});
