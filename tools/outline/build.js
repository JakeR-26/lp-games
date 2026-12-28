// Step 2 of the map: turns shapes.json into outline/world.json, the one map file the game loads.
// node tools/outline/build.js <folder with shapes.json>
// Borders that two countries share are stored once, so they still meet exactly after simplifying. Detail depends on
// the place: fine around small countries, which are seen close up, and coarse along big ones.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNTRIES } from '../../shared/countries.js';

const shapes = JSON.parse(readFileSync(join(process.argv[2], 'shapes.json'), 'utf8'));
const Q = 1e5, KM = 111.32, rad = Math.PI / 180;
const DETAIL = 0.0021;     // smallest detail kept, as a share of the size of the country being looked at
const FADE = 0.011;        // how quickly detail falls away with distance from it

// ---------- Which islands belong in the picture ----------
// The outline is the main body and what lies near it. JOIN is how big a gap may be, as a share of the size so far.
const JOIN = 0.22;
const ONLY = {             // [west, south, east, north] where that rule gives the wrong picture
  FR: [-6, 41, 10, 52], US: [-125.5, 24, -66, 50], ES: [-10, 35.9, 5, 44], PT: [-10, 36.5, -6, 43], NL: [3, 50.5, 8, 54],
  NO: [4, 57, 32, 72], EC: [-82, -6, -75, 2], CL: [-76.5, -56.5, -66, -17], KI: [171, -4, 178, 5], NZ: [166, -48, 179, -34], JP: [128, 30, 146.5, 46],
  MU: [57, -21, 58, -19], SC: [55, -5, 56.2, -4], PW: [134, 6.8, 135, 8.3], FM: [137, 1, 164, 11], GQ: [8, 0.8, 12, 4], ST: [6, -0.1, 8, 2],
  TT: [-62, 10, -60, 11.5], IN: [68, 6.5, 98, 36], RU: [19, 41, 191, 82.5], AU: [112, -44, 154, -10], ZA: [16, -35, 33, -22], BR: [-74.5, -34, -34, 6],
  CO: [-79.5, -5, -66, 13], CR: [-86.2, 8, -82, 12], YE: [41, 12, 55, 19], DK: [8, 54.5, 15.3, 58], FJ: [176.5, -19.5, 181.8, -16], VE: [-74, 0, -59, 12.3],
  MV: [72, -1, 74.5, 8], MH: [160, 4, 173, 15], TV: [175, -11, 180, -5], TO: [-176.5, -22, -173, -18], VU: [166, -21, 171, -13], SB: [155, -12, 168, -6],
  CV: [-26, 14, -22, 18], BS: [-80, 20, -72, 28], ID: [95, -11.5, 141.5, 6.5], PH: [116, 4, 127, 21.5], MY: [99, 0.5, 120, 7.5], AG: [-62, 16.9, -61.6, 17.8],
  KM: [43, -13, 45, -11], IT: [6, 36, 19, 48], GR: [19, 34, 30, 42], GB: [-9, 49.5, 2, 61.2], CA: [-142, 41, -52, 84], KN: [-63, 17, -62, 18], VC: [-61.6, 12.5, -61, 13.5],
};
const bounds = ring => ring.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [999, 999, -999, -999]);
const merge = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const span = b => Math.hypot((b[2] - b[0]) * Math.cos((b[1] + b[3]) / 2 * rad), b[3] - b[1]) * KM;
const gap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]) * Math.cos((a[1] + a[3]) / 2 * rad), Math.max(0, a[1] - b[3], b[1] - a[3])) * KM;
const areaKm = ring => Math.abs(ring.reduce((s, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return s + x * v - u * y; }, 0) / 2)
  * Math.cos(ring[0][1] * rad) * KM * KM;

function inPicture(id, boxes) {
  const only = ONLY[id];
  if (only) return boxes.map(b => b[0] >= only[0] && b[1] >= only[1] && b[2] <= only[2] && b[3] <= only[3]);
  const inside = boxes.map((_, i) => i === 0);
  let all = boxes[0];
  for (let grew = true; grew;) {
    grew = false;
    boxes.forEach((b, i) => { if (!inside[i] && gap(all, b) < JOIN * span(all)) { inside[i] = grew = true; all = merge(all, b); } });
  }
  return inside;
}

const targets = [], picture = {};
for (const { id } of COUNTRIES) {
  const boxes = shapes[id].map(p => bounds(p[0]));
  picture[id] = inPicture(id, boxes);
  const box = boxes.filter((_, i) => picture[id][i]).reduce(merge);
  targets.push({ id, box, size: span(box) });
}

function detailAt(x, y) {
  let best = Infinity;
  const c = Math.cos(y * rad);
  for (const { box: b, size } of targets) for (const shift of [0, 360, -360]) {
    const dx = Math.max(0, b[0] - x - shift, x + shift - b[2]) * c, dy = Math.max(0, b[1] - y, y - b[3]);
    best = Math.min(best, DETAIL * size + FADE * Math.hypot(dx, dy) * KM);
  }
  return best;
}

// ---------- Leave out specks ----------
const kept = {};
for (const [id, polys] of Object.entries(shapes)) {
  const size = targets.find(t => t.id === id)?.size, biggest = Math.sqrt(areaKm(polys[0][0]));
  kept[id] = polys.map((p, i) => ({ rings: p, main: !!picture[id]?.[i] })).filter(({ rings: [r], main }, i) => {
    const wide = Math.sqrt(areaKm(r));
    if (i === 0) return true;
    // Nations of small islands keep them all: the dots are the outline.
    if (main && biggest < 0.06 * size) return wide > 0.12 * biggest;
    return wide > 2.4 * detailAt(...r[0]);
  }).sort((a, b) => b.main - a.main);
}

// ---------- Shared borders ----------
const key = ([x, y]) => `${Math.round(x * Q)},${Math.round(y * Q)}`;
const rings = [];
for (const [id, polys] of Object.entries(kept)) for (const p of polys) {
  p.out = p.rings.map(r => {
    const pts = r.slice(0, -1).filter((q, i, all) => key(q) !== key(all[(i + 1) % all.length]));
    const ring = { id, pts, keys: pts.map(key) };
    rings.push(ring);
    return ring;
  });
}
const around = new Map(), joints = new Set();
for (const { keys: k } of rings) k.forEach((at, i) => {
  const pair = [k[(i + k.length - 1) % k.length], k[(i + 1) % k.length]].sort().join('|');
  if (around.has(at) && around.get(at) !== pair) joints.add(at);
  around.set(at, pair);
});

const arcs = [], seen = new Map();
function arc(pts, keys) {
  const there = keys.join(' '), back = [...keys].reverse().join(' ');
  if (seen.has(there)) return seen.get(there);
  if (seen.has(back)) return ~seen.get(back);
  seen.set(there, arcs.length);
  arcs.push(pts);
  return arcs.length - 1;
}
for (const ring of rings) {
  const { pts, keys } = ring, n = pts.length;
  let start = keys.findIndex(k => joints.has(k));
  if (start < 0) start = keys.indexOf([...keys].sort()[0]);
  ring.arcs = [];
  let from = start;
  for (let i = start + 1; i <= start + n; i++) if (joints.has(keys[i % n]) || i === start + n) {
    const slice = Array.from({ length: i - from + 1 }, (_, j) => (from + j) % n);
    ring.arcs.push(arc(slice.map(j => pts[j]), slice.map(j => keys[j])));
    from = i;
  }
}

// ---------- Simplify ----------
function simplify(pts) {
  const last = pts.length - 1, keep = new Uint8Array(last + 1), tol = pts.map(p => detailAt(...p));
  const flat = pts.map(([x, y]) => [x * Math.cos(pts[0][1] * rad) * KM, y * KM]);
  keep[0] = keep[last] = 1;
  const off = (i, a, b) => {
    const [px, py] = flat[i], [ax, ay] = flat[a], dx = flat[b][0] - ax, dy = flat[b][1] - ay, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };
  const todo = [];
  if (key(pts[0]) === key(pts[last]) && last > 3) {     // a closed line: hold on to its two far corners as well
    let far = 1, side = 0;
    for (let i = 1; i < last; i++) if (off(i, 0, 0) > off(far, 0, 0)) far = i;
    for (let i = 1; i < last; i++) if (i !== far && (!side || off(i, 0, far) > off(side, 0, far))) side = i;
    const [a, b] = [far, side].sort((p, q) => p - q);
    keep[a] = keep[b] = 1;
    todo.push([0, a], [a, b], [b, last]);
  } else todo.push([0, last]);
  while (todo.length) {
    const [a, b] = todo.pop();
    let worst = 1, at = 0;
    for (let i = a + 1; i < b; i++) { const w = off(i, a, b) / tol[i]; if (w > worst) { worst = w; at = i; } }
    if (at) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const lines = arcs.map(simplify);

// ---------- Write ----------
// Each line is its first point then the steps between points, in hundred-thousandths of a degree.
const packed = lines.map(pts => {
  let px = 0, py = 0;
  return pts.flatMap(([x, y]) => { const u = Math.round(x * Q), v = Math.round(y * Q), out = [u - px, v - py]; px = u; py = v; return out; });
});
const out = {
  // Per place: how many of its pieces make up the outline, then each piece as rings of line numbers (~n is backwards).
  places: Object.fromEntries(Object.entries(kept).map(([id, polys]) => [id, [polys.filter(p => p.main).length, polys.map(p => p.out.map(r => r.arcs))]])),
  lines: packed,
};
const text = JSON.stringify(out);
writeFileSync(new URL('../../outline/world.json', import.meta.url), text);
console.log(`${lines.length} lines, ${lines.reduce((n, l) => n + l.length, 0)} points, ${(text.length / 1024).toFixed(0)} KB`);
console.log(targets.map(t => `${t.id}:${out.places[t.id][0]}/${out.places[t.id][1].length}:${Math.round(t.size)}`).join(' '));
