// The globe, drawn on a canvas. Drag to turn it. It only draws when something has changed.
import { h, reducedMotion } from '../../shared/ui.js';
import { CLOSEST, measure, thumbnail } from './map.js';
import { EARTH, between, facing, inSight, pieceOf, radiusFor, trace } from './sphere.js';

const TURN = 1.2;        // how far the country may be turned away from the middle, in radians
const GROW = 550;        // ms to move between two views

export function createGlobe(host, { world, id, look, top }) {
  const el = h('canvas', { class: 'ol-map ol-globe', role: 'img' });
  host.append(el);
  const ctx = el.getContext('2d'), home = measure(world, id);
  const across = Math.hypot(home.width, home.height);
  let width = 0, height = 0, dpr = 1, R = 0, lon = home.lon, lat = home.lat;
  let land = [], target = [], detail = 0, lens = null, frame = 0, moving = null;
  let col = null, zoom = 1;

  const space = () => [width, height - top];
  const sizeFor = l => radiusFor(home, l.globe, ...space());
  const closest = () => { const [w, h] = space(); return Math.max(1, CLOSEST * EARTH / Math.max(home.width / w, home.height / h) / sizeFor(look)); };
  // How far it may be turned: close up, the country stays within the picture.
  const furthest = () => Math.min(TURN, Math.asin(Math.min(1, 0.42 * Math.min(...space()) / R)));

  // Land is thinned to what can be seen at this size. borders decides whether there is any besides the country itself.
  function gather() {
    const km = 0.7 * EARTH / (sizeFor(look) * zoom);
    if (km === detail) return;
    detail = km;
    land = []; target = [];
    for (const other of world.ids) {
      const mine = other === id, { main, pieces } = world.place(other);
      if (!mine && !look.borders) continue;
      pieces.forEach((rings, i) => {
        if (mine && i >= main && !look.borders) return;
        const piece = pieceOf(rings, km);
        if (mine) target.push(piece); else if (piece.rings[0].length > 6) land.push(piece);
      });
    }
  }
  function setLens() {
    const px = Math.max(home.width, home.height) * sizeFor(look) * zoom / EARTH;
    lens = null;
    if (!look.borders || px >= 46) return;
    const [w, h] = space(), r = Math.min(w, h) * 0.17, size = r * 1.5;
    const { d, specks } = thumbnail(world, id, size, 0.35);
    lens = { r, size, specks, path: new Path2D(d) };
  }

  function colours() {
    const css = getComputedStyle(el), get = n => css.getPropertyValue(n).trim();
    col = { sea: get('--globe-sea'), rim: get('--globe-rim'), land: get('--land'), edge: get('--edge'), fill: get('--target'), line: get('--target-line'), grid: get('--globe-grid') };
  }
  function lines(side, cx, cy) {      // every 15 degrees, only on the near half
    ctx.beginPath();
    const { right: r, up: u, front: f } = side;
    const run = at => {
      let pen = false;
      for (let t = 0; t <= 72; t++) {
        const [lo, la] = at(t), c = Math.cos(la), x = c * Math.cos(lo), y = c * Math.sin(lo), z = Math.sin(la);
        if (x * f[0] + y * f[1] + z * f[2] < 0) { pen = false; continue; }
        const px = cx + (x * r[0] + y * r[1]) * R, py = cy - (x * u[0] + y * u[1] + z * u[2]) * R;
        if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        pen = true;
      }
    };
    for (let k = 0; k < 24; k++) run(t => [k * Math.PI / 12, (t / 36 - 1) * Math.PI / 2 * 0.89]);
    for (let k = -5; k <= 5; k++) run(t => [t * Math.PI / 36, k * Math.PI / 12]);
    ctx.stroke();
  }
  const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); };

  function draw() {
    frame = 0;
    if (!width || !height) return;
    const cx = width / 2, cy = (height + top) / 2, side = facing(lon, lat);
    const corner = Math.hypot(width, height + top) / 2, view = R > corner ? Math.asin(corner / R) : Math.PI / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineJoin = ctx.lineCap = 'round';
    circle(cx, cy, R);
    ctx.fillStyle = col.sea;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // The grid says how far north a place is, so it is left out where only the outline should help.
    if (look.borders) { ctx.strokeStyle = col.grid; ctx.lineWidth = 1; lines(side, cx, cy); }
    ctx.beginPath();
    for (const p of land) if (inSight(p, side, view)) trace(ctx, p, side, cx, cy, R);
    ctx.fillStyle = col.land; ctx.strokeStyle = col.edge; ctx.lineWidth = 0.8;
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    for (const p of target) if (inSight(p, side, view)) trace(ctx, p, side, cx, cy, R);
    // Scattered small islands get a heavier line in their own colour, or they would be lost.
    const px = across * R / EARTH, specks = px >= 46 && home.largest * R / EARTH < 9;
    ctx.fillStyle = col.fill; ctx.strokeStyle = px < 60 || specks ? col.fill : col.line; ctx.lineWidth = specks ? Math.min(5, px / 14) : 1.4;
    ctx.fill(); ctx.stroke();
    ctx.restore();
    if (R < corner) { circle(cx, cy, R); ctx.strokeStyle = col.rim; ctx.lineWidth = 2; ctx.stroke(); }
    if (lens) {
      const d = between(lon, lat, home.lon, home.lat), t = facing(home.lon, home.lat).front;
      const x = cx + (t[0] * side.right[0] + t[1] * side.right[1]) * R;
      const y = cy - (t[0] * side.up[0] + t[1] * side.up[1] + t[2] * side.up[2]) * R;
      ctx.strokeStyle = col.line; ctx.lineWidth = 2.5;
      if (d < Math.PI / 2) { circle(x, y, Math.max(12, across * R / EARTH / 2 + 7)); ctx.stroke(); }
      const lx = lens.r + 14, ly = height - lens.r - 14;
      circle(lx, ly, lens.r);
      ctx.fillStyle = '#d3eaeb'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.fill(); ctx.stroke();
      ctx.translate(lx - lens.size / 2, ly - lens.size / 2);
      ctx.fillStyle = col.fill; ctx.strokeStyle = lens.specks ? col.fill : col.line; ctx.lineWidth = lens.specks ? 3.5 : 1.2;
      ctx.fill(lens.path); ctx.stroke(lens.path);
    }
  }
  const later = () => { frame ||= requestAnimationFrame(draw); };

  // ---------- Turning ----------
  let grip = null;
  function down(e) {
    fingers.add(e.pointerId);
    if (grip) { grip = { id: null }; return; }     // a second finger: that is a pinch, so stop turning
    if (moving || e.button > 0) return;
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (grip?.id !== e.pointerId) return;
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
    grip.x = e.clientX; grip.y = e.clientY;
    const most = furthest();
    const turn = (lo, la) => {
      const now = between(lon, lat, home.lon, home.lat), then = between(lo, la, home.lon, home.lat);
      if (then > most && then >= now) return false;
      lon = lo; lat = la;
      return true;
    };
    const toLon = lon - dx / R / Math.max(0.25, Math.cos(lat * Math.PI / 180)) * 180 / Math.PI;
    const toLat = Math.max(-88, Math.min(88, lat + dy / R * 180 / Math.PI));
    // At the limit it slides along whichever way is still free.
    if (turn(toLon, toLat) || turn(toLon, lat) || turn(lon, toLat)) later();
  }
  const fingers = new Set();
  const up = e => { fingers.delete(e.pointerId); if (!fingers.size) grip = null; };
  const hold = e => { if (e.cancelable) e.preventDefault(); };     // no swipe-back starting from the globe
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('touchstart', hold, { passive: false });

  function settle() { cancelAnimationFrame(moving); moving = null; zoom = Math.min(zoom, closest()); R = sizeFor(look) * zoom; }
  return {
    el,
    resize(w, h) {
      width = w; height = h;
      dpr = Math.min(3, devicePixelRatio || 1);
      el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
      if (!col) colours();
      settle(); gather(); setLens(); draw();
    },
    /** Moves smoothly to another view of the same country, facing it again. */
    show(next) {
      look = next;
      zoom = 1;
      detail = 0;
      colours();
      gather();
      const from = { R, lon, lat }, to = sizeFor(look), start = performance.now();
      const go = now => {
        const t = reducedMotion() ? 1 : Math.min(1, Math.max(0, (now - start) / GROW)), s = t * t * (3 - 2 * t);
        R = from.R * (to / from.R) ** s;
        lon = from.lon + (home.lon - from.lon) * s;
        lat = from.lat + (home.lat - from.lat) * s;
        if (t < 1) moving = requestAnimationFrame(go); else { moving = null; setLens(); }
        draw();
      };
      cancelAnimationFrame(moving);
      lens = null;
      if (width) go(start);
    },
    /** Closer or further, never further than the look itself. The country stays where it is on the screen. */
    zoom(factor) {
      if (moving) return;
      const before = zoom;
      zoom = Math.max(1, Math.min(closest(), zoom * factor));
      R = sizeFor(look) * zoom;
      const off = between(lon, lat, home.lon, home.lat);
      const keep = Math.min(1, before / zoom, off ? furthest() / off : 1);
      lon = home.lon + (lon - home.lon) * keep;
      lat = home.lat + (lat - home.lat) * keep;
      setLens();
      later();
    },
    /** Fills in the detail for the new size. Left until the fingers lift, so the zoom itself stays smooth. */
    settle() { if (!moving) { gather(); later(); } },
    destroy() { cancelAnimationFrame(frame); cancelAnimationFrame(moving); el.remove(); },
  };
}
