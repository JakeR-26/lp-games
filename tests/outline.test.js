import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COUNTRIES } from '../shared/countries.js';
import { DIFFICULTIES, orderOf } from '../outline/js/levels.js';
import { drawCountry, openWorld, thumbnail } from '../outline/js/map.js';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
const { nextUnsolved, recordWin, solvedIn, starsFor } = await import('../outline/js/progress.js');
const world = openWorld(JSON.parse(readFileSync(new URL('../outline/world.json', import.meta.url), 'utf8')));

test('every difficulty has every country once, in its own order', () => {
  const all = COUNTRIES.map(c => c.id).sort();
  for (const d of DIFFICULTIES) assert.deepEqual([...orderOf(d.id)].sort(), all, d.id);
  assert.notDeepEqual(orderOf('easy'), orderOf('hard'));
});

test('every country can be seen at every difficulty, on a phone and on a wide screen', () => {
  for (const [w, h, top] of [[320, 250, 60], [900, 760, 60]]) for (const d of DIFFICULTIES) for (const { id, name } of COUNTRIES) {
    const pic = drawCountry(world, id, d, w, h, top), what = `${name}, ${d.id}, ${w}x${h}`;
    assert.match(pic.target, /^M[\d.-]+ [\d.-]+[Lh]/, what);
    if (pic.lens) assert.ok(pic.lens.d.length > 20, what);
    assert.ok(!/NaN|Infinity/.test(pic.target + pic.land), what);
    assert.ok(pic.share <= 0.95, `${what} fits`);
    if (d.id === 'hard') assert.ok(!pic.land && !pic.lens && pic.share > 0.8, what);
    if (d.id === 'medium') assert.ok(pic.share > 0.5, what);
    // Easy shows other land, and a close-up when the country itself is a dot.
    if (d.id === 'easy') { assert.ok(pic.land, `${what} has land around it`); assert.ok(pic.share < 0.7, what); }
  }
});

test('the level list has a picture of every country', () => {
  for (const { id, name } of COUNTRIES) assert.match(thumbnail(world, id, 48).d, /^M[\d.-]+ /, name);
});

test('progress is kept for each difficulty, and the next level skips solved ones', () => {
  const [a, b] = orderOf('easy');
  assert.equal(nextUnsolved('easy'), 1);
  recordWin('easy', a, 2);
  recordWin('easy', a, 1);
  assert.deepEqual(solvedIn('easy'), { [a]: 2 });
  assert.deepEqual(solvedIn('hard'), {});
  recordWin('easy', b, 3);
  assert.equal(nextUnsolved('easy'), 3);
  assert.equal(nextUnsolved('easy', 197), 3);
  for (const id of orderOf('easy')) recordWin('easy', id, 1);
  assert.equal(nextUnsolved('easy'), null);
  assert.deepEqual([starsFor(0, 0), starsFor(1, 0), starsFor(1, 1), starsFor(9, 2)], [3, 2, 1, 1]);
});
