import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, M } from '../pusher/js/physics.js';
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
