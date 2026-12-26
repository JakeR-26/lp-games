// The board (shared by levels, time trial and daily) and the play screen around it.
import { h, dialog, settingsDialog } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import * as engine from './engine.js';
import { createView } from './view.js';
import { shapeOf, sizeOf } from './shape.js';
import { attachInput } from './input.js';
import { play } from './sound.js';
import { maybeTutorial } from './tutorial.js';

const joined = g => g.paths.reduce((n, _, i) => n + engine.isComplete(g, i), 0);
const otherCells = (g, colour) => g.paths.reduce((n, p, i) => n + (i === colour ? 0 : p.length), 0);
const same = (a, b) => a.length === b.length && (a.every((c, i) => c === b[i]) || a.every((c, i) => c === b[b.length - 1 - i]));

/** Which colour to show next: finished but wrong lines mislead most, then the longest route left to find. */
function pickHint(g) {
  let best = null, top = -1;
  g.pairs.forEach(([start], i) => {
    const route = engine.walk(g.level, start, g.level.s[i]);
    if (same(route, g.paths[i])) return;
    const score = route.length + (engine.isComplete(g, i) ? 1000 : 0);
    if (score > top) { top = score; best = i; }
  });
  return best;
}

export function createBoard(host, level, { onWin, onChange } = {}) {
  const g = engine.createGame(level);
  const view = createView(host, level, g);
  let won = false;

  const show = () => { view.render(g); onChange?.(g); };
  const input = attachInput(view, {
    move: (cell, d) => { const to = engine.beside(level, cell, d); return g.holes.has(to) ? -1 : to; },
    onBegin(cell) {
      if (!engine.begin(g, cell)) return false;
      play('begin'); buzz(6);
      show();
      return true;
    },
    onDrag(cell) {
      if (!g.active) return false;
      const { colour } = g.active;
      const wasDone = engine.isComplete(g, colour), others = otherCells(g, colour);
      if (engine.dragTo(g, cell)) {
        if (!wasDone && engine.isComplete(g, colour)) { play('connect'); buzz(18); view.pulse(colour); }
        else if (otherCells(g, colour) < others) { play('cut'); buzz(12); }
        else { play('step'); buzz(4); }
        show();
      }
      return g.paths[colour].at(-1) === cell;
    },
    onEnd: settle,
    onUndo: undo,
  });

  function settle() {
    if (!g.active) return;
    engine.end(g);
    show();
    checkWin();
  }
  function checkWin() {
    if (won || !engine.isWon(g)) return;
    won = true;
    input.setEnabled(false);
    play('win'); buzz([20, 50, 40]);
    view.celebrate();
    onWin?.({ moves: g.moves, best: g.pairs.length });
  }
  function reopen() {
    if (won) { won = false; input.setEnabled(true); }
  }
  function undo() {
    if (g.active) engine.end(g);
    if (!engine.undo(g)) return false;
    reopen();
    play('tick');
    show();
    return true;
  }
  function restart() {
    if (g.active) engine.end(g);
    if (!g.moves && !g.history.length) return;
    // Clearing the board can itself be undone, so a stray tap never loses work.
    if (g.paths.some(p => p.length)) g.history.push({ paths: g.paths, moves: g.moves, lastColour: g.lastColour });
    Object.assign(g, { paths: g.pairs.map(() => []), moves: 0, lastColour: null });
    reopen();
    play('tick');
    show();
  }
  function hint() {
    if (won) return;
    if (g.active) engine.end(g);
    const colour = pickHint(g);
    if (colour === null) return;
    engine.applyHint(g, colour);
    play('connect'); buzz(18);
    show();
    view.pulse(colour);
    checkWin();
  }

  view.render(g);
  return {
    g, view, undo, restart, hint,
    setEnabled(on) {
      if (!on && g.active) { engine.end(g); show(); }
      input.setEnabled(on && !won);
    },
    destroy() { input.destroy(); view.destroy(); },
  };
}

const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  prev: svg('<path d="M18 6l-7 6 7 6zM6 6v12"/>'),
  next: svg('<path d="M6 6l7 6-7 6zM18 6v12"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
  restart: svg('<path d="M20 11a8 8 0 10-2.3 6.3"/><path d="M20 4v7h-7"/>'),
  hint: svg('<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 00-4 11.6c.7.6 1 1.2 1 1.9h6c0-.7.3-1.3 1-1.9a6.5 6.5 0 00-4-11.6z"/>'),
  settings: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
};

export function startLevel(root, { level, title, onExit, onNext, onPrev, onWin, nextLabel = 'Next level', exitLabel = 'Back to levels' }) {
  const button = (name, label, fn) => h('button', { class: 'fl-control', type: 'button', disabled: !fn, onclick: fn, html: `${ICONS[name]}<span>${label}</span>` });
  const stat = label => {
    const value = h('b');
    return { value, el: h('div', { class: 'fl-stat' }, h('span', {}, label), value) };
  };
  const pairs = level.p.length, { width, height } = shapeOf(level);
  const stats = { joined: stat('Joined'), moves: stat('Moves'), filled: stat('Filled') };
  const note = h('p', { class: 'fl-note', role: 'status' });
  const host = h('div', { class: 'fl-board' });
  const undoBtn = button('undo', 'Undo', () => board.undo());
  const restartBtn = button('restart', 'Restart', () => board.restart());
  const hintBtn = button('hint', 'Hint', () => board.hint());
  const screen = h('section', { class: 'fl-game', style: `--shape:${width / height}` },
    h('header', { class: 'fl-top' },
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': exitLabel, onclick: () => onExit(), html: ICONS.back }),
      h('div', { class: 'fl-title' }, h('h1', {}, title), h('span', {}, sizeOf(level))),
      h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Settings', onclick: () => settingsDialog(['sound', 'haptics', 'labels']), html: ICONS.settings })),
    h('div', { class: 'fl-stats' }, stats.joined.el, stats.moves.el, stats.filled.el),
    host, note,
    h('nav', { class: 'fl-controls', 'aria-label': 'Game controls' },
      button('prev', 'Previous', onPrev && (() => onPrev())), undoBtn, restartBtn, hintBtn,
      button('next', 'Next', onNext && (() => onNext()))));
  root.append(screen);

  let tutorial = null, winTimer = 0;
  const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  function refresh(g) {
    const count = joined(g), done = engine.isWon(g);
    // Round down so 100% only ever means full.
    const percent = Math.floor(engine.filled(g) / engine.totalLanes(g) * 100);
    put(stats.joined.value, `${count}/${pairs}`);
    put(stats.moves.value, `${g.moves} · best ${pairs}`);
    put(stats.filled.value, `${percent}%`);
    if (!g.active) {
      put(note, done ? 'Solved. Lovely.' : count === pairs ? 'All joined. Now fill the empty squares.' : '');
      undoBtn.disabled = !g.history.length;
      restartBtn.disabled = !g.paths.some(p => p.length);
      hintBtn.disabled = done;
      if (!done) { clearTimeout(winTimer); winTimer = 0; }
    }
    tutorial?.onChange(g);
  }
  function won(result) {
    onWin?.(result);
    // Let the board celebrate before anything covers it.
    winTimer = setTimeout(async () => {
      const perfect = result.moves <= result.best;
      const choice = await dialog({
        title: perfect ? 'Perfect!' : 'Solved!',
        body: perfect ? `Done in ${result.moves} moves, the fewest possible.` : `Done in ${result.moves} moves. The fewest possible is ${result.best}.`,
        className: 'fl-win',
        dismissValue: 'stay',
        actions: [
          onNext && { label: nextLabel, value: 'next', primary: true },
          { label: 'Play again', value: 'again' },
          { label: exitLabel, value: 'exit', primary: !onNext },
        ].filter(Boolean),
      });
      if (choice === 'next') onNext();
      else if (choice === 'again') board.restart();
      else if (choice === 'exit') onExit();
    }, 900);
  }

  const board = createBoard(host, level, { onWin: won, onChange: refresh });
  refresh(board.g);
  tutorial = maybeTutorial({ host, view: board.view, g: board.g, level });

  return {
    destroy() {
      clearTimeout(winTimer);
      tutorial?.destroy();
      board.destroy();
      screen.remove();
    },
  };
}
