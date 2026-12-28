// Saved progress. One character per level: 0 not solved, 1 to 6 the fewest guesses it took, x played but not solved.
// Stored as { v: 1, last: 'tour', p: { tour: '03x1...' }, now: { 'tour/12': ['FR', 'DE'] } }.
import { load, save } from '../../shared/store.js';

const KEY = 'flags:progress';
function read() {
  const d = load(KEY, null), ok = d && typeof d === 'object';
  return { v: 1, last: ok && typeof d.last === 'string' ? d.last : null, p: { ...(ok && d.p) }, now: { ...(ok && d.now) } };
}
const line = (d, pack) => typeof d.p[pack] === 'string' ? d.p[pack] : '';

/** { solved: 0 to 6, missed } for a level. n counts from 1. */
export function resultOf(pack, n, d = read()) {
  const c = line(d, pack)[n - 1] || '0';
  return { solved: Number(c) || 0, missed: c === 'x' };
}
export function results(pack, count) {
  const d = read();
  return Array.from({ length: count }, (_, i) => resultOf(pack, i + 1, d));
}
export const lastPack = () => read().last;

/** guesses: how many it took, or 0 when it was not solved. The best result is kept. */
export function record(pack, n, guesses) {
  const d = read(), old = resultOf(pack, n, d), s = line(d, pack).padEnd(n, '0');
  const best = guesses && old.solved ? Math.min(guesses, old.solved) : guesses || old.solved;
  d.p[pack] = s.slice(0, n - 1) + (best || 'x') + s.slice(n);
  d.last = pack;
  delete d.now[`${pack}/${n}`];
  save(KEY, d);
}

/** Guesses made so far, so that leaving a level halfway loses nothing. */
export function unfinished(pack, n) {
  const list = read().now[`${pack}/${n}`];
  return Array.isArray(list) ? list.filter(id => typeof id === 'string') : [];
}
export function keepUnfinished(pack, n, guesses) {
  const d = read();
  d.last = pack;
  d.now[`${pack}/${n}`] = guesses;
  save(KEY, d);
}
