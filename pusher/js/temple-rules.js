// The Temple of Tickets board and what happens on it. No drawing and no physics, so it can be tried out on its own.

// The rules to change first.
export const JACKPOT = 500, CLIMB = 10;          // what the jackpot starts at, and how much every throw of the dice adds to it
export const PUSH = { roll: 8, twice: 20, gap: .6 };          // how many 2ps off the front in one push throw the dice, how many throw it again, and the longest wait between two of them, in seconds
export const SKULLS = 4, GOBLETS = 3;            // skulls that open the temple wheel, and goblets on it that win the jackpot
export const RAIN = 16, SHOWER = 40;             // coins that rain down as the temple opens, and on the coin shower square
export const BOOST = 200;                        // what a pot booster adds to the jackpot

/** The trail, from the start in the bottom left corner, up and round clockwise. A number is that many tickets. */
export const TRAIL = ['start', 1, 2, 3, 'again', 1, 5, 'skull', 2, 3, 1, 25, 'shower', 3, 'skull', 1, 2, 'double', 5, 'pot', 3, 'skull', 2, 1, 25, 3, 'spin', 2];
export const AGAIN = 3;                          // how many free rolls the square gives
/** The temple wheel, clockwise from the top. */
export const WHEEL = ['goblet', 25, 'snake', 50, 25, 'goblet', 50, 'snake', 25, 50];

/** Column and row of a square of the trail on the 8 by 8 ring, from the top left. */
export const cellOf = n => n < 7 ? [0, 7 - n] : n < 14 ? [n - 7, 0] : n < 21 ? [7, n - 14] : [28 - n, 7];

/** A fair dice. */
export const rollDice = (random = Math.random) => 1 + Math.floor(random() * 6);

/** Turn the temple wheel until a snake or the jackpot ends it, or only once. The tickets are kept either way, and goblets stay lit for the next time. */
function turnWheel(game, random, once) {
  const wheel = { once, spins: [], tickets: 0, won: 0, from: game.goblets };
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
 * Move the light. game has square, skulls, goblets, jackpot and double, and is changed. Returns what happened, for showing:
 * { roll, from, path (squares passed one by one), skull (it landed on one, so another is lit), kind, n, wheel (see turnWheel, or null), won }
 */
export function takeTurn(game, roll, random = Math.random) {
  const from = game.square, path = Array.from({ length: roll }, (_, k) => (from + k + 1) % TRAIL.length);
  const turn = { roll, from, path, skull: TRAIL[path.at(-1)] === 'skull', kind: null, n: 0, doubled: false, wheel: null, won: 0 };
  game.jackpot += CLIMB; game.square = path.at(-1);
  const on = TRAIL[game.square];
  if (typeof on === 'number') { turn.kind = 'tickets'; turn.doubled = game.double; turn.n = on * (game.double ? 2 : 1); game.double = false; }
  else turn.kind = on;
  if (on === 'double') game.double = true;
  if (turn.skull && ++game.skulls >= SKULLS) { game.skulls = 0; turn.wheel = turnWheel(game, random, false); }
  if (on === 'spin') turn.wheel = turnWheel(game, random, true);
  if (on === 'pot') game.jackpot += turn.n = BOOST;
  turn.won = turn.wheel?.won ?? 0;
  return turn;
}
