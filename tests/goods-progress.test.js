import test from 'node:test';
import assert from 'node:assert/strict';
import { save } from '../shared/store.js';

const box = new Map();
let full = false;
globalThis.localStorage = {
  getItem: k => box.get(k) ?? null,
  setItem: (k, v) => { if (full) throw new Error('QuotaExceeded'); box.set(k, String(v)); },
};
const KEY = 'lpg:goods:progress', SPARE = 'lpg:goods:progress-spare';
const { getProgress, recordWin, skipLevel, isOpen } = await import('../goods/js/progress.js');

test.beforeEach(() => { full = false; save('goods:progress', null); save('goods:progress-spare', null); box.clear(); });

test('a new player has level 1 open', () => {
  assert.deepEqual(getProgress(), { top: 1, stars: {} });
  assert.ok(isOpen(1));
  for (const n of [2, 0, -1, 1.5, NaN, '1', undefined]) assert.equal(isOpen(n), false);
});

test('wins open the next level and keep the best stars', () => {
  recordWin(1, 3); recordWin(2, 1); recordWin(1, 2); recordWin(2, 2);
  assert.deepEqual(getProgress(), { top: 3, stars: { 1: 3, 2: 2 } });
});

test('odd star values stay between 1 and 3', () => {
  recordWin(1, 9); recordWin(2, 0); recordWin(3, undefined); recordWin('x', 3);
  assert.deepEqual(getProgress(), { top: 4, stars: { 1: 3, 2: 1, 3: 1 } });
});

test('skip opens one level, without stars, and only from the newest level', () => {
  skipLevel(1); skipLevel(1); skipLevel(40);
  assert.deepEqual(getProgress(), { top: 2, stars: {} });
  recordWin(1, 2);
  assert.deepEqual(getProgress(), { top: 2, stars: { 1: 2 } });
});

test('1000 levels survive a round trip and stay small', () => {
  const want = {};
  for (let n = 1; n <= 1000; n++) { want[n] = n % 3 + 1; recordWin(n, want[n]); }
  assert.deepEqual(getProgress(), { top: 1001, stars: want });
  assert.ok(box.get(KEY).length < 400);
});

test('damaged main copy falls back to the spare', () => {
  recordWin(1, 3); recordWin(2, 2);
  const good = getProgress();
  for (const bad of ['{"v":1,"to', 'null', '[]', '7', '"x"', '{}', '{"top":"a","s":5}', '{"top":2}', '{"top":-4,"s":"!!"}']) {
    box.set(KEY, bad);
    assert.deepEqual(getProgress(), good, bad);
  }
  recordWin(3, 1);
  assert.deepEqual(getProgress(), { top: 4, stars: { 1: 3, 2: 2, 3: 1 } });
});

test('both copies damaged keeps what is readable and still plays', () => {
  recordWin(5, 3);
  const { s } = JSON.parse(box.get(KEY));
  box.set(KEY, JSON.stringify({ s: '*' + s.slice(1), top: 1e12 })); box.set(SPARE, 'junk{');
  assert.deepEqual(getProgress(), { top: 6, stars: { 5: 3 } });
  box.set(KEY, 'junk{');
  // store.js still remembers the last good value in this tab, so nothing is lost.
  assert.doesNotThrow(() => recordWin(6, 1));
  assert.equal(getProgress().top, 7);
});

test('progress made while storage is full is kept, then saved', () => {
  recordWin(1, 1);
  full = true;
  recordWin(2, 3); recordWin(3, 2);
  assert.deepEqual(getProgress(), { top: 4, stars: { 1: 1, 2: 3, 3: 2 } });
  full = false;
  recordWin(4, 1);
  assert.equal(JSON.parse(box.get(KEY)).top, 5);
});

test('fields added by a later version are left alone', () => {
  box.set(KEY, JSON.stringify({ v: 2, top: 4, s: '', best: [1] }));
  recordWin(4, 2);
  const raw = JSON.parse(box.get(KEY));
  assert.equal(raw.v, 2);
  assert.deepEqual(raw.best, [1]);
  assert.equal(raw.top, 5);
});
