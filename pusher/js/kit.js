// Shapes shared by the arcade cabinets: light bulbs, soft lights, and the prizes that lie in the pile.
import { norm, cross } from './view.js';
import { BUNDLES, BUNDLE_AT, EDGE_AT } from './pens.js';

/** What a surface is made of: the numbers view.js knows them by. */
export const PAINT = 0, METAL = 1, LIT = 3, CLEAR = 4, BULB = 5, HALO = 6, GLOSS = 7, NEON = 8, PRINT = 9, BACKDROP = 10, LAMP = 11;
const NONE = [0, 0, 0];
export const BUNDLE = { r: 1.7, h: .32 };              // as the physics sees it
export function dome(quad, { at, n, r }, id, colour = NONE, kind = BULB) {
  const u = norm(cross(Math.abs(n[2]) > .9 ? [0, 1, 0] : [0, 0, 1], n)), w = cross(n, u), N = 10;
  const p = (a, e) => at.map((c, i) => c + r * (Math.cos(e) * (Math.cos(a) * u[i] + Math.sin(a) * w[i]) + Math.sin(e) * n[i]));
  for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) {
    const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI, e = k * Math.PI / 6, f = (k + 1) * Math.PI / 6 - (k === 2 ? .02 : 0);
    quad(p(a, e), p(b, e), p(b, f), p(a, f), colour, kind, [id, 0, 0, 0]);
  }
}
/** A soft light round a point. id is its place in the chase, or -1 for steady; hue 0 is warm, 1 is for the slots. */
export function halo(quad, c, u, w, r, id, hue = 0) {
  const p = (a, b) => c.map((x, i) => x + r * (a * u[i] + b * w[i]));
  quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [id, hue, 0], HALO, [-1, -1, 2, 2]);
}
/** A flat round prize with a picture on both faces. Gives its place in the mesh. */
export function disc({ v, quad, tri }, [u, w, U], { r, h }, rim) {
  const from = v.length / 12, N = 28;
  for (let i = 0; i < N; i++) {
    const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI, p = (t, q, z) => [Math.cos(t) * q, Math.sin(t) * q, z], uv = (t, s) => [u + U / 2 + s * Math.cos(t) * U / 2, w + U / 2 - Math.sin(t) * U / 2], q = r - .05;
    tri([0, 0, h], p(a, q, h), p(b, q, h), PRINT, [[u + U / 2, w + U / 2], uv(a, 1), uv(b, 1)]);
    tri([0, 0, -h], p(b, q, -h), p(a, q, -h), PRINT, [[u + U / 2, w + U / 2], uv(b, -1), uv(a, -1)]);
    quad(p(a, r, -h * .6), p(b, r, -h * .6), p(b, r, h * .6), p(a, r, h * .6), rim, METAL);
    quad(p(a, r, h * .6), p(b, r, h * .6), p(b, q, h), p(a, q, h), rim, METAL); quad(p(a, q, -h), p(b, q, -h), p(b, r, -h * .6), p(a, r, -h * .6), rim, METAL);
  }
  return [from, v.length / 12 - from];
}
/** The bundles of tickets, each lying flat about its middle. */
export function bundles({ v, quad }) {
  return BUNDLES.map((_, i) => {
    const from = v.length / 12, X = 1.62, Y = 1.09, h = BUNDLE.h, top = BUNDLE_AT(i), side = EDGE_AT;
    quad([-X, -Y, h], [X, -Y, h], [X, Y, h], [-X, Y, h], NONE, PRINT, top);
    quad([X, -Y, -h], [-X, -Y, -h], [-X, Y, -h], [X, Y, -h], NONE, PRINT, top);
    quad([-X, -Y, -h], [X, -Y, -h], [X, -Y, h], [-X, -Y, h], NONE, PRINT, side); quad([X, Y, -h], [-X, Y, -h], [-X, Y, h], [X, Y, h], NONE, PRINT, side);
    quad([X, -Y, -h], [X, Y, -h], [X, Y, h], [X, -Y, h], NONE, PRINT, side); quad([-X, Y, -h], [-X, -Y, -h], [-X, -Y, h], [-X, Y, h], NONE, PRINT, side);
    return [from, v.length / 12 - from];
  });
}
