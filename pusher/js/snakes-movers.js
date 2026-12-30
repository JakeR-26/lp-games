// The snakes that move about on some boards: where each one is just now, as points along its body, and the shapes to draw it with.
// They lie over the board as strips of a small picture, so that the board's own big picture never has to be drawn again.
import { canvas, fade, slab } from './pens.js';
import { SNAKES, onBack } from './snakes-machine.js';
import { SKINS, SQUARE, UNIT, middle, snakeLine, snakeHead } from './snakes-art.js';
import { boardOf, tripOf } from './snakes-rules.js';

const smooth = k => k * k * (3 - 2 * k), within = k => Math.max(0, Math.min(1, k)), mix = (a, b, k) => a + (b - a) * k;

/** The snakes of one place on their way to another: k is how far they have got. */
function slithering(a, b, k) {
  const [from, to] = [a, b].map(p => p.map(s => s.map(middle)));
  return from.map((s, i) => {
    const q = smooth(within(k * 1.3 - i * .06)), [[x, y], [X, Y]] = s.map((p, j) => p.map((v, c) => mix(v, to[i][j][c], q))), points = snakeLine(x, y, X, Y, 48, q * 2);
    return { points, all: 48, wide: Math.hypot(X - x, Y - y) > 500 ? 48 : 40, skin: i, face: points[0][0] < points[1][0] ? Math.PI + .25 : -.25, size: 40 };
  });
}
let last = [], key = '';
/**
 * The snakes that lie over the board now: the very same list as last time, if none has moved. now says how far the turn being shown has got: { turn, moved (0 to 1) }.
 */
export function snakesNow(game, now) {
  const { places } = boardOf(game), s = now?.turn.slither;
  if (!places) return [];
  const { place } = tripOf(game), it = [game.board, place, s?.from, now?.moved].join();
  if (it !== key) { key = it; last = slithering(places[s?.from ?? place], places[place], s ? now.moved : 1); }
  return last;
}

// ---- the small picture that they are made of: for each skin a piece of body that repeats, and its head ----
const COUNT = 5, W = 1024, H = 256, CELL = 64, HEAD = [168, 116], FAT = 14;
const bodyAt = i => [8 + i * 84, 8], headAt = i => [2 + i * (HEAD[0] + 2), 100];
export function moversArt() {
  const c = canvas(W, H), g = c.getContext('2d');
  for (let i = 0; i < COUNT; i++) {
    const [skin, spots, edge] = SKINS[i], [x, y] = bodyAt(i);
    g.save(); g.beginPath(); g.rect(x - 8, y, CELL + 16, CELL); g.clip(); g.translate(x, y);
    g.fillStyle = edge; g.fillRect(-8, 2, 80, 60); g.fillStyle = fade(g, 0, 9, 0, 55, skin, skin, skin); g.fillRect(-8, 9, 80, 46);
    g.fillStyle = 'rgb(255 255 255 / .25)'; g.fillRect(-8, 13, 80, 7);
    g.fillStyle = spots; g.beginPath(); g.moveTo(12, 32); g.lineTo(32, 17); g.lineTo(52, 32); g.lineTo(32, 47); g.fill(); g.restore();
    const [X, Y] = headAt(i); g.save(); g.beginPath(); g.rect(X, Y, ...HEAD); g.clip(); snakeHead(g, X + 60, Y + HEAD[1] / 2, 0, 44, SKINS[i]); g.restore();
  }
  const [x, y] = bodyAt(COUNT); g.fillStyle = 'rgb(0 0 0 / .1)'; for (let k = 0; k < 6; k++) { slab(g, x - 8, y + 2 + k * 3, 80, 60 - k * 6, 4); g.fill(); }
  return c;
}

/** Everything that is needed to draw them, as numbers for the graphics chip: triangles of 12 numbers a corner, laid just over the board. */
export function moversMesh(snakes, kind) {
  const out = [], n = [0, -Math.cos(SNAKES.lean), Math.sin(SNAKES.lean)];
  const put = ([x, y], u, v) => { const p = onBack(SNAKES.board[1] - y / UNIT, .1); out.push(x / UNIT - SNAKES.boardW, p.y, p.z, ...n, 0, 0, 0, kind, u / W, v / H); };
  const quad = (a, b, c, d, [u, v, U, V]) => { put(a, u, v); put(b, u, v + V); put(c, u + U, v + V); put(a, u, v); put(c, u + U, v + V); put(d, u + U, v); };
  for (const { points, all, wide, skin, face, size } of snakes) {
    const N = points.length, half = points.map((_, i) => (wide * (i < all * .12 ? .82 + i / all * 1.5 : 1 - ((i / all - .12) / .88) ** 2 * .72) + FAT) * 32 / 60).map((h, i) => h * Math.min(1, .3 + (N - 1 - i) / 5));
    const sides = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    for (const [cell, drop] of [[COUNT, 12], [skin, 0]]) {
      const [u, v] = bodyAt(cell), side = (i, s) => [points[i][0] + sides[i][0] * half[i] * s, points[i][1] + sides[i][1] * half[i] * s + drop];
      for (let i = N - 2; i >= 0; i--) quad(side(i, -1), side(i, 1), side(i + 1, 1), side(i + 1, -1), [u + i % 4 * 16, v, 16, CELL]);
    }
    const [x, y] = points[0], flip = Math.cos(face) < -.01 ? -1 : 1, k = size / 44, c = Math.cos(face) * k, s = Math.sin(face) * k, [u, v] = headAt(skin), turn = (X, Y) => [x + X * c - Y * flip * s, y + X * s + Y * flip * c];
    const l = -60, r = HEAD[0] - 60, t = HEAD[1] / 2; quad(turn(l, -t), turn(l, t), turn(r, t), turn(r, -t), [u, v, ...HEAD]);
  }
  return new Float32Array(out);
}
