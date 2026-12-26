// Gentle first-time tips for Shelf Sort. Nothing here ever takes a touch away from the board.
import { h, reducedMotion } from '../../shared/ui.js';
import { load, update } from '../../shared/store.js';
import { canMove, itemAt } from './engine.js';
import { findHint } from './hint.js';

const KEY = 'goods:tips';
const START_MS = 450;     // let the board settle before measuring it
const READ_MS = 2500;     // a tip stays at least this long, however fast they play
const PAIR = 'Put matching items on one shelf.';
const HAND = '<svg viewBox="0 0 48 54" aria-hidden="true"><path d="M19 7a5 5 0 0 1 10 0v15l9 2.4a7 7 0 0 1 5 7.8l-1.5 9.8A10 10 0 0 1 31.6 50.5H24a10 10 0 0 1-8.2-4.3L6.5 32.8a4.4 4.4 0 0 1 6.6-5.7L19 32z" fill="#fff" stroke="#2b2140" stroke-width="2.5" stroke-linejoin="round"/></svg>';

const sameOn = (g, p, item) => g.shelves[p.shelf].layers[0].filter(v => v === item).length;

/** The move to show: one that finishes a set now, else the next step of a real solution. Null if there is none. */
export function helpfulMove(g) {
  const spots = g.shelves.flatMap((s, shelf) => s.layers[0].map((_, slot) => ({ shelf, slot })));
  for (const from of spots) for (const to of spots) {
    if (from.shelf === to.shelf || !canMove(g, from, to)) continue;
    const item = itemAt(g, from);
    if (sameOn(g, to, item) === 2) return { from, to, item, text: 'Drag this over to make three the same.' };
  }
  const step = findHint(g)?.[0];
  if (!step || !canMove(g, step.from, step.to)) return null;
  const item = itemAt(g, step.from);
  return { ...step, item, text: sameOn(g, step.to, item) ? PAIR : 'Drag this over to make some room.' };
}

const lockText = n => `Locked. Make ${n} more ${n === 1 ? 'set' : 'sets'} anywhere to open it.`;
// Each tip finds its own shelf in the level, so new levels never need a list of numbers here.
const TIPS = {
  belt: { find: (s, d, l) => !!l.belts?.some(b => l.shelves[b.shelves[0]] === d), text: () => 'These shelves keep moving. Wait and they come round again.' },
  door: { find: (s, d) => !!d.door, text: () => 'This door opens and shuts by itself.' },
  key: { find: s => s.lock > 0 && !!s.key, text: () => 'Match three of the item shown to open this.', done: 'unlock' },
  parcel: { find: s => !s.lock && !!s.parcels?.[0].some(Boolean), text: () => 'A wrapped surprise! Move it to see what is inside.' },
  dark: { find: (s, d) => !s.lock && !!d.dark, text: () => 'Too dark to see what is behind here.' },
  lock: { find: s => s.lock > 0 && !s.key, text: s => lockText(s.lock), done: 'unlock' },
  dispenser: { find: s => s.w === 1 && !s.lock, text: () => 'Take from here, but nothing goes back in.' },
  layer: { find: s => s.w === 3 && !s.lock && s.layers.length > 1, text: () => 'More behind! Empty this shelf to reach them.', done: 'reveal' },
};

export function maybeTutorial(n, { host, view, g, level }) {
  const seen = load(KEY, {});
  const fits = (k, i) => TIPS[k].find(g.shelves[i], level.shelves[i], level);
  const where = k => {
    const all = g.shelves.map((_, i) => i).filter(i => fits(k, i));
    return all.find(i => k === 'belt' || !view.beltEl(i)) ?? -1;   // a tip about one shelf needs it to stand still
  };
  const queue = n === 1 && !seen.drag ? ['drag']
    : Object.keys(TIPS).filter(k => !seen[k] && where(k) >= 0);
  if (!queue.length) return null;

  const tail = h('i');
  const words = h('span');
  const bubble = h('div', { class: 'tut-bubble', role: 'status' }, words, tail);
  const rings = [h('div', { class: 'tut-ring' }), h('div', { class: 'tut-ring' })];
  const ghost = h('div', { class: 'tut-ghost', 'aria-hidden': 'true', html: HAND });
  const picture = h('img', { alt: '' });
  const layer = h('div', { class: 'tut' }, rings, bubble, ghost);

  let kind = null, shelf = -1, plan = null, praise = false, shownAt = 0, box = null, anim = null, dead = false;
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const stop = id => { clearTimeout(id); timers.delete(id); };

  // ---- Where things are ----
  const rect = el => el?.getBoundingClientRect();
  const grow = (r, by) => ({ left: r.left - by, top: r.top - by, right: r.right + by, bottom: r.bottom + by });
  const union = rs => ({
    left: Math.min(...rs.map(r => r.left)), top: Math.min(...rs.map(r => r.top)),
    right: Math.max(...rs.map(r => r.right)), bottom: Math.max(...rs.map(r => r.bottom)),
  });
  const shelfRect = i => {
    if (kind === 'belt') return rect(view.beltEl(i));
    const rs = g.shelves[i].layers[0].map((_, slot) => rect(view.slotEl({ shelf: i, slot }))).filter(r => r?.width);
    return rs.length ? union(rs) : null;
  };
  const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
    * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

  function ring(el, r) {
    el.classList.toggle('on', !!r);
    if (!r) return;
    const b = grow(r, 4);
    el.style.width = `${b.right - b.left}px`;
    el.style.height = `${b.bottom - b.top}px`;
    el.style.transform = `translate(${b.left}px,${b.top}px)`;
  }

  // Try the bubble all over the play area and keep the spot that hides least. `keep` must stay visible.
  function placeBubble(keep, soft, near) {
    const area = rect(host);
    const mid = (near.left + near.right) / 2;
    const items = [];
    g.shelves.forEach((s, i) => s.layers[0].forEach((v, slot) => {
      const r = v !== null && rect(view.itemEl({ shelf: i, slot }));
      if (r) items.push(r);
    }));
    const buttons = [...document.querySelectorAll('button, a[href]')].map(rect).filter(r => r.width);
    let best = null, low = Infinity;
    for (const width of ['', '144px']) { // the narrow shape fits beside a shelf on small phones
      bubble.style.maxWidth = width;
      const w = bubble.offsetWidth, ht = bubble.offsetHeight;
      const L = Math.max(8, area.left + 4), R = Math.max(L, Math.min(innerWidth - 8, area.right - 4) - w);
      const T = Math.max(8, area.top + 4), B = Math.max(T, Math.min(innerHeight - 8, area.bottom - 4) - ht);
      const clamp = x => Math.max(L, Math.min(R, x));
      const xs = new Set([clamp(mid - w / 2), L, R, (L + R) / 2, clamp(near.left - w - 8), clamp(near.right + 8)]);
      for (let y = T; y <= B; y += 4) for (const x of xs) {
        const b = { left: x, top: y, right: x + w, bottom: y + ht };
        const hit = (list, weight) => list.reduce((sum, r) => sum + overlap(b, r) * weight, 0);
        const gap = Math.max(near.top - b.bottom, b.top - near.bottom, 0);
        const cost = hit(keep, 1000) + hit(buttons, 20) + hit(soft, 5) + hit(items, 1) + gap * 20
          + Math.abs(x + w / 2 - mid) + (width ? 150 : 0);
        if (cost < low) { low = cost; best = b; best.width = width; }
      }
    }
    box = best;
    bubble.style.maxWidth = best.width;
    bubble.style.transform = `translate(${best.left}px,${best.top}px)`;
    const above = near.top - best.bottom, below = best.top - near.bottom;
    const close = Math.max(above, below);
    const reach = mid > best.left + 16 && mid < best.right - 16;
    tail.className = close >= 2 && close < 40 && reach ? (above > below ? 'down' : 'up') : '';
    tail.hidden = !tail.className;
    tail.style.transform = `translateX(${mid - best.left}px) rotate(45deg)`;
  }

  function place() {
    if (dead || !kind || praise) return;
    if (kind === 'drag') { placeDrag(); return; }
    const r = shelfRect(shelf);
    if (!r) { close(); return; }
    ring(rings[0], r);
    placeBubble([grow(r, 6)], [], grow(r, 6));
  }

  // ---- The drag shown on level 1 ----
  function placeDrag() {
    anim?.cancel();
    anim = null;
    plan = helpfulMove(g);
    const a = plan && rect(view.itemEl(plan.from)), b = plan && rect(view.slotEl(plan.to));
    ring(rings[0], a);
    ring(rings[1], b);
    ghost.hidden = !a || !b;
    say(plan?.text ?? PAIR);
    if (ghost.hidden) {
      const v = rect(view.el);
      placeBubble([], [], v);
      return;
    }
    // The finger touches low on the item, so the item itself stays in view.
    const at = r => ({ x: (r.left + r.right) / 2, y: r.top + r.height * .62 });
    const p = at(a), q = at(b);
    ghost.firstChild.style.transform = 'translate(-24px,-3px)';
    const el = view.itemEl(plan.from);
    const src = (el.matches('img') ? el : el.querySelector('img'))?.src;
    if (src) {
      picture.src = src;
      Object.assign(picture.style, { width: `${a.width}px`, height: `${a.height}px`, transform: `translate(${-a.width / 2}px,${-a.height * .62}px)` });
      ghost.prepend(picture);
      ghost.lastChild.style.transform = 'translate(-24px,-3px)';
    } else picture.remove();
    const target = shelfRect(plan.to.shelf) ?? b;
    const handAt = c => ({ left: c.x - 24, top: c.y, right: c.x + 26, bottom: c.y + 54 });
    placeBubble([grow(target, 6), grow(a, 6)], [handAt(p), handAt(q)], grow(target, 6));

    const spot = (c, s = 1) => `translate(${c.x}px,${c.y}px) scale(${s})`;
    picture.hidden = reducedMotion();
    if (reducedMotion()) {
      ghost.style.transform = spot(p);
      ghost.style.opacity = 1;
      return;
    }
    run([
      { transform: spot(p, 1.25), opacity: 0 },
      { transform: spot(p, 1), opacity: 1, offset: .14 },
      { transform: spot(p, 1), opacity: 1, offset: .24, easing: 'cubic-bezier(.45,0,.3,1)' },
      { transform: spot(q, 1), opacity: 1, offset: .72 },
      { transform: spot(q, 1), opacity: 1, offset: .84 },
      { transform: spot(q, 1.2), opacity: 0 },
    ]);
  }
  function run(frames) {
    const mine = anim = ghost.animate(frames, { duration: 2300, easing: 'ease-out' });
    mine.onfinish = () => later(() => {
      if (anim !== mine || dead) return;
      // Undo and shuffle can change the board without telling us, so check the move before repeating it.
      if (canMove(g, plan.from, plan.to) && itemAt(g, plan.from) === plan.item) run(frames);
      else place();
    }, 700);
  }

  // ---- Showing and putting away ----
  function say(text) { if (words.textContent !== text) words.textContent = text; }

  function next() {
    kind = queue.shift() ?? null;
    if (!kind) { destroy(); return; }
    if (kind !== 'drag') {
      shelf = where(kind);
      if (shelf < 0) { next(); return; } // dealt with already; leave it for a later level
      say(TIPS[kind].text(g.shelves[shelf]));
    }
    shownAt = performance.now();
    layer.hidden = false;
    place();
    if (kind) bubble.classList.add('on');
  }

  function clearMarks() {
    anim?.cancel();
    anim = null;
    ghost.style.opacity = 0;
    rings.forEach(r => ring(r, null));
  }

  function close() {
    if (!kind) return;
    const k = kind;
    kind = null;
    box = null;
    praise = false;
    update(KEY, {}, s => ({ ...s, [k]: 1 }));
    clearMarks();
    bubble.classList.remove('on');
    later(queue.length ? next : destroy, 300 + (queue.length ? 300 : 0));
  }

  let settling = 0;
  const replace = ms => { stop(settling); settling = later(place, ms); };

  function onDown(e) {
    if (!kind) return;
    if (box && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom) { close(); return; }
    if (view.el.contains(e.target)) layer.classList.add('busy');
  }
  const onUp = () => layer.classList.remove('busy');
  const watch = new ResizeObserver(() => { if (kind) replace(120); });

  function destroy() {
    if (dead) return;
    // Leaving after having had time to read it counts as seen.
    if (kind && kind !== 'drag' && performance.now() - shownAt > READ_MS) update(KEY, {}, s => ({ ...s, [kind]: 1 }));
    dead = true;
    kind = null;
    anim?.cancel();
    timers.forEach(clearTimeout);
    watch.disconnect();
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointerup', onUp, true);
    document.removeEventListener('pointercancel', onUp, true);
    layer.remove();
  }

  layer.hidden = true;
  document.body.append(layer);
  document.addEventListener('pointerdown', onDown, { capture: true, passive: true });
  document.addEventListener('pointerup', onUp, true);
  document.addEventListener('pointercancel', onUp, true);
  watch.observe(host);
  watch.observe(view.el);
  later(next, START_MS);

  function onEvents(events) {
    if (dead || !Array.isArray(events) || !events.length) return;
    const has = type => events.some(e => e.type === type);
    if (has('win') || has('stuck')) { queue.length = 0; if (kind) close(); else destroy(); return; }
    if (!kind) { if (queue[0] === 'drag' && has('match')) { update(KEY, {}, s => ({ ...s, drag: 1 })); destroy(); } return; }
    if (praise) return;
    if (kind === 'drag') {
      if (!has('match')) { clearMarks(); replace(450); return; }
      praise = true;
      stop(settling);
      clearMarks();
      say('Lovely! Clear every shelf to win.');
      tail.hidden = true;
      later(close, 2200);
      return;
    }
    const tip = TIPS[kind];
    if (tip.done && events.some(e => e.type === tip.done && e.shelf === shelf)) { close(); return; }
    if (!fits(kind, shelf)) { close(); return; }
    if (has('move') && performance.now() - shownAt > READ_MS) { close(); return; }
    if (kind === 'lock' && has('lock')) say(lockText(g.shelves[shelf].lock));
  }

  return { onEvents, destroy };
}
