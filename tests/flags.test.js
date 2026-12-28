import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COUNTRIES } from '../shared/countries.js';
import { familyOf, families, matchMask, share, W, H } from '../flags/js/match.js';
import { createRound, between } from '../flags/js/round.js';
import { PLACES } from '../flags/js/places.js';

const read = f => JSON.parse(readFileSync(new URL(`../flags/data/${f}`, import.meta.url)));
const ids = COUNTRIES.map(c => c.id).sort();
const hex = s => familyOf(...[0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)));

test('every country has a flag and a place on the map', () => {
  assert.deepEqual(Object.keys(read('flags.json')).sort(), ids);
  assert.deepEqual(Object.keys(PLACES).sort(), ids);
});
test('flags contain nothing that could load or run', () => {
  for (const [id, svg] of Object.entries(read('flags.json'))) assert.ok(/^<svg width="640" height="480" /.test(svg) && !/<script|<foreignObject|\son\w+=|href="(?!#)/i.test(svg), id);
});
test('every pack asks for every country once, with sensible clues', () => {
  const packs = read('levels.json');
  assert.equal(new Set(packs.map(p => p.id)).size, packs.length);
  for (const p of packs) {
    assert.deepEqual(p.levels.map(l => l[0]).sort(), ids, p.id);
    for (const l of p.levels) assert.ok(l.length === (p.id === 'start' ? 4 : 1) && new Set(l).size === l.length && l.every(id => ids.includes(id)), l.join());
  }
});
test('shades of a colour match, different colours do not', () => {
  assert.equal(hex('ce1126'), hex('8d1b3d'));      // red and maroon
  assert.equal(hex('002654'), hex('0057b8'));      // dark blues
  assert.equal(hex('01411c'), hex('1eb53a'));      // greens
  assert.equal(hex('f4f5f8'), hex('ffffff'));
  const all = ['ffffff', '000000', 'ce1126', 'ff8200', 'fcd116', '009246', '74acdf', '002654'].map(hex);
  assert.equal(new Set(all).size, all.length);
});
const stripes = (...cols) => families(Uint8Array.from({ length: W * H * 4 }, (_, i) => {
  const c = cols[Math.floor((i >> 2) % W / (W / cols.length))];
  return i % 4 === 3 ? 255 : parseInt(c.slice(i % 4 * 2, i % 4 * 2 + 2), 16);
}));
test('France shows two thirds of Italy: the white and red stripes', () => {
  const france = stripes('002654', 'ffffff', 'ce1126'), italy = stripes('009246', 'ffffff', 'ce2b37'), mask = matchMask(france, italy);
  assert.ok(Math.abs(share(mask, italy) - 2 / 3) < .01);
  assert.deepEqual([80, 240, 400].map(x => mask[100 * W + x]), [0, 1, 1]);
});
test('a round counts guesses, and ends when solved or out of guesses', () => {
  const r = createRound({ answer: 'IT', limit: 3 });
  assert.deepEqual([r.guess('FR'), r.guess('FR'), r.left, r.over], ['wrong', null, 2, false]);
  assert.deepEqual([r.guess('IT'), r.won, r.over, r.guess('DE')], ['right', true, true, null]);
  const lost = createRound({ answer: 'IT', limit: 2, clues: ['IE'] });
  assert.deepEqual([lost.guess('IE'), lost.guess('FR'), lost.guess('DE'), lost.won, lost.over], [null, 'wrong', 'wrong', false, true]);
});
test('a country with the same design costs nothing, and rounds can be carried on', () => {
  const rules = { answer: 'ID', limit: 2, isTwin: id => id === 'MC' }, r = createRound(rules);
  assert.deepEqual([r.guess('FR'), r.guess('MC'), r.left], ['wrong', 'twin', 1]);
  const again = createRound({ ...rules, guesses: r.save() });
  assert.deepEqual([again.made, again.free, again.isUsed('MC')], [['FR'], ['MC'], true]);
});
test('distances and directions', () => {
  const near = (a, b, km, way) => { const d = between(a, b); assert.ok(Math.abs(d.km - km) < km * .1 && d.way === way, `${a} ${b} ${JSON.stringify(d)}`); };
  near('FR', 'IT', 900, 'south-east');
  near('GB', 'US', 6900, 'west');
  near('NZ', 'CL', 9400, 'east');                  // across the Pacific, not round the world
  near('FJ', 'WS', 1150, 'north-east');          // over the date line
});
