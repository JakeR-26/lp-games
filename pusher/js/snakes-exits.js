// Three ways for a 2p to come out of the channels, for trying side by side (snakes.html?try). After it has left the channel only the
// physics moves a coin. The one help is the backboard: it is padded, so a coin that runs into it stops and drops instead of flying off.
import { SNAKES, PATH, rolling, rollOn, onEdge } from './snakes-machine.js';

// pace: how fast it runs down the channel, against the usual. stray: how far off the channel's line it leaves. lean: how far it tips over as it leaves,
// towards the middle, or outwards when negative: a rolling coin bends the way it leans. spin: how much it still turns as a wheel. pad: how much of its speed the backboard gives back.
// spot: the light's size and place that suit it. The differences between two coins put in the same way are small: the shelf and the pile do the rest.
export const EXITS = [
  { name: 'Steady', pace: [1.4, 1.6], stray: .16, lean: [-.08, .1], spin: 1, pad: .1, tip: 1, spot: { r: 1.27, y: 18.8 } },
  { name: 'Quick', pace: [2.1, 2.35], stray: .16, lean: [-.06, .08], spin: 1, pad: .15, tip: 1, spot: { r: 1.12, y: 19 } },
  { name: 'Wobbly', pace: [1.2, 1.4], stray: .2, lean: [-.35, .35], spin: 1, pad: .1, tip: 1.5, spot: { r: 1.2, y: 18.8 } },
];
const mid = (random, [a, b]) => a + (b - a) * random();
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const tilted = (a, lean, turn) => qmul([Math.cos(a) * Math.sin(lean / 2), Math.sin(a) * Math.sin(lean / 2), 0, Math.cos(lean / 2)], onEdge(a, turn));
/** Give a coin just put in its own way of leaving. */
export function choose(c, random, how) {
  const s = c.slot ? -1 : 1;
  return Object.assign(c, { how, pace: mid(random, how.pace), lean: s * mid(random, how.lean), stray: (random() - .5) * how.stray });
}
/** Move it down the channel, never into ahead, the coin before it. True once it is at the mouth. */
export function run(c, dt, ahead) {
  const was = c.d, done = rollOn(c, dt * c.pace);
  if (ahead && ahead.d - c.d < 2.1) { c.d = Math.max(was, ahead.d - 2.1); c.pace = Math.min(c.pace, ahead.pace); return false; }
  return done;
}
/** Where to draw it: it starts to tip at the very end. */
export function shown(c) {
  const p = rolling(c), t = Math.max(0, 1 - (PATH - c.d) / c.how.tip);
  return { ...p, q: tilted(p.a + c.stray * t, c.lean * t, c.turn) };
}
/** How it leaves the mouth, for createWorld's throwIn. */
export function leave(c) {
  const p = shown(c), v = c.v * c.pace, a = p.a + c.stray, x = v * Math.cos(a), y = v * Math.sin(a), k = c.how.spin;
  return { x: p.x, y: p.y, z: p.z, q: p.q, v: [x, y, 0], w: [-y * k, x * k, 0], how: c.how, into: y, roll: [-y * k, x * k] };
}
/** Call every step with coin i and what leave gave, until it has landed. Nothing slows it but the physics; this is only the padding on the backboard. */
export function settle(w, i, out) {
  const p = i * 4, y = w.lin[p + 1];
  if (out.into > 3 && y < out.into - 2 && w.pos[p + 1] > SNAKES.back - 1.4) {
    // It keeps its run along the board and its roll, and is turned to face along it, but is not thrown back or up.
    w.lin[p + 1] = -out.how.pad * out.into; w.lin[p + 2] = Math.min(0, w.lin[p + 2]);
    w.ang[p] = out.roll[0]; w.ang[p + 1] = out.roll[1]; w.ang[p + 2] *= .5;
  }
  out.into = w.lin[p + 1]; out.roll = [w.ang[p], w.ang[p + 1]];
}
