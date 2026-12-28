// Small movements for a drawn character. Nothing runs between them.
import { reducedMotion } from '../../shared/ui.js';

export function hop(el) {
  if (reducedMotion()) return;
  el.getAnimations().forEach(a => a.cancel());
  el.animate({ transform: ['none', 'scale(1.05, .94)', 'translateY(-5%) scale(.97, 1.03)', 'scale(1.03, .97)', 'none'] }, { duration: 340, easing: 'ease-out' });
}
export function wave(el) {
  const arm = el.querySelector('.pc-arm-right');
  if (!arm || reducedMotion()) return;
  const at = d => `rotate(${d}deg)`;
  arm.animate({ transform: [at(0), at(-112), at(-90), at(-112), at(-90), at(-112), at(0)] }, { duration: 1700, easing: 'ease-in-out' });
}
/** Blinks now and then while the page is on screen. */
export function blinking(el) {
  let timer = 0;
  const next = () => { timer = setTimeout(blink, 2500 + Math.random() * 3500); };
  const blink = () => {
    el.querySelector('.pc-eyes')?.animate({ transform: ['none', 'scaleY(.1)', 'none'] }, { duration: 170 });
    next();
  };
  const watch = () => { clearTimeout(timer); if (!document.hidden && !reducedMotion()) next(); };
  document.addEventListener('visibilitychange', watch);
  watch();
  return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', watch); };
}
