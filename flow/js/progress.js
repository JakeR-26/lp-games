// Join the Dots progress. Level indexes count from 0 (the address bar counts from 1).
//
// Stored as { v: 1, last: 'packId', p: { packId: '95009900...' } }: two characters per level, fewest moves then the
// number of colours, each one digit in base 62; '00' is unsolved. 2000 solved levels take about 4 KB.
import { load, save } from '../../shared/store.js';

const KEY = 'flow:progress', VERSION = 1;
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const digit = n => DIGITS[Math.max(1, Math.min(61, Math.round(n) || 1))];

// Read afresh each time, so another tab or a restored backup is picked up. Anything unreadable counts as unsolved.
function read() {
  const d = load(KEY, null), packs = new Map();
  if (!d || typeof d !== 'object') return { last: null, packs };
  if (d.p && typeof d.p === 'object') {
    for (const [id, s] of Object.entries(d.p)) if (typeof s === 'string') packs.set(id, s);
  }
  return { last: typeof d.last === 'string' ? d.last : null, packs };
}
const write = d => save(KEY, { v: VERSION, last: d.last, p: Object.fromEntries(d.packs) });

function at(s, i) {
  const moves = DIGITS.indexOf(s[i * 2] || '0'), best = DIGITS.indexOf(s[i * 2 + 1] || '0');
  return moves > 0 && best > 0 ? { moves, best, perfect: moves <= best } : null;
}
const parse = s => Array.from({ length: Math.ceil(s.length / 2) }, (_, i) => at(s, i));

function tally(s, count = Infinity) {
  let done = 0, perfect = 0, next = -1;
  const list = parse(s);
  list.length = Math.min(list.length, count);
  list.forEach((r, i) => { if (r) { done++; if (r.perfect) perfect++; } else if (next < 0) next = i; });
  if (next < 0 && list.length < count) next = list.length;
  return { done, perfect, next };
}

/** { moves, best, perfect } for the best solve so far, or null. best is the number of colours. */
export const getBest = (packId, index) => at(read().packs.get(packId) || '', index);

/** Every level of a pack at once, as getBest() would give them. Shorter than the pack when the end is unsolved. */
export const packResults = packId => parse(read().packs.get(packId) || '');

/** Keeps the better of this solve and the saved one. True if this one was kept. */
export function recordWin(packId, index, { moves, best }) {
  const d = read(), s = d.packs.get(packId) || '', old = at(s, index);
  const better = !old || moves < old.moves;
  d.last = packId;
  if (better) {
    const full = s.padEnd(index * 2 + 2, '0');
    d.packs.set(packId, full.slice(0, index * 2) + digit(moves) + digit(best) + full.slice(index * 2 + 2));
  }
  write(d);
  return better;
}

export function packDone(packId) {
  const { done, perfect } = tally(read().packs.get(packId) || '');
  return { done, perfect };
}

/** Index of the first unsolved level, or -1 when the whole pack is solved. */
export const nextUnsolved = (packId, count) => tally(read().packs.get(packId) || '', count).next;

/** The pack last opened to play, or null. */
export const lastPack = () => read().last;
export function setLastPack(packId) {
  const d = read();
  if (d.last !== packId) { d.last = packId; write(d); }
}

/** Totals for a list of packs with a single read: Map(id -> { done, perfect, next }). */
export function summary(packs) {
  const d = read();
  return new Map(packs.map(p => [p.id, tally(d.packs.get(p.id) || '', p.count)]));
}
