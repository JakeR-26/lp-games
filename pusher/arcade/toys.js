// BP and LP, two big stuffed toys. Each can sit at the character's side alone, and LP sits on BP's lap once both have been won.
// Drawn in a space of their own, 320 across, then shrunk to fit beside the character.
import { INK, dot, line, oval } from './ink.js';

const W = 7;
const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>`;
const limb = (d, c, w, edge = W) => line(d, INK, w + edge * 2) + line(d, c, w);
const place = (x, y, s, art) => `<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;

// ---- BP: big, sandy and fluffy ----
const SAND = '#dcb47c', PALE = '#f2d9ac', DEEP = '#b98a52', LEMON = '#f3cf57';
const bpEye = (x, y) => oval(x, y, 26, '#2f86d2', 26, W) + dot(x, y + 11, 15, '#6fc3f5', 9) + dot(x, y, 14, '#1c1420')
  + [[-18, 4], [-13, 15], [0, 20], [13, 15], [18, 4], [-15, -9], [15, -11]].map(([a, b]) => dot(x + a, y + b, 1.8, '#d9f3ff')).join('') + dot(x + 8, y - 9, 6, '#fff') + dot(x - 7, y + 7, 2.6, '#fff');
const paw = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">${shape('M-26 -4Q-26 -24 -4 -24Q22 -24 26 -10Q32 -2 26 6Q28 14 20 18Q14 26 0 24Q-26 22 -26 -4Z', LEMON)}${line('M8 -8L24 -8M8 6L24 7', '#c99a2a', 5)}</g>`;
const sole = (x, y) => oval(x, y, 29, LEMON, 27, W) + line(`M${x - 13} ${y - 21}V${y - 8}M${x} ${y - 24}V${y - 10}M${x + 13} ${y - 21}V${y - 8}`, '#c99a2a', 5);
const bpBack = shape('M92 142Q42 186 46 250Q50 306 112 308H208Q268 306 270 246Q270 186 224 142Z', SAND) + `<path d="M108 170Q88 214 100 262Q160 290 216 262Q228 214 208 170Z" fill="${PALE}"/>` + line('M66 236L58 248M74 254L68 266M250 236L258 248', DEEP, 5);
const bpHead = shape('M58 98L52 93L60 84C62 58 74 38 92 26L90 14L104 18C118 11 130 8 142 7L148 -4L157 6L168 -3L172 7C186 8 200 12 212 19L226 15L223 27C242 40 252 60 254 84L262 93L256 99C256 146 214 170 157 170C100 170 58 146 58 98Z', SAND)
  + `<ellipse cx="157" cy="106" rx="80" ry="54" fill="${PALE}"/>`
  + `<ellipse cx="108" cy="76" rx="37" ry="30" fill="#b8694c" transform="rotate(-24 108 76)"/><ellipse cx="206" cy="76" rx="37" ry="30" fill="#b8694c" transform="rotate(24 206 76)"/>`
  + bpEye(113, 90) + bpEye(201, 90) + dot(157, 108, 11, '#4a2f2a', 8) + dot(154, 105, 3, '#a58377', 2) + line('M122 128Q157 158 192 128', INK, 6)
  + line('M136 24L140 36M157 20V33M178 24L174 36M76 124L88 128M238 124L226 128', DEEP, 5);
const bpArm = limb('M80 180Q58 214 92 222', SAND, 38) + paw(118, 222, 6);
const flipArm = `<g transform="matrix(-1 0 0 1 316 0)">${bpArm}</g>`;
const bp = bpBack + sole(96, 284) + sole(220, 284) + bpHead + bpArm + flipArm;

// ---- LP: small and dark brown, with a curly tail ----
const CHOC = '#6b4230', TAN = '#efc698';
const lpEye = (x, y) => oval(x, y, 13, '#e2a52c', 13, 5) + dot(x, y, 9, '#1c1420') + dot(x + 4, y - 4, 3.6, '#fff') + dot(x - 4, y + 4, 1.6, '#fff');
const lp = limb('M234 280Q276 292 274 262Q268 244 254 256', CHOC, 12, 5)
  + shape('M178 226Q170 262 178 284Q206 302 238 284Q246 256 236 226Z', CHOC)
  + limb('M190 278Q178 284 178 288', CHOC, 22, 5) + limb('M224 278Q236 284 236 288', CHOC, 22, 5) + oval(176, 294, 15, TAN, 14, 5) + oval(238, 294, 15, TAN, 14, 5)
  + line('M170 284V291M178 283V290M234 283V290M242 284V291', '#c08a5a', 3.5)
  + oval(158, 188, 19, CHOC, 19, 6) + oval(258, 188, 19, CHOC, 19, 6) + dot(156, 189, 11, TAN) + dot(260, 189, 11, TAN)
  + shape('M208 146L202 134L214 140L222 132L222 147C244 152 256 170 254 192C252 216 232 228 208 228C184 228 164 216 162 192C160 168 178 146 208 146Z', CHOC)
  + `<path d="M208 176C200 160 174 162 174 186C172 196 176 202 180 206C184 220 196 223 208 223C220 223 232 220 236 206C240 202 244 196 242 186C242 162 216 160 208 176Z" fill="${TAN}"/>`
  + lpEye(193, 186) + lpEye(223, 186) + dot(205, 200, 1.8, INK) + dot(211, 200, 1.8, INK) + line('M192 207Q208 220 224 207', INK, 4.500)
  + limb('M180 236Q170 254 188 256', CHOC, 17, 5) + limb('M236 236Q246 254 228 256', CHOC, 17, 5) + oval(195, 254, 10, TAN, 10, 5) + oval(221, 254, 10, TAN, 10, 5);

// LP on BP's lap: BP's arm goes round behind LP, and its hand comes back over LP's side.
const hugArm = limb('M240 182Q292 204 280 246', SAND, 38), hugHand = `<g transform="translate(262 254) scale(-.92 .92)">${paw(0, 0, 8)}</g>`;
const pair = bpBack + sole(92, 284) + sole(270, 286) + bpHead + hugArm + place(-8, 8, 1, lp) + hugHand + bpArm;

export const TOYS = {
  lp: { at: '-18 210 102 118', art: place(-94, 139, .6, lp) },
  bp: { at: '-18 184 104 146', art: place(-32, 194, .42, bp) },
  bplp: { at: '-18 184 112 146', art: place(-32, 194, .42, pair) },
};
