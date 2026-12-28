// The ticket printer: a strip of paper tickets that comes out of the machine and hangs down, then is torn off and flies to your total.
import { h, reducedMotion } from '../../shared/ui.js';

const PEEK = .55, REST_S = .7;           // how much of the next ticket shows, and how long the strip hangs before it is torn off

/** paper: a picture of one ticket. goal: what the strip flies to. onCount(n) is told as each n tickets come out. */
export function createPrinter(paper, goal, { onCount, onTorn }) {
  const strip = h('div', { class: 'pg-strip', style: `background-image:url(${paper})` });
  const el = h('div', { class: 'pg-printer', 'aria-hidden': 'true' }, h('div', { class: 'pg-mouth' }, h('i')), strip);
  let tall = 62, room = 300, out = PEEK, to = PEEK, waiting = 0, speed = 0, still = 0, shown = -1;

  /** x and y of the mouth, how wide, and how far down there is to hang. */
  function place(x, y, wide, down) {
    el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; el.style.width = `${wide}px`;
    tall = Math.round(wide * 204 / 144); room = down; strip.style.backgroundSize = `${wide}px ${tall}px`; shown = -1; paint();
  }
  function paint() {
    if (out === shown) return;
    shown = out;
    strip.style.height = `${Math.min(room, out * tall)}px`; strip.style.backgroundPositionY = `${(out % 1) * tall}px`;
  }
  /** Print n tickets. seconds: how long to take, or as long as it needs. */
  function print(n, seconds = Math.max(.3, Math.min(2.2, n * .13))) {
    waiting += n; to = Math.max(to, out) + n; speed = waiting / seconds; still = 0;
  }
  function step(dt) {
    if (out < to) {
      // However many are won, the paper only runs as fast as the eye can follow.
      const before = waiting, done = Math.min(1, speed * dt / Math.max(waiting, .001));
      waiting = done === 1 ? 0 : waiting - speed * dt;
      out = waiting ? out + Math.min((to - out) * done, 18 * dt) : Math.ceil(out - PEEK - .001) + PEEK;
      if (!waiting) to = out;
      const n = Math.ceil(before) - Math.ceil(waiting);
      if (n) onCount(n);
      paint();
    } else if (out > PEEK) {
      still += dt;
      if (still > REST_S) tear();
    }
  }
  function tear() {
    const from = strip.getBoundingClientRect(), end = goal.getBoundingClientRect(), long = Math.min(from.height, tall * 5);
    const bit = h('div', { class: 'pg-strip pg-torn', style: `background-image:url(${paper});background-size:${from.width}px ${tall}px;width:${from.width}px;height:${long}px;left:${from.left}px;top:${from.top}px` });
    out = to = PEEK; still = 0; paint(); onTorn();
    if (reducedMotion()) return;
    document.body.append(bit);
    const dx = end.left + end.width / 2 - from.left - from.width / 2, dy = end.top + end.height / 2 - from.top - long / 2;
    bit.animate([{ transform: 'none' }, { transform: 'translate(-14px,16px) rotate(9deg)', offset: .22, easing: 'ease-in' }, { transform: `translate(${dx}px,${dy}px) rotate(-80deg) scale(.18)`, opacity: .9 }], { duration: 620, easing: 'ease-out' })
      .finished.then(() => { bit.remove(); goal.classList.remove('won'); void goal.offsetWidth; goal.classList.add('won'); }, () => bit.remove());
  }
  return { el, place, print, step, get waiting() { return Math.ceil(waiting); }, get busy() { return out > PEEK || out < to; }, stop() { waiting = 0; out = to = PEEK; paint(); } };
}
