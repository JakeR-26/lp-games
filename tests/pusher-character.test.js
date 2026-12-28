import test from 'node:test';
import assert from 'node:assert/strict';
import { person } from '../pusher/arcade/person.js';
import { SLOTS, TABS, getLook, randomLook } from '../pusher/arcade/wardrobe.js';

test('every choice draws, and looks different from the others in its slot', () => {
  const base = { ...getLook(), hair: 'short', top: 'tee', bottoms: 'trousers' };
  for (const [slot, list] of Object.entries(SLOTS)) {
    const drawn = list.map(x => person({ ...base, [slot]: x.id }));
    for (const svg of drawn) assert.doesNotMatch(svg, /undefined|NaN/);
    assert.equal(new Set(drawn).size, list.length, slot);
  }
});
test('every slot can be changed from one tab', () => {
  assert.deepEqual(TABS.flatMap(t => t.groups.map(g => g.slot)).sort(), Object.keys(SLOTS).sort());
});
test('a surprise is always something that can be chosen', () => {
  for (let i = 0; i < 200; i++) for (const [slot, id] of Object.entries(randomLook())) assert.ok(SLOTS[slot].some(x => x.id === id));
});
