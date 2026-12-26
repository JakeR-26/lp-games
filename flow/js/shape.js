// Where each cell sits on screen, in cells. Flat boards are a plain grid. A box is seen from one corner with all
// three sides showing: its cells lean, but every side of every cell is still one unit long.
import { beside } from './engine.js';

const K = Math.sqrt(3) / 2;
const clamp = (v, max) => Math.min(Math.max(v, 0), max - .001);

/** "7 x 7" or "4 x 5 x 6". */
export const sizeOf = level => (level.box || [level.w, level.h]).join(' × ');

/**
 * width, height; cell(c) -> { at, x, y, box }. at = [x, y, ux, uy, vx, vy] is the cell's first corner and the way to the
 * next cell along and down, x and y its middle, box the upright rectangle around it.
 * A box also has folds: true, between(a, b) the point where two neighbours meet, nearest(x, y) -> { cell, off } with off
 * the distance to it, and sides, corner and arms for drawing.
 */
export function shapeOf(level) {
  const { w } = level;
  if (!level.box) {
    return {
      width: w, height: level.h, folds: false,
      cell(c) {
        const x = c % w, y = Math.floor(c / w);
        return { at: [x, y, 1, 0, 0, 1], x: x + .5, y: y + .5, box: [x, y, x + 1, y + 1] };
      },
    };
  }

  const [left, right, tall] = level.box, mid = (left + right) / 2;
  // from = the side's place in the layout; m, n = cells across and down.
  const sides = [
    { name: 'top', at: [right * K, 0, K, .5, -K, .5], from: [0, 0], m: left, n: right },
    { name: 'left', at: [0, right / 2, K, .5, 0, 1], from: [0, right], m: left, n: tall },
    { name: 'right', at: [left * K, mid, K, -.5, 0, 1], from: [left, right], m: right, n: tall },
  ];
  const place = c => {
    const x = c % w, y = Math.floor(c / w), side = sides[y < right ? 0 : x < left ? 1 : 2];
    const [ox, oy, ux, uy, vx, vy] = side.at, i = x - side.from[0], j = y - side.from[1];
    return [ox + ux * i + vx * j, oy + uy * i + vy * j, ux, uy, vx, vy];
  };
  return {
    width: w * K, height: mid + tall, folds: true, sides,
    corner: [left * K, mid], arms: [[0, right / 2], [w * K, left / 2], [left * K, mid + tall]],
    cell(c) {
      const at = place(c), [x, y, ux, uy, vx, vy] = at, xs = [x, x + ux, x + vx, x + ux + vx], ys = [y, y + uy, y + vy, y + uy + vy];
      return { at, x: x + (ux + vx) / 2, y: y + (uy + vy) / 2, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    },
    between(a, b) {
      const [x, y, ux, uy, vx, vy] = place(a), d = ['U', 'D', 'L', 'R'].find(k => beside(level, a, k) === b);
      const i = d === 'L' ? 0 : d === 'R' ? 1 : .5, j = d === 'U' ? 0 : d === 'D' ? 1 : .5;
      return [x + ux * i + vx * j, y + uy * i + vy * j];
    },
    nearest(x, y) {
      let best = null;
      for (const { at: [ox, oy, ux, uy, vx, vy], from, m, n } of sides) {
        const dx = x - ox, dy = y - oy, det = ux * vy - uy * vx;
        const i = clamp((dx * vy - dy * vx) / det, m), j = clamp((dy * ux - dx * uy) / det, n);
        const off = Math.hypot(ox + ux * i + vx * j - x, oy + uy * i + vy * j - y);
        if (!best || off < best.off) best = { cell: (from[1] + Math.floor(j)) * w + from[0] + Math.floor(i), off };
      }
      return best;
    },
  };
}
