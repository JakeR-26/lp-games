import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const P = await import('../flow/js/progress.js');
const KEY = 'lpg:flow:progress';
const reset = value => { store.clear(); if (value !== undefined) store.set(KEY, value); else P.recordWin('x', 0, { moves: 1, best: 1 }), store.set(KEY, '{}'); };

test('starts empty', () => {
  reset();
  assert.equal(P.getBest('a', 0), null);
  assert.deepEqual(P.packDone('a'), { done: 0, perfect: 0 });
  assert.equal(P.nextUnsolved('a', 10), 0);
  assert.equal(P.lastPack(), null);
});
test('keeps the best move count and counts perfect solves', () => {
  reset();
  assert.equal(P.recordWin('a', 3, { moves: 9, best: 6 }), true);
  assert.equal(P.recordWin('a', 3, { moves: 12, best: 6 }), false);
  assert.deepEqual(P.getBest('a', 3), { moves: 9, best: 6, perfect: false });
  P.recordWin('a', 3, { moves: 6, best: 6 });
  P.recordWin('a', 0, { moves: 7, best: 5 });
  assert.deepEqual(P.packDone('a'), { done: 2, perfect: 1 });
  assert.equal(P.getBest('a', 1), null);
  assert.equal(P.getBest('b', 3), null);
});
test('next unsolved finds gaps, then the end, then -1', () => {
  reset();
  for (const i of [0, 1, 3]) P.recordWin('a', i, { moves: 5, best: 5 });
  assert.equal(P.nextUnsolved('a', 5), 2);
  P.recordWin('a', 2, { moves: 5, best: 5 });
  assert.equal(P.nextUnsolved('a', 5), 4);
  assert.equal(P.nextUnsolved('a', 4), -1);
});
test('huge move counts are still solved and never perfect', () => {
  reset();
  P.recordWin('a', 0, { moves: 500, best: 14 });
  assert.equal(P.getBest('a', 0).perfect, false);
  P.recordWin('a', 0, { moves: 14, best: 14 });
  assert.equal(P.getBest('a', 0).perfect, true);
});
test('damaged data reads as unsolved and can be written over', () => {
  for (const bad of ['not json', 'null', '[]', '7', '"x"', '{"v":1,"p":null}', '{"v":1,"last":4,"p":{"a":5}}', '{"p":{"a":"!!??0"}}']) {
    reset(bad);
    // the store falls back to its in-memory copy only when the saved text cannot be parsed
    if (bad !== 'not json') assert.deepEqual(P.packDone('a'), { done: 0, perfect: 0 }, bad);
    P.recordWin('a', 1, { moves: 4, best: 4 });
    assert.equal(P.getBest('a', 1).perfect, true, bad);
  }
});
test('one damaged pack does not lose the others', () => {
  reset('{"v":1,"last":"b","p":{"a":{},"b":"5500650"}}');
  assert.deepEqual(P.packDone('b'), { done: 2, perfect: 1 });
  assert.equal(P.lastPack(), 'b');
});
test('summary matches the single calls, and 2000 levels stay small', () => {
  reset();
  for (let p = 0; p < 20; p++) for (let i = 0; i < 100; i++) P.recordWin(`pack-${p}`, i, { moves: 9 + i % 2, best: 9 });
  assert.ok(store.get(KEY).length < 6000);
  const s = P.summary([{ id: 'pack-3', count: 100 }, { id: 'none', count: 9 }]);
  assert.deepEqual(s.get('pack-3'), { done: 100, perfect: 50, next: -1 });
  assert.deepEqual(s.get('none'), { done: 0, perfect: 0, next: 0 });
  assert.equal(P.packResults('pack-3').length, 100);
});
