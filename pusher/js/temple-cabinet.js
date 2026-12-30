// The Temple of Tickets cabinet. Its shape is the Snakes and Ladders one (snakes-cabinet.js) in other colours; the backboard's moving parts are drawn from here.
import { mesher, norm, cross } from './view.js';
import { LIT, CLEAR, GLOSS, LAMP, dome, halo } from './kit.js';
import { PATH, along, onBack, onPanel } from './snakes-machine.js';
import { FROM, bulbs, machine, shelf, sign, toys, cover, beside } from './snakes-cabinet.js';
import { toyArt, tillArt } from './snakes-art.js';
import { PART, STRIP, lampsAt, stripArt, HALF_SQUARE, HEART, squareAt, tileAt, boardArt, signArt, displayArt, heartArt } from './temple-art.js';
import { TEMPLE } from './temple-machine.js';

const PAINTWORK = { GREEN: [.33, .008, .012], DEEP: [.10, .004, .006], NIGHT: [.03, .004, .004], PART }, NONE = [0, 0, 0], BW = TEMPLE.boardW;
const P = (x, s, off = 0) => { const p = onBack(s, off); return [x, p.y, p.z]; };

/** What moves: the lights on the trail, the temple wheel, the dice wheel and the words beside it. */
function setup({ gl, M, make, texture }) {
  const all = bulbs(M), X = [1, 0, 0], one = draw => { const m = mesher(); draw(m); return make(m.v); };
  const panel = one(m => m.quad(P(-BW, M.dice[0]), P(BW, M.dice[0]), P(BW, M.dice[1]), P(-BW, M.dice[1]), NONE, LIT, [0, 0, 1, 1]));
  const heart = one(m => m.quad(P(-HEART.x, HEART.from, .05), P(HEART.x, HEART.from, .05), P(HEART.x, HEART.to, .05), P(-HEART.x, HEART.to, .05), NONE, LIT, [0, 0, 1, 1]));
  const zero = onBack(0, .07), [w, h] = HALF_SQUARE.map(x => x * 1.55), rel = (x, s) => { const p = onBack(s, .07); return [x, p.y - zero.y, p.z - zero.z]; };
  const lamp = one(m => m.quad(rel(-w, -h), rel(w, -h), rel(w, h), rel(-w, h), NONE, LAMP, [-1, -1, 2, 2]));      // one lit square, about the middle of the machine's first square
  const shade = one(m => m.quad(P(-BW, M.board[0], .04), P(BW, M.board[0], .04), P(BW, M.board[1], .04), P(-BW, M.board[1], .04), NONE, LAMP, [0, 0, 1, 1]));
  const lights = one(m => {
    all.forEach((b, i) => halo(m.quad, b.at.map((c, k) => c + b.n[k] * .35), X, norm(cross(b.n, X)), 1.25, i));
    M.plates.forEach((p, i) => halo(m.quad, p[0].map((_, k) => (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4 + (k === 2 ? .3 : 0)), X, norm([0, 1, .35]), 2.3, i, 1));
  });
  // The bulbs that count a push, dark and lit, and the light round each that is lit
  const row = n => {
    const count = lampsAt(n).map(x => ({ at: P(x, (M.base + M.dice[0]) / 2, .05), n: norm([0, -Math.cos(M.lean), Math.sin(M.lean)]), r: .56 }));
    const dark = one(m => count.forEach(b => dome(m.quad, b, 0, [.16, .012, .02], GLOSS))), on = one(m => count.forEach(b => dome(m.quad, b, -1)));
    const shine = one(m => count.forEach(b => halo(m.quad, b.at.map((c, k) => c + b.n[k] * .6), X, norm(cross(b.n, X)), 1.7, -1))), each = dark.n / count.length;
    return { n, dark, on, shine, each };
  };
  const rows = new Map([[8, row(8)]]); let bulb = rows.get(8);
  // The clear walls of the channels, and the clear cover
  const clear = one(m => {
    for (const s of [1, -1]) for (let k = 0; k < 24; k++) {
      const p = [k, k + 1].map(i => { const o = along(FROM + (PATH - FROM) * i / 24); return [s * (o.x + Math.sin(o.a) * .34), o.y - Math.cos(o.a) * .34, o.z]; });
      m.quad(p[0], p[1], [p[1][0], p[1][1], p[1][2] + 1.1], [p[0][0], p[0][1], p[0][2] + 1.1], NONE, CLEAR);
    }
    cover(M, m);
  });
  const [frames, knob, readout, shineOn] = beside().map(m => make(m.v)), sink = onPanel(0, 0, -.3).map((v, i) => v - onPanel(0, 0)[i]);
  const DARK = { skulls: 0, goblets: 0, light: -1 };
  for (const [unit, art] of [[5, displayArt(['', ''], ['', ''])], [6, tillArt('\u00a30.00', false)], [7, heartArt(DARK)]]) texture(unit, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, art));
  const again = (unit, art) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, art); gl.generateMipmap(gl.TEXTURE_2D); };
  const draw = (m, from = 0, n = m.n) => { gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, from, n); };
  return {
    /** Have this many bulbs to count a push with. */
    bulbs(n) {
      if (n === bulb.n) return;
      if (!rows.has(n)) rows.set(n, row(n));
      bulb = rows.get(n); gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, ...STRIP, gl.RGBA, gl.UNSIGNED_BYTE, stripArt(n)); gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** Put words on the display each side of the dice wheel, light number n on it, and mark the one to hope for. */
    say(left, right, n, still, want) { again(5, displayArt(left, right, n, still, want)); },
    /** Show what is in the tray, and whether there is anything to collect. */
    till(text, some) { again(6, tillArt(text, some)); },
    /** The middle of the board: see heartArt. */
    heart(show) { again(7, heartArt(show)); },
    solid(b, seen, show) {
      if (seen) gl.uniform1i(b.u.uArt, 6);
      draw(frames); draw(readout);
      if (show.press) gl.uniform3f(b.u.uAt, ...sink);
      draw(knob);
      if (seen) gl.uniform1i(b.u.uArt, 1);
      gl.uniform3f(b.u.uAt, 0, 0, 0);
      if (seen) { const { n, on, dark, each } = bulb; if (show.push) draw(on, 0, show.push * each); if (show.push < n) draw(dark, show.push * each, (n - show.push) * each); }
    },
    over(b, show) {
      gl.uniform1i(b.u.uArt, 5); draw(panel);
      gl.uniform1i(b.u.uArt, 1); draw(clear);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(b.u.uTile, 0, 0, -1, 0); gl.uniform4f(b.u.uTint, 0, 0, 0, .16); draw(shade);
      gl.uniform1i(b.u.uArt, 7); draw(heart); gl.uniform1i(b.u.uArt, 1);
      for (const [n, ...colour] of show.lamps) { const [x, s] = squareAt(n), p = onBack(s, .07); gl.uniform4f(b.u.uTile, ...tileAt(n)); gl.uniform3f(b.u.uAt, x, p.y, p.z); gl.uniform4f(b.u.uTint, ...colour); draw(lamp); }
      gl.uniform3f(b.u.uAt, 0, 0, 0);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE); draw(lights);
      if (show.push) draw(bulb.shine, 0, show.push * 6);
      if (show.call > .5) draw(shineOn);
      if (show.glow >= 0) for (let k = 0; k < 3; k++) draw(lights, (all.length + show.glow) * 6, 6);
    },
  };
}
export const CABINET = { machine: M => machine(M, PAINTWORK), shelf: M => shelf(M, PAINTWORK), sign, toys, setup, art: boardArt, toyArt, signArt, signHeight: 0 };
