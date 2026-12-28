// The pens everything in the arcade is drawn with: each gives a piece of SVG text.
export const INK = '#35161f';
export const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
export const dark = c => mix(c, '#2a0b20', .24), light = c => mix(c, '#ffffff', .34);
export const line = (d, colour, w = 4) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
export const blob = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
export const dot = (x, y, r, fill, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${fill}"/>`;
/** An arm or leg: a thick line with an outline round it. */
export const limb = (d, colour, w) => line(d, INK, w + 8) + line(d, colour, w);
/** An outlined circle or oval. */
export const oval = (x, y, rx, fill, ry = rx, w = 4) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
/** The same thing again on the other side of the character. */
export const flip = svg => `<g transform="matrix(-1 0 0 1 240 0)">${svg}</g>`;
export const both = svg => svg + flip(svg);
export const star = (x, y, r, fill, w = 4) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .48 : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('L')}Z" fill="${fill}" stroke="${w ? INK : 'none'}" stroke-width="${w}" stroke-linejoin="round"/>`;
export const heart = (x, y, r, fill, w = 4) => `<path d="M${x} ${y + r}C${x - r * 1.7} ${y - r * .1} ${x - r * .9} ${y - r * 1.2} ${x} ${y - r * .4}C${x + r * .9} ${y - r * 1.2} ${x + r * 1.7} ${y - r * .1} ${x} ${y + r}Z" fill="${fill}" stroke="${w ? INK : 'none'}" stroke-width="${w}" stroke-linejoin="round"/>`;
