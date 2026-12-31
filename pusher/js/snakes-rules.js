// The board of the Snakes and Ladders machine and what happens on it. No drawing and no physics, so it can be tried out on its own.
import { LAYOUTS } from './snakes-boards.js';

// The rules to change first.
export const JACKPOT = 850;                      // what the jackpot starts at
export const WEIGHT = { from: 89, snake: 2 };    // from this square on, a throw that lands on a snake is this many times as likely as any other
export const PUSH = { roll: 8, twice: 20, gap: .6 };          // how many 2ps off the front in one push throw the dice, how many throw it again, and the longest wait between two of them, in seconds
export const SHOWER = 40;                        // coins in a coin shower square

/** Each board as { name, plain, jumps, squares, silly, slim }, where squares gives what is on each: { kind, n } or undefined. Some also have places, chaser or giant: see snakes-boards.js. */
export const BOARDS = LAYOUTS.map(({ name, plain, jumps, silly = false, slim = 1, places, chaser, giant, ...kinds }) => {
  const squares = [];
  for (const [kind, on] of Object.entries(kinds)) for (const [at, n] of Object.entries(on)) squares[at] = { kind, n };
  return { name, plain, jumps, squares, silly, slim, places, chaser, giant };
});
/** The board a game is on. */
export const boardOf = game => BOARDS[game.board] ?? BOARDS[0];
/** What moves about on a board during a trip, and where it is: { place } for snakes that slither, { head } for a snake that gives chase. It is saved with the game as trip, and starts afresh when a new board is picked. */
export function tripOf(game) {
  const { places, chaser } = boardOf(game);
  if (places) return { place: places[game.trip?.place] ? game.trip.place : 0 };
  if (chaser) return { head: Number.isFinite(game.trip?.head) ? game.trip.head : 1 - chaser.lead };
  return null;
}
/** Where the snakes and ladders of a game lead just now. */
export function jumpsOf(game) {
  const { jumps, places } = boardOf(game);
  return places ? { ...jumps, ...Object.fromEntries(places[tripOf(game).place]) } : jumps;
}
/** Two boards to pick from, neither of them the one that is up: a normal one and a silly one. */
export function twoBoards(now, random = Math.random) {
  return [false, true].map(silly => {
    const some = [...BOARDS.keys()].filter(i => i !== now && BOARDS[i].silly === silly);
    return some[random() * some.length | 0];
  });
}
/** Every square that a snake or ladder from this one leads to, in order: more than one if it ends where another starts. */
export function ride(jumps, at) {
  const way = [];
  while ((at = jumps[at]) && way.length < 20) way.push(at);
  return way;
}

/** Where a throw that ends on this square leaves the light: way is what ride gives, and on and to say how far along the giant snake it got on and off, if it did. It slides as many squares down the snake's back as were thrown, or to its tail. */
export function land({ giant }, jumps, square, roll) {
  const way = ride(jumps, square), at = way.at(-1) ?? square, on = giant ? giant.indexOf(at) : -1;
  if (on < 1) return { way, at };
  const to = Math.max(0, on - roll);
  return { way, at: giant[to], on, to };
}

/** Column and row of a square, from the bottom left. The numbers go up in a zigzag. */
export function cellOf(n) {
  const row = Math.floor((n - 1) / 10), c = (n - 1) % 10;
  return [row % 2 ? 9 - c : c, row];
}

/** Throw the dice from this square. It is a fair one until the last snakes are in reach, and there it leans a little towards them. */
export function rollDice({ square, ...game }, random = Math.random, w = WEIGHT) {
  const board = boardOf(game), jumps = jumpsOf(game);
  const p = [1, 2, 3, 4, 5, 6].map(r => square >= w.from && square + r < 100 && land(board, jumps, square + r, r).at < square ? w.snake : 1);
  let u = random() * p.reduce((a, b) => a + b);
  for (let i = 0; i < 6; i++) if ((u -= p[i]) < 0) return i + 1;
  return 6;
}

/**
 * Move the light. game has square, jackpot, double and board, and is changed. When the jackpot is won it also gets choice: the two boards to pick from. Returns what happened, for showing:
 * { roll, from, path (squares passed one by one), jumps (where snakes and ladders led, one after another), kind, n, won (the jackpot, or 0) }
 * and on the boards that have them: ridden (from and to: how far along the giant snake), slither (from and to: places of the snakes),
 * chase (rolls: what the snake behind threw, if it did, from and to: its head. If it catches the light, out is the square it lets it out on, and back is where its head goes then)
 */
export function takeTurn(game, roll, random = Math.random) {
  const from = game.square, path = [], { squares, places, chaser, giant } = boardOf(game), jumps = jumpsOf(game), trip = tripOf(game);
  for (let k = 1; k <= roll && from + k <= 100; k++) path.push(from + k);
  const { way, at, on, to } = land({ giant }, jumps, path.at(-1), roll);
  const turn = { roll, from, path, jumps: way, kind: null, n: 0, won: 0, doubled: false };
  if (on) turn.ridden = { from: on, to };
  game.square = at;
  if (at === 100) {
    turn.won = game.jackpot; game.jackpot = JACKPOT; game.square = 1; game.double = false; game.choice = twoBoards(BOARDS.indexOf(boardOf(game)), random);
    return turn;
  }
  if (places) {                                   // off to other squares, but never onto the light
    const free = places.map((_, i) => i).filter(i => i !== trip.place && !places[i].some(([head]) => head === at)), to = free[random() * free.length | 0] ?? trip.place;
    turn.slither = { from: trip.place, to }; game.trip = { place: to };
  }
  if (chaser) {
    const c = turn.chase = { from: trip.head, to: trip.head, rolls: [] };
    if (at <= trip.head) c.back = at - chaser.gap;         // a snake on the board has taken the light past it
    else {
      c.rolls.push(1 + (random() * 6 | 0)); c.to = Math.min(at, trip.head + c.rolls[0]);
      if (c.to === at) { c.out = game.square = Math.max(1, at - chaser.long); c.back = Math.min(c.out >> 1, c.out - chaser.gap); }
    }
    game.trip = { head: c.back ?? c.to };
  }
  const here = squares[at];
  if (!here) return turn;
  turn.kind = here.kind; turn.n = here.n;
  if (here.kind === 'tickets' && game.double) { turn.n *= 2; turn.doubled = true; game.double = false; }
  if (here.kind === 'double') game.double = true;
  if (here.kind === 'jackpot') game.jackpot += here.n;
  return turn;
}
