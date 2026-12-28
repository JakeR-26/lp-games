// What has been solved, by country rather than level number, so the order can change without losing anything.
import { load, update, save } from '../../shared/store.js';
import { COUNTRIES } from '../../shared/countries.js';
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

// ---------- Streaks ----------
// { [difficulty]: { best, run, left } }: left is the countries still to come, the first being the one on screen, so
// closing the app in the middle loses nothing.
const STREAK = 'outline:streak';

function deal(random, last) {
  const deck = COUNTRIES.map(c => c.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  // Going round again, the same country never comes twice running.
  if (deck[0] === last) deck.push(deck.shift());
  return deck;
}
export const streakOf = difficulty => ({ best: 0, run: 0, left: [], ...load(STREAK, {})?.[difficulty] });
const saveStreak = (difficulty, streak) => { update(STREAK, {}, all => ({ ...all, [difficulty]: streak })); return streak; };

/** The country to show now. Deals a fresh shuffle of all of them when there is none left. */
export function streakCountry(difficulty, random = Math.random) {
  const streak = streakOf(difficulty);
  if (!streak.left.length) saveStreak(difficulty, { ...streak, left: deal(random) });
  return streakOf(difficulty).left[0];
}
export function streakRight(difficulty, random = Math.random) {
  const { best, run, left: [done, ...left] } = streakOf(difficulty);
  return saveStreak(difficulty, { best: Math.max(best, run + 1), run: run + 1, left: left.length ? left : deal(random, done) });
}
export const streakWrong = difficulty => saveStreak(difficulty, { best: streakOf(difficulty).best, run: 0, left: [] });

// ---------- Choices on the start page ----------
const DEFAULTS = { view: 'map', difficulty: 'easy', mode: 'levels' };
export const choices = () => ({ ...DEFAULTS, difficulty: load('outline:difficulty', 'easy'), ...load('outline:choices', {}) });
export const choose = change => save('outline:choices', { ...choices(), ...change });
