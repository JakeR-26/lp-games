// Which parts of two flags match: the same family of colour in the same place. No DOM here.
// Every flag is compared at the same small size, one byte per pixel, holding the number of its colour family.
export const W = 480, H = 360;

const NONE = 0, WHITE = 1, BLACK = 2, GREY = 3, RED = 4, ORANGE = 5, YELLOW = 6, GREEN = 7, LIGHT_BLUE = 8, BLUE = 9;

const linear = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };

/** Colour family of one colour. Shades count as the same, except that light blue and dark blue are different. */
export function familyOf(r, g, b) {
  // OKLab: numbers that follow how different colours look, unlike red, green and blue.
  const R = linear(r), G = linear(g), B = linear(b);
  const l = Math.cbrt(.4122214708 * R + .5363325363 * G + .0514459945 * B);
  const m = Math.cbrt(.2119034982 * R + .6806995451 * G + .1073969566 * B);
  const s = Math.cbrt(.0883024619 * R + .2817188376 * G + .6299787005 * B);
  const light = .2104542553 * l + .793617785 * m - .0040720468 * s;
  const x = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const y = .0259040371 * l + .7827717662 * m - .808675766 * s;
  if (light < .2) return BLACK;
  if (Math.hypot(x, y) < .045) return light > .85 ? WHITE : light < .35 ? BLACK : GREY;
  const hue = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  if (hue < 33 || hue >= 330) return RED;
  if (hue < 70) return ORANGE;
  if (hue < 118) return YELLOW;
  if (hue < 195) return GREEN;
  return light >= .6 ? LIGHT_BLUE : BLUE;
}

/** Turns the pixels of a flag (red, green, blue, alpha) into colour families. */
export function families(rgba) {
  const out = new Uint8Array(rgba.length / 4), known = new Map();
  let last = -1, family = NONE;
  for (let i = 0, j = 0; j < rgba.length; i++, j += 4) {
    if (rgba[j + 3] < 128) continue;
    const key = rgba[j] << 16 | rgba[j + 1] << 8 | rgba[j + 2];
    if (key !== last) {        // flags are mostly long runs of one colour
      last = key;
      family = known.get(key);
      if (family === undefined) known.set(key, family = familyOf(rgba[j], rgba[j + 1], rgba[j + 2]));
    }
    out[i] = family;
  }
  return out;
}

// Keeps the pixels whose whole 3 by 3 neighbourhood is set (all) or has anything set (any).
function spread(src, w, h, all) {
  const pass = (from, step, count, stride, lines) => {
    const to = new Uint8Array(from.length);
    for (let line = 0; line < lines; line++) {
      for (let k = 0, i = line * stride; k < count; k++, i += step) {
        const a = k ? from[i - step] : from[i], c = k < count - 1 ? from[i + step] : from[i];
        to[i] = all ? a & from[i] & c : a | from[i] | c;
      }
    }
    return to;
  };
  return pass(pass(src, 1, w, w, h), w, h, 1, w);
}

/** 1 for every pixel of the answer that the guess matches. Hairlines and specks, where edges and tiny details happen to agree, are left out. */
export function matchMask(guess, answer, w = W, h = H) {
  const same = new Uint8Array(answer.length);
  for (let i = 0; i < same.length; i++) if (answer[i] && answer[i] === guess[i]) same[i] = 1;
  let solid = same;
  for (const all of [true, true, false, false]) solid = spread(solid, w, h, all);      // drops anything under five pixels wide
  for (let i = 0; i < same.length; i++) solid[i] &= same[i];
  return solid;
}

/** Takes one pixel off the edges, so the blur between two colours never gives away the one still hidden. */
export const trim = mask => spread(mask, W, H, true);

/** How much of the answer's flag a mask covers, 0 to 1. */
export function share(mask, answer) {
  let on = 0, all = 0;
  for (let i = 0; i < mask.length; i++) { on += mask[i]; if (answer[i]) all++; }
  return all ? on / all : 0;
}

/** Two countries with the same design, such as Indonesia and Monaco. A guess of the other one is not held against you. */
export const isTwin = (guess, answer) => {
  let differ = 0;
  for (let i = 0; i < guess.length; i++) if (guess[i] !== answer[i]) differ++;
  return differ < guess.length * .012;
};

export function join(masks) {
  const out = new Uint8Array(W * H);
  for (const m of masks) for (let i = 0; i < out.length; i++) out[i] |= m[i];
  return out;
}
