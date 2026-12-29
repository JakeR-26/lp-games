// The look of the things a 2p rolls into: the sliding snake, the dice cup and the two fixed mouths. See snakes-gates.js.
import { mesher } from './view.js';
import { METAL, BULB, GLOSS, PRINT } from './kit.js';
import { SNAKES as M, onBack } from './snakes-machine.js';
import { PART } from './snakes-art.js';
import { GATES, places, openness } from './snakes-gates.js';

const NONE = [0, 0, 0], GREEN = [.10, .62, .08], LIME = [.62, .86, .10], BELLY = [.95, .78, .18], WHITE = [.95, .95, .9], BLACK = [.008, .008, .012], THROAT = [.10, .004, .01], PINK = [.85, .10, .16], RED = [.70, .02, .05], GOLD = [1, .62, .12];
const C = Math.cos(M.lean), S = Math.sin(M.lean);
// Shapes are given as across, up the backboard and out from it.
const world = ([x, s, o]) => [x, s * S - o * C, s * C + o * S];
/** Part of an egg shape: from and to are how far round it goes from its top, 0 to 1 half way round. */
function egg(m, [x, s, o], [a, b, c], colour, { kind = GLOSS, from = 0, to = 1, n = 18, id = 0 } = {}) {
  const N = Math.max(5, Math.round(n * .6 * (to - from))), at = (i, k) => {
    const t = i / n * 2 * Math.PI, u = (from + (to - from) * k / N) * Math.PI, d = [Math.sin(u) * Math.cos(t), Math.cos(u), Math.sin(u) * Math.sin(t)];
    const r = world([d[0] / a, d[1] / b, d[2] / c]), l = Math.hypot(...r);
    return [...world([x + d[0] * a, s + d[1] * b, o + d[2] * c]), ...r.map(q => q / l), ...colour, kind, id, 0];
  };
  for (let i = 0; i < n; i++) for (let k = 0; k < N; k++) { const p = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]; for (const j of [0, 1, 2, 0, 2, 3]) m.v.push(...p[j]); }
}
/** A flat round or oval patch facing out. */
function patch(m, [x, s, o], [a, b], colour, kind = GLOSS, n = 26) {
  const p = t => world([x + a * Math.cos(t), s + b * Math.sin(t), o]);
  for (let i = 1; i < n - 1; i++) { const q = [0, i, i + 1].map(k => p(k / n * 2 * Math.PI)); for (const c of q) m.v.push(...c, ...world([0, 0, 1]), ...colour, kind, 0, 0); }
}
function eyes(m, lit) {
  for (const x of [-.72, .72]) {
    egg(m, [x, 1.2, .95], [.5, .55, .5], WHITE, lit ? { kind: BULB, id: -1 } : {});
    if (!lit) { egg(m, [x * .9, 1.12, 1.32], [.24, .32, .16], BLACK, { n: 10 }); egg(m, [x * .9 + .08, 1.26, 1.45], [.07, .08, .05], WHITE, { n: 6 }); }
  }
}
/** The top of the head, resting on the line its mouth shuts along. */
function crown(m) {
  egg(m, [0, 0, 0], [1.75, 1.75, 1.35], GREEN, { to: .5, n: 24 });
  egg(m, [0, 0, .1], [1.72, .26, 1.32], LIME, { n: 24 });
  for (const x of [-.32, .32]) egg(m, [x, .42, 1.32], [.09, .12, .07], BLACK, { n: 8 });
  for (const x of [-.85, .85]) egg(m, [x, -.12, 1.0], [.17, .52, .17], WHITE, { from: .4, n: 8 });
  egg(m, [0, 1.35, .55], [.28, .3, .3], BELLY, { n: 10 });
}
function jaw(m) {
  egg(m, [0, -.35, 0], [1.7, .62, .5], LIME, { n: 24 }); egg(m, [0, -.05, .22], [.62, .22, .3], PINK, { n: 14 });
}
/** The inside of its mouth, tall enough for how far it is open. */
const throat = tall => m => { const s = -.3 + tall / 2; patch(m, [0, s, .03], [1.5, tall / 2 + .1], PINK); patch(m, [0, s, .06], [1.3, tall / 2], THROAT); patch(m, [0, s + .05, .08], [.95, tall * .36], BLACK); };
/** The plate with a slot in it, in a fixed mouth. */
function plate(m) {
  const box = (a, b, c, d, o, colour, kind) => m.quad(...[[a, c, o], [b, c, o], [b, d, o], [a, d, o]].map(world), colour, kind);
  box(-1.15, 1.15, -.3, 2.3, .14, RED, GLOSS); box(-.72, .72, -.3, 2.25, .18, GOLD, METAL); box(-.52, .52, -.3, 2.08, .22, BLACK, GLOSS);
}
/** The cup, on its side with its mouth to the player, about its middle. */
function cup(m) {
  const n = 28, ring = (a, ra, oa, b, rb, ob, colour, kind) => { for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, u = (i + 1) / n * 2 * Math.PI, p = (r, o, q) => world([r * Math.cos(q), r * Math.sin(q), o]); m.quad(p(ra, oa, t), p(ra, oa, u), p(rb, ob, u), p(rb, ob, t), colour, kind); } };
  ring(0, 1.05, -.75, 0, 1.38, .8, RED, GLOSS); ring(0, 1.44, .55, 0, 1.5, .85, GOLD, METAL); ring(0, 1.38, .8, 0, 1.44, .55, GOLD, METAL); ring(0, 1.16, -.45, 0, 1.24, -.15, GOLD, METAL);
  ring(0, 1.5, .85, 0, 1.22, .85, GOLD, METAL); ring(0, 1.22, .85, 0, .9, -.55, [.16, .03, .02], GLOSS);
  patch(m, [0, 0, -.55], [.92, .92], BLACK);
  egg(m, [0, 0, -.7], [1.05, 1.05, .2], RED, { n: 20 });
}
/** The little dice in the cup. */
function cube(m) {
  const h = .5, box = (o, r, u) => m.quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => world(o.map((x, i) => h * (x + r[i] * a + u[i] * b)))), WHITE, GLOSS);
  box([0, 0, 1], [1, 0, 0], [0, 1, 0]); box([0, 1, 0], [1, 0, 0], [0, 0, -1]); box([0, -1, 0], [1, 0, 0], [0, 0, 1]); box([1, 0, 0], [0, 0, -1], [0, 1, 0]); box([-1, 0, 0], [0, 0, 1], [0, 1, 0]);
  for (const [x, y] of [[0, 0], [-.27, -.27], [.27, .27], [-.27, .27], [.27, -.27]]) patch(m, [x, y, h + .01], [.1, .1], [.6, .01, .02], GLOSS, 10);
}
const SEGMENT = .82, TAIL = 34;
export function gateLook({ gl, make }) {
  const built = f => { const m = mesher(); f(m); return make(m.v); };
  const head = built(m => { crown(m); }), look = built(m => eyes(m, false)), glare = built(m => eyes(m, true)), chin = built(jaw), mouths = [1.5, 2.2, 3].map(t => built(throat(t))), slot = built(plate), beaker = built(cup), die = built(cube);
  const bead = [GREEN, LIME].map(c => built(m => { egg(m, [0, 0, 0], [.72, .72, .6], c, { n: 14 }); egg(m, [0, .1, .42], [.3, .34, .24], c === GREEN ? BELLY : GREEN, { n: 8 }); }));
  const lump = built(m => egg(m, [0, 0, .1], [1.12, 1.12, .95], BELLY, { n: 16 }));
  const flat = (a, b, o, part, kind = PRINT, colour = NONE) => m => { const W = M.boardW, p = (x, s) => { const q = onBack(s, o); return [x, q.y, q.z]; }; m.quad(p(-W, a), p(W, a), p(W, b), p(-W, b), colour, kind, part); };
  const lane = built(flat(-.05, M.lane, .01, PART.lane)), says = GATES.map((_, i) => built(flat(M.lane, M.dice[0], .02, PART.says[i])));
  const rail = built(m => { for (const s of [3.0, 3.3]) for (const [a, b, c, d] of [[s, .12, s, .42], [s, .42, s + .22, .42]]) m.quad(...[[-M.boardW, a, b], [M.boardW, a, b], [M.boardW, c, d], [-M.boardW, c, d]].map(p => { const w = world(p); return [w[0], w[1] + M.back, w[2] + M.lipZ]; }), GOLD, METAL); });
  const hanger = built(m => { const b = (x, s, o) => world([x, s, o]); m.quad(b(-.42, 1, .05), b(.42, 1, .05), b(.42, 1.7, .5), b(-.42, 1.7, .5), GOLD, METAL); egg(m, [0, 1.95, .42], [.7, .34, .3], RED, { n: 16 }); });
  return (b, show) => {
    const g = show.gate, draw = m => { gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
    const at = (x, s, o = 0, tip = 0) => { const p = onBack(s, o); gl.uniform3f(b.u.uAt, x, p.y, p.z); gl.uniform4f(b.u.uTurn, Math.sin(tip / 2), 0, 0, Math.cos(tip / 2)); };
    gl.uniform3f(b.u.uAt, 0, 0, 0); gl.uniform4f(b.u.uTurn, 0, 0, 0, 0);
    draw(lane); draw(says[GATES.indexOf(g.how)]);
    const open = openness(g), ate = g.since < g.how.busy, face = (x, o, lit) => { at(x, .1); if (o > .2) draw(mouths[o > .8 ? 2 : o > .5 ? 1 : 0]); draw(chin); if (g.how.kind === 'fixed') draw(slot); at(x, .55 + 1.75 * o, .1); draw(head); draw(lit ? glare : look); };
    if (g.how.kind === 'snake') {
      const [x] = places(g), swallowed = ate ? g.since * 16 - 1 : -9;
      for (let k = TAIL; k >= 0; k--) {
        const X = x - 1.5 - k * SEGMENT; if (X < -M.boardW + .3) continue;
        at(X, 1.55 + .75 * Math.sin(k * .75 - g.clock * 3) * Math.min(1, k / 3 + .2), .35); draw(Math.abs(k - swallowed) < .8 ? lump : bead[k >> 1 & 1]);
      }
      face(x, open, ate && g.since > .1);
    } else if (g.how.kind === 'cup') {
      draw(rail);
      const [x] = places(g), t = ate ? g.since : 9, shake = t < .7 ? Math.sin(t * 60) * .22 : 0, tip = t > .6 ? Math.max(0, Math.sin(Math.min(1, (t - .6) / .9) * Math.PI)) : 0;
      at(x + shake * .3, 1.2, .5); draw(hanger);
      at(x + shake, 1.2 + tip * .9, .75 + tip * .8, -tip * 1.5); draw(beaker);
      if (tip < .5) { at(x + shake * 1.6, .95 + tip * .9 + Math.abs(shake) * 2, .75 + tip * .8); draw(die); }
    } else places(g).forEach((x, i) => face(x, 1, ate && g.at === i));
    gl.uniform3f(b.u.uAt, 0, 0, 0); gl.uniform4f(b.u.uTurn, 0, 0, 0, 0);
  };
}
