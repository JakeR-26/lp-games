import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { decodeLevel, usesOf, getLevel, levelCount } from '../goods/js/levels.js';
import { PER_AISLE, THEMES, themeOf } from '../goods/js/themes.js';
import { loadArt, itemURL } from '../goods/js/items.js';
import { createGame, move, canMove } from '../goods/js/engine.js';
import { arrange, shelfH, CELL, CHUTE, GAP_Y, PAD } from '../goods/js/layout.js';
import { MOVE_CHARS } from '../tools/goods/solver.js';

const dir = new URL('../goods/levels/', import.meta.url);
const read = u => JSON.parse(readFileSync(u, 'utf8'));
const index = read(new URL('index.json', dir));
const chunks = Array.from({ length: index.count / index.chunk }, (_, i) => read(new URL(`${i + 1}.json`, dir)));
const texts = chunks.flat(), levels = texts.map((t, i) => decodeLevel(t, themeOf(i + 1).goods));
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
});

test('every aisle has 16 goods of its own, all drawn', async () => {
  assert.deepEqual([1, 50, 51, 1000, 1001].map(n => THEMES.indexOf(themeOf(n))), [0, 0, 1, 19, 0]);
  for (const [i, { name, goods }] of THEMES.entries()) {
    assert.equal(new Set(goods).size, 16, name);
    await loadArt(i * PER_AISLE + 1);
    const art = goods.map(itemURL);
    assert.ok(art.every(u => u.startsWith('data:image/svg+xml,%3Csvg')), `${name}: ${goods.filter(g => !itemURL(g).includes('%3Csvg'))}`);
    assert.equal(new Set(art).size, 16, name);
    // Players should meet everything in the aisle.
    const met = new Set(levels.slice(i * PER_AISLE, (i + 1) * PER_AISLE).flatMap(usesOf));
    assert.equal(met.size, 16, `${name}: ${goods.filter(g => !met.has(g))}`);
  }
});

test('every level is well formed', () => {
  levels.forEach((l, i) => {
    const where = `level ${i + 1}`, count = {};
    assert.ok(l.t >= 60 && l.t % 5 === 0, `${where}: time`);
    // Key shelves may wait for each other, but there must always be one that can be opened next.
    const shut = new Set(l.shelves.filter(s => s.lock));
    const inReach = key => l.shelves.filter(o => !shut.has(o)).flatMap(o => o.layers.flat()).filter(v => v === key).length >= 3;
    for (let s; (s = [...shut].find(o => o.key && inReach(o.key)));) shut.delete(s);
    assert.ok(![...shut].some(s => s.key), `${where}: key out of reach`);
    const belted = (l.belts || []).flatMap(b => b.shelves);
    assert.equal(new Set(belted).size, belted.length, `${where}: a shelf on two moving rows`);
    for (const b of l.belts || []) {
      assert.ok(b.shelves.length >= 9 && b.pace > 0, `${where}: moving row`);
      assert.ok(i + 1 >= 15 && b.shelves.every(k => l.shelves[k].spot && !l.shelves[k].lock && l.shelves[k].layers.length === 1), `${where}: shelves on a moving row`);
    }
    assert.equal(l.shelves.filter(s => s.spot).length, belted.length, `${where}: a one-item shelf standing still`);
    // Nothing goes back on a moving shelf, so the free places have to be on shelves that stay put and stay open.
    const room = l.shelves.filter(s => s.w === 3 && !s.lock && !s.door).flatMap(s => s.layers[0]).filter(v => v === null).length;
    assert.ok(room >= 2, `${where}: ${room} free places`);
    for (const s of l.shelves) {
      assert.ok(s.w === 3 || s.w === 1, `${where}: width`);
      assert.ok(s.layers.length > 0 && s.layers.every(y => y.length === s.w), `${where}: slots`);
      if (s.layers.length > 1) assert.ok(s.layers.every(y => y.some(Boolean)), `${where}: blank layer`);
      if (s.w === 3) assert.ok(!s.layers.some(y => y[0] && y[0] === y[1] && y[1] === y[2]), `${where}: ready-made set`);
      if (s.w === 1 && !s.spot) assert.ok(i + 1 >= 12, `${where}: dispenser too early`);
      if (s.lock !== undefined) assert.ok(Number.isInteger(s.lock) && s.lock > 0 && i + 1 >= 20, `${where}: lock`);
      for (const k of s.wraps || []) assert.ok(s.layers.flat()[k], `${where}: empty parcel`);
      for (const v of s.layers.flat()) if (v !== null) { assert.ok(themeOf(i + 1).goods.includes(v), `${where}: item`); count[v] = (count[v] || 0) + 1; }
    }
    assert.ok(Object.values(count).every(n => n % 3 === 0), `${where}: sets of three`);
    assert.deepEqual(usesOf(l).sort(), Object.keys(count).sort());
  });
});

// The space left for the shelves on real screens, with the smallest goods allowed there, in px.
const SCREENS = { 'iPhone, Safari': [382, 500, 36], 'iPhone, home screen': [382, 600, 38], 'small phone': [312, 420, 30], 'phone on its side': [560, 370, 36],
  'iPad': [804, 980, 70], 'iPad on its side': [900, 780, 62], desktop: [1150, 860, 76] };

test('shelves fit every screen without touching, and goods stay big', () => {
  const same = (a, b) => Math.abs(a - b) < 1e-6;
  for (const [name, [W, H, least]] of Object.entries(SCREENS)) levels.forEach((l, i) => {
    const where = `level ${i + 1} on ${name}`, p = arrange(l, W, H), line = shelfH(p.room) + GAP_Y;
    assert.ok(p.slot >= least, `${where}: goods ${p.slot.toFixed(1)}px`);
    assert.ok(p.width * p.slot <= W + .01 && p.height * p.slot <= H + .01, `${where}: too big`);
    const boxes = l.shelves.map((s, k) => (s.spot ? null : { x: p.places[k].x, y: p.places[k].row, w: s.w === 1 ? CHUTE : CELL, h: 1 })).filter(Boolean);
    p.belts.forEach((b, k) => {
      assert.ok(b.show >= 2 && b.show < l.belts[k].shelves.length, `${where}: ${b.show} moving shelves showing`);
      boxes.push({ x: b.x, y: b.row, w: b.width, h: b.rows });
    });
    boxes.forEach((a, k) => {
      assert.ok(a.x >= PAD - 1e-6 && a.x + a.w <= p.width - PAD + 1e-6 && a.y >= 0 && same((a.y + a.h) * line, Math.min((a.y + a.h) * line, p.height - 2 * PAD + GAP_Y)), `${where}: outside`);
      for (const b of boxes.slice(k + 1)) assert.ok(a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y || b.y + b.h <= a.y, `${where}: overlap`);
    });
    // A browser bar sliding in or out must not reshuffle the shelves mid-game.
    assert.deepEqual(arrange(l, W, H * .9, p).places.map(q => q.row), p.places.map(q => q.row), `${where}: moved about`);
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

test('twists vary: some levels have none, and neighbours rarely match', () => {
  const kind = l => [l.belts && `belt${l.belts.map(b => b.down)}`, ...['door', 'dark', 'key', 'wraps'].map(k => l.shelves.some(s => s[k]) && k),
    l.shelves.some(s => s.lock && !s.key) && 'lock', l.shelves.some(s => s.w === 1 && !s.spot) && 'chute'].filter(Boolean).join();
  const kinds = levels.map(kind), late = kinds.slice(80);
  const none = late.filter(k => !k).length / late.length, moving = late.filter(k => k.includes('belt')).length / late.length;
  assert.ok(none > 0.1 && none < 0.35, `plain ${none}`);
  assert.ok(moving > 0.25 && moving < 0.6, `moving ${moving}`);
  assert.ok(late.filter((k, i) => k && k === late[i - 1]).length < late.length * 0.05);
});

test('levels are a mix of wide and shallow, compact and deep, and in between', () => {
  const depth = levels.slice(20).map(l => { const b = l.shelves.filter(s => s.w === 3); return b.reduce((n, s) => n + s.layers.length, 0) / b.length; });
  const share = f => depth.filter(f).length / depth.length;
  assert.ok(share(d => d < 2) > 0.25 && share(d => d > 3) > 0.15 && share(d => d >= 2 && d <= 3) > 0.25, [share(d => d < 2), share(d => d > 3)].join());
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
