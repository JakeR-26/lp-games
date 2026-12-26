// Works out where every shelf goes on the screen it is being played on. No DOM here, so the tests can try any size.
// All lengths are in slot widths (one slot holds one item), so a bigger slot means bigger goods.
export const ITEM_H = 1.25, WALL = .1, TOP = .09, LIP = .25, GAP_X = .1, GAP_Y = .08, PAD = .06;
export const CELL = 3 + 2 * WALL, CHUTE = 1.36;   // cabinet widths
const SPOT = 1.24;                                // a one-item shelf on a moving row, before sharing out the width
const ROOM = [.32, .72];                          // headroom above the goods, tight to roomy
const MAX_SLOT = 120;                             // px, so goods never look silly on a big screen
const NEAR = .93;                                 // a shape is only used when it keeps goods this close to their biggest, and fills the screen this well
const KEEP = .75;                                 // and is kept through small changes of size, such as a browser bar sliding away

export const shelfH = room => TOP + room + ITEM_H + LIP;
const heightOf = (rows, room) => rows * shelfH(room) + (rows - 1) * GAP_Y + 2 * PAD;

/** The same numbers every time for the same level, so a level always looks the same on the same screen. */
function dice(level) {
  let a = 2166136261;
  for (const s of level.shelves) for (const v of s.layers.flat()) for (const c of v ?? '.') a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return salt => {
    let t = Math.imul(a ^ (salt * 2654435761), 1597334677);
    t = Math.imul(t ^ (t >>> 15), 3812015801);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every way to stack `cells` cabinets, with rows left short on purpose now and then. */
function* shapes(cells) {
  for (let cols = 1; cols <= cells; cols++) {
    const least = Math.ceil(cells / cols);
    for (let rows = least; rows <= least + 2; rows++) if (rows <= cells && (rows === least || cells / (rows * cols) >= .75)) yield { cols, rows };
  }
}

/** How many cabinets each row holds. */
function rowCounts({ cols, rows }, cells, roll) {
  const counts = Array(rows).fill(cols), mid = (rows - 1) / 2, style = Math.floor(roll(1) * 6);
  const weight = i => [
    Math.abs(i - mid),      // diamond
    -Math.abs(i - mid),     // hourglass
    -i,                     // narrow at the top
    i,                      // narrow at the bottom
    i % 2,                  // zigzag
    roll(20 + i),           // anything
  ][style] + i * .001;
  const order = counts.map((_, i) => i).sort((a, b) => weight(b) - weight(a));
  for (let cut = rows * cols - cells, k = 0; cut; k++) if (counts[order[k % rows]] > 1) { counts[order[k % rows]]--; cut--; }
  return counts;
}

/** Places for every shelf in a W x H px space.
 *  Returns { slot, room, width, height, places: [{ x, row }], belts: [{ x, row, rows, width, show }], shape }.
 *  x and width are in slots, row counts from the top. Pass the last result as `last` so that small changes of size keep its shape. */
export function arrange(level, W, H, last) {
  const roll = dice(level), belts = level.belts || [], sides = belts.filter(b => b.down), across = belts.filter(b => !b.down);
  const boxes = [], chutes = [];
  level.shelves.forEach((s, i) => { if (!s.spot) (s.w === 1 ? chutes : boxes).push([i]); });
  // Dispensers are narrow, so two share the space of one cabinet.
  const tins = [];
  while (chutes.length) tins.push(chutes.splice(0, 2).flat());
  const cells = roll(2) < .3 ? [...tins, ...boxes] : [...boxes, ...tins];

  const options = [];
  for (const s of shapes(cells.length)) {
    const inner = s.cols * (CELL + GAP_X) - GAP_X, width = inner + sides.length * (CHUTE + GAP_X) + 2 * PAD, rows = s.rows + across.length;
    // A moving row always has at least one shelf out of sight, and none of them stretched too wide.
    if (sides.some(b => s.rows < 2 || s.rows >= b.shelves.length)) continue;
    if (across.some(b => (width - 2 * PAD) / (b.shelves.length - 1) > 2)) continue;
    const slot = Math.min(W / width, H / heightOf(rows, ROOM[0]), MAX_SLOT);
    options.push({ ...s, inner, width, total: rows, slot, fills: (slot * width / W) * Math.min(1, slot * heightOf(rows, ROOM[1]) / H) });
  }
  const best = Math.max(...options.map(o => o.slot));
  const near = options.filter(o => o.slot >= best * NEAR), fullest = Math.max(...near.map(o => o.fills));
  const good = near.filter(o => o.fills >= fullest * NEAR);
  const kept = last && options.find(o => o.cols === last.shape.cols && o.rows === last.shape.rows && o.slot >= best * KEEP);
  const shape = kept || good[Math.floor(roll(3) * good.length)];

  const { slot, total, width, inner } = shape, places = [];
  const room = Math.max(ROOM[0], Math.min(ROOM[1], (H / slot - heightOf(total, 0)) / total));
  const onLeft = sides.length && roll(4) < .5, onTop = across.length === 2 || (across.length === 1 && roll(5) < .5);
  const x0 = PAD + (onLeft ? CHUTE + GAP_X : 0), row0 = onTop ? 1 : 0;
  const lean = roll(6);
  let next = 0;
  rowCounts(shape, cells.length, roll).forEach((count, row) => {
    const spare = inner - (count * (CELL + GAP_X) - GAP_X), apart = lean < .35 && count > 1;
    const from = apart ? 0 : lean < .5 ? 0 : lean < .65 ? spare : spare / 2;
    for (let c = 0; c < count; c++) {
      const cell = cells[next++], x = x0 + from + c * (CELL + GAP_X + (apart ? spare / (count - 1) : 0));
      const tin = level.shelves[cell[0]].w === 1;
      cell.forEach((i, k) => { places[i] = { x: tin ? x + CELL * (k + .5) / cell.length - CHUTE / 2 : x, row: row0 + row }; });
    }
  });
  const strips = belts.map(b => (b.down
    ? { x: onLeft ? PAD : width - PAD - CHUTE, row: 0, rows: shape.rows, width: CHUTE, show: shape.rows }
    : { x: PAD, row: b === across[0] && onTop ? 0 : total - 1, rows: 1, width: width - 2 * PAD, show: Math.min(b.shelves.length - 1, Math.round((width - 2 * PAD) / SPOT)) }));
  return { slot, room, width, height: heightOf(total, room), places, belts: strips, shape };
}
