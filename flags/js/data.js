// Loads the flags and levels, and turns flags into pictures and colour families as they are needed.
import { W, H, families } from './match.js';

const once = fn => { let p; return () => p ??= fn().catch(e => { p = null; throw e; }); };
const json = file => async () => {
  const res = await fetch(new URL(`../data/${file}`, import.meta.url));
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return res.json();
};
/** [{ id, name, about, guesses, map, levels: [[answer, ...clues]] }] */
export const getPacks = once(json('levels.json'));

let art = null;
export const loadFlags = once(async () => { art = await json('flags.json')(); });

const urls = new Map(), pictures = new Map(), colours = new Map();
/** Address of a flag's picture. Call loadFlags() first. */
export function flagURL(id) {
  if (!urls.has(id)) urls.set(id, `data:image/svg+xml,${encodeURIComponent(art[id])}`);
  return urls.get(id);
}
/** A flag ready to draw: { img, map }, where map holds the colour family of every pixel. */
export async function getFlag(id) {
  if (!pictures.has(id)) {
    const img = new Image(640, 480);
    img.src = flagURL(id);
    await img.decode();
    pictures.set(id, img);
  }
  const img = pictures.get(id);
  if (!colours.has(id)) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    colours.set(id, families(ctx.getImageData(0, 0, W, H).data));
  }
  return { img, map: colours.get(id) };
}

// Found by tools/flags/build.cjs, which lists every pair with the same design.
const TWINS = [['ID', 'MC'], ['RO', 'TD']];
export const areTwins = (a, b) => TWINS.some(t => t.includes(a) && t.includes(b));
