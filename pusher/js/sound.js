// Coin sounds. A few clinks are worked out once and then only replayed, louder or softer, higher or lower.
import { settings } from '../../shared/store.js';

const RATE = 32000, GAP = .022, IDLE_MS = 4000;
const PARTS = [[1, 1, 1], [1.73, .6, .8], [2.33, .45, .6], [2.96, .22, .45]];   // how a flat disc rings
let ctx, out, clinks, tray, idle, last = 0;

function make(len, fill) {
  const b = ctx.createBuffer(1, Math.ceil(RATE * len), RATE), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = fill(i / RATE) * Math.min(1, i / 12) * Math.min(1, (d.length - i) / 200);
  return b;
}
function build() {
  clinks = [4150, 4480, 4820, 5230].map(f => make(.22, t => {
    let v = (Math.random() - .5) * .8 * Math.exp(-t * 900);
    for (const [r, a, d] of PARTS) v += .28 * a * Math.sin(2 * Math.PI * f * r * t) * Math.exp(-t * 26 / d);
    return v;
  }));
  // Into the metal tray: a duller knock under the ring.
  tray = [610, 700].map(f => make(.4, t => {
    let v = (Math.random() - .5) * .6 * Math.exp(-t * 160);
    v += .35 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 22) + .2 * Math.sin(2 * Math.PI * f * 2.7 * t) * Math.exp(-t * 18);
    return v + .22 * Math.sin(2 * Math.PI * f * 6.9 * t) * Math.exp(-t * 15);
  }));
}
const quiet = p => p?.catch?.(() => {});
function rest() { clearTimeout(idle); if (ctx?.state === 'running') quiet(ctx.suspend()); }

/** Call from a tap or key press. */
export function unlockAudio() {
  if (!settings.get('sound')) return;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }
      ctx = new AC({ latencyHint: 'interactive' });
      out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
      build();
      document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); });
    }
    if (ctx.state !== 'running') quiet(ctx.resume());
    clearTimeout(idle); idle = setTimeout(rest, IDLE_MS * 4);
  } catch { /* sound is never worth breaking the game for */ }
}
settings.onChange((name, on) => { if (name === 'sound') { if (on) unlockAudio(); else rest(); } });

function start(buf, vol, rate, x) {
  if (ctx?.state !== 'running' || !settings.get('sound')) return;
  const t = ctx.currentTime;
  if (t - last < GAP) return;
  last = t;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g);
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, x / 9)); g.connect(p).connect(out); } else g.connect(out);
  s.start();
  clearTimeout(idle); idle = setTimeout(rest, IDLE_MS);
}
const pick = a => a[Math.random() * a.length | 0];
/** Two things knocking together at this speed. */
export function clink(speed, x) {
  if (speed < 9 || !ctx) return;
  start(pick(clinks), Math.min(.5, (speed / 70) ** 1.5 * .8), .94 + Math.random() * .12, x);
}
export function win(x) { if (ctx) { last = 0; start(pick(tray), .55, .95 + Math.random() * .1, x); } }
/** 0: a letter switched off. 1: a letter lit. 2: the jackpot. */
export function chime(kind) {
  if (ctx?.state !== 'running' || !settings.get('sound')) return;
  const notes = [[392, 330], [784, 1175], [784, 988, 1175, 1568, 1175, 1568, 1976]][kind];
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * .09, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(kind ? .2 : .12, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .35);
    o.connect(g).connect(out); o.start(t); o.stop(t + .36);
  });
  clearTimeout(idle); idle = setTimeout(rest, IDLE_MS);
}
/** One firework bursting: a thump and a crackle. */
export function bang(x) {
  if (!ctx || !settings.get('sound')) return;
  last = 0; start(pick(clinks), .12, .5, x);
  if (ctx.state !== 'running') return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + .25);
  g.gain.setValueAtTime(.4, t); g.gain.exponentialRampToValueAtTime(.001, t + .4);
  o.connect(g).connect(out); o.start(t); o.stop(t + .42);
}
/** The jackpot counting: done runs from 0 to 1 and the note climbs with it. */
export function count(done) {
  if (ctx?.state !== 'running' || !settings.get('sound')) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = 520 * 2 ** (done * 1.5);
  g.gain.setValueAtTime(.11, t); g.gain.exponentialRampToValueAtTime(.001, t + .07);
  o.connect(g).connect(out); o.start(t); o.stop(t + .08);
}
/** One ticket coming out of the printer. */
export function tick() {
  if (ctx?.state !== 'running' || !settings.get('sound')) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(700, t + .03);
  g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .04);
  o.connect(g).connect(out); o.start(t); o.stop(t + .05);
}
/** A run of notes: up when a letter lights, higher the more are lit. */
export function tune(notes, gap = .07, loud = .18) {
  if (ctx?.state !== 'running' || !settings.get('sound')) return;
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * gap, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .3);
    o.connect(g).connect(out); o.start(t); o.stop(t + .32);
  });
  clearTimeout(idle); idle = setTimeout(rest, IDLE_MS);
}
/** Coins showering in: a rising whoosh of notes. */
export const shower = () => tune([523, 659, 784, 1047, 1319, 1568, 2093, 1568, 2093], .06, .14);
/** A motor drawing a note in, for this many seconds. */
export function whirr(seconds) {
  if (ctx?.state !== 'running' || !settings.get('sound')) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), low = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(150, t + seconds * .3); o.frequency.linearRampToValueAtTime(120, t + seconds);
  low.type = 'lowpass'; low.frequency.value = 900;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1, t + .05); g.gain.setValueAtTime(.1, t + seconds - .08); g.gain.linearRampToValueAtTime(0, t + seconds);
  o.connect(low).connect(g).connect(out); o.start(t); o.stop(t + seconds + .02);
  clearTimeout(idle); idle = setTimeout(rest, IDLE_MS);
}
