import test from 'node:test';
import assert from 'node:assert/strict';
import { person } from '../pusher/arcade/person.js';
import { SLOTS, TABS, addTickets, getLook, isOpen, randomLook, saveLook, tickets, unlock } from '../pusher/arcade/wardrobe.js';

import { PRIZES, prizeArt } from '../pusher/arcade/prizes.js';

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
    addTickets(SLOTS.top.find(x => x.id === 'hoodie').tickets + 20);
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
    assert.ok(list.filter(x => !x.tickets).length >= 1, slot);
    assert.ok(isOpen(slot, getLook()[slot]), slot);
  }
});

test('every prize has its own picture, name and price, and is bought once', () => {
  const kept = new Map();
  globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  try {
    const art = PRIZES.map(prizeArt);
    for (const svg of art) assert.doesNotMatch(svg, /undefined|NaN/);
    assert.equal(new Set(art).size, PRIZES.length);
    assert.equal(new Set(PRIZES.map(p => p.name)).size, PRIZES.length);
    const cost = PRIZES.reduce((n, p) => n + p.tickets, 0);
    addTickets(cost);
    for (const p of PRIZES) { assert.ok(!isOpen(p.slot, p.id), p.name); assert.ok(unlock(p.slot, p.id)); assert.ok(isOpen(p.slot, p.id)); }
    assert.equal(tickets(), 0);
  } finally { delete globalThis.localStorage; }
});
test('a character saved before there were hats keeps its look and what it owned', () => {
  const old = { tickets: 7, owned: ['top:hoodie'], look: { skin: 'tan', hair: 'bob', hairColour: 'pink', eyes: 'happy', mouth: 'grin', extra: 'none', glasses: 'round', top: 'hoodie', topColour: 'red', bottoms: 'skirt', bottomsColour: 'black' } };
  globalThis.localStorage = { getItem: () => JSON.stringify(old), setItem() {} };
  try {
    const now = getLook();
    for (const [slot, id] of Object.entries(old.look)) assert.equal(now[slot], id);
    assert.equal(now.hat, 'none');
    assert.match(person(now), /^<svg/);
  } finally { delete globalThis.localStorage; }
});

test('BP and LP can only sit together once both have been won', () => {
  const kept = new Map();
  globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  try {
    addTickets(1e6);
    assert.ok(!PRIZES.some(p => p.id === 'bplp'));
    assert.equal(unlock('pal', 'bplp'), false);
    unlock('pal', 'bp');
    assert.equal(isOpen('pal', 'bplp'), false);
    unlock('pal', 'lp');
    assert.equal(isOpen('pal', 'bplp'), true);
    saveLook({ ...getLook(), pal: 'bplp' });
    assert.equal(getLook().pal, 'bplp');
  } finally { delete globalThis.localStorage; }
});
