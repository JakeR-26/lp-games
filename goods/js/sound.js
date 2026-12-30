// Shelf Sort sounds, made on the spot with Web Audio: wooden taps and small glassy notes. No audio files.
import { settings } from '../../shared/store.js';

const IDLE_MS = 4000;      // stop the audio hardware this long after the last sound ends
const COMBO_S = 3;         // matches closer together than this climb in pitch
const LATE_MS = 250;       // a sound that could not start within this is dropped, not played late
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];

const semis = n => 2 ** (n / 12);
const noises = new WeakMap();

function envelope(ctx, out, t, peak, dur, attack) {
  const a = ctx.createGain();
  // Always from and back to exactly zero, so nothing clicks on a small speaker.
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(peak, t + attack);
  a.gain.exponentialRampToValueAtTime(peak * .002, t + dur - .01);
  a.gain.linearRampToValueAtTime(0, t + dur);
  a.connect(out);
  return a;
}

function tone(ctx, out, t, f, peak, dur, { to = f, attack = .004, type = 'sine' } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur * .7);
  o.connect(envelope(ctx, out, t, peak, dur, attack));
  o.start(t);
  o.stop(t + dur + .01);
}

function air(ctx, out, t, f, peak, dur, { to = f, q = 1.2, attack = .003 } = {}) {
  let buf = noises.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .4), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(ctx, buf);
  }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
  s.buffer = buf;
  b.type = 'bandpass';
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(b).connect(envelope(ctx, out, t, peak, dur, attack));
  s.start(t);
  s.stop(t + dur + .01);
}

const wood = (c, o, t, f, p) => {
  tone(c, o, t, f, p, .11, { to: f * .92 });
  tone(c, o, t, f * 2.6, p * .35, .05);
  air(c, o, t, 1800, p * .5, .03);
};
const glass = (c, o, t, f, p, dur = .4) => {
  tone(c, o, t, f, p, dur);
  tone(c, o, t, f * 2.76, p * .22, dur * .45);
  tone(c, o, t, f * 5.4, p * .06, dur * .2);
};

const SOUNDS = {
  lift: (c, o, t) => tone(c, o, t, 520, .09, .09, { to: 760, attack: .008 }),
  drop: (c, o, t) => wood(c, o, t, 430, .16),
  match: (c, o, t, step) => {
    const f = 587 * semis(SCALE[Math.min(step, SCALE.length - 1)]);
    [0, 4, 7].forEach((n, i) => glass(c, o, t + i * .065, f * semis(n), .11, .3 + i * .06));
  },
  reveal: (c, o, t) => {
    air(c, o, t, 700, .10, .2, { to: 1700, attack: .06 });
    wood(c, o, t + .13, 560, .07);
  },
  unlock: (c, o, t) => {
    wood(c, o, t, 700, .11);
    glass(c, o, t + .09, 880, .09, .3);
    glass(c, o, t + .18, 1175, .09, .4);
  },
  win: (c, o, t) => [0, 4, 7, 12, 16].forEach((n, i) =>
    glass(c, o, t + i * .11 + (i === 4 ? .05 : 0), 587 * semis(n), .11, i === 4 ? .9 : .5)),
  // Out of time is a shrug, not a telling-off.
  lose: (c, o, t) => {
    tone(c, o, t, 494, .12, .3, { attack: .015 });
    tone(c, o, t + .2, 392, .12, .5, { attack: .015 });
  },
  tick: (c, o, t) => { tone(c, o, t, 980, .05, .045); air(c, o, t, 2600, .03, .025); },
  booster: (c, o, t) => [0, 7, 12, 19].forEach((n, i) => glass(c, o, t + i * .05, 784 * semis(n), .06, .26)),
  nope: (c, o, t) => { wood(c, o, t, 330, .10); wood(c, o, t + .1, 290, .10); },
};

/** Schedule one sound on any audio context. Used by play() and by offline checks. */
export function schedule(ctx, out, name, t, step = 0) { SOUNDS[name]?.(ctx, out, t, step); }

let ctx, master, idle, busyUntil = 0, combo = 0, lastMatch = -Infinity, needsTap = false;
const last = {};

const quiet = p => { p?.catch?.(() => {}); };
function rest() {
  clearTimeout(idle);
  if (ctx?.state === 'running') quiet(ctx.suspend());
}
function restWhenIdle() {
  clearTimeout(idle);
  idle = setTimeout(rest, Math.max(0, busyUntil - ctx.currentTime) * 1000 + IDLE_MS);
}

function wake() {
  if (!ctx || document.hidden || ctx.state === 'running') return Promise.resolve();
  return Promise.resolve(ctx.resume()).then(() => { needsTap = false; restWhenIdle(); });
}

function create() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  // Playback is heard even with an iPhone on silent. The game's own sound setting is what turns it off.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain();
  master.connect(ctx.destination);
  // These belong to the one shared context and last as long as the page does.
  const sleep = () => { if (document.hidden) rest(); };
  document.addEventListener('visibilitychange', sleep);
  window.addEventListener('pagehide', rest);
  // iOS can refuse to restart after a call or Siri until the next tap, so listen for one.
  ctx.addEventListener('statechange', () => { if (ctx.state === 'interrupted') needsTap = true; });
  const tap = () => { if (needsTap && settings.get('sound')) wake().catch(() => {}); };
  document.addEventListener('pointerup', tap, { capture: true, passive: true });
}

/** Call from a tap, click or key press. Safe to call every time. */
export function unlockAudio() {
  try {
    if (!settings.get('sound')) return;
    if (!ctx) create();
    if (!ctx) return;
    // Touching down does not count as permission on phones; if so, the tap listener finishes the job on release.
    needsTap = ctx.state !== 'running';
    wake().catch(() => {});
    restWhenIdle();
  } catch { /* sound is never worth breaking the game for */ }
}

// Sound may be off on the first tap, so turning it on counts as the tap that allows it.
settings.onChange((name, on) => { if (name === 'sound') { if (on) hello(); else rest(); } });
/** Turning the sound on is heard at once, so that the switch is seen to work. */
function hello() {
  unlockAudio();
  if (ctx) quiet(ctx.resume().then(() => { needsTap = false; if (settings.get('sound')) sound('drop'); }));
}

function sound(name, step) {
  // A small lead keeps the attack whole even if the audio thread is already ahead.
  const t = ctx.currentTime + .008;
  if (t - (last[name] ?? -1) < .03) return; // two at once would only be louder
  last[name] = t;
  schedule(ctx, master, name, t, step);
  busyUntil = t + 1.5;
  restWhenIdle();
}

/** Play a named sound. Does nothing when sound is off, the page is hidden, or audio is not allowed yet. */
export function play(name) {
  try {
    if (!SOUNDS[name] || document.hidden || !settings.get('sound')) return;
    let step = 0;
    if (name === 'match') {
      const now = performance.now() / 1000;
      combo = now - lastMatch < COMBO_S ? combo + 1 : 0;
      lastMatch = now;
      step = combo;
    }
    if (!ctx && navigator.userActivation?.isActive) create();
    if (!ctx) return;
    if (ctx.state === 'running') { sound(name, step); return; }
    const asked = performance.now();
    needsTap = true;
    wake().then(() => {
      if (ctx.state === 'running' && performance.now() - asked < LATE_MS && settings.get('sound')) sound(name, step);
    }).catch(() => {});
  } catch { /* as above */ }
}
