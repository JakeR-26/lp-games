// Every picture on the Snakes and Ladders machine, drawn on the spot: the board, the sign, the dice display, the chutes and the tickets.
import { canvas, FONT, GOLD, TAU, fade, glow, oval, slab, star, fat, coin2p, bundleArt, BUNDLE_AT } from './pens.js';
import { SNAKES } from './snakes-machine.js';
import { PUSH, BOARDS, cellOf } from './snakes-rules.js';

const INK = '#06281c';
const S = 2048, U = S / (2 * SNAKES.boardW);                                  // pixels for one unit of the machine
const BOARD_H = Math.round((SNAKES.board[1] - SNAKES.board[0]) * U), TALL = BOARD_H + 850;
const at = (x, y, w, h) => [x / S, y / TALL, w / S, h / TALL], Y = BOARD_H + 10;
export const PART = {
  board: at(0, 2, S, BOARD_H - 4), shelf: at(530, Y + 2, 1516, 74),
  says: at(530, Y + 92, 1516, 82), chute: at(2, Y + 92, 396, 476), side: at(2, Y + 584, S - 4, 252 - 4), slide: at(410, Y + 192, 1080, 170), funnel: at(1502, Y + 192, 540, 170), tray: at(410, Y + 382, 700, 190), lip: at(1122, Y + 382, 400, 190), wall: at(1534, Y + 382, 508, 60),
};
/** Where the bulbs that count a push are, across the machine. */
export const LAMPS = Array.from({ length: PUSH.roll }, (_, i) => (i - (PUSH.roll - 1) / 2) * 1.72);
/** The grid on the board: its edge, and the size of a square, in pixels of the picture. */
const EDGE = 40, CW = (S - 2 * EDGE) / 10, CH = (BOARD_H - 2 * EDGE) / 10;
/** The middle of a square in the picture of the board. */
export const middle = n => { const [c, r] = cellOf(n); return [EDGE + (c + .5) * CW, BOARD_H - EDGE - (r + .5) * CH]; };
/** Where a square is in the picture: its middle, and half its size. */
export const tileAt = n => { const [x, y] = middle(n); return [x / S, y / TALL, CW / 2 / S, CH / 2 / TALL]; };
export const SQUARE = [CW, CH], UNIT = U;                                     // a square's size, and how much of the picture is one unit of the machine
/** The middle of a square on the machine: across, and up the backboard. And half a square's size. */
export const squareAt = n => { const [x, y] = middle(n); return [x / U - SNAKES.boardW, SNAKES.board[1] - y / U]; };
export const HALF_SQUARE = [CW / U / 2, CH / U / 2];

// ---- squares ----
/** A dice face, r across from the middle. */
export function diceFace(g, n, r, face = '#fff', pip = '#c4161c') {
  slab(g, -r, -r, 2 * r, 2 * r, r * .32); g.fillStyle = face; g.fill();
  const d = r * .52, dots = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] }[n];
  g.fillStyle = pip; for (const [x, y] of dots) { oval(g, x * d, y * d, n === 1 ? r * .27 : r * .19); g.fill(); }
}
export const TILES = {
  tickets: { face: ['#ffd25e', '#f39a1c'], name: 'Win that many tickets' },
  jackpot: { face: ['#ff5a63', '#c4122f'], name: 'The jackpot goes up' },
  again: { face: ['#58c4ff', '#1767d6'], name: 'Roll again' },
  shower: { face: ['#46e0c8', '#0c8f8b'], name: 'Coin shower' },
  double: { face: ['#c08bff', '#6a2bd0'], name: 'Next ticket square counts double' },
  bundle: { face: ['#ff8fd0', '#d1318f'], name: 'A ticket bundle drops onto the pile' },
};
/** What is drawn on a special square, in a space about 200 by 140 round the middle. */
export function tile(g, { kind, n }) {
  if (kind === 'tickets') fat(g, n, 0, 4, 96, '#fff', '#8a3b00', 22);
  if (kind === 'jackpot') { fat(g, 'POT', 0, -27, 58, '#ffe95c', '#5c0014', 16); fat(g, 'BOOSTER', 0, 30, 60, '#fff', '#5c0014', 10, 190); }
  if (kind === 'double') fat(g, 'x2', 0, 2, 88, '#fff', '#32007a', 20);
  if (kind === 'again') { g.save(); g.rotate(-.18); g.fillStyle = '#07245c'; slab(g, -43, -38, 86, 86, 26); g.fill(); diceFace(g, 5, 40); g.restore(); }
  if (kind === 'shower') for (const [x, y] of [[-44, 14], [0, -20], [44, 18]]) coin2p(g, x, y, 33);
  if (kind === 'bundle') { g.save(); g.rotate(-.1); g.lineWidth = 8; g.strokeStyle = '#5c0a40'; slab(g, -62, -34, 124, 68, 10); g.fillStyle = '#ffe9a8'; g.stroke(); g.fill(); g.fillStyle = '#d1318f'; g.fillRect(-62, -12, 124, 24); star(g, 0, 0, 27); g.lineWidth = 7; g.stroke(); g.fillStyle = GOLD; g.fill(); g.restore(); }
}
/** slim: how thick to draw it, 1 as usual. short: how far before the middle of its last square it stops, where another one starts or a prize is. */
function ladder(g, a, b, slim = 1, short = 0) {
  const [x, y] = middle(a), [X, Z] = middle(b), long = Math.hypot(X - x, Z - y) - short, w = 34 * slim;
  g.save(); g.translate(x, y); g.rotate(Math.atan2(Z - y, X - x)); g.lineCap = 'round';
  const lines = (dy, colour, side, rung) => {
    g.strokeStyle = colour; g.lineWidth = rung * slim; g.beginPath();
    for (let k = 1, n = Math.round(long / (52 * slim)); k < n; k++) { const t = 4 + (long - 8) * k / n; g.moveTo(t, -w + dy); g.lineTo(t, w + dy); }
    g.stroke(); g.lineWidth = side * slim; g.beginPath(); for (const s of [-w, w]) { g.moveTo(-20 * slim, s + dy); g.lineTo(long + 20 * slim, s + dy); } g.stroke();
  };
  lines(9 * slim, 'rgb(0 30 15 / .35)', 24, 20); lines(0, '#5e2c00', 26, 22); lines(0, '#ffb42e', 15, 11); lines(-3 * slim, '#ffe9a0', 4, 3);
  g.restore();
}
export const SKINS = [['#ff5470', '#ffd23f', '#7a0a2a'], ['#8f5bff', '#ff9bf0', '#2e0c80'], ['#ff8a1f', '#ffe45c', '#7a2c00'], ['#26b6ff', '#c4f6ff', '#06407e'], ['#ff4fb4', '#ffe0f2', '#76084c'], ['#7ddc2a', '#f4ff8a', '#1f5c06'], ['#f23b2f', '#ffb199', '#6b0905']];
const GIANT = ['#8f5bff', '#ffd9fb', '#2e0c80'];
/** A snake along a set of points, head first. */
export function snakeOn(g, points, [skin, spots, edge], wide, slim = 1) {
  const N = points.length, w = i => wide * (i < N * .12 ? .82 + i / N * 1.5 : 1 - ((i / N - .12) / .88) ** 2 * .72);
  g.lineCap = g.lineJoin = 'round';
  const body = (extra, colour, dy = 0, from = 0) => { for (let i = N - 1; i > from; i--) { g.strokeStyle = colour; g.lineWidth = Math.max(2, w(i) + extra); g.beginPath(); g.moveTo(points[i][0], points[i][1] + dy); g.lineTo(points[i - 1][0], points[i - 1][1] + dy); g.stroke(); } };
  body(12 * slim, 'rgb(0 30 15 / .3)', 10 * slim); body(14 * slim, edge); body(0, skin);
  g.fillStyle = spots;
  for (let i = 7; i < N - 4; i += 5) { const [x, y] = points[i], q = points[i + 1], t = Math.atan2(q[1] - y, q[0] - x); g.save(); g.translate(x, y); g.rotate(t); g.beginPath(); g.moveTo(-w(i) * .34, 0); g.lineTo(0, -w(i) * .36); g.lineTo(w(i) * .34, 0); g.lineTo(0, w(i) * .36); g.fill(); g.restore(); }
}
/** Its head, looking along t, about r in size. */
export function snakeHead(g, x, y, t, r, [skin, spots, edge], mood = 'idle') {
  g.save(); g.translate(x, y); g.rotate(t); if (Math.cos(t) < 0) g.scale(1, -1);
  g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#e3123a'; g.lineWidth = r * .16;
  if (mood !== 'blink') { g.beginPath(); g.moveTo(r * 1.1, r * .2); g.lineTo(r * 1.75, r * .2); g.lineTo(r * 2.05, -r * .02); g.moveTo(r * 1.75, r * .2); g.lineTo(r * 2.05, r * .42); g.stroke(); }
  oval(g, r * .18, 0, r * 1.2, r * .88); g.fillStyle = skin; g.lineWidth = r * .16; g.strokeStyle = edge; g.fill(); g.stroke();
  g.lineWidth = r * .11; g.beginPath(); g.moveTo(r * 1.15, r * .3); g.quadraticCurveTo(r * .6, r * (mood === 'happy' ? .85 : .62), -r * .05, r * .32); g.stroke();
  if (mood === 'open') {                         // wide open, with two teeth
    g.fillStyle = '#7a0a1e'; g.lineWidth = r * .14; g.beginPath(); g.moveTo(r * 1.36, -r * .3); g.quadraticCurveTo(r * .5, r * .1, -r * .1, r * .3); g.quadraticCurveTo(r * .5, r * .95, r * 1.2, r * .98); g.quadraticCurveTo(r * .95, r * .3, r * 1.36, -r * .3); g.fill(); g.stroke();
    g.fillStyle = '#fff'; for (const [x, y, d] of [[.98, -.1, 1], [.78, .86, -1]]) { g.beginPath(); g.moveTo(r * (x - .13), r * y); g.lineTo(r * (x + .13), r * (y - .06 * d)); g.lineTo(r * (x + .04), r * (y + .34 * d)); g.fill(); }
  }
  for (const [ex, ey, k] of [[-.02, -.62, 1], [.62, -.6, .92]]) {
    oval(g, r * ex, r * ey, r * .37 * k); g.fillStyle = '#fff'; g.lineWidth = r * .11; g.fill(); g.stroke();
    if (mood === 'blink') { oval(g, r * ex, r * ey, r * .33 * k); g.fillStyle = skin; g.fill(); continue; }
    oval(g, r * (ex + .1), r * (ey + .03), r * .2 * k); g.fillStyle = '#111'; g.fill(); oval(g, r * (ex + .16), r * (ey - .06), r * .08); g.fillStyle = '#fff'; g.fill();
  }
  g.fillStyle = spots; oval(g, r * -.55, r * .05, r * .16); g.fill(); g.restore();
}
/** Points along a snake that lies between two places, head first. roll: how many times over its waves have run along it. */
export function snakeLine(x, y, X, Z, N, roll = 0, slim = 1) {
  const long = Math.hypot(X - x, Z - y), t = Math.atan2(Z - y, X - x), waves = Math.max(1.5, Math.round(long / 170) / 2 + .5), points = [];
  for (let k = 0; k < N; k++) { const q = k / (N - 1), side = Math.sin((q * waves + roll) * TAU) * (long > 500 ? 36 : 27) * slim * Math.sin(Math.min(1, q * 3) * Math.PI / 2) * (1 - q * .3); points.push([x + (X - x) * q - Math.sin(t) * side, y + (Z - y) * q + Math.cos(t) * side]); }
  return points;
}
function snake(g, from, to, i, slim = 1, short = 0) {
  const [x, y] = middle(from), [X0, Z0] = middle(to), full = Math.hypot(X0 - x, Z0 - y), X = X0 - (X0 - x) * short / full, Z = Z0 - (Z0 - y) * short / full;
  const long = full - short, points = snakeLine(x, y, X, Z, long > 500 ? 74 : 46, 0, slim);
  const skin = SKINS[i % SKINS.length];
  snakeOn(g, points, skin, (long > 500 ? 48 : 40) * slim, slim);
  const [a, b] = points, face = Math.atan2(a[1] - b[1], a[0] - b[0]);
  snakeHead(g, a[0], a[1], Math.cos(face) < 0 ? Math.PI + .25 : -.25, (long > 500 ? 44 : 38) * slim, skin);
}
/** One enormous snake that lies on all of these squares, tail first. Each has a spot on its back, with its number. */
function giantSnake(g, squares) {
  const [skin, spots, edge] = GIANT, at = squares.map(middle), end = at.length - 1, points = [], N = end * 8;
  for (let i = 0; i <= N; i++) {
    const near = [-.4, -.2, 0, .2, .4].map(d => { const p = Math.max(0, Math.min(end, i / 8 + d)), n = Math.min(end - 1, Math.floor(p)); return at[n].map((v, c) => v + (at[n + 1][c] - v) * (p - n)); });
    const wave = Math.cos(i / 8 * Math.PI) * 13, n = Math.min(end - 1, Math.floor(i / 8)), flat = at[n][1] === at[n + 1][1];
    points.push([0, 1].map(c => near.reduce((s, q) => s + q[c], 0) / near.length + (flat || c ? 0 : wave)));
  }
  const wide = i => 98 * Math.min(1, .5 + i / 40);
  g.lineCap = g.lineJoin = 'round';
  for (const [more, colour, dy] of [[14, 'rgb(0 0 0 / .3)', 12], [16, edge, 0], [0, skin, 0]]) for (let i = 1; i <= N; i++) { g.strokeStyle = colour; g.lineWidth = wide(i) + more; g.beginPath(); g.moveTo(points[i - 1][0], points[i - 1][1] + dy); g.lineTo(points[i][0], points[i][1] + dy); g.stroke(); }
  squares.slice(0, -1).forEach((n, i) => {
    const [x, y] = points[i * 8]; oval(g, x, y, i ? 42 : 32, i ? 36 : 25); g.fillStyle = spots; g.fill();
    g.font = `900 ${i ? 42 : 32}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = edge; g.fillText(n, x, y + 2);
  });
  const [x, y] = points[N]; snakeHead(g, x, y, Math.PI + .12, 68, GIANT, 'happy');
}
/** still: with the snakes that move drawn where they start, for a picture that nothing is laid over. */
function board(g, { plain, jumps, squares, slim, places, chaser, giant }, still) {
  const W = S, H = BOARD_H;
  g.fillStyle = fade(g, 0, 0, W, H, '#ffe07a', '#e08a18', '#ffd865', '#b8620c'); g.fillRect(0, 0, W, H);
  g.fillStyle = INK; g.fillRect(EDGE - 10, EDGE - 10, W - 2 * EDGE + 20, H - 2 * EDGE + 20);
  for (let n = 1; n <= 100; n++) {
    const [x, y] = middle(n), sq = squares[n], [c, r] = cellOf(n), l = x - CW / 2 + 3, t = y - CH / 2 + 3, w = CW - 6, h = CH - 6;
    slab(g, l, t, w, h, 14);
    g.fillStyle = sq ? fade(g, 0, t, 0, t + h, ...TILES[sq.kind].face) : plain[(c + r + 1) % 2]; g.fill();
    if (n === 100) { slab(g, l, t, w, h, 14); g.fillStyle = glow(g, x, y, CW * .6, '#fffbd0', '#ffd21f', '#ff8a00'); g.fill(); }
    if (n === 1) { slab(g, l, t, w, h, 14); g.fillStyle = fade(g, 0, t, 0, t + h, '#ffffff', '#b8f5d2'); g.fill(); }
    g.globalAlpha = .22; g.fillStyle = '#fff'; slab(g, l + 6, t + 5, w - 12, h * .3, 10); g.fill(); g.globalAlpha = 1;
    if (n === 1 || n === 100 || sq?.kind === 'jackpot' || giant?.includes(n)) continue;      // no room for a number beside the words
    g.font = `900 ${sq ? 30 : 46}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = sq ? 'left' : 'center';
    g.fillStyle = sq ? 'rgb(0 0 0 / .6)' : 'rgb(255 255 255 / .62)'; g.fillText(n, sq ? l + 9 : x, sq ? t + 21 : y + 2);
  }
  if (giant) giantSnake(g, giant);
  if (still && places) jumps = { ...jumps, ...Object.fromEntries(places[0]) };
  const short = b => jumps[b] ? 54 : squares[b] ? 62 : 0;      // leave room for what is on its last square
  Object.entries(jumps).forEach(([a, b]) => { if (b > a) ladder(g, +a, b, slim, short(b)); });
  if (still && chaser) { const [[x, y], [X, Y]] = [48, 41].map(middle); snakeOn(g, snakeLine(x, y, X, Y, 60), SKINS[5], 78); snakeHead(g, x, y, -.1, 74, SKINS[5], 'open'); }
  let i = 0; for (const [a, b] of Object.entries(jumps)) if (b < a) snake(g, +a, b, i++, slim, short(b));
  squares.forEach((sq, n) => { const [x, y] = middle(n), k = Math.min(CW / 200, CH / 132), off = sq.kind === 'jackpot' ? 0 : 6; g.save(); g.translate(x + off, y + off); g.scale(k, k); tile(g, sq); g.restore(); });
  const [x, y] = middle(1); fat(g, 'START', x, y + 3, 50, '#fff', '#0b7a45', 16);
  const [X, Z] = middle(100); fat(g, 'WIN!', X, Z + 3, 74, '#fff', '#c4122f', 20);
}
/** The top of a chute: bare steel, with a slot for a coin on its edge, lit from inside. It narrows into the channel at the top of the picture. */
export function chute(g) {
  const W = 400, H = 480;
  g.fillStyle = fade(g, 0, 0, W, H, '#dfe3ea', '#f6f8fb', '#aab1be', '#8b92a0'); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) { g.fillStyle = i % 2 ? 'rgb(255 255 255 / .12)' : 'rgb(30 36 48 / .07)'; g.fillRect((i * 61.8) % W, 0, 1.6, H); }
  g.lineWidth = 12; g.strokeStyle = '#6b7280'; g.strokeRect(0, 0, W, H); g.lineWidth = 5; g.strokeStyle = '#fff'; g.strokeRect(12, 12, W - 24, H - 24);
  slab(g, 146, 34, 108, 292, 50); g.fillStyle = fade(g, 146, 0, 254, 0, '#6b7280', '#eef1f6', '#7b8290'); g.fill();
  slab(g, 166, 54, 68, 252, 34); g.fillStyle = '#0a0b0f'; g.fill();
  slab(g, 187, 76, 26, 208, 13); g.fillStyle = '#ffb347'; g.shadowColor = '#ff9a1f'; g.shadowBlur = 26; g.fill(); g.shadowBlur = 0;
  fat(g, '2p', W / 2, 396, 104, '#2b303b', '#eef1f6', 8);
  for (const x of [48, W - 48]) for (const y of [52, H - 48]) { oval(g, x, y, 17); g.fillStyle = '#6b7280'; g.fill(); oval(g, x - 2, y - 2, 12); g.fillStyle = '#e8ebf1'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#6b7280'; g.beginPath(); g.moveTo(x - 9, y + 5); g.lineTo(x + 5, y - 9); g.stroke(); }
}
/** The channel's wall: steel with long holes through it, as on the real one. */
export function wall(g, W, H) {
  steel(g, W, H, ['#eef1f6', '#b7bdc9', '#969daa']);
  for (let x = 90, i = 0; x < W - 60; x += 118, i++) { slab(g, x, H * .30, 62, H * .34, H * .17); g.fillStyle = '#4b515e'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#f4f6fa'; g.stroke(); }
}
/** Brushed steel, for the slope down to the drop tray and the tray itself. */
export function steel(g, W, H, shades, bolts) {
  g.fillStyle = fade(g, 0, 0, 0, H, ...shades); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 420; i++) { const x = (i * 611.8) % W, y = (i * 73.7) % H; g.fillStyle = i % 2 ? 'rgb(255 255 255 / .07)' : 'rgb(0 0 0 / .06)'; g.fillRect(x - 120, y, 240 + (i * 37) % 200, 1.6); }
  g.fillStyle = 'rgb(255 255 255 / .16)'; for (const x of [W * .16, W * .22, W * .7]) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 46, H); g.lineTo(x + 130, 0); g.lineTo(x + 84, 0); g.fill(); }
  if (bolts) for (let k = 0; k < 8; k++) { const x = W * (k + .5) / 8; oval(g, x, 18, 8); g.fillStyle = '#5a606c'; g.fill(); oval(g, x - 1.5, 16, 5.5); g.fillStyle = '#dfe3ea'; g.fill(); }
}
/** The side panels: the board's squares carried on in pale colours, with snakes and ladders across them. Away from the player is to the right. */
function sidePanel(g, W, H) {
  const T = H / 2, colours = ['#f7b6d8', '#8fd6a4', '#fdf1c4', '#94aef0', '#c39be6'];
  for (let x = 0, i = 0; x < W; x += T, i++) for (let r = 0; r < 2; r++) { g.fillStyle = colours[(i * 2 + r * 3) % 5]; g.fillRect(x, r * T, T, T); g.strokeStyle = 'rgb(255 255 255 / .75)'; g.lineWidth = 5; g.strokeRect(x, r * T, T, T); }
  const wave = (x0, x1, y, k, high) => Array.from({ length: 60 }, (_, i) => { const q = i / 59; return [x0 + (x1 - x0) * q, y + Math.sin(q * k * TAU) * high * Math.min(1, q * 4)]; });
  for (const [x0, x1, i, k] of [[90, 640, 5, 1.5], [1290, 760, 0, 1.4], [1430, 1960, 3, 1.5]]) { const p = wave(x0, x1, H / 2, k, 52); snakeOn(g, p, SKINS[i], 42); snakeHead(g, p[0][0], p[0][1], x0 < x1 ? Math.PI : 0, 40, SKINS[i]); }
}
/** The picture of another board alone, to put over the one that is up. */
export function newBoard(which, still = false) { const c = canvas(S, BOARD_H); board(c.getContext('2d'), BOARDS[which], still); return c; }
export function boardArt() {
  const c = canvas(S, TALL), g = c.getContext('2d'), part = (x, y, w, h, draw) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(); g.restore(); };
  board(g, BOARDS[0]);
  part(528, Y, 1520, 78, () => { g.fillStyle = GOLD; g.fillRect(0, 0, 1520, 78); g.fillStyle = '#0a7a45'; for (let x = 0; x < 1560; x += 76) { g.beginPath(); g.moveTo(x, 78); g.lineTo(x + 38, 0); g.lineTo(x + 76, 78); g.fill(); } });
  part(528, Y + 90, 1520, 86, () => {       // the bulbs that count a push go between the words
    g.fillStyle = fade(g, 0, 0, 0, 86, '#3a0610', '#12030a'); g.fillRect(0, 0, 1520, 86); g.fillStyle = GOLD; g.fillRect(0, 0, 1520, 5); g.fillRect(0, 81, 1520, 5);
    fat(g, 'PUSH', 178, 45, 62, '#ffe95c', '#5c0014', 12, 230); fat(g, 'ROLL!', 1520 - 178, 45, 62, '#ffe95c', '#5c0014', 12, 230);
    for (const [x, d] of [[316, 1], [1204, 1]]) { g.fillStyle = '#ff9a1f'; g.beginPath(); g.moveTo(x - 10, 26); g.lineTo(x + 12 * d, 44); g.lineTo(x - 10, 62); g.fill(); }
    for (const x of LAMPS) { const p = (x / SNAKES.boardW + 1) * 760; oval(g, p, 43, 38); g.fillStyle = fade(g, 0, 5, 0, 81, '#fff1b0', '#a86a10'); g.fill(); oval(g, p, 43, 32); g.fillStyle = '#1a0408'; g.fill(); }
  });
  part(0, Y + 90, 400, 480, () => chute(g));
  part(406, Y + 188, 1090, 182, () => steel(g, 1090, 182, ['#7a818f', '#c3c9d4', '#a3aab7', '#868d9b'], true));
  part(1498, Y + 188, 550, 182, () => steel(g, 550, 182, ['#aeb5c1', '#e3e7ee', '#c4cad5', '#9ca3b0']));
  part(406, Y + 378, 708, 200, () => steel(g, 708, 200, ['#3a3f4a', '#59606c', '#6d7481', '#565c69']));
  part(1118, Y + 378, 410, 200, () => steel(g, 410, 200, ['#f4f6fa', '#8f96a4', '#4c525e', '#2e323b']));
  part(1530, Y + 378, 518, 68, () => wall(g, 518, 68));
  part(0, Y + 580, S, 256, () => sidePanel(g, S, 256));
  return c;
}

// ---- the sign ----
let plain = null;
const SW = 1536, SH = Math.round(SW * (SNAKES.sign[1] - SNAKES.sign[0]) / (2 * SNAKES.boardW));
export function signArt(jackpot) {
  if (!plain) {
    plain = canvas(SW, SH);
    const g = plain.getContext('2d'), H = SH, m = H / 2;
    g.fillStyle = fade(g, 0, 0, 0, H, '#0f8f56', '#0a5c3a', '#04301f'); g.fillRect(0, 0, SW, H);
    g.globalAlpha = .16; g.fillStyle = '#d6ffb0'; for (let i = 0; i < 30; i += 2) { g.beginPath(); g.moveTo(500, m); g.arc(500, m, 1400, i * TAU / 30, (i + 1) * TAU / 30); g.fill(); } g.globalAlpha = 1;
    // A snake winding behind the name
    const points = []; for (let k = 0; k < 70; k++) { const q = k / 69; points.push([905 - q * 860, m + Math.sin(q * 3.1 * TAU + 1.6) * H * .30]); }
    snakeOn(g, points, SKINS[1], 46);
    const word = (text, x, y, size) => { fat(g, text, x, y, size, '#fff', '#fff', size * .24, 900); fat(g, text, x, y, size, fade(g, 0, y - size * .45, 0, y + size * .45, '#fff7b0', '#ffd02e', '#ff7a1a'), '#5c0014', size * .15, 900); };
    word('SNAKES', 300, H * .30, H * .40); word('& LADDERS', 480, H * .71, H * .42);
    snakeHead(g, points[0][0], points[0][1], -.2, 46, SKINS[1], 'happy');
    slab(g, 1036, H * .1, 470, H * .8, 36); g.fillStyle = GOLD; g.fill(); g.lineWidth = 8; g.strokeStyle = '#5c0014'; g.stroke();
    slab(g, 1052, H * .1 + 16, 438, H * .8 - 32, 26); g.fillStyle = '#18040a'; g.fill();
    fat(g, 'JACKPOT', 1271, H * .27, H * .19, '#fff', '#d3122f', 10);
  }
  const c = canvas(1024, Math.round(1024 * SH / SW)), g = c.getContext('2d');
  g.scale(1024 / SW, 1024 / SW); g.drawImage(plain, 0, 0);
  g.font = `900 ${SH * .44}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 24; g.fillStyle = '#ffe14d'; g.fillText(jackpot, 1271, SH * .64, 410);
  return c;
}

// ---- the dice display: lit words each side of the dice ----
const DW = 1024, DH = Math.round(DW * (SNAKES.dice[1] - SNAKES.dice[0]) / (2 * SNAKES.boardW));
let shown = null;
/** left and right are [small words, big words, colour]. */
export function displayArt(left, right) {
  shown ??= canvas(DW, DH);
  const g = shown.getContext('2d'), H = DH, m = DW / 2;
  g.fillStyle = '#ffd23f'; g.fillRect(0, 0, DW, H); g.fillStyle = '#07120c'; slab(g, 8, 8, DW - 16, H - 16, 22); g.fill();
  g.fillStyle = 'rgb(120 255 170 / .07)'; for (let y = 14; y < H - 10; y += 9) for (let x = 16; x < DW - 12; x += 9) g.fillRect(x, y, 4, 4);
  g.fillStyle = glow(g, m, H / 2, 150, '#8dffb0', '#15a35c', '#063a22'); slab(g, m - 128, 8, 256, H - 16, 30); g.fill(); g.lineWidth = 7; g.strokeStyle = '#ffd23f'; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, [small, big, colour = '#ffe14d']] of [[200, left], [DW - 200, right]]) {
    g.shadowColor = colour; g.shadowBlur = 14; g.fillStyle = '#b6ffd0'; g.font = `900 40px ${FONT}`; g.fillText(small, x, H * .25, 330);
    g.fillStyle = colour; g.font = `900 ${String(big).length > 4 ? 78 : 112}px ${FONT}`; g.fillText(big, x, H * .64, 340);
  }
  g.shadowBlur = 0;
  return shown;
}

// ---- on the panels beside the tray: the collect button on the left, and what is in the tray on the right ----
let front = null;
export function tillArt(text, some) {
  front ??= canvas(1024, 204);
  const g = front.getContext('2d'), H = 204;
  g.fillStyle = some ? fade(g, 0, 0, 0, H, '#ff9a7a', '#ff2f3f', '#d4001f') : fade(g, 0, 0, 0, H, '#8f2230', '#6a0c1a', '#4a0510'); g.fillRect(0, 0, 512, H);
  if (some) { const l = g.createRadialGradient(256, 112, 10, 256, 112, 250); l.addColorStop(0, 'rgb(255 226 120 / .95)'); l.addColorStop(.55, 'rgb(255 140 60 / .55)'); l.addColorStop(1, 'rgb(255 60 50 / 0)'); g.fillStyle = l; g.fillRect(0, 0, 512, H); }
  g.globalAlpha = some ? .45 : .16; g.fillStyle = '#fff'; slab(g, 34, 12, 444, 40, 20); g.fill(); g.globalAlpha = 1;
  fat(g, 'COLLECT', 256, 112, 104, some ? '#fff' : '#c9929a', some ? '#7a0016' : '#2c0209', 18, 440);
  g.fillStyle = '#140306'; g.fillRect(512, 0, 512, H);
  g.fillStyle = 'rgb(255 120 60 / .10)'; for (let y = 8; y < H - 6; y += 11) for (let x = 520; x < 1018; x += 11) g.fillRect(x, y, 5, 5);
  g.font = `900 150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff7a1a'; g.shadowBlur = some ? 24 : 0; g.fillStyle = some ? '#ffe14d' : '#7a4a22'; g.fillText(text, 768, 110, 460); g.shadowBlur = 0;
  return front;
}

// ---- the faces of the dice, the free roll chip and the ticket bundles ----
const T = 1024, on = (x, y, w, h) => [x / T, y / T, w / T, h / T];
const DRUM_AT = 450;
export const TOY = { drum: n => on((n - 1) * 168 + 2, DRUM_AT + 2, 164, 134), chip: on(1, 181, 254, 254), bundle: BUNDLE_AT };
export function toyArt() {
  const c = canvas(T, T), g = c.getContext('2d');
  for (let n = 1; n <= 6; n++) { g.save(); g.translate((n - 1) * 168 + 84, DRUM_AT + 69); g.fillStyle = '#d8101c'; g.fillRect(-84, -69, 168, 138); g.lineWidth = 5; g.strokeStyle = '#7a0008'; slab(g, -66, -54, 132, 108, 20); g.stroke(); g.scale(66, 54); diceFace(g, n, 1, '#fff', '#111'); g.restore(); }
  g.save(); g.translate(128, 308); chip(g, 127); g.restore();
  bundleArt(g);
  return c;
}
/** The prize that gives a free roll. */
export function chip(g, r) {
  g.save(); g.scale(r / 127, r / 127);
  oval(g, 0, 0, 127); g.fillStyle = '#e3123a'; g.fill();
  g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); g.fillRect(-17, -128, 34, 30); g.restore(); }
  oval(g, 0, 0, 99); g.fillStyle = fade(g, -80, -80, 80, 80, '#fff6cf', GOLD, '#e08a18'); g.fill();
  g.save(); g.translate(0, -18); g.rotate(-.2); g.fillStyle = '#5c0014'; slab(g, -42, -38, 84, 84, 24); g.fill(); diceFace(g, 5, 39); g.restore();
  fat(g, 'FREE ROLL', 0, 56, 32, '#fff', '#8d0826', 11, 160);
  g.restore();
}
/** One paper ticket of the strip the machine prints, as an address for CSS. It repeats up and down. */
export function ticketPaper() {
  const w = 144, h = 204, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = fade(g, 0, 0, w, 0, '#f0901f', '#ffc64a', '#ffd873', '#f7a52c'); g.fillRect(0, 0, w, h);
  slab(g, 14, 16, w - 28, h - 32, 14); g.lineWidth = 5; g.strokeStyle = '#0a6b40'; g.stroke();
  snakeHead(g, w / 2 - 12, 82, -.1, 29, SKINS[1], 'happy');
  g.font = `900 25px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#0a6b40'; g.fillText('TICKET', w / 2, 146, 104);
  for (const d of [-30, 0, 30]) { star(g, w / 2 + d, 166, 9); g.fill(); }
  g.globalCompositeOperation = 'destination-out';
  for (const y of [0, h]) { for (const x of [0, w]) { oval(g, x, y, 13); g.fill(); } for (let x = 24; x < w - 12; x += 16) { oval(g, x, y, 4); g.fill(); } }
  return c.toDataURL();
}
