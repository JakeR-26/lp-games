// The PIGGIES cabinet: its shapes, and which picture goes on each. view.js draws it.
import { onBoard } from './physics.js';
import { mesher, norm, cross } from './view.js';
import { PART, TOY, MOODS, BUNDLES, BADGES, pigArt, pigSign, toyArt } from './piggies-art.js';

const PINK = [.80, .035, .30], PURPLE = [.16, .03, .42], NIGHT = [.03, .008, .07], GOLD = [1, .62, .12], STEEL = [.30, .24, .52], CHROME = [.95, .95, 1], NONE = [0, 0, 0];
const PAINT = 0, METAL = 1, LIT = 3, CLEAR = 4, BULB = 5, HALO = 6, GLOSS = 7, NEON = 8, PRINT = 9, BACKDROP = 10;
const SIGN = 6.4;                      // height of the sign
export const BADGE = { r: 1.7, h: .2 }, BUNDLE = { r: 1.7, h: .32 };   // the prizes, as the physics sees them

/** Where the light bulbs are: round the sign, then along the front. */
function bulbs(M) {
  const [y, z] = M.top.high, X = M.halfW - .55, hi = z + SIGN - .42, lo = z + .12, list = [];
  const put = (x, h) => list.push({ at: [x, y - .1, h], n: [0, -1, 0], r: .3 });
  for (let i = 0; i <= 16; i++) put(-X + i * X / 8, hi);
  for (let i = 1; i <= 3; i++) put(X, hi + (lo - hi) * i / 4);
  for (let i = 16; i >= 0; i--) put(-X + i * X / 8, lo);
  for (let i = 3; i >= 1; i--) put(-X, hi + (lo - hi) * i / 4);
  const n = norm([0, -.6, .8]);
  for (let i = 0; i <= 24; i++) list.push({ at: [-15.6 + i * 1.3, -M.frontY - .3, -2.36], n, r: .33 });
  return list;
}
function dome(quad, { at, n, r }, id) {
  const u = norm(cross(Math.abs(n[2]) > .9 ? [0, 1, 0] : [0, 0, 1], n)), w = cross(n, u), N = 10;
  const p = (a, e) => at.map((c, i) => c + r * (Math.cos(e) * (Math.cos(a) * u[i] + Math.sin(a) * w[i]) + Math.sin(e) * n[i]));
  for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) {
    const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI, e = k * Math.PI / 6, f = (k + 1) * Math.PI / 6 - (k === 2 ? .02 : 0);
    quad(p(a, e), p(b, e), p(b, f), p(a, f), NONE, BULB, [id, 0, 0, 0]);
  }
}
/** A soft light round a point. id is its place in the chase, or -1 for steady; hue 0 is warm, 1 is for the slots. */
function halo(quad, c, u, w, r, id, hue = 0) {
  const p = (a, b) => c.map((x, i) => x + r * (a * u[i] + b * w[i]));
  quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [id, hue, 0], HALO, [-1, -1, 2, 2]);
}

function machine(M) {
  const { v, quad, box, tri } = mesher(), W = M.halfW, G = W + M.gutterW, F = -M.frontY, B = M.back, Y = M.rampY, Z = M.rampZ;
  const { low, high } = M.top, O = G + 2.6, ey = high[0], ez = high[1];
  // The bed and its front edge
  quad([-W, Y, 0], [W, Y, 0], [W, B, 0], [-W, B, 0], STEEL, METAL);
  quad([-W, 0, Z], [W, 0, Z], [W, Y, 0], [-W, Y, 0], STEEL, METAL);
  quad([-W, 0, -7], [W, 0, -7], [W, 0, Z - .3], [-W, 0, Z - .3], PURPLE);
  quad([-W, -.01, Z - .3], [W, -.01, Z - .3], [W, 0, Z], [-W, 0, Z], GOLD, METAL);
  for (const s of [-1, 1]) {
    const flip = p => s > 0 ? p : [p[1], p[0], p[3], p[2]], x0 = s < 0 ? -G : W, x1 = s < 0 ? -W : G, o0 = s < 0 ? -O : G, o1 = s < 0 ? -G : O;
    quad(...(s > 0 ? [[W, 0, 0], [W, Y, 0], [W, Y, 0], [W, 0, Z]] : [[-W, Y, 0], [-W, 0, 0], [-W, 0, Z], [-W, Y, 0]]), NIGHT);
    quad(...flip([[s * W, 0, -7], [s * W, M.gutterY, -7], [s * W, M.gutterY, 0], [s * W, 0, 0]]), NIGHT);
    quad(...flip([[s * G, M.gutterY, -7], [s * G, F, -7], [s * G, F, 1.7], [s * G, M.gutterY, 1.7]]), PINK);
    quad([x0, M.gutterY, -7], [x1, M.gutterY, -7], [x1, M.gutterY, 1.7], [x0, M.gutterY, 1.7], PURPLE);
    // The rails beside the coins, with a strip of light along the inside
    box(x0, x1, M.gutterY, B, -1, 1.7, PURPLE, PAINT);
    quad([x1, M.gutterY, 1.71], [x1, B, 1.71], [x0, B, 1.71], [x0, M.gutterY, 1.71], NONE, PRINT, PART.rail);
    const n0 = s < 0 ? -W - .34 : W, n1 = s < 0 ? -W : W + .34;
    box(n0, n1, M.gutterY - .1, B, 1.7, 1.95, NONE, NEON);
    box(o0, o1, F - .6, B, -22, 1.7, PINK, GLOSS);
    box(o0 + (s < 0 ? 2.3 : 0), o1 - (s < 0 ? 0 : 2.3), F - .6, B, 1.7, 1.95, NONE, NEON);
    // The tall sides beside the board
    box(s < 0 ? -O : W, s < 0 ? -W : O, B, ey + 1, -1, ez + SIGN + 1, PINK, GLOSS);
    box(n0, n1, B - .2, B, 1.7, ez + SIGN + 1, NONE, NEON);
  }
  quad([-W, B, 0], [W, B, 0], [W, B, M.lipZ - .1], [-W, B, M.lipZ - .1], NIGHT);
  quad([-W, B - .02, M.lipZ - .1], [W, B - .02, M.lipZ - .1], [W, B, M.lipZ], [-W, B, M.lipZ], GOLD, METAL);
  const end = onBoard(M.boardLen);
  quad([-W, B, M.lipZ], [W, B, M.lipZ], [W, end.y, end.z], [-W, end.y, end.z], NONE, PRINT, PART.board);
  quad([-W, low[0], low[1] - .1], [W, low[0], low[1] - .1], [W, ey, ez - 1], [-W, ey, ez - 1], NONE, PRINT, PART.tray);
  // Lane walls
  for (const p of M.pegs) if (p.to) {
    const a = onBoard(p.s), b = onBoard(p.to), c = onBoard(p.s, M.glass + .1), d = onBoard(p.to, M.glass + .1), l = p.x - p.r, r = p.x + p.r;
    quad([l, c.y, c.z], [r, c.y, c.z], [r, d.y, d.z], [l, d.y, d.z], GOLD, METAL);
    quad([l, a.y, a.z], [l, c.y, c.z], [l, d.y, d.z], [l, b.y, b.z], GOLD, METAL);
    quad([r, c.y, c.z], [r, a.y, a.z], [r, b.y, b.z], [r, d.y, d.z], GOLD, METAL);
    quad([l, b.y, b.z], [l, d.y, d.z], [r, d.y, d.z], [r, b.y, b.z], GOLD, METAL);
  }
  // Pegs, with bright gold heads
  for (const p of M.pegs) if (!p.to) {
    const P = onBoard(p.s), Q = onBoard(p.s, M.glass + .1), r = (p.r ?? M.pegR) + .04, N = 12;
    const put = (o, k, q) => { const t = k / N * 2 * Math.PI; return [p.x + q * Math.cos(t), o.y + Math.sin(M.lean) * q * Math.sin(t), o.z + Math.cos(M.lean) * q * Math.sin(t)]; };
    for (let i = 0; i < N; i++) {
      quad(put(P, i, r), put(P, i + 1, r), put(Q, i + 1, r), put(Q, i, r), CHROME, METAL);
      tri([p.x, Q.y, Q.z], put(Q, i, r), put(Q, i + 1, r), BULB, [[-1, 0], [-1, 0], [-1, 0]]);
    }
  }
  // The front: a rail with lights on, then the panel with the slots
  box(-O, O, F - .6, F, -22, -2.4, PINK, GLOSS, GOLD, METAL);
  const { y, z, dy, dz } = M.console, at = (t, up = 0) => [y + dy * t + up * .4, z + dz * t + up];
  quad([-O, ...at(1)], [O, ...at(1)], [O, ...at(0)], [-O, ...at(0)], NONE, PRINT, PART.front);
  quad([-O, ...at(1).map((q, i) => q - i * 14)], [O, ...at(1).map((q, i) => q - i * 14)], [O, ...at(1)], [-O, ...at(1)], PURPLE);
  bulbs(M).forEach((b, i) => dome(quad, b, i));
  quad([-160, 12, -62], [160, 12, -62], [160, 78, 66], [-160, 78, 66], NONE, BACKDROP);      // leans back to face the camera
  return v;
}
function shelf(M) {
  const { v, quad } = mesher(), W = M.halfW - .02, Z = M.shelfZ;
  quad([-W, 0, Z], [W, 0, Z], [W, 11, Z], [-W, 11, Z], STEEL, METAL);
  quad([-W, 0, .03], [W, 0, .03], [W, 0, Z - .07], [-W, 0, Z - .07], NONE, PRINT, PART.shelf);
  quad([-W, -.01, Z - .09], [W, -.01, Z - .09], [W, -.01, Z], [-W, -.01, Z], GOLD, METAL);
  return v;
}
function sign(M) {
  const { v, quad } = mesher(), W = M.halfW, [y, z] = M.top.high;
  quad([-W, y, z - 1], [W, y, z - 1], [W, y, z + SIGN], [-W, y, z + SIGN], NONE, LIT, [0, 0, 1, 1]);
  return v;
}
/** Each letter behind its lane, unlit then lit. */
function letters(M) {
  const { v, quad } = mesher(), a = onBoard(M.laneS[0], .012), b = onBoard(M.laneS[1], .012);
  for (const l of M.lanes) if (l.letter >= 0) for (const lit of [0, 1])
    quad([l.from, a.y, a.z], [l.to, a.y, a.z], [l.to, b.y, b.z], [l.from, b.y, b.z], NONE, lit ? LIT : PRINT, PART.letter(l.letter, lit));
  return v;
}
/** The clear tray and the lip that turns coins down behind the glass, each with a lit edge. */
function clear(M) {
  const { v, quad } = mesher(), W = M.halfW, { low, high, lipLow, lipHigh } = M.top;
  quad([-W, ...low], [W, ...low], [W, ...high], [-W, ...high], NONE, CLEAR);
  quad([-W, ...lipLow], [W, ...lipLow], [W, ...lipHigh], [-W, ...lipHigh], NONE, CLEAR);
  quad([-W, lipLow[0], lipLow[1] - .16], [W, lipLow[0], lipLow[1] - .16], [W, lipLow[0], lipLow[1] + .06], [-W, lipLow[0], lipLow[1] + .06], NONE, NEON);
  return v;
}
/** The pig on the board, once for each mood. */
function pig(M) {
  const { v, quad } = mesher(), a = onBoard(5.35, .02), b = onBoard(12.15, .02), w = 3.4;
  MOODS.forEach((_, i) => quad([-w, a.y, a.z], [w, a.y, a.z], [w, b.y, b.z], [-w, b.y, b.z], NONE, PRINT, TOY.pig(i)));
  return v;
}
/** Soft light: round every bulb, then one for each letter, then one for each slot. */
function halos(M) {
  const { v, quad } = mesher(), all = bulbs(M), X = [1, 0, 0], up = [0, Math.sin(M.lean), Math.cos(M.lean)], { y, z, dy, dz } = M.console;
  all.forEach((b, i) => halo(quad, b.at.map((c, k) => c + b.n[k] * .35), X, norm(cross(b.n, X)), 1.25, i));
  for (const l of M.lanes) if (l.letter >= 0) { const p = onBoard((M.laneS[0] + M.laneS[1]) / 2, .45); halo(quad, [(l.from + l.to) / 2, p.y, p.z], X, up, 2.7, -1); }
  M.slots.forEach((x, i) => halo(quad, [x, y + dy * .5, z + dz * .5 + .25], X, norm([0, -dy, -dz]), 3.6, i, 1));
  return { v, bulbs: all.length };
}
/** Badges, then bundles of tickets, each lying flat about its middle. */
function toys() {
  const { v, quad, tri } = mesher(), parts = [];
  BADGES.forEach((_, id) => {
    const from = v.length / 12, { r, h } = BADGE, N = 28, [u, w, U] = TOY.badge(id);
    for (let i = 0; i < N; i++) {
      const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI, p = (t, q, z) => [Math.cos(t) * q, Math.sin(t) * q, z], uv = (t, s) => [u + U / 2 + s * Math.cos(t) * U / 2, w + U / 2 - Math.sin(t) * U / 2], q = r - .05;
      tri([0, 0, h], p(a, q, h), p(b, q, h), PRINT, [[u + U / 2, w + U / 2], uv(a, 1), uv(b, 1)]);
      tri([0, 0, -h], p(b, q, -h), p(a, q, -h), PRINT, [[u + U / 2, w + U / 2], uv(b, -1), uv(a, -1)]);
      quad(p(a, r, -h * .6), p(b, r, -h * .6), p(b, r, h * .6), p(a, r, h * .6), GOLD, METAL);
      quad(p(a, r, h * .6), p(b, r, h * .6), p(b, q, h), p(a, q, h), GOLD, METAL); quad(p(a, q, -h), p(b, q, -h), p(b, r, -h * .6), p(a, r, -h * .6), GOLD, METAL);
    }
    parts.push([from, v.length / 12 - from]);
  });
  BUNDLES.forEach((_, i) => {
    const from = v.length / 12, X = 1.62, Y = 1.09, h = BUNDLE.h, top = TOY.bundle(i), side = TOY.edge;
    quad([-X, -Y, h], [X, -Y, h], [X, Y, h], [-X, Y, h], NONE, PRINT, top);
    quad([X, -Y, -h], [-X, -Y, -h], [-X, Y, -h], [X, Y, -h], NONE, PRINT, top);
    quad([-X, -Y, -h], [X, -Y, -h], [X, -Y, h], [-X, -Y, h], NONE, PRINT, side); quad([X, Y, -h], [-X, Y, -h], [-X, Y, h], [X, Y, h], NONE, PRINT, side);
    quad([X, -Y, -h], [X, Y, -h], [X, Y, h], [X, -Y, h], NONE, PRINT, side); quad([-X, Y, -h], [-X, -Y, -h], [-X, -Y, h], [-X, Y, h], NONE, PRINT, side);
    parts.push([from, v.length / 12 - from]);
  });
  return { v, parts };
}

export const CABINET = { machine, shelf, sign, letters, clear, pig, halos, toys, art: pigArt, toyArt, signArt: pigSign, signHeight: SIGN };
