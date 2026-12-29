// The PIGGIES machine: everything about its shape, so the physics, the picture and the rules agree.
// A coin is shot from one of three slots at the front, up over the machine, onto a clear tray at the top. It slides
// down the tray onto the peg board, through a letter or past them all, and out onto the moving shelf.
import { M, onBoard } from './physics.js';

export const LETTERS = [...'PIGGIES'];
export const SLOTS = [-7.7, 0, 7.7];                  // where the coin slots are, across
const LANE = 2 * M.halfW / 9;                          // nine equal lanes: the seven letters, with a way past at each side
const FROM = 1.7, TO = 4.3, WALL = .08;                // lane walls: up the board, and half their thickness

/** The lanes from left to right. letter is 0 to 6, or -1 for a way past. */
export const LANES = Array.from({ length: 9 }, (_, i) => ({ from: i * LANE - M.halfW, to: (i + 1) * LANE - M.halfW, letter: i > 0 && i < 8 ? i - 1 : -1 }));
const laneAt = across => LANES.find(l => across < l.to) ?? LANES[LANES.length - 1];
const PASS_S = FROM + .5;          // a coin has gone through a lane when its middle gets this low
const sL = Math.sin(M.lean), cL = Math.cos(M.lean);
/** Where coin i has got to: the lane it has just come down through, 'out' if it fell in front of the glass, or null while it is on its way. */
export function wayDown(w, i) {
  const p = i * 4, y = w.pos[p + 1] - M.back, z = w.pos[p + 2] - M.lipZ, off = z * sL - y * cL, up = y * sL + z * cL;
  if (w.lin[p + 2] >= 0) return null;                    // still rising from its slot, in front of the glass
  if (off < .5 && up < PASS_S && y > 0) return laneAt(w.pos[p]);
  return z < 0 || (off > 2 && up < 2 && y < 0) ? 'out' : null;
}

const pegs = LANES.slice(1).map(l => ({ x: l.from, s: FROM, to: TO, r: WALL }));
// Four rows of pegs, a lane apart. Bumps on the side walls turn coins back in, or nearly half of an outer slot's coins
// would run down the wall and miss. Together these give every letter about the same share: tests/pusher-piggies.test.js.
for (let row = 0; row < 4; row++) {
  const up = 6.5 + row * 2.2, over = row % 2 === 0;
  for (let k = -5; k <= 5; k++) {
    const across = (k + (over ? 0 : .5)) * LANE;
    if (Math.abs(across) < 9.7) pegs.push({ x: across, s: up });
  }
  if (over) pegs.push({ x: -M.halfW, s: up, r: .6 }, { x: M.halfW, s: up, r: .6 });
}

const LEN = 15, T = onBoard(LEN), H = onBoard(LEN, M.glass), rad = Math.PI / 180;
const way = deg => [Math.cos(deg * rad), Math.sin(deg * rad)];
const tray = way(33), hood = way(102), end = 7, lip = 2.4;
const past = (p, d, k) => [p.y + d[0] * k, p.z + d[1] * k];
export const PIG = {
  ...M, gutterY: 5.6, ghosts: true, boardLen: LEN, pegs, slots: SLOTS, lanes: LANES, laneS: [FROM, TO],
  // The sloping front the slots are in: its top edge, how it runs down towards the player, and half the width of it and of a slot's plate.
  console: { y: -3.6, z: -2.4, dy: -5.4, dz: -2.4, halfW: M.halfW + M.gutterW + 2.6, plate: 2.9 },
  // The clear parts, as [y, z], for the picture.
  top: { low: [T.y, T.z], high: past(T, tray, end), lipLow: [H.y, H.z], lipHigh: past(H, hood, lip) },
  slabs: [
    { at: [T.y, T.z], along: tray, len: end, face: [-tray[1], tray[0]] },                             // the clear tray
    { at: [H.y, H.z], along: hood, len: lip, face: [hood[1], -hood[0]] },                             // a lip that turns coins down behind the glass
    { at: [T.y + tray[0] * end, T.z + tray[1] * end - .5], along: [0, 1], len: 7, face: [-1, 0] },    // the back of the tray
  ],
};

export const START = { y: -5.2, z: -2.6 };              // where a coin leaves the slot
/** How to throw a coin from a slot so that it comes down on the tray, turning over once on the way. */
export function launch(slot, random) {
  const g = 290, spread = () => random() + random() - 1;          // gravity as in physics.c
  const d = 3.4 + spread() * .5, to = { y: T.y + tray[0] * d, z: T.z + tray[1] * d + .3 };
  const rise = to.z + 2.6 - START.z, up = Math.sqrt(2 * g * rise), t = up / g + Math.sqrt(2 * 2.6 / g);
  const x0 = SLOTS[slot], land = x0 + spread() * 2.4;
  const flat = 33 * rad + spread() * .15;                          // lies as the tray does
  return {
    x: x0, y: START.y, z: START.z, q: [Math.sin(flat / 2), 0, 0, Math.cos(flat / 2)],
    v: [(land - x0) / t, (to.y - START.y) / t, up], w: [2 * Math.PI / t, spread() * .5, spread() * .5],
  };
}

export const STUCK_S = 5;                                // no coin takes this long to reach the letters unless it is wedged
/** Knock a wedged coin back up the tray, to slide down again. */
export function knock(w, i, random) {
  const p = i * 4;
  w.lin[p] = (random() - .5) * 20; w.lin[p + 1] = 22; w.lin[p + 2] = 32;
}
