// Every picture on the Temple of Tickets machine, drawn on the spot: the trail, the temple wheel, the dice wheel, the sign and the tickets.
import { canvas, FONT, GOLD, TAU, fade, glow, oval, slab, star, fat } from './pens.js';
import { tile as snakesTile, SKINS, snakeOn, snakeHead, steel, wall, chute, diceFace } from './snakes-art.js';
import { TEMPLE } from './temple-machine.js';
import { TRAIL, WHEEL, SKULLS, GOBLETS, cellOf } from './temple-rules.js';

const INK = '#2b0d04';
const S = 2048, U = S / (2 * TEMPLE.boardW);                                  // pixels for one unit of the machine
const BOARD_H = Math.round((TEMPLE.board[1] - TEMPLE.board[0]) * U), TALL = BOARD_H + 850;
const at = (x, y, w, h) => [x / S, y / TALL, w / S, h / TALL], Y = BOARD_H + 10;
/** Where each part is in the picture. The same parts as the Snakes and Ladders cabinet, which has the same shape. */
export const PART = {
  board: at(0, 2, S, BOARD_H - 4), shelf: at(530, Y + 2, 1516, 74),
  says: at(530, Y + 92, 1516, 82), chute: at(2, Y + 92, 396, 476), side: at(2, Y + 584, S - 4, 252 - 4), slide: at(410, Y + 192, 1080, 170), funnel: at(1502, Y + 192, 540, 170), tray: at(410, Y + 382, 700, 190), lip: at(1122, Y + 382, 400, 190), wall: at(1534, Y + 382, 508, 60),
};
/** Where the n bulbs go that count a push, from side to side. */
export const lampsAt = n => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 1.72);
/** The ring of squares: its edge, and the size of a square, in pixels of the picture. */
const EDGE = 24, CW = (S - 2 * EDGE) / 8, CH = (BOARD_H - 2 * EDGE) / 8;
const middle = n => { const [c, r] = cellOf(n); return [EDGE + (c + .5) * CW, EDGE + (r + .5) * CH]; };
export const tileAt = n => { const [x, y] = middle(n); return [x / S, y / TALL, CW / 2 / S, CH / 2 / TALL]; };
export const squareAt = n => { const [x, y] = middle(n); return [x / U - TEMPLE.boardW, TEMPLE.board[1] - y / U]; };
export const HALF_SQUARE = [CW / U / 2, CH / U / 2];

// ---- the temple's things ----
/** A golden skull with ruby eyes, r from the middle to the top. Dark when it is not lit. */
export function skull(g, x, y, r, lit = true) {
  g.save(); g.translate(x, y); g.scale(r / 100, r / 100); g.lineJoin = 'round';
  const shape = () => { g.beginPath(); g.moveTo(-50, 52); g.bezierCurveTo(-100, 40, -104, -98, 0, -100); g.bezierCurveTo(104, -98, 100, 40, 50, 52); g.lineTo(44, 92); g.quadraticCurveTo(0, 104, -44, 92); g.closePath(); };
  if (lit) { g.shadowColor = '#ffb000'; g.shadowBlur = r * .5; }
  shape(); g.lineWidth = 18; g.strokeStyle = lit ? '#7a1408' : '#1b0a05'; g.stroke(); g.shadowBlur = 0;
  g.fillStyle = lit ? g.createRadialGradient(-28, -45, 8, 0, 0, 125) : fade(g, 0, -100, 0, 100, '#6b4a22', '#3a2410');
  if (lit) { const f = g.createRadialGradient(-28, -45, 8, 0, 0, 125); f.addColorStop(0, '#fff7b8'); f.addColorStop(.45, '#ffc928'); f.addColorStop(1, '#b85c06'); g.fillStyle = f; }
  g.fill();
  for (const s of [-1, 1]) {
    oval(g, s * 36, -8, 27, 25, s * -.25); g.fillStyle = '#2b0d04'; g.fill();
    oval(g, s * 36, -7, 17, 16); g.fillStyle = lit ? '#ff1f4e' : '#4a1620'; g.fill();
    if (lit) { oval(g, s * 36 - 5, -13, 6); g.fillStyle = '#ffd6df'; g.fill(); }
  }
  g.fillStyle = '#2b0d04'; g.beginPath(); g.moveTo(0, 14); g.lineTo(13, 38); g.lineTo(-13, 38); g.fill();
  g.strokeStyle = '#2b0d04'; g.lineWidth = 7; g.beginPath(); g.moveTo(-42, 60); g.lineTo(42, 60); for (const i of [-24, -8, 8, 24]) { g.moveTo(i, 50); g.lineTo(i, 86); } g.stroke();
  g.restore();
}
/** A golden goblet heaped with coins, about 2r tall. */
export function goblet(g, x, y, r, lit = true) {
  g.save(); g.translate(x, y); g.scale(r / 100, r / 100); g.lineJoin = 'round';
  const cup = () => { g.beginPath(); g.moveTo(-72, -40); g.bezierCurveTo(-70, 32, -34, 40, -12, 46); g.lineTo(-12, 70); g.quadraticCurveTo(-48, 76, -52, 96); g.lineTo(52, 96); g.quadraticCurveTo(48, 76, 12, 70); g.lineTo(12, 46); g.bezierCurveTo(34, 40, 70, 32, 72, -40); g.closePath(); };
  if (lit) { g.shadowColor = '#ffe14d'; g.shadowBlur = r * .4; }
  g.strokeStyle = lit ? '#5c1a00' : '#1b0a05'; g.lineWidth = 16;
  const heap = [[-46, -46], [44, -48], [-20, -62], [22, -66], [0, -84], [0, -48]];
  for (const [a, b] of heap) { oval(g, a, b, 25, 21); g.stroke(); }
  g.shadowBlur = 0; cup(); g.stroke();
  for (const [a, b] of heap) { oval(g, a, b, 25, 21); g.fillStyle = lit ? '#ffe45c' : '#574019'; g.fill(); g.lineWidth = 4; g.strokeStyle = lit ? '#c47a00' : '#2c1c08'; g.stroke(); }
  cup(); g.fillStyle = lit ? fade(g, -72, 0, 72, 0, '#ffb03a', '#fff0a8', '#ff8f1f', '#c24a08') : fade(g, -72, 0, 72, 0, '#5a3614', '#7a5224', '#3a200c'); g.fill();
  if (lit) { oval(g, 0, 2, 13, 17); g.fillStyle = '#e0123a'; g.fill(); }
  g.restore();
}
/** Big rough blocks of temple stone. */
function stones(g, w, h, size, shades = ['#c9954a', '#b98238', '#d6a55c', '#a8742f'], gap = '#6a3f12') {
  g.fillStyle = gap; g.fillRect(0, 0, w, h);
  for (let r = 0, i = 0; r * size < h; r++) for (let x = r % 2 ? -size * .8 : 0; x < w; i++) {
    const long = size * (1.2 + (i * 7 % 5) * .18), y = r * size, k = shades[(i * 5 + r) % shades.length];
    slab(g, x + 3, y + 3, long - 6, size - 6, 10); g.fillStyle = k; g.fill();
    g.globalAlpha = .28; g.fillStyle = '#fff3c4'; g.fillRect(x + 12, y + 7, long - 24, 5); g.fillStyle = '#3a1c00'; g.fillRect(x + 12, y + size - 13, long - 24, 6); g.globalAlpha = 1;
    x += long;
  }
}
/** A leaf from its stalk, pointing along t. */
function leaf(g, x, y, long, t, colour = '#2fa53a', dark = '#0f5a22') {
  g.save(); g.translate(x, y); g.rotate(t); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(long * .4, -long * .34, long, 0); g.quadraticCurveTo(long * .4, long * .34, 0, 0);
  g.fillStyle = colour; g.fill(); g.lineWidth = long * .045; g.strokeStyle = dark; g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(long * .9, 0); g.stroke(); g.restore();
}
const LEAVES = ['#2fa53a', '#57bd3c', '#1d8a3e'];
/** A clump of leaves hanging round a point, fanned from a to b. */
function clump(g, x, y, long, a, b, n = 6) { for (let i = 0; i < n; i++) leaf(g, x, y, long * (.75 + i * 3 % 4 * .1), a + (b - a) * i / (n - 1), LEAVES[i % 3]); }
/** A bamboo pole. */
function bamboo(g, x, y, w, h) {
  const along = w > h, long = along ? w : h, thick = along ? h : w, n = Math.max(2, Math.round(long / (thick * 5)));
  g.fillStyle = along ? fade(g, 0, y, 0, y + h, '#ffd77a', '#e8912a', '#8a4208') : fade(g, x, 0, x + w, 0, '#ffd77a', '#e8912a', '#8a4208'); g.fillRect(x, y, w, h);
  g.fillStyle = '#6a2f06'; for (let i = 0; i <= n; i++) { const p = long * i / n - 3; if (along) g.fillRect(x + p, y, 6, h); else g.fillRect(x, y + p, w, 6); }
}

// ---- the trail ----
const PALE = ['#f7df9a', '#a9d6c4', '#c9d99a', '#f0b96a', '#e9c0a6'];
/** What is drawn on a square, in a space about 240 by 140 round the middle. */
export function tile(g, on) {
  if (typeof on === 'number') { if (on > 9) { g.fillStyle = 'rgb(255 255 255 / .5)'; for (let i = 0; i < 10; i++) { g.save(); g.rotate(i * TAU / 10); g.beginPath(); g.moveTo(0, 0); g.lineTo(170, -17); g.lineTo(170, 17); g.fill(); g.restore(); } } fat(g, on, 0, 5, on > 9 ? 124 : 112, on > 9 ? '#fff' : '#ff8a12', '#5c1400', 22); }
  if (on === 'skull') skull(g, 0, 2, 58);
  if (on === 'start') { snakeHead(g, 8, 22, 0, 33, SKINS[6]); fat(g, 'START', 0, -44, 44, '#fff', '#5c1400', 12, 210); }
  if (on === 'again') { fat(g, '3 FREE', 0, -26, 58, '#fff', '#07245c', 14, 216); fat(g, 'ROLLS', 0, 33, 58, '#8fe0ff', '#07245c', 14, 216); }
  if (on === 'pot') snakesTile(g, { kind: 'jackpot' });
  if (on === 'shower') snakesTile(g, { kind: 'shower' });
  if (on === 'spin') {
    oval(g, 0, 0, 66); g.fillStyle = '#4a1e04'; g.fill();
    WHEEL.forEach((what, i) => { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 60, -TAU / 4 + i * SLICE, -TAU / 4 + (i + 1) * SLICE); g.fillStyle = WEDGE[what][0]; g.fill(); g.lineWidth = 4; g.strokeStyle = '#4a1e04'; g.stroke(); });
    fat(g, 'SPIN', 0, 3, 74, '#fff', '#3a0a5c', 18, 216);
  }
  if (on === 'double') { fat(g, 'NEXT WIN', 0, -34, 46, '#fff', '#5c0040', 12, 216); fat(g, 'x2', 0, 26, 80, '#ffe95c', '#5c0040', 16); }
}
export const face = (on, n = 0) => on === 25 ? ['#ffd21f', '#f0560e'] : typeof on === 'number' ? ['#fff3cc', PALE[n % 5]] : { skull: ['#8a2a1a', '#4a0d08'], start: ['#6fc45a', '#1d6a2a'], again: ['#3aa0f0', '#1450b4'], double: ['#ff5fa8', '#b0125c'], pot: ['#ff5a63', '#c4122f'], shower: ['#46e0c8', '#0c8f8b'], spin: ['#c08bff', '#6a2bd0'] }[on];
export const NAMES = [[5, 'Win that many tickets'], ['skull', 'Land here to light a skull'], ['again', '3 free rolls'], ['double', 'Your next ticket square counts double'], ['pot', 'The jackpot goes up'], ['shower', 'Coin shower'], ['spin', 'One spin of the wheel']];
function board(g) {
  const W = S, H = BOARD_H;
  g.fillStyle = '#7a3a08'; g.fillRect(0, 0, W, H);
  TRAIL.forEach((on, n) => {
    const [x, y] = middle(n), l = x - CW / 2 + 5, t = y - CH / 2 + 5, w = CW - 10, h = CH - 10;
    g.save(); slab(g, l, t, w, h, 14); g.fillStyle = fade(g, 0, t, 0, t + h, ...face(on, n)); g.fill(); g.clip();
    g.globalAlpha = .3; g.fillStyle = '#fff'; slab(g, l + 6, t + 5, w - 12, h * .24, 10); g.fill(); g.globalAlpha = 1;
    const k = Math.min(CW / 250, CH / 146); g.translate(x, y); g.scale(k, k); tile(g, on); g.restore();
    slab(g, l, t, w, h, 14); g.lineWidth = 5; g.strokeStyle = '#4a1e04'; g.stroke();
  });
  bamboo(g, 0, 0, W, EDGE - 4); bamboo(g, 0, H - EDGE + 4, W, EDGE - 4); bamboo(g, 0, 0, EDGE - 4, H); bamboo(g, W - EDGE + 4, 0, EDGE - 4, H);
}

// ---- inside the trail: the temple wheel, the skulls and the goblets ----
export const HEART = { x: TEMPLE.boardW - (EDGE + CW) / U, from: TEMPLE.board[1] - (EDGE + 7 * CH) / U, to: TEMPLE.board[1] - (EDGE + CH) / U };      // half as wide as it is, and how far up it goes from and to
const HW = 1024, HH = Math.round(HW * (HEART.to - HEART.from) / (2 * HEART.x)), RIM = HH / 2 - 14, CX = RIM + 22, CY = HH / 2, SLICE = TAU / WHEEL.length;
const WEDGE = { goblet: ['#ffe08a', '#e0a02a'], snake: ['#6fbf5a', '#1f6b2c'], 25: ['#ffd0a0', '#e88a4a'], 50: ['#a6e0dc', '#3f9f9c'] };
let heart = null, wheels = null;
/** The wheel, dim or lit. */
function wheelArt(lit) {
  const c = canvas(HH, HH), g = c.getContext('2d'); g.translate(HH / 2, HH / 2);
  oval(g, 0, 0, RIM + 6); g.fillStyle = '#4a1e04'; g.fill(); oval(g, 0, 0, RIM); g.fillStyle = fade(g, 0, -RIM, 0, RIM, '#ffd77a', '#e8912a', '#8a4208'); g.fill();
  g.strokeStyle = '#6a2f06'; g.lineWidth = 5; for (let i = 0; i < 20; i++) { g.save(); g.rotate(i * TAU / 20); g.beginPath(); g.moveTo(0, -RIM); g.lineTo(0, -RIM + 26); g.stroke(); g.restore(); }
  WHEEL.forEach((on, i) => {
    g.save(); g.rotate((i + .5) * SLICE); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, RIM - 26, -TAU / 4 - SLICE / 2, -TAU / 4 + SLICE / 2); g.closePath();
    g.fillStyle = glow(g, 0, 0, RIM, ...WEDGE[on]); g.fill(); g.lineWidth = 7; g.strokeStyle = '#4a1e04'; g.stroke();
    g.translate(0, -RIM * .68); g.rotate(-(i + .5) * SLICE);      // everything on it stands upright
    if (on === 'goblet') goblet(g, 0, 0, RIM * .185); else if (on === 'snake') snakeHead(g, 0, 4, 0, RIM * .105, SKINS[6]); else fat(g, on, 0, 3, RIM * .27, '#fff', '#5c1400', RIM * .055);
    g.restore();
    if (!lit) return;
  });
  if (!lit) { oval(g, 0, 0, RIM - 24); g.fillStyle = 'rgb(20 6 0 / .34)'; g.fill(); }
  return c;
}
/** show: { skulls, goblets, chase (how brightly the last skull or goblet still to get is glowing, from 0 to 1, or left out), light (the lit slice, or -1), open (true while the temple is open, 'once' for a single spin), sum (tickets won on it so far), flash } */
export function heartArt({ skulls, goblets, chase, light, open, sum, flash }) {
  wheels ??= [wheelArt(false), wheelArt(true)];
  if (!heart) {
    heart = [canvas(HW, HH), canvas(HW, HH)];
    const g = heart[0].getContext('2d');
    stones(g, HW, HH, 74, ['#8a5a22', '#7a4c1a', '#96672c', '#6e4214'], '#3a1f08');
    g.fillStyle = glow(g, CX, CY, HW * .8, 'rgb(255 190 70 / .35)', 'rgb(20 6 0 / .55)'); g.fillRect(0, 0, HW, HH);
    clump(g, HW + 10, -8, 150, 1.7, 3.1, 7); clump(g, HW + 6, HH + 6, 120, 3.3, 4.6, 6);
  }
  const g = heart[1].getContext('2d'); g.drawImage(heart[0], 0, 0);
  const put = (c, slice) => { g.save(); if (slice >= 0) { g.beginPath(); g.moveTo(CX, CY); g.arc(CX, CY, RIM + 6, -TAU / 4 + slice * SLICE, -TAU / 4 + (slice + 1) * SLICE); g.closePath(); g.clip(); } g.drawImage(c, CX - HH / 2, 0); g.restore(); };
  put(wheels[0]);
  if (light >= 0) {
    put(wheels[1], light);
    g.save(); g.beginPath(); g.moveTo(CX, CY); g.arc(CX, CY, RIM - 26, -TAU / 4 + light * SLICE, -TAU / 4 + (light + 1) * SLICE); g.closePath(); g.lineWidth = 13; g.strokeStyle = flash ? '#fff' : '#ffe95c'; g.shadowColor = '#ffd21f'; g.shadowBlur = 34; g.stroke(); g.restore();
  }
  const hub = RIM * .37; oval(g, CX, CY, hub); g.fillStyle = open ? glow(g, CX, CY, hub, '#7a1408', '#2b0504') : glow(g, CX, CY, hub, '#5a3414', '#241004'); g.fill(); g.lineWidth = 10; g.strokeStyle = open ? '#ffe14d' : '#a8661a'; g.stroke();
  if (open) { fat(g, sum, CX, CY - 12, sum > 99 ? 74 : 92, '#ffe14d', '#5c0014', 14); g.font = `900 26px ${FONT}`; g.fillStyle = '#fff'; g.fillText('TICKETS', CX, CY + 48); }
  else goblet(g, CX, CY + 4, hub * .68, false);
  // The right side: four skulls to open the temple, then the goblets for the jackpot.
  const L = CX + RIM + 24, W = HW - L - 16, M = L + W / 2, size = Math.min(W / 4.3, 66);
  slab(g, L, 14, W, HH * .55, 22); g.fillStyle = 'rgb(28 8 2 / .82)'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#e8912a'; g.stroke();
  const oneSkull = chase !== undefined && skulls === SKULLS - 1, oneGoblet = chase !== undefined && goblets === GOBLETS - 1;
  for (let i = 0; i < SKULLS; i++) {
    const x = M + (i % 2 ? 1 : -1) * W * .24, y = 84 + (i >> 1) * 124, on = open === true || i < skulls;
    if (oneSkull && !on) { oval(g, x, y, size * 1.2); g.fillStyle = `rgb(255 200 40 / ${.55 * chase})`; g.fill(); }
    skull(g, x, y, size, on);
  }
  fat(g, open === true ? 'TEMPLE OPEN!' : open ? 'ONE SPIN!' : oneSkull ? 'ONE MORE SKULL!' : 'LIGHT 4 TO PLAY', M, HH * .55 - 18, 34, open ? '#ffe95c' : '#fff', '#5c1400', 9, W - 30);
  const T = HH * .55 + 28, h = HH - T - 14;
  slab(g, L, T, W, h, 22); g.fillStyle = 'rgb(12 40 96 / .9)'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#e8912a'; g.stroke();
  if (oneGoblet) { oval(g, L + W * (GOBLETS - .5) / GOBLETS * .92 + W * .04, T + h * .37, h * .36); g.fillStyle = `rgb(255 220 60 / ${.6 * chase})`; g.fill(); }
  for (let i = 0; i < GOBLETS; i++) goblet(g, L + W * (i + .5) / GOBLETS * .92 + W * .04, T + h * .37, Math.min(h * .27, W * .13), i < goblets);
  fat(g, oneGoblet ? 'ONE FOR JACKPOT!' : 'WINS JACKPOT', M, T + h - 34, 38, '#ffe14d', '#5c0014', 10, W - 26);
  return heart[1];
}

/** The side panels: temple blocks with snakes, skulls and leaves. Away from the player is to the right. */
function sidePanel(g, W, H) {
  stones(g, W, H, 85, ['#e8c27a', '#dcb166', '#f0cf8e', '#cf9f52'], '#a06a24');
  for (let x = -20; x < W; x += 230) { clump(g, x, -6, 105, .4, 2.6, 6); clump(g, x + 110, H + 6, 105, 3.7, 5.8, 6); }
  const wave = (x0, x1, y, k, high) => Array.from({ length: 60 }, (_, i) => { const q = i / 59; return [x0 + (x1 - x0) * q, y + Math.sin(q * k * TAU) * high * Math.min(1, q * 4)]; });
  for (const [x0, x1, i, k] of [[150, 650, 5, 1.4], [1210, 830, 6, 1.2], [1500, 1960, 5, 1.4]]) { const p = wave(x0, x1, H / 2, k, 50); snakeOn(g, p, SKINS[i], 42); snakeHead(g, p[0][0], p[0][1], x0 < x1 ? Math.PI : 0, 40, SKINS[i]); }
  for (const x of [745, 1340]) { g.save(); g.translate(x, H / 2); g.rotate(TAU / 4); skull(g, 0, 0, 74); g.restore(); }
}
/** The strip under the dice, where the bulbs go that count a push, with sockets for n of them. STRIP is where it goes in the picture. */
export const STRIP = [528, Y + 90];
export function stripArt(n) {
  const c = canvas(1520, 86), g = c.getContext('2d');
  g.fillStyle = fade(g, 0, 0, 0, 86, '#4a1206', '#1a0602'); g.fillRect(0, 0, 1520, 86); g.fillStyle = GOLD; g.fillRect(0, 0, 1520, 5); g.fillRect(0, 81, 1520, 5);
  fat(g, 'PUSH', 178, 45, 62, '#ffe95c', '#5c1400', 12, 230); fat(g, 'ROLL!', 1520 - 178, 45, 62, '#ffe95c', '#5c1400', 12, 230);
  for (const x of [316, 1204]) { g.fillStyle = '#ff9a1f'; g.beginPath(); g.moveTo(x - 10, 26); g.lineTo(x + 12, 44); g.lineTo(x - 10, 62); g.fill(); }
  for (const x of lampsAt(n)) { const p = (x / TEMPLE.boardW + 1) * 760; oval(g, p, 43, 38); g.fillStyle = fade(g, 0, 5, 0, 81, '#fff1b0', '#a86a10'); g.fill(); oval(g, p, 43, 32); g.fillStyle = '#1a0408'; g.fill(); }
  return c;
}
export function boardArt() {
  const c = canvas(S, TALL), g = c.getContext('2d'), part = (x, y, w, h, draw) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(); g.restore(); };
  board(g);
  part(528, Y, 1520, 78, () => { g.fillStyle = '#e8912a'; g.fillRect(0, 0, 1520, 78); g.fillStyle = '#7a1408'; for (let x = 0; x < 1560; x += 76) { g.fillRect(x + 8, 14, 44, 50); g.fillStyle = '#ffd77a'; g.fillRect(x + 20, 27, 20, 24); g.fillStyle = '#7a1408'; } });
  g.drawImage(stripArt(8), ...STRIP);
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
const SW = 1536, SH = Math.round(SW * (TEMPLE.sign[1] - TEMPLE.sign[0]) / (2 * TEMPLE.boardW));
export function signArt(jackpot) {
  if (!plain) {
    plain = canvas(SW, SH);
    const g = plain.getContext('2d'), H = SH, m = H / 2;
    g.fillStyle = fade(g, 0, 0, 0, H, '#4db8e8', '#9fe0e0', '#f6e6a0'); g.fillRect(0, 0, SW, H);
    // A stepped temple against the sky, with the jungle round it
    for (const [x, wide] of [[190, 330], [760, 400]]) for (let k = 0; k < 6; k++) { const w = wide * (1 - k * .14), y = H - (k + 1) * H * .15; g.fillStyle = ['#d9a24a', '#c98f38'][k % 2]; g.fillRect(x - w / 2, y, w, H * .15 + 1); g.fillStyle = '#ffe0a0'; g.fillRect(x - w / 2, y, w, 6); g.fillStyle = '#7a4a14'; g.fillRect(x - 26, y + 10, 52, H * .15); }
    for (let x = -10; x < 1040; x += 105) { clump(g, x, H + 14, 120, 3.5, 5.9, 7); clump(g, x + 40, -14, 100, .3, 2.8, 7); }
    const word = (text, x, y, size) => { fat(g, text, x, y, size, '#2b0d04', '#2b0d04', size * .27, 960); fat(g, text, x, y, size, fade(g, 0, y - size * .45, 0, y + size * .45, '#ffe95c', '#ff9a1a', '#e8320e'), '#fff3c4', size * .1, 960); fat(g, text, x, y, size, fade(g, 0, y - size * .45, 0, y + size * .45, '#ffe95c', '#ff9a1a', '#e8320e'), '#7a1408', size * .05, 960); };
    word('TEMPLE OF', 400, H * .28, H * .36); word('TICKETS', 545, H * .69, H * .48);
    skull(g, 175, H * .70, H * .23); skull(g, 925, H * .33, H * .2);
    slab(g, 1036, H * .1, 470, H * .8, 36); g.fillStyle = GOLD; g.fill(); g.lineWidth = 8; g.strokeStyle = '#5c1400'; g.stroke();
    slab(g, 1052, H * .1 + 16, 438, H * .8 - 32, 26); g.fillStyle = '#1a0402'; g.fill();
    fat(g, 'JACKPOT', 1271, H * .27, H * .19, '#fff', '#d3122f', 10);
  }
  const c = canvas(1024, Math.round(1024 * SH / SW)), g = c.getContext('2d');
  g.scale(1024 / SW, 1024 / SW); g.drawImage(plain, 0, 0);
  g.font = `900 ${SH * .44}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff3a1a'; g.shadowBlur = 24; g.fillStyle = '#ff5a3a'; g.fillText(jackpot, 1271, SH * .64, 410);
  return c;
}

// ---- the dice wheel, with lit words each side of it ----
const DW = 1024, DH = Math.round(DW * (TEMPLE.dice[1] - TEMPLE.dice[0]) / (2 * TEMPLE.boardW));
let shown = null;
/** left and right are [small words, big words, colour]. n is the number lit on the dice wheel, and still whether it has stopped there. want: the number that would be good to roll, or 0. */
export function displayArt(left, right, n = 6, still = true, want = 0) {
  shown ??= canvas(DW, DH);
  const g = shown.getContext('2d'), H = DH, m = DW / 2, c = H / 2, R = H / 2 - 6;
  g.fillStyle = '#e8912a'; g.fillRect(0, 0, DW, H); g.fillStyle = '#150703'; slab(g, 8, 8, DW - 16, H - 16, 22); g.fill();
  g.fillStyle = 'rgb(255 170 80 / .08)'; for (let y = 14; y < H - 10; y += 9) for (let x = 16; x < DW - 12; x += 9) g.fillRect(x, y, 4, 4);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, [small, big, colour = '#ffe14d']] of [[200, left], [DW - 200, right]]) {
    g.shadowColor = colour; g.shadowBlur = 14; g.fillStyle = '#ffd9a8'; g.font = `900 42px ${FONT}`; g.fillText(small, x, H * .27, 330);
    g.fillStyle = colour; g.font = `900 ${String(big).length > 4 ? 82 : 118}px ${FONT}`; g.fillText(big, x, H * .63, 340);
  }
  g.shadowBlur = 0;
  // Six red dice round a pale blue wheel, as on the real machine, and the one that is lit again in the middle, large
  oval(g, m, c, R); g.fillStyle = '#17306e'; g.fill(); oval(g, m, c, R - 5); g.fillStyle = glow(g, m, c, R, '#d8efff', '#8fbce8'); g.fill();
  for (let k = 1; k <= 6; k++) {
    const a = (k - 1) * TAU / 6 - TAU / 4, on = k === n, gap = a + TAU / 12;
    star(g, m + Math.cos(gap) * R * .8, c + Math.sin(gap) * R * .8, 8); g.fillStyle = '#ffd23f'; g.fill();
    g.save(); g.translate(m + Math.cos(a) * R * .75, c + Math.sin(a) * R * .75);
    if (on) { g.shadowColor = '#ffd200'; g.shadowBlur = 22; oval(g, 0, 0, R * .27); g.fillStyle = '#ffe95c'; g.fill(); g.fill(); g.shadowBlur = 0; }
    if (k === want) { oval(g, 0, 0, R * .25); g.lineWidth = 7; g.strokeStyle = '#00a83c'; g.stroke(); }
    diceFace(g, k, R * (on ? .21 : .17), on ? '#ff2a36' : k === want ? '#18a044' : '#8f1420', on || k === want ? '#fff' : '#d9a0a4'); g.restore();
  }
  oval(g, m, c, R * .50); g.fillStyle = still ? '#ffe14d' : '#17306e'; g.fill();
  g.save(); g.translate(m, c); diceFace(g, n, R * .36, '#e3121f', '#fff'); g.restore();
  return shown;
}
/** One paper ticket of the strip the machine prints, as an address for CSS. It repeats up and down. */
export function ticketPaper() {
  const w = 144, h = 204, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = fade(g, 0, 0, w, 0, '#f0901f', '#ffc64a', '#ffd873', '#f7a52c'); g.fillRect(0, 0, w, h);
  slab(g, 14, 16, w - 28, h - 32, 14); g.lineWidth = 5; g.strokeStyle = '#8a2208'; g.stroke();
  skull(g, w / 2, 76, 38);
  g.font = `900 25px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#8a2208'; g.fillText('TICKET', w / 2, 146, 104);
  for (const d of [-30, 0, 30]) { star(g, w / 2 + d, 166, 9); g.fill(); }
  g.globalCompositeOperation = 'destination-out';
  for (const y of [0, h]) { for (const x of [0, w]) { oval(g, x, y, 13); g.fill(); } for (let x = 24; x < w - 12; x += 16) { oval(g, x, y, 4); g.fill(); } }
  return c.toDataURL();
}
