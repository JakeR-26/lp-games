import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../goods/js/engine.js';

const lvl = shelves => ({ t: 60, cols: 3, rows: 1, shelves: shelves.map((s, x) => ({ x, y: 0, w: 3, ...s })) });
const at = (shelf, slot) => ({ shelf, slot });
const types = ev => ev.map(e => e.type);

test('three alike clear, the next layer comes forward, and the level can be won', () => {
  const g = G.createGame(lvl([{ layers: [['a', 'a', null], ['b', 'b', null]] }, { layers: [['a', 'b', null]] }]));
  assert.deepEqual(types(G.move(g, at(1, 0), at(0, 2))), ['move', 'match', 'reveal']);
  assert.deepEqual(types(G.move(g, at(1, 1), at(0, 2))), ['move', 'match', 'win']);
});
test('occupied slots, dispensers and locked shelves refuse items', () => {
  const g = G.createGame(lvl([{ layers: [['a', 'b', null]] }, { w: 1, layers: [['a'], ['a']] }, { lock: 1, layers: [['b', 'b', null]] }]));
  assert.equal(G.move(g, at(0, 0), at(0, 1)), null);
  assert.equal(G.move(g, at(0, 0), at(1, 0)), null);
  assert.equal(G.move(g, at(0, 0), at(2, 2)), null);
  assert.equal(G.move(g, at(2, 0), at(0, 2)), null);
});
test('a match opens a lock', () => {
  const g = G.createGame(lvl([{ layers: [['a', 'a', null]] }, { layers: [['a', null, null]] }, { lock: 1, layers: [['b', 'b', 'c']] }]));
  assert.ok(types(G.move(g, at(1, 0), at(0, 2))).includes('unlock'));
  assert.equal(G.isLocked(g, 2), false);
});
test('a full board is stuck; undo goes back', () => {
  const g = G.createGame(lvl([{ layers: [['a', 'b', null]] }, { w: 1, layers: [['c'], ['d']] }]));
  assert.ok(types(G.move(g, at(1, 0), at(0, 2))).includes('stuck'));
  assert.ok(G.undo(g));
  assert.equal(G.itemAt(g, at(0, 2)), null);
  assert.equal(G.itemAt(g, at(1, 0)), 'c');
});
test('boosters keep sets whole', () => {
  const g = G.createGame(lvl([{ layers: [['a', 'b', 'a'], ['b', 'a', 'b']] }, { layers: [[null, null, null]] }]));
  G.shuffle(g, () => 0.3);
  assert.equal(G.remaining(g), 6);
  G.removeSet(g, 'a');
  assert.equal(G.remaining(g), 3);
  assert.ok(g.shelves.every(s => s.layers.length >= 1));
});
test('a removed set also counts towards locks', () => {
  const g = G.createGame(lvl([{ layers: [['a', 'a', 'b']] }, { layers: [['a', 'b', null]] }, { lock: 1, layers: [['b', null, null]] }]));
  assert.deepEqual(types(G.removeSet(g, 'a')), ['remove', 'unlock']);
});
test('a key shelf opens only for its own item', () => {
  const g = G.createGame(lvl([{ layers: [['a', 'a', 'b']] }, { layers: [['a', 'b', 'b']] }, { layers: [[null, null, null]] }, { lock: 1, key: 'b', layers: [['c', null, null]] }]));
  G.move(g, at(0, 2), at(2, 0));
  assert.ok(!types(G.move(g, at(1, 0), at(0, 2))).includes('unlock'));
  G.move(g, at(1, 1), at(2, 1));
  assert.ok(types(G.move(g, at(1, 2), at(2, 2))).includes('unlock'));
});
test('a parcel opens when moved, wraps follow their layer, and undo wraps it again', () => {
  const g = G.createGame(lvl([{ layers: [['a', null, null], ['b', 'c', null]], wraps: [0, 4] }, { layers: [[null, null, null]] }]));
  assert.ok(G.isParcel(g, at(0, 0)));
  assert.ok(G.isParcel(g, at(0, 1), 1));
  const ev = G.move(g, at(0, 0), at(1, 0));
  assert.equal(ev[0].parcel, true);
  assert.ok(!G.isParcel(g, at(1, 0)));
  assert.ok(!G.isParcel(g, at(0, 0)) && G.isParcel(g, at(0, 1)));
  G.undo(g);
  assert.ok(G.isParcel(g, at(0, 0)) && G.isParcel(g, at(0, 1), 1));
});

test('goods come off a moving shelf but never go back on', () => {
  const g = G.createGame({ shelves: [{ w: 1, spot: true, layers: [['a']] }, { w: 1, spot: true, layers: [[null]] }, { w: 3, layers: [['a', 'a', null]] }] });
  assert.equal(G.move(g, { shelf: 2, slot: 0 }, { shelf: 1, slot: 0 }), null);
  assert.equal(G.move(g, { shelf: 0, slot: 0 }, { shelf: 1, slot: 0 }), null);
  G.shuffle(g);
  assert.deepEqual([g.shelves[0].layers[0][0], g.shelves[1].layers[0][0]], ['a', null]);
  assert.ok(G.move(g, { shelf: 0, slot: 0 }, { shelf: 2, slot: 2 }).some(e => e.type === 'win'));
});
