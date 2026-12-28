// Turns the map file into pictures. All of it is plain sums, with no DOM, so it is tested in Node.
// Every picture is a piece of the same ordinary flat world map (Mercator, as online maps use): north is always up and
// lines of latitude are always level. Only the globe looks at the world any other way.
const rad = Math.PI / 180, Q = 1e5, EARTH = 6371;
const WIDEST = 230;            // degrees of longitude, the most a picture may show from side to side
const TOP_LAT = 84.5;          // the map stops here, as flat maps do: the pole itself would be endlessly far up
const FARTHEST = 3500;         // km from the centre to the nearest edge, when zooming out to find other countries

/** Unpacks the map file. Lines are only unpacked when a picture needs them. */
export function openWorld({ places, lines }) {
  const ready = [];
  const line = i => ready[i] ??= (() => {
    const src = lines[i], out = new Float64Array(src.length);
    let x = 0, y = 0;
    for (let k = 0; k < src.length; k += 2) { out[k] = (x += src[k]) / Q; out[k + 1] = (y += src[k + 1]) / Q; }
    return out;
  })();
  /** Longitudes and latitudes round a ring, one after the other. */
  const ring = refs => {
    const out = [];
    for (const ref of refs) {
      const pts = line(ref < 0 ? ~ref : ref), n = pts.length / 2;
      for (let k = out.length ? 1 : 0; k < n; k++) { const i = (ref < 0 ? n - 1 - k : k) * 2; out.push(pts[i], pts[i + 1]); }
    }
    return out;
  };
  const cache = new Map();
  /** { main, pieces: [[ring, ...holes]] }: the first `main` pieces make up the outline, the rest are far-off parts. */
  const place = id => {
    if (!cache.has(id)) cache.set(id, { main: places[id][0], pieces: places[id][1].map(p => p.map(ring)) });
    return cache.get(id);
  };
  return { ids: Object.keys(places), place };
}

// The flat map, in km that are true at lat0.
function flatMap(lon0, lat0) {
  const k = EARTH * Math.cos(lat0 * rad);
  return (lon, lat) => {
    const l = Math.max(-TOP_LAT, Math.min(TOP_LAT, lat)) * rad;
    return [k * (lon - lon0) * rad, -k * Math.log(Math.tan(Math.PI / 4 + l / 2))];
  };
}
// Straight on, as the globe shows it: only used for how big a country is there.
function straightOn(lon0, lat0) {
  const s0 = Math.sin(lat0 * rad), c0 = Math.cos(lat0 * rad);
  return (lon, lat) => {
    const l = (lon - lon0) * rad, s = Math.sin(lat * rad), c = Math.cos(lat * rad);
    const cosFar = s0 * s + c0 * c * Math.cos(l), k = Math.sqrt(2 / Math.max(1e-9, 1 + cosFar)) * EARTH;
    return [k * c * Math.sin(l), -k * (c0 * s - s0 * c * Math.cos(l))];
  };
}
const boxOf = rings => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    if (r[i] < b[0]) b[0] = r[i]; if (r[i] > b[2]) b[2] = r[i];
    if (r[i + 1] < b[1]) b[1] = r[i + 1]; if (r[i + 1] > b[3]) b[3] = r[i + 1];
  }
  return b;
};
const projectRing = (ring, project, shift = 0) => {
  const out = new Array(ring.length);
  for (let i = 0; i < ring.length; i += 2) {
    const p = project(ring[i] + shift, ring[i + 1]);
    out[i] = p[0]; out[i + 1] = p[1];
  }
  return out;
};
// step: detail smaller than this many pixels is dropped. dots: keep a mark for islands that shrink to a point.
const toPath = (rings, view, step = 0.35, dots = true) => {
  let d = '';
  for (const r of rings) {
    let px = NaN, py = NaN, bit = '';
    for (let i = 0; i < r.length; i += 2) {
      const x = (r[i] - view.x) * view.scale + view.w / 2, y = (r[i + 1] - view.y) * view.scale + view.h / 2;
      if (Math.abs(x - px) < step && Math.abs(y - py) < step) continue;   // nothing smaller than a third of a pixel
      bit += `${bit ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      px = x; py = y;
    }
    if (bit.includes('L')) d += `${bit}Z`;
    else if (dots) d += `${bit}h.1`;
  }
  return d;
};

// Antarctica goes all the way round, so on a flat map it is cut at the date line and closed off along the bottom.
function unrolled(ring) {
  for (let i = 0; i < ring.length; i += 2) {
    const next = (i + 2) % ring.length;
    if (Math.abs(ring[i] - ring[next]) < 180) continue;
    const line = [...ring.slice(next), ...ring.slice(0, next)];
    return [...line, line.at(-2), -89, line[0], -89];
  }
  return ring;
}

function centred(world, id, projection) {
  const { main, pieces } = world.place(id);
  const outline = pieces.slice(0, main);
  const b = boxOf(outline.map(p => p[0]));
  const lon = (b[0] + b[2]) / 2, lat = (b[1] + b[3]) / 2, project = projection(lon, lat);
  const rings = outline.map(p => p.map(r => projectRing(r, project)));
  const box = boxOf(rings.map(p => p[0]));
  return { lon, lat, project, rings, box, x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, width: box[2] - box[0], height: box[3] - box[1] };
}
const biggest = (c, scale) => Math.max(...c.rings.map(p => { const b = boxOf([p[0]]); return Math.min(b[2] - b[0], b[3] - b[1]) * scale; }));

export const CLOSEST = 1.6;     // zooming in stops when the country is this many times the space it is in

// Everything laid out flat around one country. Kept for the last one, so zooming only has to scale it.
let last = {};
function layOut(world, id) {
  if (last.world === world && last.id === id) return last;
  const c = centred(world, id, flatMap);
  last = { world, id, c, near: null, around() {
    if (this.near) return this.near;
    this.near = [];
    for (const other of world.ids) {
      const mine = other === id, { main, pieces } = world.place(other);
      pieces.forEach((p, i) => {
        if (mine && i < main) return;
        const flat = other === '-antarctica' ? p.map(unrolled) : p, [west, , east] = boxOf([flat[0]]);
        // The world repeats to the left and right, so land across the date line shows on both sides of it.
        for (const shift of [-360, 0, 360]) {
          if (east + shift < c.lon - WIDEST / 2 || west + shift > c.lon + WIDEST / 2) continue;
          const rings = flat.map(r => projectRing(r, c.project, shift));
          this.near.push({ other, rings, mine, box: boxOf([rings[0]]) });
        }
      });
    }
    return this.near;
  } };
  return last;
}

/**
 * The picture for one country in a w by h space.
 * look: { borders, fill, others, across }, see levels.js. top: pixels at the top that buttons cover.
 * zoom: how much closer than the look itself, from 1 up to `closest` in the result.
 * Returns { land, target, specks, lens }: path data; specks when the islands are too small to see without a heavier
 * line; lens when the country is a dot on this map: a ring round it at cx, cy and a close-up d in a circle at x, y.
 */
export function drawCountry(world, id, look, w, h, top = 0, zoom = 1) {
  const flat = layOut(world, id), c = flat.c;
  const clear = h - top;
  let scale = Math.min(w * look.fill / c.width, clear * look.fill / c.height);
  // Never more than one world wide, unless the country would not fit.
  const least = Math.min(w / (WIDEST * rad * EARTH * Math.cos(c.lat * rad)), Math.min(w * 0.9 / c.width, clear * 0.9 / c.height));
  scale = Math.max(scale, least);
  const view = { x: c.x, y: c.y, scale, w, h: h + top };
  const size = Math.max(c.width / w, c.height / clear);

  let land = '', lens = null;
  const own = [...c.rings], near = look.borders ? flat.around() : [];
  if (look.borders) {
    // A country counts as seen once a corner of it is well inside the picture and it is big enough to notice.
    const inside = (r, s, m) => {
      const x = w / 2 / s - m / s, up = (h + top) / 2 / s - (top + m) / s, down = (h - top) / 2 / s - m / s;
      for (let i = 0; i < r.length; i += 2) if (Math.abs(r[i] - c.x) < x && r[i + 1] - c.y > -up && r[i + 1] - c.y < down) return true;
      return false;
    };
    if (look.across) view.scale = Math.max(least, Math.min(view.scale, Math.min(w, clear) / look.across));
    if (look.others) {
      const stop = Math.max(least, Math.min(w, clear) / 2 / FARTHEST);
      const enough = () => new Set(near.filter(n => !n.mine && n.other[0] !== '-' && Math.max(n.box[2] - n.box[0], n.box[3] - n.box[1]) * view.scale > 16 && inside(n.rings[0], view.scale, 24)).map(n => n.other)).size >= look.others;
      while (view.scale > stop && !enough()) view.scale = Math.max(stop, view.scale / 1.18);
    }
  }
  const closest = Math.max(1, CLOSEST / (size * view.scale));
  view.scale *= Math.max(1, Math.min(closest, zoom));
  if (look.borders) {
    const x = w / 2 / view.scale, y = (h + top) / 2 / view.scale;
    for (const n of near) {
      if (n.box[2] < c.x - x || n.box[0] > c.x + x || n.box[3] < c.y - y || n.box[1] > c.y + y) continue;
      if (n.mine) own.push(n.rings); else land += toPath(n.rings, view, 0.7, false);
    }
    if (Math.max(c.width, c.height) * view.scale < 46) {
      const r = Math.min(w, clear) * 0.19, close = r * 1.25 / Math.hypot(c.width, c.height);
      lens = { x: r + 14, y: h - r - 14, r, cx: w / 2, cy: (h + top) / 2, dot: Math.max(12, Math.hypot(c.width, c.height) * view.scale / 2 + 7),
        specks: biggest(c, close) < 6,
        d: toPath(c.rings.flat(), { x: c.x, y: c.y, scale: close, w: 2 * (r + 14), h: 2 * (h - r - 14) }) };
    }
  }
  return { land, target: toPath(own.flat(), view), specks: biggest(c, view.scale) < 9, lens, closest, share: size * view.scale };
}

/** Where the outline is and how big, in degrees and km. largest: the size of its biggest single piece. */
export function measure(world, id) {
  const c = centred(world, id, straightOn);
  return { lon: c.lon, lat: c.lat, width: c.width, height: c.height, largest: biggest(c, 1) };
}

/** A small picture of the outline alone, size by size, for the level list and the globe's close-up. */
export function thumbnail(world, id, size, step = 0.9) {
  const c = centred(world, id, flatMap);
  const scale = Math.min(size * 0.86 / c.width, size * 0.86 / c.height);
  return { d: toPath(c.rings.flat(), { x: c.x, y: c.y, scale, w: size, h: size }, step), specks: biggest(c, scale) < 5 };
}
