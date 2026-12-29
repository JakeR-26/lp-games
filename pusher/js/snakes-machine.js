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
/** snakes.html?try: ways of leaving the channels to try side by side (snakes-exits.js). Their channels end further forward, so where the shelf is decides how far a coin gets. */
export const TRIAL = globalThis.TRIAL ?? new URLSearchParams(globalThis.location?.search).has('try');
const FROM = { x: 13.1, y: 5.6, z: 4.7 }, MOUTH = TRIAL ? { x: 8.6, y: 13.8, z: 3.3 } : { x: 7.3, y: 16.2, z: 3.3 };        // the channel's floor at each end, on the right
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
  return { x: p.x * s, y: p.y, z: p.z + 1, a, q: onEdge(a, c.turn) };
}
// From the mouth a coin rolls on in a smooth curve over the shelf, slowing down and leaning over, to a place picked for it, and topples there.
// The curve stays clear of the backboard, so nothing bounces off it. x is for a coin from the left.
const REACH = [-9.6, 3], DEEP = [16.9, 19.3];          // where it may stop: across, and back
const BEND = 1.8, END = 5, LEAN = .45, RISE = 3, TIP = 6, DRAG = 9;       // how far it goes before bending, its last speed, its last lean, and limits on what the pile can do to it
const between = ([a, b], r) => a + (b - a) * r;
/** How it leaves the mouth, for createWorld's throwIn. */
export function leave(c, random) {
  const p = rolling(c), s = c.slot ? -1 : 1, bend = BEND * (.7 + .6 * random());
  const by = [p.x + s * bend * Math.cos(HEAD), p.y + bend * Math.sin(HEAD)], to = [s * between(REACH, random()), between(DEEP, random())];
  let long = 0;
  for (let k = 0, x = p.x, y = p.y; k < 12; k++) { const t = (k + 1) / 12, u = 1 - t, nx = u * u * p.x + 2 * u * t * by[0] + t * t * to[0], ny = u * u * p.y + 2 * u * t * by[1] + t * t * to[1]; long += Math.hypot(nx - x, ny - y); x = nx; y = ny; }
  const way = c.slot ? Math.PI - HEAD : HEAD, x = c.v * Math.cos(way), y = c.v * Math.sin(way);
  return { x: p.x, y: p.y, z: p.z, q: p.q, v: [x, y, 0], w: [-y, x, 0], from: [p.x, p.y], by, to, long, gone: 0, speed: c.v, slowing: (c.v * c.v - END * END) / (2 * long), turn: c.turn, stuck: 0, down: false };
}
/** Call every step with coin i and what leave gave, until it has landed. */
export function settle(w, i, out) {
  const p = i * 4, { lin, ang, nor, rot, pos } = w;
  if (lin[p + 2] > RISE) lin[p + 2] = RISE;                 // the pile never throws it up
  if (!out.down) {
    const v = out.speed = Math.max(END, out.speed - out.slowing * STEP), moved = out.gone ? Math.hypot(pos[p] - out.at[0], pos[p + 1] - out.at[1]) : 1;
    out.stuck = moved < v * STEP * .5 ? out.stuck + 1 : 0;
    out.gone += v * STEP; out.at = [pos[p], pos[p + 1]];
    const t = Math.min(1, out.gone / out.long), u = 1 - t;
    const dx = u * (out.by[0] - out.from[0]) + t * (out.to[0] - out.by[0]), dy = u * (out.by[1] - out.from[1]) + t * (out.to[1] - out.by[1]), way = Math.atan2(dy, dx), cos = Math.cos(way), sin = Math.sin(way);
    // It falls towards the player, never against the backboard.
    const side = cos > 0 ? 1 : -1, lean = side * LEAN * t * t;
    out.turn += v * STEP;
    const q = qmul([cos * Math.sin(lean / 2), sin * Math.sin(lean / 2), 0, Math.cos(lean / 2)], onEdge(way, out.turn));
    rot.set(q, p);
    nor[p] = 2 * (q[0] * q[2] + q[3] * q[1]); nor[p + 1] = 2 * (q[1] * q[2] - q[3] * q[0]); nor[p + 2] = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
    lin[p] = v * cos; lin[p + 1] = v * sin;
    ang[p] = -v * sin; ang[p + 1] = v * cos; ang[p + 2] = 0;
    if (t < 1 && out.stuck < 5) return;
    out.down = true;
    out.side = [side * cos, side * sin];                  // the way it tips
    ang[p] = TIP * out.side[0]; ang[p + 1] = TIP * out.side[1];
    return;
  }
  const k = 1 - DRAG * STEP, nx = nor[p], ny = nor[p + 1], nz = nor[p + 2];
  lin[p] *= k; lin[p + 1] *= k;
  // Its spin as a wheel, which is what keeps it up, dies away. The rest of its turning is it falling over: never a flip, but never stuck on its edge.
  const n = (ang[p] * nx + ang[p + 1] * ny + ang[p + 2] * nz), tip = [ang[p] - n * nx, ang[p + 1] - n * ny, ang[p + 2] - n * nz], fast = Math.hypot(...tip);
  const hold = fast > TIP ? TIP / fast : 1;
  for (let a = 0; a < 3; a++) ang[p + a] = tip[a] * hold + n * k * nor[p + a];
  if (Math.abs(nz) < .8 && fast < 1) { const side = out.side; ang[p] += side[0]; ang[p + 1] += side[1]; }
}

/** Has coin i fallen over and come to rest, for the first time since it came in? This is the moment that counts for the lit spot. It may rest tilted on others. */
export function landed(w, i) {
  const p = i * 4, flat = Math.abs(w.nor[p + 2]), speed = Math.hypot(w.lin[p], w.lin[p + 1]);
  return flat > .93 && speed < 9 || flat > .5 && speed < 4 && Math.hypot(w.ang[p], w.ang[p + 1], w.ang[p + 2]) < 1.5;
}
/** Is it on the spot of light? */
export const onSpot = (w, i, time) => Math.hypot(w.pos[i * 4] - spotAt(time), w.pos[i * 4 + 1] - SPOT.y) < SPOT.r;
