import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COUNTRIES } from '../shared/countries.js';
import { DIFFICULTIES, orderOf } from '../outline/js/levels.js';
import { drawCountry, measure, openWorld, thumbnail } from '../outline/js/map.js';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
import { between, facing, inSight, pieceOf, radiusFor, trace } from '../outline/js/sphere.js';
const { nextUnsolved, recordWin, solvedIn, starsFor, streakCountry, streakOf, streakRight, streakWrong } = await import('../outline/js/progress.js');
const { levelMode, streakMode } = await import('../outline/js/modes.js');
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
    // Easy and medium show other land, and a close-up when the country itself is a dot.
    if (d.borders) { assert.ok(pic.land, `${what} has land around it`); assert.ok(pic.share < (['RU', 'CA'].includes(id) ? 0.91 : 0.7), what); }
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

test('a streak counts up, keeps the longest, and starts again after a wrong answer', () => {
  store.clear();
  const first = streakCountry('hard');
  assert.equal(streakCountry('hard'), first, 'the same country is still there after a reload');
  assert.equal(streakRight('hard').run, 1);
  streakCountry('hard');
  assert.equal(streakRight('hard').run, 2);
  assert.deepEqual(streakWrong('hard'), { best: 2, run: 0, left: [] });
  streakCountry('hard');
  assert.equal(streakRight('hard').best, 2);
  assert.equal(streakOf('easy').best, 0, 'each difficulty has its own');
});

test('a streak shows every country before going round again, and never the same one twice running', () => {
  store.clear();
  const seen = [];
  for (let i = 0; i < 197 * 3; i++) { seen.push(streakCountry('easy')); streakRight('easy'); }
  for (const lap of [0, 1, 2]) assert.equal(new Set(seen.slice(lap * 197, lap * 197 + 197)).size, 197);
  assert.ok(seen.every((id, i) => id !== seen[i + 1]));
  assert.equal(streakOf('easy').run, 591);
});

test('the globe is a true ball, and fits every country at every difficulty', () => {
  const piece = pieceOf([[0, 0, 10, 0, 10, 10, 0, 10]], 1);
  assert.ok(inSight(piece, facing(5, 5), 0.1));
  assert.ok(!inSight(piece, facing(185, -5), Math.PI / 2));
  assert.ok(Math.abs(between(0, 0, 90, 0) - Math.PI / 2) < 1e-9);
  for (const { id, name } of COUNTRIES) for (const d of DIFFICULTIES) {
    const size = measure(world, id), R = radiusFor(size, d.globe, 390, 420), side = facing(size.lon, size.lat);
    assert.ok(R >= 0.46 * 390 && Number.isFinite(R), `${name}, ${d.id}`);
    const box = [0, 0], pen = { moveTo: (x, y) => { box[0] = Math.max(box[0], Math.abs(x)); box[1] = Math.max(box[1], Math.abs(y)); }, closePath() {} };
    pen.lineTo = pen.moveTo;
    const { main, pieces } = world.place(id);
    pieces.slice(0, main).forEach(p => trace(pen, pieceOf(p, 5), side, 0, 0, R));
    assert.ok(box[0] <= 195 && box[1] <= 210, `${name}, ${d.id}: ${box}`);
  }
});

test('zooming goes closer to the country, but never further out than the difficulty shows', () => {
  for (const d of DIFFICULTIES) for (const id of ['IT', 'RU', 'SG', 'KI']) {
    const at = zoom => drawCountry(world, id, d, 390, 480, 60, zoom);
    const start = at(1), most = start.closest;
    assert.ok(most >= 1, `${id} ${d.id}`);
    assert.equal(at(0.3).share, start.share);
    assert.ok(Math.abs(at(1.2).share - start.share * 1.2) < 1e-9);
    assert.ok(Math.abs(at(1e6).share - 1.6) < 1e-9);
  }
});

test('easy always shows a whole region, so a small country is not lost in a blank map', () => {
  for (const { id, name } of COUNTRIES) {
    const pic = drawCountry(world, id, DIFFICULTIES[0], 390, 480, 60);
    const { width, height } = measure(world, id);
    if (Math.max(width, height) > 1000) continue;      // measured flat and straight on, small countries are the same size
    const across = Math.max(width / 390, height / 420) / pic.share * 390;
    assert.ok(across > 4300, `${name}: ${Math.round(across)} km`);
  }
});

test('the map is an ordinary flat one: north is up, wherever it is centred', () => {
  // The border between Canada and the United States runs along 49 degrees north, so it is level on every picture.
  for (const id of ['US', 'CA', 'MX', 'IS']) {
    const { land, target } = drawCountry(world, id, { ...DIFFICULTIES[0], fill: 0.05, across: 9000 }, 1000, 1000);
    const longest = `${land}${target}`.split('M').flatMap(ring => {
      const points = ring.replace(/[Zh].*/, '').split('L').map(p => p.split(' ').map(Number));
      return points.slice(1).map((p, i) => Math.abs(p[1] - points[i][1]) < 0.3 ? Math.abs(p[0] - points[i][0]) : 0);
    });
    assert.ok(Math.max(...longest) > 40, id);
  }
});

test('medium is easy without the hint button, and hard has none either', () => {
  const [easy, medium, hard] = DIFFICULTIES;
  for (const { id } of COUNTRIES) assert.equal(drawCountry(world, id, medium, 390, 480, 60).target, drawCountry(world, id, easy, 390, 480, 60).target);
  assert.deepEqual(medium.globe, easy.globe);
  assert.deepEqual([easy, medium, hard].map(d => levelMode(d, 1).hint), ['words', null, null]);
  assert.deepEqual([easy, medium, hard].map(d => streakMode(d).hint), ['flag', null, null]);
});
