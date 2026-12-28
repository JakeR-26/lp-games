// Every picture on the PIGGIES machine, drawn on the spot: the pigs, the sign, the board, the front, the letters, the badges and the tickets.
import { LETTERS, PIG } from './piggies-machine.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const FONT = 'ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
const INK = '#3d0b3a', GOLD = '#ffd23f';
const TAU = Math.PI * 2;

const fade = (g, x0, y0, x1, y1, ...stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };
const glow = (g, x, y, r, ...stops) => { const f = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };
const oval = (g, x, y, a, b = a, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); };
const slab = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function star(g, x, y, r, points = 5, inner = .48, turn = 0) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = turn - Math.PI / 2 + i * Math.PI / points, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}
/** Fat lettering: a thick dark edge, dropped a little for depth, and a bright face. */
function fat(g, text, x, y, size, face, edge = INK, width = size * .2, most = 1e4) {
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = edge; g.lineWidth = width;
  for (let d = Math.round(size * .07); d >= 0; d -= 2) g.strokeText(text, x, y + d, most);
  g.fillStyle = face; g.fillText(text, x, y, most);
}
function coin2p(g, x, y, r, tilt = 1) {
  g.save(); g.translate(x, y); g.scale(1, tilt);
  oval(g, 0, r * .12, r); g.fillStyle = '#8a4a12'; g.fill();
  oval(g, 0, 0, r); g.fillStyle = fade(g, -r, -r, r, r, '#ffe08a', '#f0a03a', '#c96f1d'); g.fill();
  g.lineWidth = r * .1; g.strokeStyle = '#fff0b8'; oval(g, 0, 0, r * .8); g.stroke();
  g.font = `900 ${r * .95}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a4212'; g.fillText('2p', 0, r * .05);
  g.restore();
}

// ---- pigs ----
/** What each badge's pig is called and wears. Kept on phones by place in this list: only add to the end. */
export const BADGES = [
  { name: 'Percy', back: ['#7fe3ff', '#1f8fe0'], hat: 'flower' }, { name: 'Captain Oink', back: ['#ff9f6b', '#d63a4e'], hat: 'pirate' },
  { name: 'Lord Trotter', back: ['#c9a2ff', '#6b35d6'], hat: 'top' }, { name: 'Chef Crackling', back: ['#ffe27a', '#f09a1f'], hat: 'chef' },
  { name: 'Farmer Hamlet', back: ['#b6f07a', '#3da83f'], hat: 'straw' }, { name: 'Hogwiz', back: ['#5d6bff', '#241a86'], hat: 'wizard' },
  { name: 'Cool Bacon', back: ['#ff8fd0', '#c7218f'], hat: 'shades' }, { name: 'King Snout', back: ['#fff1a8', '#e8a800'], hat: 'crown', skin: ['#ffe48a', '#f2b632', '#c98612', '#ffd45c', '#a86a08'] },
];
/** A pig's face, about 200 across, in the middle of the picture. mood: idle, blink, happy, wow or oops. */
export function pigFace(g, mood = 'idle', { hat = null, skin = ['#ffc4d9', '#ff8db8', '#e05a92', '#ffb0cf', '#b13a70'] } = {}) {
  const [light, main, dark, snout, deep] = skin;
  g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 6;
  for (const s of [-1, 1]) {
    g.save(); g.scale(s, 1); g.translate(62, -62); g.rotate(mood === 'oops' ? .55 : .2);
    g.beginPath(); g.moveTo(-34, 14); g.quadraticCurveTo(-12, -52, 34, -46); g.quadraticCurveTo(50, -6, 22, 30); g.closePath(); g.fillStyle = main; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-12, 8); g.quadraticCurveTo(2, -28, 26, -30); g.quadraticCurveTo(32, -4, 14, 18); g.closePath(); g.fillStyle = dark; g.fill();
    g.restore();
  }
  oval(g, 0, 6, 96, 86); g.fillStyle = glow(g, -28, -34, 150, light, main, dark); g.fill(); g.stroke();
  g.globalAlpha = .55; for (const s of [-1, 1]) { oval(g, s * 66, 34, 18, 12); g.fillStyle = '#ff4f8a'; g.fill(); } g.globalAlpha = 1;
  // eyes
  const brow = (s, y, tilt) => { g.lineWidth = 6; g.beginPath(); g.moveTo(s * 24, y + tilt); g.quadraticCurveTo(s * 40, y - 8, s * 54, y - tilt); g.stroke(); };
  for (const s of [-1, 1]) {
    const x = s * 38, y = -16;
    if (mood === 'blink' || mood === 'happy') {
      g.lineWidth = 8; g.beginPath(); g.moveTo(x - 17, y + (mood === 'happy' ? 6 : 0)); g.quadraticCurveTo(x, y + (mood === 'happy' ? -20 : 12), x + 17, y + (mood === 'happy' ? 6 : 0)); g.stroke(); continue;
    }
    const big = mood === 'wow' ? 1.25 : 1;
    oval(g, x, y, 19 * big, 23 * big); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5; g.stroke();
    const px = x + (mood === 'oops' ? 0 : -s * 3), py = y + (mood === 'oops' ? 8 : 3);
    oval(g, px, py, 11 * big, 14 * big); g.fillStyle = '#2b0d2c'; g.fill();
    oval(g, px + 4, py - 6, 5 * big); g.fillStyle = '#fff'; g.fill(); oval(g, px - 4, py + 6, 2.5); g.fill();
    if (mood === 'wow') brow(s, -58, 0); if (mood === 'oops') brow(s, -48, -7);
  }
  // mouth
  g.lineWidth = 6;
  if (mood === 'happy' || mood === 'wow') {
    g.beginPath(); g.moveTo(-34, 54); g.quadraticCurveTo(0, 64, 34, 54); g.quadraticCurveTo(26, mood === 'wow' ? 88 : 83, 0, mood === 'wow' ? 88 : 83); g.quadraticCurveTo(-26, mood === 'wow' ? 88 : 83, -34, 54); g.closePath();
    g.fillStyle = '#8c1440'; g.fill(); g.save(); g.clip(); oval(g, 0, 86, 20, 11); g.fillStyle = '#ff6f94'; g.fill(); g.restore(); g.stroke();
  } else { g.beginPath(); if (mood === 'oops') { g.moveTo(-14, 76); g.quadraticCurveTo(0, 64, 14, 76); } else { g.moveTo(-26, 60); g.quadraticCurveTo(0, 82, 26, 60); } g.stroke(); }
  // snout
  oval(g, 0, 34, 41, 29); g.fillStyle = glow(g, -10, 22, 56, light, snout, main); g.fill(); g.stroke();
  for (const s of [-1, 1]) { oval(g, s * 14, 35, 7, 11); g.fillStyle = deep; g.fill(); }
  g.globalAlpha = .7; oval(g, -14, 15, 14, 5, -.2); g.fillStyle = '#fff'; g.fill(); oval(g, -52, -48, 20, 9, -.7); g.fill(); g.globalAlpha = 1;
  if (hat) HATS[hat](g);
  g.restore();
}
const fill = (g, c, w = 6) => { g.fillStyle = c; g.fill(); if (w) { g.lineWidth = w; g.stroke(); } };
const HATS = {
  flower(g) { g.translate(48, -74); for (let i = 0; i < 6; i++) { oval(g, Math.cos(i * TAU / 6) * 18, Math.sin(i * TAU / 6) * 18, 13); fill(g, '#fff', 4); } oval(g, 0, 0, 12); fill(g, GOLD, 4); },
  pirate(g) {
    oval(g, 38, -16, 25, 27); fill(g, '#241326'); g.lineWidth = 7; g.beginPath(); g.moveTo(-78, -46); g.lineTo(18, -30); g.moveTo(58, -26); g.lineTo(90, -14); g.stroke();
    g.beginPath(); g.moveTo(-96, -52); g.quadraticCurveTo(-70, -128, 0, -128); g.quadraticCurveTo(70, -128, 96, -52); g.quadraticCurveTo(0, -84, -96, -52); fill(g, '#2d1733');
    oval(g, 0, -101, 14, 12); fill(g, '#fff', 0); g.fillStyle = '#2d1733'; for (const s of [-1, 1]) { oval(g, s * 5, -102, 3.5); g.fill(); }
  },
  top(g) { slab(g, -42, -146, 84, 78, 8); fill(g, '#2d1744'); g.fillStyle = '#ff4f8a'; g.fillRect(-39, -92, 78, 14); slab(g, -70, -76, 140, 16, 8); fill(g, '#2d1744'); oval(g, 38, -14, 27); g.lineWidth = 6; g.strokeStyle = GOLD; g.stroke(); },
  chef(g) { for (const [x, y, r] of [[-34, -108, 26], [34, -108, 26], [0, -120, 32]]) { oval(g, x, y, r); fill(g, '#fff'); } slab(g, -46, -104, 92, 40, 8); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.moveTo(-46, -92); g.lineTo(-46, -64); g.lineTo(46, -64); g.lineTo(46, -92); g.stroke(); },
  straw(g) { oval(g, 0, -72, 98, 19); fill(g, '#f3c451'); g.beginPath(); g.moveTo(-50, -74); g.quadraticCurveTo(-46, -128, 0, -128); g.quadraticCurveTo(46, -128, 50, -74); g.quadraticCurveTo(0, -60, -50, -74); fill(g, '#ffdb77'); g.lineWidth = 11; g.strokeStyle = '#d63a4e'; g.beginPath(); g.moveTo(-47, -80); g.quadraticCurveTo(0, -66, 47, -80); g.stroke(); },
  wizard(g) { g.beginPath(); g.moveTo(-62, -64); g.lineTo(18, -156); g.lineTo(62, -64); g.quadraticCurveTo(0, -46, -62, -64); fill(g, '#4a35d8'); g.fillStyle = GOLD; for (const [x, y, r] of [[-20, -82, 11], [20, -106, 10], [30, -76, 8]]) { star(g, x, y, r); g.fill(); } },
  shades(g) { for (const s of [-1, 1]) { slab(g, s * 38 - 28, -36, 56, 38, 14); fill(g, '#1d1230'); } g.lineWidth = 8; g.beginPath(); g.moveTo(-12, -24); g.lineTo(12, -24); g.stroke(); g.globalAlpha = .6; g.strokeStyle = '#8fe9ff'; g.lineWidth = 6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 38 - 14, -12); g.lineTo(s * 38 + 2, -28); g.stroke(); } g.globalAlpha = 1; },
  crown(g) { g.beginPath(); g.moveTo(-56, -66); g.lineTo(-62, -128); g.lineTo(-28, -98); g.lineTo(0, -142); g.lineTo(28, -98); g.lineTo(62, -128); g.lineTo(56, -66); g.quadraticCurveTo(0, -52, -56, -66); fill(g, fade(g, 0, -140, 0, -60, '#fff3a6', '#f2a900')); for (const [x, c] of [[-32, '#ff4f8a'], [0, '#38c6ff'], [32, '#ff4f8a']]) { oval(g, x, -78, 7); fill(g, c, 4); } },
};
/** One badge, r across from the middle. */
export function badge(g, id, r) {
  const b = BADGES[id];
  g.save(); g.scale(r / 128, r / 128);
  oval(g, 0, 0, 127); g.fillStyle = fade(g, -90, -90, 90, 90, '#fff6cf', GOLD, '#c98a14', '#ffe27a'); g.fill();
  oval(g, 0, 0, 113); g.fillStyle = glow(g, 0, -20, 130, ...b.back); g.fill();
  g.clip(); g.globalAlpha = .25; g.fillStyle = '#fff';
  for (let i = 0; i < 12; i += 2) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 130, i * TAU / 12, (i + 1) * TAU / 12); g.fill(); }
  g.globalAlpha = 1; g.translate(0, 26); g.scale(.78, .78); pigFace(g, id % 2 ? 'happy' : 'idle', b);
  g.restore();
}

// ---- the board, the front, the letters and the trimmings: one picture ----
const S = 2048, TALL = 2660, at = (x, y, w, h) => [x / S, y / TALL, w / S, h / TALL];
const TILE = 146;
export const PART = {
  board: at(0, 2, S, 1278), front: at(0, 1292, S, 426), shelf: at(0, 1876, S, 74), rail: at(0, 1958, 1200, 86), tray: at(0, 2054, S, 600),
  letter: (i, lit) => at((i + (lit ? 7 : 0)) * TILE + 1, 1726, TILE - 2, 144),
};
function board(g) {
  const W = S, H = 1280, cx = W / 2, cy = 560;
  g.fillStyle = fade(g, 0, 0, 0, H, '#3a1299', '#7a22c9', '#e0359f', '#ff7a4d'); g.fillRect(0, 0, W, H);
  // Rays
  for (let i = 0; i < 28; i += 2) { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 1500, i * TAU / 28, (i + 1) * TAU / 28); g.closePath(); g.fillStyle = 'rgb(255 190 240 / .15)'; g.fill(); }
  g.fillStyle = glow(g, cx, cy, 620, 'rgb(255 236 150 / .95)', 'rgb(255 150 120 / .5)', 'rgb(255 90 170 / 0)'); g.fillRect(0, 0, W, H);
  // Clouds
  const cloud = (x, y, k) => { g.fillStyle = 'rgb(255 255 255 / .9)'; for (const [a, b, r] of [[-70, 8, 44], [-22, -18, 58], [42, -8, 50], [88, 14, 34]]) { oval(g, x + a * k, y + b * k, r * k); g.fill(); } g.fillStyle = 'rgb(214 170 255 / .9)'; slab(g, x - 114 * k, y + 22 * k, 236 * k, 30 * k, 15 * k); g.fill(); };
  cloud(250, 330, 1.3); cloud(1800, 300, 1.3); cloud(190, 700, .9); cloud(1870, 690, .9);
  // Stars and flying coins
  for (const [x, y, r, t] of [[520, 250, 46, .2], [1530, 240, 46, -.2], [400, 540, 34, -.3], [1650, 540, 34, .3], [660, 760, 26, .4], [1390, 760, 26, -.4], [90, 520, 24, 0], [1960, 520, 24, 0]]) { star(g, x, y, r, 5, .5, t); g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.fillStyle = GOLD; g.fill(); }
  for (const [x, y, r, t] of [[330, 440, 50, .8], [1720, 430, 50, .75], [560, 640, 42, .9], [1490, 640, 42, .85], [620, 420, 34, .7], [1430, 410, 34, .7]]) coin2p(g, x, y, r, t);
  // Rolling hills, with a glittering heap of gold behind the letters
  const hill = (y, h, colour, x0) => { g.fillStyle = colour; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 32) g.lineTo(x, y - Math.sin((x + x0) / 260) * h); g.lineTo(W, H); g.fill(); };
  hill(850, 34, '#5b1ba8', 0); hill(900, 26, '#48128f', 420);
  g.fillStyle = fade(g, 0, 900, 0, H, '#3a0d78', '#240653'); g.fillRect(0, 930, W, H);
  for (let i = 0; i < 64; i++) coin2p(g, (i * 331) % W, 1172 + (i * 47) % 90, 40, .55);
}
function front(g) {
  const W = S, H = 426, unit = W / (2 * PIG.console.halfW), cx = W / 2;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.fillStyle = fade(g, 0, 0, 0, H, '#ff5fb0', '#d61f8c', '#7c1296'); g.fillRect(0, 0, W, H);
  g.globalAlpha = .16; g.fillStyle = '#fff'; for (let x = -400; x < W; x += 130) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 60, H); g.lineTo(x + 330, 0); g.lineTo(x + 270, 0); g.fill(); } g.globalAlpha = 1;
  g.fillStyle = GOLD; g.fillRect(0, 0, W, 12); g.fillRect(0, H - 14, W, 14);
  for (const s of PIG.slots) {
    const x = cx + s * unit, w = PIG.console.plate * unit, top = 34, tall = H - 68;
    slab(g, x - w, top + 8, 2 * w, tall, 46); g.fillStyle = '#4a0a5e'; g.fill();
    slab(g, x - w, top, 2 * w, tall - 4, 46); g.fillStyle = fade(g, 0, top, 0, top + tall, '#fff6c2', '#ffc93a', '#f08a1c'); g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke();
    slab(g, x - w + 20, top + 18, 2 * w - 40, tall - 42, 32); g.fillStyle = fade(g, 0, top, 0, top + tall, '#ff5d9e', '#e8237e'); g.fill(); g.lineWidth = 6; g.stroke();
    // the slot itself, in shiny metal
    slab(g, x - 104, top + 196, 208, 92, 28); g.fillStyle = fade(g, 0, top + 196, 0, top + 288, '#ffffff', '#b9bfd6', '#eef1ff', '#7f86a5'); g.fill(); g.lineWidth = 6; g.stroke();
    slab(g, x - 76, top + 229, 152, 26, 13); g.fillStyle = '#12061c'; g.fill();
    coin2p(g, x, top + 108, 68, 1);
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 6; g.lineJoin = 'round';
    for (const d of [-1, 1]) { const a = x + d * 112; g.beginPath(); g.moveTo(a, top + 142); g.lineTo(a - 24, top + 108); g.lineTo(a - 10, top + 108); g.lineTo(a - 10, top + 78); g.lineTo(a + 10, top + 78); g.lineTo(a + 10, top + 108); g.lineTo(a + 24, top + 108); g.closePath(); g.stroke(); g.fill(); }
  }
  for (const x of [cx - 3.85 * unit, cx + 3.85 * unit]) { star(g, x, H / 2, 30); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); g.fillStyle = GOLD; g.fill(); }
  g.restore();
}
export function pigArt() {
  const c = canvas(S, TALL), g = c.getContext('2d');
  board(g);
  g.save(); g.translate(0, 1292); front(g); g.restore();
  LETTERS.forEach((ch, i) => [0, 1].forEach(lit => {
    const x = (i + lit * 7) * TILE, y = 1725, m = TILE / 2;
    g.fillStyle = lit ? '#fff3a8' : '#5a1f86'; g.fillRect(x, y, TILE, 146);
    slab(g, x + 7, y + 7, TILE - 14, 132, 24); g.fillStyle = lit ? glow(g, x + m, y + 66, 96, '#fff8c0', '#ffe44d', '#ff9f1a') : fade(g, 0, y, 0, y + 146, '#34105c', '#1d0838'); g.fill();
    if (lit) fat(g, ch, x + m, y + 74, 116, '#d3006c', '#4a0036', 16); else fat(g, ch, x + m, y + 72, 112, '#a47bd0', '#12041f', 10);
  }));
  // The front of the moving shelf, and the rails beside the coins
  g.save(); g.beginPath(); g.rect(0, 1874, S, 78); g.clip();
  g.fillStyle = '#ffd23f'; g.fillRect(0, 1874, S, 78); g.fillStyle = '#ff2f86';
  for (let x = -80; x < S; x += 128) { g.beginPath(); g.moveTo(x, 1952); g.lineTo(x + 64, 1952); g.lineTo(x + 128, 1874); g.lineTo(x + 64, 1874); g.fill(); }
  g.restore(); g.save(); g.beginPath(); g.rect(0, 1956, 1204, 92); g.clip();
  g.fillStyle = '#6b1fc4'; g.fillRect(0, 1956, 1204, 92);
  g.fillStyle = GOLD; for (let x = 0; x < 1204; x += 100) { star(g, x + 50, 2001, 27, 5, .5, Math.PI / 2); g.fill(); g.fillRect(x - 5, 1956, 10, 92); }
  g.restore(); g.save(); g.translate(0, 2050); g.beginPath(); g.rect(0, 0, S, 610); g.clip();
  // Under the clear tray: what to do
  g.fillStyle = fade(g, 0, 0, 0, 610, '#5a22c4', '#3a1299'); g.fillRect(0, 0, S, 610);
  g.globalAlpha = .13; g.fillStyle = '#fff'; for (let i = 0; i < 40; i += 2) { g.beginPath(); g.moveTo(1024, 760); g.arc(1024, 760, 1500, i * TAU / 40, (i + 1) * TAU / 40); g.fill(); } g.globalAlpha = 1;
  fat(g, 'LIGHT ALL 7 LETTERS', 1024, 190, 132, '#fff', INK, 30, 1500); fat(g, 'TO WIN THE JACKPOT!', 1024, 372, 150, fade(g, 0, 310, 0, 440, '#fff7b0', '#ffd02e', '#ff8a1a'), INK, 32, 1640);
  for (const [x, y, r] of [[120, 200, 54], [1928, 200, 54], [96, 400, 36], [1952, 400, 36]]) { star(g, x, y, r); g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); g.fillStyle = GOLD; g.fill(); }
  g.restore();
  return c;
}

/** The sign, a picture of its own because it changes, with what the jackpot stands at. The clear tray hides the very bottom. */
let plain = null;
export function pigSign(jackpot) {
  const W = 1536, H = 414;
  if (!plain) {
    plain = canvas(W, H);
    const g = plain.getContext('2d');
    g.fillStyle = fade(g, 0, 0, 0, H, '#ff4fa3', '#c81a94', '#5e129e'); g.fillRect(0, 0, W, H);
    g.globalAlpha = .18; g.fillStyle = '#fff'; for (let i = 0; i < 30; i += 2) { g.beginPath(); g.moveTo(500, 200); g.arc(500, 200, 1400, i * TAU / 30, (i + 1) * TAU / 30); g.fill(); } g.globalAlpha = 1;
    [...'PIGGIES'].forEach((ch, i) => {
      g.save(); g.translate([136, 236, 350, 500, 618, 716, 842][i], 196 + (i % 2 ? 10 : -8)); g.rotate((i % 2 ? 1 : -1) * .055);
      fat(g, ch, 0, 0, 210, '#fff', '#fff', 44); fat(g, ch, 0, 0, 210, fade(g, 0, -90, 0, 90, '#fff7b0', '#ffd02e', '#ff7a1a'), INK, 26);
      g.restore();
    });
    slab(g, 1002, 66, 478, 262, 40); g.fillStyle = GOLD; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
    slab(g, 1020, 84, 442, 226, 28); g.fillStyle = '#1a0420'; g.fill();
    fat(g, 'JACKPOT', 1241, 126, 58, '#fff', '#e8127a', 10);
  }
  const c = canvas(1024, 276), g = c.getContext('2d');
  g.scale(1024 / W, 1024 / W); g.drawImage(plain, 0, 0);
  g.font = `900 150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 24; g.fillStyle = '#ffe14d'; g.fillText(jackpot, 1241, 232, 420);
  return c;
}

// ---- the pig on the board, the badges and the ticket bundles: another picture, partly clear ----
const T = 1024, on = (x, y, w, h) => [x / T, y / T, w / T, h / T];
export const MOODS = ['idle', 'blink', 'happy', 'wow'];
export const BUNDLES = [10, 25, 50];
export const TOY = { badge: i => on(i % 4 * 256 + 1, (i >> 2) * 256 + 1, 254, 254), pig: i => on(i * 256, 512, 256, 256), bundle: i => on(i * 340 + 2, 770, 336, 226), edge: on(2, 1002, 1020, 18) };
const PAPER = [['#fff0a0', '#ffb62e', '#d13b1e'], ['#c8f7ff', '#38c3ff', '#14409e'], ['#ffd0ea', '#ff57a8', '#8a0f5c']];
export function toyArt() {
  const c = canvas(T, T), g = c.getContext('2d');
  BADGES.forEach((_, i) => { g.save(); g.beginPath(); g.rect(i % 4 * 256, (i >> 2) * 256, 256, 256); g.clip(); g.translate(i % 4 * 256 + 128, (i >> 2) * 256 + 128); badge(g, i, 128); g.restore(); });
  MOODS.forEach((m, i) => { g.save(); g.translate(i * 256 + 128, 512 + 134); g.scale(1.08, 1.08); pigFace(g, m); g.restore(); });
  BUNDLES.forEach((n, i) => {
    const [light, main, dark] = PAPER[i];
    g.save(); g.translate(i * 340 + 170, 883);
    g.fillStyle = main; g.fillRect(-170, -115, 340, 230); slab(g, -154, -99, 308, 198, 22); g.fillStyle = light; g.fill(); g.lineWidth = 7; g.strokeStyle = dark; g.stroke();
    g.fillStyle = dark; g.fillRect(-170, -30, 340, 82); g.fillStyle = '#fff'; g.fillRect(-170, -24, 340, 4); g.fillRect(-170, 42, 340, 4);
    fat(g, n, 0, 8, 128, '#fff', dark, 26);
    g.font = `900 36px ${FONT}`; g.fillStyle = dark; g.fillText('TICKETS', 0, -74); g.fillText('TICKETS', 0, 82);
    g.restore();
  });
  for (let y = 1000; y < 1024; y += 4) { g.fillStyle = y % 8 ? '#fff3d0' : '#e07aa8'; g.fillRect(0, y, T, 4); }
  return c;
}

/** One paper ticket of the strip the machine prints, as an address for CSS. It repeats up and down. */
export function ticketPaper() {
  const w = 144, h = 204, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = fade(g, 0, 0, w, 0, '#f0901f', '#ffc64a', '#ffd873', '#f7a52c'); g.fillRect(0, 0, w, h);
  slab(g, 14, 16, w - 28, h - 32, 14); g.lineWidth = 5; g.strokeStyle = '#b3253f'; g.stroke();
  g.save(); g.translate(w / 2, 76); g.scale(.44, .44); pigFace(g, 'happy'); g.restore();
  g.font = `900 25px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#b3253f'; g.fillText('TICKET', w / 2, 150, 104);
  star(g, w / 2 - 30, 168, 9); g.fill(); star(g, w / 2, 168, 9); g.fill(); star(g, w / 2 + 30, 168, 9); g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (const y of [0, h]) { for (const x of [0, w]) { oval(g, x, y, 13); g.fill(); } for (let x = 24; x < w - 12; x += 16) { oval(g, x, y, 4); g.fill(); } }
  return c.toDataURL();
}
