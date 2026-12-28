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

/** Where each painted part sits in the picture below: x, y, width, height from 0 to 1. */
export const PART = { sign: [0, 0, 1, .293], board: [0, .293, 1, .625], shelf: [0, .922, 1, .0665] };

export function machineArt() {
  const c = canvas(1024, 1024), g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Sign
  let s = g.createLinearGradient(0, 0, 0, 300);
  s.addColorStop(0, '#8d1f2d'); s.addColorStop(1, '#5a1020');
  g.fillStyle = s; g.fillRect(0, 0, 1024, 300);
  g.strokeStyle = '#f0b23e'; g.lineWidth = 8; g.beginPath(); g.roundRect(34, 34, 956, 232, 40); g.stroke();
  for (let i = 0; i < 26; i++) for (const y of [34, 266]) {
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(62 + i * 36, y, 9, 0, 7); g.fill();
  }
  g.font = `900 122px ${FONT}`; g.lineJoin = 'round';
  g.strokeStyle = '#3a0812'; g.lineWidth = 22; g.strokeText('Tuppenny Falls', 512, 158, 860);
  g.fillStyle = '#ffd879'; g.fillText('Tuppenny Falls', 512, 152, 860);
  // Board: a sunrise
  g.save(); g.beginPath(); g.rect(0, 300, 1024, 640); g.clip();
  g.fillStyle = '#12464f'; g.fillRect(0, 300, 1024, 640);
  g.translate(512, 960);
  for (let i = 0; i < 24; i++) {
    g.fillStyle = i % 2 ? '#1a5c64' : '#154f58';
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1000, Math.PI + i * Math.PI / 24, Math.PI + (i + 1) * Math.PI / 24); g.fill();
  }
  for (const [r, col] of [[330, '#e0912f'], [262, '#eeb549'], [190, '#f8d98a']]) { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
  g.restore();
  // Shelf front
  g.fillStyle = '#a32436'; g.fillRect(0, 940, 1024, 84);
  g.fillStyle = '#f3c25a'; g.fillRect(0, 944, 1024, 6); g.fillRect(0, 1006, 1024, 6);
  g.font = `900 46px ${FONT}`;
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#f3c25a' : '#fff2d2'; g.fillText(i % 2 ? '\u2605' : '2p', 64 + i * 112, 980); }
  return c;
}
