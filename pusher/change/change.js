// The change machine: a £1 coin goes in, 50 2ps drop into a pot, and the pot goes back to the game. All pretend and always free.
// A screen of its own that opens over whatever was there, from a tap on the balance. Its picture is in machine.js.
import { h, reducedMotion } from '../../shared/ui.js';
import { buzz, load, save } from '../../shared/store.js';
import { coin2p, canvas } from '../js/pens.js';
import { unlockAudio, clink, win, chime, tune } from '../js/sound.js';
import { BACK, FRONT, POT, POUND, SLOT, W, pound as poundArt } from './machine.js';

export const COINS = 50;                   // 2ps for a £1 coin
export const STOCK = 3;                    // £1 coins to stock up with, and then no more until the balance is under £1
const PAIR_S = .09, WAIT_S = .35;          // they drop two at a time, this far apart, after a moment's thought
const FALL = 1300, SWEEP_S = .5, FLY_S = .45;
const R = 13, FLAT = .42, TILTS = 9;       // a coin lying in the pot, in the picture's own units
const KEY = 'change';

const pounds = n => `\u00a3${(n * 2 / 100).toFixed(2)}`;
/** How many £1 coins the player may put in now, with this many 2ps. */
export const allowed = (have, left = STOCK) => have < COINS ? STOCK : Math.max(0, Math.min(STOCK, left));
const css = () => new Promise(done => {
  if (document.querySelector('link[data-change]')) return done();
  document.head.append(h('link', { rel: 'stylesheet', href: new URL('change.css', import.meta.url).href, 'data-change': true, onload: done, onerror: done }));
});

/** Where the nth coin comes to rest: spread evenly over the pot, higher and higher, with a little heap on top of a full one. */
function place(n) {
  const up = n / (COINS * STOCK), x = ((n * .618 + Math.random() * .08) % 1) * 2 - 1, half = POT.base + (POT.top - POT.base) * up - R - 3;
  return { x: W / 2 + x * half, y: POT.floor - 9 - up * (POT.floor - POT.rim - 6) - (1 - x * x) * 14 * up + Math.random() * 5 - 2 };
}

/** Resolves when the player goes back. The 2ps are theirs, and saved, as soon as the £1 is in: what follows only shows it. */
export async function openChange(have, add) {
  await css();
  const still = reducedMotion();
  let left = allowed(have(), load(KEY, {}).left);
  save(KEY, { left });
  const money = h('b', {}, pounds(have())), pot = h('div', { class: 'ch-pot' }, money);
  const done = h('button', { class: 'lp-btn ch-done', type: 'button' }, 'Done');
  const coinsAt = h('canvas', { class: 'ch-coins', 'aria-hidden': 'true' }), g = coinsAt.getContext('2d');
  const back = h('div', { class: 'ch-art', html: BACK }), front = h('div', { class: 'ch-art ch-front', html: FRONT });
  const tray = h('div', { class: 'ch-pounds' }), shut = h('p', { class: 'ch-shut', hidden: true });
  const scene = h('div', { class: 'ch-scene' }, back, coinsAt, front, tray, shut);
  const said = h('p', { class: 'ch-said', role: 'status' });
  const room = h('dialog', { class: 'ch-room', 'aria-label': '2p change machine' }, h('header', {}, pot, done), scene, said);
  const top = back.querySelector('.ch-top'), big = back.querySelector('.ch-big'), held = front.querySelector('.ch-held'), tag = front.querySelector('.ch-tag');

  let coins = [], loads = [], frame = 0, last = 0, clock = 0, given = 0, home = 0, unit = 1, at = { x: 0, y: 0 }, goal = { x: 0, y: 0 }, sprites = [], open = true, taking = false, finish, shown = '';
  const say = (a, b, on = '') => { if (shown === a + b + on) return; shown = a + b + on; top.textContent = a; big.textContent = b; room.dataset.on = on; };
  /** What the machine says while nothing is dropping. */
  function rest() {
    if (left) return say('PUT A \u00a31 COIN IN', `\u00a31 = ${COINS} \u00d7 2p`);
    if (given) say('THAT\u2019S YOUR LOT', 'TAKE YOUR 2ps', 'shut'); else say('SHUT FOR NOW', `YOU HAVE ${pounds(have())}`, 'shut');
    shut.textContent = 'You can get more when your balance is under \u00a31.'; shut.hidden = false;
  }
  const label = n => { held.textContent = `${n} \u00d7 2p`; tag.style.display = n ? '' : 'none'; };

  // ---- the 2ps ----
  function fit() {
    const box = scene.getBoundingClientRect(), p = money.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    unit = box.width / W; at = { x: box.left, y: box.top };
    goal = { x: (p.left + p.width / 2 - at.x) / unit, y: (p.top + p.height / 2 - at.y) / unit };
    coinsAt.width = innerWidth * d; coinsAt.height = innerHeight * d;
    scene.style.setProperty('--u', `${unit}px`);
    const r = R * unit * d;
    sprites = Array.from({ length: TILTS }, (_, i) => {
      const c = canvas(Math.ceil(r * 2.3), Math.ceil(r * 2.5));
      coin2p(c.getContext('2d'), c.width / 2, c.height / 2, r, .17 + .83 * i / (TILTS - 1));
      return c;
    });
    stack.forEach(p => p.put()); draw();
  }
  function draw() {
    const d = coinsAt.width / innerWidth;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, coinsAt.width, coinsAt.height);
    const one = (x, y, tilt, turn = 0, size = 1) => {
      const c = sprites[Math.max(0, Math.min(TILTS - 1, Math.round((tilt - .17) / .83 * (TILTS - 1))))];
      g.setTransform(size, 0, 0, size, (at.x + x * unit) * d, (at.y + y * unit) * d);
      if (turn) g.rotate(turn);
      g.drawImage(c, -c.width / 2, -c.height / 2);
    };
    g.save(); g.setTransform(d * unit, 0, 0, d * unit, at.x * d, at.y * d);
    g.beginPath(); g.rect(62, POT.mouth, 276, 200); g.clip();
    for (const c of coins) {
      const t = clock - c.out;
      if (clock >= c.fly || t < 0) continue;
      if (t < c.fall) { const k = t / c.fall; one(c.from + (c.x - c.from) * k, POT.mouth - 8 + (c.y - POT.mouth + 8) * k * k, .35 + .6 * Math.abs(Math.cos(c.spin + t * 13)), c.lean * (1 - k)); }
      else { const b = (t - c.fall) / .14; one(c.x, c.y - (b < 1 ? Math.sin(b * Math.PI) * c.hop : 0), FLAT + c.tip, c.rest); }
    }
    g.restore();
    for (const c of coins) {
      const k = (clock - c.fly) / FLY_S;
      if (!(k >= 0 && k < 1)) continue;
      const e = k * k * (3 - 2 * k);
      one(c.x + (goal.x - c.x) * e + Math.sin(e * Math.PI) * c.bow, c.y + (goal.y - c.y) * e, .4 + .6 * Math.abs(Math.sin(c.spin + k * 7)), 0, 1 - .35 * e);
    }
  }
  /** 50 more for the pot, two at a time, after any that are still on their way. */
  function pour() {
    const start = Math.max(clock + WAIT_S, (loads.at(-1) ?? -9) + PAIR_S * COINS / 2 + .5), first = loads.length * COINS;
    loads.push(start);
    for (let i = 0; i < COINS; i++) {
      const spot = place(first + i);
      coins.push({ ...spot, out: start + PAIR_S * (i >> 1), from: W / 2 + (i % 2 ? 14 : -14) + Math.random() * 8 - 4, fall: Math.sqrt(2 * (spot.y - POT.mouth + 8) / FALL), fly: Infinity,
        hop: 2 + Math.random() * 5, spin: Math.random() * 6, lean: Math.random() - .5, rest: (Math.random() - .5) * .4, tip: Math.random() * .16, bow: (Math.random() - .5) * 90 });
    }
    run();
  }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    let paid = 0, landed = 0, moving = false;
    for (const c of coins) {
      if (!c.down && clock - c.out >= c.fall) { c.down = true; if (Math.random() < .4) win((c.x - W / 2) / 25); else clink(38 + Math.random() * 25, (c.x - W / 2) / 25); }
      if (c.down) landed++;
      if (!c.home && clock >= c.fly + FLY_S) { c.home = true; paid++; home++; }
      if (!c.down || clock - c.out < c.fall + .14 || c.fly < Infinity && !c.home) moving = true;
    }
    if (!taking) {
      label(landed - landed % 2);
      const n = loads.findLastIndex(t => clock >= t - WAIT_S), out = n < 0 ? 0 : Math.max(0, Math.min(COINS, (Math.floor((clock - loads[n]) / PAIR_S) + 1) * 2));
      if (landed < coins.length) say('HERE THEY COME', `${COINS - out}`, 'pay');
      else if (coins.length && !moving) { rest(); chime(1); buzz([20, 30, 40]); }
    }
    if (paid) { money.textContent = pounds(have() - given + Math.min(given, Math.round(home / coins.length * given))); clink(45, -4); }
    draw();
    frame = moving && open ? requestAnimationFrame(tick) : 0;
    if (!frame && taking) close();
  }
  const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  // ---- the £1 coins ----
  function addPound(hx) {
    const el = h('button', { class: 'ch-pound', type: 'button', 'aria-label': `Put in a \u00a31 coin for ${COINS} 2ps, free`, html: poundArt });
    let x = hx, y = POUND.y, finger = null, gone = false;
    const shape = (sx = 1, sy = 1) => `translate(${x * unit}px, ${y * unit}px) scale(${sx}, ${sy})`;
    const put = () => { el.style.transform = shape(); };
    const near = SLOT.tall / 2 / POUND.r;
    const go = (frames, ms, easing) => el.animate(frames.map(transform => ({ transform })), { duration: ms, easing, fill: 'forwards' }).finished.catch(() => {});
    async function feed() {
      if (gone || !left || taking) return;
      gone = true; el.disabled = true; el.style.zIndex = 2; unlockAudio();
      left--;
      // Theirs from here on, whatever happens to the picture.
      add(COINS); given += COINS; save(KEY, { left }); said.textContent = `${COINS} 2ps added`; done.textContent = 'Take my 2ps';
      if (!still) {
        // Up to the slot, round to show its edge, and in.
        const from = shape(), far = Math.hypot(x - SLOT.x, y - SLOT.y);
        x = SLOT.x; y = SLOT.y;
        await go([from, shape(near, near)], 120 + far * .8, 'ease-in-out');
        await go([shape(near, near), shape(.1, near)], 170, 'ease-in');
        if (open) { win(0); tune([1047, 1568], .09, .14); buzz(15); }
        await go([shape(.1, near), shape(0, near)], 130, 'linear');
      }
      el.remove();
      if (!open || taking) return;
      if (still) { label(given); rest(); return; }
      pour();
      if (document.activeElement === document.body) (tray.querySelector('.ch-pound:enabled') ?? done).focus({ preventScroll: true });
    }
    el.addEventListener('pointerdown', e => {
      if (gone || finger || e.button > 0) return;
      unlockAudio(); finger = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
      try { el.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
    });
    el.addEventListener('pointermove', e => {
      if (finger?.id !== e.pointerId) return;
      const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
      finger.far = Math.max(finger.far, Math.hypot(dx, dy));
      if (finger.far < 8) return;
      x = hx + dx / unit; y = POUND.y + dy / unit; put();
      if (Math.hypot(x - SLOT.x, y - SLOT.y) < 34) { finger = null; feed(); }
    });
    const drop = async (e, lifted) => {
      if (finger?.id !== e.pointerId) return;
      const { far } = finger; finger = null;
      if (lifted && (far < 8 || y < 470)) return feed();
      const from = shape(); x = hx; y = POUND.y; put();
      if (!still) el.animate([{ transform: from }, { transform: shape() }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.5,1)' });
    };
    el.addEventListener('pointerup', e => drop(e, true));
    el.addEventListener('pointercancel', e => drop(e, false));
    el.addEventListener('click', e => { if (!e.detail) feed(); });              // the keyboard, and screen readers
    tray.append(el);
    return { el, put: () => { if (!gone) put(); } };
  }
  const stack = POUND.xs.slice(0, left).map(addPound);

  // ---- going back ----
  /** The pot is tipped into the balance, and then the game comes back. */
  function take() {
    if (taking) return;
    if (still || !coins.some(c => c.down)) return close();
    taking = true; done.disabled = true;
    coins = coins.filter(c => c.down);
    coins.forEach((c, i) => { c.fly = clock + SWEEP_S * (1 - i / coins.length) + Math.random() * .06; });
    coinsAt.classList.add('up'); tag.style.display = 'none'; run();
  }
  function close() {
    if (!open) return;
    open = false; cancelAnimationFrame(frame); removeEventListener('resize', fit); removeEventListener('hashchange', close); room.close(); room.remove(); finish();
  }
  done.addEventListener('click', take);
  room.addEventListener('contextmenu', e => e.preventDefault());
  room.addEventListener('cancel', e => { e.preventDefault(); close(); });
  addEventListener('resize', fit); addEventListener('hashchange', close);
  document.body.append(room); room.showModal(); label(0); rest(); fit(); (stack[1] ?? stack[0])?.el.focus({ preventScroll: true });
  return new Promise(r => { finish = r; });
}
