import test from 'node:test';
import assert from 'node:assert/strict';
import { COINS, STOCK, allowed } from '../pusher/change/change.js';
import { BACK, FRONT, pound } from '../pusher/change/machine.js';

test('a \u00a31 coin gives \u00a31 of 2ps', () => assert.equal(COINS * 2, 100));
test('three \u00a31 coins, then no more until the balance is under \u00a31', () => {
  assert.equal(allowed(100), STOCK);          // a new player
  assert.equal(allowed(150, 0), 0);
  assert.equal(allowed(COINS, 0), 0);         // exactly \u00a31 is not under it
  assert.equal(allowed(COINS - 1, 0), STOCK);
  assert.equal(allowed(60, 2), 2);            // left part way: the rest are still there
});
test('the change machine draws', () => {
  for (const svg of [BACK, FRONT, pound]) assert.doesNotMatch(svg, /undefined|NaN|\[object/);
});
