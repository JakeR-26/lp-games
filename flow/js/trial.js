// Time trial: pick a board size and a length, then join up as many random boards as you can.
// The top half is plain logic with no DOM (tested in Node); showTrial() is the page.
import { h, dialog, reducedMotion } from '../../shared/ui.js';
import { load, save } from '../../shared/store.js';
import { getPacks, getPack } from './levels.js';
import { createBoard } from './game.js';

export const SIZES = [5, 6, 7, 8, 9];
export const LENGTHS = [30, 60, 120, 240];
const KEY = 'flow:trial';

// ---------- Pool ----------

/** An ordinary full square board of this size: no bridges, no holes. */
export const isPlain = (level, size) =>
  level?.w === size && level.h === size && !level.b?.length && !level.x?.length && Array.isArray(level.p);

// Packs may give their size as 7 or "7x7". Three numbers is a cube.
export const packHasSize = (pack, size) => {
  const parts = String(pack?.size).split(/\D+/).filter(Boolean).map(Number);
  return parts.length > 0 && parts.length < 3 && parts.every(n => n === size);
};

/** Every plain board of one size. A pack that has any other kind of board in it is left out whole. */
export async function loadBoards(size, packs = getPacks, pack = getPack) {
  const ids = (await packs()).filter(p => packHasSize(p, size)).map(p => p.id);
  // One pack that will not load must not stop a trial the others can supply.
  const lists = await Promise.all(ids.map(id => pack(id).catch(() => [])));
  return lists.filter(list => list.length && list.every(l => isPlain(l, size))).flat();
}

/** Deals boards in random order, with no repeats until all have been used. */
export function createPool(boards, random = Math.random) {
  const deck = [...boards];
  let left = deck.length, last = null;
  return {
    next() {
      if (!deck.length) return null;
      if (!left) left = deck.length;
      let i = Math.floor(random() * left);
      // Straight after a reshuffle, do not deal the board that has just been played.
      if (deck[i] === last && left > 1) i = (i + 1) % left;
      left--;
      [deck[i], deck[left]] = [deck[left], deck[i]];
      return last = deck[left];
    },
  };
}

// ---------- Clock ----------

/** Counts down from ms using timestamps, so slow or missed timers never make it drift. */
export function createClock(ms, now = () => performance.now()) {
  let used = 0, since = null;
  const elapsed = () => Math.min(ms, used + (since === null ? 0 : Math.max(0, now() - since)));
  return {
    elapsed,
    left: () => ms - elapsed(),
    get running() { return since !== null; },
    get started() { return since !== null || used > 0; },
    start() { if (since === null) since = now(); },
    pause() { used = elapsed(); since = null; },
  };
}

export const clockText = ms => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const averageText = ms => ms < 59950 ? `${(ms / 1000).toFixed(1)} s` : clockText(Math.round(ms / 1000) * 1000);
export const lengthText = s => s < 60 ? `${s} seconds` : s === 60 ? '1 minute' : `${s / 60} minutes`;

// ---------- Bests ----------

const bestKey = (size, secs) => `${size}x${secs}`;
const isBest = b => Number.isInteger(b?.solved) && b.solved > 0 && Number.isFinite(b.average) && b.average > 0;

/** Turns whatever was stored into something safe to use, keeping every part that still makes sense. */
export function cleanTrial(raw) {
  const best = {};
  for (const size of SIZES) for (const secs of LENGTHS) {
    const b = raw?.best?.[bestKey(size, secs)];
    if (isBest(b)) best[bestKey(size, secs)] = { solved: b.solved, average: b.average };
  }
  return {
    size: SIZES.includes(raw?.size) ? raw.size : 5,
    secs: LENGTHS.includes(raw?.secs) ? raw.secs : 60,
    best,
  };
}

/** A change of size or time, on top of whatever is saved now: another tab may have set a better best. */
export const withChoice = (raw, size, secs) => ({ ...cleanTrial(raw), size, secs });

export const bestFor = (data, size, secs) => data.best[bestKey(size, secs)] ?? null;

/** More boards wins; the same number in less time each also counts. Returns { data, isNew }. */
export function addRun(data, size, secs, run) {
  const old = bestFor(data, size, secs);
  const isNew = isBest(run) && (!old || run.solved > old.solved || (run.solved === old.solved && run.average < old.average));
  if (!isNew) return { data, isNew };
  return { data: { ...data, best: { ...data.best, [bestKey(size, secs)]: { solved: run.solved, average: run.average } } }, isNew };
}

// ---------- Page ----------

const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const BACK = svg('<path d="M15 5l-7 7 7 7"/>');
const UNDO = svg('<path d="M9 6L4 11l5 5"/><path d="M4 11h10a6 6 0 0 1 0 12h-1" transform="translate(0 -3)"/>');
const AGAIN = svg('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3v5h-5"/>');
const boardsText = n => `${n} ${n === 1 ? 'board' : 'boards'}`;
const LAST = 10_000;   // when the calm "nearly done" colours come in
const FADE = 340;      // matches trial-off in trial.css

export function showTrial(root, nav) {
  let data = cleanTrial(load(KEY, null));
  let gone = false, stopScreen = null;
  const page = h('section', { class: 'trial' });
  root.append(page);

  const screen = (el, stop = null) => { stopScreen?.(); stopScreen = stop; page.replaceChildren(el); };
  const backBtn = (label, onclick) => h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': label, html: BACK, onclick });

  function showSetup() {
    const best = h('p', { class: 'trial-best', role: 'status' });
    const start = h('button', { class: 'lp-btn primary trial-start', type: 'button', onclick: () => play() }, 'Start');
    const refresh = () => {
      const b = bestFor(data, data.size, data.secs);
      best.textContent = b ? `Your best: ${boardsText(b.solved)}, ${averageText(b.average)} each` : 'No best yet for this size and time';
    };
    const pick = patch => {
      const { size, secs } = { ...data, ...patch };
      data = withChoice(load(KEY, null), size, secs);
      save(KEY, data);
      refresh();
      loadBoards(data.size).catch(() => {});   // fetch early so Start is instant; errors show on Start
    };
    const option = (name, value, label, spoken, cls) => h('label', { class: cls },
      h('input', { type: 'radio', name: `trial-${name}`, value, checked: data[name] === value, 'aria-label': spoken, onchange: () => pick({ [name]: value }) }),
      h('span', {}, label));
    screen(h('div', { class: 'trial-setup' },
      h('header', { class: 'trial-top' }, backBtn('Back to Join the Dots', () => nav('#/'))),
      h('div', { class: 'trial-choices' },
        h('h1', {}, 'Time trial'),
        h('p', { class: 'trial-lead' }, 'Solve as many boards as you can. The clock starts when you touch the first one.'),
        h('fieldset', {}, h('legend', {}, 'Board size'),
          h('div', { class: 'trial-sizes' }, SIZES.map(n => option('size', n, String(n), `${n} by ${n}`, `trial-size s${n}`)))),
        h('fieldset', {}, h('legend', {}, 'Time'),
          h('div', { class: 'trial-lengths' }, LENGTHS.map(s => option('secs', s, s < 60 ? `${s} s` : `${s / 60} min`, lengthText(s), 'trial-length')))),
        best, start)));
    pick({});
  }

  async function play() {
    const { size, secs } = data;
    const startBtn = page.querySelector('.trial-start');
    if (startBtn) startBtn.disabled = true;
    let boards = [];
    try { boards = await loadBoards(size); } catch { /* handled as an empty list */ }
    if (gone) return;
    if (!boards.length) {
      const again = await ask({ title: 'Boards did not load', body: 'Check your connection, then try again.',
        actions: [{ label: 'Try again', value: true, primary: true }, { label: 'Not now', value: false }] });
      if (gone) return;
      if (again) return play();
      return showSetup();
    }
    run(createPool(boards), size, secs);
  }

  // Keeps our dialogs recognisable, so destroy() can take an open one away.
  const ask = opts => dialog({ className: 'trial-dialog', ...opts });

  function run(pool, size, secs) {
    const total = secs * 1000, clock = createClock(total), calm = reducedMotion();
    let solved = 0, lastSolve = 0, over = false, asking = false;
    let current = null, ready = null, tick = 0, bar = null;
    const later = new Set();       // short one-off timers
    const leaving = new Set();     // solved boards still fading out
    const wait = (fn, ms) => { const id = setTimeout(() => { later.delete(id); fn(); }, ms); later.add(id); };

    const time = h('div', { class: 'trial-time', role: 'timer' }, clockText(total));
    const count = h('strong', {}, '0');
    const said = h('p', { class: 'trial-said', role: 'status' });
    const fill = h('i');
    const stage = h('div', { class: 'trial-stage' });
    const undo = h('button', { class: 'trial-tool', type: 'button', disabled: true, onclick: () => current?.board.undo() },
      h('span', { html: UNDO }), 'Undo');
    const clear = h('button', { class: 'trial-tool', type: 'button', disabled: true, onclick: () => current?.board.restart() },
      h('span', { html: AGAIN }), 'Clear board');
    const el = h('div', { class: 'trial-run' },
      h('header', { class: 'trial-top' }, backBtn('Pause', pause), time, h('div', { class: 'trial-count' }, count, ' solved')),
      h('div', { class: 'trial-bar' }, fill), stage, h('footer', { class: 'trial-tools' }, undo, clear), said);

    // The next board is built out of sight in its final place, so swapping is only a fade.
    function build() {
      const slot = {}, host = h('div', { class: 'trial-board waiting', inert: true });
      stage.prepend(host);
      slot.host = host;
      slot.board = createBoard(host, pool.next(), {
        onWin: () => { if (slot === current) onSolved(); },
        onChange: g => {
          if (slot !== current) return;
          if (g.active) go();      // a line begun from the keyboard starts the clock too
          tools();
        },
      });
      slot.board.setEnabled(false);
      return slot;
    }
    function tools() {
      const g = current?.board?.g;
      undo.disabled = !g?.history.length;
      clear.disabled = !g?.paths.some(p => p.length);
    }
    function reveal() {
      current = ready ?? build();
      ready = null;
      current.host.classList.remove('waiting');
      current.host.inert = false;
      current.board.setEnabled(true);
      tools();
    }
    function drop(slot) { slot.board.destroy(); slot.host.remove(); leaving.delete(slot); }

    function onSolved() {
      if (over) return;
      if (clock.left() <= 0) return finish();
      solved++;
      lastSolve = clock.elapsed();
      count.textContent = solved;
      said.textContent = `${solved} solved`;
      const old = current;
      old.board.setEnabled(false);
      old.host.inert = true;
      old.host.classList.add('leaving');
      leaving.add(old);
      reveal();                                   // playable at once, underneath the fading board
      wait(() => { drop(old); if (!over) ready ??= build(); }, calm ? 0 : FADE);
    }

    // One timer per second while running. The bar is a single transform animation between pauses.
    function show() {
      clearTimeout(tick);
      const left = clock.left();
      if (left <= 0) return finish();
      time.textContent = clockText(left);
      if (left <= LAST && !el.classList.contains('last')) {
        el.classList.add('last');
        said.textContent = '10 seconds left';
      }
      if (calm) fill.style.transform = `scaleX(${left / total})`;
      if (clock.running) tick = setTimeout(show, left % 1000 || 1000);
    }
    function go() {
      if (over || clock.running) return;
      clock.start();
      if (!calm) {
        const left = clock.left();
        bar?.cancel();
        bar = fill.animate([{ transform: `scaleX(${left / total})` }, { transform: 'scaleX(0)' }], { duration: left, fill: 'forwards' });
      }
      show();
    }
    function hold() {
      if (!clock.running) return;
      clock.pause();
      bar?.pause();
      show();
    }
    async function pause() {
      if (over || asking) return;
      if (!clock.started) return showSetup();
      hold();
      if (over) return;
      asking = true;
      const choice = await ask({ title: 'Paused', body: `${clockText(clock.left())} left, ${solved} solved`, dismissValue: 'on',
        actions: [{ label: 'Keep going', value: 'on', primary: true }, { label: 'Start again', value: 'again' }, { label: 'Leave', value: 'leave' }] });
      asking = false;
      if (gone || over) return;
      if (choice === 'again') run(pool, size, secs);
      else if (choice === 'leave') showSetup();
      else go();
    }
    function finish() {
      if (over) return;
      over = true;
      const average = solved ? lastSolve / solved : 0;
      // Read again first, in case another tab has saved a better run.
      const res = addRun(withChoice(load(KEY, null), size, secs), size, secs, { solved, average });
      data = res.data;
      save(KEY, data);
      showResults(pool, size, secs, { solved, average, isNew: res.isNew });
    }

    const onTouch = e => { if (e.target.closest('.trial-board') && !asking) go(); };
    const onHide = () => { if (document.hidden && clock.running) pause(); };
    stage.addEventListener('pointerdown', onTouch, true);
    document.addEventListener('visibilitychange', onHide);

    screen(el, () => {
      over = true;
      clearTimeout(tick);
      later.forEach(clearTimeout);
      bar?.cancel();
      document.removeEventListener('visibilitychange', onHide);
      [current, ready, ...leaving].forEach(s => s && drop(s));
    });
    reveal();
    ready = build();
  }

  function showResults(pool, size, secs, { solved, average, isNew }) {
    const best = bestFor(data, size, secs);
    const stat = (label, value) => h('div', {}, h('dt', {}, label), h('dd', {}, value));
    const again = h('button', { class: 'lp-btn primary', type: 'button', onclick: () => run(pool, size, secs) }, 'Play again');
    // The finger may still be drawing when time runs out, so taps are ignored for a moment.
    const actions = h('div', { class: 'trial-actions', inert: true }, again,
      h('button', { class: 'lp-btn', type: 'button', onclick: showSetup }, 'Change size or time'));
    const wake = setTimeout(() => { actions.inert = false; again.focus({ preventScroll: true }); }, 450);
    screen(h('div', { class: 'trial-results' },
      h('header', { class: 'trial-top' }, backBtn('Back to Join the Dots', () => nav('#/'))),
      h('div', { class: 'trial-choices' },
        h('h1', {}, 'Time’s up'),
        h('p', { class: 'trial-lead' }, `${size} by ${size}, ${lengthText(secs)}`),
        h('p', { class: 'trial-score' }, h('strong', {}, solved), h('span', {}, `${solved === 1 ? 'board' : 'boards'} solved`)),
        isNew && h('p', { class: 'trial-new' }, 'New best'),
        h('dl', { class: 'trial-stats' },
          stat('Average time', solved ? averageText(average) : '–'),
          stat('Best', best ? boardsText(best.solved) : '–')),
        actions)), () => clearTimeout(wake));
  }

  showSetup();
  return {
    destroy() {
      gone = true;
      stopScreen?.();
      document.querySelectorAll('.trial-dialog').forEach(d => { d.close(); d.remove(); });
      page.remove();
    },
  };
}
