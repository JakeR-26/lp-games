// The board of the Snakes and Ladders machine and what happens on it. No drawing and no physics, so it can be tried out on its own.

// The rules to change first.
export const JACKPOT = 1200;                     // what the jackpot starts at
export const SPOT = { r: 1.35, reach: 7.5, y: 18.8, seconds: 7 };   // the lit spot: its size, how far it slides each way, where on the top tray, and how long there and back takes
export const SHOWER = 40;                        // coins in a coin shower square

/** Where each ladder and snake takes you: up for a ladder, down for a snake. */
export const JUMPS = { 8: 27, 9: 51, 39: 79, 63: 97, 70: 89, 37: 3, 60: 40, 76: 15, 95: 48 };
const kinds = {
  tickets: { 2: 3, 5: 5, 7: 6, 11: 6, 14: 8, 17: 10, 20: 8, 22: 6, 23: 12, 28: 10, 30: 8, 32: 15, 33: 10, 43: 12, 45: 18, 46: 12, 49: 8, 54: 25, 55: 12, 57: 15,
    58: 10, 61: 15, 68: 20, 69: 12, 71: 15, 73: 15, 75: 25, 77: 15, 80: 12, 83: 20, 85: 30, 87: 15, 90: 15, 91: 20, 92: 25, 94: 12, 99: 30 },
  jackpot: { 10: 50, 19: 50, 36: 100, 44: 50, 64: 100, 82: 100, 88: 200, 96: 200 },
  again: { 4: 1, 25: 1, 38: 1, 66: 1, 81: 1 },   // another roll straight away
  shower: { 6: 1, 34: 1, 72: 1 },                // more 2ps rain onto the pile
  double: { 16: 1, 21: 1, 52: 1, 93: 1 },        // the next tickets won on a square count twice
  bundle: { 13: 1, 47: 1, 98: 1 },               // a ticket bundle drops onto the pile, to push off
};
/** What is on each square: { kind, n } or undefined. How much a jackpot square adds is not written on it: it only says pot bonus. */
export const SQUARES = [];
for (const [kind, on] of Object.entries(kinds)) for (const [at, n] of Object.entries(on)) SQUARES[at] = { kind, n };

/** Column and row of a square, from the bottom left. The numbers go up in a zigzag. */
export function cellOf(n) {
  const row = Math.floor((n - 1) / 10), c = (n - 1) % 10;
  return [row % 2 ? 9 - c : c, row];
}

/**
 * Move the light. game has square, jackpot and double, and is changed. Returns what happened, for showing:
 * { roll, from, path (squares passed one by one), jump (where a snake or ladder led, or 0), kind, n, won (the jackpot, or 0) }
 */
export function takeTurn(game, roll) {
  const from = game.square, path = [];
  for (let k = 1; k <= roll && from + k <= 100; k++) path.push(from + k);
  let at = path[path.length - 1];
  const jump = JUMPS[at] ?? 0;
  if (jump) at = jump;
  const turn = { roll, from, path, jump, kind: null, n: 0, won: 0, doubled: false };
  game.square = at;
  if (at === 100) { turn.won = game.jackpot; game.jackpot = JACKPOT; game.square = 1; game.double = false; return turn; }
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
