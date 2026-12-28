// The rules of one round, with no DOM: guesses made, guesses left, and how far away each one was.
import { PLACES } from './places.js';

const rad = d => d * Math.PI / 180;
const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** From one country to another: { km, angle, way }. angle is clockwise from north, as it looks on a wall map. */
export function between(from, to) {
  const [lat1, lon1] = PLACES[from], [lat2, lon2] = PLACES[to], dLat = rad(lat2 - lat1);
  const dLon = rad((lon2 - lon1 + 540) % 360 - 180);      // the short way round
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
  const stretch = lat => Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2));
  const angle = (Math.atan2(dLon, stretch(lat2) - stretch(lat1)) * 180 / Math.PI + 360) % 360;
  return { km: km < 100 ? Math.round(km) : Math.round(km / 10) * 10, angle: Math.round(angle), way: WAYS[Math.round(angle / 45) % 8] };
}

/**
 * answer: country id. limit: guesses allowed. clues: countries matched before the first guess.
 * isTwin(id): true for a country with the same flag design as the answer; guessing it costs nothing.
 * guesses: earlier guesses, to carry on with a round.
 */
export function createRound({ answer, limit, clues = [], isTwin = () => false, guesses = [] }) {
  const made = [], free = [];
  const round = {
    answer, limit, clues, made, free,
    get left() { return limit - made.length; },
    get won() { return made.at(-1) === answer; },
    get over() { return round.won || made.length >= limit; },
    isUsed: id => made.includes(id) || free.includes(id) || clues.includes(id),
    /** 'right', 'wrong', 'twin', or null when the guess does not count. */
    guess(id) {
      if (round.over || round.isUsed(id)) return null;
      if (id !== answer && isTwin(id)) { free.push(id); return 'twin'; }
      made.push(id);
      return id === answer ? 'right' : 'wrong';
    },
    /** Every guess in a form that can be saved and passed back in as `guesses`. */
    save: () => [...free, ...made],
  };
  guesses.forEach(round.guess);
  return round;
}
