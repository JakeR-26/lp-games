import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as F from '../flow/js/engine.js';

const read = id => JSON.parse(readFileSync(new URL(`../flow/levels/${id}.json`, import.meta.url)));
const packs = read('packs-b');
const each = fn => packs.forEach(p => read(p.id).forEach((level, i) => fn(level, `${p.id} ${i + 1}`, p)));

const play = (level, routes, at) => {
  const g = F.createGame(level);
  routes.forEach((cells, i) => {
    assert.ok(F.begin(g, cells[0]), `${at}: begin`);
    cells.slice(1).forEach(c => F.dragTo(g, c));
    const r = F.end(g);
    assert.notEqual(r.connected, null, `${at}: line ${i} joins`);
    assert.equal(r.won, i === routes.length - 1, `${at}: won only at the end`);
  });
  assert.equal(g.moves, level.p.length, at);
};
const routes = level => level.p.map(([a], i) => F.walk(level, a, level.s[i]));
const dirs = (cells, i) => cells[i + 1] - cells[i];

test('pack list matches the files', () => {
  assert.equal(new Set(packs.map(p => p.id)).size, packs.length);
  const n = group => packs.filter(p => p.group === group).reduce((sum, p) => sum + p.count, 0);
  assert.ok(n('Bridges') >= 400 && n('Shapes') >= 400);
  packs.forEach(p => { assert.equal(read(p.id).length, p.count); assert.ok(p.name && p.size); });
});

test('every level is won by drawing its answer cell by cell', () => each((level, at) => play(level, routes(level), at)));

test('every level is won backwards with a fast finger that only reports the bends', () => each((level, at) => {
  const quick = routes(level).map(r => r.reverse()).reverse()
    .map(r => r.filter((_, i) => i === 0 || i === r.length - 1 || dirs(r, i - 1) !== dirs(r, i)));
  play({ ...level, p: [...level.p].reverse() }, quick, at);
}));

test('boards and lines follow the house rules', () => each((level, at, pack) => {
  const { w, h, b = [], x = [], p } = level, holes = new Set(x), bridges = new Set(b), dots = new Set(p.flat());
  if (pack.group === 'Bridges') assert.ok(w === pack.size && h === w && b.length >= 1 && b.length <= 6, at);
  assert.equal(dots.size, p.length * 2, at);
  assert.ok(p.length >= 3 && p.length <= 14, `${at}: ${p.length} lines`);
  for (const c of b) {
    assert.ok(!dots.has(c) && c % w > 0 && c % w < w - 1 && c >= w && c < w * (h - 1), `${at}: bridge place`);
    assert.ok([c, c - 1, c + 1, c - w, c + w].every(q => !holes.has(q)), `${at}: bridge by a hole`);
  }
  const owners = Array.from({ length: w * h }, () => new Set());
  routes(level).forEach((cells, i) => {
    assert.ok(cells.length >= 3, at);
    assert.equal(cells.at(-1), p[i][1], at);
    assert.ok(cells.every(c => c >= 0 && c < w * h && !holes.has(c)), at);
    cells.forEach(c => owners[c].add(i));
    // Beside itself only where consecutive, apart from cells on a bridge.
    const plain = cells.map((c, k) => [c, k]).filter(([c]) => !bridges.has(c));
    const place = new Map(plain);
    assert.equal(place.size, plain.length, at);
    for (const [c, k] of plain) {
      for (const q of [c % w < w - 1 ? c + 1 : -1, c + w]) {
        if (place.has(q)) assert.equal(Math.abs(place.get(q) - k), 1, `${at}: line ${i} touches itself`);
      }
    }
  });
  owners.forEach((s, c) => {
    if (c % w === w - 1 || c >= w * (h - 1)) return;
    assert.ok(![...s].some(i => [c + 1, c + w, c + w + 1].every(q => owners[q].has(i))), `${at}: 2x2 of one colour`);
  });
}));

test('no level repeats, even rotated, mirrored or recoloured', () => {
  const seen = new Map();
  each((level, at) => {
    const { w, h } = level, keys = [];
    for (let s = 0; s < 8; s++) {
      const map = c => {
        let a = c % w, d = Math.floor(c / w);
        if (s & 1) a = w - 1 - a;
        if (s & 2) d = h - 1 - d;
        return s & 4 ? a * h + d : d * w + a;
      };
      const list = cells => (cells || []).map(map).sort((m, n) => m - n).join();
      keys.push([s & 4 ? h : w, list(level.b), list(level.x), level.p.map(list).sort().join(' ')].join('|'));
    }
    const key = keys.sort()[0];
    assert.ok(!seen.has(key), `${at} repeats ${seen.get(key)}`);
    seen.set(key, at);
  });
});
