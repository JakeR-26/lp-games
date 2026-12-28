// The three difficulties and the order countries come in. Every country is in every difficulty. No DOM here.
import { COUNTRIES } from '../../shared/countries.js';

// What the map gives away. fill: how much of the map the country takes up. borders: whether other land is drawn.
// others: keep zooming out until at least this many other countries can be seen.
export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy', about: 'Zoomed out, with the borders around it', borders: true, fill: 0.36, others: 3 },
  { id: 'medium', name: 'Medium', about: 'Zoomed in, with the borders around it', borders: true, fill: 0.74, others: 0 },
  { id: 'hard', name: 'Hard', about: 'Just the outline, zoomed in', borders: false, fill: 0.9, others: 0 },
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
