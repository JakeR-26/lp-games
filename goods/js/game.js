// One level on screen: heads-up display, board, booster tray, clock and the end-of-level dialogs.
import { h, dialog, settingsDialog, reducedMotion } from '../../shared/ui.js';
import { settings, buzz } from '../../shared/store.js';
import { createGame, move, undo, shuffle, canTake, canMove, itemAt, isLocked, isParcel, isStuck, remaining } from './engine.js';
import { getLevel } from './levels.js';
import { itemName } from './items.js';
import { createView } from './view.js';
import { attachInput } from './input.js';
import { createBoosters } from './boosters.js';
import { recordWin, skipLevel } from './progress.js';
import { maybeTutorial } from './tutorial.js';
import { play } from './sound.js';

const LOW_MS = 15000;
const EXTRA_S = 60;

const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const BACK = icon('<path d="M15 5l-7 7 7 7"/>');
const PAUSE = icon('<path d="M9 6v12M15 6v12"/>');
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z"/></svg>';

const mmss = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Countdown measured from timestamps. Holds one timeout, and only while it is running. */
function createClock(seconds, { onShow, onEnd }) {
  let left = seconds * 1000, frozen = 0, bonus = 0;
  let since = 0, timer = 0, running = false;

  function settle() {
    const now = performance.now();
    if (running) {
      const passed = now - since;
      const iced = Math.min(frozen, passed);   // frozen time is used up first
      frozen -= iced;
      left = Math.max(0, left - (passed - iced));
    }
    since = now;
  }
  function tick() {
    clearTimeout(timer);
    settle();
    onShow(left, frozen);
    if (!running) return;
    if (left <= 0) { running = false; onEnd(); return; }
    // Wake just after the shown second changes.
    const active = frozen > 0 ? frozen : left;
    timer = setTimeout(tick, (active % 1000 || 1000) + 5);
  }
  return {
    run(value) { if (value !== running) { settle(); running = value; tick(); } },
    add(s) { settle(); left += s * 1000; bonus += s * 1000; tick(); },
    freeze(s) { settle(); frozen += s * 1000; tick(); },
    show: tick,
    /** Share of the original time still left. Added time does not count towards stars. */
    share() { settle(); return Math.max(0, left - bonus) / (seconds * 1000); },
    stop() { running = false; clearTimeout(timer); },
  };
}

const COMBO_MS = 12000;
/** Sets matched before the bar runs out build a combo, and bigger combos score more. The browser runs the bar. */
function createCombo(el, fill, text) {
  let count = 0, bar = null, going = false;
  const me = {
    score: 0, best: 0,
    add() {
      count++;
      me.best = Math.max(me.best, count);
      me.score += 1 + Math.floor(count / 3);
      text.textContent = `Combo x${count}`;
      el.classList.add('is-on');
      if (!reducedMotion()) text.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], 220);
      if (bar) bar.onfinish = null;
      bar?.cancel();
      bar = fill.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: COMBO_MS, fill: 'forwards' });
      bar.onfinish = me.clear;
      me.run(going);
    },
    run(on) { going = on; if (bar) { if (on) bar.play(); else bar.pause(); } },
    clear() { count = 0; bar?.cancel(); bar = null; text.textContent = ''; el.classList.remove('is-on'); },
    stop() { if (bar) bar.onfinish = null; me.clear(); },
  };
  return me;
}

export function startLevel(root, n, { onExit, onNext }) {
  let dead = false;
  let run = null;       // the current attempt, replaced by "Try again"

  // --- layout, built once ---
  const levelEl = h('h1', { class: 'gs-level' }, `Level ${n}`);
  const setsEl = h('span', { class: 'gs-sets' });
  const timeEl = h('span', { class: 'gs-time' });
  const iceEl = h('span', { class: 'gs-ice' });
  const comboFill = h('span', { class: 'gs-combo-fill' });
  const comboText = h('span', { class: 'gs-combo-text' });
  const comboEl = h('div', { class: 'gs-combo', 'aria-hidden': 'true' }, comboFill, comboText);
  const clockEl = h('div', { class: 'gs-clock', role: 'timer', 'aria-label': 'Time left' }, timeEl, iceEl, comboEl);
  const host = h('div', { class: 'gs-board' });
  const tray = h('div', { class: 'gs-tray' });
  const page = h('main', { class: 'gs-play' },
    h('header', { class: 'gs-hud' },
      h('button', { class: 'lp-icon-btn gs-back', type: 'button', 'aria-label': 'Back to the level map', html: BACK, onclick: () => onExit() }),
      h('div', { class: 'gs-info' }, levelEl, setsEl),
      clockEl,
      h('button', { class: 'lp-icon-btn gs-pause', type: 'button', 'aria-label': 'Pause and settings', html: PAUSE, onclick: () => pause() })),
    host, tray);
  root.append(page);
  document.documentElement.classList.add('gs-playing');

  // Wide screens put the tray beside the board. Same test as game.css.
  const wide = matchMedia('(orientation: landscape) and (min-aspect-ratio: 11/10)');
  const placeTray = () => tray.classList.toggle('side', wide.matches);
  placeTray();
  wide.addEventListener('change', placeTray);

  const dialogOpen = () => !!document.querySelector('dialog[open]');

  /** The clock runs only when a move has been made and nothing is in the way. */
  function updateClock() {
    const timed = settings.get('timer');
    clockEl.hidden = !timed;
    if (!run) return;
    const going = timed && run.started && run.state === 'play' && !document.hidden && !dialogOpen();
    run.clock.run(going);
    run.combo.run(going);
    // Moving shelves and doors wait too, whether or not there is a clock.
    run.view.setRunning(run.state === 'play' && !document.hidden && !dialogOpen());
  }

  function showSets() {
    const sets = Math.ceil(remaining(run.g) / 3);
    setsEl.textContent = `${sets} ${sets === 1 ? 'set' : 'sets'} left`;
  }

  function showTime(left, frozen) {
    timeEl.textContent = mmss(left);
    iceEl.textContent = frozen > 0 ? 'Frozen' : '';   // the Freeze button shows the seconds
    clockEl.classList.toggle('is-frozen', frozen > 0);
    clockEl.classList.toggle('is-low', frozen <= 0 && left <= LOW_MS);
  }

  // --- one attempt ---
  function begin(level) {
    end();
    const g = createGame(level);
    const me = run = { level, g, started: false, state: 'play', turn: 0 };
    me.clock = createClock(level.t, { onShow: showTime, onEnd: () => timeUp(me) });
    me.combo = createCombo(comboEl, comboFill, comboText);
    me.view = createView(host, level, g);
    me.input = attachInput(me.view, {
      canTake: pos => canTake(g, pos) && me.view.reachable(pos),
      canMove: (from, to) => canMove(g, from, to) && me.view.reachable(to),
      onLift() { play('lift'); buzz(8); },
      onReject() { play('nope'); },
      onUndo() { ctx.run(undo); },
      onMove(from, to) {
        me.view.clearHint();
        const events = move(g, from, to);
        if (!events) return;
        me.started = true;
        play('drop');
        happened(me, events);
      },
      describe(pos) {
        const where = `Shelf ${pos.shelf + 1}, place ${pos.slot + 1}`;
        if (isLocked(g, pos.shelf)) return `${where}, locked`;
        const id = isParcel(g, pos) ? 'parcel' : itemAt(g, pos);
        return `${where}, ${id ? itemName(id) : 'free'}`;
      },
    });
    // A hint drops any item picked by tapping, so the controls must forget it too.
    const view = Object.create(me.view, {
      hint: { value(from, to) { me.input.cancel(); return me.view.hint(from, to); } },
    });
    const ctx = {
      getGame: () => g,
      getN: () => n,
      view,
      freeze(s) { play('booster'); me.clock.freeze(s); },
      addTime(s) { me.clock.add(s); },
      run(fn) {
        if (me !== run || me.state === 'over') return null;
        me.input.cancel();
        me.view.clearHint();
        const result = fn(g);
        if (!result) return result;
        if (Array.isArray(result)) {
          play('booster');
          happened(me, result);
        } else {
          play('lift');
          me.turn++;
          me.state = 'play';
          me.view.sync(g);
          refresh(me);
        }
        return result;
      },
    };
    me.ctx = ctx;
    me.boosters = createBoosters(tray, ctx);
    me.tutorial = maybeTutorial(n, { host, view: me.view, g, level });
    me.clock.show();
    refresh(me);
  }

  function end() {
    if (!run) return;
    const old = run;
    run = null;
    old.state = 'over';
    old.clock.stop();
    old.combo.stop();
    old.input.destroy();
    old.tutorial?.destroy();
    old.boosters.destroy();
    old.view.destroy();
  }

  function refresh(me) {
    showSets();
    me.boosters.refresh();
    updateClock();
  }

  /** Show what a move or booster did, then deal with a win or a dead end. */
  async function happened(me, events) {
    const turn = ++me.turn;
    const has = type => events.some(e => e.type === type);
    if (has('match')) {
      play('match');
      buzz(18);
      if (settings.get('timer')) events.forEach(e => { if (e.type === 'match') me.combo.add(); });
    }
    if (has('unlock')) play('unlock'); else if (has('reveal')) play('reveal');

    let stars = 0;
    if (has('win')) {
      me.state = 'over';
      me.input.setEnabled(false);
      const share = me.clock.share();
      stars = !settings.get('timer') || share >= 0.4 ? 3 : share >= 0.15 ? 2 : 1;
      recordWin(n, stars);   // saved before the animation, in case the app is closed during it
    } else {
      me.state = has('stuck') ? 'stuck' : 'play';
    }
    // The view goes first: it clears old hints, and refreshing the tray may show the next one.
    const shown = me.view.apply(events, me.g);
    refresh(me);
    me.tutorial?.onEvents(events);
    // An interrupted animation must never hold up the result.
    await Promise.race([shown, wait(3000)]);
    if (dead || me !== run || turn !== me.turn) return;
    if (stars) won(me, stars);
    else if (me.state === 'stuck') stuck(me);
  }

  // --- dialogs ---
  async function won(me, stars) {
    play('win');
    const row = h('div', { class: 'gs-stars', role: 'img', 'aria-label': `${stars} of 3 stars` },
      [1, 2, 3].map(i => h('span', { class: i <= stars ? 'is-on' : '', html: STAR })));
    const choice = await dialog({
      title: 'Level clear',
      className: 'gs-win',
      body: h('div', {}, row, me.combo.score ? `${me.combo.score} points. Best combo x${me.combo.best}.` : 'Every shelf sorted. Nicely done.'),
      actions: [{ label: 'Next level', value: 'next', primary: true }, { label: 'Play again', value: 'again' }, { label: 'Level map', value: 'map' }],
      dismissValue: 'map',
    });
    if (dead || me !== run) return;
    if (choice === 'next') onNext(n + 1); else if (choice === 'again') begin(me.level); else onExit();
  }

  async function timeUp(me) {
    me.state = 'late';   // keeps the clock stopped until they have chosen, even as the dialog closes
    me.input.cancel();
    play('lose');
    const choice = await dialog({
      title: 'Out of time',
      body: 'Take another minute if you like. It is free, as often as you want.',
      actions: [{ label: `+${EXTRA_S} seconds`, value: 'more', primary: true }, { label: 'Try again', value: 'again' }, { label: 'Skip level', value: 'skip' }],
      dismissValue: 'more',
    });
    if (dead || me !== run) return;
    if (choice === 'again') begin(me.level);
    else if (choice === 'skip') { skipLevel(n); onNext(n + 1); }
    else { me.state = 'play'; me.clock.add(EXTRA_S); updateClock(); }
  }

  async function stuck(me) {
    const choice = await dialog({
      title: 'No free spaces',
      body: 'Nothing can move from here. Step back or mix things up.',
      actions: [{ label: 'Undo', value: 'undo', primary: true }, { label: 'Shuffle', value: 'shuffle' }, { label: 'Try again', value: 'again' }],
    });
    if (dead || me !== run) return;
    if (choice === 'again') begin(me.level);
    else if (choice === 'undo') me.ctx.run(undo);
    else if (choice === 'shuffle') {
      // Shuffling keeps the same places filled, so step back first to get a free space.
      me.ctx.run(g => {
        while (isStuck(g) && undo(g));
        return shuffle(g);
      });
    } else {
      // Closed to look at the board: the boosters can still help.
      me.state = 'play';
      updateClock();
    }
  }

  async function pause() {
    if (dialogOpen() || run?.state !== 'play') return;   // a result is about to open its own dialog
    const me = run;
    me.input.cancel();
    for (;;) {
      const choice = await dialog({
        title: 'Paused',
        body: `Level ${n}`,
        actions: [{ label: 'Carry on', value: 'go', primary: true }, { label: 'Settings', value: 'settings' }, { label: 'Start again', value: 'again' }, { label: 'Level map', value: 'map' }],
      });
      if (dead || me !== run) return;
      if (choice === 'settings') {
        await settingsDialog(['sound', 'haptics', 'timer']);
        if (dead || me !== run) return;
        continue;
      }
      if (choice === 'again') begin(me.level);
      else if (choice === 'map') onExit();
      return;
    }
  }

  // --- wiring that lasts as long as the page ---
  function onVisibility() {
    // Coming back to a running clock is unfriendly, so wait on the pause dialog instead.
    if (document.hidden && run?.started && run.state === 'play' && settings.get('timer')) pause();
    updateClock();
  }
  document.addEventListener('visibilitychange', onVisibility);
  const offSettings = settings.onChange(updateClock);
  // Any dialog, whoever opened it, pauses the clock. All of them are added straight to the body.
  const dialogs = new MutationObserver(updateClock);
  dialogs.observe(document.body, { childList: true });
  let first = true;
  const sizes = new ResizeObserver(() => { if (!first) run?.view.resize(); first = false; });
  sizes.observe(host);

  getLevel(n).then(level => { if (!dead) begin(level); });

  return {
    destroy() {
      dead = true;
      end();
      document.removeEventListener('visibilitychange', onVisibility);
      wide.removeEventListener('change', placeTray);
      offSettings();
      dialogs.disconnect();
      sizes.disconnect();
      document.querySelectorAll('dialog.lp-dialog').forEach(d => d.remove());
      document.documentElement.classList.remove('gs-playing');
      page.remove();
    },
  };
}
