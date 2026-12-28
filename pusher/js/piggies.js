// PIGGIES: a mock-up of a coin pusher with letters to light and tickets to win. Shape: piggies-machine.js.
import { h, dialog, reducedMotion } from '../../shared/ui.js';
import { load, save, update, settings, buzz } from '../../shared/store.js';
import { tickets, addTickets } from '../arcade/wardrobe.js';
import { createWorld, loadPhysics, M, STEP } from './physics.js';
import { PIG, LETTERS, SLOTS, laneAt, launch, knock, PASS_S, STUCK_S } from './piggies-machine.js';
import { createView } from './view.js';
import { BEDS } from './start.js';
import { unlockAudio, clink, win, chime, bang, count } from './sound.js';
import { createFireworks } from './fireworks.js';

// The rules to change first.
const PAYS = [5, 3, 2, 1, 2, 3, 5];     // tickets for lighting P I G G I E S: the letters at the sides are harder to reach
const JACKPOT = 200, GROWS = 3;            // what the jackpot starts at, and how many coins make it go up by one

const KEY = 'piggies', BED = 1, START = 100, TOP_UP = 50, BUSY = 4 / 60, IDLE_S = 90, GAP_S = .3;
const root = document.getElementById('app');
const stage = h('canvas', { class: 'tf-stage', tabindex: 0, role: 'application', 'aria-label': 'Coin pusher with three slots. Press 1, 2 or 3 to put a coin in the left, middle or right slot.' });
const money = h('b'), won = h('b');
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const pot = h('div', { class: 'tf-pot', role: 'status' }, money);
const stubs = h('div', { class: 'tf-pot tf-tickets', role: 'status' }, h('i', { html: icon('<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4zM14 6v12"/>') }), won);
const back = h('a', { class: 'lp-icon-btn', href: './', 'aria-label': 'Menu', html: icon('<path d="m15 5-7 7 7 7"/>') });
const speaker = h('button', { class: 'lp-icon-btn', type: 'button', onclick: () => { settings.set('sound', !settings.get('sound')); unlockAudio(); paintSound(); } });
const menu = h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Your score', html: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'), onclick: openMenu });
const note = h('div', { class: 'tf-note high' }), prize = h('div', { class: 'tf-prize', 'aria-live': 'polite' });
const bar = h('div', { class: 'tf-top' }, back, pot, stubs, h('div', { class: 'tf-gap' }), speaker, menu);
const sky = h('canvas', { class: 'tf-sky', 'aria-hidden': 'true' }), fireworks = createFireworks(sky);
root.append(stage, bar, note, sky, prize);

let physics, world, view, state, frame = 0, last = 0, owed = 0, touched = 0, resting = false, dirty = false, saved = 0, said = null, ready = 0, picked = -1, party = null;
const above = new Map();                 // coins on the way down that have not reached the letters yet

function paintSound() {
  const on = settings.get('sound');
  speaker.innerHTML = icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>' + (on ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5m0-5-5 5"/>'));
  speaker.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
}
const fresh = () => ({ bed: BED, time: 0, coins: BEDS[Math.random() * BEDS.length | 0], lit: LETTERS.map(() => false), jackpot: JACKPOT, dropped: 0, letters: 0, jackpots: 0, tickets: 0 });
function build() {
  world = createWorld(physics, Math.random, PIG);
  world.time = state.time; ready = 0; above.clear();
  const c = state.coins;
  for (let i = 0; i + 6 < c.length; i += 7) {
    const l = Math.hypot(c[i + 3], c[i + 4], c[i + 5], c[i + 6]) || 1;
    world.add(c[i], c[i + 1], c[i + 2], [c[i + 3] / l, c[i + 4] / l, c[i + 5] / l, c[i + 6] / l]);
  }
  world.settle();
  world.onWin = i => { above.delete(i); state.pot++; dirty = true; win(0); buzz(12); paint(); bump(pot); };
  world.onLost = i => above.delete(i);
  world.onHit = clink;
}
function keep() {
  if (!world) return;
  const r = x => Math.round(x * 1000) / 1000, coins = [];
  for (let k = 0; k < world.count; k++) {
    const i = world.order[k];
    if (above.has(i)) continue;          // still in the air or on the pegs: given back below
    for (let j = 0; j < 3; j++) coins.push(r(world.pos[i * 4 + j]));
    for (let j = 0; j < 4; j++) coins.push(r(world.rot[i * 4 + j]));
  }
  const { pot: have, ...mine } = state;
  save(KEY, { ...mine, time: world.time, coins });
  update('pusher', {}, old => ({ ...old, pot: have + above.size }));   // one pot for both machines
  dirty = false; saved = performance.now();
}

function bump(el) { el.classList.remove('won'); void el.offsetWidth; el.classList.add('won'); }
function show(big, small) {
  if (!party) prize.replaceChildren(h('div', {}, h('b', {}, big), h('span', {}, small)));
}

// The jackpot is won and saved at once. The party only shows it: the sign runs down to nothing while the tickets run up.
const WAIT_S = 1, TICK_S = .05, COUNT_S = 5, HOLD_S = 2.2;
/** amount: what the sign runs down from. total: how many tickets to end on. */
function celebrate(amount, total) {
  const sum = h('span', { 'aria-hidden': 'true' }, '0 tickets');
  party = { amount, total, left: amount, sum, time: 0, tick: WAIT_S, rocket: 0, done: Infinity };
  prize.replaceChildren(h('div', { class: 'jackpot', 'aria-label': `Jackpot! ${amount} tickets` }, h('b', {}, 'Jackpot!'), sum));
  view.jackpot(amount); paint(); chime(2); buzz([80, 60, 80, 60, 200]);
}
function celebrating(dt) {
  const p = party;
  p.time += dt;
  if (p.left && p.time >= p.tick) {
    p.tick = p.time + TICK_S;
    p.left = Math.max(0, p.amount - Math.ceil(p.amount * Math.min(1, (p.time - WAIT_S + TICK_S) / COUNT_S)));
    view.jackpot(p.left); count(1 - p.left / p.amount);
    p.sum.textContent = `${p.amount - p.left} tickets`; won.textContent = p.total - p.left;
    if (!p.left) {
      p.done = p.time + HOLD_S; chime(2); bump(stubs); p.sum.parentNode.classList.add('full');
      if (!reducedMotion()) for (let i = 0; i < 5; i++) fireworks.launch(bang);
    }
  }
  if (p.left && p.time >= p.rocket && !reducedMotion()) { p.rocket = p.time + .3 + Math.random() * .25; fireworks.launch(bang); }
  if (p.time >= p.done) endParty();
}
function endParty() {
  if (!party) return;
  party = null; prize.replaceChildren(); view.jackpot(state.jackpot); paint();
}
/** The letters while the jackpot pays: all lit, with a dark one running along. */
const chase = LETTERS.map(() => true);
function lights() {
  if (!party) return state.lit;
  const dark = reducedMotion() ? -1 : Math.floor(party.time * 9) % LETTERS.length;
  chase.forEach((_, i) => { chase[i] = i !== dark; });
  return chase;
}
function paint() {
  money.textContent = `\u00a3${(state.pot * 2 / 100).toFixed(2)}`;
  pot.setAttribute('aria-label', `${state.pot} coins`);
  won.textContent = party ? party.total - party.left : tickets();
  stubs.setAttribute('aria-label', `${tickets()} tickets`);
  const say = resting ? 'rest' : !state.pot ? 'empty' : state.dropped < 3 ? 'how' : null;
  if (say === said) return;
  said = say; note.hidden = !say;
  if (say === 'how') note.replaceChildren(h('p', {}, 'Tap a slot to put a 2p in'));
  if (say === 'rest') note.replaceChildren(h('p', {}, 'Tap to start the machine again'));
  if (say === 'empty') note.replaceChildren(h('button', { class: 'lp-btn primary', type: 'button', onclick: () => { unlockAudio(); wake(); state.pot += TOP_UP; dirty = true; paint(); } }, 'Have another \u00a31 of 2ps, free'));
}

let rehearse = new URLSearchParams(location.search).has('celebrate');   // piggies.html?celebrate: the first coin sets off the party, with no tickets won
function insert(slot) {
  if (!state.pot || world.time < ready) return;
  const i = world.throwIn(launch(slot, Math.random));
  if (i < 0) return;
  above.set(i, world.time + STUCK_S); ready = world.time + GAP_S;
  state.pot--; state.dropped++; dirty = true; paint();
  if (state.dropped % GROWS === 0) { state.jackpot++; if (!party) view.jackpot(state.jackpot); }
  if (rehearse) { rehearse = false; celebrate(state.jackpot, tickets() + state.jackpot); }
}
/** A coin has come down through a lane. */
function through(lane) {
  const n = lane.letter;
  if (n < 0) return;
  dirty = true; state.letters++;
  state.lit[n] = !state.lit[n];
  if (!state.lit[n]) { show(LETTERS[n], 'switched off'); chime(0); return; }
  let got = PAYS[n];
  if (state.lit.every(Boolean)) {
    const jackpot = state.jackpot;
    got += jackpot; state.jackpots++; state.lit.fill(false); state.jackpot = JACKPOT;
    addTickets(got); state.tickets += got; keep(); celebrate(jackpot, tickets());
    return;
  }
  show(LETTERS[n], `${got} ticket${got === 1 ? '' : 's'}`); chime(1); buzz(15);
  addTickets(got); state.tickets += got; paint(); bump(stubs);
}
const sL = Math.sin(M.lean), cL = Math.cos(M.lean);
function watch() {
  for (const [i, late] of above) {
    const p = i * 4, y = world.pos[p + 1] - M.back, z = world.pos[p + 2] - M.lipZ, off = z * sL - y * cL, s = y * sL + z * cL;
    if (off < .5 && s < PASS_S && y > 0) { above.delete(i); through(laneAt(world.pos[p])); }
    else if (z < 0 && world.lin[p + 2] < 0) above.delete(i);   // bounced out over the front of the glass
    else if (world.time > late) { knock(world, i, Math.random); above.set(i, world.time + STUCK_S); }
  }
}

async function openMenu() {
  const line = (a, b) => h('p', { class: 'tf-stats' }, `${a}: ${b}`);
  const go = await dialog({
    title: 'Piggies',
    body: h('div', {}, h('p', {}, `Light a letter to win tickets. A second coin through it switches it off again. Light all seven to win the jackpot, which goes up by one for every ${GROWS} coins you put in.`),
      line('Coins put in', state.dropped), line('Went through a letter', state.letters), line('Tickets won', state.tickets), line('Jackpots', state.jackpots)),
    actions: [{ label: 'Keep playing', value: null, primary: true }, { label: 'Start again', value: 'reset' }],
  });
  if (go !== 'reset') return;
  endParty();
  state = { ...fresh(), pot: START }; build(); keep(); wake(); paint(); view.jackpot(state.jackpot);
}

const held = () => picked < 0 || !state.pot ? null : { x: SLOTS[picked], y: -6.6, z: -2.9, q: [Math.SQRT1_2, 0, 0, Math.SQRT1_2] };
const draw = () => view.draw(world, held(), lights());
function tick(now) {
  frame = requestAnimationFrame(tick);
  const dt = Math.min(.25, (now - last) / 1000);
  owed = Math.min(BUSY, owed + dt); last = now;
  while (owed >= STEP) { world.step(); if (above.size) watch(); owed -= STEP; }
  if (party) { touched = now; celebrating(dt); }
  draw(); fireworks.step(dt);
  if (dirty && now - saved > 8000) keep();
  if (now - touched > IDLE_S * 1000) { resting = true; stop(); keep(); paint(); }
}
function run() {
  if (frame || document.hidden || resting) return;
  last = performance.now(); owed = 0; frame = requestAnimationFrame(tick);
}
function stop() { cancelAnimationFrame(frame); frame = 0; }
function wake() {
  touched = performance.now();
  if (!resting) return false;
  resting = false; paint(); run();
  return true;
}

function begin() {
  const old = load(KEY, null), have = load('pusher', null)?.pot;
  state = { ...(old?.bed === BED && Array.isArray(old.coins) && old.lit?.length === 7 ? old : fresh()), pot: have >= 0 ? have : START };
  state.jackpot = Math.max(JACKPOT, state.jackpot || 0);
  build(); paintSound(); paint(); view.jackpot(state.jackpot);
  let finger = null;
  stage.addEventListener('pointerdown', e => {
    if (finger !== null || e.button > 0 || wake()) return;
    const slot = view.slotAt(e.clientX, e.clientY);
    if (slot < 0) return;
    finger = e.pointerId; try { stage.setPointerCapture(finger); } catch { /* already lifted */ }
    picked = slot;
  });
  stage.addEventListener('pointermove', e => { 
    const slot = view.slotAt(e.clientX, e.clientY);
    if (e.pointerId === finger) picked = slot; else if (e.pointerType === 'mouse') stage.style.cursor = slot < 0 ? '' : 'pointer';
  });
  stage.addEventListener('pointerup', e => {
    unlockAudio();
    if (e.pointerId !== finger) return;
    finger = null; wake(); picked = -1;
    const slot = view.slotAt(e.clientX, e.clientY);
    if (slot >= 0) insert(slot);
  });
  stage.addEventListener('pointercancel', e => { if (e.pointerId === finger) { finger = null; picked = -1; } });
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('touchstart', e => e.preventDefault(), { passive: false });   // Safari's page swipes
  addEventListener('keydown', e => {
    const slot = '123'.indexOf(e.key);
    if (slot < 0 || e.repeat || document.querySelector('dialog[open]')) return;
    unlockAudio(); if (!wake()) insert(slot);
  });
  new ResizeObserver(() => { fireworks.resize(); view.resize(bar.offsetHeight, 6); draw(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); keep(); } else run(); });
  addEventListener('pagehide', keep);
  stage.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); keep(); });
  stage.addEventListener('webglcontextrestored', () => location.reload());
  touched = performance.now();
  view.resize(bar.offsetHeight, 6); run();
  if (new URLSearchParams(location.search).has('debug')) window.tf = { get world() { return world; }, get state() { return state; }, view, stop, insert, watch, through, draw, get party() { return party; } };
}

const sorry = text => root.replaceChildren(h('p', { class: 'tf-message' }, text));
try { view = createView(stage, PIG); } catch (e) { console.error(e); }
if (!view) sorry('This phone or browser can\u2019t draw the machine. Updating it may help.');
else {
  try { physics = await loadPhysics(new URL('physics.wasm', import.meta.url)); } catch (e) { console.error(e); }
  if (physics) begin(); else sorry('The machine didn\u2019t load. Check your connection and try again. An older phone may need updating.');
}
