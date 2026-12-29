// Drawing tools shared by the arcade machines' pictures, and the ticket bundles they all have in their piles.
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const FONT = 'ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
export const INK = '#3d0b3a', GOLD = '#ffd23f';
export const TAU = Math.PI * 2;

export const fade = (g, x0, y0, x1, y1, ...stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };
export const glow = (g, x, y, r, ...stops) => { const f = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); return f; };
export const oval = (g, x, y, a, b = a, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); };
export const slab = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export function star(g, x, y, r, points = 5, inner = .48, turn = 0) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = turn - Math.PI / 2 + i * Math.PI / points, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}
/** Fat lettering: a thick dark edge, dropped a little for depth, and a bright face. */
export function fat(g, text, x, y, size, face, edge = INK, width = size * .2, most = 1e4) {
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = edge; g.lineWidth = width;
  for (let d = Math.round(size * .07); d >= 0; d -= 2) g.strokeText(text, x, y + d, most);
  g.fillStyle = face; g.fillText(text, x, y, most);
}
export function coin2p(g, x, y, r, tilt = 1) {
  g.save(); g.translate(x, y); g.scale(1, tilt);
  oval(g, 0, r * .12, r); g.fillStyle = '#8a4a12'; g.fill();
  oval(g, 0, 0, r); g.fillStyle = fade(g, -r, -r, r, r, '#ffe08a', '#f0a03a', '#c96f1d'); g.fill();
  g.lineWidth = r * .1; g.strokeStyle = '#fff0b8'; oval(g, 0, 0, r * .8); g.stroke();
  g.font = `900 ${r * .95}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a4212'; g.fillText('2p', 0, r * .05);
  g.restore();
}

/** The bundles of tickets: how many are in each. Their pictures take up the bottom quarter of a picture 1024 square. */
export const BUNDLES = [10, 25, 50];
const T = 1024, on = (x, y, w, h) => [x / T, y / T, w / T, h / T];
export const BUNDLE_AT = i => on(i * 340 + 2, 770, 336, 226), EDGE_AT = on(2, 1002, 1020, 18);
const PAPER = [['#fff0a0', '#ffb62e', '#d13b1e'], ['#c8f7ff', '#38c3ff', '#14409e'], ['#ffd0ea', '#ff57a8', '#8a0f5c']];
export function bundleArt(g) {
  BUNDLES.forEach((n, i) => {
    const [light, main, dark] = PAPER[i];
    g.save(); g.translate(i * 340 + 170, 883);
    g.fillStyle = main; g.fillRect(-170, -115, 340, 230); slab(g, -154, -99, 308, 198, 22); g.fillStyle = light; g.fill(); g.lineWidth = 7; g.strokeStyle = dark; g.stroke();
    g.fillStyle = dark; g.fillRect(-170, -30, 340, 82); g.fillStyle = '#fff'; g.fillRect(-170, -24, 340, 4); g.fillRect(-170, 42, 340, 4);
    fat(g, n, 0, 8, 128, '#fff', dark, 26);
    g.font = `900 36px ${FONT}`; g.fillStyle = dark; g.fillText('TICKETS', 0, -74); g.fillText('TICKETS', 0, 82);
    g.restore();
  });
}
