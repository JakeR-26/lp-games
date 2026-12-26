import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as F from '../flow/js/engine.js';

const L = { w: 3, h: 3, p: [[0, 6], [1, 8]], s: ['DD', 'DDR'] };
// 0 1 2      colour 0: 0-3-6, colour 1: 1-4-7-8 (2 and 5 left empty on purpose)
const draw = (g, ...cells) => { F.begin(g, cells[0]); cells.slice(1).forEach(c => F.dragTo(g, c)); return F.end(g); };

test('joining dots, and all cells must be covered to win', () => {
  const g = F.createGame(L);
  assert.equal(draw(g, 0, 3, 6).connected, 0);
  const r = draw(g, 1, 4, 7, 8);
  assert.equal(r.connected, 1); assert.equal(r.won, false);
  assert.equal(draw(g, 1, 2, 5, 4, 7, 8).won, true);
  assert.equal(g.moves, 2);
});
test('crossing an unfinished line cuts it; backing out in the same drag restores it', () => {
  const g = F.createGame(L);
  draw(g, 1, 4, 7);
  F.begin(g, 0); F.dragTo(g, 3); F.dragTo(g, 4);
  assert.deepEqual(g.paths[1], []);
  F.dragTo(g, 3);
  assert.deepEqual(g.paths[1], [1, 4, 7]);
  F.dragTo(g, 6); F.end(g);
  assert.equal(F.connectedCount(g), 1);
  F.undo(g);
  assert.deepEqual(g.paths[0], []);
});
test('a finished line stops other lines, but touching it still changes it', () => {
  const g = F.createGame(L), done = [1, 4, 7, 8];
  draw(g, ...done);
  F.begin(g, 0); F.dragTo(g, 3); F.dragTo(g, 4); F.dragTo(g, 5);
  assert.deepEqual(g.paths, [[0, 3], done]);
  F.end(g);
  F.begin(g, 7); F.end(g);
  assert.deepEqual(g.paths[1], [1, 4, 7]);
});
test('no drag ever changes a finished line, on every kind of board', () => {
  const dir = new URL('../flow/levels/', import.meta.url);
  let seed = 7;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  for (const file of readdirSync(dir).filter(f => !/^packs|^index/.test(f))) {
    const data = JSON.parse(readFileSync(new URL(file, dir), 'utf8')), levels = Array.isArray(data) ? data : data.levels;
    for (const level of [levels[0], levels.at(-1)]) {
      const g = F.createGame(level), last = level.p.length - 1;
      for (let i = 0; i < last; i++) if (i % 2 === 0) draw(g, ...F.walk(level, level.p[i][0], level.s[i]));
      const finished = g.paths.map(p => [...p]);
      for (let k = 0; k < 40; k++) {
        const colour = [last, ...level.p.keys()].filter(i => !finished[i].length)[0];
        F.begin(g, level.p[colour][k % 2]);
        for (let j = 0; j < 12; j++) F.dragTo(g, rnd(g.w * g.h));
        F.end(g);
        finished.forEach((p, i) => p.length && assert.deepEqual(g.paths[i], p, `${file}: colour ${i}`));
      }
    }
  }
});
test('a fast finger that skips cells still draws a line, including into cell 0', () => {
  const g = F.createGame({ w: 4, h: 1, p: [[3, 0]], s: ['LLL'] });
  F.begin(g, 3); F.dragTo(g, 0);
  assert.equal(F.end(g).won, true);
});
test('cannot run through another dot', () => {
  const g = F.createGame({ w: 3, h: 1, p: [[0, 2], [1, 1]], s: ['', ''] });
  F.begin(g, 0); F.dragTo(g, 2);
  assert.deepEqual(g.paths[0], [0]);
});
test('bridges carry two lines straight across and forbid turning', () => {
  const B = { w: 3, h: 3, x: [0, 2, 6, 8], b: [4], p: [[3, 5], [1, 7]], s: ['RR', 'DD'] };
  const g = F.createGame(B);
  F.begin(g, 3); F.dragTo(g, 4); F.dragTo(g, 1);
  assert.deepEqual(g.paths[0], [3, 4]);
  F.dragTo(g, 5); F.end(g);
  assert.equal(draw(g, 1, 4, 7).won, true);
});
test('hints replay the solution', () => {
  const g = F.createGame(L);
  F.applyHint(g, 1);
  assert.deepEqual(g.paths[1], [1, 4, 7, 8]);
});
test('picking up at a bridge takes the line drawn last, or a loose end', () => {
  const g = F.createGame({ w: 3, h: 3, x: [0, 2, 6, 8], b: [4], p: [[3, 5], [1, 7]], s: ['RR', 'DD'] });
  const pick = () => { F.begin(g, 4); const c = g.active.colour; g.paths = g.active.base; g.active = null; return c; };
  draw(g, 3, 4, 5);
  assert.equal(pick(), 0);
  draw(g, 1, 4, 7);
  assert.equal(pick(), 1);
  draw(g, 5, 4, 3);
  assert.equal(pick(), 0);
  draw(g, 1, 4);
  draw(g, 3, 4, 5);
  assert.equal(pick(), 1);
});
test('picking up where a line crosses itself keeps the loop', () => {
  const g = F.createGame({ w: 5, h: 4, b: [6], p: [[5, 1]], s: ['RRDLUU'] });
  assert.equal(draw(g, 5, 6, 7, 12, 11, 6, 1).connected, 0);
  F.begin(g, 6);
  assert.deepEqual(g.paths[0], [5, 6, 7, 12, 11, 6]);
  F.dragTo(g, 1);
  assert.deepEqual(g.paths[0], [5, 6, 7, 12, 11, 6, 1]);
});
test('undo during a drag does nothing and loses nothing', () => {
  const g = F.createGame(L);
  draw(g, 0, 3, 6);
  F.begin(g, 1);
  assert.equal(F.undo(g), false);
  F.end(g);
  assert.equal(F.undo(g), true);
  assert.deepEqual(g.paths[0], []);
});
