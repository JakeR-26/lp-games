import test from 'node:test';
import assert from 'node:assert/strict';
import { isPlain, packHasSize, loadBoards, createPool, createClock, cleanTrial, withChoice, bestFor, addRun, clockText, averageText } from '../flow/js/trial.js';

const board = (n, extra = {}) => ({ w: n, h: n, p: [[0, 1]], s: ['R'], ...extra });

test('only plain square boards of the right size are used', async () => {
  assert.ok(isPlain(board(5), 5));
  assert.ok(isPlain(board(5, { b: [], x: [] }), 5));
  assert.ok(!isPlain(board(5, { b: [6] }), 5));
  assert.ok(!isPlain(board(5, { x: [6] }), 5));
  assert.ok(!isPlain({ ...board(5), h: 6 }, 5));
  assert.ok(packHasSize({ size: 7 }, 7) && packHasSize({ size: '7x7' }, 7));
  assert.ok(!packHasSize({ size: '7x8' }, 7) && !packHasSize({ size: '7x7x7' }, 7) && !packHasSize({ size: 'Mixed' }, 7) && !packHasSize({}, 7));
  const packs = { a: [board(5), board(5)], bridges: [board(5), board(5, { b: [6] })], big: [board(6)] };
  const asked = [];
  const found = await loadBoards(5, async () => [{ id: 'a', size: 5 }, { id: 'bridges', size: 5 }, { id: 'big', size: 6 }],
    async id => { asked.push(id); return packs[id]; });
  assert.deepEqual(found, packs.a);
  assert.deepEqual(asked, ['a', 'bridges']);
});

test('pool deals every board once per round and never the same one twice running', () => {
  const boards = [0, 1, 2, 3, 4], pool = createPool(boards);
  let last = null;
  for (let round = 0; round < 300; round++) {
    const seen = boards.map(() => pool.next());
    assert.deepEqual([...seen].sort(), boards);
    assert.notEqual(seen[0], last);
    last = seen.at(-1);
  }
  assert.deepEqual(boards, [0, 1, 2, 3, 4]);
  const one = createPool(['x']);
  assert.deepEqual([one.next(), one.next()], ['x', 'x']);
  assert.equal(createPool([]).next(), null);
});

test('clock counts only while running and stops at zero', () => {
  let t = 1000;
  const c = createClock(30_000, () => t);
  t += 5000;
  assert.equal(c.left(), 30_000);
  assert.ok(!c.started);
  c.start(); t += 4000; c.start(); t += 1000;
  assert.equal(c.left(), 25_000);
  c.pause(); t += 60_000; c.pause();
  assert.equal(c.left(), 25_000);
  assert.ok(c.started && !c.running);
  c.start(); t += 99_000;
  assert.equal(c.left(), 0);
  assert.equal(c.elapsed(), 30_000);
});

test('damaged data is repaired', () => {
  for (const bad of [null, undefined, 7, 'x', [], { best: null }, { best: 'no', size: '5', secs: 61 }]) {
    assert.deepEqual(cleanTrial(bad), { size: 5, secs: 60, best: {} });
  }
  const mixed = { size: 7, secs: 30, best: { '5x60': { solved: 3, average: 9000 }, '6x60': { solved: 'lots' }, '7x30': { solved: 2 }, junk: 1 } };
  assert.deepEqual(cleanTrial(mixed), { size: 7, secs: 30, best: { '5x60': { solved: 3, average: 9000 } } });
});

test('bests are kept apart by size and time; ties go to the faster average', () => {
  let r = addRun(cleanTrial(null), 5, 60, { solved: 0, average: 0 });
  assert.ok(!r.isNew && bestFor(r.data, 5, 60) === null);
  r = addRun(r.data, 5, 60, { solved: 4, average: 12_000 });
  assert.ok(r.isNew);
  assert.equal(bestFor(r.data, 5, 30), null);
  assert.equal(bestFor(r.data, 6, 60), null);
  assert.ok(!addRun(r.data, 5, 60, { solved: 3, average: 1000 }).isNew);
  assert.ok(!addRun(r.data, 5, 60, { solved: 4, average: 12_000 }).isNew);
  assert.ok(addRun(r.data, 5, 60, { solved: 4, average: 11_000 }).isNew);
  assert.ok(addRun(r.data, 5, 60, { solved: 5, average: 11_900 }).isNew);
});

test('times read well', () => {
  assert.equal(clockText(30_000), '0:30');
  assert.equal(clockText(29_001), '0:30');
  assert.equal(clockText(240_000), '4:00');
  assert.equal(averageText(8440), '8.4 s');
  assert.equal(averageText(59_990), '1:00');
  assert.equal(averageText(75_400), '1:15');
});

test('one pack that fails to load does not stop the others', async () => {
  const found = await loadBoards(5, async () => [{ id: 'a', size: 5 }, { id: 'lost', size: 5 }],
    async id => { if (id === 'lost') throw new Error('offline'); return [board(5)]; });
  assert.equal(found.length, 1);
});

test('choosing a size or time keeps a best saved by another tab', () => {
  const saved = { size: 5, secs: 60, best: { '5x60': { solved: 9, average: 4000 } } };
  const next = withChoice(saved, 7, 120);
  assert.deepEqual([next.size, next.secs], [7, 120]);
  assert.equal(bestFor(next, 5, 60).solved, 9);
});
