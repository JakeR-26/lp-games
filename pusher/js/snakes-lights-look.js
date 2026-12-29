// The look of the lit windows on the clear screen: see snakes-lights.js. Shapes are given as across, up the screen and out from it.
import { mesher } from './view.js';
import { GLOSS, METAL, PRINT, LAMP, dome, halo } from './kit.js';
import { IDEAS, RUNGS, WINDOW } from './snakes-lights.js';
import { PART, TOY } from './snakes-art.js';
import { onBack } from './snakes-machine.js';

const NONE = [0, 0, 0], GOLD = [1, .62, .12], TRIM = { bulbs: [.62, .02, .04], snake: [.02, .05, .03], ladder: [.05, .015, .12] };
const LIT = { bulbs: [1, .72, .2], snake: [.45, 1, .15], ladder: [1, .75, .15] }, TUBE = { snake: [1, .1, .55], ladder: [.05, .75, 1] }, LIME = [.25, 1, .1], PINK = [1, .12, .6];
const BORDER = .72, LADDER = { x: 2.75, w: .8, from: .8, to: 5.45 };
/** Bright white hot middles for the tubes. */
const hot = c => c.map(x => .55 + .45 * x);

export function lightsLook({ gl, M, make }) {
  const g = M.screen, C = Math.cos(g.lean), S = Math.sin(g.lean), hw = g.w, s0 = (g.from - g.lo) / C, s1 = (g.to - g.lo) / C, mid = (s0 + s1) / 2, hs = (s1 - s0) / 2;
  const Q = (x, s, o = 0) => [x, g.y + s * S - o * C, g.lo + s * C + o * S], out = [0, -C, S];
  const flat = (quad, x0, x1, a, b, o, ...look) => quad(Q(x0, a, o), Q(x1, a, o), Q(x1, b, o), Q(x0, b, o), ...look);

  // ---- the frames ----
  const bulbs = [];                                  // round one frame, about the middle of its window
  { const X = hw + BORDER / 2, Y = hs + BORDER / 2; for (let i = 0; i < 5; i++) bulbs.push([-X + X * i / 2, Y]); for (let i = 1; i < 6; i++) bulbs.push([X, Y - Y * 2 * i / 5]); for (let i = 1; i < 5; i++) bulbs.push([X - X * i / 2, -Y]); for (let i = 1; i < 5; i++) bulbs.push([-X, -Y + Y * 2 * i / 5]); }
  const frames = {};
  for (const { id } of IDEAS) {
    const m = mesher(), col = TRIM[id], b = BORDER, o = .3;
    for (const c of [-g.x, g.x]) {
      const l = c - hw, r = c + hw;
      for (const [x0, x1, a, z] of [[l - b, r + b, s1, s1 + b], [l - b, r + b, s0 - b, s0], [l - b, l, s0, s1], [r, r + b, s0, s1]]) flat(m.quad, x0, x1, a, z, o, col, GLOSS);
      m.quad(Q(l, s0, 0), Q(l, s0, o), Q(l, s1, o), Q(l, s1, 0), GOLD, METAL); m.quad(Q(r, s0, o), Q(r, s0, 0), Q(r, s1, 0), Q(r, s1, o), GOLD, METAL);
      m.quad(Q(l, s0, 0), Q(r, s0, 0), Q(r, s0, o), Q(l, s0, o), GOLD, METAL); m.quad(Q(l - b, s0 - b, 0), Q(r + b, s0 - b, 0), Q(r + b, s0 - b, o), Q(l - b, s0 - b, o), GOLD, METAL);
      for (const [x0, x1, a, z] of [[l - b - .1, r + b + .1, s1 + b, s1 + b + .1], [l - b - .1, r + b + .1, s0 - b - .1, s0 - b], [l - b - .1, l - b, s0 - b, s1 + b], [r + b, r + b + .1, s0 - b, s1 + b]]) flat(m.quad, x0, x1, a, z, o, GOLD, METAL);
    }
    if (id === 'ladder') for (const s of [-1, 1]) {      // a dark board behind each ladder
      const x = s * LADDER.x, w = LADDER.w + .3, a = LADDER.from - .25, z = LADDER.to + .25;
      flat(m.quad, x - w, x + w, a, z, .2, [.012, .008, .03], GLOSS);
      for (const [l, r, d, u] of [[x - w - .08, x + w + .08, z, z + .1], [x - w - .08, x + w + .08, a - .1, a], [x - w - .08, x - w, a, z], [x + w, x + w + .08, a, z]]) flat(m.quad, l, r, d, u, .2, GOLD, METAL);
    }
    frames[id] = make(m.v);
  }
  // The bulbs of each window, running and then all lit, and the light round them
  const lamps = [-g.x, g.x].map(c => [i => i, () => -1].map(id => { const m = mesher(); bulbs.forEach(([x, s], i) => dome(m.quad, { at: Q(c + x, mid + s, .3), n: out, r: .33 }, id(i))); return make(m.v); }));
  const halos = [-g.x, g.x].map(c => [i => i, () => -1].map(id => { const m = mesher(); bulbs.forEach(([x, s], i) => halo(m.quad, Q(c + x, mid + s, .62), [1, 0, 0], [0, S, C], 1.15, id(i))); return make(m.v); }));
  // A pool of light in a window and spilling out round it
  const pool = [-g.x, g.x].map(c => { const m = mesher(), k = 1.5; flat(m.quad, c - hw * k, c + hw * k, mid - hs * k, mid + hs * k, .34, NONE, LAMP, [-1, -1, 2, 2]); return make(m.v); });
  const says = Object.fromEntries(IDEAS.map(({ id }, i) => { const m = mesher(), P = (x, s) => { const p = onBack(s, .03); return [x, p.y, p.z]; }; m.quad(P(-M.boardW, M.base), P(M.boardW, M.base), P(M.boardW, M.dice[0]), P(-M.boardW, M.dice[0]), NONE, PRINT, PART.says[i]); return [id, make(m.v)]; }));

  // ---- neon tubes ----
  /** A line of points as a ribbon. edge: how far from its middle its sides count as, which makes the soft glow. */
  function ribbon(v, points, wide, o, edge = 0) {
    const N = points.length, side = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = typeof wide === 'function' ? wide(i) : wide; return [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w]; });
    const at = (i, k) => [...Q(points[i][0] + side[i][0] * k, points[i][1] + side[i][1] * k, o), ...out, 0, 0, 0, LAMP, 0, edge * k];
    for (let i = 0; i < N - 1; i++) { const c = [at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1)]; for (const j of [0, 1, 2, 0, 2, 3]) v.push(...c[j]); }
  }
  /** A tube that never moves: its glow, its colour and its hot middle, to draw one after another. */
  const tube = (lines, w = .13, o = .4) => [[w * 3.6, 1], [w, 0], [w * .42, 0]].map(([wide, edge], i) => { const v = []; for (const l of lines) ribbon(v, l, wide, o + i * .01, edge); return make(v); });
  const round = c => { const X = hw + BORDER * .5, Y = hs + BORDER * .5, r = .5, p = []; for (const [x, y, a] of [[X, Y, 0], [-X, Y, 1], [-X, -Y, 2], [X, -Y, 3]]) for (let k = 0; k <= 4; k++) { const t = (a + k / 4) * Math.PI / 2; p.push([c + x - Math.sign(x) * r + r * Math.cos(t), mid + y - Math.sign(y) * r + r * Math.sin(t)]); } p.push(p[0]); return p; };
  const outline = [-g.x, g.x].map(c => tube([round(c)]));
  const rungAt = k => LADDER.from + (LADDER.to - LADDER.from) * (k - .5) / RUNGS;
  const rails = [-1, 1].map(s => tube([-1, 1].map(k => [[s * LADDER.x + k * LADDER.w, LADDER.from - .1], [s * LADDER.x + k * LADDER.w, LADDER.to + .1]]), .1));
  const rungs = [-1, 1].map(s => Array.from({ length: RUNGS }, (_, k) => tube([[[s * LADDER.x - LADDER.w + .1, rungAt(k + 1)], [s * LADDER.x + LADDER.w - .1, rungAt(k + 1)]]], .17)));

  // ---- the snake: made again for every picture ----
  const MOST = 60 * 6 * 3 + 6, skin = make(new Array(MOST * 12).fill(0)), buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING), data = new Float32Array(MOST * 12);
  const draw = (m, from = 0, n = m.n) => { gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, from, n); };
  const paint = (b, colour, power = 1, solid = true) => { gl.uniform4f(b.u.uTile, 0, 0, solid ? -1 : 0, 0); gl.uniform4f(b.u.uTint, ...colour.map(x => x * power), solid ? Math.min(1, power) : 1); };
  const glowing = (b, [soft, colour, middle], c, power) => { paint(b, c, power * .75, false); draw(soft); paint(b, c, .25 + .75 * power); draw(colour); if (power > .3) { paint(b, hot(c), power); draw(middle); } };
  function snake(b, s) {
    const n = s.snake, line = [[n.x, n.s], ...n.trail], w = s.windows[s.turn];
    // A ripple runs down it, so it always slithers
    const N = line.length, points = line.map(([x, y], i) => { const a = line[Math.max(0, i - 2)], b = line[Math.min(N - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = .42 * Math.min(1, i / 12) * Math.sin(i * .42 - n.age * 7) / l; return [x - (b[1] - a[1]) * k, y + (b[0] - a[0]) * k]; });
    const gulp = w.stage === 'hit' ? w.time * 42 : -9, thick = k => i => k * Math.min(1, (N - i) / 14 + .15) * (1 + 1.1 * Math.exp(-((i - gulp) ** 2) / 8)), v = [], ends = [];
    for (const [wide, edge, o] of [[.8, 1, .5], [.27, 0, .52], [.1, 0, .54]]) { ribbon(v, points, thick(wide), o, edge); ends.push(v.length / 12); }
    // Its head, turned the way it looks. Looking left it is mirrored, not upside down.
    const wide = 1.75, tall = 1.26, c = Math.cos(n.a), z = Math.sin(n.a), up = c < 0 ? -1 : 1, art = TOY.snake(w.stage === 'lit' || (w.stage === 'hit' && w.time < .12) ? 1 : 0);
    const at = (x, y) => Q(n.x + (x * c - y * up * z), n.s + (x * z + y * up * c), .6), p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [...at(x * wide + .45, y * tall), ...out, 0, 0, 0, PRINT, art[0] + (x + 1) / 2 * art[2], art[1] + (1 - y) / 2 * art[3]]);
    for (const j of [0, 1, 2, 0, 2, 3]) v.push(...p[j]);
    data.set(v); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, v.length);
    paint(b, LIME, .55, false); draw(skin, 0, ends[0]); paint(b, LIME, 1); draw(skin, ends[0], ends[1] - ends[0]); paint(b, hot(LIME), 1); draw(skin, ends[1], ends[2] - ends[1]);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(b.u.uArt, 4); draw(skin, ends[2], 6);
    gl.uniform1i(b.u.uArt, 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  const phase = [0, 1.5]; let before = 0;
  const bright = w => w.stage === 'lit' ? 1 : w.stage === 'hit' ? 1.15 * (1 - (w.time / w.long) ** 3) : 0;
  return {
    solid(b, seen, { lights: s, time }) {
      const { id } = s.idea; draw(frames[id]);
      if (!seen) return;
      draw(says[id]);
      if (id !== 'bulbs') return;
      const dt = Math.min(.1, Math.max(0, time - before)); before = time;
      gl.uniform1f(b.u.uPace, 1);
      // Slow while it rests, racing faster and faster as it builds up, then all lit.
      s.windows.forEach((w, i) => { phase[i] += dt * (w.stage === 'build' ? 3 + 2.2 * w.time : w.stage === 'hit' ? 6 : .5); gl.uniform1f(b.u.uTime, phase[i]); draw(lamps[i][bright(w) ? 1 : 0]); });
    },
    /** Everything that shines. Colours here are already multiplied by how solid they are. */
    over(b, { lights: s, time }) {
      const { id } = s.idea;
      s.windows.forEach((w, i) => {
        const k = bright(w) * .8, near = w.stage === 'build' && id === 'bulbs' ? .10 + .06 * Math.sin(w.time * 18) : 0;
        if (TUBE[id]) glowing(b, outline[i], k ? LIT[id] : TUBE[id], k ? Math.min(1, k) : id === 'snake' && s.turn === i && w.stage === 'build' ? .55 + .25 * Math.sin(w.time * 9) : .32);
        if (k || near) { paint(b, LIT[id], (k || near) * (w.stage === 'hit' ? 1.5 : 1), false); draw(pool[i]); }
        if (id !== 'ladder') return;
        glowing(b, rails[i], TUBE.ladder, w.stage === 'rest' ? .35 : .7);
        rungs[i].forEach((r, n) => { const on = w.rung === n + 1, top = n === RUNGS - 1; glowing(b, r, top ? LIT.ladder : PINK, on ? 1 : n + 1 < w.rung ? .28 : top ? .3 : .1); });
      });
      if (s.snake) snake(b, s);
      if (id !== 'bulbs') return;
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.uniform1f(b.u.uPace, 1);
      s.windows.forEach((w, i) => { gl.uniform1f(b.u.uTime, phase[i]); draw(halos[i][bright(w) ? 1 : 0]); });
    },
  };
}
