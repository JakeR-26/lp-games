// Rigid-body physics for one kind of thing: thin round coins in a coin pusher. Nothing here knows about the page.
//
// Units: one coin radius (12.95 mm). x is right, y is away from the player, z is up. y = 0 is the edge coins are won over.
// A coin is a flat disc grown by half its thickness, so its rim is slightly rounded, as on a real 2p.
// Each step finds every touching pair, then solves velocities with friction (sequential impulses, soft contacts,
// last step's impulses as the first guess) so piles stay still and pushes travel through a whole row of coins.

export const HALF = 0.0784;            // half a 2p's thickness: 1.015 mm
export const MAX = 420;                // coins the machine can hold
export const STEP = 1 / 240;

/** The machine. Everything the picture needs to agree with the physics. */
export const M = {
  halfW: 7,          // the bed runs from -7 to 7
  gutterY: 3.2,      // in front of this there are no side walls, so coins can slip off the sides
  gutterW: 2.3,
  frontY: 3,         // the panel that won coins drop behind is this far out
  back: 14.5,        // where the back wall meets the moving shelf
  shelfZ: 0.95,      // height of the moving shelf
  near: 7.4, far: 10.6, period: 5.2,   // how far the shelf's front edge travels, and seconds for there and back
  lipZ: 1.6,         // the sloping board starts this high
  lean: 24 * Math.PI / 180,
  boardLen: 10,      // up the slope
  glass: 0.36,       // gap between the board and the glass over it
  glassFrom: 1.3,
  pegR: 0.16,
};
const sL = Math.sin(M.lean), cL = Math.cos(M.lean);
/** A place on the sloping board: across, and up the slope. */
export const onBoard = (s, off = 0) => ({ y: M.back + s * sL - off * cL, z: M.lipZ + s * cL + off * sL });
export const PEGS = [];
// Every gap is wider than a coin, along the walls too, so nothing can jam.
for (let row = 0; row < 3; row++) {
  for (let x = row % 2 ? -2.8 : -4.2; x < 4.5; x += 2.8) PEGS.push({ x, s: 2.6 + row * 2.3 });
}

const G = 520;                         // a touch under real gravity at this scale, so the eye can follow
const MU = 0.21, MU_BOARD = 0.16;
const BOUNCE = 0.32, BOUNCE_FROM = 7;
const RC = 1 - HALF;                   // radius of the flat part
const LENS = 0.965;                    // where two flat faces stop holding each other up
const IT = 1 / (0.25 + HALF * HALF / 3), IA = 2;   // inverse inertia across and along the axis; mass is 1
const TURNS = 5, MAXC = 8192;
const SLOP = 0.003;
// Soft contact numbers (a stiff, heavily damped spring that cannot overshoot).
const om = 2 * Math.PI * 130, a1 = 12 + STEP * om, a2 = STEP * om * a1, a3 = 1 / (1 + a2);
const BIAS = om / a1, MASS = a2 * a3, SOFT = a3, PUSH = 9;

const F = n => new Float64Array(n);
const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);   // Math.hypot is many times slower

/** A coin held in the slot, facing out from the board. */
export function dropPose(x, spin = 0) {
  const lim = M.halfW - 1.03, p = onBoard(M.boardLen - 1, M.glass / 2);
  const half = (Math.PI / 2 - M.lean) / 2, a = Math.sin(half), b = Math.cos(half), c = Math.sin(spin / 2), d = Math.cos(spin / 2);
  return { x: Math.max(-lim, Math.min(lim, x)), y: p.y, z: p.z, q: [a * d, -a * c, b * c, b * d] };
}

export function createWorld(random = Math.random) {
  const px = F(MAX), py = F(MAX), pz = F(MAX);
  const qx = F(MAX), qy = F(MAX), qz = F(MAX), qw = F(MAX);
  const nx = F(MAX), ny = F(MAX), nz = F(MAX);      // the way each coin faces
  const vel = F(MAX * 6);                            // velocity then spin, together because the solver lives in them
  const live = new Uint8Array(MAX);
  const order = new Int16Array(MAX);                 // live coins, front to back
  let count = 0;

  // Contacts, two copies so the last step's can seed this one's.
  const make = () => ({ n: 0, key: new Int32Array(MAXC), x: F(MAXC), y: F(MAXC), z: F(MAXC), jn: F(MAXC), fx: F(MAXC), fy: F(MAXC), fz: F(MAXC) });
  let cur = make(), old = make();
  const first = new Int32Array(MAX * 512);           // pair -> its first contact last step
  const cA = new Int16Array(MAXC), cB = new Int16Array(MAXC);
  // Three rows a contact (into it, and two across): direction, then arm and spin for each coin, then effective mass.
  const rows = F(MAXC * 48), sep = F(MAXC), belt = F(MAXC), mu = F(MAXC), j1 = F(MAXC), j2 = F(MAXC), vn0 = F(MAXC), top = F(MAXC);

  const w = {
    px, py, pz, qx, qy, qz, qw, nx, ny, nz, vel, live, order, M,
    get count() { return count; },
    time: 0, shelfY: 0, shelfV: 0, running: true,
    onWin: null, onLost: null, onHit: null,
    contacts: () => ({ n: cur.n, sep, a: cA, b: cB }),
    add, remove, step, dropAt, shelfAt, slotFree,
  };
  const s0 = shelfAt(0); w.shelfY = s0.y;

  function shelfAt(t) {
    const a = 2 * Math.PI * t / M.period, r = (M.far - M.near) / 2;
    return { y: (M.far + M.near) / 2 + r * Math.cos(a), v: -r * 2 * Math.PI / M.period * Math.sin(a) };
  }

  function face(i) {
    const x = qx[i], y = qy[i], z = qz[i], q = qw[i];
    nx[i] = 2 * (x * z + q * y); ny[i] = 2 * (y * z - q * x); nz[i] = 1 - 2 * (x * x + y * y);
  }

  function add(x, y, z, q = [0, 0, 0, 1]) {
    if (count >= MAX) return -1;
    let i = 0; while (live[i]) i++;
    px[i] = x; py[i] = y; pz[i] = z;
    [qx[i], qy[i], qz[i], qw[i]] = q;
    vel.fill(0, i * 6, i * 6 + 6);
    face(i);
    live[i] = 1; order[count++] = i;
    return i;
  }
  function remove(i) {
    live[i] = 0;
    let k = 0; while (order[k] !== i) k++;
    order.copyWithin(k, k + 1, count--);
  }

  /** Is there room at the top of the board for another coin at x? */
  function slotFree(x) {
    const p = onBoard(M.boardLen - 1);
    for (let k = 0; k < count; k++) {
      const i = order[k];
      if (Math.hypot(px[i] - x, py[i] - p.y, pz[i] - p.z) < 2.05) return false;
    }
    return count < MAX;
  }
  /** Put a coin in at the top, with a little random spin: no two drops are quite the same. */
  function dropAt(x) {
    const p = dropPose(x + (random() - .5) * .04, random() * Math.PI), i = add(p.x, p.y, p.z, p.q);
    if (i < 0) return i;
    const r = (random() - .5) * 6;
    vel[i * 6] = (random() - .5) * .8; vel[i * 6 + 1] = -4 * sL; vel[i * 6 + 2] = -4 * cL;
    vel[i * 6 + 3] = nx[i] * r; vel[i * 6 + 4] = ny[i] * r; vel[i * 6 + 5] = nz[i] * r;
    return i;
  }

  // ---- finding contacts ----
  let margin = 0;
  /** n pushes coin a. b is another coin, or -1 with id naming a part of the machine. */
  function hit(a, b, id, x, y, z, ax, ay, az, s, beltV, friction) {
    if (s > margin || cur.n >= MAXC) return;
    const c = cur.n++, key = a * 512 + id;
    cA[c] = a; cB[c] = b;
    cur.key[c] = key; cur.x[c] = x; cur.y[c] = y; cur.z[c] = z;
    sep[c] = s; belt[c] = beltV; mu[c] = friction; top[c] = 0;
    // Seed from the nearest contact this pair had last step.
    let jn = 0, fx = 0, fy = 0, fz = 0, best = .09, from = -1;
    for (let o = first[key]; o < old.n && old.key[o] === key; o++) {
      const dx = old.x[o] - x, dy = old.y[o] - y, dz = old.z[o] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; from = o; }
    }
    if (from >= 0) { jn = old.jn[from]; fx = old.fx[from]; fy = old.fy[from]; fz = old.fz[from]; old.x[from] = 1e9; }
    // Two directions across the contact.
    let ux, uy, uz;
    if (Math.abs(az) < .7) { const l = 1 / Math.sqrt(ax * ax + ay * ay); ux = ay * l; uy = -ax * l; uz = 0; }
    else { const l = 1 / Math.sqrt(ay * ay + az * az); ux = 0; uy = az * l; uz = -ay * l; }
    const tx = ay * uz - az * uy, ty = az * ux - ax * uz, tz = ax * uy - ay * ux;
    const r = c * 48;
    row(r, a, b, x, y, z, ax, ay, az);
    row(r + 16, a, b, x, y, z, ux, uy, uz);
    row(r + 32, a, b, x, y, z, tx, ty, tz);
    cur.jn[c] = jn; j1[c] = fx * ux + fy * uy + fz * uz; j2[c] = fx * tx + fy * ty + fz * tz;
    vn0[c] = relative(r, a, b) - ay * beltV;
  }
  function row(r, a, b, x, y, z, dx, dy, dz) {
    const R = rows;
    R[r] = dx; R[r + 1] = dy; R[r + 2] = dz;
    let k = 1 + arm(r + 3, a, x - px[a], y - py[a], z - pz[a], dx, dy, dz);
    if (b >= 0) k += 1 + arm(r + 9, b, x - px[b], y - py[b], z - pz[b], dx, dy, dz);
    R[r + 15] = 1 / k;
  }
  /** Arm x direction, then the spin a unit push gives. Returns how easily it turns. */
  function arm(r, i, rx, ry, rz, dx, dy, dz) {
    const R = rows, x = ry * dz - rz * dy, y = rz * dx - rx * dz, z = rx * dy - ry * dx;
    const d = x * nx[i] + y * ny[i] + z * nz[i], g = (IA - IT) * d;
    R[r] = x; R[r + 1] = y; R[r + 2] = z;
    R[r + 3] = IT * x + g * nx[i]; R[r + 4] = IT * y + g * ny[i]; R[r + 5] = IT * z + g * nz[i];
    return IT * (x * x + y * y + z * z) + g * d;
  }
  function relative(r, a, b) {
    const R = rows, V = vel; a *= 6;
    let v = R[r] * V[a] + R[r + 1] * V[a + 1] + R[r + 2] * V[a + 2] + R[r + 3] * V[a + 3] + R[r + 4] * V[a + 4] + R[r + 5] * V[a + 5];
    if (b >= 0) { b *= 6; v -= R[r] * V[b] + R[r + 1] * V[b + 1] + R[r + 2] * V[b + 2] + R[r + 9] * V[b + 3] + R[r + 10] * V[b + 4] + R[r + 11] * V[b + 5]; }
    return v;
  }
  function push(r, a, b, j) {
    const R = rows, V = vel, dx = R[r] * j, dy = R[r + 1] * j, dz = R[r + 2] * j; a *= 6;
    V[a] += dx; V[a + 1] += dy; V[a + 2] += dz;
    V[a + 3] += R[r + 6] * j; V[a + 4] += R[r + 7] * j; V[a + 5] += R[r + 8] * j;
    if (b < 0) return;
    b *= 6;
    V[b] -= dx; V[b + 1] -= dy; V[b + 2] -= dz;
    V[b + 3] -= R[r + 12] * j; V[b + 4] -= R[r + 13] * j; V[b + 5] -= R[r + 14] * j;
  }

  function coins(a, b) {
    const dx = px[a] - px[b], dy = py[a] - py[b], dz = pz[a] - pz[b];
    const dd = dx * dx + dy * dy + dz * dz;
    if (dd > 5.3) return;
    margin = .03 + STEP * len(vel[a * 6] - vel[b * 6], vel[a * 6 + 1] - vel[b * 6 + 1], vel[a * 6 + 2] - vel[b * 6 + 2]) + STEP * .5 * (Math.abs(vel[a * 6 + 3] - vel[b * 6 + 3]) + Math.abs(vel[a * 6 + 4] - vel[b * 6 + 4]));
    if (dd > (2 + margin) * (2 + margin)) return;
    const ax = nx[a], ay = ny[a], az = nz[a], bx = nx[b], by = ny[b], bz = nz[b];
    const dot = ax * bx + ay * by + az * bz, sB = dot < 0 ? -1 : 1;
    if (dot * sB > .9965) {
      // Nearly parallel: lying on each other, or side by side.
      let x = ax + sB * bx, y = ay + sB * by, z = az + sB * bz;
      const m = 1 / Math.sqrt(x * x + y * y + z * z);
      x *= m; y *= m; z *= m;
      let h = dx * x + dy * y + dz * z;
      if (h < 0) { x = -x; y = -y; z = -z; h = -h; }
      let ex = dx - h * x, ey = dy - h * y, ez = dz - h * z;
      const L = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (L > 1e-5) { ex /= L; ey /= L; ez /= L; } else { ex = z; ey = 0; ez = -x; const l = Math.hypot(ex, ez) || 1; ex /= l; ez /= l; }
      if (L - 2 > h - 2 * HALF) {
        const s = L - 2;
        hit(a, b, b, px[b] + ex * L / 2 + x * h / 2, py[b] + ey * L / 2 + y * h / 2, pz[b] + ez * L / 2 + z * h / 2, ex, ey, ez, s, 0, MU);
        return;
      }
      if (L >= 2 * LENS) return;
      const fx = y * ez - z * ey, fy = z * ex - x * ez, fz = x * ey - y * ex;
      const side = Math.sqrt(LENS * LENS - L * L / 4);
      const sa = ax * x + ay * y + az * z, sb = bx * x + by * y + bz * z;
      for (let k = 0; k < 4; k++) {
        const u = k === 0 ? L - LENS : k === 1 ? LENS : L / 2, v = k < 2 ? 0 : k === 2 ? side : -side;
        const x0 = px[b] + ex * u + fx * v, y0 = py[b] + ey * u + fy * v, z0 = pz[b] + ez * u + fz * v;
        // Height of a's lower face and b's upper face here.
        const ta = (ax * (px[a] - x0) + ay * (py[a] - y0) + az * (pz[a] - z0)) / sa - HALF;
        const tb = (bx * (px[b] - x0) + by * (py[b] - y0) + bz * (pz[b] - z0)) / sb + HALF;
        const t = (ta + tb) / 2;
        hit(a, b, b, x0 + x * t, y0 + y * t, z0 + z * t, x, y, z, ta - tb, 0, MU);
      }
      return;
    }
    // At an angle. A rim of one on the face of the other, if either fits; otherwise rim against rim.
    const sin = Math.sqrt(1 - dot * dot);
    let hb = dx * bx + dy * by + dz * bz, ha = -(dx * ax + dy * ay + dz * az);
    const kb = hb < 0 ? -1 : 1, ka = ha < 0 ? -1 : 1;
    // lowest rim point of a towards b's face
    let ux = -(kb * bx - kb * dot * ax) / sin, uy = -(kb * by - kb * dot * ay) / sin, uz = -(kb * bz - kb * dot * az) / sin;
    const p1x = px[a] + RC * ux, p1y = py[a] + RC * uy, p1z = pz[a] + RC * uz;
    hb = hb * kb - RC * sin;
    let ox = p1x - px[b] - hb * kb * bx, oy = p1y - py[b] - hb * kb * by, oz = p1z - pz[b] - hb * kb * bz;
    const in1 = ox * ox + oy * oy + oz * oz <= RC * RC;
    ux = -(ka * ax - ka * dot * bx) / sin; uy = -(ka * ay - ka * dot * by) / sin; uz = -(ka * az - ka * dot * bz) / sin;
    const p2x = px[b] + RC * ux, p2y = py[b] + RC * uy, p2z = pz[b] + RC * uz;
    ha = ha * ka - RC * sin;
    ox = p2x - px[a] - ha * ka * ax; oy = p2y - py[a] - ha * ka * ay; oz = p2z - pz[a] - ha * ka * az;
    const in2 = ox * ox + oy * oy + oz * oz <= RC * RC;
    let use = in1 && (!in2 || hb >= ha) ? 1 : in2 ? 2 : 0;
    if (!use) {
      let x = px[a], y = py[a], z = pz[a], X = 0, Y = 0, Z = 0;
      for (let k = 0; k < 9; k++) {
        let t = (x - px[b]) * bx + (y - py[b]) * by + (z - pz[b]) * bz;
        X = x - t * bx - px[b]; Y = y - t * by - py[b]; Z = z - t * bz - pz[b];
        let l = Math.sqrt(X * X + Y * Y + Z * Z); l = l > RC ? RC / l : 1;
        X = X * l + px[b]; Y = Y * l + py[b]; Z = Z * l + pz[b];
        t = (X - px[a]) * ax + (Y - py[a]) * ay + (Z - pz[a]) * az;
        x = X - t * ax - px[a]; y = Y - t * ay - py[a]; z = Z - t * az - pz[a];
        l = Math.sqrt(x * x + y * y + z * z); l = l > RC ? RC / l : 1;
        x = x * l + px[a]; y = y * l + py[a]; z = z * l + pz[a];
      }
      const ex = x - X, ey = y - Y, ez = z - Z, l = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (l > 2 * HALF + margin) return;
      if (l > .01) { hit(a, b, b, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, ex / l, ey / l, ez / l, l - 2 * HALF, 0, MU); return; }
      use = hb >= ha ? 1 : 2;   // the rims have crossed: back out the shorter way
    }
    if (use === 1) hit(a, b, b, p1x - kb * bx * HALF, p1y - kb * by * HALF, p1z - kb * bz * HALF, kb * bx, kb * by, kb * bz, hb - 2 * HALF, 0, MU);
    else hit(a, b, b, p2x - ka * ax * HALF, p2y - ka * ay * HALF, p2z - ka * az * HALF, -ka * ax, -ka * ay, -ka * az, ha - 2 * HALF, 0, MU);
  }

  /** Coin against a flat surface. inside(x, y, z) says whether a touching point is really on it. */
  function plane(a, id, ax, ay, az, off, inside, beltV = 0, friction = MU) {
    const h = px[a] * ax + py[a] * ay + pz[a] * az - off;
    if (h > 1 + margin || h < -1.2) return;
    const dot = nx[a] * ax + ny[a] * ay + nz[a] * az;
    let ux = dot * nx[a] - ax, uy = dot * ny[a] - ay, uz = dot * nz[a] - az, sin = Math.sqrt(ux * ux + uy * uy + uz * uz);
    if (h - RC * sin - HALF > margin) return;
    if (sin < .015) {   // flat: use fixed directions so the touching points do not wander
      if (Math.abs(az) > .5) { ux = 0; uy = 1; uz = 0; } else { ux = 0; uy = 0; uz = 1; }
      const d = ux * nx[a] + uy * ny[a] + uz * nz[a];
      ux -= d * nx[a]; uy -= d * ny[a]; uz -= d * nz[a];
      sin = Math.sqrt(ux * ux + uy * uy + uz * uz);
    }
    ux *= RC / sin; uy *= RC / sin; uz *= RC / sin;
    const tx = ny[a] * uz - nz[a] * uy, ty = nz[a] * ux - nx[a] * uz, tz = nx[a] * uy - ny[a] * ux;
    for (let k = 0; k < 4; k++) {
      const c = k === 0 ? 1 : k === 1 ? -1 : 0, s = k === 2 ? 1 : k === 3 ? -1 : 0;
      const x = px[a] + c * ux + s * tx, y = py[a] + c * uy + s * ty, z = pz[a] + c * uz + s * tz;
      const d = x * ax + y * ay + z * az - off;
      if (d - HALF < margin && inside(x, y, z)) hit(a, -1, id, x - ax * d, y - ay * d, z - az * d, ax, ay, az, d - HALF, beltV, friction);
    }
  }

  /** Coin against a straight edge through (X, Y, Z) along (lx, ly, lz); (ox, oy, oz) points out of the solid behind it. */
  function edge(a, id, X, Y, Z, lx, ly, lz, ox, oy, oz, from, to, beltV = 0) {
    const dx = px[a] - X, dy = py[a] - Y, dz = pz[a] - Z, along = dx * lx + dy * ly + dz * lz;
    if (along < from - 1.1 || along > to + 1.1) return;
    const ex = dx - along * lx, ey = dy - along * ly, ez = dz - along * lz;   // edge -> coin centre
    if (ex * ex + ey * ey + ez * ez > (1 + margin) * (1 + margin)) return;
    const no = nx[a] * ox + ny[a] * oy + nz[a] * oz, nl = nx[a] * lx + ny[a] * ly + nz[a] * lz;
    if (Math.abs(no) > .3 && Math.abs(nl) < .5) {
      // The edge runs across the coin's face: touch at both ends of the line it makes.
      const s = no < 0 ? -1 : 1, mx = nx[a] * s, my = ny[a] * s, mz = nz[a] * s, ml = nl * s;
      const gl = Math.sqrt(1 - ml * ml);
      const gx = (lx - ml * mx) / gl, gy = (ly - ml * my) / gl, gz = (lz - ml * mz) / gl;
      const cx = my * gz - mz * gy, cy = mz * gx - mx * gz, cz = mx * gy - my * gx;
      const off = ex * cx + ey * cy + ez * cz;
      if (Math.abs(off) < RC) {
        const half = Math.sqrt(RC * RC - off * off), mid = -(dx * gx + dy * gy + dz * gz);
        for (let k = -1; k <= 1; k += 2) {
          let t = (mid + k * half + (dx * gx + dy * gy + dz * gz)) / gl + along;
          t = Math.max(from, Math.min(to, t));
          const x = X + t * lx, y = Y + t * ly, z = Z + t * lz;
          const d = (px[a] - x) * mx + (py[a] - y) * my + (pz[a] - z) * mz;
          // Further through than the coin is thick means the coin is under the edge, not on it.
          if (d > -HALF) hit(a, -1, id, x, y, z, mx, my, mz, d - HALF, beltV, MU);
        }
        return;
      }
    }
    // Rim against the edge.
    let ux = no * nx[a] - ox, uy = no * ny[a] - oy, uz = no * nz[a] - oz;
    if (Math.abs(nl) > .5) { const d = nx[a] * ex + ny[a] * ey + nz[a] * ez; ux = d * nx[a] - ex; uy = d * ny[a] - ey; uz = d * nz[a] - ez; }
    const l = Math.sqrt(ux * ux + uy * uy + uz * uz);
    if (l < 1e-4) return;
    const x = px[a] + ux * RC / l, y = py[a] + uy * RC / l, z = pz[a] + uz * RC / l;
    const t = (x - X) * lx + (y - Y) * ly + (z - Z) * lz;
    if (t < from || t > to) return;
    const qx1 = X + t * lx, qy1 = Y + t * ly, qz1 = Z + t * lz;
    const rx = x - qx1, ry = y - qy1, rz = z - qz1, r = Math.sqrt(rx * rx + ry * ry + rz * rz);
    if (r < 1e-4 || rx * ox + ry * oy + rz * oz < 0) return;
    hit(a, -1, id, qx1, qy1, qz1, rx / r, ry / r, rz / r, r - HALF, beltV, MU);
  }

  const R2 = Math.SQRT1_2, W = M.halfW;
  const lipOff = -cL * M.back + sL * M.lipZ, glassOff = -(lipOff + M.glass);
  const slope = (y, z) => (y - M.back) * sL + (z - M.lipZ) * cL;
  const onBed = (x, y) => y > 0 && (y > M.gutterY || (x < W && x > -W));
  const onShelf = (x, y) => y > w.shelfY;
  const onFront = (x, y, z) => z < M.shelfZ && z > -.2;
  const onBack = (x, y, z) => z < M.lipZ;
  const onLipBoard = (x, y, z) => slope(y, z) > 0;
  const onGlass = (x, y, z) => slope(y, z) > M.glassFrom;
  const onWall = (x, y) => y > M.gutterY;
  const underFront = (x, y, z) => z < 0 && x < W && x > -W;
  const underSide = (x, y, z) => z < 0 && y > 0 && y < M.gutterY;
  const always = () => true;
  const onPanel = (x, y, z) => z < -2.2;
  let ticks = 0, jolt = false;

  function machine(a) {
    margin = .03 + STEP * (len(vel[a * 6], vel[a * 6 + 1], vel[a * 6 + 2]) + 2 + .7 * (Math.abs(vel[a * 6 + 3]) + Math.abs(vel[a * 6 + 4])));
    const x = px[a], y = py[a], z = pz[a], reach = 1 + margin;
    if (z < reach) {
      if (z > -.5) plane(a, 440, 0, 0, 1, 0, onBed);
      if (y < reach) {
        edge(a, 441, 0, 0, 0, 1, 0, 0, 0, -R2, R2, -W, W);
        if (z < 0) plane(a, 455, 0, 1, 0, -M.frontY, onPanel);
        if (z < .2) plane(a, 442, 0, -1, 0, 0, underFront);
      }
      if (y < M.gutterY + reach && Math.abs(x) > W - reach) {
        const s = x < 0 ? -1 : 1;
        edge(a, 443, s * W, 0, 0, 0, 1, 0, s * R2, 0, R2, 0, M.gutterY);
        if (z < .2 && y > -.5) plane(a, 444, s, 0, 0, W, underSide);
        plane(a, 445, -s, 0, 0, -(W + M.gutterW), always);
      }
    }
    if (y > w.shelfY - reach && z < M.shelfZ + reach) {
      if (z > M.shelfZ - .5) {
        plane(a, 446, 0, 0, 1, M.shelfZ, onShelf, w.shelfV);
        if (y < w.shelfY + reach) edge(a, 447, 0, w.shelfY, M.shelfZ, 1, 0, 0, 0, -R2, R2, -W, W, w.shelfV);
      }
      if (y < w.shelfY + .3) plane(a, 448, 0, -1, 0, -w.shelfY, onFront, w.shelfV);
    }
    if (Math.abs(x) > W - reach && y > M.gutterY - reach) {
      const s = x < 0 ? -1 : 1;
      if (Math.abs(x) < W + .3) plane(a, 449, -s, 0, 0, -W, onWall);
      if (y < M.gutterY + reach) edge(a, 450, s * W, M.gutterY, 0, 0, 0, 1, -s * R2, -R2, 0, 0, 9);
    }
    if (y > M.back - reach) {
      if (z < M.lipZ + reach) {
        plane(a, 451, 0, -1, 0, -M.back, onBack);
        edge(a, 452, 0, M.back, M.lipZ, 1, 0, 0, 0, -R2, -R2 * .2, -W, W);
      }
      if (z > M.lipZ - .9) {
        plane(a, 453, 0, -cL, sL, lipOff, onLipBoard, 0, MU_BOARD);
        plane(a, 454, 0, cL, -sL, glassOff, onGlass, 0, MU_BOARD);
        const s = slope(y, z);
        // A coin can balance on a peg, or two can lean on each other between pegs. A small jolt frees them.
        if (jolt && s > 1.5 && len(vel[a * 6], vel[a * 6 + 1], vel[a * 6 + 2] + G * STEP) < .4) {
          vel[a * 6] += (random() - .5) * 18; vel[a * 6 + 1] += 13 * sL; vel[a * 6 + 2] += 13 * cL;
        }
        for (let k = 0; k < PEGS.length; k++) {
          const p = PEGS[k], dx = x - p.x, ds = s - p.s;
          if (dx * dx + ds * ds > (reach + M.pegR) * (reach + M.pegR)) continue;
          // Pegs stand straight out from the board, so a coin meets them rim on.
          let ex = dx, ey = ds * sL, ez = ds * cL;
          const d = ex * nx[a] + ey * ny[a] + ez * nz[a];
          ex -= d * nx[a]; ey -= d * ny[a]; ez -= d * nz[a];
          const l = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (l > .05) hit(a, -1, 460 + k, x - ex / l, y - ey / l, z - ez / l, ex / l, ey / l, ez / l, l - 1 - M.pegR, 0, MU);
        }
      }
    }
  }

  // ---- one step ----
  function solve(soft) {
    const n = cur.n, jn = cur.jn;
    for (let c = 0; c < n; c++) {
      const a = cA[c], b = cB[c], r = c * 48, v0 = belt[c];
      // Friction first, so the final word goes to not overlapping.
      const lim = mu[c] * jn[c];
      if (lim > 0 || j1[c] || j2[c]) {
        const o1 = j1[c], o2 = j2[c];
        let n1 = o1 - rows[r + 31] * (relative(r + 16, a, b) - rows[r + 17] * v0);
        let n2 = o2 - rows[r + 47] * (relative(r + 32, a, b) - rows[r + 33] * v0);
        const l = n1 * n1 + n2 * n2;
        if (l > lim * lim) { const k = lim / Math.sqrt(l); n1 *= k; n2 *= k; }
        j1[c] = n1; j2[c] = n2;
        push(r + 16, a, b, n1 - o1); push(r + 32, a, b, n2 - o2);
      }
      const v = relative(r, a, b) - rows[r + 1] * v0, s = sep[c];
      let bias = 0, m = 1, k = 0;
      if (s > 0) bias = s / STEP;
      else if (soft) { bias = Math.max(BIAS * Math.min(0, s + SLOP), -PUSH); m = MASS; k = SOFT; }
      const was = jn[c];
      const now = Math.max(0, was - rows[r + 15] * m * (v + bias) - k * was);
      jn[c] = now;
      if (now > top[c]) top[c] = now;
      if (now !== was) push(r, a, b, now - was);
    }
  }

  function step() {
    if (w.running) w.time += STEP;
    jolt = ++ticks % 50 === 0;
    const s = shelfAt(w.time);
    w.shelfV = w.running ? (s.y - w.shelfY) / STEP : 0;

    for (let k = 1; k < count; k++) {   // nearly sorted already
      const i = order[k], y = py[i]; let j = k - 1;
      while (j >= 0 && py[order[j]] > y) { order[j + 1] = order[j]; j--; }
      order[j + 1] = i;
    }
    for (let k = 0; k < count; k++) vel[order[k] * 6 + 2] -= G * STEP;

    const t = old; old = cur; cur = t; cur.n = 0;
    for (let k = 0; k < count; k++) {
      const a = order[k];
      machine(a);
      for (let m = k + 1; m < count; m++) {
        const b = order[m];
        if (py[b] - py[a] > 2.2) break;
        const dx = px[a] - px[b];
        if (dx < 2.3 && dx > -2.3) { if (a < b) coins(a, b); else coins(b, a); }
      }
    }
    const n = cur.n;
    for (let c = n - 1; c >= 0; c--) first[cur.key[c]] = c;
    for (let c = 0; c < n; c++) {
      const a = cA[c], b = cB[c], r = c * 48;
      if (cur.jn[c]) push(r, a, b, cur.jn[c]);
      if (j1[c]) push(r + 16, a, b, j1[c]);
      if (j2[c]) push(r + 32, a, b, j2[c]);
    }
    for (let k = 0; k < TURNS; k++) solve(true);

    for (let k = 0; k < count; k++) {
      const i = order[k];
      px[i] += vel[i * 6] * STEP; py[i] += vel[i * 6 + 1] * STEP; pz[i] += vel[i * 6 + 2] * STEP;
      let x = vel[i * 6 + 3], y = vel[i * 6 + 4], z = vel[i * 6 + 5];
      const spin = Math.sqrt(x * x + y * y + z * z);
      if (spin > 90) { const f = 90 / spin; x *= f; y *= f; z *= f; }
      // Turn it, keeping its angular momentum: this is what makes a coin on its edge wobble round as it settles.
      const c = (1 / IA - 1 / IT) * (x * nx[i] + y * ny[i] + z * nz[i]);
      const Lx = x / IT + c * nx[i], Ly = y / IT + c * ny[i], Lz = z / IT + c * nz[i];
      const h = STEP / 2, X = qx[i], Y = qy[i], Z = qz[i], Q = qw[i];
      const a = X + h * (x * Q + y * Z - z * Y), b = Y + h * (y * Q + z * X - x * Z), d = Z + h * (z * Q + x * Y - y * X), e = Q - h * (x * X + y * Y + z * Z);
      const l = 1 / Math.sqrt(a * a + b * b + d * d + e * e);
      qx[i] = a * l; qy[i] = b * l; qz[i] = d * l; qw[i] = e * l;
      face(i);
      const g = (IA - IT) * (Lx * nx[i] + Ly * ny[i] + Lz * nz[i]);
      const damp = 1 - .5 * STEP;
      vel[i * 6 + 3] = (IT * Lx + g * nx[i]) * damp; vel[i * 6 + 4] = (IT * Ly + g * ny[i]) * damp; vel[i * 6 + 5] = (IT * Lz + g * nz[i]) * damp;
    }
    w.shelfY = s.y;
    solve(false);

    for (let c = 0; c < n; c++) {
      if (vn0[c] < -BOUNCE_FROM && top[c] > 0) {
        const a = cA[c], b = cB[c], r = c * 48, was = cur.jn[c];
        const now = Math.max(0, was - rows[r + 15] * (relative(r, a, b) - rows[r + 1] * belt[c] + BOUNCE * vn0[c]));
        cur.jn[c] = now; push(r, a, b, now - was);
        if (w.onHit) w.onHit(a, b, -vn0[c], cur.x[c]);
      }
      const r = c * 48 + 16;
      cur.fx[c] = rows[r] * j1[c] + rows[r + 16] * j2[c];
      cur.fy[c] = rows[r + 1] * j1[c] + rows[r + 17] * j2[c];
      cur.fz[c] = rows[r + 2] * j1[c] + rows[r + 18] * j2[c];
    }

    for (let k = count - 1; k >= 0; k--) {
      const i = order[k];
      if (pz[i] > -5) continue;
      const won = py[i] < 0 && Math.abs(px[i]) < W + 1;
      remove(i);
      (won ? w.onWin : w.onLost)?.(i);
    }
  }
  return w;
}
