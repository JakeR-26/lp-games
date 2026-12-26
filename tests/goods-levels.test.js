import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { CODES, decodeLevel, usesOf, getLevel, levelCount } from '../goods/js/levels.js';
import { createGame, move, canMove } from '../goods/js/engine.js';
import { MOVE_CHARS } from '../tools/goods/solver.js';

const dir = new URL('../goods/levels/', import.meta.url);
const read = u => JSON.parse(readFileSync(u, 'utf8'));
const index = read(new URL('index.json', dir));
const chunks = Array.from({ length: index.count / index.chunk }, (_, i) => read(new URL(`${i + 1}.json`, dir)));
const texts = chunks.flat(), levels = texts.map(decodeLevel);
const solutions = read(new URL('../tools/goods/solutions.json', import.meta.url));

test('1000 levels in chunks of 100, all different, under 1 MB', () => {
  assert.deepEqual(index, { count: 1000, chunk: 100 });
  assert.ok(chunks.every(c => c.length === 100));
  const boards = levels.map(l => {
    // Swapping one item for another everywhere does not make a new level.
    const names = new Map();
    return JSON.stringify(l.shelves.map(s => [s.w, s.lock, s.layers.map(y => y.map(v => v && (names.has(v) || names.set(v, names.size), names.get(v))))]));
  });
  assert.equal(new Set(boards).size, 1000);
  assert.ok(readdirSync(dir).reduce((n, f) => n + statSync(new URL(f, dir)).size, 0) < 1e6);
  assert.equal(new Set(CODES).size, 32);
});

test('every level is well formed', () => {
  levels.forEach((l, i) => {
    const where = `level ${i + 1}`, count = {}, cells = new Set();
    assert.ok(l.t >= 60 && l.t % 5 === 0, `${where}: time`);
    assert.ok(l.cols >= 2 && l.cols <= 3 && l.rows >= 3 && l.rows <= 8, `${where}: size`);
    for (const s of l.shelves) {
      assert.ok(s.w === 3 || s.w === 1, `${where}: width`);
      assert.ok(s.x >= 0 && s.x <= l.cols - 1 && s.y >= 0 && s.y < l.rows && Number.isInteger(s.y), `${where}: place`);
      for (const o of l.shelves) if (o !== s && o.y === s.y) assert.ok(Math.abs(o.x - s.x) >= 1, `${where}: overlap`);
      cells.add(s.y);
      assert.ok(s.layers.length > 0 && s.layers.every(y => y.length === s.w), `${where}: slots`);
      if (s.layers.length > 1) assert.ok(s.layers.every(y => y.some(Boolean)), `${where}: blank layer`);
      if (s.w === 3) assert.ok(!s.layers.some(y => y[0] && y[0] === y[1] && y[1] === y[2]), `${where}: ready-made set`);
      if (s.w === 1) assert.ok(i + 1 >= 12, `${where}: dispenser too early`);
      if (s.lock !== undefined) assert.ok(Number.isInteger(s.lock) && s.lock > 0 && i + 1 >= 20, `${where}: lock`);
      for (const v of s.layers.flat()) if (v !== null) { assert.ok(CODES.includes(v), `${where}: item`); count[v] = (count[v] || 0) + 1; }
    }
    assert.equal(cells.size, l.rows, `${where}: empty row`);
    assert.ok(Object.values(count).every(n => n % 3 === 0), `${where}: sets of three`);
    assert.deepEqual(usesOf(l).sort(), Object.keys(count).sort());
  });
});

test('every level is won by its saved solution under the real rules', () => {
  assert.equal(solutions.length, 1000);
  const at = ch => { const v = MOVE_CHARS.indexOf(ch); return { shelf: Math.floor(v / 3), slot: v % 3 }; };
  solutions.forEach((s, i) => {
    const g = createGame(levels[i]);
    let events = [];
    for (let k = 0; k < s.length; k += 2) {
      const from = at(s[k]), to = at(s[k + 1]);
      assert.ok(canMove(g, from, to), `level ${i + 1}: move ${k / 2}`);
      events = move(g, from, to);
    }
    assert.ok(events.some(e => e.type === 'win'), `level ${i + 1}: not won`);
  });
});

test('levels load a chunk at a time, once, and a failed load can be retried', async t => {
  const asked = [];
  let offline = true;
  t.mock.method(globalThis, 'fetch', async url => {
    asked.push(url.pathname.split('/').pop());
    if (offline) throw new TypeError('offline');
    return new Response(readFileSync(url));
  });
  await assert.rejects(levelCount());
  offline = false;
  assert.equal(await levelCount(), 1000);
  assert.deepEqual(await getLevel(101), levels[100]);
  assert.deepEqual(await getLevel(200), levels[199]);
  assert.deepEqual(asked, ['index.json', 'index.json', '2.json']);
  await assert.rejects(getLevel(1001), RangeError);
});
