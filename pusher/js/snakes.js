// Snakes and Ladders: a coin pusher with a board to climb. A big push of 2ps off the front throws the dice, and the lit square moves.
// Its shape is in snakes-machine.js, the board and its rules in snakes-rules.js, its look in snakes-cabinet.js and snakes-art.js.
import '../../shared/pwa.js';
import { h, dialog, reducedMotion } from '../../shared/ui.js';
import { load, save, update, settings, buzz } from '../../shared/store.js';
import { tickets, addTickets } from '../arcade/wardrobe.js';
import { createWorld, loadPhysics, M, STEP } from './physics.js';
import { SNAKES, APRON, TILL, TILL_SIZE, onPanel, putIn, rollOn, rolling, blocked, leave, settle, landed } from './snakes-machine.js';
import { JACKPOT, PUSH, SHOWER, BOARDS, boardOf, tripOf, cellOf, takeTurn, rollDice } from './snakes-rules.js';
import { createView } from './view.js';
import { visitChange } from './purse.js';
import { CABINET, CHIP, SPIN_S, toGo } from './snakes-cabinet.js';
import { TILES, tile, chip, ticketPaper, newBoard } from './snakes-art.js';
import { snakesNow } from './snakes-movers.js';
import { BUNDLE } from './kit.js';
import { BUNDLES, canvas, coin2p, fade, slab } from './pens.js';
import { createPrinter } from './printer.js';
import { BEDS } from './snakes-start.js';
import { unlockAudio, clink, win, chime, bang, count, tick as click, tune, shower as fanfare } from './sound.js';
import { createFireworks } from './fireworks.js';

const VERSION = 's2';                      // shown with an error, to tell which copy of the page it came from
// More rules to change. The board's own are at the top of snakes-rules.js.
const PRIZES = 4, NEXT = 10;               // how many prizes lie in the pile, and how many coins are played before a missing one is replaced
const CHIP_EVERY = 6;                      // one prize in this many is a free roll chip
const THIN = 250;                          // when fewer coins than this are left in the machine it showers more in

const KEY = 'snakes', BED = 2, START = 100, BUSY = 4 / 60, IDLE_S = 90, GAP_S = .12, LATE_S = 4;
const FULL = 40;                           // the most 2ps lying in the drop tray. More are still counted, but the ones at the bottom are taken out of sight
const root = document.getElementById('app');
let stage = h('canvas', { class: 'tf-stage', tabindex: 0, role: 'application', 'aria-label': 'Coin pusher with a snakes and ladders board. Press 1 or 2 to put a coin in the left or right slot.' });
const money = h('b'), won = h('b');
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const pot = h('button', { class: 'tf-pot tf-purse', type: 'button', onclick: change }, money);
const tally = () => { won.textContent = total(); stubs.classList.toggle('long', won.textContent.length > 4); };      // smaller figures, so that the bar still fits a phone
const stubs = h('div', { class: 'tf-pot tf-tickets', role: 'status' }, h('i', { html: icon('<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4zM14 6v12"/>') }), won);
const printer = createPrinter(ticketPaper(), stubs, { onCount: n => { owing = Math.max(0, owing - n); paint(); if (!party) click(); }, onTorn: () => tune([1047, 1568], .05, .1) });
const back = h('a', { class: 'lp-icon-btn', href: './', 'aria-label': 'Menu', html: icon('<path d="m15 5-7 7 7 7"/>') });
const speaker = h('button', { class: 'lp-icon-btn', type: 'button', onclick: () => { settings.set('sound', !settings.get('sound')); unlockAudio(); paintSound(); } });
const menu = h('button', { class: 'lp-icon-btn', type: 'button', 'aria-label': 'Rules and your score', html: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'), onclick: openMenu });
const note = h('div', { class: 'tf-note' }), prize = h('div', { class: 'tf-prize', 'aria-live': 'polite' });
const bar = h('div', { class: 'tf-top' }, back, pot, stubs, h('div', { class: 'tf-gap' }), speaker, menu);
const sky = h('canvas', { class: 'tf-sky', 'aria-hidden': 'true' }), fireworks = createFireworks(sky);
const pops = h('div', { class: 'pg-pops', 'aria-hidden': 'true' });
// The drop tray is a button: it lies over the tray itself, with nothing to see but the tray.
const collect = h('button', { class: 'sl-collect', type: 'button', onclick: empty });
let pressed = false;
for (const [type, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['pointerleave', false]]) collect.addEventListener(type, () => { pressed = on; });
const safe = h('div', { class: 'sl-safe' });               // as tall as the part of the screen a phone keeps for itself at the bottom
root.append(stage, printer.el, pops, bar, note, sky, prize, collect, safe);

let physics, world, view, state, frame = 0, last = 0, owed = 0, touched = 0, resting = false, dirty = false, saved = 0, said = null, picked = -1, party = null;
let owing = 0, raining = 0, drip = 0;   // owing: tickets won but still to come out of the printer
let go = null, dice = { n: 6, since: 99 }, light = 1, trail = [];   // go: the turn being shown. light: the lit square
const ready = [0, 0];                    // when each slot takes its next coin
const toys = new Map();                  // the prizes in the machine: which coin place, and { chip } or { bundle }
const rollers = [];                      // coins on the way down the channels
let push = { n: 0, last: -9, shown: 0 };       // the push going on: how many 2ps so far, and when the last one fell
const inTray = [];                       // the coins lying in the drop tray, oldest first. state.tray is how many there are, counting any out of sight
const above = new Map();                 // coins rolling across the shelf that have not fallen over yet: how each came out, and when to give up on it

function paintSound() {
  const on = settings.get('sound');
  speaker.innerHTML = icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>' + (on ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5m0-5-5 5"/>'));
  speaker.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
}
const fresh = () => ({ bed: BED, time: 0, coins: BEDS[Math.random() * BEDS.length | 0], square: 1, jackpot: JACKPOT, double: false, board: 0, choice: null, trip: null, waiting: 0, dropped: 0, rolls: 0, jackpots: 0, best: 1, tickets: 0, toys: null, stocked: 0, tray: 0 });
function build() {
  world = createWorld(physics, Math.random, SNAKES);
  world.time = state.time; ready.fill(0); above.clear(); rollers.length = 0;
  const c = state.coins;
  for (let i = 0; i + 6 < c.length; i += 7) {
    const l = Math.hypot(c[i + 3], c[i + 4], c[i + 5], c[i + 6]) || 1;
    world.add(c[i], c[i + 1], c[i + 2], [c[i + 3] / l, c[i + 4] / l, c[i + 5] / l, c[i + 6] / l]);
  }
  toys.clear(); raining = 0;
  if (state.toys) for (const [kind, id, x, y, z, ...q] of state.toys) { const l = Math.hypot(...q) || 1; addToy(kind ? { chip: true } : { bundle: id }, x, y, z, q.map(v => v / l)); }
  world.settle();
  if (!state.toys) [[-6, 4.2, { bundle: 0 }], [5, 5, { chip: true }], [-.5, 7.5, { bundle: 1 }], [7, 9, { bundle: 0 }]].forEach(([x, y, toy]) => addToy(toy, x, y, 3.6));
  world.onWin = i => {
    if (toys.has(i)) { wonToy(i); world.pos[i * 4 + 2] = -40; return; }      // out of the tray: it is yours already
    above.delete(i); dirty = true; win(0); buzz(12);
    fell(i);
  };
  world.onLost = i => { if (toys.has(i)) wonToy(i); else above.delete(i); };
  world.onHit = clink;
  inTray.length = 0; push = { n: 0, last: -9, shown: 0 };
  for (let k = Math.min(FULL, state.tray); k > 0; k--) {      // what was left in the tray last time
    const i = world.add((Math.random() - .5) * 8, -SNAKES.slide.y - 1.05 - Math.random() * 2, SNAKES.trayZ + .2 + k * .06);
    if (i >= 0) { world.down[i] = 1; inTray.push(i); }
  }
  go = null; trail = []; light = state.square; view.jackpot(state.jackpot); putUp(); words(); offer();
}
let up = 0, unveiled = 9;                // the board that is up, and how long ago it was changed
/** Put up the board the game is on, if another one is up. Says whether it did. */
function putUp() {
  const now = BOARDS.indexOf(boardOf(state));
  if (now === up) return false;
  up = now; view.parts.board(now);
  return true;
}
function addToy(toy, x, y, z, q) {
  const s = toy.chip ? CHIP : BUNDLE, i = world.add(x, y, z, q, s.r, s.h);
  if (i >= 0) toys.set(i, toy);
  return i;
}
/** A prize has gone off the edge: any edge, since losing one down the side would only annoy. */
function wonToy(i) {
  const toy = toys.get(i);
  toys.delete(i); state.stocked = state.dropped; dirty = true; buzz([40, 40, 80]);
  if (toy.chip) {
    tellAt(true);
    if (!party) prize.replaceChildren(h('div', { class: 'pg-won' }, picture(120, 120, g => { g.translate(120, 120); chip(g, 118); }), h('b', {}, 'Free roll!')));
    tune([659, 784, 1047, 1319, 1568, 2093], .09); addRoll();
  } else {
    const n = BUNDLES[toy.bundle];
    pay(n); show(`+${n}`, 'ticket bundle'); tune([523, 784, 1047, 1319, 1568]);
  }
  if (!reducedMotion()) fireworks.launch(bang);
}
function picture(w, tall, draw) {
  const c = canvas(w * 2, tall * 2); c.style.cssText = `width:${w}px;height:${tall}px`; draw(c.getContext('2d'));
  return c;
}
/** Give tickets: they are yours at once, and the printer shows them coming. */
function pay(n) { owe(n); printer.print(n); }
function owe(n) { owing += n; addTickets(n); state.tickets += n; dirty = true; paint(); }
const dropBundle = n => addToy({ bundle: n }, (Math.random() - .5) * 15, 9.5, 13);
/** Replace prizes that have been won, and top up the coins when the pile gets thin. */
function stock(dt) {
  if (toys.size < PRIZES && state.dropped - state.stocked >= NEXT) {
    const i = Math.random() * CHIP_EVERY < 1 ? addToy({ chip: true }, (Math.random() - .5) * 15, 9.5, 13) : dropBundle([0, 0, 0, 0, 1, 1][Math.random() * 6 | 0]);
    if (i >= 0) { state.stocked = state.dropped; tune([1319, 1047, 784], .08, .1); }
  }
  if (!raining && !party && world.count - inTray.length < THIN) rain(SHOWER, 'Coin shower!');
  if (raining && (drip -= dt) <= 0) {
    drip = .045; raining--;
    const a = Math.random() * 3, t = Math.random() * 6;
    const i = world.throwIn({ x: (Math.random() - .5) * 19, y: 10 + Math.random() * 5, z: 13 + Math.random() * 2, q: [Math.sin(a / 2) * Math.cos(t), Math.sin(a / 2) * Math.sin(t), 0, Math.cos(a / 2)], v: [0, 0, -8], w: [Math.random() * 8 - 4, Math.random() * 8 - 4, 0] });
    if (i < 0) raining = 0;
  }
}
function rain(n, say) { raining += n; dirty = true; fanfare(); if (say) show(say, `${n} more 2ps`); }
function keep() {
  if (!world) return;
  const r = x => Math.round(x * 1000) / 1000, coins = [];
  for (let k = 0; k < world.count; k++) {
    const i = world.order[k];
    if (above.has(i) || toys.has(i) || world.down[i]) continue;   // coins still on their way in are given back below
    for (let j = 0; j < 3; j++) coins.push(r(world.pos[i * 4 + j]));
    for (let j = 0; j < 4; j++) coins.push(r(world.rot[i * 4 + j]));
  }
  const { pot: have, ...mine } = state;
  const prizes = [...toys].map(([i, t]) => [t.chip ? 1 : 0, t.bundle ?? 0, ...[...world.pos.slice(i * 4, i * 4 + 3), ...world.rot.slice(i * 4, i * 4 + 4)].map(r)]);
  save(KEY, { ...mine, time: world.time, coins, toys: prizes });
  update('pusher', {}, old => ({ ...old, pot: have + above.size + rollers.length }));   // one pot for every machine
  dirty = false; saved = performance.now();
}

function bump(el) { el.classList.remove('won'); void el.offsetWidth; el.classList.add('won'); }
/** Words that jump up from a point of the machine. */
function pop(p, text) {
  const [x, y] = view.toScreen(p), el = h('b', { style: `left:${x}px;top:${y}px` }, text);
  pops.append(el); setTimeout(() => el.remove(), 1100);
}
/** What has been won is told over the board, clear of the coins, in the half that the lit square is not in. */
function tellAt(middle = party) {
  const [a, b] = SNAKES.board, k = middle ? .5 : light > 50 ? .26 : .74;
  prize.style.top = `${view.toScreen(onBoard(a + (b - a) * k))[1]}px`;
}
function show(big, small) {
  tellAt();
  if (!party) prize.replaceChildren(h('div', {}, h('b', {}, big), h('span', {}, small)));
}

// ---- throwing the dice ----
/** Another throw is owed. They are shown one after another. */
function addRoll() { state.waiting++; dirty = true; }
let read = '', till = -1;
/** The words each side of the dice. */
function words(right = null, square = state.square) {
  const more = state.waiting ? ['ROLLS WAITING', state.waiting] : null;
  const l = ['SQUARE', square], r = right ?? (state.choice ? ['PICK', 'A BOARD', '#7fd4ff'] : null) ?? (push.shown > 2 ? ['THIS PUSH', push.shown, push.shown >= PUSH.roll ? '#ff7a80' : undefined] : null) ?? (!state.pot && state.tray ? ['2ps IN TRAY', 'COLLECT'] : null) ?? more ?? behind(square) ?? (state.double ? ['NEXT TICKETS', 'x2', '#d59bff'] : ['TO GO', 100 - square]);
  const now = l + '|' + r;
  if (now !== read) { read = now; view.parts.say(l, r); }
}
/** On a board with a snake that gives chase: how far behind it is. */
function behind(square) {
  if (!boardOf(state).chaser) return null;
  const n = square - tripOf(state).head;
  return ['SNAKE BEHIND', n, n < 6 ? '#ff7a80' : '#8dff9a'];
}
const STEP_S = .2, PAUSE_S = .45, JUMP_S = .85, HOLD = .9;
function throwDice() {
  const roll = rollDice(state), before = tickets();
  state.waiting--; state.rolls++;
  // The turn is settled and saved now. What follows only shows it, so leaving half way loses nothing.
  const turn = takeTurn(state, roll);
  if (turn.kind === 'tickets') owe(turn.n);
  if (turn.kind === 'again') state.waiting++;
  if (turn.won) { state.jackpots++; addTickets(turn.won); owing += turn.won; state.tickets += turn.won; }
  state.best = Math.max(state.best, turn.won ? 100 : state.square);
  keep();
  go = { turn, before, time: 0, stage: 'spin', done: 0, rode: 0, square: turn.from, moved: 0, head: turn.chase?.from, open: false, bulge: null };
  dice = { n: roll, since: 0 }; words(['ROLLING', '. . .'], turn.from);
}
/** A tick for each face of the drum that goes by, so that it is heard slowing down. The fastest ones run together. */
function rattle(since) {
  const face = Math.floor(toGo(since) / (Math.PI / 3) + .5);
  if (face === go.face || since - (go.ticked ?? -1) < .06) return;
  go.face = face; go.ticked = since; tune([face % 2 ? 262 : 330], 0, .12);
}
function moveTo(n) { go.square = n; light = n; trail.push({ n, age: 0 }); }
/** The squares a snake or ladder passes over, in order. */
function squaresBetween(from, to) {
  const [a, b] = [cellOf(from), cellOf(to)], steps = Math.abs(b[1] - a[1]) * 2, list = [];
  for (let k = 0; k <= steps; k++) { const r = Math.round(a[1] + (b[1] - a[1]) * k / steps), c = Math.round(a[0] + (b[0] - a[0]) * k / steps), n = r * 10 + (r % 2 ? 9 - c : c) + 1; if (n !== list.at(-1)) list.push(n); }
  return list;
}
// On some boards the snakes do something of their own. MOVE_S: how long they take to move. GULP_S: how long the light is inside one. BACK_S: how long it then takes to go back. SKIP_S: how much is left out of the start of the snake's own throw.
const MOVE_S = .9, GULP_S = 1.1, BACK_S = .8, SKIP_S = 1, eased = (a, b, k) => a + (b - a) * k * k * (3 - 2 * k), rideFor = n => reducedMotion() ? .4 : .7 + Math.min(1.6, n * .09);
/** The light slides down the giant snake's back, slower and slower, as far as was thrown. */
function rideOn(time) {
  const { from, to } = go.turn.ridden, { giant } = boardOf(state), k = Math.min(1, time / rideFor(from - to)), n = giant[Math.round(from + (to - from) * (reducedMotion() ? Math.floor(k) : 1 - (1 - k) ** 2))];
  if (n !== light) { light = n; trail.push({ n, age: 0 }); tune([330 + 5 * n], 0, .1); }
  if (k < 1) return false;
  const up = n > go.square; moveTo(n);
  words(up ? ['UP TO', n, '#8dff9a'] : ['DOWN TO', n, '#ff7a80'], n); tune(up ? [784, 1047, 1319] : [440, 349, 262], .09, .16); buzz(up ? 30 : [30, 40, 60]);
  return true;
}
const EVENTS = {
  tickets: t => { printer.print(t.n); show(`+${t.n}`, t.doubled ? 'tickets, doubled!' : t.n === 1 ? 'ticket' : 'tickets'); tune([523, 659, 784, 1047]); return ['TICKETS', `+${t.n}`, '#ffd25e']; },
  jackpot: () => { view.jackpot(state.jackpot); show('Pot booster!', 'the jackpot goes up'); tune([784, 988, 1175, 1568], .08); return ['POT', 'BOOSTER', '#ff7a80']; },
  again: () => { show('Roll again!', ''); tune([659, 880, 1175]); return ['ROLL', 'AGAIN', '#7fd4ff']; },
  shower: () => { rain(SHOWER, 'Coin shower!'); return ['COIN', 'SHOWER', '#6ff5e0']; },
  double: () => { show('x2', 'your next ticket square'); tune([523, 784, 1047, 1568], .09); return ['NEXT TICKETS', 'x2', '#d59bff']; },
  bundle: () => { dropBundle(1); show('Ticket bundle!', 'on the pile'); tune([1319, 1047, 784, 1047], .08); return ['TICKET', 'BUNDLE', '#ff9fd8']; },
};
/** Set off along the next snake or ladder of the turn. */
function ride() {
  const to = go.turn.jumps[go.rode], up = to > go.square, more = go.rode ? 'AND ' : '', fell = go.rode && go.square < (go.turn.jumps[go.rode - 2] ?? go.turn.path.at(-1));
  words(up ? ['LADDER', `${more}UP!`, '#8dff9a'] : [fell ? 'AND ANOTHER' : 'OH NO!', 'SNAKE', '#ff7a80'], go.square); buzz(up ? 30 : [30, 40, 60]);
  tune(up ? [523, 587, 659, 784, 880, 1047, 1175, 1319] : [880, 784, 698, 587, 523, 440, 392, 330], .09, .16); go.way = squaresBetween(go.square, to);
}
const SNAKE = '#a4f04a';
/** On the board with the hungry snake: it throws the dice too, which is green while it does. */
function snakeThrows(next) {
  dice = { n: go.turn.chase.rolls[0], since: SKIP_S, snake: true }; go.told = false;
  words(['SNAKE ROLLS', '. . .', SNAKE], go.square); next('snake');
}
/** Show the turn a little further on: the dice spins, the light steps along, a snake or ladder carries it, then the square does its thing. */
function playTurn(dt) {
  const t = go.turn, quick = state.waiting > 3 ? 2.2 : state.waiting > 1 ? 1.6 : 1;
  go.time += dt * quick;
  const next = stage => { go.stage = stage; go.time = 0; };
  if (go.stage === 'spin') {
    dice.since = go.time; if (go.time < SPIN_S) rattle(go.time);
    if (go.time < SPIN_S + PAUSE_S) { if (go.time > SPIN_S && !go.told) { go.told = true; words(['YOU ROLLED', t.roll], t.from); tune([880, 1319], .07); buzz(20); } return; }
    next('walk');
  }
  if (go.stage === 'walk') {
    while (go.done < t.path.length && go.time >= go.done * STEP_S) { moveTo(t.path[go.done]); go.done++; words(['YOU ROLLED', t.roll], go.square); tune([523 * 2 ** (go.done * 2 / 12)], 0, .12); }
    if (go.time < t.path.length * STEP_S + .15) return;
    if (t.jumps.length) { ride(); next('jump'); } else if (t.ridden) { words(['SLIDE', t.ridden.from - t.ridden.to, '#d59bff'], go.square); next('ride'); } else next('land');
  }
  if (go.stage === 'ride') { if (go.time < .25 || !rideOn(go.time - .25)) return; next('land'); }
  if (go.stage === 'jump') {
    const k = Math.min(1, go.time / JUMP_S), n = go.way[Math.round(k * k * (3 - 2 * k) * (go.way.length - 1))];
    if (n !== light) { light = n; trail.push({ n, age: 0 }); }
    if (k < 1) return;
    moveTo(t.jumps[go.rode++]);
    if (go.rode < t.jumps.length) { ride(); next('jump'); } else next('land');
  }
  if (go.stage === 'land') {
    if (!go.landed) {
      go.landed = true;
      if (t.won) { const { before } = go; go = null; celebrate(t.won, before + t.won); return; }
      if (!t.ridden || t.kind) words(t.kind ? EVENTS[t.kind](t) : null, go.square);
      if (t.slither) tune([165, 175, 165, 175], .16, .05);
    }
    if (t.slither) go.moved = reducedMotion() ? +(go.time > MOVE_S / 2) : Math.min(1, go.time / MOVE_S);
    if (go.time < Math.max(t.slither ? MOVE_S : 0, t.kind ? HOLD * 1.5 : HOLD / 2)) return;
    if (t.chase?.rolls.length) snakeThrows(next); else if (t.chase) { words(['YOU SLID', 'PAST IT!', SNAKE], go.square); next('back'); } else { go = null; words(); }
  }
  if (go?.stage === 'snake') {               // the dice goes round for the snake
    dice.since = SKIP_S + go.time; if (dice.since < SPIN_S) rattle(dice.since);
    if (dice.since < SPIN_S) return;
    if (!go.told) { go.told = true; words(['SNAKE ROLLED', dice.n, SNAKE], go.square); tune([196, 165], .09, .14); buzz(20); }
    if (dice.since > SPIN_S + PAUSE_S) next('chase');
  }
  if (go?.stage === 'chase') {               // and it comes on that far
    const { from: a, to: b } = t.chase, long = .25 + .13 * (b - a), k = Math.min(1, go.time / long), n = Math.floor(k * (b - a));
    go.head = reducedMotion() ? k < 1 ? a : b : eased(a, b, k); go.open = k < 1 && go.time * 5 % 2 < 1;
    if (n !== go.crept) { go.crept = n; tune([98 + n * 12], 0, .1); }
    if (k < 1) return;
    go.open = false;
    if (t.chase.back !== undefined) { words(['GULP!', 'EATEN', '#ff7a80'], go.square); tune([523, 440, 349, 262, 196], .11, .18); buzz([60, 40, 120]); next('gulp'); }
    else { go = null; words(); }
  }
  if (go?.stage === 'gulp') {                // down through the snake that caught it, and out at its tail
    const { to, out } = t.chase, k = Math.min(1, go.time / GULP_S), p = to + (out - to) * k * k * (3 - 2 * k), n = reducedMotion() ? k < 1 ? to : out : Math.round(p);
    go.bulge = reducedMotion() ? null : p; go.open = !reducedMotion() && p > to - 1.5;
    if (n !== light) { light = n; trail.push({ n, age: 0 }); }
    if (k < 1) return;
    go.bulge = null; moveTo(out); words(['SPAT OUT', 'PHEW!'], out); next('back');
  }
  if (go?.stage === 'back') {                // and it backs off
    go.head = eased(t.chase.to, t.chase.back, reducedMotion() ? 1 : Math.min(1, go.time / BACK_S)); go.open = false;
    if (go.time < BACK_S) return;
    go = null; words();
  }
}

// The jackpot is won and saved at once. The party only shows it: the sign runs down to nothing while the tickets run up.
const WAIT_S = 1, TICK_S = .05, COUNT_S = 6, HOLD_S = 2.2;
/** amount: what the sign runs down from. total: how many tickets to end on. */
function celebrate(amount, total) {
  const sum = h('span', { 'aria-hidden': 'true' }, '0 tickets');
  party = { amount, total, left: amount, sum, time: 0, tick: WAIT_S, rocket: 0, done: Infinity };
  owing = 0; tellAt();
  prize.replaceChildren(h('div', { class: 'jackpot', 'aria-label': `Jackpot! ${amount} tickets` }, h('b', {}, 'Jackpot!'), sum));
  view.jackpot(amount); paint(); view.parts.say(['SQUARE', 100], ['YOU', 'WIN!', '#ffe14d']); read = '';
  chime(2); printer.print(amount, WAIT_S + COUNT_S); buzz([80, 60, 80, 60, 200]);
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
      p.done = p.time + HOLD_S; chime(2); rain(60); bump(stubs); p.sum.parentNode.classList.add('full');
      if (!reducedMotion()) for (let i = 0; i < 5; i++) fireworks.launch(bang);
    }
  }
  if (p.left && p.time >= p.rocket && !reducedMotion()) { p.rocket = p.time + .3 + Math.random() * .25; fireworks.launch(bang); }
  if (p.time >= p.done) endParty();
}
function endParty() {
  if (!party) return;
  party = null; prize.replaceChildren(); light = state.square; trail = []; view.jackpot(state.jackpot); words(); paint();
  offer();
}
// ---- picking the next board ----
const picker = h('div', { class: 'sl-pick', role: 'group', 'aria-label': 'Pick your next board', hidden: true });
root.insertBefore(picker, bar);
/** After a jackpot, show the two boards there are to pick from. The dice waits, and the coins go on. */
function offer() {
  picker.hidden = !state.choice; picker.replaceChildren();
  if (!state.choice) return;
  picker.append(h('b', {}, 'Pick your next board'), ...state.choice.map(n => h('button', { type: 'button', onclick: () => pick(n) }, boardPicture(n), h('span', {}, BOARDS[n].name))));
  words();
}
function pick(n) {
  if (!state.choice?.includes(n)) return;
  unlockAudio(); wake();
  state.board = n; state.choice = state.trip = null; state.square = light = 1; trail = [];
  offer(); if (putUp()) unveiled = 0;
  show(BOARDS[n].name, 'your new board'); tune([523, 659, 784, 1047, 1319, 1568], .08); buzz(30);
  words(); keep();
}
/** A small picture of a board. */
function boardPicture(n) {
  const big = newBoard(n, true), c = canvas(480, Math.round(480 * big.height / big.width));
  c.getContext('2d').drawImage(big, 0, 0, c.width, c.height); big.width = big.height = 0;
  return c;
}
/** The tickets to show: what has been won, less what is still being counted out. */
const total = () => party ? party.total - party.left : tickets() - owing;
const money2 = n => n < 50 ? `${n * 2}p` : `\u00a3${(n * 2 / 100).toFixed(2)}`;
function paint() {
  money.textContent = `\u00a3${(state.pot * 2 / 100).toFixed(2)}`;
  pot.setAttribute('aria-label', `${state.pot} 2ps. Get more from the change machine`); pot.classList.toggle('none', !state.pot);
  tally();
  stubs.setAttribute('aria-label', `${tickets()} tickets`);
  collect.setAttribute('aria-label', state.tray ? `Collect ${money2(state.tray)} from the drop tray` : 'Drop tray, empty'); collect.disabled = !state.tray;
  if (state.tray !== till) { till = state.tray; view.parts.till(`\u00a3${(till * 2 / 100).toFixed(2)}`, !!till); }
  if (!go && !party) words();
  const say = resting ? 'rest' : !state.pot ? state.tray ? null : 'empty' : state.dropped < 3 ? 'how' : null;
  if (say === said) return;
  said = say; note.hidden = !say;
  if (say === 'how') note.replaceChildren(h('p', {}, `Tap a slot. Push off ${PUSH.roll} to roll!`));
  if (say === 'rest') note.replaceChildren(h('p', {}, 'Tap to start the machine again'));
  if (say === 'empty') note.replaceChildren(h('button', { class: 'lp-btn primary tf-broke', type: 'button', onclick: change }, 'Get more 2ps'));
}

let rehearse = new URLSearchParams(location.search).has('celebrate');   // snakes.html?celebrate: the first coin sets off the party, with no tickets won
function insert(slot) {
  if (!state.pot || world.time < ready[slot]) return;
  if (rollers.findLast(c => c.slot === slot)?.d < 2.1) return;      // the channel is full, back to the slot
  rollers.push(putIn(slot, Math.random)); ready[slot] = world.time + GAP_S;
  state.pot--; state.dropped++; dirty = true; paint(); clink(30, slot ? 8 : -8);
  if (rehearse) { rehearse = false; celebrate(state.jackpot, tickets() + state.jackpot); }
}
/** One step of the physics, with the coins in the channels and the ones that have just come out. */
function step() {
  for (let k = 0; k < rollers.length;) {
    const c = rollers[k];
    if (!rollOn(c, STEP, rollers.slice(0, k).findLast(o => o.slot === c.slot) ?? blocked(world, c.slot))) { k++; continue; }
    rollers.splice(k, 1);
    const out = leave(c), i = world.throwIn(out);
    if (i < 0) state.pot++; else above.set(i, { ...out, late: world.time + LATE_S });
  }
  world.step();
  for (const [i, out] of above) {
    if (landed(world, i) || world.time > out.late) above.delete(i); else settle(world, i, out);
  }
}
// ---- pushes ----
/** A 2p has gone off the front into the drop tray. Enough of them close together throw the dice. */
function fell(i) {
  if (world.time - push.last > PUSH.gap) push.n = 0;
  push.n++; push.last = world.time;
  state.tray++; inTray.push(i);
  if (inTray.length > FULL) world.pos[inTray.shift() * 4 + 2] = -40;
  if (push.n === PUSH.roll || push.n === PUSH.twice) {
    addRoll(); buzz([30, 40, 60]); tune(push.n === PUSH.roll ? [784, 1047, 1319, 1568] : [1047, 1319, 1568, 2093, 2637], .06, .2);
    pop(onBoard(SNAKES.board[0]), push.n === PUSH.roll ? 'Roll!' : 'Roll again!');
  }
  paint();
}
/** Show how the push is going, and for a moment how it ended: the bulbs under the dice, and the number beside it. */
function showPush() {
  const since = world.time - push.last, n = since < (push.n >= PUSH.roll ? 2.4 : 1.4) ? push.n : 0;
  scene.push = n >= PUSH.roll ? (world.time * 7 | 0) % 2 ? PUSH.roll : 0 : n;
  if (n !== push.shown) { push.shown = n; if (!go && !party) words(); }
}
/** Take everything in the drop tray. It is yours at once, and some of it is seen flying to the balance. */
function empty() {
  if (!state?.tray) return;
  unlockAudio(); wake();
  const n = state.tray, end = pot.getBoundingClientRect(), fly = reducedMotion() ? [] : inTray.slice(-16);
  fly.forEach((i, k) => {
    const [x, y] = view.toScreen([...world.pos.slice(i * 4, i * 4 + 3)]), c = picture(26, 26, g => coin2p(g, 26, 26, 25));
    c.className = 'sl-fly'; c.style.left = `${x - 13}px`; c.style.top = `${y - 13}px`; pops.append(c);
    c.animate([{ transform: 'none' }, { transform: 'translateY(-34px) scale(1.25)', offset: .25, easing: 'ease-in' }, { transform: `translate(${end.left + end.width / 2 - x}px,${end.top + end.height / 2 - y}px) scale(.7)` }], { duration: 560, delay: k * 32, easing: 'ease-out', fill: 'backwards' }).finished.then(() => { c.remove(); win(0); bump(pot); }, () => c.remove());
  });
  for (const i of inTray) world.pos[i * 4 + 2] = -40;
  pop([0, -SNAKES.frontY, SNAKES.trayZ + 2], `+${money2(n)}`);
  inTray.length = 0; state.tray = 0; state.pot += n; dirty = true;
  buzz([20, 30, 20, 30, 40]); fanfare(); paint(); bump(pot); keep();
}

let away = false;                       // at the change machine: this one waits
async function change() {
  empty();
  unlockAudio(); away = true; stop();
  await visitChange(() => state.pot, n => { state.pot += n; keep(); paint(); });
  away = false; wake(); run();
}

async function openMenu() {
  const line = (a, b) => h('p', { class: 'tf-stats' }, `${a}: ${b}`);
  const sample = { tickets: { kind: 'tickets', n: 10 } };
  const key = h('div', { class: 'sl-key' }, Object.entries(TILES).map(([kind, { face, name }]) => h('div', {}, picture(54, 38, g => {
    slab(g, 0, 0, 108, 76, 14); g.fillStyle = fade(g, 0, 0, 0, 76, ...face); g.fill(); g.translate(54, 38); g.scale(.53, .53); tile(g, sample[kind] ?? { kind });
  }), name)));
  const choice = await dialog({
    title: 'Snakes and Ladders',
    body: h('div', {}, h('p', {}, `Put a 2p in either slot. If you push ${PUSH.roll} or more 2ps off the front together, the dice rolls and you move up the board. A push of ${PUSH.twice} rolls it twice. Go up the ladders, watch out for the snakes, and get to the end to win the jackpot. You don\u2019t need an exact roll to finish.`),
      key, h('p', {}, 'Push ticket bundles and free roll chips off the front to win them.'),
      line('Coins put in', state.dropped), line('Dice rolls', state.rolls), line('Furthest square', state.best), line('Tickets won', state.tickets), line('Jackpots', state.jackpots)),
    actions: [{ label: 'Keep playing', value: null, primary: true }, { label: 'Start again', value: 'reset' }],
  });
  if (choice !== 'reset') return;
  endParty(); printer.stop(); owing = 0;
  state = { ...fresh(), pot: START }; build(); keep(); wake(); paint();
}

let clock = 0;                          // runs the lights: faster while the jackpot pays
const scene = { time: 0, pace: 4 / 3, toys: [], glow: -1, dice, lamps: [], push: 0, press: 0, call: 0 };
const extra = [];                       // coins to draw that the physics does not have
function draw() {
  const t = reducedMotion() ? 0 : clock, lamps = [];
  scene.time = t; scene.glow = picked; scene.dice = dice;
  scene.press = pressed && state.tray ? 1 : 0; scene.call = !state.tray ? 0 : state.pot ? .45 : .5 + .5 * Math.sin(t * 7);
  scene.toys = [...toys].map(([i, x]) => [i, x.chip ? 0 : 1 + x.bundle]);
  if (party) for (let k = 0; k < 25; k++) { const n = (Math.floor(party.time * 24) + k * 4) % 100 + 1; lamps.push([n, ...[[1, .3, .3], [1, .85, .2], [.3, 1, .5], [.3, .7, 1]][k % 4], .75]); }
  else {
    for (const x of trail) if (x.n !== light) lamps.push([x.n, .5, 1, .6, .6 * (1 - x.age / .7)]);
    if (unveiled < 1.3) for (let n = 1; n <= 100; n++) { const [c, r] = cellOf(n), glow = 1 - Math.abs(unveiled * 16 - r - c * .5 - 2) / 2; if (glow > 0) lamps.push([n, 1, .9, .5, glow * .8]); }      // light sweeps up a new board
    const beat = .5 + .5 * Math.sin(t * 5);
    lamps.push([light, 1, .9, .5, .8 + .2 * beat]);
  }
  scene.lamps = lamps; scene.snakes = snakesNow(state, go);
  extra.length = 0;
  rollers.forEach((c, i) => extra.push({ ...rolling(c), id: i + 3 }));
  view.draw(world, extra, scene);
}
/** A point this far up the backboard, in the middle. */
const onBoard = up => [0, SNAKES.back + up * Math.sin(SNAKES.lean), SNAKES.lipZ + up * Math.cos(SNAKES.lean)];
function fit() {
  view.resize(bar.offsetHeight, 8 + safe.offsetHeight);
  // The printer goes on the front of the cabinet, on the right, under the slot.
  const p = SNAKES.plates[1], [, low] = view.toScreen(p[0]), wide = Math.max(40, Math.min(60, innerWidth * .105)), [x] = view.toScreen([M.halfW + 2.2, -1, 1.7]);
  const { y, z, drop } = SNAKES.slide, X = TILL[1][0] + TILL_SIZE[0], [l] = view.toScreen(onPanel(-X, TILL[0][1])), [r] = view.toScreen(onPanel(X, TILL[0][1])), [, top] = view.toScreen([0, -y, z - drop]), [, end] = view.toScreen([0, ...APRON[1]]);
  collect.style.cssText = `left:${l}px;top:${top}px;width:${r - l}px;height:${end - top}px`;
  // A tip goes under the machine if there is room, or else over the middle of the board, well away from the coins.
  const under = innerHeight - safe.offsetHeight - end;
  note.style.setProperty('--tip', `${under > 66 ? 8 + safe.offsetHeight : innerHeight - view.toScreen(onBoard(13))[1]}px`);
  tellAt(); picker.style.top = `${view.toScreen(onBoard((SNAKES.board[0] + SNAKES.board[1]) / 2))[1]}px`;
  printer.place(Math.min(x, innerWidth - wide - 7), low + 30, wide, innerHeight - low - 30);
}
function tick(now) {
  frame = requestAnimationFrame(tick);
  const dt = Math.min(.25, (now - last) / 1000);
  owed = Math.min(BUSY, owed + dt); last = now;
  while (owed >= STEP) { step(); owed -= STEP; }
  clock += dt * (party ? 2 : 1); stock(dt); printer.step(dt);
  dice.since += dt; unveiled += dt;
  for (const x of trail) x.age += dt;
  trail = trail.filter(x => x.age < .7);
  if (go) playTurn(dt); else if (state.waiting && !party && !state.choice) throwDice();
  if (party) { touched = now; celebrating(dt); } else if (go) touched = Math.max(touched, now - 5000);
  showPush();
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
  state = { ...fresh(), ...(old?.square >= 1 && old.square < 100 ? old : {}), ...(pile ? {} : { bed: BED, time: 0, coins: fresh().coins, toys: null }), pot: have >= 0 ? have : START };
  build(); paintSound(); paint();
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
    const slot = '12'.indexOf(e.key);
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
  if (new URLSearchParams(location.search).has('debug')) window.tf = { end: endParty, pick, get world() { return world; }, get dice() { return dice; }, get state() { return state; }, get go() { return go; }, get party() { return party; }, view, stop, run, insert, step, draw, addRoll, toys, above, rollers, playTurn, throwDice, stock, printer, inTray, empty, showPush, get push() { return push; } };
}

const sorry = (text, code) => root.replaceChildren(h('div', { class: 'tf-message' }, h('p', {}, text), h('button', { class: 'lp-btn primary', type: 'button', onclick: () => location.reload() }, 'Try again'), code && h('p', { class: 'tf-code' }, code)));
// A phone short of memory may refuse the first time and not the next, so try again, and then with a lighter picture.
const faults = [];
for (const [wait, light] of [[0, false], [400, false], [900, true]]) {
  if (wait) {
    await new Promise(done => setTimeout(done, wait));
    const next = stage.cloneNode(); stage.width = stage.height = 0; stage.replaceWith(next); stage = next;      // a canvas that has failed once stays that way
  }
  try { view = createView(stage, SNAKES, CABINET, { light, tidy: true }); break; } catch (e) { console.error(e); faults.push(`${e.name === 'Error' ? '' : `${e.name}: `}${e.message}`.trim().slice(0, 180)); }
}
if (!view) sorry('The machine couldn\u2019t be drawn. Close your browser fully, then open it and come back.', `Code ${VERSION}: ${[...new Set(faults)].join(' / ')}`);
else {
  try { physics = await loadPhysics(new URL('physics.wasm', import.meta.url)); } catch (e) { console.error(e); }
  if (physics) begin(); else sorry('The machine didn\u2019t load. Check your connection and try again. An older phone may need updating.');
}
