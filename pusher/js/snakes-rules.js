// The board of the Snakes and Ladders machine and what happens on it. No drawing and no physics, so it can be tried out on its own.
import { LAYOUTS } from './snakes-boards.js';

// The rules to change first.
export const JACKPOT = 850;                      // what the jackpot starts at
export const WEIGHT = { from: 89, snake: 2 };    // from this square on, a throw that lands on a snake is this many times as likely as any other
export const PUSH = { roll: 8, twice: 20, gap: .6 };          // how many 2ps off the front in one push throw the dice, how many throw it again, and the longest wait between two of them, in seconds
export const SHOWER = 40;                        // coins in a coin shower square

/** Each board as { name, plain, jumps, squares, silly, slim }, where squares gives what is on each: { kind, n } or undefined. */
export const BOARDS = LAYOUTS.map(({ name, plain, jumps, silly = false, slim = 1, ...kinds }) => {
  const squares = [];
  for (const [kind, on] of Object.entries(kinds)) for (const [at, n] of Object.entries(on)) squares[at] = { kind, n };
  return { name, plain, jumps, squares, silly, slim };
});
/** The board a game is on. */
export const boardOf = game => BOARDS[game.board] ?? BOARDS[0];
/** Two boards to pick from, other than the one that is up. */
export function twoBoards(now, random = Math.random) {
  const others = BOARDS.map((_, i) => i).filter(i => i !== now);
  return [0, 1].map(() => others.splice(random() * others.length | 0, 1)[0]);
}
/** Every square that a snake or ladder from this one leads to, in order: more than one if it ends where another starts. */
export function ride(jumps, at) {
  const way = [];
  while ((at = jumps[at]) && way.length < 20) way.push(at);
  return way;
}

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
 * Move the light. game has square, jackpot, double and board, and is changed. When the jackpot is won it also gets choice: the two boards to pick from. Returns what happened, for showing:
 * { roll, from, path (squares passed one by one), jumps (where snakes and ladders led, one after another), kind, n, won (the jackpot, or 0) }
 */
export function takeTurn(game, roll, random = Math.random) {
  const from = game.square, path = [], { jumps, squares } = boardOf(game);
  for (let k = 1; k <= roll && from + k <= 100; k++) path.push(from + k);
  let at = path[path.length - 1];
  const way = ride(jumps, at);
  if (way.length) at = way.at(-1);
  const turn = { roll, from, path, jumps: way, kind: null, n: 0, won: 0, doubled: false };
  game.square = at;
  if (at === 100) { turn.won = game.jackpot; game.jackpot = JACKPOT; game.square = 1; game.double = false; game.choice = twoBoards(BOARDS.indexOf(boardOf(game)), random); return turn; }
  const here = squares[at];
  if (!here) return turn;
  turn.kind = here.kind; turn.n = here.n;
  if (here.kind === 'tickets' && game.double) { turn.n *= 2; turn.doubled = true; game.double = false; }
  if (here.kind === 'double') game.double = true;
  if (here.kind === 'jackpot') game.jackpot += here.n;
  return turn;
}
