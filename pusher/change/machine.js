// The change machine's picture, as SVG text, and the places on it that things move to and from. No DOM.
import { person } from '../arcade/person.js';
import { INK, star } from '../arcade/ink.js';

export const W = 400, H = 712;
export const SLOT = { y: 330 };                                                   // the mouth the note goes into: it vanishes above this line
export const NOTE = { w: 208, h: 108, x: 96, y: 592 };
export const TRAY = { left: 74, right: 326, top: 402, mouth: 398, floor: 505 };   // the hollow the coins drop into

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
const arrow = (x, k) => `<path class="ch-arrow" style="animation-delay:${-k * .25}s" d="M${x - 9} ${372 - k * 13}L${x} ${363 - k * 13}L${x + 9} ${372 - k * 13}" fill="none" stroke="#7dffb0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;

/** A little sign: which way round the note goes. */
const END_ON = x => `<rect x="${x - 10}" y="303" width="20" height="36" rx="3" fill="#9fe6d3" stroke="${INK}" stroke-width="3"/><g transform="translate(${x} 330) rotate(-90)">${words(0, 5, 12, '#0d6f66', '\u00a35')}</g><circle cx="${x}" cy="312" r="5" fill="#fff5d6" stroke="#0d6f66" stroke-width="1.500"/>`;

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
${box(62, 290, 276, 98, 12, '#0d3f80')}
<g fill="#dfe3f0" stroke="${INK}" stroke-width="2">${[[73, 301], [327, 301], [73, 377], [327, 377]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4"/>`).join('')}</g>
${box(126, 299, 148, 41, 10, 'url(#ch-steel)')}${box(138, 316, 124, 15, 5, '#0a0612', '')}
${END_ON(96)}${END_ON(304)}
<rect class="ch-slit" x="138" y="316" width="124" height="15" rx="5" fill="#46f08c"/>
${words(200, 312.5, 11, '#35425f', '\u00a35 NOTES', 'letter-spacing="1.500"')}
${[116, 284].map(x => arrow(x, 0) + arrow(x, 1)).join('')}${words(200, 369, 19, '#fff', 'IN HERE')}
${box(62, 398, 276, 134, 14, 'url(#ch-deep)')}<path d="M68 412Q68 404 78 404H322Q332 404 332 412V424Q200 446 68 424Z" fill="#000" opacity=".45"/>
<path d="M140 400H260L250 414H150Z" fill="url(#ch-steel)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
</svg>`;

/** The lip of the tray, in front of the coins. */
export const FRONT = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
<path d="M48 508Q200 526 352 508L346 548Q200 562 54 548Z" fill="url(#ch-steel)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M60 517Q200 533 340 517" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/>
${words(200, 546, 15, '#35425f', '2ps')}</svg>`;

/** Arcade money, with the player on it. Our own design: nothing like a real note but its colour. */
export const note = look => {
  const curl = (x, y, r) => Array.from({ length: 12 }, (_, i) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .38}" transform="rotate(${i * 15} ${x} ${y})"/>`).join('');
  return `<svg viewBox="0 0 208 108" aria-hidden="true"><defs><linearGradient id="ch-paper" x2="1" y2="1"><stop stop-color="#c9f4e4"/><stop offset=".5" stop-color="#7fd9c4"/><stop offset="1" stop-color="#b4ecf0"/></linearGradient><clipPath id="ch-oval"><ellipse cx="152" cy="54" rx="34" ry="39"/></clipPath></defs>
<rect x="2.500" y="2.500" width="203" height="103" rx="9" fill="url(#ch-paper)" stroke="${INK}" stroke-width="5"/><rect x="10" y="10" width="188" height="88" rx="5" fill="none" stroke="#1d8f82" stroke-width="2"/>
<g fill="none" stroke="#2aa595" stroke-width=".8" opacity=".6">${curl(58, 56, 42)}</g>
${words(56, 71, 48, '#fff', '\u00a35', 'stroke="#0d6f66" stroke-width="9" paint-order="stroke" stroke-linejoin="round"')}
${words(58, 24, 9.5, '#0d6f66', 'ARCADE MONEY', 'letter-spacing=".8"')}${words(58, 91, 9.5, '#0d6f66', 'FIVE POUNDS', 'letter-spacing=".8"')}
<ellipse cx="152" cy="54" rx="34" ry="39" fill="#fff5d6"/><g clip-path="url(#ch-oval)"><g transform="translate(110 14)">${person(look, 'head').replace('<svg', '<svg width="84" height="84"')}</g></g><ellipse cx="152" cy="54" rx="34" ry="39" fill="none" stroke="#0d6f66" stroke-width="3"/></svg>`;
};
