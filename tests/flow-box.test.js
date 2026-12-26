// Cubes and boxes: the way round their edges, where cells sit on screen, and every shipped level.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as F from '../flow/js/engine.js';
import { shapeOf, sizeOf } from '../flow/js/shape.js';

const read = id => JSON.parse(readFileSync(new URL(`../flow/levels/${id}.json`, import.meta.url)));
const packs = read('packs-c');
const each = fn => packs.forEach(p => read(p.id).forEach((level, i) => fn(level, `${p.id} ${i + 1}`)));
const BACK = { U: 'D', D: 'U', L: 'R', R: 'L' };
const box = (a, b, c) => ({ w: a + b, h: b + c, box: [a, b, c], p: [], s: [] });
const cellsOf = level => { const x = new Set(F.holesOf(level)); return Array.from({ length: level.w * level.h }, (_, c) => c).filter(c => !x.has(c)); };
const around = (level, c) => Object.keys(BACK).map(d => F.beside(level, c, d)).filter(n => n >= 0);

test('neighbours agree with each other and with the picture', () => {
  for (const level of [box(3, 3, 3), box(5, 3, 4), box(3, 6, 2)]) {
    const [a, b, c] = level.box, cells = cellsOf(level), on = new Set(cells), shape = shapeOf(level);
    assert.equal(cells.length, a * b + a * c + b * c);
    let links = 0;
    for (const n of cells) for (const m of around(level, n)) {
      links++;
      assert.ok(on.has(m), `${n} to ${m} leaves the box`);
      assert.ok(around(level, m).includes(n));
      const p = shape.between(n, m), q = shape.between(m, n), A = shape.cell(n), B = shape.cell(m);
      assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9, 'both sides meet at the same point');
      assert.ok(Math.abs(Math.hypot(p[0] - A.x, p[1] - A.y) - .5) < 1e-9 && Math.abs(Math.hypot(p[0] - B.x, p[1] - B.y) - .5) < 1e-9);
    }
    const inside = (m, n) => (m - 1) * n + m * (n - 1);
    assert.equal(links / 2, inside(a, b) + inside(a, c) + inside(b, c) + a + b + c);
    // The three cells at the near corner all touch one another.
    const corner = [(b - 1) * level.w + a - 1, b * level.w + a - 1, b * level.w + a];
    for (const n of corner) for (const m of corner) if (n !== m) assert.ok(around(level, n).includes(m));
  }
  assert.equal(sizeOf(box(4, 5, 6)), '4 × 5 × 6');
});

test('a touch finds the cell under it, and a drag off the box the nearest', () => {
  const level = box(5, 3, 4), shape = shapeOf(level);
  for (const c of cellsOf(level)) {
    const { at: [x, y, ux, uy, vx, vy] } = shape.cell(c);
    for (const [i, j] of [[.5, .5], [.05, .05], [.95, .05], [.05, .95], [.95, .95]]) {
      const hit = shape.nearest(x + ux * i + vx * j, y + uy * i + vy * j);
      assert.equal(hit.cell, c); assert.ok(hit.off < .01);
    }
  }
  const { cell, off } = shape.nearest(-3, 100);
  assert.ok(cellsOf(level).includes(cell) && off > 3);
});

test('a fast finger is carried round an edge by a shortest way', () => {
  const level = { ...box(4, 4, 4), p: [[0, 39]] }, g = F.createGame(level);   // back of the top to the right side
  F.begin(g, 0);
  assert.ok(F.dragTo(g, 39));
  assert.equal(g.paths[0].at(-1), 39);
  assert.equal(new Set(g.paths[0]).size, g.paths[0].length);
  g.paths[0].slice(1).forEach((c, i) => assert.ok(F.adjacent(g, g.paths[0][i], c)));
  F.dragTo(g, 0);
  assert.deepEqual(g.paths[0], [0]);
});

test('every box level is won by its answer, drawn either way, and follows the house rules', () => {
  assert.ok(packs.reduce((n, p) => n + p.count, 0) >= 600);
  packs.forEach(p => assert.equal(read(p.id).length, p.count));
  each((level, at) => {
    const [a, b, c] = level.box, routes = level.p.map(([start], i) => F.walk(level, start, level.s[i]));
    assert.ok(level.w === a + b && level.h === b + c && level.p.length <= 15, at);
    for (const back of [false, true]) {
      const g = F.createGame(level);
      let last;
      for (const r of routes) {
        const cells = back ? [...r].reverse() : r;
        assert.ok(F.begin(g, cells[0]), at);
        cells.slice(1).forEach(n => F.dragTo(g, n));
        last = F.end(g);
        assert.notEqual(last.connected, null, at);
      }
      assert.ok(last.won && g.moves === level.p.length, `${at}: won in one move per colour`);
    }
    const side = n => n / level.w < b ? 0 : n % level.w < a ? 1 : 2, joins = new Set();
    routes.forEach((r, i) => {
      assert.ok(r.length >= 3 && r.at(-1) === level.p[i][1], at);
      const mine = new Set(r);
      assert.equal(r.reduce((n, q) => n + around(level, q).filter(m => mine.has(m)).length, 0), 2 * (r.length - 1), `${at}: line ${i} touches itself`);
      r.slice(1).forEach((n, k) => { if (side(n) !== side(r[k])) joins.add(side(n) + side(r[k])); });
    });
    assert.equal(joins.size, 3, `${at}: lines run over all three edges`);
  });
});
