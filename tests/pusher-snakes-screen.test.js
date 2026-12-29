// The clear cover over the shelf and the drop tray, which are only on the trial page for now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.TRIAL = true;
const { createWorld, STEP } = await import('../pusher/js/physics.js');
const { BEDS } = await import('../pusher/js/snakes-start.js');
const { SNAKES, putIn, rollOn, blocked, leave, settle } = await import('../pusher/js/snakes-machine.js');
const physics = await WebAssembly.compile(readFileSync(new URL('../pusher/js/physics.wasm', import.meta.url)));
const seeded = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

test('every coin goes through its window onto the shelf, and the screen flattens what the shelf carries out', () => {
  const random = seeded(4), g = SNAKES.screen, w = createWorld(physics, random, SNAKES), c = BEDS[0], rolling = [], out = new Map();
  for (let i = 0; i + 6 < c.length; i += 7) { const q = c.slice(i + 3, i + 7), l = Math.hypot(...q); w.add(c[i], c[i + 1], c[i + 2], q.map(v => v / l)); }
  w.settle();
  let put = 0, passed = 0, deep = 0, all = 0;
  for (let k = 0; k < 200 * 100 + 480; k++) {
    if (k % 100 === 0 && put < 200) rolling.push(putIn(put++ % 2, random));
    for (let i = 0; i < rolling.length;) { const c = rolling[i]; if (!rollOn(c, STEP, rolling.slice(0, i).findLast(o => o.slot === c.slot) ?? blocked(w, c.slot))) { i++; continue; } const how = leave(rolling.splice(i, 1)[0]); out.set(w.throwIn(how), how); }
    w.step();
    for (const [i, how] of out) { const p = i * 4; if (w.pos[p + 1] > g.y + (w.pos[p + 2] - g.lo) * Math.tan(g.lean)) { passed++; assert.ok(Math.abs(Math.abs(w.pos[p]) - g.x) < g.w); out.delete(i); } else settle(w, i, how); }
    if (k % 480 === 0) for (let j = 0; j < w.count; j++) { const p = w.order[j] * 4; if (w.pos[p + 1] < g.y - 1 && w.pos[p + 1] > w.shelfY) { all++; deep += w.pos[p + 2] > SNAKES.shelfZ + .157 * 3; } }
  }
  assert.ok(passed >= 196, `only ${passed} of 200 went through`); assert.ok(deep / all < .3, `${deep / all} of them lie more than three deep`);
});

test('2ps pushed off the front slide down into the drop tray, are counted once each, and stay there', () => {
  const random = seeded(8), w = createWorld(physics, random, SNAKES), won = [];
  w.onWin = i => won.push(i); w.onLost = () => assert.fail('none of these go down the sides');
  for (let k = 0; k < 60; k++) { w.throwIn({ x: (random() - .5) * 18, y: -.6 - random(), z: 1 + random() * 3, q: [0, 0, 0, 1], v: [0, -2, 0], w: [random(), random(), 0] }); for (let j = 0; j < 24; j++) w.step(); }
  for (let j = 0; j < 480; j++) w.step();
  assert.equal(won.length, 60); assert.equal(new Set(won).size, 60); assert.equal(w.count, 60);
  let slope = 0;
  for (const i of won) { const [x, y, z] = w.pos.slice(i * 4, i * 4 + 3); assert.ok(Math.abs(x) < 13 && y < 0 && y > -SNAKES.frontY && z > SNAKES.trayZ, `${x} ${y} ${z}`); slope += y > -SNAKES.slide.y; }
  assert.ok(slope < 12, `${slope} still on the slope`);
});
