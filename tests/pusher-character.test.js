import test from 'node:test';
import assert from 'node:assert/strict';
import { person } from '../pusher/arcade/person.js';
import { SLOTS, TABS, addTickets, getLook, isOpen, randomLook, saveLook, tickets, unlock } from '../pusher/arcade/wardrobe.js';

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
  for (let i = 0; i < 200; i++) for (const [slot, id] of Object.entries(randomLook())) assert.ok(isOpen(slot, id));
});

test('ticket items stay locked until paid for, once', () => {
  const kept = new Map();
  globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  try {
    assert.equal(tickets(), 0);
    assert.equal(unlock('top', 'hoodie'), false);
    saveLook({ ...getLook(), top: 'hoodie' });
    assert.notEqual(getLook().top, 'hoodie');
    addTickets(100);
    assert.equal(unlock('top', 'hoodie'), true);
    assert.equal(unlock('top', 'hoodie'), true);
    assert.equal(tickets(), 20);
    assert.equal(unlock('top', 'coin'), false);
    assert.equal(tickets(), 20);
    saveLook({ ...getLook(), top: 'hoodie' });
    assert.equal(getLook().top, 'hoodie');
  } finally { delete globalThis.localStorage; }
});
test('the first look and every slot need no tickets', () => {
  for (const [slot, list] of Object.entries(SLOTS)) {
    assert.ok(list.filter(x => !x.tickets).length >= 2, slot);
    assert.ok(isOpen(slot, getLook()[slot]), slot);
  }
});
