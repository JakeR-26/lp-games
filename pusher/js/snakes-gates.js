// Three things for a 2p to roll into, for trying side by side (snakes.html?try): each throws the dice when it takes a coin.
// What they do is here, with no drawing; their look is in snakes-gates-look.js.
import { STEP } from './physics.js';

// reach: how far each side of the middle it slides. seconds: how long there and back takes. half: how far from its middle a coin may be and still go in.
// chew: how long its mouth takes to open and shut, and for what share of that it is open. busy: how long it is shut after taking a coin. rolls: when in that time the dice is thrown.
export const GATES = [
  { name: 'Snake', kind: 'snake', reach: 6.6, seconds: 5, half: .85, chew: [1.6, .5], busy: 1.5, rolls: 1.1, say: 'ROLL A 2p INTO THE SNAKE!', how: 'Tap a slot. Feed the snake while its mouth is open!' },
  { name: 'Dice cup', kind: 'cup', reach: 8, seconds: 3.7, half: .85, busy: 1.5, rolls: .8, say: 'ROLL A 2p INTO THE CUP!', how: 'Tap a slot. Roll a 2p into the dice cup!' },
  { name: 'Fixed', kind: 'fixed', places: [-4.4, 4.4], half: .38, busy: .9, rolls: .5, say: 'ROLL A 2p INTO A MOUTH!', how: 'Tap a slot. Roll a 2p into a snake\u2019s mouth!' },
];
/** clock runs while it slides. since: how long ago it took a coin, and at: which of its places took it. */
export const newGate = how => ({ how, clock: 0, since: 99, at: 0, owed: false });
/** Where its openings are now. */
export const places = g => g.how.places ?? [g.how.reach * Math.sin(g.clock * 2 * Math.PI / g.how.seconds)];
/** How far open it is, 0 to 1. A coin goes in from half open. */
export function openness(g) {
  if (g.since < g.how.busy) return g.how.kind === 'snake' ? Math.max(0, 1 - g.since * 14) : 1;
  if (!g.how.chew) return 1;
  const [every, share] = g.how.chew;
  return Math.max(0, Math.min(1, .5 + 1.8 * (Math.cos(g.clock * 2 * Math.PI / every) - Math.cos(Math.PI * share))));
}
/** One step. True at the moment the dice is to be thrown. */
export function moveGate(g) {
  g.since += STEP;
  if (g.since >= g.how.busy || g.how.kind === 'snake') g.clock += STEP;
  if (!g.owed || g.since < g.how.rolls) return false;
  g.owed = false; return true;
}
/** Does coin i go in? It has one chance, as it reaches the backboard, and only if it is still up on its edge and rolling at it, not along it. out is what leave gave for it. */
export function takes(g, w, i, out) {
  const p = i * 4;
  if (out.met || w.pos[p + 1] < 19.6) return false;
  out.met = true;
  if (g.since < g.how.busy || w.lin[p + 1] < Math.max(6, Math.abs(w.lin[p])) || Math.abs(w.nor[p + 2]) > .6 || w.pos[p + 2] > 3.6 || openness(g) < .5) return false;
  const at = places(g).findIndex(x => Math.abs(w.pos[p] - x) < g.how.half);
  if (at < 0) return false;
  g.since = 0; g.at = at; g.owed = true;
  return true;
}
