// The flag being worked out: only the parts that match a guess are drawn.
import { h, reducedMotion } from '../../shared/ui.js';
import { W, H, join, trim } from './match.js';

export function createBoard(host, img) {
  const el = h('div', { class: 'fg-flag', role: 'img', 'aria-label': 'The hidden flag' });
  host.append(el);
  const stencil = h('canvas', { width: W, height: H }), sctx = stencil.getContext('2d');
  let layer = null, shown = null;      // shown: a mask, or true for the whole flag

  function paint(what) {
    const width = Math.min(1600, Math.max(W, Math.round(el.clientWidth * Math.min(devicePixelRatio || 1, 3))));
    const c = h('canvas', { width, height: Math.round(width * .75) }), ctx = c.getContext('2d');
    if (what !== true) {
      const px = sctx.createImageData(W, H);
      const parts = trim(what);
      for (let i = 0; i < parts.length; i++) if (parts[i]) px.data[i * 4 + 3] = 255;
      sctx.putImageData(px, 0, 0);
      ctx.drawImage(stencil, 0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'source-in';
    }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function put(what, fade) {
    const next = paint(what), old = layer;
    el.append(next);
    layer = next;
    shown = what;
    if (!fade || reducedMotion()) { old?.remove(); return; }
    // The old layer stays underneath until the new parts have faded in.
    next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' }).finished.then(() => old?.remove(), () => {});
  }
  let width = 0;
  const watch = new ResizeObserver(() => {
    if (Math.abs(el.clientWidth - width) < 2) return;
    width = el.clientWidth;
    if (shown) put(shown, false);
  });
  watch.observe(el);

  return {
    el,
    /** Shows the parts covered by any of these masks. */
    show(masks, fade = true) { put(join(masks), fade && !el.classList.contains('one')); el.classList.remove('one'); },
    /** Shows what a single guess matched. */
    only(mask) { put(mask, false); el.classList.add('one'); },
    reveal(name, fade = true) { el.classList.remove('one'); el.classList.add('whole'); el.setAttribute('aria-label', `The flag of ${name}`); put(true, fade); },
    destroy() { watch.disconnect(); el.remove(); },
  };
}
