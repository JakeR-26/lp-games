// Loads levels on demand, 100 at a time. Works in the browser and, for decodeLevel, in Node too.
//
// On disk a level is "t,cols,rows,shelf,shelf,..." and a shelf is x y lock w items, one character each:
//   x in sixths of a cell and y in whole cells (base 36), lock 0-z (base 36), w 3 or 1, then one letter per slot, front first.
//   A-Z and a-f are positions in CODES, "." is an empty slot.
// After the items a shelf may have extras, each starting with a sign: +A key item, !5 door (seconds late, base 36),
//   * dark, ~03 parcels (slot numbers in base 36, counted from the front).
// A part starting with "=" is a moving row: =dxyns then its shelves in order (base 36 shelf numbers).
//   d is h or v (H or V runs backwards), x and y are its first cell, n the cells it shows, s half-seconds to pass one cell.

/** Saved levels refer to items by position here, so never reorder this list. */
export const CODES = [
  'cola-can', 'orange-juice', 'milk-carton', 'water-bottle', 'coffee-cup', 'tea-tin', 'honey-jar', 'jam-jar',
  'ketchup', 'cereal-box', 'crisps', 'chocolate-bar', 'biscuits', 'ice-cream', 'cupcake', 'doughnut',
  'apple', 'banana', 'strawberry', 'watermelon', 'pineapple', 'carrot', 'avocado', 'cheese',
  'bread', 'teddy-bear', 'rubber-duck', 'toy-car', 'gift-box', 'plant-pot', 'candle', 'soap-bottle',
];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef';
const itemOf = ch => (ch === '.' ? null : CODES[LETTERS.indexOf(ch)]);

export function decodeLevel(text) {
  const [t, cols, rows, ...all] = text.split(',');
  const parts = all.filter(p => p[0] !== '='), b36 = ch => parseInt(ch, 36);
  const shelves = parts.map(p => {
    const w = +p[3], lock = parseInt(p[2], 36), layers = [];
    const end = p.search(/[+!*~]/), goods = end < 0 ? p.length : end, extra = p.slice(goods);
    for (let i = 4; i < goods; i += w) layers.push([...p.slice(i, i + w)].map(itemOf));
    const s = { x: parseInt(p[0], 36) / 6, y: parseInt(p[1], 36), w, layers };
    if (lock) s.lock = lock;
    const key = /\+(.)/.exec(extra), door = /!(.)/.exec(extra), wraps = /~(\w+)/.exec(extra);
    if (key) s.key = itemOf(key[1]);
    if (door) s.door = { late: b36(door[1]) };
    if (extra.includes('*')) s.dark = true;
    if (wraps) s.wraps = [...wraps[1]].map(b36);
    return s;
  });
  const level = { t: +t, cols: +cols, rows: +rows, shelves };
  const belts = all.filter(p => p[0] === '=').map(p => ({
    down: p[1].toLowerCase() === 'v', back: p[1] < 'a', x: b36(p[2]), y: b36(p[3]), show: b36(p[4]), pace: b36(p[5]) / 2,
    shelves: [...p.slice(6)].map(b36),
  }));
  if (belts.length) level.belts = belts;
  return level;
}

const cache = new Map();
// Keep the promise, so two callers share one request. Forget failures, so a retry can work once back online.
function fetchJSON(name) {
  if (!cache.has(name)) {
    const p = fetch(new URL(`../levels/${name}.json`, import.meta.url)).then(r => {
      if (!r.ok) throw new Error(`Could not load levels (${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return cache.get(name);
}

export const levelCount = async () => (await fetchJSON('index')).count;

export async function getLevel(n) {
  const { count, chunk } = await fetchJSON('index');
  if (!Number.isInteger(n) || n < 1 || n > count) throw new RangeError(`No level ${n}`);
  const list = await fetchJSON(Math.ceil(n / chunk));
  return decodeLevel(list[(n - 1) % chunk]);
}

/** Every different item in a level, so its artwork can be loaded first. */
export const usesOf = level => [...new Set(level.shelves.flatMap(s => s.layers.flat()).filter(Boolean))];
