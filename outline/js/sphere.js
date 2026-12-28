// The sums behind the globe: land as points on a ball, seen from any side. No DOM, so it is tested in Node.
const rad = Math.PI / 180;
export const EARTH = 6371;

const onBall = (lon, lat) => { const c = Math.cos(lat * rad); return [c * Math.cos(lon * rad), c * Math.sin(lon * rad), Math.sin(lat * rad)]; };

/**
 * One piece of land ready to draw: { rings: [Float32Array of x, y, z...], x, y, z, reach }.
 * x, y, z is its middle and reach the angle from there to its furthest point. km: leave out detail smaller than this.
 */
export function pieceOf(rings, km) {
  const step = (km / EARTH) ** 2, out = [];
  for (const ring of rings) {
    const pts = [];
    let a = 9, b = 9, c = 9;
    for (let i = 0; i < ring.length; i += 2) {
      const [x, y, z] = onBall(ring[i], ring[i + 1]);
      if ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < step) continue;
      pts.push(x, y, z);
      a = x; b = y; c = z;
    }
    out.push(Float32Array.from(pts));
  }
  let x = 0, y = 0, z = 0, near = 1;
  const edge = out[0];
  for (let i = 0; i < edge.length; i += 3) { x += edge[i]; y += edge[i + 1]; z += edge[i + 2]; }
  const size = Math.hypot(x, y, z) || 1;
  x /= size; y /= size; z /= size;
  for (let i = 0; i < edge.length; i += 3) near = Math.min(near, edge[i] * x + edge[i + 1] * y + edge[i + 2] * z);
  return { rings: out, x, y, z, reach: Math.acos(Math.max(-1, near)) };
}

/** Looking straight at a place: which way is right, up and towards the viewer. */
export function facing(lon, lat) {
  const sl = Math.sin(lon * rad), cl = Math.cos(lon * rad), sp = Math.sin(lat * rad), cp = Math.cos(lat * rad);
  return { right: [-sl, cl, 0], up: [-sp * cl, -sp * sl, cp], front: [cp * cl, cp * sl, sp] };
}

/** Whether any of a piece can be in sight, when only the part of the ball within `view` radians of the middle is. */
export const inSight = (p, { front: f }, view) => Math.acos(Math.max(-1, Math.min(1, p.x * f[0] + p.y * f[1] + p.z * f[2]))) < p.reach + view;

/** Adds a piece to a canvas path. Points round the back are moved to the rim, so land is cut off cleanly there. */
export function trace(ctx, piece, { right: r, up: u, front: f }, cx, cy, R) {
  for (const p of piece.rings) {
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      let a = x * r[0] + y * r[1], b = x * u[0] + y * u[1] + z * u[2];
      if (x * f[0] + y * f[1] + z * f[2] < 0) { const s = 1 / (Math.hypot(a, b) || 1); a *= s; b *= s; }
      if (p.length === 3) { ctx.moveTo(cx + a * R, cy - b * R); ctx.lineTo(cx + a * R + 0.1, cy - b * R); }     // an island too small for a shape
      else if (i) ctx.lineTo(cx + a * R, cy - b * R); else ctx.moveTo(cx + a * R, cy - b * R);
    }
    ctx.closePath();
  }
}

/** Angle in radians between two places. */
export function between(lon1, lat1, lon2, lat2) {
  const a = onBall(lon1, lat1), b = onBall(lon2, lat2);
  return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
}

/** The globe's radius in pixels for one country. rule: see globe in levels.js. */
export function radiusFor({ width, height }, rule, w, h) {
  const short = Math.min(w, h), fit = Math.min(w / width, h / height) * rule.fill * EARTH;
  return Math.max(rule.min * short, Math.min(rule.max * short, fit));
}
