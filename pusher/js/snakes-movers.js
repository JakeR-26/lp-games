// The snakes that move about on some boards: where each one is just now, as points along its body, and the shapes to draw it with.
// They lie over the board as strips of a small picture, so that the board's own big picture never has to be drawn again.
import { canvas, fade, slab } from './pens.js';
import { SNAKES, onBack } from './snakes-machine.js';
import { SKINS, SQUARE, UNIT, middle, snakeLine, snakeHead, diceFace } from './snakes-art.js';
import { boardOf, tripOf } from './snakes-rules.js';

export const HUNGRY = 5;                               // which of the SKINS the snake that gives chase has
const smooth = k => k * k * (3 - 2 * k), within = k => Math.max(0, Math.min(1, k)), mix = (a, b, k) => a + (b - a) * k;

/** Where this far along the numbered squares is, with the corners rounded off. Before square 1 it goes on to the left, under the frame. */
function onPath(p) {
  const at = p => { if (p < 1) { const [x, y] = middle(1); return [x - (1 - p) * SQUARE[0], y]; } const n = Math.min(99, Math.floor(p)), a = middle(n), b = middle(n + 1); return a.map((v, i) => mix(v, b[i], p - n)); };
  const near = [-.36, -.18, 0, .18, .36].map(d => at(p + d));
  return [0, 1].map(i => near.reduce((s, q) => s + q[i], 0) / near.length);
}
/** The snake that gives chase, with its head this far along the squares and its body on the squares behind. bulge: how far along the light is inside it. */
function chasing(head, { long }, bulge, open) {
  const points = [], N = long * 4;
  for (let i = 0; i <= N; i++) {
    const p = head - i / 4; if (p < .2) break;
    const [x, y] = onPath(p), [X, Y] = onPath(p + .1), l = Math.hypot(X - x, Y - y) || 1, side = Math.sin(p * Math.PI) * 11;
    points.push([x - (Y - y) / l * side, y + (X - x) / l * side]);
  }
  if (points.length < 3) return null;
  const [a, , b] = points;
  return { points, all: N + 1, wide: 62, skin: HUNGRY, face: Math.atan2(a[1] - b[1], a[0] - b[0]), size: 62, open, swell: bulge === null ? -9 : (head - bulge) * 4 };
}
/** The snakes of one place on their way to another: k is how far they have got. */
function slithering(a, b, k) {
  const [from, to] = [a, b].map(p => p.map(s => s.map(middle)));
  return from.map((s, i) => {
    const q = smooth(within(k * 1.3 - i * .06)), [[x, y], [X, Y]] = s.map((p, j) => p.map((v, c) => mix(v, to[i][j][c], q))), points = snakeLine(x, y, X, Y, 48, q * 2);
    return { points, all: 48, wide: Math.hypot(X - x, Y - y) > 500 ? 48 : 40, skin: i, face: points[0][0] < points[1][0] ? Math.PI + .25 : -.25, size: 40, open: false, swell: -9 };
  });
}
let last = [], key = '';
/**
 * The snakes that lie over the board now: the very same list as last time, if none has moved. now says how far the turn being shown has got:
 * { turn, moved (0 to 1), head (where the snake that gives chase has got to), open (whether its mouth is), bulge (where the light is inside it) }.
 */
export function snakesNow(game, now) {
  const { places, chaser } = boardOf(game), s = now?.turn.slither;
  if (!places && !chaser) return [];
  const { place, head } = tripOf(game), at = now?.head ?? head, it = [game.board, place, s?.from, now?.moved, at, now?.open, now?.bulge].join();
  if (it === key) return last;
  key = it;
  return last = places ? slithering(places[s?.from ?? place], places[place], s ? now.moved : 1) : [chasing(at, chaser, now?.bulge ?? null, !!now?.open)].filter(Boolean);
}

// ---- the small picture that they are made of: for each skin a piece of body that repeats, its head, and its head with its mouth open ----
const W = 1024, H = 512, CELL = 64, HEAD = [168, 116], FAT = 14, FACES = 366;
const bodyAt = i => [8 + i * 84, 8], headAt = (i, open) => [2 + i * (HEAD[0] + 2), open ? 224 : 100];
export function moversArt() {
  const c = canvas(W, H), g = c.getContext('2d');
  for (let i = 0; i <= HUNGRY; i++) {
    const [skin, spots, edge] = SKINS[i], [x, y] = bodyAt(i);
    g.save(); g.beginPath(); g.rect(x - 8, y, CELL + 16, CELL); g.clip(); g.translate(x, y);
    g.fillStyle = edge; g.fillRect(-8, 2, 80, 60); g.fillStyle = fade(g, 0, 9, 0, 55, skin, skin, skin); g.fillRect(-8, 9, 80, 46);
    g.fillStyle = 'rgb(255 255 255 / .25)'; g.fillRect(-8, 13, 80, 7);
    g.fillStyle = spots; g.beginPath(); g.moveTo(12, 32); g.lineTo(32, 17); g.lineTo(52, 32); g.lineTo(32, 47); g.fill(); g.restore();
    for (const open of [false, true]) { const [X, Y] = headAt(i, open); g.save(); g.beginPath(); g.rect(X, Y, ...HEAD); g.clip(); snakeHead(g, X + 60, Y + HEAD[1] / 2, 0, 44, SKINS[i], open ? 'open' : 'idle'); g.restore(); }
  }
  const [x, y] = bodyAt(HUNGRY + 1); g.fillStyle = 'rgb(0 0 0 / .1)'; for (let k = 0; k < 6; k++) { slab(g, x - 8, y + 2 + k * 3, 80, 60 - k * 6, 4); g.fill(); }
  for (let n = 1; n <= 6; n++) { g.save(); g.translate((n - 1) * 168 + 84, FACES + 69); g.fillStyle = '#4fae12'; g.fillRect(-84, -69, 168, 138); g.lineWidth = 5; g.strokeStyle = '#1f5c06'; slab(g, -66, -54, 132, 108, 20); g.stroke(); g.scale(66, 54); diceFace(g, n, 1, '#fff', '#1f5c06'); g.restore(); }
  return c;
}
/** Where a number of the snake's own dice is in that picture. */
export const snakeFace = n => [((n - 1) * 168 + 2) / W, (FACES + 2) / H, 164 / W, 134 / H];

/** Everything that is needed to draw them, as numbers for the graphics chip: triangles of 12 numbers a corner, laid just over the board. */
export function moversMesh(snakes, kind) {
  const out = [], n = [0, -Math.cos(SNAKES.lean), Math.sin(SNAKES.lean)];
  const put = ([x, y], u, v) => { const p = onBack(SNAKES.board[1] - y / UNIT, .1); out.push(x / UNIT - SNAKES.boardW, p.y, p.z, ...n, 0, 0, 0, kind, u / W, v / H); };
  const quad = (a, b, c, d, [u, v, U, V]) => { put(a, u, v); put(b, u, v + V); put(c, u + U, v + V); put(a, u, v); put(c, u + U, v + V); put(d, u + U, v); };
  for (const { points, all, wide, skin, face, size, open, swell } of snakes) {
    const N = points.length, half = points.map((_, i) => (wide * (i < all * .12 ? .82 + i / all * 1.5 : 1 - ((i / all - .12) / .88) ** 2 * .72) + FAT) * 32 / 60 + 26 * Math.exp(-(((i - swell) / 2.2) ** 2))).map((h, i) => h * Math.min(1, .3 + (N - 1 - i) / 5));
    const sides = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    for (const [cell, drop] of [[HUNGRY + 1, 12], [skin, 0]]) {
      const [u, v] = bodyAt(cell), side = (i, s) => [points[i][0] + sides[i][0] * half[i] * s, points[i][1] + sides[i][1] * half[i] * s + drop];
      for (let i = N - 2; i >= 0; i--) quad(side(i, -1), side(i, 1), side(i + 1, 1), side(i + 1, -1), [u + i % 4 * 16, v, 16, CELL]);
    }
    const [x, y] = points[0], flip = Math.cos(face) < -.01 ? -1 : 1, k = size / 44, c = Math.cos(face) * k, s = Math.sin(face) * k, [u, v] = headAt(skin, open), turn = (X, Y) => [x + X * c - Y * flip * s, y + X * s + Y * flip * c];
    const l = -60, r = HEAD[0] - 60, t = HEAD[1] / 2; quad(turn(l, -t), turn(l, t), turn(r, t), turn(r, -t), [u, v, ...HEAD]);
  }
  return new Float32Array(out);
}
