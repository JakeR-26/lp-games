// Two fingers, a trackpad or a mouse wheel, turned into "this much bigger or smaller".
/** onZoom(factor) is called as it happens, onEnd() when the fingers lift. Returns a function that stops listening. */
export function attachPinch(el, { onZoom, onEnd }) {
  const off = new AbortController(), at = new Map();
  const on = (type, fn) => el.addEventListener(type, fn, { signal: off.signal, passive: false });
  let gap = 0, rest = 0;
  const apart = () => { const [a, b] = at.values(); return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };

  on('pointerdown', e => {
    if (e.pointerType === 'mouse' || at.size === 2) return;
    at.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture(e.pointerId);
    if (at.size === 2) gap = apart();
  });
  on('pointermove', e => {
    if (!at.has(e.pointerId)) return;
    at.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (at.size < 2) return;
    const now = apart();
    onZoom(now / gap);
    gap = now;
  });
  const lift = e => { if (at.delete(e.pointerId) && at.size === 1) onEnd(); };
  on('pointerup', lift);
  on('pointercancel', lift);
  on('wheel', e => {
    e.preventDefault();
    const lines = e.deltaMode === 1 ? 20 : 1;
    // A trackpad pinch arrives as small steps with ctrlKey set.
    onZoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * lines)) * (e.ctrlKey ? 0.012 : 0.004)));
    clearTimeout(rest);
    rest = setTimeout(onEnd, 160);
  });
  return () => { off.abort(); clearTimeout(rest); };
}
