// The coin pusher: puts the physics, the picture, the sounds and the player's pot of 2ps together.
import { h, dialog } from '../../shared/ui.js';
import { load, save, settings, buzz } from '../../shared/store.js';
import { createWorld, dropPose, loadPhysics, STEP } from './physics.js';
import { createView } from './view.js';
import { visitChange } from './purse.js';
import { BEDS } from './start.js';
import { unlockAudio, clink, win } from './sound.js';

const KEY = 'pusher', BED = 2, START = 100;
const BUSY = 4 / 60;          // most game time worked out in one frame, so a slow phone runs slower rather than stopping
const IDLE_S = 90;            // the motor rests when nobody has touched it for this long

const root = document.getElementById('app');
const stage = h('canvas', { class: 'tf-stage', tabindex: 0, role: 'application', 'aria-label': 'Coin pusher. Left and right arrows aim, space drops a coin.' });
const money = h('b'), many = h('span');
const pot = h('button', { class: 'tf-pot tf-purse', type: 'button', onclick: change }, money, many);
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const back = h('a', { class: 'lp-icon-btn', href: './', 'aria-label': 'Menu', html: icon('<path d="m15 5-7 7 7 7"/>') });
const speaker = h('button', { class: 'lp-icon-btn', type: 'button', onclick: () => { settings.set('sound', !settings.get('sound')); unlockAudio(); paintSound(); } });
const menu = h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Your score', html: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'), onclick: openMenu });
const note = h('div', { class: 'tf-note' });
const bar = h('div', { class: 'tf-top' }, back, pot, h('div', { class: 'tf-gap' }), speaker, menu);
root.append(stage, bar, note);

function paintSound() {
  const on = settings.get('sound');
  speaker.innerHTML = icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>' + (on ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5m0-5-5 5"/>'));
  speaker.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
}

let physics, world, state, aimX = 0, showing = false, frame = 0, last = 0, owed = 0, touched = 0, resting = false, dirty = false, saved = 0, said = null;

function fresh() {
  return { pot: START, dropped: 0, won: 0, lost: 0, given: START, ...pile() };
}
/** One of the starting piles, the right way round or as a mirror image. */
function pile() {
  let coins = BEDS[Math.random() * BEDS.length | 0];
  if (Math.random() < .5) coins = coins.map((v, i) => [0, 4, 5].includes(i % 7) ? -v : v);
  return { bed: BED, time: 0, coins };
}
function build() {
  world = createWorld(physics);
  world.time = state.time;
  const c = state.coins;
  for (let i = 0; i + 6 < c.length; i += 7) {
    const l = Math.hypot(c[i + 3], c[i + 4], c[i + 5], c[i + 6]) || 1;
    world.add(c[i], c[i + 1], c[i + 2], [c[i + 3] / l, c[i + 4] / l, c[i + 5] / l, c[i + 6] / l]);
  }
  world.settle();
  world.onWin = () => {
    state.pot++; state.won++; dirty = true;
    win(0); buzz(12); paint();
    pot.classList.remove('won'); void pot.offsetWidth; pot.classList.add('won');
  };
  world.onLost = () => { state.lost++; dirty = true; };
  world.onHit = clink;
}
function keep() {
  if (!world) return;
  const r = x => Math.round(x * 1000) / 1000, coins = [];
  for (let k = 0; k < world.count; k++) {
    const i = world.order[k];
    for (let j = 0; j < 3; j++) coins.push(r(world.pos[i * 4 + j]));
    for (let j = 0; j < 4; j++) coins.push(r(world.rot[i * 4 + j]));
  }
  save(KEY, { ...state, time: world.time, coins });
  dirty = false; saved = performance.now();
}

function paint() {
  money.textContent = `\u00a3${(state.pot * 2 / 100).toFixed(2)}`;
  many.textContent = `${state.pot} coin${state.pot === 1 ? '' : 's'}`;
  pot.setAttribute('aria-label', `${state.pot} 2ps. Get more from the change machine`); pot.classList.toggle('none', !state.pot);
  let say = null;
  if (resting) say = 'rest';
  else if (!state.pot) say = 'empty';
  else if (state.dropped < 3) say = 'how';
  if (say === said) return;
  said = say;
  note.hidden = !say;
  if (say === 'how') note.replaceChildren(h('p', {}, 'Slide to aim, let go to drop'));
  if (say === 'rest') note.replaceChildren(h('p', {}, 'Tap to start the machine again'));
  if (say === 'empty') note.replaceChildren(h('button', { class: 'lp-btn primary tf-broke', type: 'button', onclick: change }, 'Get more 2ps'));
}

function drop() {
  if (!state.pot || !world.slotFree(aimX)) return;
  if (world.dropAt(aimX) < 0) return;
  state.pot--; state.dropped++; dirty = true;
  paint();
}

let away = false;                       // at the change machine: this one waits
async function change() {
  unlockAudio(); away = true; stop();
  await visitChange(() => state.pot, n => { state.pot += n; state.given += n; keep(); paint(); });
  away = false; wake(); run();
}

async function openMenu() {
  const line = (a, b) => h('p', { class: 'tf-stats' }, `${a}: ${b}`);
  const go = await dialog({
    title: 'Tuppenny Falls',
    body: h('div', {}, line('Coins dropped', state.dropped), line('Coins won', state.won), line('Lost down the sides', state.lost)),
    actions: [{ label: 'Keep playing', value: null, primary: true }, { label: 'Start again', value: 'reset' }],
  });
  if (go !== 'reset') return;
  state = fresh(); build(); keep(); wake(); paint();
}

// ---- running ----
function tick(now) {
  frame = requestAnimationFrame(tick);
  owed = Math.min(BUSY, owed + Math.min(.25, (now - last) / 1000)); last = now;
  while (owed >= STEP) { world.step(); owed -= STEP; }
  const held = showing && state.pot ? dropPose(aimX) : null;
  view.draw(world, held);
  if (dirty && now - saved > 8000) keep();
  if (now - touched > IDLE_S * 1000) { resting = true; stop(); keep(); paint(); }
}
function run() {
  if (frame || document.hidden || resting || away) return;
  last = performance.now(); owed = 0;
  frame = requestAnimationFrame(tick);
}
function stop() { cancelAnimationFrame(frame); frame = 0; }
/** Any touch or key. Says whether the machine had been resting. */
function wake() {
  touched = performance.now();
  if (!resting) return false;
  resting = false; paint(); run();
  return true;
}

function begin() {
  const old = load(KEY, null);
  state = old && Array.isArray(old.coins) && old.pot >= 0 ? old : fresh();
  if (old?.pot >= 0) state.pot = old.pot;              // the pot is shared with the other machine, which may have been played first
  if (state.bed !== BED) Object.assign(state, pile());   // saved on a machine of another size: keep the pot, change the pile
  build(); paintSound(); paint();
  const lim = world.M.halfW - 1.03;
  const aim = x => { aimX = Math.max(-lim, Math.min(lim, x)); showing = true; };
  aim(0);

  let finger = null;
  stage.addEventListener('pointerdown', e => {
    if (finger !== null || e.button > 0) return;
    if (wake()) return;
    finger = e.pointerId; try { stage.setPointerCapture(finger); } catch { /* already lifted */ }
    aim(view.aim(e.clientX));
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId === finger || (finger === null && e.pointerType === 'mouse')) { touched = performance.now(); if (!resting) aim(view.aim(e.clientX)); }
  });
  stage.addEventListener('pointerup', e => {
    unlockAudio();
    if (e.pointerId !== finger) return;
    finger = null; wake(); aim(view.aim(e.clientX)); drop();
  });
  stage.addEventListener('pointercancel', e => { if (e.pointerId === finger) finger = null; });
  stage.addEventListener('contextmenu', e => e.preventDefault());
  // Safari can still start a page swipe or zoom from the picture unless the touch itself is refused.
  stage.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || (e.target.closest?.('button'))) return;
    const by = { ArrowLeft: -.5, ArrowRight: .5 }[e.key];
    if (by) { wake(); aim(aimX + by); } else if (e.key === ' ' || e.key === 'Enter') { unlockAudio(); if (!e.repeat && !wake()) drop(); } else return;
    e.preventDefault();
  });

  const fit = () => { view.resize(bar.offsetHeight, 6); view.draw(world, showing && state.pot ? dropPose(aimX) : null); };
  new ResizeObserver(fit).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); keep(); } else run(); });
  addEventListener('pagehide', keep);
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });   // the pot may have changed elsewhere since
  stage.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); keep(); });
  stage.addEventListener('webglcontextrestored', () => location.reload());
  touched = performance.now();
  fit(); run();
  if (new URLSearchParams(location.search).has('debug')) window.tf = { world, view, state, stop, drop, aim, draw: () => view.draw(world, dropPose(aimX)) };
}

let view = null;
try { view = createView(stage); } catch (e) { console.error(e); }
const sorry = text => root.replaceChildren(h('p', { class: 'tf-message' }, text));
if (!view) sorry('This phone or browser can\u2019t draw the machine. Updating it may help.');
else {
  try { physics = await loadPhysics(new URL('physics.wasm', import.meta.url)); } catch (e) { console.error(e); }
  if (physics) begin(); else sorry('The machine didn\u2019t load. Check your connection and try again. An older phone may need updating.');
}
