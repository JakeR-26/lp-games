// The board of the Snakes and Ladders machine and what happens on it. No drawing and no physics, so it can be tried out on its own.

// The rules to change first.
export const JACKPOT = 850;                      // what the jackpot starts at
export const WEIGHT = { from: 89, snake: 2 };    // from this square on, a throw that lands on a snake is this many times as likely as any other
export const PUSH = { roll: 8, twice: 20, gap: .6 };          // how many 2ps off the front in one push throw the dice, how many throw it again, and the longest wait between two of them, in seconds
export const SHOWER = 40;                        // coins in a coin shower square

/**
 * The boards. The machine starts on the first and moves to the next each time the jackpot is won. They pay alike: check with tools/arcade/boards.js.
 * jumps: where each ladder and snake takes you: up for a ladder, down for a snake. The rest say what is on each square, and how much of it.
 * plain: the two colours of the squares with nothing on them.
 */
const LAYOUTS = [{
  plain: ['#1c8a55', '#26a768'],
  jumps: { 8: 27, 9: 51, 39: 79, 63: 97, 70: 89, 37: 3, 60: 40, 76: 15, 95: 48, 98: 44 },
  tickets: { 2: 2, 5: 3, 7: 3, 11: 3, 14: 4, 17: 5, 20: 4, 22: 3, 23: 6, 28: 5, 30: 4, 32: 8, 33: 5, 43: 6, 45: 9, 46: 6, 49: 4, 54: 13, 55: 6, 57: 8,
    58: 5, 61: 8, 68: 10, 69: 6, 71: 8, 73: 8, 75: 13, 77: 8, 80: 6, 83: 10, 85: 20, 87: 8, 90: 8, 91: 10, 92: 13, 94: 6, 99: 30 },
  jackpot: { 10: 50, 19: 50, 36: 100, 42: 100, 64: 100, 74: 100, 82: 100, 88: 200, 96: 200 },      // not written on the square: it only says pot booster
  again: { 4: 1, 25: 1, 38: 1, 66: 1, 81: 1 },   // another roll straight away
  shower: { 6: 1, 34: 1, 72: 1, 84: 1 },         // more 2ps rain onto the pile
  double: { 16: 1, 21: 1, 52: 1, 93: 1 },        // the next tickets won on a square count twice
  bundle: { 13: 1, 47: 1, 67: 1 },               // a ticket bundle drops onto the pile, to push off
}, {
  plain: ['#23508f', '#2f66ad'],
  jumps: { 8: 84, 16: 6, 26: 44, 33: 11, 49: 75, 60: 2, 69: 88, 80: 81, 91: 70, 98: 3 },
  tickets: { 5: 2, 7: 3, 9: 3, 12: 3, 13: 4, 14: 5, 15: 4, 17: 3, 20: 6, 21: 5, 24: 4, 28: 8, 30: 5, 32: 6, 35: 9, 40: 6,
    42: 4, 43: 13, 47: 6, 52: 8, 54: 5, 56: 8, 57: 10, 59: 6, 62: 8, 68: 8, 71: 13, 74: 8, 76: 6, 79: 10, 85: 20, 87: 8, 89: 8, 92: 10, 93: 13, 95: 6, 99: 30 },
  jackpot: { 4: 50, 10: 50, 31: 100, 34: 100, 37: 100, 41: 100, 64: 100, 72: 200, 97: 200 },
  again: { 22: 1, 29: 1, 66: 1, 82: 1, 94: 1 },
  shower: { 25: 1, 51: 1, 67: 1, 77: 1 },
  double: { 39: 1, 50: 1, 61: 1, 86: 1 },
  bundle: { 19: 1, 48: 1, 73: 1 },
}, {
  plain: ['#6b3585', '#8247a0'],
  jumps: { 3: 42, 8: 28, 26: 7, 40: 81, 44: 77, 55: 86, 56: 25, 73: 34, 92: 32, 98: 58 },
  tickets: { 4: 2, 12: 3, 15: 3, 17: 3, 19: 4, 21: 5, 24: 4, 27: 3, 29: 6, 30: 5, 33: 4, 37: 8, 38: 5, 45: 6, 48: 9, 50: 6,
    51: 4, 53: 13, 59: 6, 62: 8, 64: 5, 65: 8, 67: 10, 68: 6, 69: 8, 70: 8, 76: 13, 78: 8, 79: 6, 82: 10, 84: 20, 85: 8, 88: 8, 90: 10, 93: 13, 95: 6, 99: 30 },
  jackpot: { 5: 50, 9: 50, 20: 100, 31: 100, 46: 100, 61: 100, 71: 100, 74: 200, 97: 200 },
  again: { 2: 1, 11: 1, 14: 1, 72: 1, 96: 1 },
  shower: { 6: 1, 23: 1, 35: 1, 75: 1 },
  double: { 10: 1, 16: 1, 22: 1, 87: 1 },
  bundle: { 54: 1, 60: 1, 94: 1 },
}, {
  plain: ['#8f4326', '#ab5a34'],
  jumps: { 7: 14, 13: 88, 21: 60, 22: 3, 47: 75, 51: 9, 62: 82, 63: 38, 92: 52, 98: 35 },
  tickets: { 6: 2, 15: 3, 16: 3, 18: 3, 19: 4, 20: 5, 24: 4, 25: 3, 26: 6, 29: 5, 30: 4, 36: 8, 39: 5, 40: 6, 42: 9, 44: 6,
    45: 4, 46: 13, 49: 6, 53: 8, 56: 5, 57: 8, 59: 10, 61: 6, 64: 8, 65: 8, 66: 13, 70: 8, 71: 6, 73: 10, 74: 20, 76: 8, 83: 8, 85: 10, 86: 13, 93: 6, 99: 30 },
  jackpot: { 2: 50, 5: 50, 10: 100, 27: 100, 31: 100, 37: 100, 72: 100, 80: 200, 97: 200 },
  again: { 8: 1, 17: 1, 32: 1, 79: 1, 96: 1 },
  shower: { 11: 1, 23: 1, 34: 1, 87: 1 },
  double: { 4: 1, 55: 1, 81: 1, 84: 1 },
  bundle: { 67: 1, 78: 1, 95: 1 },
}];
/** Each board as { plain, jumps, squares }, where squares gives what is on each: { kind, n } or undefined. */
export const BOARDS = LAYOUTS.map(({ plain, jumps, ...kinds }) => {
  const squares = [];
  for (const [kind, on] of Object.entries(kinds)) for (const [at, n] of Object.entries(on)) squares[at] = { kind, n };
  return { plain, jumps, squares };
});
/** The board a game is on. */
export const boardOf = game => BOARDS[game.board] ?? BOARDS[0];

/** Column and row of a square, from the bottom left. The numbers go up in a zigzag. */
export function cellOf(n) {
  const row = Math.floor((n - 1) / 10), c = (n - 1) % 10;
  return [row % 2 ? 9 - c : c, row];
}

/** Throw the dice from this square. It is a fair one until the last snakes are in reach, and there it leans a little towards them. */
export function rollDice({ square, ...game }, random = Math.random, w = WEIGHT) {
  const { jumps } = boardOf(game);
  const p = [1, 2, 3, 4, 5, 6].map(r => square >= w.from && jumps[square + r] < square ? w.snake : 1);
  let u = random() * p.reduce((a, b) => a + b);
  for (let i = 0; i < 6; i++) if ((u -= p[i]) < 0) return i + 1;
  return 6;
}

/**
 * Move the light. game has square, jackpot, double and board, and is changed. Returns what happened, for showing:
 * { roll, from, path (squares passed one by one), jump (where a snake or ladder led, or 0), kind, n, won (the jackpot, or 0) }
 */
export function takeTurn(game, roll) {
  const from = game.square, path = [], { jumps, squares } = boardOf(game);
  for (let k = 1; k <= roll && from + k <= 100; k++) path.push(from + k);
  let at = path[path.length - 1];
  const jump = jumps[at] ?? 0;
  if (jump) at = jump;
  const turn = { roll, from, path, jump, kind: null, n: 0, won: 0, doubled: false };
  game.square = at;
  if (at === 100) { turn.won = game.jackpot; game.jackpot = JACKPOT; game.square = 1; game.double = false; game.board = ((game.board ?? 0) + 1) % BOARDS.length; return turn; }
  const here = squares[at];
  if (!here) return turn;
  turn.kind = here.kind; turn.n = here.n;
  if (here.kind === 'tickets' && game.double) { turn.n *= 2; turn.doubled = true; game.double = false; }
  if (here.kind === 'double') game.double = true;
  if (here.kind === 'jackpot') game.jackpot += here.n;
  return turn;
}
