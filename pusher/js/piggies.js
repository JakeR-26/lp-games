// PIGGIES: a coin pusher with letters to light, tickets to win, and prizes in the pile. Its shape is in piggies-machine.js, its
// look in piggies-cabinet.js and piggies-art.js.
import '../../shared/pwa.js';
import { h, dialog, reducedMotion } from '../../shared/ui.js';
import { load, save, update, settings, buzz } from '../../shared/store.js';
import { tickets, addTickets } from '../arcade/wardrobe.js';
import { createWorld, loadPhysics, M, STEP } from './physics.js';
import { PIG, LETTERS, LANES, SLOTS, wayDown, launch, knock, STUCK_S } from './piggies-machine.js';
import { createView } from './view.js';
import { visitChange } from './purse.js';
import { CABINET, BADGE } from './piggies-cabinet.js';
import { BUNDLE } from './kit.js';
import { BUNDLES } from './pens.js';
import { BADGES, MOODS, badge, ticketPaper } from './piggies-art.js';
import { createPrinter } from './printer.js';
import { BEDS } from './start.js';
import { unlockAudio, clink, win, chime, bang, count, tick as click, tune, shower as fanfare } from './sound.js';
import { createFireworks } from './fireworks.js';

// The rules to change first.
const PAYS = [2, 1, 1, 1, 1, 1, 2];     // tickets for lighting P I G G I E S
const JACKPOT = 200, GROWS = 3;            // what the jackpot starts at, and how many coins make it go up by one
const PRIZES = 4, NEXT = 10;               // how many prizes lie in the pile, and how many coins are played before a missing one is replaced
const BADGE_EVERY = 3, AGAIN = 25;         // one prize in this many is a badge, and what each badge won is worth in tickets
const THIN = 200, SHOWER = 50;             // when fewer coins than this are left in the machine it showers this many in

const KEY = 'piggies', BED = 1, START = 100, BUSY = 4 / 60, IDLE_S = 90, GAP_S = .12;
const root = document.getElementById('app');
const stage = h('canvas', { class: 'tf-stage', tabindex: 0, role: 'application', 'aria-label': 'Coin pusher with three slots. Press 1, 2 or 3 to put a coin in the left, middle or right slot.' });
const money = h('b'), won = h('b');
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const pot = h('button', { class: 'tf-pot tf-purse', type: 'button', onclick: change }, money);
const tally = () => { won.textContent = total(); stubs.classList.toggle('long', won.textContent.length > 4); };      // smaller figures, so that the bar still fits a phone
const stubs = h('div', { class: 'tf-pot tf-tickets', role: 'status' }, h('i', { html: icon('<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4zM14 6v12"/>') }), won);
const printer = createPrinter(ticketPaper(), stubs, { onCount: n => { owing = Math.max(0, owing - n); paint(); if (!party) click(); }, onTorn: () => tune([1047, 1568], .05, .1) });
const back = h('a', { class: 'lp-icon-btn', href: './', 'aria-label': 'Menu', html: icon('<path d="m15 5-7 7 7 7"/>') });
const speaker = h('button', { class: 'lp-icon-btn', type: 'button', onclick: () => { settings.set('sound', !settings.get('sound')); unlockAudio(); paintSound(); } });
const menu = h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Your score', html: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'), onclick: openMenu });
const note = h('div', { class: 'tf-note high' }), prize = h('div', { class: 'tf-prize', 'aria-live': 'polite' });
const bar = h('div', { class: 'tf-top' }, back, pot, stubs, h('div', { class: 'tf-gap' }), speaker, menu);
const sky = h('canvas', { class: 'tf-sky', 'aria-hidden': 'true' }), fireworks = createFireworks(sky);
const pops = h('div', { class: 'pg-pops', 'aria-hidden': 'true' });
root.append(stage, printer.el, pops, bar, note, sky, prize);

let physics, world, view, state, frame = 0, last = 0, owed = 0, touched = 0, resting = false, dirty = false, saved = 0, said = null, ready = 0, picked = -1, party = null;
let owing = 0, raining = 0, drip = 0, mood = 0, moodFor = 0, blink = 3;   // owing: tickets won but still to come out of the printer
const toys = new Map();                  // the prizes in the machine: which coin place, and { badge } or { bundle }
const above = new Map();                 // coins on the way down that have not reached the letters yet

function paintSound() {
  const on = settings.get('sound');
  speaker.innerHTML = icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>' + (on ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5m0-5-5 5"/>'));
  speaker.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
}
const fresh = () => ({ bed: BED, time: 0, coins: BEDS[Math.random() * BEDS.length | 0], lit: LETTERS.map(() => false), jackpot: JACKPOT, dropped: 0, letters: 0, jackpots: 0, tickets: 0, badges: [], toys: null, stocked: 0 });
function build() {
  world = createWorld(physics, Math.random, PIG);
  world.time = state.time; ready = 0; above.clear();
  const c = state.coins;
  for (let i = 0; i + 6 < c.length; i += 7) {
    const l = Math.hypot(c[i + 3], c[i + 4], c[i + 5], c[i + 6]) || 1;
    world.add(c[i], c[i + 1], c[i + 2], [c[i + 3] / l, c[i + 4] / l, c[i + 5] / l, c[i + 6] / l]);
  }
  toys.clear(); raining = 0;
  if (state.toys) for (const [kind, id, x, y, z, ...q] of state.toys) { const l = Math.hypot(...q) || 1; addToy(kind ? { badge: id } : { bundle: id }, x, y, z, q.map(v => v / l)); }
  world.settle();
  if (!state.toys) [[-6.5, 4.2, { bundle: 0 }], [5.5, 5, { badge: newBadge() }], [-.5, 7.5, { bundle: 1 }], [8, 9, { bundle: 0 }]].forEach(([x, y, toy]) => addToy(toy, x, y, 3.6));
  world.onWin = i => { if (toys.has(i)) { wonToy(i); return; } above.delete(i); state.pot++; dirty = true; win(0); buzz(12); paint(); bump(pot); };
  world.onLost = i => { if (toys.has(i)) wonToy(i); else above.delete(i); };
  world.onHit = clink;
}
/** Any badge that is not already in the pile, so the last few take some finding. The very first are always new. */
const newBadge = () => {
  const free = BADGES.map((_, i) => i).filter(i => ![...toys.values()].some(t => t.badge === i) && (state.badges.length > 1 || !state.badges.includes(i)));
  return free[Math.random() * free.length | 0];
};
function addToy(toy, x, y, z, q) {
  const s = toy.badge === undefined ? BUNDLE : BADGE, i = world.add(x, y, z, q, s.r, s.h);
  if (i >= 0) toys.set(i, toy);
  return i;
}
/** A prize has gone off the edge: any edge, since losing one down the side would only annoy. */
function wonToy(i) {
  const toy = toys.get(i);
  toys.delete(i); state.stocked = state.dropped; dirty = true; buzz([40, 40, 80]); feel('happy', 2.5);
  if (toy.badge === undefined) {
    const n = BUNDLES[toy.bundle];
    pay(n); show(`+${n}`, 'ticket bundle'); tune([523, 784, 1047, 1319, 1568]);
    if (!reducedMotion()) fireworks.launch(bang);
    return;
  }
  const again = state.badges.includes(toy.badge), b = BADGES[toy.badge];
  if (!again) state.badges.push(toy.badge);
  pay(AGAIN); tune([659, 784, 1047, 1319, 1568, 2093], .09);
  if (!party) prize.replaceChildren(h('div', { class: 'pg-won' }, badgePicture(toy.badge, 132), h('b', {}, b.name), h('span', {}, again ? `You have this one, so ${AGAIN} tickets` : `New badge! ${state.badges.length} of ${BADGES.length}`)));
  if (!reducedMotion()) for (let k = 0; k < 3; k++) fireworks.launch(bang);
}
function badgePicture(id, size) {
  const c = h('canvas', { width: size * 2, height: size * 2, style: `width:${size}px;height:${size}px` }), g = c.getContext('2d');
  g.translate(size, size); badge(g, id, size - 2);
  return c;
}
/** Give tickets: they are yours at once, and the printer shows them coming. */
function pay(n) { owing += n; addTickets(n); state.tickets += n; printer.print(n); paint(); }
/** Replace prizes that have been won, and top up the coins when the pile gets thin. */
function stock(dt) {
  if (toys.size < PRIZES && state.dropped - state.stocked >= NEXT) {
    const toy = Math.random() * BADGE_EVERY < 1 ? { badge: newBadge() } : { bundle: [0, 0, 0, 0, 1, 1][Math.random() * 6 | 0] };
    if (addToy(toy, (Math.random() - .5) * 17, 10.5, 13) >= 0) { state.stocked = state.dropped; tune([1319, 1047, 784], .08, .1); }
  }
  if (!raining && !party && world.count < THIN) rain(SHOWER, 'Coin shower!');
  if (raining && (drip -= dt) <= 0) {
    drip = .045; raining--;
    const a = Math.random() * 3, t = Math.random() * 6;
    const i = world.throwIn({ x: (Math.random() - .5) * 21, y: 11 + Math.random() * 7, z: 13 + Math.random() * 2, q: [Math.sin(a / 2) * Math.cos(t), Math.sin(a / 2) * Math.sin(t), 0, Math.cos(a / 2)], v: [0, 0, -8], w: [Math.random() * 8 - 4, Math.random() * 8 - 4, 0] });
    if (i < 0) raining = 0;
  }
}
function rain(n, say) { raining = n; dirty = true; fanfare(); feel('happy', 3); if (say) show(say, `${n} more 2ps`); }
/** The pig's face, for this many seconds. */
function feel(name, seconds) { mood = MOODS.indexOf(name); moodFor = seconds; }
function keep() {
  if (!world) return;
  const r = x => Math.round(x * 1000) / 1000, coins = [];
  for (let k = 0; k < world.count; k++) {
    const i = world.order[k];
    if (above.has(i) || toys.has(i)) continue;   // coins still in the air or on the pegs are given back below
    for (let j = 0; j < 3; j++) coins.push(r(world.pos[i * 4 + j]));
    for (let j = 0; j < 4; j++) coins.push(r(world.rot[i * 4 + j]));
  }
  const { pot: have, ...mine } = state;
  const prizes = [...toys].map(([i, t]) => [t.badge === undefined ? 0 : 1, t.badge ?? t.bundle, ...[...world.pos.slice(i * 4, i * 4 + 3), ...world.rot.slice(i * 4, i * 4 + 4)].map(r)]);
  save(KEY, { ...mine, time: world.time, coins, toys: prizes });
  update('pusher', {}, old => ({ ...old, pot: have + above.size }));   // one pot for both machines
  dirty = false; saved = performance.now();
}

function bump(el) { el.classList.remove('won'); void el.offsetWidth; el.classList.add('won'); }
/** Words that jump up from a point of the machine. */
function pop(p, text, off = false) {
  const [x, y] = view.toScreen(p), el = h('b', { class: off ? 'off' : '', style: `left:${x}px;top:${y}px` }, text);
  pops.append(el); setTimeout(() => el.remove(), 1100);
}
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
  view.jackpot(amount); paint(); chime(2); feel('wow', 9); printer.print(amount, WAIT_S + COUNT_S); buzz([80, 60, 80, 60, 200]);
}
function celebrating(dt) {
  const p = party;
  p.time += dt;
  if (p.left && p.time >= p.tick) {
    p.tick = p.time + TICK_S;
    p.left = Math.max(0, p.amount - Math.ceil(p.amount * Math.min(1, (p.time - WAIT_S + TICK_S) / COUNT_S)));
    view.jackpot(p.left); count(1 - p.left / p.amount);
    p.sum.textContent = `${p.amount - p.left} tickets`; tally();
    if (!p.left) {
      p.done = p.time + HOLD_S; chime(2); rain(20); bump(stubs); p.sum.parentNode.classList.add('full');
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
  if (!party) {
    // One to go: it winks at you.
    if (state.lit.filter(Boolean).length !== LETTERS.length - 1) return state.lit;
    return state.lit.map(on => on || Math.sin(clock * 5) > .3);
  }
  const dark = reducedMotion() ? -1 : Math.floor(party.time * 9) % LETTERS.length;
  chase.forEach((_, i) => { chase[i] = i !== dark; });
  return chase;
}
/** The tickets to show: what has been won, less what is still being counted out. */
const total = () => party ? party.total - party.left : tickets() - owing;
function paint() {
  money.textContent = `\u00a3${(state.pot * 2 / 100).toFixed(2)}`;
  pot.setAttribute('aria-label', `${state.pot} 2ps. Get more from the change machine`); pot.classList.toggle('none', !state.pot);
  tally();
  stubs.setAttribute('aria-label', `${tickets()} tickets`);
  const say = resting ? 'rest' : !state.pot ? 'empty' : state.dropped < 3 ? 'how' : null;
  if (say === said) return;
  said = say; note.hidden = !say;
  if (say === 'how') note.replaceChildren(h('p', {}, 'Tap a slot to put a 2p in'));
  if (say === 'rest') note.replaceChildren(h('p', {}, 'Tap to start the machine again'));
  if (say === 'empty') note.replaceChildren(h('button', { class: 'lp-btn primary tf-broke', type: 'button', onclick: change }, 'Get more 2ps'));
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
  const l = LANES[n + 1], at = [(l.from + l.to) / 2, M.back - .6, 6.2];
  if (!state.lit[n]) { pop(at, 'Off!', true); tune([392, 294], .09, .13); feel('wow', 1); return; }
  const got = PAYS[n], on = state.lit.filter(Boolean).length;
  if (on === LETTERS.length) {
    const jackpot = state.jackpot, all = got + jackpot;
    state.jackpots++; state.lit.fill(false); state.jackpot = JACKPOT;
    addTickets(all); state.tickets += all; owing = 0; printer.stop(); keep(); celebrate(jackpot, tickets());
    return;
  }
  pop(at, `+${got}`); pay(got); buzz(15); feel(on === LETTERS.length - 1 ? 'wow' : 'happy', 1.6);
  tune([0, 4, 7].map(k => 440 * 2 ** ((on * 2 + k) / 12)));
  if (on === LETTERS.length - 1) show('One to go!', `for ${state.jackpot} tickets`);
}
function watch() {
  for (const [i, late] of above) {
    const lane = wayDown(world, i);
    if (lane) { above.delete(i); if (lane !== 'out') through(lane); }
    else if (world.time > late) { knock(world, i, Math.random); above.set(i, world.time + STUCK_S); }
  }
}

let away = false;                       // at the change machine: this one waits
async function change() {
  unlockAudio(); away = true; stop();
  await visitChange(() => state.pot, n => { state.pot += n; keep(); paint(); });
  away = false; wake(); run();
}

async function openMenu() {
  const line = (a, b) => h('p', { class: 'tf-stats' }, `${a}: ${b}`);
  const own = h('div', { class: 'pg-badges' }, BADGES.map((b, i) => state.badges.includes(i) ? h('div', {}, badgePicture(i, 60), b.name) : h('div', {}, h('i', {}, '?'), '\u00a0')));
  const go = await dialog({
    title: 'Piggies',
    body: h('div', {}, h('p', {}, `Push ticket bundles and badges off the front to win them. Light a letter to win tickets. A second coin through it switches it off again. Light all seven to win the jackpot, which goes up by one for every ${GROWS} coins you put in.`),
      h('b', {}, `Your badges: ${state.badges.length} of ${BADGES.length}`), own,
      line('Coins put in', state.dropped), line('Went through a letter', state.letters), line('Tickets won', state.tickets), line('Jackpots', state.jackpots)),
    actions: [{ label: 'Keep playing', value: null, primary: true }, { label: 'Start again', value: 'reset' }],
  });
  if (go !== 'reset') return;
  endParty(); printer.stop(); owing = 0;
  state = { ...fresh(), pot: START, badges: state.badges }; build(); keep(); wake(); paint(); view.jackpot(state.jackpot);
}

const held = () => picked < 0 || !state.pot ? null : { x: SLOTS[picked], y: -6.6, z: -2.9, q: [Math.SQRT1_2, 0, 0, Math.SQRT1_2] };
let clock = 0;                          // runs the lights and the pig: faster while the jackpot pays
const scene = { time: 0, pace: 4 / 3, lit: null, mood: 0, toys: [], glow: -1 };
function draw() {
  scene.time = reducedMotion() ? 0 : clock; scene.lit = lights(); scene.mood = mood; scene.glow = picked;
  scene.toys = [...toys].map(([i, t]) => [i, t.badge ?? BADGES.length + t.bundle]);
  view.draw(world, held(), scene);
}
/** The pig goes back to looking about and blinking. */
function face(dt) {
  if (moodFor > 0) { moodFor -= dt; if (moodFor <= 0) mood = 0; return; }
  blink -= dt;
  if (blink < 0) { mood = mood ? 0 : 1; blink = mood ? .13 : 1.5 + Math.random() * 3; }
}
function fit() {
  view.resize(bar.offsetHeight, 6);
  // The printer goes on the right-hand side of the cabinet.
  const [x, y] = view.toScreen([M.halfW + M.gutterW, 13, 1.9]), wide = Math.max(40, Math.min(64, innerWidth * .115));
  const left = Math.min(x, innerWidth - wide - 3);
  printer.place(left, y, wide, innerHeight - y);
}
function tick(now) {
  frame = requestAnimationFrame(tick);
  const dt = Math.min(.25, (now - last) / 1000);
  owed = Math.min(BUSY, owed + dt); last = now;
  while (owed >= STEP) { world.step(); if (above.size) watch(); owed -= STEP; }
  clock += dt * (party ? 2 : 1); face(dt); stock(dt); printer.step(dt);
  if (party) { touched = now; celebrating(dt); }
  draw(); fireworks.step(dt);
  if (dirty && now - saved > 8000) keep();
  if (now - touched > IDLE_S * 1000) { resting = true; stop(); keep(); paint(); }
}
function run() {
  if (frame || document.hidden || resting || away) return;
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
  // Progress moved from another device comes without its pile, so that starts afresh.
  const pile = old?.bed === BED && Array.isArray(old.coins);
  state = { ...fresh(), ...(old?.lit?.length === 7 ? old : {}), ...(pile ? {} : { bed: BED, time: 0, coins: fresh().coins, toys: null }), pot: have >= 0 ? have : START };
  state.badges ??= []; state.stocked ??= state.dropped;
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
  new ResizeObserver(() => { fireworks.resize(); fit(); draw(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); keep(); } else run(); });
  addEventListener('pagehide', keep);
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });   // the pot may have changed elsewhere since
  stage.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); keep(); });
  stage.addEventListener('webglcontextrestored', () => location.reload());
  touched = performance.now();
  fit(); run();
  if (new URLSearchParams(location.search).has('debug')) window.tf = { get world() { return world; }, get state() { return state; }, view, stop, insert, watch, through, draw, get party() { return party; }, toys, wonToy, rain, stock, printer, set clock(t) { clock = t; }, feel };
}

const sorry = text => root.replaceChildren(h('p', { class: 'tf-message' }, text));
try { view = createView(stage, PIG, CABINET); } catch (e) { console.error(e); }
if (!view) sorry('This phone or browser can\u2019t draw the machine. Updating it may help.');
else {
  try { physics = await loadPhysics(new URL('physics.wasm', import.meta.url)); } catch (e) { console.error(e); }
  if (physics) begin(); else sorry('The machine didn\u2019t load. Check your connection and try again. An older phone may need updating.');
}
