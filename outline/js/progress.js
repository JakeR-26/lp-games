// What has been solved, by country rather than level number, so the order can change without losing anything.
import { load, update, save } from '../../shared/store.js';
import { orderOf } from './levels.js';

const KEY = 'outline:progress';
/** { [country code]: 1..3 stars } */
export const solvedIn = difficulty => load(KEY, {})?.[difficulty] ?? {};
export const recordWin = (difficulty, id, stars) => update(KEY, {}, all => {
  const mine = all?.[difficulty] ?? {};
  return { ...all, [difficulty]: { ...mine, [id]: Math.max(stars, mine[id] ?? 0) } };
});
/** The first level after this one that is not solved yet, going round to the start. Null when all are done. */
export function nextUnsolved(difficulty, after = 0) {
  const order = orderOf(difficulty), done = solvedIn(difficulty);
  for (let i = 0; i < order.length; i++) {
    const at = (after + i) % order.length;
    if (!done[order[at]]) return at + 1;
  }
  return null;
}
export const starsFor = (wrong, hints) => Math.max(1, 3 - wrong - hints);

export const lastDifficulty = () => load('outline:difficulty', 'easy');
export const rememberDifficulty = id => save('outline:difficulty', id);
