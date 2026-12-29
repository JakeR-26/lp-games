// Ideas for what sets off the dice, to try side by side on snakes.html?try. Every coin goes through a window in the clear
// screen; one that goes through while its window is lit throws the dice. No drawing and no physics here.
// A window rests, then something builds up for a while nobody can know, then it is lit for a moment. Because the build-up is several
// times as long as the moment, good timing pays about three times as often as tapping away, and never every time.
export const IDEAS = [
  { id: 'bulbs', name: '1 Bulbs', say: 'GET A 2p THROUGH AS IT FLASHES', how: 'The bulbs race, then the window flashes. Get your 2p through as it does!', rest: [3.3, 5.3], build: [.7, 2.7], lit: .42 },
  { id: 'snake', name: '2 Snake', say: 'FEED A 2p TO THE SNAKE', how: 'The snake waits by a window, then strikes. Get your 2p through while its head is there!', rest: [1.1, 1.5], build: [.3, 2.6], lit: .48 },
  { id: 'ladder', name: '3 Ladder', say: 'GET A 2p THROUGH ON THE TOP RUNG', how: 'The light climbs the ladder, but it can slip. Get your 2p through while it is on the top rung!', rest: [1.6, 3.2], lit: .44 },
];
const HIT_S = 1.1;                                   // how long a window shows that it has been hit
// The ladder: how many rungs, how long the light stays on each, how long on the last but one, and how often it slips back from there.
export const RUNGS = 5;
const HOP = [.18, .42], EDGE = [.3, 1.3], SLIP = .45;
const within = ([a, b], random) => a + (b - a) * random();
const enter = (s, w, stage, random) => { w.stage = stage; w.time = 0; w.long = stage === 'hit' ? HIT_S : stage === 'lit' ? s.idea.lit : within(s.idea[stage] ?? HOP, random); w.rung = stage === 'rest' ? 0 : stage === 'build' ? 1 : RUNGS; };
/** One rung up the ladder, or from the last but one a slip back down. */
function climb(w, random) {
  w.slipped = w.rung === RUNGS - 1;
  if (w.slipped) w.rung = 1 + Math.floor(random() * 2); else w.rung++;
  w.time = 0; w.long = within(w.rung === RUNGS - 1 ? EDGE : HOP, random);
}

/** The two windows, left then right: { stage: rest, build, lit or hit; time in it; long, how long it lasts; rung, how far up its ladder the light is; fresh, when it has only just changed }. */
export function newLights(idea, random = Math.random) {
  const s = { idea, windows: [0, 1].map(() => ({ stage: 'rest', time: 0, long: 1, rung: 0, slipped: false, fresh: false })), turn: 0 };
  s.windows.forEach((w, i) => { enter(s, w, 'rest', random); w.long = 1 + i * 2; });
  if (idea.id === 'snake') { s.turn = random() < .5 ? 0 : 1; s.snake = { x: 0, s: 3.4, a: 0, age: 0, trail: Array.from({ length: BODY }, () => [0, 3.4]) }; }
  return s;
}
export function moveLights(s, dt, random = Math.random) {
  s.windows.forEach((w, i) => {
    w.fresh = false;
    if (s.snake && i !== s.turn) return;             // there is only one snake
    w.time += dt;
    if (w.time < w.long) return;
    w.fresh = true;
    if (w.stage === 'rest') enter(s, w, 'build', random);
    else if (w.stage === 'build' && s.idea.id === 'ladder' && (w.rung < RUNGS - 1 || random() < SLIP)) climb(w, random);
    else if (w.stage === 'build') enter(s, w, 'lit', random);
    else { enter(s, w, 'rest', random); if (s.snake && random() < .65) { s.turn = 1 - i; enter(s, s.windows[s.turn], 'rest', random); } }
  });
  if (s.snake) slither(s, dt);
}
/** A coin has gone through a window. Was it lit? */
export function through(s, side, random = Math.random) {
  const w = s.windows[side];
  if (w.stage !== 'lit') return false;
  enter(s, w, 'hit', random);
  return true;
}

// ---- the snake ----
// Its head goes where its window's stage says, and pulls its body along behind. x is across, s is up the screen.
export const WINDOW = { x: 6.7, s: 3.2 }, LURK = 2.6;
const BODY = 44, GRAIN = .2;                         // how many joints it has, and how far apart they are
function slither(s, dt) {
  const n = s.snake, w = s.windows[s.turn], side = s.turn ? 1 : -1; n.age += dt;
  const there = w.stage === 'lit' || w.stage === 'hit';
  const x = side * (there ? WINDOW.x : LURK + .5 * Math.sin(n.age * 2.3)), up = WINDOW.s + (there ? 0 : Math.sin(n.age * 5.2) * 1.25);
  const pull = 1 - Math.exp(-dt * (there ? 26 : w.stage === 'rest' ? 3.4 : 4.5)), X = n.x + (x - n.x) * pull, S = n.s + (up - n.s) * pull;
  const dx = X - n.x, ds = S - n.s, go = Math.hypot(dx, ds);
  n.x = X; n.s = S;
  // It looks where it is going, but at the window while it waits.
  const face = w.stage === 'rest' && Math.abs(x - X) > 1 ? Math.atan2(ds, dx) : side > 0 ? 0 : Math.PI, turn = Math.atan2(Math.sin(face - n.a), Math.cos(face - n.a));
  n.a += turn * Math.min(1, dt * 9);
  // Each joint is pulled along by the one before it, like a rope.
  let to = [X, S];
  for (const p of n.trail) { const a = p[0] - to[0], b = p[1] - to[1], l = Math.hypot(a, b); if (l > GRAIN) { p[0] = to[0] + a / l * GRAIN; p[1] = to[1] + b / l * GRAIN; } to = p; }
}
