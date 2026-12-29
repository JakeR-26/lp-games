// Every picture on the Snakes and Ladders machine, drawn on the spot: the board, the sign, the dice display, the slots and the tickets.
import { canvas, FONT, GOLD, TAU, fade, glow, oval, slab, star, fat, coin2p, bundleArt, BUNDLE_AT } from './pens.js';
import { SNAKES } from './snakes-machine.js';
import { IDEAS } from './snakes-lights.js';
import { SQUARES, JUMPS, cellOf } from './snakes-rules.js';

const INK = '#06281c';
const S = 2048, U = S / (2 * SNAKES.boardW);                                  // pixels for one unit of the machine
const BOARD_H = Math.round((SNAKES.board[1] - SNAKES.board[0]) * U), TALL = BOARD_H + 640 + (SNAKES.screen ? 280 : 0);
const at = (x, y, w, h) => [x / S, y / TALL, w / S, h / TALL], Y = BOARD_H + 10;
export const PART = {
  says: IDEAS.map((_, i) => at(530, Y + 642 + i * 90, 1516, 82)),
  board: at(0, 2, S, BOARD_H - 4), slot: at(2, Y + 2, 516, 556), shelf: at(530, Y + 2, 1516, 74), rail: at(530, Y + 92, 1200, 86), base: at(530, Y + 192, 1516, 82), front: at(530, Y + 322, 1516, 302),
};
/** The grid on the board: its edge, and the size of a square, in pixels of the picture. */
const EDGE = 40, CW = (S - 2 * EDGE) / 10, CH = (BOARD_H - 2 * EDGE) / 10;
const middle = n => { const [c, r] = cellOf(n); return [EDGE + (c + .5) * CW, BOARD_H - EDGE - (r + .5) * CH]; };
/** Where a square is in the picture: its middle, and half its size. */
export const tileAt = n => { const [x, y] = middle(n); return [x / S, y / TALL, CW / 2 / S, CH / 2 / TALL]; };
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
  if (kind === 'jackpot') { fat(g, 'POT', 0, -27, 58, '#ffe95c', '#5c0014', 16); fat(g, 'BONUS', 0, 29, 50, '#fff', '#5c0014', 15, 172); }
  if (kind === 'double') fat(g, 'x2', 0, 2, 88, '#fff', '#32007a', 20);
  if (kind === 'again') { g.save(); g.rotate(-.18); g.fillStyle = '#07245c'; slab(g, -43, -38, 86, 86, 26); g.fill(); diceFace(g, 5, 40); g.restore(); }
  if (kind === 'shower') for (const [x, y] of [[-44, 14], [0, -20], [44, 18]]) coin2p(g, x, y, 33);
  if (kind === 'bundle') { g.save(); g.rotate(-.1); g.lineWidth = 8; g.strokeStyle = '#5c0a40'; slab(g, -62, -34, 124, 68, 10); g.fillStyle = '#ffe9a8'; g.stroke(); g.fill(); g.fillStyle = '#d1318f'; g.fillRect(-62, -12, 124, 24); star(g, 0, 0, 27); g.lineWidth = 7; g.stroke(); g.fillStyle = GOLD; g.fill(); g.restore(); }
}
function ladder(g, a, b) {
  const [x, y] = middle(a), [X, Z] = middle(b), long = Math.hypot(X - x, Z - y), w = 34;
  g.save(); g.translate(x, y); g.rotate(Math.atan2(Z - y, X - x)); g.lineCap = 'round';
  const lines = (dy, colour, side, rung) => {
    g.strokeStyle = colour; g.lineWidth = rung; g.beginPath();
    for (let k = 1, n = Math.round(long / 52); k < n; k++) { const t = 4 + (long - 8) * k / n; g.moveTo(t, -w + dy); g.lineTo(t, w + dy); }
    g.stroke(); g.lineWidth = side; g.beginPath(); for (const s of [-w, w]) { g.moveTo(-20, s + dy); g.lineTo(long + 20, s + dy); } g.stroke();
  };
  lines(9, 'rgb(0 30 15 / .35)', 24, 20); lines(0, '#5e2c00', 26, 22); lines(0, '#ffb42e', 15, 11); lines(-3, '#ffe9a0', 4, 3);
  g.restore();
}
const SKINS = [['#ff5470', '#ffd23f', '#7a0a2a'], ['#8f5bff', '#ff9bf0', '#2e0c80'], ['#ff8a1f', '#ffe45c', '#7a2c00'], ['#26b6ff', '#c4f6ff', '#06407e'], ['#ff4fb4', '#ffe0f2', '#76084c'], ['#7ddc2a', '#f4ff8a', '#1f5c06'], ['#f23b2f', '#ffb199', '#6b0905']];
/** A snake along a set of points, head first. */
function snakeOn(g, points, [skin, spots, edge], wide) {
  const N = points.length, w = i => wide * (i < N * .12 ? .82 + i / N * 1.5 : 1 - ((i / N - .12) / .88) ** 2 * .72);
  g.lineCap = g.lineJoin = 'round';
  const body = (extra, colour, dy = 0, from = 0) => { for (let i = N - 1; i > from; i--) { g.strokeStyle = colour; g.lineWidth = Math.max(2, w(i) + extra); g.beginPath(); g.moveTo(points[i][0], points[i][1] + dy); g.lineTo(points[i - 1][0], points[i - 1][1] + dy); g.stroke(); } };
  body(12, 'rgb(0 30 15 / .3)', 10); body(14, edge); body(0, skin);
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
  for (const [ex, ey, k] of [[-.02, -.62, 1], [.62, -.6, .92]]) {
    oval(g, r * ex, r * ey, r * .37 * k); g.fillStyle = '#fff'; g.lineWidth = r * .11; g.fill(); g.stroke();
    if (mood === 'blink') { oval(g, r * ex, r * ey, r * .33 * k); g.fillStyle = skin; g.fill(); continue; }
    oval(g, r * (ex + .1), r * (ey + .03), r * .2 * k); g.fillStyle = '#111'; g.fill(); oval(g, r * (ex + .16), r * (ey - .06), r * .08); g.fillStyle = '#fff'; g.fill();
  }
  g.fillStyle = spots; oval(g, r * -.55, r * .05, r * .16); g.fill(); g.restore();
}
function snake(g, from, to, i) {
  const [x, y] = middle(from), [X, Z] = middle(to), long = Math.hypot(X - x, Z - y), t = Math.atan2(Z - y, X - x), N = long > 500 ? 74 : 46, waves = Math.max(1.5, Math.round(long / 170) / 2 + .5), points = [];
  for (let k = 0; k < N; k++) { const q = k / (N - 1), side = Math.sin(q * waves * TAU) * (long > 500 ? 36 : 27) * Math.sin(Math.min(1, q * 3) * Math.PI / 2) * (1 - q * .3); points.push([x + (X - x) * q - Math.sin(t) * side, y + (Z - y) * q + Math.cos(t) * side]); }
  const skin = SKINS[i % SKINS.length];
  snakeOn(g, points, skin, long > 500 ? 48 : 40);
  const [a, b] = points, face = Math.atan2(a[1] - b[1], a[0] - b[0]);
  snakeHead(g, a[0], a[1], Math.cos(face) < 0 ? Math.PI + .25 : -.25, long > 500 ? 44 : 38, skin);
}
function board(g) {
  const W = S, H = BOARD_H;
  g.fillStyle = fade(g, 0, 0, W, H, '#ffe07a', '#e08a18', '#ffd865', '#b8620c'); g.fillRect(0, 0, W, H);
  g.fillStyle = INK; g.fillRect(EDGE - 10, EDGE - 10, W - 2 * EDGE + 20, H - 2 * EDGE + 20);
  for (let n = 1; n <= 100; n++) {
    const [x, y] = middle(n), sq = SQUARES[n], [c, r] = cellOf(n), l = x - CW / 2 + 3, t = y - CH / 2 + 3, w = CW - 6, h = CH - 6;
    slab(g, l, t, w, h, 14);
    g.fillStyle = sq ? fade(g, 0, t, 0, t + h, ...TILES[sq.kind].face) : (c + r) % 2 ? '#1c8a55' : '#26a768'; g.fill();
    if (n === 100) { slab(g, l, t, w, h, 14); g.fillStyle = glow(g, x, y, CW * .6, '#fffbd0', '#ffd21f', '#ff8a00'); g.fill(); }
    if (n === 1) { slab(g, l, t, w, h, 14); g.fillStyle = fade(g, 0, t, 0, t + h, '#ffffff', '#b8f5d2'); g.fill(); }
    g.globalAlpha = .22; g.fillStyle = '#fff'; slab(g, l + 6, t + 5, w - 12, h * .3, 10); g.fill(); g.globalAlpha = 1;
    if (n === 1 || n === 100 || sq?.kind === 'jackpot') continue;      // no room for a number beside the words
    g.font = `900 ${sq ? 30 : 46}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = sq ? 'left' : 'center';
    g.fillStyle = sq ? 'rgb(0 0 0 / .6)' : 'rgb(255 255 255 / .62)'; g.fillText(n, sq ? l + 9 : x, sq ? t + 21 : y + 2);
  }
  Object.entries(JUMPS).forEach(([a, b]) => { if (b > a) ladder(g, +a, b); });
  let i = 0; for (const [a, b] of Object.entries(JUMPS)) if (b < a) snake(g, +a, b, i++);
  SQUARES.forEach((sq, n) => { const [x, y] = middle(n), k = Math.min(CW / 200, CH / 132), off = sq.kind === 'jackpot' ? 0 : 6; g.save(); g.translate(x + off, y + off); g.scale(k, k); tile(g, sq); g.restore(); });
  const [x, y] = middle(1); fat(g, 'START', x, y + 3, 50, '#fff', '#0b7a45', 16);
  const [X, Z] = middle(100); fat(g, 'WIN!', X, Z + 3, 74, '#fff', '#c4122f', 20);
}
/** A slot: tap here. */
function slot(g) {
  const W = 520, H = 560;
  g.fillStyle = '#5c0014'; g.fillRect(0, 0, W, H);
  slab(g, 8, 8, W - 16, H - 16, 60); g.fillStyle = fade(g, 0, 0, 0, H, '#fff6c2', '#ffc93a', '#f08a1c'); g.fill();
  slab(g, 40, 40, W - 80, H - 80, 44); g.fillStyle = fade(g, 0, 0, 0, H, '#ff6a5e', '#d3122f', '#8d0826'); g.fill(); g.lineWidth = 10; g.strokeStyle = '#5c0014'; g.stroke();
  coin2p(g, W / 2, 168, 100);
  g.fillStyle = '#fff'; g.strokeStyle = '#5c0014'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); g.moveTo(W / 2, 352); g.lineTo(W / 2 - 58, 292); g.lineTo(W / 2 + 58, 292); g.closePath(); g.stroke(); g.fill();
  slab(g, 88, 378, W - 176, 108, 34); g.fillStyle = fade(g, 0, 378, 0, 486, '#ffffff', '#b9bfd6', '#eef1ff', '#7f86a5'); g.fill(); g.lineWidth = 9; g.stroke();
  slab(g, 126, 414, W - 252, 36, 18); g.fillStyle = '#12060a'; g.fill();
}
export function boardArt() {
  const c = canvas(S, TALL), g = c.getContext('2d'), part = (x, y, w, h, draw) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(); g.restore(); };
  board(g);
  part(0, Y, 520, 560, () => slot(g));
  part(528, Y, 1520, 78, () => { g.fillStyle = GOLD; g.fillRect(0, 0, 1520, 78); g.fillStyle = '#0a7a45'; for (let x = 0; x < 1560; x += 76) { g.beginPath(); g.moveTo(x, 78); g.lineTo(x + 38, 0); g.lineTo(x + 76, 78); g.fill(); } });
  part(528, Y + 90, 1204, 92, () => { g.fillStyle = '#0a5a38'; g.fillRect(0, 0, 1204, 92); for (let x = 0; x < 1204; x += 100) { g.fillStyle = x % 200 ? '#ffd23f' : '#ff5a4e'; g.save(); g.translate(x + 50, 46); g.rotate(Math.PI / 4); g.fillRect(-24, -24, 48, 48); g.restore(); } });
  // The strip under the dice, over the moving shelf
  const strip = (y, text) => part(528, y, 1520, 86, () => { g.fillStyle = fade(g, 0, 0, 0, 86, '#0d6b42', '#042a1a'); g.fillRect(0, 0, 1520, 86); fat(g, text, 760, 45, 72, '#ecffd2', '#02180e', 14, 1190); });
  strip(Y + 190, 'LAND A 2p ON THE LIGHT TO ROLL');
  if (SNAKES.screen) IDEAS.forEach((e, i) => strip(Y + 640 + i * 90, e.say));
  part(528, Y + 320, 1520, 306, () => {
    g.fillStyle = fade(g, 0, 0, 0, 306, '#0f8f56', '#053a25'); g.fillRect(0, 0, 1520, 306);
    g.fillStyle = 'rgb(255 255 255 / .07)'; for (let x = -300; x < 1520; x += 110) { g.beginPath(); g.moveTo(x, 306); g.lineTo(x + 50, 306); g.lineTo(x + 240, 0); g.lineTo(x + 190, 0); g.fill(); }
    fat(g, 'GET TO THE TOP', 700, 84, 88, '#fff', '#02180e', 20); fat(g, 'WIN THE JACKPOT!', 700, 206, 112, fade(g, 0, 150, 0, 260, '#fff7b0', '#ffd02e', '#ff8a1a'), '#5c0014', 24);
    for (const x of [130, 1270]) { star(g, x, 150, 56); g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = '#02180e'; g.stroke(); g.fillStyle = GOLD; g.fill(); }
  });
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

// ---- the faces of the dice, the free roll chip and the ticket bundles ----
const T = 1024, on = (x, y, w, h) => [x / T, y / T, w / T, h / T];
const DRUM_AT = 450;
export const TOY = { face: n => on((n - 1) * 168 + 3, 3, 162, 162), drum: n => on((n - 1) * 168 + 2, DRUM_AT + 2, 164, 134), snake: open => on(open * 256 + 2, 594, 250, 172), white: on(20, 20, 2, 2), chip: on(1, 181, 254, 254), bundle: BUNDLE_AT };
export function toyArt() {
  const c = canvas(T, T), g = c.getContext('2d');
  for (let n = 1; n <= 6; n++) { g.save(); g.translate((n - 1) * 168 + 84, 84); g.fillStyle = '#fff8ee'; g.fillRect(-84, -84, 168, 168); diceFace(g, n, 84, '#fff8ee', n === 1 ? '#e3123a' : '#1b1030'); g.restore(); }
  for (let n = 1; n <= 6; n++) { g.save(); g.translate((n - 1) * 168 + 84, DRUM_AT + 69); g.fillStyle = '#d8101c'; g.fillRect(-84, -69, 168, 138); g.lineWidth = 5; g.strokeStyle = '#7a0008'; slab(g, -66, -54, 132, 108, 20); g.stroke(); g.scale(66, 54); diceFace(g, n, 1, '#fff', '#111'); g.restore(); }
  for (const open of [0, 1]) { g.save(); g.translate(open * 256 + 127, 680); neonHead(g, open); g.restore(); }
  g.save(); g.translate(128, 308); chip(g, 127); g.restore();
  bundleArt(g);
  return c;
}
/** A snake's head bent out of neon tube, looking right, about 250 by 172. */
function neonHead(g, open) {
  const line = (colour, wide, draw) => { g.lineCap = g.lineJoin = 'round'; g.shadowColor = colour; g.shadowBlur = 12; g.strokeStyle = colour; g.lineWidth = wide; draw(); g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#fffffa'; g.lineWidth = wide * .32; g.stroke(); };
  const head = () => { g.beginPath(); if (open) { g.moveTo(-92, -8); g.bezierCurveTo(-70, -74, 40, -92, 84, -58); g.quadraticCurveTo(50, -26, -14, 2); g.quadraticCurveTo(44, 22, 70, 58); g.bezierCurveTo(20, 80, -72, 60, -92, 8); } else { g.moveTo(-92, -8); g.bezierCurveTo(-72, -66, 50, -62, 82, -12); g.quadraticCurveTo(90, 12, 62, 28); g.bezierCurveTo(10, 56, -72, 46, -92, 8); } g.closePath(); };
  head(); g.fillStyle = open ? '#0b4a12' : '#0d5a18'; g.fill(); line('#58ff2a', 13, head);
  if (open) { line('#ff2f86', 9, () => { g.beginPath(); g.moveTo(-4, 4); g.lineTo(58, 6); g.lineTo(80, -8); g.moveTo(58, 6); g.lineTo(80, 22); }); g.fillStyle = '#fff'; for (const [x, y, s] of [[58, -46, 1], [30, -34, 1], [46, 40, -1]]) { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y - 4 * s); g.lineTo(x + 1, y + 22 * s); g.fill(); } }
  else line('#ff2f86', 8, () => { g.beginPath(); g.moveTo(84, 10); g.lineTo(106, 12); g.lineTo(118, 2); g.moveTo(106, 12); g.lineTo(118, 24); });
  const [x, y] = open ? [4, -46] : [18, -18];
  oval(g, x, y, 19); g.fillStyle = '#fff'; g.fill(); oval(g, x + 6, y + 2, 10); g.fillStyle = '#111'; g.fill();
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
