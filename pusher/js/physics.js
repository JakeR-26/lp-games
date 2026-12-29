// The coin pusher's sizes, and the way in to the physics, which is compiled from ../physics.c to physics.wasm.
// Units: one coin radius (12.95 mm). x is right, y is away from the player, z is up. y = 0 is the edge coins are won over.
export const HALF = 0.0784;            // half a 2p's thickness: 1.015 mm
export const MAX = 700;                // coins the machine can hold
export const STEP = 1 / 240;

/** The machine. The physics and the picture are both built from these. */
export const M = {
  halfW: 12,         // the bed runs from -12 to 12
  gutterY: 3.4,        // in front of this there are no side walls, so coins can slip off the sides
  gutterW: 2.3,
  frontY: 3,         // the panel that won coins drop behind is this far out
  back: 21,          // where the back wall meets the moving shelf
  rampY: 1.6, rampZ: 0.25,   // the bed rises to its front edge, which is what lets a deep pile build up
  shelfZ: 0.95,      // height of the moving shelf
  near: 12, far: 16, period: 5.6,   // how far the shelf's front edge travels, and seconds for there and back
  lipZ: 1.6,         // the sloping board starts this high
  lean: 24 * Math.PI / 180,
  boardLen: 10,      // up the slope
  glass: 0.28,       // gap between the board and the glass over it: too thin for two coins to ride up on each other
  glassFrom: 1.3,
  pegR: 0.16,
  mu: 0.4,           // friction: metal on metal, the bed, and the board
  muBed: 0.5,
  muBoard: 0.16,
};
const sL = Math.sin(M.lean), cL = Math.cos(M.lean);
/** A place on the sloping board: up the slope, and out from it. */
export const onBoard = (s, off = 0) => ({ y: M.back + s * sL - off * cL, z: M.lipZ + s * cL + off * sL });
// Neighbours are more than two coins apart, so coins cannot lean on each other between them and jam.
M.pegs = [];
for (let row = 0; row < 3; row++) {
  for (let x = row % 2 ? -4.9 : -7.35; x < 8; x += 4.9) M.pegs.push({ x, s: 2.6 + row * 2.3 });
}

/** A coin held in the slot, facing out from the board. */
export function dropPose(x, spin = 0) {
  const lim = M.halfW - 1.03, p = onBoard(M.boardLen - 1, M.glass / 2);
  const half = (Math.PI / 2 - M.lean) / 2, a = Math.sin(half), b = Math.cos(half), c = Math.sin(spin / 2), d = Math.cos(spin / 2);
  return { x: Math.max(-lim, Math.min(lim, x)), y: p.y, z: p.z, q: [a * d, -a * c, b * c, b * d] };
}
export function shelfAt(t) {
  const a = 2 * Math.PI * t / M.period;
  return (M.far + M.near) / 2 + (M.far - M.near) / 2 * Math.cos(a);
}

/** Fetch and compile the physics once; makes as many machines as you like after that. */
export const loadPhysics = async url => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`physics ${answer.status}`);
  return WebAssembly.compile(await answer.arrayBuffer());
};

/** m is the machine: M above, or one made from it (see piggies-machine.js). */
export function createWorld(module, random = Math.random, m = M) {
  const C = new WebAssembly.Instance(module).exports, buf = C.memory.buffer;
  const floats = (at, n) => new Float32Array(buf, at, n);
  // Four numbers a coin: place, rotation, the way it faces, speed and spin.
  const pos = floats(C.pos(), MAX * 4), rot = floats(C.rot(), MAX * 4), nor = floats(C.nor(), MAX * 4);
  const size = floats(C.size(), MAX * 4);           // radius and half thickness first
  const lin = floats(C.lin(), MAX * 4), ang = floats(C.ang(), MAX * 4);
  const order = new Int16Array(buf, C.order(), MAX), live = new Uint8Array(buf, C.live(), MAX);
  const hits = floats(C.hits(), 128), gone = new Int16Array(buf, C.gone(), 64);
  const ramp = Math.atan2(m.rampZ, m.rampY);
  const z = m.screen, screen = z ? [z.y, z.lo, z.hi, z.x, z.w, z.from, z.to, Math.sin(z.lean), Math.cos(z.lean)] : [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const slide = m.slide ? Math.atan2(m.slide.drop, m.slide.y) : 0, side = m.slide ? Math.atan2(m.slide.rise, m.halfW + m.gutterW - m.slide.w) : 0;
  floats(C.config(), 40).set([m.halfW, m.gutterY, m.gutterW, m.frontY, m.back, m.shelfZ, m.lipZ, Math.sin(m.lean), Math.cos(m.lean), m.glass, m.glassFrom, m.pegR, m.mu, m.muBed, m.muBoard, m.pegs.length, m.rampY, m.rampZ, Math.sin(ramp), Math.cos(ramp),
    m.top ? m.boardLen : 1e3, m.slabs?.length ?? 0, m.ghosts ? 1 : 0, ...screen, m.trayZ ?? 0, m.slide?.y ?? 0, m.slide?.z ?? 0, Math.sin(slide), Math.cos(slide), m.slide?.w ?? 0, Math.sin(side), Math.cos(side)]);
  floats(C.pegs(), m.pegs.length * 4).set(m.pegs.flatMap(p => [p.x, p.s, p.to ?? p.s, p.r ?? M.pegR]));
  if (m.slabs) floats(C.slabs(), m.slabs.length * 8).set(m.slabs.flatMap(b => [...b.at, ...b.along, b.len, ...b.face, b.mu ?? M.muBoard]));
  C.reseed(random() * 2 ** 32);
  let ticks = 0;
  const down = new Uint8Array(MAX);

  const w = {
    pos, rot, nor, lin, ang, size, order, live, M: m, time: 0, running: true, onWin: null, onLost: null, onHit: null,
    get count() { return C.count(); },
    get shelfY() { return shelfAt(w.time); },
    contacts: () => ({ n: C.contactCount(), gap: C.gap, key: C.key }),
    /** r and h are its radius and half its thickness: a coin's unless it is a prize. */
    add(x, y, z, q = [0, 0, 0, 1], r = 1, h = HALF) {
      const i = C.free();
      if (i < 0) return i;
      pos.set([x, y, z, 0], i * 4); rot.set(q, i * 4); size[i * 4] = r; size[i * 4 + 1] = h;
      C.add(i); down[i] = 0;
      return i;
    },
    /** Coins lying in the tray that catches what is won, for a machine with one (trayZ). */
    down,
    /** Is there room at the top of the board for another coin at x? */
    slotFree(x) {
      const p = onBoard(M.boardLen - 1), n = C.count();
      for (let k = 0; k < n; k++) {
        const i = order[k] * 4;
        if (pos[i + 2] > 5 && Math.hypot(pos[i] - x, pos[i + 1] - p.y, pos[i + 2] - p.z) < 2.05) return false;
      }
      return n < MAX;
    },
    /** Put a coin in at the top, with a little random spin: no two drops are quite the same. */
    dropAt(x) {
      const p = dropPose(x + (random() - .5) * .04, random() * Math.PI), i = w.add(p.x, p.y, p.z, p.q), r = (random() - .5) * 6;
      if (i < 0) return i;
      lin.set([(random() - .5) * .8, -4 * sL, -4 * cL], i * 4);
      ang.set([nor[i * 4] * r, nor[i * 4 + 1] * r, nor[i * 4 + 2] * r], i * 4);
      return i;
    },
    /** Put a coin in already moving: { x, y, z, q, v, w }. */
    throwIn(c) {
      const i = w.add(c.x, c.y, c.z, c.q);
      if (i >= 0) { lin.set(c.v, i * 4); ang.set(c.w, i * 4); }
      return i;
    },
    /** Let loaded coins find what is holding them up before anything moves, or a deep pile slumps as it starts. */
    settle(steps = 60) {
      const was = w.running;
      w.running = false;
      for (; steps > 0; steps--) { w.step(); lin.fill(0); ang.fill(0); }
      w.running = was;
    },
    step() {
      const from = shelfAt(w.time);
      if (w.running) w.time += STEP;
      C.step(from, shelfAt(w.time), ++ticks % 50 === 0);
      if (w.onHit) for (let k = C.hitCount() - 1; k >= 0; k--) w.onHit(hits[k * 2], hits[k * 2 + 1]);
      // A tray keeps the coins that are won. They count as they drop past the edge.
      if (m.trayZ) for (let k = C.count() - 1; k >= 0; k--) { const i = order[k], p = i * 4; if (!down[i] && pos[p + 2] < -1.5 && pos[p + 1] < 0) { down[i] = 1; w.onWin?.(i); } }
      for (let k = C.goneCount() - 1; k >= 0; k--) {
        if (down[gone[k]]) continue;
        const i = gone[k], won = pos[i * 4 + 1] < 0 && Math.abs(pos[i * 4]) < m.halfW + 1;
        (won ? w.onWin : w.onLost)?.(i);
      }
    },
  };
  return w;
}
