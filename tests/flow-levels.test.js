// Every shipped Join the Dots level: sound data, and its stored solution wins in the real engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createGame, walk, begin, dragTo, end, adjacent } from '../flow/js/engine.js';

const url = file => new URL(`../flow/levels/${file}.json`, import.meta.url);
const read = file => JSON.parse(readFileSync(url(file), 'utf8'));
const square = read('packs-a'), special = existsSync(url('packs-b')) ? read('packs-b') : [];
const daily = read('daily');

function play(level, where) {
  const g = createGame(level), cells = level.w * level.h;
  assert.equal(level.s.length, level.p.length, `${where}: one route per pair`);
  assert.equal(g.dots.size, level.p.length * 2, `${where}: dots share a cell`);
  for (const c of [...g.dots.keys(), ...g.bridges, ...g.holes]) assert.ok(Number.isInteger(c) && c >= 0 && c < cells, `${where}: cell ${c}`);
  let last;
  level.p.forEach(([a, b], i) => {
    const route = walk(level, a, level.s[i]);
    assert.equal(route.at(-1), b, `${where}: route ${i} ends on its dot`);
    assert.ok(begin(g, a), where);
    for (const c of route.slice(1)) dragTo(g, c);
    last = end(g);
    assert.equal(last.connected, i, `${where}: line ${i} connects`);
    assert.deepEqual(g.paths[i], route, `${where}: line ${i} follows its route`);
  });
  assert.ok(last.won, `${where}: won`);
  assert.equal(g.moves, level.p.length, `${where}: a perfect solve`);
  return g;
}

/** Rules for the plain square boards. */
function checkSquare(level, size, where) {
  const g = play(level, where), n = level.w, k = level.p.length;
  assert.ok(n === size && level.h === size && !level.b && !level.x, `${where}: plain ${size}x${size}`);
  assert.ok(k >= n - 3 && k <= Math.min(16, n + 2), `${where}: ${k} colours`);
  const owner = Array(n * n);
  g.paths.forEach((p, i) => { assert.ok(p.length > 2, `${where}: short line`); for (const c of p) owner[c] = i; });
  // A line that never touches itself has exactly length - 1 same-coloured neighbours, so there is no 2x2 either.
  const same = Array(k).fill(0);
  owner.forEach((o, c) => { for (const d of [c + 1, c + n]) if (d < n * n && adjacent(g, c, d) && owner[d] === o) same[o]++; });
  same.forEach((s, i) => assert.equal(s, g.paths[i].length - 1, `${where}: line ${i} touches itself`));
}

/** The same text for every turned, mirrored or recoloured copy. */
function shape(level) {
  const n = level.w, all = [];
  for (let t = 0; t < 8; t++) {
    const move = c => {
      let x = c % n, y = Math.floor(c / n);
      if (t & 1) x = n - 1 - x;
      if (t & 2) y = n - 1 - y;
      return t & 4 ? x * n + y : y * n + x;
    };
    all.push(level.p.map(p => p.map(move).sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]).join(';'));
  }
  return `${n}:${all.sort()[0]}`;
}

test('pack lists are complete', () => {
  const packs = [...square, ...special];
  assert.equal(new Set(packs.map(p => p.id)).size, packs.length);
  for (const p of packs) {
    assert.ok(p.id && p.name && p.group && p.size, JSON.stringify(p));
    assert.equal(read(p.id).length, p.count, p.id);
  }
  assert.ok(square.reduce((n, p) => n + p.count, 0) >= 1200);
  assert.deepEqual([...new Set(square.map(p => p.size))].sort((a, b) => a - b), [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
});

test('square levels are sound and solvable', () => {
  for (const p of square) read(p.id).forEach((l, i) => checkSquare(l, p.size, `${p.id} ${i + 1}`));
});

test('bridge and shape levels are solvable', () => {
  for (const p of special) read(p.id).forEach((l, i) => play(l, `${p.id} ${i + 1}`));
});

test('daily puzzles are sound and mixed', () => {
  assert.equal(daily.start, '2026-12-26');
  assert.ok(daily.levels.length >= 370);
  daily.levels.forEach((l, i) => checkSquare(l, l.w, `daily ${i + 1}`));
  assert.deepEqual([...new Set(daily.levels.map(l => l.w))].sort(), [6, 7, 8, 9]);
});

test('no square board appears twice, even turned, mirrored or recoloured', () => {
  const seen = new Map();
  const add = (l, where) => { const s = shape(l); assert.ok(!seen.has(s), `${where} is the same as ${seen.get(s)}`); seen.set(s, where); };
  for (const p of square) read(p.id).forEach((l, i) => add(l, `${p.id} ${i + 1}`));
  daily.levels.forEach((l, i) => add(l, `daily ${i + 1}`));
});
