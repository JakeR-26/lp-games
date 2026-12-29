// The clear screen and its lit windows, which are only on the trial page for now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.TRIAL = true;
const { createWorld, STEP } = await import('../pusher/js/physics.js');
const { BEDS } = await import('../pusher/js/snakes-start.js');
const { SNAKES, putIn, rollOn, blocked, leave, settle } = await import('../pusher/js/snakes-machine.js');
const { IDEAS, RUNGS, newLights, moveLights, through } = await import('../pusher/js/snakes-lights.js');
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
    for (const [i, how] of out) { const p = i * 4; if (w.pos[p + 1] > g.y + (w.pos[p + 2] - g.lo) * Math.tan(g.lean)) { passed++; assert.ok(Math.abs(Math.abs(w.pos[p]) - g.x) < g.w - .5); out.delete(i); } else settle(w, i, how); }
    if (k % 480 === 0) for (let j = 0; j < w.count; j++) { const p = w.order[j] * 4; if (w.pos[p + 1] < g.y - 1 && w.pos[p + 1] > w.shelfY) { all++; deep += w.pos[p + 2] > SNAKES.shelfZ + .157 * 3; } }
  }
  assert.ok(passed >= 196, `only ${passed} of 200 went through`); assert.ok(deep / all < .3, `${deep / all} of them lie more than three deep`);
});

for (const idea of IDEAS) test(`${idea.id}: tapping away rolls about once in 16 coins, and the best timing never comes close to every coin`, () => {
  const random = seeded(7), run = (coins, when) => {
    const s = newLights(idea, random), on = []; let put = 0, hit = 0, turn = 0, wait = 0;
    for (let t = 0; put < coins; t += STEP) {
      moveLights(s, STEP, random); wait -= STEP;
      if (when === null) { if (wait <= 0) { on.push([t + .55, turn = 1 - turn]); wait = .5 + random(); } }
      else s.windows.forEach((w, i) => { if (w.fresh && w.stage === 'build' && (idea.id !== 'ladder' || w.rung === RUNGS - 1)) on.push([t + when + .55, i]); });
      for (let i = 0; i < on.length;) if (on[i][0] <= t) { put++; hit += through(s, on[i][1], random); on.splice(i, 1); } else i++;
    }
    return coins / hit;
  };
  const plain = run(8000, null), best = Math.min(...[.2, .4, .6, .8, 1.2, 1.6].map(t => run(2000, t)));
  assert.ok(plain > 13 && plain < 20, `1 in ${plain}`); assert.ok(best > 3 && best < 8, `at best 1 in ${best}`);
});
