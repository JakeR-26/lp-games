// The board of the Snakes and Ladders machine and what happens on it. No drawing and no physics, so it can be tried out on its own.

// The rules to change first.
export const JACKPOT = 1450;                     // what the jackpot starts at
export const BOOST = ['bonus', 'booster'];        // what a pot square is called, pot bonus or, on the trial page, pot booster
export const TRIAL_JACKPOT = 850;                // and on the trial page
export const WEIGHT = { from: 89, snake: 2 };    // on the trial page: from this square on, a throw that lands on a snake is this many times as likely as any other
export const SPOT = { r: 1.2, reach: 8, y: 18.8, seconds: 7 };   // the lit spot: its size, how far it slides each way, where on the top tray, and how long there and back takes
export const PUSH = { roll: 8, twice: 20, gap: .6 };          // on the trial page: how many 2ps off the front in one push throw the dice, how many throw it again, and the longest wait between two of them, in seconds
export const SHOWER = 40;                        // coins in a coin shower square

/** Where each ladder and snake takes you: up for a ladder, down for a snake. */
export const JUMPS = { 8: 27, 9: 51, 39: 79, 63: 97, 70: 89, 37: 3, 60: 40, 76: 15, 95: 48, 98: 44 };
const kinds = {
  tickets: { 2: 2, 5: 3, 7: 3, 11: 3, 14: 4, 17: 5, 20: 4, 22: 3, 23: 6, 28: 5, 30: 4, 32: 8, 33: 5, 43: 6, 45: 9, 46: 6, 49: 4, 54: 13, 55: 6, 57: 8,
    58: 5, 61: 8, 68: 10, 69: 6, 71: 8, 73: 8, 75: 13, 77: 8, 80: 6, 83: 10, 85: 20, 87: 8, 90: 8, 91: 10, 92: 13, 94: 6, 99: 30 },
  jackpot: { 10: 50, 19: 50, 36: 100, 64: 100, 82: 100, 88: 200, 96: 200 },
  again: { 4: 1, 25: 1, 38: 1, 66: 1, 81: 1 },   // another roll straight away
  shower: { 6: 1, 34: 1, 72: 1 },                // more 2ps rain onto the pile
  double: { 16: 1, 21: 1, 52: 1, 93: 1 },        // the next tickets won on a square count twice
  bundle: { 13: 1, 47: 1, 67: 1 },               // a ticket bundle drops onto the pile, to push off
};
/** What is on each square: { kind, n } or undefined. How much a jackpot square adds is not written on it: it only says pot bonus, or booster. */
export const SQUARES = [];
for (const [kind, on] of Object.entries(kinds)) for (const [at, n] of Object.entries(on)) SQUARES[at] = { kind, n };

/** Column and row of a square, from the bottom left. The numbers go up in a zigzag. */
export function cellOf(n) {
  const row = Math.floor((n - 1) / 10), c = (n - 1) % 10;
  return [row % 2 ? 9 - c : c, row];
}

/** Throw the dice from this square. It is a fair one until the last snakes are in reach, and there it leans a little towards them. */
export function rollDice(square, random = Math.random, w = WEIGHT) {
  const p = [1, 2, 3, 4, 5, 6].map(r => square >= w.from && JUMPS[square + r] < square ? w.snake : 1);
  let u = random() * p.reduce((a, b) => a + b);
  for (let i = 0; i < 6; i++) if ((u -= p[i]) < 0) return i + 1;
  return 6;
}

/**
 * Move the light. game has square, jackpot and double, and is changed. Returns what happened, for showing:
 * { roll, from, path (squares passed one by one), jump (where a snake or ladder led, or 0), kind, n, won (the jackpot, or 0) }
 * start is what the jackpot goes back to once it is won.
 */
export function takeTurn(game, roll, start = JACKPOT) {
  const from = game.square, path = [];
  for (let k = 1; k <= roll && from + k <= 100; k++) path.push(from + k);
  let at = path[path.length - 1];
  const jump = JUMPS[at] ?? 0;
  if (jump) at = jump;
  const turn = { roll, from, path, jump, kind: null, n: 0, won: 0, doubled: false };
  game.square = at;
  if (at === 100) { turn.won = game.jackpot; game.jackpot = start; game.square = 1; game.double = false; return turn; }
  const here = SQUARES[at];
  if (!here) return turn;
  turn.kind = here.kind; turn.n = here.n;
  if (here.kind === 'tickets' && game.double) { turn.n *= 2; turn.doubled = true; game.double = false; }
  if (here.kind === 'double') game.double = true;
  if (here.kind === 'jackpot') game.jackpot += here.n;
  return turn;
}

/** How far across the spot is at this time. It slows as it turns round. */
export const spotAt = time => SPOT.reach * Math.sin(time * 2 * Math.PI / SPOT.seconds);
