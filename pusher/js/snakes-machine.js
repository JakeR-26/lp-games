// The Snakes and Ladders machine: everything about its shape, so the physics, the picture and the rules agree.
// A coin goes in a slot beside the pile, on either side, rolls down a straight channel towards the
// backboard and drops onto the back of the moving shelf. If it falls over on the spot of light, the dice is thrown.
import { M, STEP } from './physics.js';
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
// Each is one straight line from the slot to its mouth over the back of the shelf, pointing in a little towards the middle.
const FROM = { x: 13.1, y: 5.6, z: 4.7 }, MOUTH = { x: 7.3, y: 16.2, z: 3.3 };        // the channel's floor at each end, on the right
const HEAD = Math.atan2(MOUTH.y - FROM.y, FROM.x - MOUTH.x);
export const PATH = Math.hypot(MOUTH.y - FROM.y, FROM.x - MOUTH.x);
const drop = d => MOUTH.z + (FROM.z - MOUTH.z) * Math.max(0, 1 - d / PATH) ** 1.25;     // levelling out at the end
/** The left channel's floor this far along: { x, y, z }, and which way it is going across the floor. */
export const along = d => ({ x: d * Math.cos(HEAD) - FROM.x, y: FROM.y + d * Math.sin(HEAD), z: drop(d), a: HEAD });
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
const FAN = .3, SLOW = 22, FAST = 46;                 // how far coins fan out from the mouth, and how fast they leave it
// At the backboard a coin glances off and rolls on along the shelf, aiming up to this far back towards its own side or across the middle (it mostly topples sooner).
// It turns to face the way it is going, slows as it rolls, and topples.
const OUTWARD = 16, INWARD = 20, DRAG = 3.5, TURN_S = .06;
/** How it leaves the mouth, for createWorld's throwIn. */
export function leave(c, random) {
  const p = rolling(c), v = SLOW + (FAST - SLOW) * random(), a = HEAD + (random() - .5) * FAN, tip = (random() - .5) * .2, way = c.slot ? Math.PI - a : a, q = onEdge(way, c.turn);
  const x = v * Math.cos(way), y = v * Math.sin(way), s = c.slot ? -1 : 1;
  return { x: p.x, y: p.y, z: p.z, q: qmul([Math.cos(way) * Math.sin(tip / 2), Math.sin(way) * Math.sin(tip / 2), 0, Math.cos(tip / 2)], q), v: [x, y, 0], w: [-y, x, 0], on: s * (random() * (OUTWARD + INWARD) - OUTWARD) * DRAG, turn: -s * a, turned: 0 };
}
/** Call every step with coin i and what leave gave, until it has landed. */
export function settle(w, i, out) {
  const p = i * 4;
  if (!out.down) {
    if (w.lin[p + 1] > 2) return;                          // still on its way to the backboard
    out.down = true;
    if (w.pos[p + 1] < SNAKES.back - 2.2) out.turned = TURN_S;        // it dropped short, so there is nothing to glance off
  }
  if (out.turned < TURN_S) {
    out.turned += STEP;
    const share = STEP / TURN_S, h = out.turn * share / 2, z = Math.sin(h), c = Math.cos(h);
    const q = qmul([0, 0, z, c], [w.rot[p], w.rot[p + 1], w.rot[p + 2], w.rot[p + 3]]), cos = Math.cos(2 * h), sin = Math.sin(2 * h), nx = w.nor[p], ny = w.nor[p + 1];
    for (let k = 0; k < 4; k++) w.rot[p + k] = q[k];
    w.nor[p] = nx * cos - ny * sin; w.nor[p + 1] = nx * sin + ny * cos;
    const more = (out.on - w.lin[p]) * share * 3;
    w.lin[p] += more; w.ang[p + 1] += more;                 // it speeds up along the shelf, rolling
    return;
  }
  const k = 1 - DRAG * STEP;
  w.lin[p] *= k; w.lin[p + 1] *= k;
  const n = w.ang[p] * w.nor[p] + w.ang[p + 1] * w.nor[p + 1] + w.ang[p + 2] * w.nor[p + 2];      // its spin as a wheel: that is what keeps it up
  for (let a = 0; a < 3; a++) w.ang[p + a] -= n * (1 - k) * w.nor[p + a];
}

/** Has coin i fallen over and come to rest, for the first time since it came in? This is the moment that counts for the lit spot. */
export function landed(w, i) {
  const p = i * 4;
  return Math.abs(w.nor[p + 2]) > .93 && Math.hypot(w.lin[p], w.lin[p + 1]) < 9;
}
/** Is it on the spot of light? */
export const onSpot = (w, i, time) => Math.hypot(w.pos[i * 4] - spotAt(time), w.pos[i * 4 + 1] - SPOT.y) < SPOT.r;
