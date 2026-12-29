import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createGame, move, canMove, isWon, isStuck } from '../goods/js/engine.js';
import { findHint, bestRemoval, usefulShuffle } from '../goods/js/hint.js';
import { decodeLevel } from '../goods/js/levels.js';
import { themeOf } from '../goods/js/themes.js';
import { findHint as fromTray } from '../goods/js/boosters.js';

function random(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Random boards with a few free places; not proven solvable, but nearly all are.
function board(seed) {
  const rnd = random(seed), pick = n => Math.floor(rnd() * n);
  const wide = 5 + pick(8), depth = 2 + pick(3), chutes = pick(3), shelves = [];
  for (let i = 0; i < wide; i++) {
    shelves.push({ w: 3, layers: Array.from({ length: depth }, () => [null, null, null]), ...(i === 0 && seed % 3 === 0 ? { lock: 2 } : {}) });
  }
  for (let i = 0; i < chutes; i++) shelves.push({ w: 1, layers: Array.from({ length: 4 }, () => [null]) });
  const spots = [];
  shelves.forEach(s => s.layers.forEach((l, d) => l.forEach((_, k) => spots.push({ l, d, k, w: s.w }))));
  // Leave some front places free, and make the count a multiple of three. Every layer keeps an item.
  let gaps = 4 + pick(3);
  while ((spots.length - gaps) % 3) gaps++;
  const used = new Set();
  while (gaps) {
    const s = spots[pick(spots.length)];
    if (s.w === 1 || used.has(s) || [...used].filter(u => u.l === s.l).length >= 2 || (s.d > 0 && gaps > 2)) continue;
    used.add(s); gaps--;
  }
  const open = spots.filter(s => !used.has(s)), kinds = Math.min(24, Math.ceil(open.length / 4));
  const bag = [];
  for (let i = 0; i < open.length / 3; i++) for (let j = 0; j < 3; j++) bag.push('i' + (i % kinds));
  for (let i = bag.length - 1; i > 0; i--) { const j = pick(i + 1); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  open.forEach((s, i) => { s.l[s.k] = bag[i]; });
  return { shelves };
}

/** Follow hints to the end. `single` asks again after every move, as the page may. */
function follow(level, single, stats = {}) {
  const g = createGame(level);
  while (!isWon(g) && g.moves < 600) {
    const before = JSON.stringify(g.shelves), t = performance.now(), hint = findHint(g);
    stats.worst = Math.max(stats.worst || 0, performance.now() - t);
    assert.equal(JSON.stringify(g.shelves), before, 'a hint must not change the game');
    if (!hint) break;
    for (const { from, to } of single ? hint.slice(0, 1) : hint) {
      assert.ok(canMove(g, from, to), 'every hinted move must be legal');
      move(g, from, to);
    }
  }
  stats.moves = (stats.moves || 0) + g.moves;
  return isWon(g);
}

test('finishes a set that is one move away', () => {
  const g = createGame({ shelves: [{ w: 3, layers: [['a', 'a', null], ['b', 'b', 'c']] }, { w: 3, layers: [['a', 'c', null]] }, { w: 3, layers: [['b', 'c', null]] }] });
  assert.deepEqual(findHint(g), [{ from: { shelf: 1, slot: 0 }, to: { shelf: 0, slot: 2 } }]);
});

test('gives nothing when stuck or won, and the tray re-exports it', () => {
  assert.equal(findHint(createGame({ shelves: [{ w: 3, layers: [['a', 'b', 'a']] }, { w: 1, layers: [['b']] }] })), null);
  assert.equal(findHint(createGame({ shelves: [{ w: 3, layers: [[null, null, null]] }] })), null);
  assert.equal(fromTray, findHint);
});

test('wins random boards by hints alone', () => {
  for (const single of [false, true]) {
    let won = 0;
    const n = 100, stats = {};
    for (let seed = 1; seed <= n; seed++) won += follow(board(seed), single, stats);
    console.log(`random boards, ${single ? 'one move' : 'whole hint'} at a time: ${won}/${n}, slowest hint ${stats.worst.toFixed(1)} ms`);
    assert.ok(won / n >= 0.9, `${won}/${n}`);
  }
});

const index = new URL('../goods/levels/index.json', import.meta.url);
test('wins real levels by hints alone', { skip: !existsSync(index) }, () => {
  const { count, chunk } = JSON.parse(readFileSync(index)), n = 60, lost = [], stats = {};
  for (let i = 0; i < n; i++) {
    const at = Math.round(i * (count - 1) / (n - 1));
    const level = decodeLevel(JSON.parse(readFileSync(new URL(`${Math.floor(at / chunk) + 1}.json`, index)))[at % chunk], themeOf(at + 1).goods);
    if (!follow(level, i % 2 === 0, stats)) lost.push(at + 1);
  }
  console.log(`real levels: ${n - lost.length}/${n}, slowest hint ${stats.worst.toFixed(1)} ms${lost.length ? ', lost ' + lost : ''}`);
  assert.ok(lost.length <= n * 0.1, `lost ${lost}`);
});

test('removes a buried set rather than one already in reach', () => {
  const g = createGame({ shelves: [
    { w: 3, layers: [['a', 'b', null], ['c', 'c', 'd']] }, { w: 3, layers: [['a', 'b', null], ['c', 'd', 'd']] },
    { w: 3, layers: [['a', 'b', null]] }] });
  assert.ok(['c', 'd'].includes(bestRemoval(g)));
});

test('shuffling a full board leaves room to move', () => {
  const g = createGame({ shelves: [{ w: 3, layers: [['a', 'b', null], ['a', 'b', 'c']] }, { w: 1, layers: [['c'], ['a'], ['b'], ['c']] }] });
  move(g, { shelf: 1, slot: 0 }, { shelf: 0, slot: 2 });
  assert.ok(isStuck(g));
  assert.equal(usefulShuffle(g)[0].type, 'shuffle');
  assert.ok(!isStuck(g));
});
