import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, M } from '../pusher/js/physics.js';
import { BEDS } from '../pusher/js/start.js';
import { PIG, LANES, PASS_S, laneAt, launch } from '../pusher/js/piggies-machine.js';

const physics = await WebAssembly.compile(readFileSync(new URL('../pusher/js/physics.wasm', import.meta.url)));
const seeded = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

test('every coin comes down, the letters get even shares, some coins miss, and the side slots reach their own side', () => {
  const random = seeded(7), sL = Math.sin(M.lean), cL = Math.cos(M.lean), hits = [0, 1, 2].map(() => LANES.map(() => 0));
  for (let n = 0; n < 900; n++) {
    const w = createWorld(physics, random, PIG), i = w.throwIn(launch(n % 3, random));
    let lane = null;
    for (let k = 0; k < 240 * 8 && !lane; k++) {
      w.step();
      const y = w.pos[i * 4 + 1] - M.back, z = w.pos[i * 4 + 2] - M.lipZ;
      if (z * sL - y * cL < .5 && y * sL + z * cL < PASS_S) lane = laneAt(w.pos[i * 4]);
    }
    assert.ok(lane, `coin ${n} from slot ${n % 3} never reached the lanes`);
    hits[n % 3][LANES.indexOf(lane)]++;
  }
  const share = LANES.map((_, i) => (hits[0][i] + hits[1][i] + hits[2][i]) / 900), sum = a => a.reduce((x, y) => x + y);
  for (const s of share.slice(1, 8)) assert.ok(s > .07 && s < .17, `uneven: ${share}`);
  const missed = share[0] + share[8];
  assert.ok(missed > .08 && missed < .3, `missed: ${missed}`);
  assert.ok(sum(hits[0].slice(0, 4)) > 240 && sum(hits[2].slice(5)) > 240, `side slots: ${hits.join(' | ')}`);
});

test('wide prizes ride on the pile, never sink through it, and get pushed off the front', () => {
  const random = seeded(3), w = createWorld(physics, random, PIG), c = BEDS[0], prizes = new Set(), won = [];
  for (let i = 0; i + 6 < c.length; i += 7) { const q = c.slice(i + 3, i + 7), l = Math.hypot(...q); w.add(c[i], c[i + 1], c[i + 2], q.map(v => v / l)); }
  w.settle();
  for (const [x, y, h] of [[-6, 2.5, .32], [0, 3, .2], [6, 6, .32]]) prizes.add(w.add(x, y, 3.6, [0, 0, 0, 1], 1.7, h));
  w.onWin = w.onLost = i => { if (prizes.delete(i)) won.push(i); };
  for (let k = 0, n = 0; k < 240 * 60; k++) {
    if (k % 100 === 0) w.throwIn(launch(n++ % 3, random));
    w.step();
    if (k % 24 === 0 && k > 240) for (const i of prizes) {
      const [x, y, z] = w.pos.slice(i * 4, i * 4 + 3);
      assert.ok(Number.isFinite(x + y + z) && Math.abs(x) < 16 && z < 9, `prize at ${x}, ${y}, ${z}`);
      if (y > 1.7 && y < 20 && Math.abs(x) < 11) assert.ok(z > .1, `sank to ${z}`);
    }
  }
  assert.ok(won.length > 0, 'none was pushed off in a minute');
});

test('coins never jam at the top, however fast they are put in', () => {
  const sL = Math.sin(M.lean), cL = Math.cos(M.lean);
  for (const slot of [0, 1, 2, 3]) {                     // 3 is all of them, mixed
    const random = seeded(slot + 20), w = createWorld(physics, random, PIG), above = new Map();
    let n = 0;
    for (let k = 0; k < 240 * 24; k++) {
      if (k % 29 === 0 && n < 150) { const i = w.throwIn(launch(slot < 3 ? slot : random() * 3 | 0, random)); assert.ok(i >= 0); above.set(i, k); n++; }
      w.step();
      for (const [i, from] of above) {
        const y = w.pos[i * 4 + 1] - M.back, z = w.pos[i * 4 + 2] - M.lipZ;
        if (z * sL - y * cL < .5 && y * sL + z * cL < PASS_S && y > 0) above.delete(i);
        else assert.ok(k - from < 240 * 5, `slot ${slot}: a coin was still at the top after 5 seconds`);
      }
    }
    assert.equal(n, 150); assert.equal(above.size, 0);
  }
});
