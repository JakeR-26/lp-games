// The row of helpers under (or beside) the shelves.
//
// Layout: a bottom bar by default. Give the HOST element the class `side` for a vertical bar in landscape.
// The host decides because it knows where it put the tray.
// Call refresh() after every change to the game (moves, undo, restart); reset() refills for a new attempt.
import { h, toast } from '../../shared/ui.js';
import { settings, buzz } from '../../shared/store.js';
import { createGame, move, undo, removeSet, shuffle, isStuck, isWon } from './engine.js';
import { findHint, bestRemoval, canFinish } from './hint.js';

export { findHint };

const USES = 3, FREEZE = 30;

const svg = inner => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const TOOLS = [
  { id: 'undo', label: 'Undo', name: 'Undo the last move', icon: svg('<path d="M12 6 5.5 12.5 12 19"/><path d="M6 12.5h12.5a7 7 0 0 1 0 14H12"/>') },
  { id: 'hint', label: 'Hint', name: 'Hint', icon: svg('<path class="bst-fill" d="M12 21.5c0-3-4-4.7-4-9.5a8 8 0 0 1 16 0c0 4.8-4 6.5-4 9.5z"/><path d="M12.5 25.5h7M14.5 29h3"/><path d="M13 12.5a3 3 0 0 1 3-3"/>') },
  { id: 'remove', label: 'Clear 3', name: 'Remove a set of three', icon: svg('<rect class="bst-fill" x="3" y="17" width="7.5" height="10" rx="2"/><rect class="bst-fill" x="12.25" y="17" width="7.5" height="10" rx="2"/><rect class="bst-fill" x="21.5" y="17" width="7.5" height="10" rx="2"/><path d="M16 3.5v7.5M9 5.5l2.5 5M23 5.5l-2.5 5"/>') },
  { id: 'shuffle', label: 'Shuffle', name: 'Shuffle the shelves', icon: svg('<path d="M4 9.5h4.5c6.5 0 8 13 14.5 13h4.5M4 22.5h4.5c2.5 0 4.2-2 5.7-4.4M17.8 13.2c1.4-2.1 3-3.7 5.2-3.7h4.5"/><path d="m24 5.5 4 4-4 4M24 18.5l4 4-4 4"/>') },
  { id: 'freeze', label: 'Freeze', name: 'Freeze the clock for 30 seconds', icon: svg('<path d="M16 3.5v25M5.2 9.75l21.6 12.5M26.8 9.75 5.2 22.25"/><path d="m12.5 5.5 3.5 3 3.5-3M12.5 26.5l3.5-3 3.5 3M5 14l4.3-1.8L8.6 7.6M27 18l-4.3 1.8.7 4.6M5 18l4.3 1.8-.7 4.6M27 14l-4.3-1.8.7-4.6"/>') },
];

const keyOf = g => JSON.stringify(g.shelves);

export function createBoosters(host, ctx) {
  const uses = {}, ui = {};
  let frozen = 0, ticker = 0, guide = null;

  const actions = {
    undo() {
      let done = false;
      ctx.run(g => (done = undo(g)) || null);
      return done;
    },
    hint() {
      const g = ctx.getGame();
      if (guide && guide.keys[guide.at] === keyOf(g)) { showStep(); return false; } // same advice again, no charge
      const moves = findHint(g);
      if (!moves) { toast(isStuck(g) ? 'No room left. Try Shuffle or Undo.' : 'No hint here'); return false; }
      const sim = createGame(g), keys = [keyOf(sim)];
      for (const m of moves) { move(sim, m.from, m.to); keys.push(keyOf(sim)); }
      guide = { moves, keys, at: 0 };
      showStep();
      return true;
    },
    remove() {
      let done = null;
      ctx.run(g => {
        const item = bestRemoval(g, removeSet);
        return (done = item === null ? null : removeSet(g, item));
      });
      if (!done) toast('No full set to clear');
      return !!done;
    },
    shuffle() {
      let done = null;
      ctx.run(g => {
        // Keep the first mix that can still be finished.
        for (let i = 0; i < 10; i++) {
          if (done) undo(g);
          done = shuffle(g);
          if (!done || (!isStuck(g) && canFinish(g, 4))) break;
        }
        return done;
      });
      if (!done) toast('Nothing to shuffle');
      return !!done;
    },
    freeze() {
      if (frozen > 0 || ctx.freeze(FREEZE) === false) return false;
      frozen = FREEZE;
      tick();
      return true;
    },
  };

  // One hint walks the player through every move up to the next set.
  function showStep() {
    const { from, to } = guide.moves[guide.at];
    ctx.view.hint(from, to);
  }
  function followGuide(g) {
    if (!guide) return;
    const key = keyOf(g);
    if (key === guide.keys[guide.at]) return;
    if (key === guide.keys[guide.at + 1] && guide.at + 1 < guide.moves.length) { guide.at++; showStep(); return; }
    guide = null;
    ctx.view.clearHint();
  }

  function press(id) {
    const g = ctx.getGame();
    if (!g || isWon(g) || (id !== 'undo' && uses[id] === 0)) return;
    const done = actions[id]();
    if (done) {
      buzz(12);
      if (id !== 'undo') uses[id]--;
    }
    refresh();
  }

  // Counts down only when the game's own clock would run: after the first move, on screen, no dialog open.
  const clockRuns = () => ctx.getGame().moves > 0 && !document.querySelector('dialog[open]');
  function tick() {
    clearInterval(ticker);
    ticker = frozen > 0 && !document.hidden ? setInterval(() => { if (!clockRuns()) return; frozen--; if (frozen <= 0) tick(); paintFreeze(); }, 1000) : 0;
  }

  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  function paintFreeze() {
    const { btn, label, bar } = ui.freeze, on = frozen > 0;
    btn.classList.toggle('frozen', on);
    setText(label, on ? `${frozen}s` : 'Freeze');
    bar.style.transform = `scaleX(${on ? frozen / FREEZE : 0})`;
  }

  function refresh() {
    const g = ctx.getGame();
    if (!g) return;
    followGuide(g);
    const over = isWon(g);
    for (const t of TOOLS) {
      const { btn, badge } = ui[t.id];
      const left = uses[t.id];
      btn.disabled = over || (t.id === 'undo' ? !g.history.length : left === 0 && !(t.id === 'freeze' && frozen > 0));
      if (badge) {
        setText(badge, String(left));
        btn.setAttribute('aria-label', `${t.name}, ${left} left`);
      }
    }
    ui.freeze.btn.hidden = !settings.get('timer');
    paintFreeze();
  }

  function reset() {
    for (const t of TOOLS) uses[t.id] = USES;
    frozen = 0;
    guide = null;
    tick();
    refresh();
  }

  const el = h('div', { class: 'bst', role: 'toolbar', 'aria-label': 'Helpers' }, TOOLS.map(t => {
    const badge = t.id === 'undo' ? null : h('span', { class: 'bst-count', 'aria-hidden': 'true' });
    const label = h('span', { class: 'bst-label' }, t.label);
    const bar = t.id === 'freeze' ? h('span', { class: 'bst-bar' }) : null;
    const btn = h('button', { class: `bst-btn bst-${t.id}`, type: 'button', 'aria-label': t.name, onclick: () => press(t.id) },
      h('span', { class: 'bst-icon', html: t.icon }), label, badge, bar);
    ui[t.id] = { btn, badge, label, bar };
    return btn;
  }));
  host.append(el);
  document.addEventListener('visibilitychange', tick);
  const offSettings = settings.onChange(name => {
    if (name !== 'timer') return;
    if (!settings.get('timer')) { frozen = 0; tick(); }
    refresh();
  });
  reset();

  return {
    refresh, reset,
    destroy() {
      clearInterval(ticker);
      document.removeEventListener('visibilitychange', tick);
      offSettings();
      el.remove();
    },
  };
}
