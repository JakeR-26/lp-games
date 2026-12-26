import test from 'node:test';
import assert from 'node:assert/strict';
import { COLOURS } from '../flow/js/palette.js';

const linear = hex => [1, 3, 5].map(i => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const oklab = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
// Machado et al. 2009, full severity, applied in linear RGB.
const VISION = {
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
};
const see = (rgb, m) => [0, 3, 6].map(i => Math.min(1, Math.max(0, m[i] * rgb[0] + m[i + 1] * rgb[1] + m[i + 2] * rgb[2])));

function closest(colours, matrix) {
  const labs = colours.map(c => oklab(see(linear(c.hex), matrix)));
  let best = { d: Infinity };
  labs.forEach((a, i) => labs.slice(0, i).forEach((b, j) => {
    const d = Math.hypot(...a.map((v, k) => v - b[k]));
    if (d < best.d) best = { d, pair: `${colours[j].name}/${colours[i].name}` };
  }));
  return best;
}

test('at least 18 colours, each with its own name and letter', () => {
  assert.ok(COLOURS.length >= 18);
  for (const key of ['hex', 'name', 'letter']) assert.equal(new Set(COLOURS.map(c => c[key])).size, COLOURS.length, key);
  for (const c of COLOURS) { assert.match(c.hex, /^#[0-9a-f]{6}$/); assert.match(c.letter, /^[A-Z]$/); }
});

for (const [vision, first8, all] of [['normal', 0.2, 0.14], ['protan', 0.1, 0.065], ['deutan', 0.1, 0.065]]) {
  test(`colours stay apart: ${vision}`, () => {
    for (const [set, min] of [[COLOURS.slice(0, 8), first8], [COLOURS, all]]) {
      const { d, pair } = closest(set, VISION[vision]);
      assert.ok(d >= min, `${pair} only ${d.toFixed(3)} apart, want ${min}`);
    }
  });
}

test('every colour shows up on the navy board (3:1)', () => {
  const lum = hex => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const board = lum('#0e1430');
  for (const c of COLOURS) assert.ok((lum(c.hex) + 0.05) / (board + 0.05) >= 3, c.name);
});
