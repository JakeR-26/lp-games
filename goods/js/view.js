// The Shelf Sort board. The DOM always jumps straight to the engine's state; everything that moves is
// a short-lived animation on top. So a new move in the middle of an animation is always safe.
import { h, reducedMotion } from '../../shared/ui.js';
import { itemURL, itemName } from './items.js';

// Sizes in slot widths. Items are drawn 64 x 80.
const ITEM_H = 1.25;
const WALL = .13, TOP = .09, LIP = .25, GAP_X = .14, GAP_Y = .1, PAD = .1;
const CELL = 3 + 2 * WALL, CHUTE = 1.36, AISLE = .5;   // cabinet widths, and a column with none
const ROOM = [.34, .52];                    // headroom above the goods, tight to roomy
const MAX_SLOT = 86;                       // px, so goods never look silly on a big screen
const LIFTED = 1.14, BACK_SCALE = .88;
const POP = ['#ffd45e', '#fff3c4', '#ff9d5c', '#ffffff', '#f7b2c4'];
const EASE = 'cubic-bezier(.2,.8,.3,1)';

const PADLOCK = '<svg viewBox="0 0 48 60" aria-hidden="true"><path class="gv-shackle" d="M13 30V18a11 11 0 0 1 22 0v12" fill="none" stroke="#e9e4da" stroke-width="6"/><path d="M13 30V18a11 11 0 0 1 22 0v12" class="gv-shackle" fill="none" stroke="#8d8578" stroke-width="1.6" transform="translate(3.4 1)"/><rect x="4" y="25" width="40" height="33" rx="8" fill="#a86a12"/><rect x="4" y="24" width="40" height="31" rx="8" fill="#f3b73c"/><path d="M8 32q0-5 5-5h22q5 0 5 5" fill="none" stroke="#ffe39a" stroke-width="2.4" stroke-linecap="round"/></svg>';

// A wrapped item: nobody knows what it is until it has been moved.
const PARCEL = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 80"><path d="M6 30h52v44q0 4-4 4H10q-4 0-4-4z" fill="#c99457" stroke="#7d5024" stroke-width="2"/><path d="M46 30h12v44q0 4-4 4h-8z" fill="#a87339"/><path d="M4 22q0-3 3-3h50q3 0 3 3v9H4z" fill="#dcae72" stroke="#7d5024" stroke-width="2" stroke-linejoin="round"/><path d="M27 19h10v59H27z" fill="#f4e8cf"/><path d="M32 18C20 20 14 14 18 9s13 1 14 9c1-8 10-14 14-9s-2 11-14 9z" fill="#f4e8cf" stroke="#b79c6b" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="52" r="14" fill="#fff8e6" stroke="#b79c6b" stroke-width="2"/><path d="M27 48q0-6 5.500-6t5.500 5q0 3-3 4.500-2.500 1.500-2.500 4" fill="none" stroke="#7d5024" stroke-width="3.600" stroke-linecap="round"/><circle cx="32.400" cy="60.500" r="2.300" fill="#7d5024"/></svg>')}`;
const DOOR = { open: 9000, shut: 5000, slide: 450 };   // ms

const px = n => `${n.toFixed(2)}px`;
const at = (x, y, s = 1, sy = s) => `translate(${px(x)},${px(y)}) scale(${s},${sy})`;

export function createView(host, level, g) {
  const calm = reducedMotion();
  const root = h('div', { class: 'gv' });
  const board = h('div', { class: 'gv-board' });
  const fx = h('div', { class: 'gv-fx' });
  const handItem = h('div', { class: 'gv-item' }, picture());
  const hand = h('div', { class: 'gv-hand' }, handItem);
  let game = g;
  let S = 0, room = ROOM[0], bw = 0, bh = 0;   // slot size, headroom, board size
  let rect = null;                             // board's place on the page, read lazily
  let held = null;                             // { pos, id, x, y, since, dx, dy, from }
  let aimed = null, picked = null, hinted = null;
  let dead = false;
  const running = new Map();                   // element -> its animation, one each
  const waits = new Set();

  // Every picture used in the level is kept ready, so swapping one never flashes.
  const ready = [...new Set(level.shelves.flatMap(s => s.layers.flat()).filter(Boolean))]
    .map(id => Object.assign(new Image(), { src: itemURL(id) }));

  function picture() { return h('img', { alt: '', draggable: 'false', decoding: 'sync' }); }

  // ---------- build once ----------
  const shelves = level.shelves.map((s, i) => {
    const slots = Array.from({ length: s.w }, () => {
      const a = { id: undefined, el: h('div', { class: 'gv-item' }, picture()) };
      const b = { id: undefined, el: h('div', { class: 'gv-item gv-back' }, picture()) };
      return { el: h('div', { class: 'gv-slot' }, b.el, a.el), front: a, back: b };
    });
    if (s.dark) slots.forEach(x => [x.front, x.back].forEach(it => it.el.append(h('b', { 'aria-hidden': 'true' }, '?'))));
    const chute = s.w === 1 && !s.spot;
    const plate = h('span', { class: chute ? 'gv-count' : 'gv-pips' });
    const el = h('div', { class: `gv-shelf ${chute ? 'gv-chute' : ''} ${s.spot ? 'gv-spot' : ''} ${s.dark ? 'gv-dark' : ''} ${s.door ? 'gv-timed' : ''}` },
      h('div', { class: 'gv-in' }), slots.map(x => x.el), h('div', { class: 'gv-lip' }, plate));
    board.append(el);
    const v = { w: s.w, chute, el, slots, plate, note: null, lock: 0, shutter: null, x: 0, y: 0, width: 0, height: 0, belt: null, door: null };
    if (s.door) {
      const flap = h('div', { class: 'gv-flap' });
      el.append(h('div', { class: 'gv-doorway' }, flap));
      v.door = { flap, late: s.door.late * 1000, anim: null };
    }
    return v;
  });
  // Moving rows: an unbroken strip of one-item shelves behind a window, with some always waiting out of sight on either side.
  const belts = (level.belts || []).map(b => {
    const el = h('div', { class: `gv-belt ${b.down ? 'gv-down' : ''} ${b.back ? 'gv-reverse' : ''}` });
    board.append(el);
    const belt = { ...b, el, step: 0, anims: [], x0: 0, y0: 0, width: 0, height: 0, count: b.shelves.length };
    b.shelves.forEach((i, k) => { shelves[i].belt = belt; shelves[i].turn = k; el.append(shelves[i].el); });
    return belt;
  });
  board.append(fx);
  root.append(board);
  host.append(root);

  // ---------- layout ----------
  // Each shelf has a cell to itself; x may be a fraction, for staggered rows. Unused edges are trimmed off.
  const xs = level.shelves.map(s => s.x), ys = level.shelves.map(s => s.y);
  const left = Math.min(...xs), top = Math.min(...ys), rows = Math.max(...ys) - top + 1;
  const staggered = xs.some(x => (x - left) % 1 > .01);
  // A column holding nothing but chutes only needs a chute's width, and an empty one just a gap.
  const across = new Set(belts.flatMap(b => (b.down ? [] : b.shelves)).map(i => level.shelves[i]));
  const colW = staggered ? [] : Array.from({ length: Math.round(Math.max(...xs) - left) + 1 }, (_, c) => {
    const mine = level.shelves.filter(s => Math.round(s.x - left) === c);
    return !mine.length ? AISLE : mine.every(s => s.w === 1 && !across.has(s)) ? CHUTE : CELL;
  });
  /** Left edge and width of the cell at x, in slot widths. */
  const cell = x => {
    if (staggered) return [(x - left) * (CELL + GAP_X), CELL];
    const c = Math.round(x - left);
    return [colW.slice(0, c).reduce((sum, w) => sum + w + GAP_X, 0), colW[c]];
  };
  const [endX, endW] = cell(Math.max(...xs));
  const unitsW = endX + endW + 2 * PAD;
  const shelfH = r => TOP + r + ITEM_H + LIP;
  const unitsH = r => rows * shelfH(r) + (rows - 1) * GAP_Y + 2 * PAD;

  function resize() {
    rect = null;
    const W = root.clientWidth, H = root.clientHeight;
    if (!W || !H) return;
    const s = Math.min(W / unitsW, H / unitsH(ROOM[0]), MAX_SLOT);
    const r = Math.max(ROOM[0], Math.min(ROOM[1], (H / s - unitsH(0)) / rows));
    if (Math.abs(s - S) < .01 && Math.abs(r - room) < .001) return;
    stopAll();
    const times = beltTime();
    S = s; room = r; bw = unitsW * S; bh = unitsH(room) * S;
    board.style.cssText = `--s:${px(S)};--room:${px(room * S)};width:${px(bw)};height:${px(bh)}`;
    level.shelves.forEach((d, i) => {
      const v = shelves[i], [x, w] = cell(d.x), units = d.w === 1 ? CHUTE : CELL;
      v.width = units * S;
      v.height = shelfH(room) * S;
      v.x = (PAD + x + (w - units) / 2) * S;
      v.y = (PAD + (d.y - top) * (shelfH(room) + GAP_Y)) * S;
      v.el.style.cssText = `width:${px(v.width)};height:${px(v.height)};transform:translate(${px(v.x)},${px(v.y)})`;
    });
    belts.forEach(b => {
      // A row runs the full width of the board and a column its full height. Shelves share it out evenly, edge to edge.
      const a = cell(b.x)[0], [z, w] = b.down ? cell(b.x) : [endX, endW], last = b.down ? b.show - 1 : 0;
      b.x0 = (PAD + a) * S; b.y0 = (PAD + (b.y - top) * (shelfH(room) + GAP_Y)) * S;
      b.width = (z - a + w) * S;
      b.height = (shelfH(room) + last * (shelfH(room) + GAP_Y)) * S;
      b.step = (b.down ? b.height : b.width) / b.show;
      for (const i of b.shelves) {
        const v = shelves[i];
        v.width = b.down ? b.width : b.step; v.height = b.down ? b.step : b.height;
        v.el.style.cssText = `width:${px(v.width)};height:${px(v.height)}`;
      }
      b.el.style.cssText = `width:${px(b.width)};height:${px(b.height)};transform:translate(${px(b.x0)},${px(b.y0)})`;
      drive(b, times);
    });
    shelves.forEach(v => { if (v.door && !v.door.anim) swing(v); });
  }

  // ---------- things that move by themselves ----------
  // The browser slides them, so nothing runs in script. Their place is worked out from the animation's clock.
  let going = true;
  // Each shelf's clock is set ahead by its place in line. (iterationStart would say the same, but Safari ignores it
  // while drawing, and every shelf lands on the same spot.)
  const loopOf = b => b.count * b.pace * 1000;
  const beltTime = () => (belts[0]?.anims.length ? belts[0].anims[0].currentTime - turnAt(belts[0], 0) * loopOf(belts[0]) : 0);
  function drive(b, time) {
    b.anims.forEach(a => a.cancel());
    const loop = loopOf(b), to = p => (b.down ? `translate(0,${px(p * b.step)})` : `translate(${px(p * b.step)},0)`);
    // From just out of sight on one side, all the way round. Position -1 and count-1 are both hidden.
    const frames = [{ transform: to(-1) }, { transform: to(b.count - 1) }];
    b.anims = b.shelves.map((i, k) => {
      const a = shelves[i].el.animate(b.back ? [frames[1], frames[0]] : frames, {
        duration: loop, iterations: Infinity, easing: calm ? `steps(${b.count})` : 'linear',
      });
      a.currentTime = time + turnAt(b, k) * loop;
      if (!going) a.pause();
      return a;
    });
  }
  /** How far round the loop shelf k starts, so that they begin side by side from the window's first cell. */
  const turnAt = (b, k) => (b.back ? (b.count - 1 - k + b.count) % b.count : (k + 1) % b.count) / b.count;
  function swing(v) {
    const d = v.door, total = DOOR.open + DOOR.shut, at = ms => ms / total, up = 'translateY(-101%)';
    d.anim = d.flap.animate([
      { transform: up, offset: 0 }, { transform: up, offset: at(DOOR.open - 1400) },
      { transform: 'translateY(-82%)', offset: at(DOOR.open - 1250) }, { transform: 'translateY(-82%)', offset: at(DOOR.open - DOOR.slide) },
      { transform: 'none', offset: at(DOOR.open) }, { transform: 'none', offset: at(total - DOOR.slide) }, { transform: up, offset: 1 },
    ], { duration: total, iterations: Infinity });
    d.anim.currentTime = d.late;
    if (!going) d.anim.pause();
  }
  /** Shelf i's corner, `ahead` ms from now. */
  function corner(i, ahead = 0) {
    const v = shelves[i], b = v.belt;
    if (!b) return v;
    let p = (((b.anims[v.turn]?.currentTime ?? 0) + (going ? ahead : 0)) / loopOf(b)) % 1;
    if (calm) p = Math.floor(p * b.count + 1e-6) / b.count;
    if (b.back) p = 1 - p;
    const d = (p * b.count - 1) * b.step;
    return { x: b.x0 + (b.down ? 0 : d), y: b.y0 + (b.down ? d : 0) };
  }
  /** False while a place is out of sight on a moving row or behind a door. */
  function reachable(pos) {
    const v = shelves[pos.shelf];
    if (!v) return false;
    if (v.door) {
      const t = (v.door.anim?.currentTime ?? 0) % (DOOR.open + DOOR.shut);
      return t < DOOR.open - DOOR.slide / 2 || t > DOOR.open + DOOR.shut - DOOR.slide / 2;
    }
    if (!v.belt) return true;
    const f = foot(pos.shelf, pos.slot), b = v.belt;
    return f.x > b.x0 + .2 * S && f.x < b.x0 + b.width - .2 * S && f.y - .4 * S > b.y0 && f.y - .6 * S < b.y0 + b.height;
  }
  /** Where an item's feet stand, in board pixels. */
  const foot = (i, slot, ahead) => {
    const v = shelves[i], c = corner(i, ahead);
    return { x: c.x + v.width / 2 + (slot - (v.w - 1) / 2) * S, y: c.y + v.height - LIP * S };
  };
  /** The same, but never further away than the edge of a moving row's window. */
  const seenFoot = (i, slot, ahead) => {
    const f = foot(i, slot, ahead), b = shelves[i].belt;
    return b ? { x: Math.max(b.x0, Math.min(b.x0 + b.width, f.x)), y: Math.max(b.y0, Math.min(b.y0 + b.height, f.y)) } : f;
  };
  const box = () => (rect ??= board.getBoundingClientRect());
  const forget = () => { rect = null; };

  // ---------- animation helpers ----------
  /** One animation per element. A newer one replaces it; the element's real style is always the end state. */
  function anim(el, frames, opts) {
    running.get(el)?.cancel();
    if (calm) return null;
    const a = el.animate(frames, { easing: EASE, fill: 'backwards', ...opts });
    running.set(el, a);
    a.onfinish = a.oncancel = () => { if (running.get(el) === a) running.delete(el); };
    return a;
  }
  function wait(ms) {
    return new Promise(resolve => {
      const w = { resolve, id: setTimeout(() => { waits.delete(w); resolve(); }, calm ? 0 : ms) };
      waits.add(w);
    });
  }
  function stopAll() {
    if (held) letGo();
    for (const a of [...running.values()]) a.cancel();
    running.clear();
    fx.replaceChildren();
  }
  /** A stand-in for an item, free to cross shelves. Animate it, then it removes itself. */
  function ghost(id, cls = '') {
    const img = picture();
    img.src = id === PARCEL ? id : itemURL(id);
    const el = h('div', { class: `gv-item gv-ghost ${cls}` }, img);
    fx.append(el);
    return el;
  }
  const play = (el, frames, opts) => el.animate(frames, { easing: EASE, fill: 'both', ...opts });
  const removeAfter = (el, a) => { a.onfinish = () => el.remove(); };

  function fly(id, from, to, ms, last = true) {
    const el = ghost(id);
    const lift = Math.min(.35 * S, Math.hypot(to.x - from.x, to.y - from.y) * .12);
    const a = play(el, [
      { transform: at(from.x, from.y, from.s) },
      { transform: at((from.x + to.x) / 2, (from.y + to.y) / 2 - lift, 1 + (from.s - 1) * .6), offset: .5 },
      { transform: at(to.x, to.y) },
    ], { duration: ms, easing: 'cubic-bezier(.3,.3,.3,1)' });
    if (last) removeAfter(el, a);
    return el;
  }
  const up = () => (room - .02) * S;           // how far the hidden layer stands back, matches board.css
  const back = () => at(0, -up(), BACK_SCALE);
  const settle = (el, delay) => anim(el, [
    { opacity: 0, transform: 'none' },
    { opacity: 0, transform: 'none', offset: .001 },
    { opacity: 1, transform: at(0, 0, 1.09, .88), offset: .002 },
    { opacity: 1, transform: at(0, 0, .96, 1.05), offset: .5 },
    { opacity: 1, transform: 'none' },
  ], { duration: 190, delay, easing: 'ease-out' });

  function burst(x, y, delay, n = 5) {
    for (let k = 0; k < n; k++) {
      const el = h('i', { class: k % 3 ? 'gv-bit' : 'gv-bit gv-star' });
      el.style.background = POP[(k + (x | 0)) % POP.length];
      fx.append(el);
      const ang = -Math.PI / 2 + (k / n - .4) * 5.4 + (Math.random() - .5) * .6;
      const d = S * (.65 + Math.random() * .5);
      const dx = Math.cos(ang) * d, dy = Math.sin(ang) * d;
      removeAfter(el, play(el, [
        { transform: `translate(${px(x)},${px(y)}) scale(.3)`, opacity: 0 },
        { transform: `translate(${px(x + dx * .7)},${px(y + dy * .7)}) scale(1) rotate(60deg)`, opacity: 1, offset: .35 },
        { transform: `translate(${px(x + dx)},${px(y + dy + S * .35)}) scale(0) rotate(160deg)`, opacity: 1 },
      ], { duration: 360, delay, easing: 'ease-out' }));
    }
  }
  /** Hop and vanish. `el` is a ghost already standing at (x, y). */
  function pop(el, x, y, delay, up = .3) {
    removeAfter(el, el.animate([
      { transform: at(x, y, 1.06, .9), opacity: 1 },
      { transform: at(x, y - up * S, .98, 1.1), opacity: 1, offset: .45, easing: 'ease-in' },
      { transform: at(x, y - up * S, 1.22), opacity: 1, offset: .72 },
      { transform: at(x, y - up * S, .3), opacity: 0 },
    ], { duration: 250, delay, fill: 'forwards', easing: 'ease-out' }));
    burst(x, y - (up + .55) * S, delay + 160);
  }

  // ---------- state to DOM ----------
  function setItem(it, id) {
    if (it.id === id) return false;
    it.id = id;
    if (id) { it.el.firstChild.src = id === PARCEL ? id : itemURL(id); it.el.firstChild.alt = id === PARCEL ? 'parcel' : itemName(id); }
    it.el.classList.toggle('gv-none', !id);
    return true;
  }
  function setLock(v, left, key) {
    if (v.lock === left) return;
    v.lock = left;
    if (left && !v.shutter) {
      const num = h('b');
      const lock = h('div', { class: 'gv-lock', html: PADLOCK }, num);
      if (key) lock.append(Object.assign(picture(), { src: itemURL(key), className: 'gv-key', alt: itemName(key) }));
      v.shutter = h('div', { class: `gv-shutter ${key ? 'gv-keyed' : ''}` }, h('div', { class: 'gv-door' }, lock));
      v.num = num;
      v.el.append(v.shutter);
    }
    if (left) v.num.textContent = key ? '' : left;
    v.el.classList.toggle('gv-locked', left > 0);
  }
  /** Make shelf i show the engine's state. Returns the front and back items that changed. */
  function render(i) {
    const s = game.shelves[i], v = shelves[i], fresh = { front: [], back: [] };
    v.slots.forEach((slot, k) => {
      const look = layer => (s.parcels?.[layer]?.[k] ? PARCEL : s.layers[layer]?.[k] ?? null);
      if (setItem(slot.front, look(0))) fresh.front.push(slot.front);
      if (setItem(slot.back, look(1))) fresh.back.push(slot.back);
    });
    const n = v.chute ? s.layers.flat().filter(Boolean).length : Math.max(0, s.layers.length - 2);
    if (n !== v.note) {
      v.note = n;
      if (v.chute) { v.plate.textContent = n; v.el.classList.toggle('gv-done', !n); }
      else if (n > 4) v.plate.textContent = `+${n}`;
      else v.plate.replaceChildren(...Array.from({ length: n }, () => h('i')));
    }
    setLock(v, s.lock, s.key);
    return fresh;
  }
  function bringForward(v) {
    for (const s of v.slots) {
      [s.front, s.back] = [s.back, s.front];
      s.front.el.classList.remove('gv-back');
      s.back.el.classList.add('gv-back');
      s.el.append(s.front.el);
    }
  }
  const showAll = () => shelves.forEach((_, i) => render(i));

  // ---------- holding ----------
  // Under a finger the item rides just above it; under a mouse it is centred on the pointer.
  let mouse = false;                           // set on every lift: many devices have both
  const ride = () => (mouse ? .62 : -.12) * S;
  const slotAt = pos => (pos && shelves[pos.shelf]?.slots[pos.slot]) || null;

  function letGo() {
    const s = slotAt(held.pos);
    s?.front.el.classList.remove('gv-away');
    hand.remove();
    aim(null);
    held = null;
  }
  function handPose() {
    if (held.x == null) { const f = foot(held.pos.shelf, held.pos.slot); return { ...f, y: f.y - .12 * S, s: LIFTED }; }
    // Mid-way through easing under the finger the item is still a little behind it.
    const k = calm ? 0 : Math.max(0, 1 - (performance.now() - held.since) / 110) ** 2;
    return { x: held.x + held.dx * k, y: held.y + held.dy * k, s: LIFTED };
  }
  function aim(pos) {
    if (aimed?.shelf === pos?.shelf && aimed?.slot === pos?.slot) return;
    slotAt(aimed)?.el.classList.remove('gv-aim');
    aimed = pos;
    slotAt(aimed)?.el.classList.add('gv-aim');
  }
  const isFree = (i, k) => {
    const s = game.shelves[i];
    return s.w === 3 && !s.lock && reachable({ shelf: i, slot: k }) && (s.layers[0][k] === null || (held?.pos.shelf === i && held.pos.slot === k));
  };

  function shelfAt(x, y) {
    let best = -1, near = .45 * S;
    shelves.forEach((v, i) => {
      const c = corner(i), b = v.belt;
      if (b && (x < b.x0 || x > b.x0 + b.width || y < b.y0 - .3 * S || y > b.y0 + b.height + .3 * S)) return;
      const dx = Math.max(c.x - x, 0, x - c.x - v.width), dy = Math.max(c.y - y, 0, y - c.y - v.height);
      const d = Math.hypot(dx, dy);
      if (d < near) { near = d; best = i; }
    });
    return best;
  }
  function slotNear(i, x, ok) {
    let best = -1, near = Infinity;
    for (let k = 0; k < shelves[i].w; k++) {
      const d = Math.abs(foot(i, k).x - x);
      if (d < near && ok(k)) { near = d; best = k; }
    }
    return { slot: best, d: near };
  }
  /** Same as hitTest, in board pixels. */
  function find(x, y) {
    if (held) {
      // Aim with the item people are looking at, then with the finger itself.
      const tries = mouse ? [y] : [y - .6 * S, y];
      let first = null;
      for (const ty of tries) {
        const i = shelfAt(x, ty);
        if (i < 0) continue;
        const free = slotNear(i, x, k => isFree(i, k));
        if (free.slot >= 0) return { shelf: i, slot: free.slot };
        first ??= { shelf: i, slot: slotNear(i, x, () => true).slot };
      }
      return first;
    }
    const i = shelfAt(x, y);
    if (i < 0) return null;
    const near = slotNear(i, x, () => true);
    if (!picked && !game.shelves[i].layers[0][near.slot]) {
      const full = slotNear(i, x, k => game.shelves[i].layers[0][k]);
      if (full.d < .85 * S) return { shelf: i, slot: full.slot };
    }
    return { shelf: i, slot: near.slot };
  }

  // ---------- hint ----------
  function clearHint() {
    if (!hinted) return;
    slotAt(hinted.from)?.front.el.classList.remove('gv-hint');
    slotAt(hinted.to)?.el.classList.remove('gv-goal');
    hinted = null;
  }

  // ---------- engine events ----------
  function apply(events, next = game) {
    game = next;
    const list = Array.isArray(events) ? events : [];
    const origin = held && { pos: held.pos, ...handPose() };
    clearHint();
    select(null);
    if (held) letGo();
    if (!S) { showAll(); return Promise.resolve(); }
    forget();

    const free = shelves.map(() => 0);      // when each shelf is done with its current step
    const shown = new Map();                // shelves whose next layer came forward -> when
    let flight = null, end = 0, lastMatch = 0, mixed = false;
    if (calm) {
      list.forEach(e => e.type === 'reveal' && bringForward(shelves[e.shelf]));
      showAll();
      return Promise.resolve();
    }

    list.forEach((e, n) => {
      if (e.type === 'move') {
        const to = foot(e.to.shelf, e.to.slot, 110);       // a moving shelf will be a little further on
        const dragged = origin && origin.pos.shelf === e.from.shelf && origin.pos.slot === e.from.slot;
        const from = dragged ? origin : { ...foot(e.from.shelf, e.from.slot), s: 1.06 };
        const far = Math.hypot(to.x - from.x, to.y - from.y) / S;
        const ms = dragged ? Math.min(130, 60 + far * 25) : Math.min(230, 130 + far * 16);
        const matched = list[n + 1]?.type === 'match' && list[n + 1].shelf === e.to.shelf;
        flight = { ...e.to, ms, matched, el: fly(e.parcel ? PARCEL : e.item, from, to, ms, !matched) };
        if (e.parcel) burst(to.x, to.y - .6 * S, ms, 4);
        free[e.to.shelf] = ms;
        end = Math.max(end, ms);
      } else if (e.type === 'match') {
        const start = free[e.shelf], second = shown.has(e.shelf);
        for (let k = 0; k < 3; k++) {
          const f = foot(e.shelf, k, start + 110);
          let el;
          if (flight?.matched && flight.shelf === e.shelf && flight.slot === k) { el = flight.el; flight.matched = false; }
          else {
            el = ghost(e.item);
            el.style.transform = at(f.x, f.y);
            // A ready-made set that has only just been revealed slides forward first.
            if (second) play(el, [{ transform: at(f.x, f.y - up(), BACK_SCALE), opacity: 1 }, { transform: at(f.x, f.y), opacity: 1 }], { duration: 150, delay: start - 150 });
          }
          pop(el, f.x, f.y, start + k * 18);
        }
        lastMatch = start;
        free[e.shelf] = start + 150;
        shown.delete(e.shelf);
        end = Math.max(end, start + 300);
      } else if (e.type === 'reveal') {
        bringForward(shelves[e.shelf]);
        shown.set(e.shelf, free[e.shelf]);
        free[e.shelf] += 170;
        end = Math.max(end, free[e.shelf] + 40);
      } else if (e.type === 'lock' || e.type === 'unlock') {
        const v = shelves[e.shelf], t = lastMatch + 160;
        if (!v.shutter) return;
        if (e.type === 'lock') {
          anim(v.shutter.querySelector('.gv-lock'), [{ transform: 'none' }, { transform: 'scale(1.25) rotate(-8deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], { duration: 260, delay: t });
        } else {
          v.num.textContent = '';
          const seen = { visibility: 'visible' };
          // All three end together: once they stop, the shutter is hidden by its class.
          const gone = { transform: 'translateY(40%) scale(.7) rotate(25deg)', opacity: 0 };
          anim(v.shutter.querySelector('.gv-lock'), [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.3) rotate(-10deg)', opacity: 1, offset: .25 }, { ...gone, offset: .5 }, gone], { duration: 500, delay: t });
          anim(v.shutter, [seen, seen], { duration: 500, delay: t });
          anim(v.shutter.firstChild, [{ transform: 'none' }, { transform: 'none', offset: .32 }, { transform: 'translateY(4%)', offset: .42, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: 'translateY(-101%)', offset: .98 }, { transform: 'translateY(-101%)' }], { duration: 500, delay: t, easing: 'linear' });
          end = Math.max(end, t + 500);
        }
      } else if (e.type === 'remove') {
        e.at.forEach((p, k) => {
          const v = shelves[p.shelf], f = seenFoot(p.shelf, Math.min(p.slot, v.w - 1));
          const rise = p.layer ? up() / S : 0, el = ghost(e.item);
          el.style.transform = at(f.x, f.y - rise * S);
          pop(el, f.x, f.y - rise * S, k * 60, .4);
          free[p.shelf] = Math.max(free[p.shelf], k * 60 + 150);
        });
        lastMatch = 120;
        end = 440;
      } else if (e.type === 'shuffle') mixed = true;
    });

    shelves.forEach((v, i) => {
      const fresh = render(i), when = shown.get(i);
      if (when != null) {
        v.slots.forEach((s, k) => s.front.id && anim(s.front.el, [{ transform: back(), opacity: 1 }, { transform: at(0, 0, 1.03), opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }], { duration: 230, delay: when + k * 15 }));
        fresh.back.forEach(b => b.id && anim(b.el, [{ transform: at(0, -up() * 1.6, BACK_SCALE * .9), opacity: 0 }, { transform: back(), opacity: 1 }], { duration: 220, delay: when + 60 }));
      } else if (mixed) {
        v.slots.forEach(s => {
          const d = (v.x + v.y) / (bw + bh) * 160;
          if (s.front.id) anim(s.front.el, [{ transform: 'scale(.2) rotate(-25deg)', opacity: 0 }, { transform: 'scale(1.08) rotate(3deg)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 280, delay: d });
        });
        end = 440;
      }
    });
    // The real item waits, unseen, for its stand-in to land.
    if (flight && slotAt(flight).front.id && !shown.has(flight.shelf)) {
      settle(slotAt(flight).front.el, flight.ms);
      end = Math.max(end, flight.ms + 190);
    }
    if (list.some(e => e.type === 'win')) {
      shelves.forEach(v => anim(v.el.firstChild, [{ opacity: 1 }, { opacity: .55 }, { opacity: 1 }], { duration: 420, delay: end + v.x / bw * 200 }));
      end += 250;
    }
    return wait(end);
  }

  function select(pos) {
    if (picked) slotAt(picked)?.el.classList.remove('gv-pick');
    picked = pos ? { ...pos } : null;
    if (picked) { clearHint(); slotAt(picked)?.el.classList.add('gv-pick'); }
  }

  // ---------- start ----------
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  addEventListener('scroll', forget, { passive: true, capture: true });
  addEventListener('resize', forget, { passive: true });
  resize();
  showAll();

  return {
    el: root,
    hitTest(cx, cy) {
      if (!S) return null;
      const b = box();
      return find(cx - b.left, cy - b.top);
    },
    itemEl(pos) {
      if (held && held.pos.shelf === pos.shelf && held.pos.slot === pos.slot) return handItem;
      const s = slotAt(pos);
      return s?.front.id ? s.front.el : null;
    },
    slotEl: pos => slotAt(pos)?.el ?? null,
    lift(pos, pointerType) {
      mouse = pointerType === 'mouse';
      if (held) letGo();
      const s = slotAt(pos);
      if (!s?.front.id || !S) return;
      clearHint();
      select(null);
      forget();
      box();
      running.get(s.front.el)?.cancel();     // it may still be landing or sliding forward
      handItem.firstChild.src = s.front.id === PARCEL ? PARCEL : itemURL(s.front.id);
      s.front.el.classList.add('gv-away');
      held = { pos: { ...pos }, id: s.front.id, x: null, y: null, dx: 0, dy: 0, since: 0 };
      const f = foot(pos.shelf, pos.slot);
      hand.style.transform = `translate(${px(f.x)},${px(f.y - .12 * S)})`;
      fx.append(hand);
      anim(handItem, [{ transform: at(0, .12 * S, 1) }, { transform: at(0, 0, LIFTED) }], { duration: 110 });
    },
    dragTo(cx, cy) {
      if (!held) return;
      const b = box(), x = cx - b.left, y = cy - b.top, foothold = y + ride();
      if (held.x == null) {
        // Ease from the shelf to the finger once, then follow it exactly.
        const f = foot(held.pos.shelf, held.pos.slot);
        held.dx = f.x - x; held.dy = f.y - foothold; held.since = performance.now();
        anim(handItem, [{ transform: at(held.dx, held.dy, 1) }, { transform: at(0, 0, LIFTED) }], { duration: 110, easing: 'ease-out' });
      }
      held.x = x; held.y = foothold;
      hand.style.transform = `translate(${px(x)},${px(foothold)})`;
      const t = find(x, y);
      aim(t && isFree(t.shelf, t.slot) ? t : null);
    },
    drop(accepted) {
      if (!held) return;
      if (accepted) {
        // apply() follows at once and takes over from here. If it does not, the item goes home.
        const mine = held;
        aim(null);
        queueMicrotask(() => { if (held === mine && !dead) this.drop(false); });
        return;
      }
      const { pos, id } = held, from = handPose(), to = seenFoot(pos.shelf, pos.slot, 180);
      letGo();
      if (calm) return;
      const ms = Math.min(210, 90 + Math.hypot(to.x - from.x, to.y - from.y) / S * 22);
      fly(id, from, to, ms);
      settle(slotAt(pos).front.el, ms);
    },
    select,
    hint(from, to) {
      clearHint();
      select(null);
      hinted = { from: { ...from }, to: { ...to } };
      slotAt(from)?.front.el.classList.add('gv-hint');
      slotAt(to)?.el.classList.add('gv-goal');
      return reachable(from) && reachable(to);
    },
    reachable,
    beltEl: i => shelves[i]?.belt?.el ?? null,
    /** Stop or start everything that moves by itself: the pause dialog, a hidden page, the end of a level. */
    setRunning(on) {
      if (going === on) return;
      going = on;
      for (const a of [...belts.flatMap(b => b.anims), ...shelves.map(v => v.door?.anim)]) if (a) { if (on) a.play(); else a.pause(); }
    },
    clearHint,
    apply,
    sync(next = game) {
      game = next;
      stopAll();
      clearHint();
      select(null);
      shelves.forEach((_, i) => {
        for (const it of render(i).front) {
          if (it.id && S) anim(it.el, [{ transform: at(0, 0, .8), opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 150 });
        }
      });
    },
    resize,
    destroy() {
      dead = true;
      ro.disconnect();
      removeEventListener('scroll', forget, { capture: true });
      removeEventListener('resize', forget);
      stopAll();
      belts.forEach(b => b.anims.forEach(a => a.cancel()));
      shelves.forEach(v => v.door?.anim?.cancel());
      for (const w of waits) { clearTimeout(w.id); w.resolve(); }
      waits.clear();
      ready.length = 0;
      root.remove();
    },
  };
}
