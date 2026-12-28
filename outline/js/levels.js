// The three difficulties and the order countries come in. Every country is in every difficulty. No DOM here.
import { COUNTRIES } from '../../shared/countries.js';

// What the map gives away. borders: whether other land is drawn. fill: how much of the map the country takes up.
// others: keep zooming out until at least this many other countries can be seen.
// across: the least the map shows from side to side, in km, so a small country still has its whole region around it.
// globe: the same for the globe, with the smallest and largest it may be, as its radius over the shorter side of the space.
// hints: whether there is a hint button. Easy and medium share one view, so the hints are all that sets them apart.
const WIDE = { borders: true, fill: 0.24, others: 6, across: 4500, globe: { fill: 0.36, min: 0.47, max: 0.47 } };
export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy', about: 'Zoomed out, with hints', hints: true, ...WIDE },
  { id: 'medium', name: 'Medium', about: 'Zoomed out, no hints', hints: false, ...WIDE },
  { id: 'hard', name: 'Hard', about: 'Just the outline, zoomed in, no hints', hints: false, borders: false, fill: 0.9, others: 0, globe: { fill: 0.84, min: 0.47, max: Infinity } },
];
export const difficulty = id => DIFFICULTIES.find(d => d.id === id) ?? null;

// Best-known countries first, mixed up differently for each difficulty so one is no crib for another.
function shuffled(list, seed) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    const j = Math.floor(seed / 2 ** 32 * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const orders = Object.fromEntries(DIFFICULTIES.map((d, k) => [d.id,
  [1, 2, 3, 4, 5].flatMap(fame => shuffled(COUNTRIES.filter(c => c.fame === fame), 7919 * (k + 1) + fame)).map(c => c.id)]));

/** Country codes in level order: level 1 is the first. */
export const orderOf = difficultyId => orders[difficultyId];
