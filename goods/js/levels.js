// Loads levels on demand, 100 at a time. Works in the browser and, for decodeLevel, in Node too.
//
// On disk a level is "t,cols,rows,shelf,shelf,..." and a shelf is x y lock w items, one character each:
//   x in sixths of a cell and y in whole cells (base 36), lock 0-z (base 36), w 3 or 1, then one letter per slot, front first.
//   A-Z and a-f are positions in CODES, "." is an empty slot.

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
  const [t, cols, rows, ...parts] = text.split(',');
  const shelves = parts.map(p => {
    const w = +p[3], lock = parseInt(p[2], 36), layers = [];
    for (let i = 4; i < p.length; i += w) layers.push([...p.slice(i, i + w)].map(itemOf));
    const s = { x: parseInt(p[0], 36) / 6, y: parseInt(p[1], 36), w, layers };
    if (lock) s.lock = lock;
    return s;
  });
  return { t: +t, cols: +cols, rows: +rows, shelves };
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
