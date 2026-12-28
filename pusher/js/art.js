// Pictures drawn on the spot: the two faces of the coin (as heights) and the painted parts of the machine.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';

function round(g, text, r, from, step, size) {
  g.font = `800 ${size}px ${FONT}`;
  [...text].forEach((ch, i) => {
    g.save(); g.rotate(from + i * step); g.fillText(ch, 0, -r); g.restore();
  });
}
const spread = (text, step) => -(text.length - 1) * step / 2;

function coinFace(g, cx, side) {
  const S = 256;                              // half the picture; the coin's edge is at this radius
  g.save(); g.translate(cx, S);
  g.fillStyle = '#5a5a5a'; g.fillRect(-S, -S, 2 * S, 2 * S);
  g.strokeStyle = '#fff'; g.lineWidth = S * .09; g.beginPath(); g.arc(0, 0, S * .965, 0, 7); g.stroke();
  g.fillStyle = '#c8c8c8';
  for (let i = 0; i < 72; i++) { g.save(); g.rotate(i * Math.PI / 36); g.beginPath(); g.arc(0, -S * .87, 4.4, 0, 7); g.fill(); g.restore(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e6e6e6';
  if (side === 0) {
    g.font = `900 ${S * .98}px ${FONT}`; g.fillText('2', 0, S * .05);
    round(g, 'TWO PENCE', S * .7, spread('TWO PENCE', .21), .21, 44);
    for (const s of [-1, 1]) {                // a sprig each side
      g.save(); g.scale(s, 1);
      for (let i = 0; i < 6; i++) {
        g.save(); g.rotate(1.75 + i * .21); g.translate(0, -S * .68); g.rotate(.9);
        g.beginPath(); g.ellipse(0, 0, 9, 24, 0, 0, 7); g.fill(); g.restore();
      }
      g.restore();
    }
  } else {
    for (let i = 0; i < 12; i++) {            // a sunflower
      g.save(); g.rotate(i * Math.PI / 6); g.fillStyle = i % 2 ? '#e2e2e2' : '#b4b4b4';
      g.beginPath(); g.ellipse(0, -S * .34, S * .085, S * .19, 0, 0, 7); g.fill(); g.restore();
    }
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(0, 0, S * .16, 0, 7); g.fill();
    g.fillStyle = '#8a8a8a';
    for (let i = 0; i < 19; i++) { const a = i * 2.4, r = Math.sqrt(i) * 8.2; g.beginPath(); g.arc(r * Math.cos(a), r * Math.sin(a), 3.2, 0, 7); g.fill(); }
    g.fillStyle = '#e6e6e6';
    round(g, 'FOR LUCK', S * .7, spread('FOR LUCK', .23), .23, 44);
    g.save(); g.rotate(Math.PI); round(g, '* * *', S * .7, spread('* * *', .2), .2, 40); g.restore();
  }
  g.restore();
}

/** Two coin faces side by side, 1024 x 512: slope in red and green, height in blue. */
export function coinTexture() {
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  coinFace(g, 256, 0); coinFace(g, 768, 1);
  const src = g.getImageData(0, 0, W, H).data;
  let a = new Float32Array(W * H), b = new Float32Array(W * H);
  for (let i = 0; i < a.length; i++) a[i] = src[i * 4] / 255;
  // Soften the steps, so the edges of the design catch the light like a worn coin's.
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++)
      b[i] = (a[i] * 4 + (a[i - 1] + a[i + 1] + a[i - W] + a[i + W]) * 2 + a[i - W - 1] + a[i - W + 1] + a[i + W - 1] + a[i + W + 1]) / 16;
    [a, b] = [b, a];
  }
  const out = new Uint8Array(W * H * 4);
  for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
    out[i * 4] = 127.5 - (a[i + 1] - a[i - 1]) * 300;
    out[i * 4 + 1] = 127.5 + (a[i + W] - a[i - W]) * 300;
    out[i * 4 + 2] = a[i] * 255; out[i * 4 + 3] = 255;
  }
  for (let i = 0; i < W * H; i++) if (!out[i * 4 + 3]) { out[i * 4] = out[i * 4 + 1] = 127; out[i * 4 + 3] = 255; }
  return { data: out, width: W, height: H };
}

const W = 1536, H = 1152, SIGN = 410, BOARD = 640, SHELF = 61;      // the same shapes as the parts they go on
/** Where each painted part sits in the picture below: x, y, width, height from 0 to 1. */
export const PART = { sign: [0, 0, 1, SIGN / H], board: [0, 420 / H, 1, BOARD / H], shelf: [0, 1075 / H, 1, SHELF / H] };

/** The PIGGIES machine's picture: sign, board, shelf front, and each letter unlit and lit. */
export const PIG_PART = { sign: [0, 0, 1, 410 / 1850], board: [0, 420 / 1850, 1, 960 / 1850], shelf: [0, 1390 / 1850, 1, 61 / 1850],
  letter: (i, lit) => [i / 7 + .002, (1460 + (lit ? 195 : 0)) / 1850, 1 / 7 - .004, 190 / 1850] };
/** The sign, with what the jackpot stands at. The clear tray hides the bottom of it, so that is left empty. */
export function pigSign(jackpot) {
  const c = canvas(W, 415), g = c.getContext('2d'), mid = W / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.fillStyle = '#b8406b'; g.fillRect(0, 0, W, 415);
  g.font = `900 180px ${FONT}`; g.strokeStyle = '#5c1433'; g.lineWidth = 34; g.strokeText('PIGGIES', mid, 106, 1360); g.fillStyle = '#ffe0ea'; g.fillText('PIGGIES', mid, 99, 1360);
  g.fillStyle = '#5c1433'; g.beginPath(); g.roundRect(190, 202, W - 380, 146, 36); g.fill();
  g.fillStyle = '#1c0a14'; g.beginPath(); g.roundRect(204, 214, W - 408, 122, 26); g.fill();
  g.textAlign = 'left'; g.font = `800 84px ${FONT}`; g.fillStyle = '#ffe0ea'; g.fillText('JACKPOT', 250, 279, 560);
  g.textAlign = 'right'; g.font = `900 126px ${FONT}`; g.fillStyle = '#ffd24a'; g.fillText(jackpot, W - 250, 281, 440);
  return c;
}
export function pigArt(letters) {
  const c = canvas(W, 1850), g = c.getContext('2d'), mid = W / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.drawImage(pigSign(0), 0, 0);
  // Board: a plain pig, faint enough for coins to stand out
  g.save(); g.beginPath(); g.rect(0, 415, W, 970); g.clip();
  g.fillStyle = '#1b4d63'; g.fillRect(0, 415, W, 970);
  g.translate(mid, 800);
  const oval = (x, y, a, b, col, t = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); };
  for (const s of [-1, 1]) oval(s * 235, -215, 105, 70, '#8f4b68', s * .7);
  oval(0, 0, 350, 300, '#a85b7b'); oval(0, 60, 130, 95, '#bd7291');
  for (const s of [-1, 1]) { oval(s * 48, 60, 20, 34, '#7b3a56'); oval(s * 130, -75, 24, 30, '#2c1a2b'); }
  g.restore();
  g.fillStyle = '#b8406b'; g.fillRect(0, 1385, W, 70);
  g.font = `900 40px ${FONT}`; g.fillStyle = '#ffe0ea';
  for (let i = 0; i < 15; i++) g.fillText('2p', 68 + i * 100, 1422);
  letters.forEach((ch, i) => [0, 1].forEach(lit => {
    const x = i * W / 7, y = 1458 + lit * 195;
    g.fillStyle = lit ? '#ffd24a' : '#2a2233'; g.fillRect(x, y, W / 7, 195);
    g.font = `900 165px ${FONT}`; g.fillStyle = lit ? '#7a1f43' : '#8b7f98'; g.fillText(ch, x + W / 14, y + 104);
  }));
  return c;
}

export function machineArt() {
  const c = canvas(W, H), g = c.getContext('2d'), mid = W / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Sign
  const s = g.createLinearGradient(0, 0, 0, SIGN);
  s.addColorStop(0, '#8d1f2d'); s.addColorStop(1, '#5a1020');
  g.fillStyle = s; g.fillRect(0, 0, W, SIGN + 5);
  g.strokeStyle = '#f0b23e'; g.lineWidth = 9; g.beginPath(); g.roundRect(46, 42, W - 92, SIGN - 84, 56); g.stroke();
  for (let i = 0; i < 35; i++) for (const y of [42, SIGN - 42]) {
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(88 + i * 40, y, 11, 0, 7); g.fill();
  }
  g.font = `900 180px ${FONT}`; g.lineJoin = 'round';
  g.strokeStyle = '#3a0812'; g.lineWidth = 32; g.strokeText('Tuppenny Falls', mid, 215, 1290);
  g.fillStyle = '#ffd879'; g.fillText('Tuppenny Falls', mid, 206, 1290);
  // Board: a sunrise
  g.save(); g.beginPath(); g.rect(0, 415, W, BOARD + 10); g.clip();
  g.fillStyle = '#12464f'; g.fillRect(0, 415, W, BOARD + 10);
  g.translate(mid, 1080);
  for (let i = 0; i < 28; i++) {
    g.fillStyle = i % 2 ? '#1a5c64' : '#154f58';
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1200, Math.PI + i * Math.PI / 28, Math.PI + (i + 1) * Math.PI / 28); g.fill();
  }
  for (const [r, col] of [[400, '#e0912f'], [318, '#eeb549'], [230, '#f8d98a']]) { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
  g.restore();
  // Shelf front
  g.fillStyle = '#a32436'; g.fillRect(0, 1070, W, 82);
  g.fillStyle = '#f3c25a'; g.fillRect(0, 1078, W, 5); g.fillRect(0, 1128, W, 5);
  g.font = `900 38px ${FONT}`;
  for (let i = 0; i < 15; i++) { g.fillStyle = i % 2 ? '#f3c25a' : '#fff2d2'; g.fillText(i % 2 ? '\u2605' : '2p', 68 + i * 100, 1107); }
  return c;
}
