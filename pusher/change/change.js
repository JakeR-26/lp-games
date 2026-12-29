// The change machine: a £5 note goes in, 250 2ps come out. All pretend and always free. A screen of its own that opens over
// whatever was there, from a tap on the balance. Its picture is in machine.js.
import { h, reducedMotion } from '../../shared/ui.js';
import { buzz } from '../../shared/store.js';
import { getLook } from '../arcade/wardrobe.js';
import { coin2p, canvas } from '../js/pens.js';
import { unlockAudio, clink, win, chime, tune, whirr } from '../js/sound.js';
import { BACK, FRONT, NOTE, SLOT, TRAY, W, H, note as noteArt } from './machine.js';

export const COINS = 250;                  // 2ps for a note
const SHOWN = 84, POUR_S = 1.9, REST_S = .45, SCOOP_S = .8, FLY_S = .45, FALL = 1500;   // how many coins are drawn, and how fast they go
const R = 15, FLAT = .42;                  // a coin lying in the tray, in the picture's own units
const TILTS = 9;

const pounds = n => `\u00a3${(n * 2 / 100).toFixed(2)}`;
const css = () => new Promise(done => {
  if (document.querySelector('link[data-change]')) return done();
  document.head.append(h('link', { rel: 'stylesheet', href: new URL('change.css', import.meta.url).href, 'data-change': true, onload: done, onerror: done }));
});

/** Where the coins come to rest: a heap, lowest first, a little different every time. */
function heap() {
  const spots = [];
  for (let row = 0; spots.length < SHOWN; row++) {
    const half = (TRAY.right - TRAY.left) / 2 - R - row * 8.5, n = Math.max(1, Math.round(half * 2 / 17));
    for (let k = 0; k < n && spots.length < SHOWN; k++) spots.push({
      x: W / 2 + (n > 1 ? -half + half * 2 * k / (n - 1) : 0) + (Math.random() - .5) * 9, y: TRAY.floor - row * 7.5 - Math.random() * 5, row, k: Math.random(),
    });
  }
  return spots.sort((a, b) => a.row - b.row || a.k - b.k);
}

/** Resolves when the player goes back. The money is theirs, and saved, as soon as the note is in: what follows only shows it. */
export async function openChange(have, add) {
  await css();
  const still = reducedMotion(), money = h('b', {}, pounds(have()));
  const pot = h('div', { class: 'ch-pot' }, money);
  const done = h('button', { class: 'lp-btn ch-done', type: 'button' }, 'Done');
  const coinsAt = h('canvas', { class: 'ch-coins', 'aria-hidden': 'true' }), g = coinsAt.getContext('2d');
  const paper = h('button', { class: 'ch-note', type: 'button', 'aria-label': `Put in a \u00a35 note for ${COINS} 2ps, free`, html: noteArt(getLook()) });
  const back = h('div', { class: 'ch-art', html: BACK });
  const scene = h('div', { class: 'ch-scene' }, back, coinsAt, h('div', { class: 'ch-art ch-front', html: FRONT }), h('div', { class: 'ch-reach' }, paper));
  const said = h('p', { class: 'ch-said', role: 'status' });
  const room = h('dialog', { class: 'ch-room', 'aria-label': '2p change machine' }, h('header', {}, pot, done), scene, said);
  const top = back.querySelector('.ch-top'), big = back.querySelector('.ch-big');

  let coins = [], frame = 0, last = 0, clock = 0, owing = 0, unit = 1, at = { x: 0, y: 0 }, goal = { x: 0, y: 0 }, sprites = [], busy = false, open = true, shut;
  const say = (a, b, on = '') => { top.textContent = a; big.textContent = b; room.dataset.on = on; };
  const ask = () => say('PUT A \u00a35 NOTE IN', `\u00a35 = ${COINS} \u00d7 2p`);
  const paint = () => { money.textContent = pounds(have() - Math.round(owing)); };

  function fit() {
    const box = scene.getBoundingClientRect(), p = money.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    unit = box.width / W; at = { x: box.left, y: box.top };
    goal = { x: (p.left + p.width / 2 - at.x) / unit, y: (p.top + p.height / 2 - at.y) / unit };
    coinsAt.width = innerWidth * d; coinsAt.height = innerHeight * d;
    scene.style.setProperty('--u', `${unit}px`);
    const r = R * unit * d;
    sprites = Array.from({ length: TILTS }, (_, i) => {
      const c = canvas(Math.ceil(r * 2.3), Math.ceil(r * 2.5)), t = FLAT * .4 + (1 - FLAT * .4) * i / (TILTS - 1);
      coin2p(c.getContext('2d'), c.width / 2, c.height / 2, r, t); c.tilt = t;
      return c;
    });
    draw();
  }
  function draw() {
    const d = coinsAt.width / innerWidth;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, coinsAt.width, coinsAt.height);
    const one = (x, y, tilt, turn = 0, size = 1) => {
      const c = sprites[Math.max(0, Math.min(TILTS - 1, Math.round((tilt - FLAT * .4) / (1 - FLAT * .4) * (TILTS - 1))))];
      const s = size * d; g.setTransform(size, 0, 0, size, (at.x + x * unit) * d, (at.y + y * unit) * d);
      if (turn) g.rotate(turn);
      g.drawImage(c, -c.width / 2, -c.height / 2);
      return s;
    };
    g.save(); g.setTransform(d * unit, 0, 0, d * unit, at.x * d, at.y * d);
    g.beginPath(); g.rect(TRAY.left - 6, TRAY.top, TRAY.right - TRAY.left + 12, TRAY.floor - TRAY.top + 30); g.clip();
    for (const c of coins) {
      const t = clock - c.out;
      if (c.fly !== undefined && clock >= c.fly || t < 0) continue;
      if (t < c.fall) { const k = t / c.fall; one(c.from + (c.x - c.from) * k, TRAY.mouth + (c.y - TRAY.mouth) * k * k, .35 + .6 * Math.abs(Math.cos(c.spin + t * 13)), c.lean * (1 - k)); }
      else { const b = (t - c.fall) / .16; one(c.x, c.y - (b < 1 ? Math.sin(b * Math.PI) * c.hop : 0), FLAT + c.tip, c.rest); }
    }
    g.restore();
    for (const c of coins) {
      const k = (clock - c.fly) / FLY_S;
      if (!(k >= 0 && k < 1)) continue;
      const e = k * k * (3 - 2 * k), bow = Math.sin(e * Math.PI) * c.bow;
      one(c.x + (goal.x - c.x) * e + bow, c.y + (goal.y - c.y) * e, .4 + .6 * Math.abs(Math.sin(c.spin + k * 7)), 0, 1 - .45 * e);
    }
  }
  /** Coins for one note, on top of any still being shown. */
  function pour() {
    const start = clock;
    heap().forEach((s, i) => {
      const fall = Math.sqrt(2 * (s.y - TRAY.mouth) / FALL);
      coins.push({ ...s, from: W / 2 + (Math.random() - .5) * 70, out: start + POUR_S * i / SHOWN + Math.random() * .03, fall, hop: 3 + Math.random() * 7, spin: Math.random() * 6,
        lean: Math.random() - .5, rest: (Math.random() - .5) * .35, tip: Math.random() * .14, bow: (Math.random() - .5) * 90, heard: false, worth: COINS / SHOWN });
    });
    room.dataset.on = 'pay';
    return start;
  }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    let paid = 0, landed = 0, flying = false, moving = false;
    for (const c of coins) {
      if (!c.heard && clock - c.out >= c.fall) { c.heard = true; if (Math.random() < .35) win((c.x - W / 2) / 25); else clink(38 + Math.random() * 25, (c.x - W / 2) / 25); }
      if (c.heard) landed++;
      if (clock >= c.fly) flying = true;
      if (clock >= c.fly + FLY_S && !c.home) { c.home = true; owing = Math.max(0, owing - c.worth); paid++; }
      if (!c.home) moving = true;
    }
    if (busy && coins.length && !flying) big.textContent = `${Math.round(landed / coins.length * COINS)} \u00d7 2p`;
    if (paid) { paint(); clink(45, -4); if (!pot.getAnimations().length) pot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 160); }
    if (flying !== coinsAt.classList.contains('up')) coinsAt.classList.toggle('up', flying);
    draw();
    frame = moving && open ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const wait = s => new Promise(r => setTimeout(r, s * 1000));

  let x = 0, y = 0;                        // where the note has been slid to, in the picture's units
  // It lies flat, and turns end on as it is lifted: a note goes in short edge first.
  const put = () => { paper.style.transform = `translate(${x * unit}px, ${y * unit}px) rotate(${-3 - 87 * Math.max(0, Math.min(1, -y / 90))}deg)`; };
  const mouth = SLOT.y + NOTE.w / 2 - NOTE.y - NOTE.h / 2;   // how far up its leading edge meets the slot
  const slide = (to, ms, easing) => {
    const from = paper.style.transform;
    [x, y] = to; put();
    return still ? null : paper.animate([{ transform: from || 'none' }, { transform: paper.style.transform }], { duration: ms, easing }).finished.catch(() => {});
  };
  const home = () => slide([0, 0], 260, 'cubic-bezier(.2,1.4,.5,1)');

  async function feed() {
    if (busy) return;
    busy = true; unlockAudio(); paper.disabled = true;
    // Up to the mouth of the slot, then drawn in slowly by the machine.
    if (y > mouth) await slide([0, mouth], y > -90 ? 420 : 200, 'ease-in-out');
    if (!open) return;
    say('THANK YOU', '\u00a35.00', 'eat'); whirr(1); buzz(15);
    // Theirs from here on, whatever happens to the picture.
    owing += COINS; add(COINS); paint(); said.textContent = `${COINS} 2ps added`;
    await slide([0, mouth - NOTE.w - 14], 1000, 'linear');
    if (!open) return;
    tune([1047, 1568], .09, .14);
    if (still) { owing = 0; paint(); }
    else {
      say('HERE YOU GO', '0 \u00d7 2p', 'pay');
      coins = coins.filter(c => !c.home);
      const mine = pour(); run();
      await wait(POUR_S + .4 + REST_S);
      if (!open) return;
      say('ALL YOURS', `${COINS} \u00d7 2p`); chime(1); buzz([20, 30, 40]);
      const now = clock;
      for (const c of coins) if (c.out >= mine) c.fly = now + SCOOP_S * Math.random() * (1 - c.row / 40);
      run();
    }
    // The next note comes up from below.
    x = 0; y = 260; put(); paper.disabled = false; busy = false;
    slide([0, 0], 420, 'cubic-bezier(.2,.9,.3,1)');
    setTimeout(() => { if (open && !busy) ask(); }, still ? 900 : 1500);
  }

  let held = null;
  paper.addEventListener('pointerdown', e => {
    if (busy || held || e.button > 0) return;
    unlockAudio(); held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
    try { paper.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
  });
  paper.addEventListener('pointermove', e => {
    if (held?.id !== e.pointerId) return;
    held.far = Math.max(held.far, Math.hypot(e.clientX - held.x, e.clientY - held.y));
    if (held.far < 8) return;
    x = (e.clientX - held.x) / unit; y = Math.max(mouth - 20, (e.clientY - held.y) / unit); put();
    // Near enough: the machine takes it out of your hand.
    if (y <= mouth + 6 && Math.abs(x) < 70) { held = null; feed(); }
  });
  paper.addEventListener('pointerup', e => {
    if (held?.id !== e.pointerId) return;
    const { far } = held; held = null;
    if (far < 8 || y < mouth * .45) feed(); else home();
  });
  paper.addEventListener('pointercancel', e => { if (held?.id === e.pointerId) { held = null; home(); } });
  paper.addEventListener('click', e => { if (!e.detail) feed(); });            // the keyboard, and screen readers
  room.addEventListener('contextmenu', e => e.preventDefault());

  const close = () => {
    if (!open) return;
    open = false; cancelAnimationFrame(frame); removeEventListener('resize', fit); removeEventListener('hashchange', close); room.close(); room.remove(); shut();
  };
  done.addEventListener('click', close);
  room.addEventListener('cancel', e => { e.preventDefault(); close(); });
  addEventListener('resize', fit); addEventListener('hashchange', close);
  document.body.append(room); room.showModal(); ask(); put(); fit(); paper.focus({ preventScroll: true });
  return new Promise(r => { shut = r; });
}
