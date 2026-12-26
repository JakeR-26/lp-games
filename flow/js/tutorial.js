// First-time guidance: one short line at a time, floating over the page. It never takes a touch meant for the
// board (only its close button can be pressed), and each tip is shown once.
import { h, reducedMotion } from '../../shared/ui.js';
import { load, update } from '../../shared/store.js';
import { walk, connectedCount, isWon } from './engine.js';
import { COLOURS } from './palette.js';

const KEY = 'flow:tips';
const PACE = 300, LEAD = 350, REST = 900, LOOPS = 6;   // ms per square, before, after; then it stays still
const FILL_TIP = 10000;
const HAND = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M14 5.5a5 5 0 0110 0V22l8.6 2.2A6 6 0 0137 30l-1.6 11.4A9 9 0 0126.5 49H19a9 9 0 01-7-3.3L3.5 35.2a4.2 4.2 0 016.1-5.7L14 33z" fill="#fff" stroke="#10142c" stroke-width="2.5" stroke-linejoin="round"/></svg>';

const markSeen = (...ids) => update(KEY, {}, tips => ({ ...tips, ...Object.fromEntries(ids.map(id => [id, true])) }));

/** Does a route on a box run over an edge? */
function folds({ w, box: [left, right] }, cells) {
  const side = c => c / w < right ? 0 : c % w < left ? 1 : 2;
  return cells.some(c => side(c) !== side(cells[0]));
}
/** The route to demonstrate: short, but long enough to show the idea, and clear of bridges. On a box, over an edge. */
function demoPair(level) {
  const bridges = new Set(level.b || []);
  const cost = i => {
    const cells = walk(level, level.p[i][0], level.s[i]);
    return Math.abs(level.s[i].length - 4) + (cells.some(c => bridges.has(c)) || level.box && !folds(level, cells) ? 50 : 0);
  };
  return level.p.reduce((best, _, i) => cost(i) < cost(best) ? i : best, 0);
}

export function maybeTutorial({ host, view, g, level }) {
  const seen = load(KEY, {});
  // What is special about this board comes first; a newcomer gets the basic rule in the same line.
  const id = level.box && !seen.box ? 'box' : level.b?.length && !seen.bridge ? 'bridge' : level.x?.length && !seen.hole ? 'hole' : !seen.start ? 'start' : null;
  if (!id || isWon(g)) return null;

  const marks = h('div', { class: 'tip-marks', 'aria-hidden': 'true' });
  const text = h('span');
  const bubble = h('div', { class: 'tip-bubble', role: 'status' }, text,
    h('button', { class: 'tip-close', type: 'button', 'aria-label': 'Close tip', onclick: close, html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>' }));
  const layer = h('div', { class: 'tip-layer' }, marks, bubble);
  const ac = new AbortController();
  let phase = id === 'box' ? 'start' : id, cells = [], colour = 0, count = connectedCount(g), anims = [], timer = 0, frame = 0, watcher = null;

  if (id === 'start' || id === 'box') {
    colour = demoPair(level);
    cells = walk(level, level.p[colour][0], level.s[colour]);
    const name = COLOURS[colour % COLOURS.length].name.toLowerCase();
    text.textContent = id === 'box' ? `Lines can run over the edges of the box. Join the two ${name} dots.` : `Drag to join the two ${name} dots.`;
  } else if (id === 'bridge') {
    cells = level.b;
    text.textContent = seen.start ? 'Two lines can cross at a bridge, each going straight on.' : 'Drag to join matching dots. Two lines can cross at a bridge.';
  } else {
    cells = level.x;
    text.textContent = seen.start ? 'Gaps are not part of the board. Go round them.' : 'Drag to join matching dots, going round the gaps.';
  }

  function stopMoving() { anims.forEach(a => a.cancel()); anims = []; }

  function layout() {
    frame = 0;
    // view.el covers exactly the squares of the board.
    const { left, top, width, height } = view.el.getBoundingClientRect(), [, , c] = view.centre(cells[0]);
    if (!(c > 0)) return;
    const at = cell => view.centre(cell).slice(0, 2);
    stopMoving();
    marks.replaceChildren();
    if (phase === 'start') drawRoute(cells.map(at), c);
    else if (phase !== 'fill') {
      marks.append(...cells.map(cell => {
        const [px, py] = at(cell);
        return h('i', { class: `tip-${phase}`, style: `width:${c}px;height:${c}px;left:${px - c / 2}px;top:${py - c / 2}px` });
      }));
    }
    placeBubble({ x: left - 8, y: top - 8, w: width + 16, h: height + 16 }, phase === 'fill' ? [] : cells.map(cell => {
      const [px, py] = at(cell);
      return { x: px - c / 2, y: py - c / 2, w: c, h: c };
    }));
  }

  // A trail of beads lights up behind a hand that walks the route.
  function drawRoute(points, c) {
    const size = Math.max(6, c * 0.16), beads = [];
    points.forEach(([px, py], i) => {
      if (i) beads.push([(px + points[i - 1][0]) / 2, (py + points[i - 1][1]) / 2, i - 0.5]);
      if (i && i < points.length - 1) beads.push([px, py, i]);
    });
    const hand = h('div', { class: 'tip-hand', html: HAND });
    const place = ([px, py]) => `translate(${px}px,${py}px)`;
    // The still picture: every bead showing and the hand at the far dot. Also what is left once the loops end.
    hand.style.transform = place(points.at(-1));
    const trail = beads.map(([px, py]) => h('i', { class: 'tip-bead', style: `width:${size}px;height:${size}px;left:${px - size / 2}px;top:${py - size / 2}px` }));
    marks.append(...trail, hand);
    if (reducedMotion()) return;
    const go = PACE * (points.length - 1), total = LEAD + go + REST, timing = { duration: total, iterations: LOOPS };
    const t = ms => ms / total;
    anims = [
      hand.animate([
        { transform: place(points[0]), offset: 0 },
        ...points.map((p, i) => ({ transform: place(p), offset: t(LEAD + PACE * i) })),
        { transform: place(points.at(-1)), offset: 1 },
      ], timing),
      hand.animate([{ opacity: 0, offset: 0 }, { opacity: 1, offset: t(LEAD * 0.6) }, { opacity: 1, offset: t(total - 350) }, { opacity: 0, offset: 1 }], timing),
      ...trail.map((el, i) => {
        const on = LEAD + PACE * beads[i][2];
        return el.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: t(on - 60) }, { opacity: 1, offset: t(on + 60) }, { opacity: 1, offset: t(total - 350) }, { opacity: 0, offset: 1 }], timing);
      }),
    ];
  }

  // Try spots over the whole screen and keep the one that hides least: never what the tip is about, then buttons,
  // then the numbers and other wording, then the board.
  function placeBubble(board, about) {
    const W = innerWidth, H = innerHeight, bw = bubble.offsetWidth, bh = bubble.offsetHeight, edge = 6;
    const screen = view.el.closest('section') || document.body;
    const gap = 6;   // breathing space around wording and buttons
    const box = el => { const r = el.getBoundingClientRect(); return { x: r.left - gap, y: r.top - gap, w: r.width + gap * 2, h: r.height + gap * 2 }; };
    const things = [
      ...about.map(r => [r, 1000]), [board, 3],
      ...[...screen.querySelectorAll('button, a')].map(el => [box(el), 12]),
      ...[...screen.querySelectorAll('h1, span, b, p')].filter(el => el.textContent && !el.closest('button, a')).map(el => [box(el), 4]),
    ];
    const clampX = v => Math.min(Math.max(v, edge), W - bw - edge);
    const note = screen.querySelector('.fl-note')?.getBoundingClientRect();
    const middle = board.x + board.w / 2, side = note ? note.left + note.width / 2 : middle;
    const xs = [middle - bw / 2, side - bw / 2, (board.x - bw) / 2].map(clampX);
    let best = null;
    for (const x of new Set(xs)) for (let y = edge; y <= H - bh - edge; y += 4) {
      let cost = Math.abs(y + bh / 2 - board.y - board.h / 2) + Math.abs(x + bw / 2 - middle);
      for (const [r, weight] of things) {
        const over = Math.max(0, Math.min(x + bw, r.x + r.w) - Math.max(x, r.x)) * Math.max(0, Math.min(y + bh, r.y + r.h) - Math.max(y, r.y));
        cost += over * weight;
      }
      if (!best || cost < best.cost) best = { cost, x, y };
    }
    if (best) bubble.style.transform = `translate(${Math.round(best.x)}px,${Math.round(best.y)}px)`;
  }

  const quiet = on => {
    if (marks.classList.contains('quiet') === on) return;
    marks.classList.toggle('quiet', on);
    // Start the walk again from the beginning, and let nothing run while it is hidden.
    for (const a of anims) { if (on) a.pause(); else { a.currentTime = 0; a.play(); } }
  };

  function close() { markSeen(id, 'start'); destroy(); }

  function onChange(now) {
    if (!phase) return;
    if (isWon(now)) { close(); return; }
    if (now.active) { quiet(true); return; }
    const joined = connectedCount(now), more = joined > count;
    count = joined;
    if (!more) { if (phase === 'start') quiet(now.paths.some(p => p.length)); else if (phase !== 'fill') quiet(false); return; }
    if (phase !== 'start') { close(); return; }
    markSeen(id, 'start');
    phase = 'fill';
    text.textContent = 'Now fill every square to finish.';
    layout();
    timer = setTimeout(close, FILL_TIP);
  }

  function destroy() {
    if (!phase) return;
    phase = null;
    ac.abort();
    watcher?.disconnect();
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    stopMoving();
    layer.remove();
  }

  const later = () => { frame ||= requestAnimationFrame(layout); };
  document.body.append(layer);
  layout();
  watcher = new ResizeObserver(later);
  watcher.observe(view.el);
  if (host) watcher.observe(host);   // the board can move without changing size
  addEventListener('resize', later, { signal: ac.signal });
  document.addEventListener('visibilitychange', () => {
    for (const a of anims) if (a.playState !== 'finished') { if (document.hidden) a.pause(); else if (!marks.classList.contains('quiet')) a.play(); }
  }, { signal: ac.signal });
  return { onChange, destroy };
}
