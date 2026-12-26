// Turns pointers and keys into moves. Two ways to play, always both on:
// drag an item to a free slot, or tap an item and then tap a free slot.
import { h } from '../../shared/ui.js';

const DRAG_START = { mouse: 4, pen: 6, touch: 8 };
const WOBBLE = 16;      // a press that never strays further than this is still a tap
const HOLD_MS = 400;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const same = (a, b) => !!a && !!b && a.shelf === b.shelf && a.slot === b.slot;

/** Extras beyond the contract, all optional: onReject(), onUndo(), describe(pos) for screen readers. */
export function attachInput(view, { canTake, canMove, onMove, onLift, onReject, onUndo, describe }) {
  const el = view.el;
  const off = new AbortController();
  const on = (target, type, fn, opts) => target.addEventListener(type, fn, { signal: off.signal, ...opts });
  let enabled = true;
  let press = null;     // the one pointer being followed: { id, x, y, from, far, dragging, before }
  let selected = null;  // item picked by tap or Enter
  let cursor = null;    // keyboard position
  let ringEl = null;

  el.style.touchAction = 'none';
  el.tabIndex = 0;
  const live = h('div', { class: 'gs-sr', 'aria-live': 'polite' });
  el.after(live);

  function select(pos) {
    if (same(selected, pos) || (!selected && !pos)) return;
    selected = pos;
    view.select(pos);
  }

  /** A tap or Enter on `pos`, given what was selected before the press. */
  function choose(pos, before, lifted = false) {
    if (before && pos && canMove(before, pos)) {
      select(null);
      onMove(before, pos);
    } else if (pos && !same(before, pos) && canTake(pos)) {
      select(pos);
      if (!lifted) onLift?.(pos);
    } else {
      select(null);
    }
  }

  /** Forget the current press and selection, putting any lifted item back. */
  function cancel() {
    const p = press;
    press = null;
    if (p?.dragging) view.drop(false);
    select(null);
  }

  on(el, 'pointerdown', e => {
    // Second fingers and right clicks are ignored, the first finger keeps its item.
    if (!enabled || press || e.button !== 0) return;
    hideRing();
    const from = view.hitTest(e.clientX, e.clientY);
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, from, far: 0, dragging: false, before: selected, at: e.timeStamp };
    try { el.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
    // Light the item up straight away so the touch feels answered.
    if (from && canTake(from)) {
      if (!same(from, selected)) onLift?.(from);
      select(from);
    }
  });

  on(el, 'pointermove', e => {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    p.far = Math.max(p.far, Math.hypot(e.clientX - p.x, e.clientY - p.y));
    if (!p.dragging) {
      if (p.far < (DRAG_START[e.pointerType] ?? 8) || !p.from || !canTake(p.from)) return;
      p.dragging = true;
      select(null);
      view.lift(p.from, e.pointerType);
    }
    view.dragTo(e.clientX, e.clientY);
  });

  on(el, 'pointerup', e => {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    const to = p.dragging ? view.hitTest(e.clientX, e.clientY) : null;
    // Holding still while a moving shelf slides underneath is a drop too, however little the finger moved.
    const waited = !!to && to.shelf !== p.from.shelf && e.timeStamp - p.at > HOLD_MS;
    if (p.dragging && (p.far > WOBBLE || waited)) {
      press = null;
      const ok = !!to && canMove(p.from, to);
      view.drop(ok);
      if (ok) onMove(p.from, to);
      else if (to && to.shelf !== p.from.shelf) onReject?.();
      return;
    }
    press = null;
    if (p.dragging) view.drop(false);
    if (p.far <= WOBBLE) choose(p.from, p.before, true);
  });

  const lost = e => { if (press && e.pointerId === press.id) cancel(); };
  on(el, 'pointercancel', lost);
  on(el, 'lostpointercapture', lost);
  for (const type of ['contextmenu', 'dragstart', 'selectstart']) on(el, type, e => e.preventDefault());

  // --- keyboard ---
  function hideRing() {
    ringEl?.classList.remove('gs-ring');
    ringEl = null;
  }
  function showRing() {
    hideRing();
    ringEl = view.slotEl(cursor);
    ringEl?.classList.add('gs-ring');
    if (describe) live.textContent = describe(cursor);
  }
  function slots() {
    const list = [];
    for (let shelf = 0, s; (s = view.slotEl({ shelf, slot: 0 })); shelf++) {
      for (let slot = 0; s; s = view.slotEl({ shelf, slot: ++slot })) {
        const r = s.getBoundingClientRect();
        list.push({ shelf, slot, x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }
    }
    return list;
  }
  function step([dx, dy]) {
    const all = slots();
    const here = all.find(s => same(s, cursor));
    if (!here) {
      cursor = all[0] ?? null;
    } else {
      // Nearest slot that way, with sideways distance counting for more so the ring keeps to its row.
      let best = Infinity;
      for (const s of all) {
        const ahead = (s.x - here.x) * dx + (s.y - here.y) * dy;
        const aside = Math.abs((s.x - here.x) * dy) + Math.abs((s.y - here.y) * dx);
        if (ahead > 2 && ahead + aside * 3 < best) { best = ahead + aside * 3; cursor = { shelf: s.shelf, slot: s.slot }; }
      }
    }
    if (cursor) showRing();
  }

  on(document, 'keydown', e => {
    if (!enabled || press || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    // Buttons keep their own keys; the board gets the rest.
    const elsewhere = e.target !== el && e.target !== document.body;
    if (e.key === 'u' || e.key === 'U') onUndo?.();
    else if (e.key === 'Escape') cancel();
    else if (ARROWS[e.key]) { el.focus({ preventScroll: true }); step(ARROWS[e.key]); }
    else if (elsewhere) return;
    else if (e.key === 'Enter' || e.key === ' ') {
      if (cursor) { choose(cursor, selected); showRing(); } else step([1, 0]);
    } else return;
    e.preventDefault();
  });
  on(el, 'blur', hideRing);

  return {
    setEnabled(value) { enabled = value; if (!value) { cancel(); hideRing(); } },
    cancel,
    destroy() { cancel(); off.abort(); hideRing(); live.remove(); },
  };
}
