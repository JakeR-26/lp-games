// The Snakes and Ladders cabinet: its shapes, and which picture goes on each. view.js draws it, with the dice and the lit squares drawn from here.
import { mesher, norm, cross } from './view.js';
import { METAL, LIT, CLEAR, GLOSS, NEON, PRINT, BACKDROP, LAMP, dome, halo, disc, bundles } from './kit.js';
import { SNAKES, PATH, APRON, along, onBack } from './snakes-machine.js';
import { PART, TOY, HALF_SQUARE, squareAt, tileAt, boardArt, signArt, displayArt, toyArt } from './snakes-art.js';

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
/** The clear cover over the shelf, as places away and up: the bottom and top of its front, and where its lid meets the backboard. */
function coverOf(M) {
  const g = M.screen, end = onBack(.25, .1);
  return { low: [g.y, g.lo], high: [g.y + (g.hi - g.lo) * Math.tan(g.lean), g.hi], back: [end.y, end.z] };
}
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
    const N = 12, bit = d => { const p = along(d), nx = -Math.sin(p.a), ny = Math.cos(p.a), low = p.x < -W + .2 ? 1.6 : p.z - .4; return { z: p.z, low, out: [p.x + nx * .34, p.y + ny * .34], far: [p.x + nx * .62, p.y + ny * .62], in: [p.x - nx * .34, p.y - ny * .34] }; };
    for (let k = 0; k < N; k++) {
      const a = bit(FROM + (PATH - FROM) * k / N), b = bit(FROM + (PATH - FROM) * (k + 1) / N), H = 1.25;
      put([...a.out, a.z], [...a.in, a.z], [...b.in, b.z], [...b.out, b.z], RAIL, METAL);
      put([...a.in, a.low], [...b.in, b.low], [...b.in, b.z + .3], [...a.in, a.z + .3], RAIL, METAL);
      put([...a.out, a.z], [...b.out, b.z], [...b.out, b.z + H], [...a.out, a.z + H], RAIL, METAL);
      put([...a.far, a.z + H], [...a.out, a.z + H], [...b.out, b.z + H], [...b.far, b.z + H], [.95, .95, 1], METAL);
      put([...b.far, b.low], [...a.far, a.low], [...a.far, a.z + H], [...b.far, b.z + H], RAIL, METAL);
    }
    // The slot's box, with the slot on its sloping top
    const [bl, br, tr, tl] = M.plates[0], q = p => [p[0], p[1], 1.6];
    for (const e of [[bl, br], [br, tr], [tr, tl], [tl, bl]]) put(q(e[0]), q(e[1]), e[1], e[0], real ? RAIL : RED, real ? METAL : GLOSS);
    const m = p => [-s * p[0], p[1], p[2]], top = s < 0 ? [bl, br, tr, tl] : [m(br), m(bl), m(tl), m(tr)];
    quad(...top, NONE, PRINT, real ? PART.chute : PART.slot);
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
    // Sloping metal under the edge, the metal tray it leads to, and the sloping panel in front
    const { y, z, drop } = M.slide, T = M.trayZ, [[ay, az], [by, bz]] = APRON, SHEEN = [.40, .42, .46], DARK = [.13, .135, .155];
    quad([-G, -y, z - drop], [G, -y, z - drop], [G, 0, z], [-G, 0, z], NONE, PRINT, PART.slide);
    quad([-G, -y, T], [G, -y, T], [G, -y, z - drop], [-G, -y, z - drop], DARK, GLOSS);
    quad([-G, F, T], [G, F, T], [G, -y, T], [-G, -y, T], NONE, PRINT, PART.tray);
    for (const s of [-1, 1]) { const a = s < 0 ? -G : W, b = s < 0 ? -W : G; quad([a, .01, -9], [b, .01, -9], [b, .01, 0], [a, .01, 0], SHEEN, GLOSS); }
    quad([-O, by, bz], [O, by, bz], [O, ay, az], [-O, ay, az], GREEN, GLOSS);
    quad([-O, by, bz], [O, by, bz], [O, by, bz + .12], [-O, by, bz + .12], GOLD, METAL);
    quad([-O, by, -22], [O, by, -22], [O, by, bz], [-O, by, bz], DEEP, GLOSS);
    // What holds the clear cover: metal along its sides, white arms across its top, and bolts
    const c = coverOf(M), EDGE = [.75, .78, .84], arm = (x, w, p, q, colour, kind) => quad([x - w, p[0], p[1] + .05], [x + w, p[0], p[1] + .05], [x + w, q[0], q[1] + .05], [x - w, q[0], q[1] + .05], colour, kind);
    for (const x of [-W + .16, W - .16]) { arm(x, .16, c.low, c.high, EDGE, METAL); arm(x, .16, c.high, c.back, EDGE, METAL); }
    for (const x of [-2.9, 2.9]) { arm(x, .1, c.high, c.back, [.9, .92, .95], GLOSS); }
    quad([-W, c.high[0] - .02, c.high[1] - .1], [W, c.high[0] - .02, c.high[1] - .1], [W, c.high[0], c.high[1] + .04], [-W, c.high[0], c.high[1] + .04], EDGE, METAL);
    // Thin white frames round the windows
    const g = M.screen, k = Math.tan(g.lean), p = (x, z) => [x, g.y + (z - g.lo) * k - .04, z], f = .13, line = (x, X, z, Z) => quad(p(x, z), p(X, z), p(X, Z), p(x, Z), [.92, .94, .97], GLOSS);
    for (const s of [-1, 1]) { const x = s * g.x, l = x - g.w, r = x + g.w; line(l - f, l, g.from - f, g.to + f); line(r, r + f, g.from - f, g.to + f); line(l, r, g.to, g.to + f); line(l, r, g.from - f, g.from); }
  } else quad([-O, F - .62, -15], [O, F - .62, -15], [O, F - .62, -2.7], [-O, F - .62, -2.7], NONE, PRINT, PART.front);
  bulbs(M).forEach((b, i) => dome(quad, b, i));
  quad([-160, 12, -62], [160, 12, -62], [160, 78, 66], [-160, 78, 66], NONE, BACKDROP);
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
const DRUM = { r: 2, w: 1.25 }, TILT = .46;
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
/** How far round the drum is this long after being set off, on its way to showing n. */
const turned = (n, since) => spin(1, 0, 0, TILT + (n - 1) * H * 2 / 3 - Math.max(0, 1 - since / SPIN_S) ** 1.7 * 19);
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
  // The clear walls of the channels
  const c = mesher();
  for (const s of [1, -1]) for (let k = 0; k < 24; k++) {
    const p = [k, k + 1].map(i => { const o = along(FROM + (PATH - FROM) * i / 24); return [s * (o.x + Math.sin(o.a) * .34), o.y - Math.cos(o.a) * .34, o.z]; });
    c.quad(p[0], p[1], [p[1][0], p[1][1], p[1][2] + 1.1], [p[0][0], p[0][1], p[0][2] + 1.1], NONE, CLEAR);
  }
  if (M.screen) {
    const { y, lo, hi, x, w, from, to, lean } = M.screen, W = M.halfW, k = Math.tan(lean), p = (a, z) => [a, y + (z - lo) * k, z], sheet = (a, b, z, Z) => c.quad(p(a, z), p(b, z), p(b, Z), p(a, Z), NONE, CLEAR);
    sheet(-W, W, lo, from); sheet(-W, W, to, hi); sheet(-W, -x - w, from, to); sheet(-x + w, x - w, from, to); sheet(x + w, W, from, to);
    sheet(-W, W, lo, lo + .12); sheet(-W, W, lo, lo + .12); sheet(-W, W, hi - .1, hi); sheet(-W, W, hi - .1, hi);      // its edges catch the light
    const { high, back } = coverOf(M); c.quad([-W, ...high], [W, ...high], [W, ...back], [-W, ...back], NONE, CLEAR);
  }
  const clear = make(c.v);
  const blank = displayArt(['', ''], ['', '']);
  texture(5, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, blank));
  const draw = (m, from = 0, n = m.n) => { gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, from, n); };
  return {
    /** Put words on the display each side of the dice. */
    say(left, right) { gl.activeTexture(gl.TEXTURE5); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, displayArt(left, right)); gl.generateMipmap(gl.TEXTURE_2D); },
    solid(b, seen, show) {
      const { q, up } = drum ? { q: turned(show.dice.n, show.dice.since), up: -.7 } : lie(show.dice.n, show.dice.since, show.time), p = onBack(at + (drum ? 0 : .3), 1.7 + up);
      if (seen) gl.uniform1i(b.u.uArt, 4);
      gl.uniform3f(b.u.uAt, 0, p.y, p.z); gl.uniform4f(b.u.uTurn, ...q); draw(drum ?? die);
      if (drum) { gl.uniform4f(b.u.uTurn, 0, 0, 0, 0); draw(domes); }
      if (seen) gl.uniform1i(b.u.uArt, 1);
      gl.uniform3f(b.u.uAt, 0, 0, 0); gl.uniform4f(b.u.uTurn, 0, 0, 0, 0);
    },
    over(b, show) {
      gl.uniform1i(b.u.uArt, 5); draw(panel);
      gl.uniform1i(b.u.uArt, 1); draw(clear);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(b.u.uTile, 0, 0, -1, 0); gl.uniform4f(b.u.uTint, 0, 0, 0, .3); draw(shade);
      for (const [n, ...colour] of show.lamps) { const [x, s] = squareAt(n), p = onBack(s, .06); gl.uniform4f(b.u.uTile, ...tileAt(n)); gl.uniform3f(b.u.uAt, x, p.y, p.z); gl.uniform4f(b.u.uTint, ...colour); draw(lamp); }
      gl.uniform3f(b.u.uAt, 0, 0, 0);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE); draw(lights);
      if (show.glow >= 0) for (let k = 0; k < 3; k++) draw(lights, (all.length + show.glow) * 6, 6);
    },
  };
}
export const CABINET = { machine, shelf, sign, toys, setup, art: boardArt, toyArt, signArt, signHeight: 0 };
