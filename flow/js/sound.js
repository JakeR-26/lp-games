// Small water-drop sounds made on the spot, no files. Nothing here may ever throw: sound is a nicety.
import { settings } from '../../shared/store.js';

// C major pentatonic from G4 up: high enough for a phone speaker, and any two notes sound fine together.
const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, D6 = 1174.66, E6 = 1318.51, G6 = 1567.98;

/** Pitch for the nth square of a line: climbs, then ripples down and up again on very long lines. */
export function stepNote(n) {
  const top = SCALE.length - 1, turn = n % (top * 2);
  return SCALE[turn <= top ? turn : top * 2 - turn];
}

// One drop: a sine that slides a little into its note. Starts and ends at silence so it cannot click.
function drop(ctx, out, t, freq, level, length, from = 0.88, attack = 0.006) {
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.frequency.setValueAtTime(freq * from, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.035);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(level, t + attack);
  amp.gain.exponentialRampToValueAtTime(level * 0.002, t + length - 0.01);
  amp.gain.linearRampToValueAtTime(0, t + length);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + length + 0.01);
  osc.onended = () => amp.disconnect();
}

const VOICES = {
  begin: (c, o, t) => drop(c, o, t, C5, 0.09, 0.16, 0.7),
  step: (c, o, t, n) => drop(c, o, t, stepNote(n), 0.045, 0.11, 0.84),
  connect(c, o, t) {
    drop(c, o, t, G5, 0.13, 0.24);
    drop(c, o, t + 0.075, C6, 0.17, 0.5);
    drop(c, o, t + 0.075, C5, 0.08, 0.55, 1, 0.03);
    drop(c, o, t + 0.075, E5, 0.05, 0.5, 1, 0.03);
  },
  cut: (c, o, t) => { drop(c, o, t, 587.33, 0.11, 0.13, 1.35, 0.004); drop(c, o, t, 1174.66, 0.025, 0.06, 1.2, 0.004); },
  win(c, o, t) {
    [C5, E5, G5, C6, E6].forEach((f, i) => drop(c, o, t + i * 0.095, f, 0.13, 0.42));
    drop(c, o, t + 0.57, D6, 0.1, 0.3);
    drop(c, o, t + 0.7, G6, 0.1, 0.95);
    drop(c, o, t + 0.7, E6, 0.1, 0.95);
    drop(c, o, t + 0.7, C6, 0.12, 1.05);
    drop(c, o, t + 0.7, C5, 0.08, 1.1, 1, 0.03);
  },
  nope: (c, o, t) => { drop(c, o, t, 440, 0.1, 0.14, 1.12); drop(c, o, t + 0.1, 392, 0.09, 0.2, 1.12); },
  tick: (c, o, t) => drop(c, o, t, G5, 0.05, 0.06, 1.1, 0.003),
};

/** The shared output: dry sound plus one faint, soft echo that gives it the watery space. */
export function makeOutput(ctx) {
  const input = ctx.createGain(), delay = ctx.createDelay(0.5), soft = ctx.createBiquadFilter();
  const back = ctx.createGain(), wet = ctx.createGain(), master = ctx.createGain();
  delay.delayTime.value = 0.13;
  soft.type = 'lowpass';
  soft.frequency.value = 1700;
  back.gain.value = 0.25;
  wet.gain.value = 0.22;
  input.connect(master);
  input.connect(delay).connect(soft).connect(wet).connect(master);
  soft.connect(back).connect(delay);
  master.connect(ctx.destination);
  return { input, master };
}

/** Schedule a sound on any audio context (the sound check uses an offline one). */
export const schedule = (ctx, out, name, t, n = 0) => VOICES[name]?.(ctx, out, t, n);

const IDLE = 8000;         // the audio hardware is released after this long without a sound
let ctx, out, idleTimer, watching = false, steps = 0, lastStep = 0, seen = null;
// A touch only counts as a gesture when it lifts, so if a sound was refused, try again at that moment.
const WAKE = ['pointerup', 'touchend', 'click', 'keydown'];
let waiting = false;
function wakeLater(on) {
  if (waiting === on) return;
  waiting = on;
  for (const type of WAKE) document[on ? 'addEventListener' : 'removeEventListener'](type, unlockAudio, { capture: true, passive: true });
}
const allowed = () => settings.get('sound') && !document.hidden;

function sleep() {
  clearTimeout(idleTimer);
  if (ctx?.state === 'running') ctx.suspend().catch(() => {});
}

function build() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  // Playback is heard even with an iPhone on silent. The game's own sound setting is what turns it off.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
  ctx = new Audio({ latencyHint: 'interactive' });
  out = makeOutput(ctx);
  seen = null;
  if (watching) return;
  watching = true;
  document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); });
  addEventListener('pagehide', sleep);
  settings.onChange((name, on) => {
    if (name !== 'sound' || !out) return;
    // A short fade, as cutting a note dead would click.
    out.master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.01);
    if (!on) { clearTimeout(idleTimer); idleTimer = setTimeout(sleep, 80); }
  });
}
// Turning the sound on is heard at once, so that the switch is seen to work.
settings.onChange((name, on) => { if (name === 'sound' && on) play('connect'); });

// After a phone call iOS can leave a context that says it is running while its clock stands still.
function stalled() {
  if (ctx.state !== 'running') { seen = null; return false; }
  const now = performance.now(), stuck = seen && seen.audio === ctx.currentTime && now - seen.wall > 300;
  if (!seen || seen.audio !== ctx.currentTime) seen = { audio: ctx.currentTime, wall: now };
  return !!stuck;
}

/** Call from a tap or key press: browsers only let sound start there. Cheap to call every time. */
export function unlockAudio() {
  try {
    if (!allowed()) return;
    if (ctx && (ctx.state === 'closed' || stalled())) { ctx.close?.().catch(() => {}); ctx = null; }
    if (!ctx) build();
    if (ctx && ctx.state !== 'running') {
      wakeLater(true);
      ctx.resume().then(() => wakeLater(false)).catch(() => {});
    } else wakeLater(false);
    if (ctx) { clearTimeout(idleTimer); idleTimer = setTimeout(sleep, IDLE); }
  } catch { /* stay silent */ }
}

/** Play a sound. For `step`, `n` may give the line's length; otherwise steps are counted since `begin`. */
export function play(name, n) {
  try {
    if (name === 'begin') steps = 0;
    if (name === 'step') {
      steps = n ?? steps + 1;
      const now = performance.now();
      if (now - lastStep < 40) return;   // a fast swipe should ripple, not rattle
      lastStep = now;
    }
    if (!VOICES[name] || !allowed()) return;
    // The first sound must come from a gesture, or the browser refuses it and logs a warning.
    if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) { wakeLater(true); return; }
    unlockAudio();
    if (!ctx) return;
    const at = steps, go = () => schedule(ctx, out.input, name, ctx.currentTime + 0.005, at);
    if (ctx.state === 'running') { go(); return; }
    // Waking up takes a moment. A sound that would come out late is worse than none.
    const asked = performance.now();
    ctx.resume().then(() => { if (performance.now() - asked < 250 && allowed()) go(); }).catch(() => {});
  } catch { /* stay silent */ }
}
