// The Snakes and Ladders machine: everything about its shape, so the physics, the picture and the rules agree.
// A coin goes in a slot beside the pile, on either side, rolls down a straight channel towards the
// backboard and drops onto the back of the moving shelf. If it falls over on the spot of light, the dice is thrown.
import { M, STEP } from './physics.js';
import { SPOT, spotAt } from './snakes-rules.js';

/** snakes.html?try: more like a real machine. A clear cover over the shelf, small metal chutes, a drum for a dice, and a tray the 2ps that are won drop into. A big push throws the dice (PUSH in snakes-rules.js). */
export const TRIAL = globalThis.TRIAL ?? new URLSearchParams(globalThis.location?.search).has('try');
const lean = 40 * Math.PI / 180;       // the backboard lies back to face the player
export const SNAKES = {
  ...M, halfW: 11, gutterY: 5.6, gutterW: 2, lean, lipZ: 1.6, glassFrom: 1e3, pegs: [], boardLen: 40, muBoard: .1,
  // Up the backboard: the dice display, the game board and the sign.
  boardW: 12.4, dice: [1.3, 6], board: [6.1, 23.9], sign: [24.1, 28.6],
  drum: TRIAL, ...(TRIAL && { base: 2.2, dice: [3.8, 8], board: [8.1, 24], sign: [24.2, 28.6] }),      // the words are a little higher, clear of coins leaning on the backboard
  // Coins roll through a window at the end of each channel, so all of them come down on the shelf. The gap under the screen's edge lets the shelf carry out only two or three layers. Nearer the backboard with a smaller gap, more coins bunch up behind it and the windows are blocked more often.
  // y: just behind where the shelf's front edge gets to. lo and hi: its bottom and top. lean: how far back. x, w, from, to: each window's middle, half its width, and its bottom and top.
  ...(TRIAL && { screen: { y: 16.7, lo: M.shelfZ + .75, hi: 5.4, x: 6.38, w: 1, from: 2.6, to: 5.25, lean: 25 * Math.PI / 180 } }),
  ...(TRIAL && { frontY: 6.4, trayZ: -6.1, slide: { y: 2.2, z: -.7, drop: 3.4, w: 5.2, rise: 3.6 }, tapPad: 18 }),        // how far out and how far down the tray goes, and the metal that funnels coins into it. From the back it comes y out and drops this far from z; from the sides it comes in to w and drops rise
};
/** A place on the backboard: up it, and out from it. */
export const onBack = (s, off = 0) => ({ y: SNAKES.back + s * Math.sin(lean) - off * Math.cos(lean), z: SNAKES.lipZ + s * Math.cos(lean) + off * Math.sin(lean) });

// ---- the slots ----
// The sloping tops of the two boxes the coins go into, beside the pile: corners from the front left, going round. Only these take taps.
const plate = [[-15.2, 3, 5], [-11, 3, 5], [-11, 7.4, 7.1], [-15.2, 7.4, 7.1]];
const bothSides = p => [p, [p[1], p[0], p[3], p[2]].map(([x, y, z]) => [-x, y, z])];
SNAKES.plates = bothSides(plate);
/** The top of the front of the machine, in front of the tray: its back and front edge, away and up. */
export const APRON = [[-SNAKES.frontY, -4.6], [-SNAKES.frontY - 1.5, -5.4]];
/** The flat panels either side of the tray, facing the player: from and to across, how far up they go, and where their bottom edge is. They fill the space between the tray and the side of the machine, and stand clear of the sloping metal, so coins slide down behind them. */
export const PANEL = { from: 5.35, to: 13, tall: 3.5, y: -7.75, z: -.55 };
/** A place on them: across, up from the bottom edge, and out. */
export const onPanel = (x, d, off = 0) => [x, PANEL.y + d * .88 - off * .475, PANEL.z + d * .475 + off * .88];
/** On them: the collect button on the left, and the display of what is in the tray on the right. Each one's middle across and up, and half its width and height. */
export const TILL = SNAKES.trayZ && [-1, 1].map(s => [s * (PANEL.from + PANEL.to) / 2, PANEL.tall / 2]), TILL_SIZE = [3.2, 1.27];
// What has to fit on the screen, and what the picture's top is.
const top = onBack(SNAKES.sign[1] + 1.5, .7);
SNAKES.top = { high: [top.y, top.z] };
SNAKES.frame = { points: [[15.5, 5, 6], [14.2, top.y, top.z], [0, top.y, top.z], ...(TRIAL ? [[0, ...APRON[1]]] : [[0, -SNAKES.frontY - .6, -4]])], tilt: -3 };

// ---- the channels ----
// Coins on the way down a channel are not in the physics: they roll along a set path one behind another, so nothing can jam.
// Each is one straight line from the slot to its mouth over the back of the shelf, pointing in a little towards the middle.
// It ends near the front of the shelf's travel, so where the shelf is when a coin comes out decides how far the coin gets.
const FROM = { x: 13.1, y: 5.6, z: 4.7 }, MOUTH = TRIAL ? { x: 7.06, y: 16.6, z: 3.3 } : { x: 8.6, y: 13.8, z: 3.3 };        // the channel's floor at each end, on the right. With the screen it carries on along the same line, up to the window
const HEAD = Math.atan2(MOUTH.y - FROM.y, FROM.x - MOUTH.x);
export const PATH = Math.hypot(MOUTH.y - FROM.y, FROM.x - MOUTH.x);
const drop = d => MOUTH.z + (FROM.z - MOUTH.z) * Math.max(0, 1 - d / PATH) ** 1.25;     // levelling out at the end
/** The left channel's floor this far along: { x, y, z }, and which way it is going across the floor. */
export const along = d => ({ x: d * Math.cos(HEAD) - FROM.x, y: FROM.y + d * Math.sin(HEAD), z: drop(d), a: HEAD });
// On the trial page the slot is the start of the channel itself: a low metal wedge that rises and narrows into it.
if (TRIAL) {
  const corner = (d, wide, z) => { const p = along(d); return [p.x - Math.sin(p.a) * wide, p.y + Math.cos(p.a) * wide, z]; };
  SNAKES.plates = bothSides([corner(-2.5, 1.2, 2.3), corner(-2.5, -1.2, 2.3), corner(1.8, -.62, 5.7), corner(1.8, .62, 5.7)]);
}
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** A coin on its edge, heading along angle a across the floor and rolled round by r. */
export function onEdge(a, r) {
  // Stand it up facing the player, roll it, then turn it to its heading.
  const up = [Math.SQRT1_2, 0, 0, Math.SQRT1_2], roll = [0, 0, Math.sin(-r / 2), Math.cos(r / 2)], head = [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
  return qmul(head, qmul(up, roll));
}
// How a coin leaves the channel. After that only the physics moves it. The differences between two coins put in the same way are small: the shelf and the pile do the rest.
const PACE = [1.2, 1.4];                             // how hard the channel's slope pulls it along
const STRAY = .2;                                    // how far off the channel's line it leaves
const LEAN = .35, TIP = 1.5;                         // how far it may lean, to either side, as it leaves, and how near the end it starts to: a rolling coin bends the way it leans
const PAD = .1;                                      // how much of its speed the padded backboard gives back
const within = ([a, b], random) => a + (b - a) * random();
/** A coin just put in slot 0 (left) or 1 (right). */
export const putIn = (slot, random) => ({ slot, d: 0, v: 18, turn: random() * 6.28, pace: within(PACE, random), lean: within([-LEAN, LEAN], random), stray: (random() - .5) * STRAY });
/** Move it on, never into ahead, the coin before it in the same channel. True once it is at the mouth. */
export function rollOn(c, dt, ahead) {
  const fall = (drop(c.d) - drop(c.d + .1)) / .1, was = c.d; dt *= c.pace;
  c.v += 290 / 1.5 * fall / Math.hypot(1, fall) * dt; c.v *= 1 - 1.1 * dt;
  c.d += c.v * dt; c.turn += c.v * dt;
  if (ahead && ahead.d - c.d < 2.1) { c.d = Math.max(was, ahead.d - 2.1); c.pace = Math.min(c.pace, ahead.pace); return false; }
  return c.d >= PATH;
}
/** What a coin in this channel has to wait for: a pile that has grown up to its window. For rollOn's ahead. */
export function blocked(w, slot) {
  const g = SNAKES.screen;
  if (!g) return undefined;
  for (let k = 0; k < w.count; k++) {
    const p = w.order[k] * 4, x = slot ? w.pos[p] : -w.pos[p];
    if (w.pos[p + 2] > 2.5 && Math.abs(x - g.x + .5) < 2 && w.pos[p + 1] > g.y - .2 && w.pos[p + 1] < g.y + 3) return { d: PATH + 2, pace: 9 };
  }
}
/** Where it is, for drawing: { x, y, z, q }, and a, the way it is going. */
export function rolling(c) {
  const p = along(c.d), s = c.slot ? -1 : 1, t = Math.max(0, 1 - (PATH - c.d) / TIP), a = (c.slot ? Math.PI - p.a : p.a) + c.stray * t, lean = c.lean * t / 2;
  return { x: p.x * s, y: p.y, z: p.z + 1, a, q: qmul([Math.cos(a) * Math.sin(lean), Math.sin(a) * Math.sin(lean), 0, Math.cos(lean)], onEdge(a, c.turn)) };
}
/** How it leaves the mouth, for createWorld's throwIn. */
export function leave(c) {
  const p = rolling(c), v = c.v * c.pace, a = p.a, x = v * Math.cos(a), y = v * Math.sin(a);
  return { x: p.x, y: p.y, z: p.z, q: p.q, v: [x, y, 0], w: [-y, x, 0], into: y, roll: [-y, x] };
}
/** Call every step with coin i and what leave gave, until it has landed. Nothing slows it but the physics; this is only the padding on the backboard. */
export function settle(w, i, out) {
  const p = i * 4, y = w.lin[p + 1];
  if (out.into > 3 && y < out.into - 2 && w.pos[p + 1] > SNAKES.back - 1.4) {
    // It keeps its run along the board and its roll, and is turned to face along it, but is not thrown back or up.
    w.lin[p + 1] = -PAD * out.into; w.lin[p + 2] = Math.min(0, w.lin[p + 2]);
    w.ang[p] = out.roll[0]; w.ang[p + 1] = out.roll[1]; w.ang[p + 2] *= .5;
  }
  out.into = w.lin[p + 1]; out.roll = [w.ang[p], w.ang[p + 1]];
}

/** Has coin i fallen over and come to rest, for the first time since it came in? This is the moment that counts for the lit spot. It may rest tilted on others. */
export function landed(w, i) {
  const p = i * 4, flat = Math.abs(w.nor[p + 2]), speed = Math.hypot(w.lin[p], w.lin[p + 1]);
  return flat > .93 && speed < 9 || flat > .5 && speed < 4 && Math.hypot(w.ang[p], w.ang[p + 1], w.ang[p + 2]) < 1.5;
}
/** Is it on the spot of light? */
export const onSpot = (w, i, time) => Math.hypot(w.pos[i * 4] - spotAt(time), w.pos[i * 4 + 1] - SPOT.y) < SPOT.r;
