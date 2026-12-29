// The Snakes and Ladders machine: everything about its shape, so the physics, the picture and the rules agree.
// A coin goes in a slot beside the pile, on either side, rolls down a channel along the side of the machine, turns the
// corner at the back and rolls out across the moving shelf. If it falls over on the spot of light, the dice is thrown.
import { M } from './physics.js';
import { SPOT, spotAt } from './snakes-rules.js';

const lean = 40 * Math.PI / 180;       // the backboard lies back to face the player
export const SNAKES = {
  ...M, halfW: 11, gutterW: 2, lean, lipZ: 1.6, glassFrom: 1e3, pegs: [], boardLen: 40, muBoard: .1,
  // Up the backboard: the dice display, the game board and the sign.
  boardW: 12.4, dice: [1.3, 6], board: [6.1, 23.9], sign: [24.1, 28.6],
};
/** A place on the backboard: up it, and out from it. */
export const onBack = (s, off = 0) => ({ y: SNAKES.back + s * Math.sin(lean) - off * Math.cos(lean), z: SNAKES.lipZ + s * Math.cos(lean) + off * Math.sin(lean) });

// ---- the slots ----
// The sloping tops of the two boxes the coins go into, beside the pile: corners from the front left, going round. Only these take taps.
const plate = [[-15.2, 3, 5], [-11, 3, 5], [-11, 7.4, 7.1], [-15.2, 7.4, 7.1]];
SNAKES.plates = [plate, [plate[1], plate[0], plate[3], plate[2]].map(([x, y, z]) => [-x, y, z])];
// What has to fit on the screen, and what the picture's top is.
const top = onBack(SNAKES.sign[1] + 1.5, .7);
SNAKES.top = { high: [top.y, top.z] };
SNAKES.frame = { points: [[15.5, 5, 6], [14.2, top.y, top.z], [0, top.y, top.z], [0, -SNAKES.frontY - .6, -4]], tilt: -3 };

// ---- the channels ----
// Coins on the way down a channel are not in the physics: they roll along a set path one behind another, so nothing can jam.
const X = SNAKES.halfW + 1.7, MOUTH = 3.1;                 // how far out the channels are, and how high their mouths
const BEND = 1.9, BACK_Y = 19.35;                       // the corner's radius, and how far back coins roll across the shelf
export const CHANNEL = { x: X, slotY: 5.6, slotZ: 4.4, bend: BEND, backY: BACK_Y, mouth: MOUTH };
const RUN = BACK_Y - BEND - CHANNEL.slotY, TURN = BEND * Math.PI / 2, OUT = X - BEND - (SNAKES.halfW - 1.15);
export const PATH = RUN + TURN + OUT;
const drop = d => MOUTH + (CHANNEL.slotZ - MOUTH) * Math.max(0, 1 - d / PATH) ** 1.25;     // the floor of the channel, levelling out at the end
/** The left channel's floor this far along: { x, y, z }, and which way it is going across the floor. */
export function along(d) {
  const z = drop(d);
  if (d < RUN) return { x: -X, y: CHANNEL.slotY + d, z, a: Math.PI / 2 };
  const t = Math.min(1, (d - RUN) / TURN) * Math.PI / 2, on = Math.max(0, d - RUN - TURN);
  return { x: -X + BEND * (1 - Math.cos(t)) + on, y: BACK_Y - BEND + BEND * Math.sin(t), z, a: Math.PI / 2 - t };
}
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** A coin on its edge, heading along angle a across the floor and rolled round by r. */
export function onEdge(a, r) {
  // Stand it up facing the player, roll it, then turn it to its heading.
  const up = [Math.SQRT1_2, 0, 0, Math.SQRT1_2], roll = [0, 0, Math.sin(-r / 2), Math.cos(r / 2)], head = [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
  return qmul(head, qmul(up, roll));
}
/** A coin just put in slot 0 (left) or 1 (right). */
export const putIn = (slot, random) => ({ slot, d: 0, v: 18, turn: random() * 6.28 });
/** Move it on. True once it is at the mouth. */
export function rollOn(c, dt) {
  const fall = (drop(c.d) - drop(c.d + .1)) / .1;
  c.v += 290 / 1.5 * fall / Math.hypot(1, fall) * dt; c.v *= 1 - 1.1 * dt;
  c.d += c.v * dt; c.turn += c.v * dt;
  return c.d >= PATH;
}
/** Where to draw it. */
export function rolling(c) {
  const p = along(c.d), s = c.slot ? -1 : 1, a = c.slot ? Math.PI - p.a : p.a;
  return { x: p.x * s, y: p.y, z: p.z + 1, q: onEdge(a, c.turn) };
}
/** How it leaves the mouth, for createWorld's throwIn. Some have lost more speed than others, and none goes quite straight or quite upright. */
export function leave(c, random) {
  const p = rolling(c), s = c.slot ? -1 : 1, v = 14 + 32 * random(), off = (random() - .5) * .25, tip = (random() - .5) * .2;
  return { x: p.x, y: p.y, z: p.z, q: qmul([Math.sin(tip / 2), 0, 0, Math.cos(tip / 2)], p.q), v: [s * v * Math.cos(off), v * Math.sin(off), 0], w: [0, s * v, 0] };
}

/** Has coin i fallen over and come to rest, for the first time since it came in? This is the moment that counts for the lit spot. */
export function landed(w, i) {
  const p = i * 4;
  return Math.abs(w.nor[p + 2]) > .93 && Math.hypot(w.lin[p], w.lin[p + 1]) < 9;
}
/** Is it on the spot of light? */
export const onSpot = (w, i, time) => Math.hypot(w.pos[i * 4] - spotAt(time), w.pos[i * 4 + 1] - SPOT.y) < SPOT.r;
