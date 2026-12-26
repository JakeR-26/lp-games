// Stops the phone's own swipe-to-go-back from starting while a level is on screen.
const EDGE = 32;   // px from either side where phones start listening for that swipe
const CONTROLS = 'button, a, input, label, select';

/** Returns a function that lets swipes through again. */
export function blockSwipes() {
  let pressed = null;   // a control touched near the edge: blocking the swipe blocks its click too, so click it here
  const off = new AbortController();
  const on = (type, fn) => document.addEventListener(type, fn, { passive: false, signal: off.signal });
  on('touchstart', e => {
    pressed = null;
    if (e.touches.length > 1 || !e.cancelable) return;
    const x = e.touches[0].clientX, control = e.target.closest?.(CONTROLS);
    const edge = x < EDGE || x > innerWidth - EDGE;
    if (!edge && (control || !e.target.closest?.('.gs-play'))) return;
    e.preventDefault();
    pressed = control;
  });
  on('touchend', e => {
    const control = pressed, t = e.changedTouches[0];
    pressed = null;
    if (control && control.contains(document.elementFromPoint(t.clientX, t.clientY))) control.click();
  });
  on('touchcancel', () => { pressed = null; });
  return () => off.abort();
}
