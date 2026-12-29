// The change machine's picture, as SVG text, and the places on it that things move to and from. No DOM.
import { INK, star } from '../arcade/ink.js';

export const W = 400, H = 712;
export const SLOT = { x: 200, y: 331, tall: 50 };                       // a slit, standing upright
export const POUND = { r: 40, y: 642, xs: [96, 200, 304] };              // the £1 coins waiting on the floor
export const POT = { rim: 436, floor: 536, top: 78, base: 60, mouth: 398 };   // its rim and floor, half its width at each, and where the coins drop from

const FONT = 'font-family="Arial Rounded MT Bold, Trebuchet MS, system-ui, sans-serif" font-weight="900" text-anchor="middle"';
const GOLD = '#ffd23f';
const box = (x, y, w, h, r, fill, more = `stroke="${INK}" stroke-width="5"`) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const words = (x, y, size, fill, text, more = '') => `<text x="${x}" y="${y}" ${FONT} font-size="${size}" fill="${fill}" ${more}>${text}</text>`;
/** Two strings of bulbs that take turns, along a line. */
const bulbs = list => ['a', 'b'].map((c, k) => `<g class="ch-bulb ${c}">${list.filter((_, i) => i % 2 === k).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.500" fill="#fff3c9" opacity=".3"/><circle cx="${x}" cy="${y}" r="4.200" fill="#fff6d5"/>`).join('')}</g>`).join('');
const row = (x0, x1, y, n) => Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / (n - 1), y]);

const coin = (x, y, r = 14) => `<ellipse cx="${x}" cy="${y + 3}" rx="${r}" ry="${r * .42}" fill="#8a4a12"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .42}" fill="#eda043"/><ellipse cx="${x}" cy="${y}" rx="${r * .74}" ry="${r * .29}" fill="none" stroke="#ffe3a0" stroke-width="1.600"/>`;
/** The hopper behind the glass, full of 2ps, the same scatter every time. */
const hopper = (() => {
  let out = '', n = 0;
  for (let r = 0; r < 7; r++) for (let x = 78 + r % 2 * 10; x < 326; x += 20) { n++; out += coin((x + Math.sin(n * 7.1) * 5).toFixed(1), (226 + r * 8 + Math.sin(n * 3.7) * 3 + Math.abs(x - 200) * .07).toFixed(1)); }
  return out;
})();
const arrow = (x, k, way) => `<path class="ch-arrow" style="animation-delay:${-k * .25}s" d="M${x + (k * 12 - 4) * way} 321l${9 * way} 10l${-9 * way} 10" fill="none" stroke="#7dffb0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;

export const BACK = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
<defs>
<linearGradient id="ch-body" x2="1"><stop stop-color="#0f63bd"/><stop offset=".12" stop-color="#2b8ff0"/><stop offset=".85" stop-color="#1c7ade"/><stop offset="1" stop-color="#0c4f9c"/></linearGradient>
<linearGradient id="ch-sign" x2="0" y2="1"><stop stop-color="#f0436a"/><stop offset="1" stop-color="#b80f45"/></linearGradient>
<linearGradient id="ch-steel" x2="0" y2="1"><stop stop-color="#fbfcff"/><stop offset=".45" stop-color="#b3bad0"/><stop offset=".6" stop-color="#dfe3f0"/><stop offset="1" stop-color="#7d86a3"/></linearGradient>
<linearGradient id="ch-deep" x2="0" y2="1"><stop stop-color="#0b0716"/><stop offset="1" stop-color="#2c2140"/></linearGradient>
<clipPath id="ch-glass"><rect x="62" y="192" width="276" height="88" rx="12"/></clipPath>
</defs>
<path d="M-3000 556H3400V3000H-3000Z" fill="#4a1488"/><path d="M-3000 556H3400V564H-3000Z" fill="#2a0a52"/>
<ellipse cx="200" cy="574" rx="196" ry="15" fill="#1c0638" opacity=".5"/>
<path d="M36 72H364V568H36Z" fill="url(#ch-body)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M46 80V560" stroke="#8cc8ff" stroke-width="4" opacity=".7"/>
<path d="M22 24Q200 -14 378 24V96H22Z" fill="url(#ch-sign)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M34 33Q200 -2 366 33V85H34Z" fill="none" stroke="${GOLD}" stroke-width="3"/>
${words(200, 73, 52, '#ffe14d', 'CHANGE', `textLength="250" lengthAdjust="spacingAndGlyphs" stroke="${INK}" stroke-width="10" paint-order="stroke" stroke-linejoin="round"`)}
${star(54, 60, 13, GOLD, 3)}${star(346, 60, 13, GOLD, 3)}
${box(24, 94, 352, 20, 6, GOLD)}${bulbs(row(38, 362, 104, 15))}
${box(62, 124, 276, 58, 10, '#160a12')}${box(69, 131, 262, 44, 6, '#2a0f12', '')}
<text class="ch-top" x="200" y="146" ${FONT} font-size="12.500" letter-spacing="1.500" fill="#ff9c5a"></text><text class="ch-big" x="200" y="171" ${FONT} font-size="25" fill="#ffd25e"></text>
<g clip-path="url(#ch-glass)">${box(62, 192, 276, 88, 12, '#123a78', '')}<path d="M62 192H338V214H62Z" fill="#0b2350"/><g class="ch-hopper">${hopper}</g>
<path d="M92 186L62 262V290L112 186ZM132 186L88 290H106L146 186Z" fill="#fff" opacity=".16"/></g>
${box(62, 192, 276, 88, 12, 'none')}
${box(62, 290, 276, 82, 12, '#0d3f80')}
<g fill="#dfe3f0" stroke="${INK}" stroke-width="2">${[[73, 301], [327, 301], [73, 361], [327, 361]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4"/>`).join('')}</g>
${[108, 292].map(x => words(x, 343, 34, '#ffe14d', '\u00a31', `stroke="${INK}" stroke-width="7" paint-order="stroke" stroke-linejoin="round"`)).join('')}
${[0, 1].map(k => arrow(142, k, 1) + arrow(258, k, -1)).join('')}
<circle class="ch-ring" cx="200" cy="331" r="36" fill="#46f08c"/><circle cx="200" cy="331" r="31" fill="url(#ch-steel)" stroke="${INK}" stroke-width="4"/>${box(195, 306, 10, 50, 5, '#0a0612', '')}
${box(62, 382, 276, 166, 14, 'url(#ch-deep)')}<path d="M65 520H335V534Q335 545 324 545H76Q65 545 65 534Z" fill="#4a3d68"/><ellipse cx="200" cy="537" rx="82" ry="7" fill="#000" opacity=".45"/>
<path d="M150 384H250L242 400H158Z" fill="url(#ch-steel)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M122 436L140 532Q200 548 260 532L278 436Z" fill="#ffb3dc" opacity=".2"/><ellipse cx="200" cy="436" rx="78" ry="11" fill="#1a0f2c" stroke="#ff8ac6" stroke-width="5"/>
</svg>`;

/** The front of the pot: see-through, so the coins show as it fills. */
export const FRONT = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
<path d="M122 436A78 11 0 0 0 278 436L260 532Q200 549 140 532Z" fill="#ff7dbd" opacity=".14"/>
<path d="M122 436L140 532Q200 549 260 532L278 436" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M119 436A81 13 0 0 0 281 436" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M119 436A81 13 0 0 0 281 436" fill="none" stroke="#ff8ac6" stroke-width="7" stroke-linecap="round"/>
<path d="M136 462L146 520" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/><path d="M149 466L153 490" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/>
<g class="ch-tag">${box(158, 505, 84, 27, 9, '#fffaf2', `stroke="${INK}" stroke-width="4"`)}<text class="ch-held" x="200" y="524.500" ${FONT} font-size="16" fill="#c81a72"></text></g></svg>`;

/** A pretend £1: our own design, with the twelve sides and the two metals. */
export const pound = (() => {
  const sides = r => Array.from({ length: 12 }, (_, i) => { const a = (i + .5) * Math.PI / 6; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; }).join('L');
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M${sides(47)}Z" fill="#f2bb35" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M${sides(41)}Z" fill="none" stroke="#fff0b0" stroke-width="2.500"/>
<circle cx="50" cy="50" r="30" fill="#dfe3ee" stroke="#a9781a" stroke-width="2.500"/><path d="M28 40A25 25 0 0 1 50 25" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>${words(50, 62, 33, '#4a5470', '\u00a31')}</svg>`;
})();
