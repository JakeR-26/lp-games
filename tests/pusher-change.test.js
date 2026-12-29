import test from 'node:test';
import assert from 'node:assert/strict';
import { COINS } from '../pusher/change/change.js';
import { note, BACK, FRONT } from '../pusher/change/machine.js';
import { randomLook } from '../pusher/arcade/wardrobe.js';

test('a \u00a35 note gives \u00a35 of 2ps', () => assert.equal(COINS * 2, 500));
test('the change machine and its note draw for any character', () => {
  for (const svg of [BACK, FRONT, ...Array.from({ length: 50 }, () => note(randomLook()))]) assert.doesNotMatch(svg, /undefined|NaN|\[object/);
});
