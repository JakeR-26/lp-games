// The Temple of Tickets board and what happens on it. No drawing and no physics, so it can be tried out on its own.

// The rules to change first.
export const JACKPOT = 500;                      // what the jackpot starts at
/**
 * Different ways to play, to choose between. push: how many 2ps off the front in one push throw the dice, and how many throw it again. climb: how much every throw adds to the jackpot. boost: what a pot booster adds.
 * tense: it shows what to hope for, and builds up to it.
 */
export const VERSIONS = {
  now: { push: [8, 20], climb: 10, boost: 200, tense: false },
  tense: { push: [8, 20], climb: 10, boost: 200, tense: true },
  quick: { push: [6, 15], climb: 5, boost: 100, tense: true },
};
export const rulesOf = game => VERSIONS[game.version] ?? VERSIONS.now;
export const PUSH_GAP = .6;                      // the longest wait between two 2ps of one push, in seconds
export const SKULLS = 4;                         // skulls that open the temple
export const GOBLETS = 3;                        // goblets on the temple wheel that win the jackpot
export const RAIN = 16, SHOWER = 40;             // coins that rain down as the temple opens, and on the coin shower square

/** The trail, from the start in the bottom left corner, up and round clockwise. A number is that many tickets. */
export const TRAIL = ['start', 1, 2, 3, 'again', 1, 5, 'skull', 2, 3, 1, 25, 'shower', 3, 'skull', 1, 2, 'double', 5, 'pot', 3, 'skull', 2, 1, 25, 3, 'spin', 2];
export const AGAIN = 3;                          // how many free rolls the square gives
/** The temple wheel, clockwise from the top. */
export const WHEEL = ['goblet', 25, 'snake', 50, 25, 'goblet', 50, 'snake', 25, 50];

/** Column and row of a square of the trail on the 8 by 8 ring, from the top left. */
export const cellOf = n => n < 7 ? [0, 7 - n] : n < 14 ? [n - 7, 0] : n < 21 ? [7, n - 14] : [28 - n, 7];

/** A fair dice. */
export const rollDice = (random = Math.random) => 1 + Math.floor(random() * 6);
/** What there is to hope for from here: the nearest skull in reach, or else the best square. Returns { roll, on }. */
export function hopeFrom(square) {
  for (const want of ['skull', 25, 'spin', 'pot', 'shower', 'again']) for (let k = 1; k <= 6; k++) if (TRAIL[(square + k) % TRAIL.length] === want) return { roll: k, on: want };
  return null;
}

/** Turn the temple wheel until a snake or the jackpot ends it, or only once. The tickets are kept either way, and goblets stay lit for the next time. */
function turnWheel(game, random, once) {
  const wheel = { once, spins: [], tickets: 0, won: 0 };
  do {
    const at = Math.floor(random() * WHEEL.length), on = WHEEL[at];
    wheel.spins.push(at);
    if (on === 'snake') return wheel;
    if (on !== 'goblet') { wheel.tickets += on; continue; }
    if (++game.goblets < GOBLETS) continue;
    wheel.won = game.jackpot; game.jackpot = JACKPOT; game.goblets = 0;
    return wheel;
  } while (!once);
  return wheel;
}

/**
 * Move the light. game has version, square, skulls, goblets, jackpot and double, and is changed. Returns what happened, for showing:
 * { roll, from, path (squares passed one by one), skull (it landed on one, so another is lit), kind, n, wheel (see turnWheel, or null), won }
 */
export function takeTurn(game, roll, random = Math.random) {
  const { climb, boost } = rulesOf(game), from = game.square, path = Array.from({ length: roll }, (_, k) => (from + k + 1) % TRAIL.length), on = TRAIL[path.at(-1)];
  const turn = { roll, from, path, skull: on === 'skull', kind: null, n: 0, doubled: false, wheel: null, won: 0 };
  game.jackpot += climb; game.square = path.at(-1);
  if (typeof on === 'number') { turn.kind = 'tickets'; turn.doubled = game.double; turn.n = on * (game.double ? 2 : 1); game.double = false; }
  else turn.kind = on;
  if (on === 'double') game.double = true;
  if (on === 'pot') game.jackpot += turn.n = boost;
  if (on === 'spin') turn.wheel = turnWheel(game, random, true);
  if (turn.skull && ++game.skulls >= SKULLS) { game.skulls = 0; turn.wheel = turnWheel(game, random, false); }
  turn.won = turn.wheel?.won ?? 0;
  return turn;
}
