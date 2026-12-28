import test from 'node:test';
import assert from 'node:assert/strict';

const m = new Map();
globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
const { record, resultOf, results, unfinished, keepUnfinished, lastPack } = await import('../flags/js/progress.js');

test('the best result is kept and a miss never undoes a win', () => {
  record('tour', 3, 4); record('tour', 3, 2); record('tour', 3, 5); record('tour', 3, 0); record('tour', 5, 0);
  assert.deepEqual(resultOf('tour', 3), { solved: 2, missed: false });
  assert.deepEqual(results('tour', 6).map(r => r.solved || (r.missed ? 'x' : 0)), [0, 0, 2, 0, 'x', 0]);
  assert.equal(lastPack(), 'tour');
});
test('a level left halfway carries on, until it ends', () => {
  keepUnfinished('only', 7, ['FR', 'DE']);
  assert.deepEqual(unfinished('only', 7), ['FR', 'DE']);
  record('only', 7, 3);
  assert.deepEqual(unfinished('only', 7), []);
});
test('damaged saved data counts as nothing played', () => {
  for (const bad of ['"x"', '{', '{"p":5,"now":[]}', '{"p":{"tour":7}}']) { m.set('lpg:flags:progress', bad); assert.equal(resultOf('tour', 1).solved, 0); assert.deepEqual(unfinished('tour', 1), []); }
});
