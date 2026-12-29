// The Snakes and Ladders cabinet: its shapes, and which picture goes on each. view.js draws it, with the dice and the lit squares drawn from here.
import { mesher, norm, cross } from './view.js';
import { METAL, LIT, CLEAR, GLOSS, NEON, PRINT, BACKDROP, LAMP, dome, halo, disc, bundles } from './kit.js';
import { SNAKES, PATH, APRON, PANEL, TILL, TILL_SIZE, along, onBack, onPanel } from './snakes-machine.js';
import { PART, TOY, LAMPS, HALF_SQUARE, squareAt, tileAt, boardArt, signArt, displayArt, tillArt, toyArt } from './snakes-art.js';

const GREEN = [.004, .155, .065], DEEP = [.004, .06, .032], NIGHT = [.004, .025, .015], GOLD = [1, .62, .12], STEEL = [.26, .36, .33], RED = [.62, .02, .04], RAIL = [.62, .66, .74], NONE = [0, 0, 0];
export const CHIP = { r: 1.7, h: .2 };               // the free roll chip, as the physics sees it
const FROM = 1.7;                                      // the start of a channel is hidden in the slot's box
const BW = SNAKES.boardW, RIM = .7, TOP = SNAKES.sign[1];
const P = (x, s, off = 0) => { const p = onBack(s, off); return [x, p.y, p.z]; };

/** The lights: up both sides of the backboard and along the top, then along the front. */
function bulbs(M) {
  const list = [], n = norm([0, -Math.cos(M.lean), Math.sin(M.lean)]), X = BW + 1.15;
  const put = (x, s) => list.push({ at: P(x, s, RIM), n, r: .34 });
  for (let s = 1; s < TOP + .5; s += 1.5) put(-X, s);
  for (let i = 0; i <= 18; i++) put(-X + i * X / 9, TOP + .75);
  for (let s = 1 + 1.5 * Math.floor((TOP - .5) / 1.5); s >= 1; s -= 1.5) put(X, s);
  for (let i = 0; i <= 22; i++) list.push({ at: [-14.3 + i * 1.3, -M.frontY - .3, (M.trayZ ? APRON[0][1] : -2.4) + .04], n: norm([0, -.6, .8]), r: .33 });
  return list;
}
/** A place on the clear cover this high up: away and up. */
const sheetAt = (M, z) => [M.screen.y + (z - M.screen.lo) * Math.tan(M.screen.lean), z];
function machine(M) {
  const { v, quad, box } = mesher(), W = M.halfW, G = W + M.gutterW, F = -M.frontY, B = M.back, Y = M.rampY, Z = M.rampZ, O = G + 2.6, R = BW + 2.1;
  const real = !!M.trayZ, DECK = real ? [.30, .02, .025] : STEEL, RZ = real ? APRON[0][1] : -2.4;
  quad([-W, Y, 0], [W, Y, 0], [W, B, 0], [-W, B, 0], DECK, METAL);
  quad([-W, 0, Z], [W, 0, Z], [W, Y, 0], [-W, Y, 0], DECK, METAL);
  quad([-W, 0, -7], [W, 0, -7], [W, 0, Z - .3], [-W, 0, Z - .3], DEEP);
  quad([-W, -.01, Z - .3], [W, -.01, Z - .3], [W, 0, Z], [-W, 0, Z], GOLD, METAL);
  // The part of the side panels' picture for a piece of them, from a to b across and c to d away. The picture lies on its side: away from the player is to its right.
  const side = (a, b, c, d) => { const [u, w, U, T] = PART.side, from = a < 0 ? -O : W, k = O - W, f = y => (y - F + .6) / (B + 4.5 - F); return [u + U * f(c), w + T * (a - from) / k, U * (f(d) - f(c)), T * (b - a) / k]; };
  for (const s of [-1, 1]) {
    // Shapes are given for the left and mirrored for the right, which turns their corners the other way round.
    const put = (a, b, c, d, ...look) => { const m = p => [-s * p[0], p[1], p[2]]; if (s < 0) quad(a, b, c, d, ...look); else quad(m(b), m(a), m(d), m(c), ...look); };
    const x0 = s < 0 ? -G : W, x1 = s < 0 ? -W : G, o0 = s < 0 ? -O : G, o1 = s < 0 ? -G : O;
    put([-W, Y, 0], [-W, 0, 0], [-W, 0, Z], [-W, Y, 0], NIGHT);
    put([-W, M.gutterY, -7], [-W, 0, -7], [-W, 0, 0], [-W, M.gutterY, 0], NIGHT);
    put([-G, F, -7], [-G, M.gutterY, -7], [-G, M.gutterY, 1.7], [-G, F, 1.7], GREEN);
    quad([x0, M.gutterY, -7], [x1, M.gutterY, -7], [x1, M.gutterY, 1.7], [x0, M.gutterY, 1.7], DEEP);
    box(x0, x1, M.gutterY, B, -1, 1.7, DEEP);
    if (real) for (const [a, b, c, d] of [[x0, x1, M.gutterY, B], [o0, o1, F - .6, B + 3.9]]) quad([b, c, 1.72], [b, d, 1.72], [a, d, 1.72], [a, c, 1.72], NONE, PRINT, side(a, b, c, d));
    else quad([x1, M.gutterY, 1.71], [x1, B, 1.71], [x0, B, 1.71], [x0, M.gutterY, 1.71], NONE, PRINT, PART.rail);
    box(s < 0 ? -W - .3 : W, s < 0 ? -W : W + .3, M.gutterY - .1, B, 1.7, 1.95, NONE, NEON);
    box(o0, o1, F - .6, B + 4, -22, 1.7, GREEN, GLOSS);
    box(s < 0 ? -O : O - .3, s < 0 ? -O + .3 : O, F - .6, B, 1.7, 1.95, NONE, NEON);
    // The channel: a floor, a metal wall outside, and what holds it up
    const N = 12, END = real ? PATH + .95 : PATH, bit = d => { const p = along(d), nx = -Math.sin(p.a), ny = Math.cos(p.a), low = !real && p.x < -W + .2 ? 1.6 : p.z - .4; return { z: p.z, low, out: [p.x + nx * .34, p.y + ny * .34], far: [p.x + nx * .62, p.y + ny * .62], in: [p.x - nx * .34, p.y - ny * .34] }; };
    for (let k = 0; k < N; k++) {
      const a = bit(FROM + (END - FROM) * k / N), b = bit(FROM + (END - FROM) * (k + 1) / N), H = 1.25;
      put([...a.out, a.z], [...a.in, a.z], [...b.in, b.z], [...b.out, b.z], RAIL, METAL);
      put([...a.in, a.low], [...b.in, b.low], [...b.in, b.z + .3], [...a.in, a.z + .3], RAIL, METAL);
      if (real) { const [u, w, U, T] = PART.wall; put([...a.out, a.z], [...b.out, b.z], [...b.out, b.z + H], [...a.out, a.z + H], NONE, PRINT, [u + U * k / N, w, U / N, T]); }
      else put([...a.out, a.z], [...b.out, b.z], [...b.out, b.z + H], [...a.out, a.z + H], RAIL, METAL);
      put([...a.far, a.z + H], [...a.out, a.z + H], [...b.out, b.z + H], [...b.far, b.z + H], [.95, .95, 1], METAL);
      put([...b.far, b.low], [...a.far, a.low], [...a.far, a.z + H], [...b.far, b.z + H], RAIL, METAL);
    }
    // The slot's box, with the slot on its sloping top
    const [bl, br, tr, tl] = M.plates[0], q = p => [p[0], p[1], 1.6];
    for (const e of [[bl, br], [br, tr], [tr, tl], [tl, bl]]) put(q(e[0]), q(e[1]), e[1], e[0], real ? RAIL : RED, real ? METAL : GLOSS);
    const m = p => [-s * p[0], p[1], p[2]], top = s < 0 ? [bl, br, tr, tl] : [m(br), m(bl), m(tl), m(tr)];
    if (!real) quad(...top, NONE, PRINT, PART.slot);
    else for (let k = 0; k < 10; k++) {        // in strips, so the picture narrows evenly with it
      const on = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t), [u, w, U, T] = PART.chute, [a, b, c, d] = top;
      quad(on(a, d, k / 10), on(b, c, k / 10), on(b, c, (k + 1) / 10), on(a, d, (k + 1) / 10), NONE, PRINT, [u, w + T * (9 - k) / 10, U, T / 10]);
    }
    // The frame beside the backboard
    const L = (x, a, off) => P(x, a, off);
    put(L(-R, -1, RIM), L(-BW, -1, RIM), L(-BW, TOP, RIM), L(-R, TOP, RIM), GREEN, GLOSS);
    put(L(-BW, -1, RIM), L(-BW, -1, 0), L(-BW, TOP, 0), L(-BW, TOP, RIM), NONE, NEON);
    put(L(-R, -1, -6), L(-R, -1, RIM), L(-R, TOP + 1.5, RIM), L(-R, TOP + 1.5, -6), DEEP, GLOSS);
  }
  quad([-W, B, 0], [W, B, 0], [W, B, M.lipZ], [-W, B, M.lipZ], NIGHT);
  const back = (a, b, part, kind = PRINT) => quad(P(-BW, a), P(BW, a), P(BW, b), P(-BW, b), NONE, kind, part);
  back(M.base ?? -.05, M.dice[0], real ? PART.says : PART.base);
  if (M.base) quad(P(-BW, -.05), P(BW, -.05), P(BW, M.base), P(-BW, M.base), DEEP);
  quad(P(-BW, M.dice[1]), P(BW, M.dice[1]), P(BW, M.board[0]), P(-BW, M.board[0]), GOLD, METAL);
  back(M.board[0], M.board[1], PART.board);
  quad(P(-BW, M.board[1]), P(BW, M.board[1]), P(BW, M.sign[0]), P(-BW, M.sign[0]), GOLD, METAL);
  quad(P(-R, TOP, RIM), P(R, TOP, RIM), P(R, TOP + 1.5, RIM), P(-R, TOP + 1.5, RIM), GREEN, GLOSS);
  quad(P(-BW, TOP, 0), P(BW, TOP, 0), P(BW, TOP, RIM), P(-BW, TOP, RIM), NONE, NEON);
  // The front rail
  box(-O, O, F - .6, F, -22, RZ, GREEN, GLOSS, GOLD, METAL);
  if (real) {
    // Sloping metal under the edge and down both sides, folded where they meet, to the metal tray in the middle. Then the front of the machine.
    const { y, z, drop, w: X, rise } = M.slide, T = M.trayZ, H = z - drop, [[ay, az], [by, bz]] = APRON, SHEEN = [.40, .42, .46], g = M.screen, LIP = .16;
    const fold = X + (z - H) / rise * (G - X), LINE = [.10, .11, .13], SHINE = [.95, .97, 1];
    quad([-X, -y, H], [X, -y, H], [fold, 0, z], [-fold, 0, z], NONE, PRINT, PART.slide);
    quad([-X, -y, T], [X, -y, T], [X, -y, H], [-X, -y, H], NONE, PRINT, PART.lip);
    quad([-X, F, T], [X, F, T], [X, -y, T], [-X, -y, T], NONE, PRINT, PART.tray);
    for (const s of [-1, 1]) {
      const put = (a, b, c, d, ...look) => { const m = p => [-s * p[0], p[1], p[2]]; if (s < 0) quad(a, b, c, d, ...look); else quad(m(b), m(a), m(d), m(c), ...look); };
      put([-G, F, H + rise], [-X, F, H], [-X, -y, H], [-fold, 0, z], NONE, PRINT, PART.funnel);
      put([-G, F, H + rise], [-fold, 0, z], [-fold, 0, z], [-G, 0, H + rise], NONE, PRINT, PART.funnel);
      put([-X, F, T], [-X, -y, T], [-X, -y, H], [-X, F, H], NONE, PRINT, PART.lip);
      put([-G, F - .01, az], [-X, F - .01, az], [-X, F - .01, H], [-G, F - .01, H + rise], [.5, .53, .58], GLOSS);
      // The fold, and the tray's rounded lip
      put([-X - .05, -y - .05, H + .04], [-X + .05, -y - .05, H + .04], [-fold + .07, -.02, z + .05], [-fold - .07, -.02, z + .05], LINE, GLOSS);
      put([-X - LIP, F, H + .1], [-X, F, H + .05], [-X, -y, H + .05], [-X - LIP, -y, H + .1], SHINE, METAL);
    }
    quad([-X, -y, H + .05], [X, -y, H + .05], [X, -y + LIP, H + .22], [-X, -y + LIP, H + .22], SHINE, METAL);
    for (const s of [-1, 1]) { const a = s < 0 ? -G : W, b = s < 0 ? -W : G; quad([a, .01, -9], [b, .01, -9], [b, .01, 0], [a, .01, 0], SHEEN, GLOSS); }
    box(-G, G, F - .3, F, T, az + .12, SHINE, METAL);
    quad([-O, by, bz], [O, by, bz], [O, ay, az], [-O, ay, az], GREEN, GLOSS);
    quad([-O, by, bz], [O, by, bz], [O, by, bz + .12], [-O, by, bz + .12], GOLD, METAL);
    quad([-O, by, -22], [O, by, -22], [O, by, bz], [-O, by, bz], DEEP, GLOSS);
    // The panels either side of the tray, part of the front of the machine: flat, with a gold edge along the top and beside the tray
    for (const s of [-1, 1]) {
      const { from, to, tall } = PANEL, a = s < 0 ? -to : from, b = s < 0 ? -from : to, p = onPanel, e = .14, D = -.4, l = s < 0 ? a : a + e, r = s < 0 ? b - e : b, x = s * from, [, Y] = p(x, tall);
      quad(p(a, 0), p(b, 0), p(b, tall), p(a, tall), GOLD, METAL);
      quad(p(l, 0, .02), p(r, 0, .02), p(r, tall - e, .02), p(l, tall - e, .02), GREEN, GLOSS);
      quad([a, F - .05, az], [b, F - .05, az], p(b, 0), p(a, 0), GREEN, GLOSS);
      const wall = [[x, F, H], [x, Y, H], p(x, tall, D), p(x, 0, D)], edge = [p(x, 0, D), p(x, tall, D), p(x, tall), p(x, 0)];
      quad(...(s < 0 ? wall : wall.reverse()), DEEP, GLOSS); quad(...(s < 0 ? edge : edge.reverse()), GOLD, METAL);
    }
    // What holds the clear cover: a cheek of the cabinet each side, from it back to the backboard, and a metal bar along its top
    const EDGE = [.75, .78, .84], [ly, lz] = sheetAt(M, 1.7), [hy, hz] = sheetAt(M, g.hi), e = onBack(.9, .1);
    for (const s of [-1, 1]) {
      const put = (a, b, c, d, ...look) => { const m = p => [-s * p[0], p[1], p[2]]; if (s < 0) quad(a, b, c, d, ...look); else quad(m(b), m(a), m(d), m(c), ...look); };
      put([-W, ly, lz], [-W, e.y, lz], [-W, e.y, e.z], [-W, hy, hz], DEEP, GLOSS);
      put([-G, ly, lz], [-W, ly, lz], [-W, hy, hz], [-G, hy, hz], GREEN, GLOSS);
      put([-G, hy, hz], [-W, hy, hz], [-W, e.y, e.z], [-G, e.y, e.z], GREEN, GLOSS);
      const off = .06, w = .3; put([-W - w, ly - off, lz], [-W + .1, ly - off, lz], [-W + .1, hy - off, hz], [-W - w, hy - off, hz], EDGE, METAL);
      for (const z of [2.5, 4.6]) { const [y] = sheetAt(M, z); dome(quad, { at: [s * (W + .1), y - .1, z], n: norm([0, -1, .45]), r: .14 }, 0, EDGE, METAL); }
    }
    box(-W - .3, W + .3, hy - .12, hy + .3, hz - .12, hz + .2, EDGE, METAL);
  } else quad([-O, F - .62, -15], [O, F - .62, -15], [O, F - .62, -2.7], [-O, F - .62, -2.7], NONE, PRINT, PART.front);
  bulbs(M).forEach((b, i) => dome(quad, b, i));
  const [low, deep] = real ? [2, -81.4] : [12, -62]; quad([-160, low, deep], [160, low, deep], [160, 78, 66], [-160, 78, 66], NONE, BACKDROP);
  return v;
}
function shelf(M) {
  const { v, quad } = mesher(), W = M.halfW - .02, Z = M.shelfZ;
  quad([-W, 0, Z], [W, 0, Z], [W, 11, Z], [-W, 11, Z], M.trayZ ? [.42, .03, .035] : STEEL, METAL);
  quad([-W, 0, .03], [W, 0, .03], [W, 0, Z - .07], [-W, 0, Z - .07], NONE, PRINT, PART.shelf);
  quad([-W, -.01, Z - .09], [W, -.01, Z - .09], [W, -.01, Z], [-W, -.01, Z], GOLD, METAL);
  return v;
}
function sign(M) {
  const { v, quad } = mesher();
  quad(P(-BW, M.sign[0]), P(BW, M.sign[0]), P(BW, M.sign[1]), P(-BW, M.sign[1]), NONE, LIT, [0, 0, 1, 1]);
  return v;
}
function toys() {
  const m = mesher(), parts = [disc(m, TOY.chip, CHIP, GOLD), ...bundles(m)];
  return { v: m.v, parts };
}

// ---- the dice ----
export const SPIN_S = 1.15;                          // how long a throw takes
const DIE = 1.75;
function dieMesh() {
  const { v, quad, tri } = mesher(), h = DIE, c = .34, k = h - c;
  // Each face with its outward way, and which way is right on it.
  const faces = [[1, [0, 0, 1], [1, 0, 0]], [6, [0, 0, -1], [1, 0, 0]], [2, [0, -1, 0], [1, 0, 0]], [5, [0, 1, 0], [1, 0, 0]], [3, [1, 0, 0], [0, 1, 0]], [4, [-1, 0, 0], [0, 1, 0]]];
  for (const [n, o, r] of faces) { const u = cross(o, r), p = (a, b) => o.map((x, i) => x * h + r[i] * a * k + u[i] * b * k); quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), NONE, PRINT, TOY.face(n)); }
  const E = [.93, .88, .80];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const t of [-1, 1]) {      // edges, cut off
    const b = (a + 1) % 3, d = (a + 2) % 3, p = (q, B, D) => { const x = [0, 0, 0]; x[a] = q * k; x[b] = s * B; x[d] = t * D; return x; };
    const e = [p(-1, h, k), p(1, h, k), p(1, k, h), p(-1, k, h)]; quad(...(s * t > 0 ? e : e.reverse()), E, GLOSS);
  }
  const [u, w] = TOY.white, uv = [[u, w], [u, w], [u, w]];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const t = [[x * h, y * k, z * k], [x * k, y * h, z * k], [x * k, y * k, z * h]]; if (x * y * z < 0) t.reverse(); tri(...t, PRINT, uv); }
  return v;
}
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const spin = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const H = Math.PI / 2, SHOW = { 1: spin(1, 0, 0, 0), 6: spin(1, 0, 0, 2 * H), 2: spin(1, 0, 0, -H), 5: spin(1, 0, 0, H), 3: spin(0, 1, 0, -H), 4: spin(0, 1, 0, H) };
const FACE = mul(spin(1, 0, 0, .46), spin(0, 1, 0, .2));     // towards the player, turned a little so its sides show
const AXES = [[.8, .36, .48], [-.6, .64, .48], [.48, -.8, .36], [.36, .48, -.8]];
// Or a drum, as on a real machine: red, with a white face for each number, turning between two white domes.
const DRUM = { r: 2, w: 1.25 };
function drumMeshes() {
  const v = [], dome = [], N = 48;
  // Round the machine's left to right line. a: how far round, from facing out. p and q: [across, how far from the middle, how much its surface faces across].
  const at = (a, [x, r, lean]) => { const k = Math.sqrt(1 - lean * lean), s = Math.sin(a), c = Math.cos(a); return [x, -r * s, r * c, lean, -k * s, k * c]; };
  const strip = (out, a, b, p, q, col, kind, [u, t, U, T] = [0, 0, 0, 0]) => { const c = [[...at(b, p), ...col, kind, u, t + T], [...at(b, q), ...col, kind, u + U, t + T], [...at(a, q), ...col, kind, u + U, t], [...at(a, p), ...col, kind, u, t]]; for (const i of [0, 1, 2, 0, 2, 3]) out.push(...c[i]); };
  for (let n = 1; n <= 6; n++) for (let k = 0; k < 8; k++) { const [u, t, U, T] = TOY.drum(n), a = (1 - n) * H * 2 / 3 + (k / 8 - .5) * H * 2 / 3; strip(v, a, a + H / 12, [-DRUM.w, DRUM.r, 0], [DRUM.w, DRUM.r, 0], NONE, PRINT, [u, t + T * k / 8, U, T / 8]); }
  for (const s of [-1, 1]) {
    const go = (a, b, p, q, col) => { const m = ([x, r, l]) => [s * x, r, s * l]; strip(dome, a, b, ...(s > 0 ? [m(p), m(q)] : [m(q), m(p)]), col, GLOSS); };
    for (let k = 0; k < N; k++) {
      const a = k / N * 4 * H, b = (k + 1) / N * 4 * H, col = k % 6 ? [.9, .92, .95] : [.01, .01, .015], w = DRUM.w, R = DRUM.r + .2;
      go(a, b, [w, DRUM.r - .1, -1], [w, R, -1], [.01, .01, .015]); go(a, b, [w, R, 0], [w + .1, R, 0], [.01, .01, .015]); go(a, b, [w + .1, R, 0], [w + .38, R, 0], col); go(a, b, [w + .38, R, .7], [w + .46, 1.8, .7], [.01, .01, .015]);
      for (let j = 0; j < 7; j++) { const e = t => { const q = t / 7 * H; return [w + .42 + 1.15 * Math.sin(q), 1.8 * Math.cos(q), Math.sin(q)]; }; go(a, b, e(j), e(j + 1), [.86, .88, .92]); }
    }
  }
  return [v, dome];
}
/** How far round the drum is this long after being set off, on its way to showing n. Each number is a sixth of a turn on from the last, and n stops facing the player's eye, wherever the screen's shape puts that. */
export const turned = (n, since, at, eye) => spin(1, 0, 0, Math.atan2(at.y - eye[1], eye[2] - at.z) + (n - 1) * H * 2 / 3 - Math.max(0, 1 - since / SPIN_S) ** 1.7 * 19);
/** How the dice lies this long after being thrown, on its way to showing n. */
function lie(n, since, idle) {
  const left = Math.max(0, 1 - since / SPIN_S), axis = AXES[n % 4];
  const q = mul(FACE, mul(spin(...axis, left ** 1.7 * 19), SHOW[n]));
  return { q: left ? q : mul(spin(0, 1, 0, Math.sin(idle * 1.3) * .06), q), up: Math.abs(Math.sin(left * Math.PI * 2.5)) * left * 1.7 };
}

/** What moves: the dice, its display, and the lights on the squares. */
function setup({ gl, M, make, texture }) {
  const [drum, domes] = M.drum ? drumMeshes().map(make) : [], die = M.drum ? null : make(dieMesh()), at = (M.dice[0] + M.dice[1]) / 2, all = bulbs(M);
  const d = mesher(); d.quad(P(-BW, M.dice[0]), P(BW, M.dice[0]), P(BW, M.dice[1]), P(-BW, M.dice[1]), NONE, LIT, [0, 0, 1, 1]);
  const panel = make(d.v);
  // One lit square, about the middle of the machine's first square. The light spills over its edges.
  const l = mesher(), zero = onBack(0, .06), [w, h] = HALF_SQUARE.map(x => x * 1.55), rel = (x, s) => { const p = onBack(s, .06); return [x, p.y - zero.y, p.z - zero.z]; };
  l.quad(rel(-w, -h), rel(w, -h), rel(w, h), rel(-w, h), NONE, LAMP, [-1, -1, 2, 2]);
  const lamp = make(l.v), f = mesher();
  f.quad(P(-BW, M.board[0], .04), P(BW, M.board[0], .04), P(BW, M.board[1], .04), P(-BW, M.board[1], .04), NONE, LAMP, [0, 0, 1, 1]);
  const shade = make(f.v);                               // the squares that are not lit are a little darker
  const a = mesher(), X = [1, 0, 0];
  all.forEach((b, i) => halo(a.quad, b.at.map((c, k) => c + b.n[k] * .35), X, norm(cross(b.n, X)), 1.25, i));
  M.plates.forEach((p, i) => halo(a.quad, p[0].map((_, k) => (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4 + (k === 2 ? .3 : 0)), X, norm([0, 1, .35]), M.trayZ ? 2.3 : 3.4, i, 1));
  const lights = make(a.v);
  // The bulbs that count a push, dark and lit, and the light round each that is lit
  const count = M.trayZ ? LAMPS.map(x => ({ at: P(x, (M.base + M.dice[0]) / 2, .05), n: norm([0, -Math.cos(M.lean), Math.sin(M.lean)]), r: .56 })) : [], off = mesher(), lit = mesher(), round = mesher();
  for (const b of count) { dome(off.quad, b, 0, [.16, .012, .02], GLOSS); dome(lit.quad, b, -1); halo(round.quad, b.at.map((c, k) => c + b.n[k] * .6), X, norm(cross(b.n, X)), 1.7, -1); }
  const [dark, on, shine] = [off, lit, round].map(m => make(m.v)), one = count.length && dark.n / count.length;
  // The clear walls of the channels
  const c = mesher();
  for (const s of [1, -1]) for (let k = 0; k < 24; k++) {
    const p = [k, k + 1].map(i => { const o = along(FROM + (PATH - FROM) * i / 24); return [s * (o.x + Math.sin(o.a) * .34), o.y - Math.cos(o.a) * .34, o.z]; });
    c.quad(p[0], p[1], [p[1][0], p[1][1], p[1][2] + 1.1], [p[0][0], p[0][1], p[0][2] + 1.1], NONE, CLEAR);
  }
  if (M.screen) {
    // One sheet from side to side, with a window cut through it at the end of each channel
    const { lo, hi, x, w, from, to } = M.screen, W = M.halfW, SHEET = [1, 0, 0], CUT = [2, .5, 0], p = (a, z, deep = 0) => { const [y] = sheetAt(M, z); return [a, y + deep, z]; };
    const sheet = (a, b, z, Z, look = SHEET, deep = 0) => c.quad(p(a, z, deep), p(b, z, deep), p(b, Z, deep), p(a, Z, deep), look, CLEAR);
    sheet(-W, W, lo, from); sheet(-W, W, to, hi); sheet(-W, -x - w, from, to); sheet(-x + w, x - w, from, to); sheet(x + w, W, from, to);
    sheet(-W, W, lo, lo + .1, [2, .6, 0]);
    for (const s of [-1, 1]) {
      const l = s * x - w, r = s * x + w, D = .2, cut = (a, b) => c.quad(a, b, [b[0], b[1] + D, b[2]], [a[0], a[1] + D, a[2]], CUT, CLEAR);
      cut(p(l, from), p(r, from)); cut(p(l, to), p(r, to)); cut(p(l, from), p(l, to)); cut(p(r, from), p(r, to));
      sheet(l - .06, l, from, to, CUT); sheet(r, r + .06, from, to, CUT); sheet(l - .06, r + .06, from - .06, from, CUT); sheet(l - .06, r + .06, to, to + .06, CUT);
    }
  }
  const clear = make(c.v);
  // On the front: the collect button, a block of clear red plastic in a chrome ring that sinks when it is pressed, and the display in a frame like it.
  const frame = mesher(), button = mesher(), screen = mesher(), beam = mesher(), sink = TILL && onPanel(0, 0, -.3).map((v, i) => v - onPanel(0, 0)[i]);
  if (TILL) {
    // Points round a rectangle with rounded corners, d outside the usual size, at this height
    const round = ([x, y], d, r, h) => { const [W, H] = TILL_SIZE, list = []; for (let c = 0; c < 4; c++) for (let k = 0; k <= 6; k++) { const a = (c + k / 6) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1; list.push(onPanel(x + sx * (W + d - r) + r * Math.cos(a), y + sy * (H + d - r) + r * Math.sin(a), h)); } return list; };
    const band = (m, a, b, ...look) => a.forEach((p, i) => { const j = (i + 1) % a.length; m.quad(p, a[j], b[j], b[i], ...look); });
    // Its face, in strips across so that the picture stays straight. from: where the picture starts
    const face = (m, [x, y], d, r, h, from) => {
      const W = TILL_SIZE[0] + d, H = TILL_SIZE[1] + d, cuts = []; for (let k = 0; k <= 6; k++) cuts.push(-W + r - r * Math.cos(k / 6 * Math.PI / 2)); const all = [...cuts, ...cuts.map(v => -v).reverse()];
      const tall = v => H - r + Math.sqrt(Math.max(0, r * r - Math.max(0, Math.abs(v) - W + r) ** 2));
      for (let i = 0; i + 1 < all.length; i++) { const [a, b] = [all[i], all[i + 1]], A = tall(a), B = tall(b), t = (A + B) / 2 / H; m.quad(onPanel(x + a, y - A, h), onPanel(x + b, y - B, h), onPanel(x + b, y + B, h), onPanel(x + a, y + A, h), NONE, LIT, [from + (a + W) / W / 4, (1 - t) / 2, (b - a) / W / 4, t]); }
    };
    for (const [i, at] of TILL.entries()) {
      const r = i ? .5 : 1, RING = [.86, .89, .96];
      band(frame, round(at, .3, r + .3, 0), round(at, .3, r + .3, .22), [.45, .48, .55], METAL); band(frame, round(at, .3, r + .3, .22), round(at, .16, r + .16, .34), RING, METAL);
      band(frame, round(at, .16, r + .16, .34), round(at, .02, r, .24), RING, METAL); band(frame, round(at, .02, r, .24), round(at, 0, r, .02), [.02, .02, .025], GLOSS);
    }
    band(button, round(TILL[0], -.08, .92, 0), round(TILL[0], -.08, .92, .5), NONE, LIT, [.02, .8, .01, .1]);
    band(button, round(TILL[0], -.08, .92, .5), round(TILL[0], -.24, .76, .66), NONE, LIT, [.25, .07, .01, .02]);
    face(button, TILL[0], -.24, .76, .66, 0);
    face(screen, TILL[1], 0, .5, .06, .5);
    halo(beam.quad, onPanel(...TILL[0], .8), [1.5, 0, 0], norm(onPanel(0, 1).map((v, i) => v - onPanel(0, 0)[i])), 3.6, -1);
  }
  const [frames, knob, readout, shineOn] = [frame, button, screen, beam].map(m => make(m.v));
  const blank = displayArt(['', ''], ['', '']);
  texture(5, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, blank));
  if (TILL) texture(6, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, tillArt('\u00a30.00', false)));
  // The drum stands out from the backboard towards the player's eye, so it is seen in the middle of its window.
  const inFront = (c, eye) => { const y = eye[1] - c.y, z = eye[2] - c.z, k = 1 / (z * Math.sin(M.lean) - y * Math.cos(M.lean)); return { y: c.y + y * k, z: c.z + z * k }; };
  const draw = (m, from = 0, n = m.n) => { gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, from, n); };
  return {
    /** Put words on the display each side of the dice. */
    say(left, right) { gl.activeTexture(gl.TEXTURE5); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, displayArt(left, right)); gl.generateMipmap(gl.TEXTURE_2D); },
    /** Show what is in the tray, and whether there is anything to collect. */
    till(text, some) { gl.activeTexture(gl.TEXTURE6); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, tillArt(text, some)); gl.generateMipmap(gl.TEXTURE_2D); },
    solid(b, seen, show, eye) {
      const { q, up } = drum ? {} : lie(show.dice.n, show.dice.since, show.time), p = drum ? inFront(onBack(at), eye) : onBack(at + .3, 1.7 + up);
      if (seen) gl.uniform1i(b.u.uArt, 4);
      gl.uniform3f(b.u.uAt, 0, p.y, p.z); gl.uniform4f(b.u.uTurn, ...q ?? turned(show.dice.n, show.dice.since, p, eye)); draw(drum ?? die);
      if (drum) { gl.uniform4f(b.u.uTurn, 0, 0, 0, 0); draw(domes); }
      if (TILL) {
        if (seen) gl.uniform1i(b.u.uArt, 6);
        gl.uniform4f(b.u.uTurn, 0, 0, 0, 0); gl.uniform3f(b.u.uAt, 0, 0, 0); draw(frames); draw(readout);
        if (show.press) gl.uniform3f(b.u.uAt, ...sink); draw(knob);
      }
      if (seen) gl.uniform1i(b.u.uArt, 1);
      gl.uniform3f(b.u.uAt, 0, 0, 0); gl.uniform4f(b.u.uTurn, 0, 0, 0, 0);
      if (seen && one) { if (show.push) draw(on, 0, show.push * one); if (show.push < count.length) draw(dark, show.push * one, (count.length - show.push) * one); }
    },
    over(b, show) {
      gl.uniform1i(b.u.uArt, 5); draw(panel);
      gl.uniform1i(b.u.uArt, 1); draw(clear);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(b.u.uTile, 0, 0, -1, 0); gl.uniform4f(b.u.uTint, 0, 0, 0, .3); draw(shade);
      for (const [n, ...colour] of show.lamps) { const [x, s] = squareAt(n), p = onBack(s, .06); gl.uniform4f(b.u.uTile, ...tileAt(n)); gl.uniform3f(b.u.uAt, x, p.y, p.z); gl.uniform4f(b.u.uTint, ...colour); draw(lamp); }
      gl.uniform3f(b.u.uAt, 0, 0, 0);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE); draw(lights);
      if (show.push) draw(shine, 0, show.push * 6);
      if (show.call > .5) draw(shineOn);
      if (show.glow >= 0) for (let k = 0; k < 3; k++) draw(lights, (all.length + show.glow) * 6, 6);
    },
  };
}
export const CABINET = { machine, shelf, sign, toys, setup, art: boardArt, toyArt, signArt, signHeight: 0 };
