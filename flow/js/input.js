// Turns pointers and keys into board cells. Knows nothing about the rules.
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/**
 * handlers: { onBegin(cell) -> bool, onDrag(cell), onEnd() }
 * Optional: size { w, h } turns on the keyboard cursor, onUndo() handles the U key,
 * and onDrag may return false when the line could not reach the cell, so the cursor stays put.
 */
export function attachInput(view, handlers) {
  const { onBegin, onDrag, onEnd, onUndo, size } = handlers;
  const el = view.el, ac = new AbortController(), opts = { signal: ac.signal };
  let enabled = true, pointer = null, keyDrawing = false, last = null;
  let cursor = null, cursorEl = null;

  function follow(e) {
    // The browser may bundle several finger positions into one event; use them all or corners get cut.
    const points = e.getCoalescedEvents?.() ?? [];
    for (const p of points.length ? points : [e]) {
      const cell = view.cellAt(p.clientX, p.clientY);
      if (cell === null || cell === last) continue;
      last = cell;
      onDrag(cell);
    }
  }
  function stop() {
    pointer = null; last = null;
    view.finger(null);
    onEnd();
  }
  function endKeys() {
    if (!keyDrawing) return;
    keyDrawing = false;
    cursorEl?.classList.remove('drawing');
    onEnd();
  }

  el.addEventListener('pointerdown', e => {
    if (!enabled || pointer !== null || e.button !== 0) return;
    e.preventDefault();
    endKeys();
    showCursor(false);
    const cell = view.cellAt(e.clientX, e.clientY);
    if (cell === null || !onBegin(cell)) return;
    pointer = e.pointerId; last = cell;
    try { el.setPointerCapture(pointer); } catch { /* pointer already gone */ }
    view.finger(e.clientX, e.clientY);
  }, opts);
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer) return;
    follow(e);
    if (pointer !== null) view.finger(e.clientX, e.clientY);
  }, opts);
  el.addEventListener('pointerup', e => {
    if (e.pointerId !== pointer) return;
    follow(e);
    stop();
  }, opts);
  // A cancelled touch may report nonsense coordinates, so keep what was drawn and stop there.
  for (const type of ['pointercancel', 'lostpointercapture']) {
    el.addEventListener(type, e => { if (e.pointerId === pointer) stop(); }, opts);
  }
  // Turning the phone moves the board under the finger, so finish the line where it was.
  addEventListener('resize', () => { if (pointer !== null) stop(); }, opts);
  // iOS shows its text magnifier on a double tap and hold unless the touch itself is refused.
  el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { ...opts, passive: false });
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) el.addEventListener(type, e => e.preventDefault(), opts);

  function showCursor(on) {
    if (!on) { cursorEl?.remove(); return; }
    if (!cursorEl) {
      cursorEl = document.createElement('div');
      cursorEl.className = 'fl-cursor';
      cursorEl.style.width = `${100 / size.w}%`;
      cursorEl.style.height = `${100 / size.h}%`;
    }
    if (!cursorEl.isConnected) el.append(cursorEl);
    cursorEl.classList.toggle('drawing', keyDrawing);
    cursorEl.style.transform = `translate(${cursor % size.w * 100}%, ${Math.floor(cursor / size.w) * 100}%)`;
  }

  function onKey(e) {
    if (!enabled || pointer !== null || e.altKey || document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.target.closest?.('input, textarea, select')) return;
    if (key === 'u' && !mod || key === 'z' && mod && !e.shiftKey) {
      if (!onUndo) return;
      e.preventDefault();
      endKeys();
      onUndo();
      return;
    }
    if (mod) return;
    const dir = ARROWS[e.key];
    if (dir) {
      e.preventDefault();
      if (document.activeElement !== el) el.focus({ preventScroll: true });
      if (cursor === null) cursor = 0;
      else if (cursorEl?.isConnected) {
        const x = cursor % size.w + dir[0], y = Math.floor(cursor / size.w) + dir[1];
        if (x < 0 || y < 0 || x >= size.w || y >= size.h) return;
        const next = y * size.w + x;
        if (!keyDrawing || onDrag(next) !== false) cursor = next;
      }
      showCursor(true);
    } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && cursorEl?.isConnected && !e.target.closest?.('button, a')) {
      e.preventDefault();
      if (keyDrawing) endKeys();
      else { keyDrawing = onBegin(cursor); showCursor(enabled); }
    }
  }
  if (size) {
    el.tabIndex = 0;
    document.addEventListener('keydown', onKey, opts);
  }

  return {
    setEnabled(on) {
      enabled = on;
      if (on) return;
      // The caller has already settled the line, so only forget about it here.
      pointer = null; last = null; keyDrawing = false;
      view.finger(null);
      showCursor(false);
    },
    destroy() { ac.abort(); cursorEl?.remove(); },
  };
}
