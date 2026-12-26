// Which levels are open and the best stars for each.
//
// Saved as { v: 1, top, s } under 'goods:progress', with a second copy in case the first is damaged.
//   top: highest open level. It can be one past the last level, which means every level has been passed.
//   s:   stars, three levels per base64 character (two bits each, level 1 first), about 334 characters for 1000.
import { load, save } from '../../shared/store.js';

const KEY = 'goods:progress';
const SPARE = 'goods:progress-spare';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const MAX = 9999; // anything above this is damage, not progress
const okLevel = n => Number.isInteger(n) && n >= 1 && n <= MAX;

function pack(stars) {
  const last = Math.max(0, ...Object.keys(stars).map(Number));
  let s = '';
  for (let n = 1; n <= last; n += 3) {
    s += B64[(stars[n] || 0) | (stars[n + 1] || 0) << 2 | (stars[n + 2] || 0) << 4];
  }
  return s;
}

function unpack(s) {
  const stars = {};
  for (let i = 0; i < s.length && i * 3 < MAX; i++) {
    const bits = B64.indexOf(s[i]);
    if (bits < 1) continue; // nothing here, or an unreadable character: the others still count
    for (let k = 0; k < 3; k++) {
      const v = bits >> (k * 2) & 3;
      if (v) stars[i * 3 + k + 1] = v;
    }
  }
  return stars;
}

/** Turn saved data into progress, keeping whatever can be read. null when nothing can. */
function read(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const hasStars = typeof raw.s === 'string', hasTop = okLevel(raw.top);
  if (!hasStars && !hasTop) return null;
  const stars = hasStars ? unpack(raw.s) : {};
  const passed = Math.max(0, ...Object.keys(stars).map(Number)) + 1;
  return { top: Math.max(hasTop ? raw.top : 1, passed), stars, whole: hasStars && hasTop };
}

function merge(a, b) {
  if (!a || !b) return a || b;
  const stars = { ...a.stars };
  for (const n in b.stars) stars[n] = Math.max(stars[n] || 0, b.stars[n]);
  return { top: Math.max(a.top, b.top), stars };
}

// Opened with ?test: every level is open and nothing is written, so real progress stays as it was.
export const testing = new URLSearchParams(globalThis.location?.search).has('test');

let unsaved = null; // progress the browser refused to store (full or private), kept until it accepts

function current() {
  let p = read(load(KEY, null));
  if (!p?.whole) p = merge(p, read(load(SPARE, null)));
  p = merge(p, unsaved);
  return p ? { top: p.top, stars: p.stars } : { top: 1, stars: {} };
}

function store(p) {
  if (testing) return;
  const old = load(KEY, null);
  const extra = old && typeof old === 'object' && !Array.isArray(old) ? old : {};
  const next = { v: 1, ...extra, top: p.top, s: pack(p.stars) }; // keeps fields a later version may add
  save(KEY, next);
  save(SPARE, { v: 1, top: next.top, s: next.s });
  const back = load(KEY, null);
  unsaved = back?.top === next.top && back?.s === next.s ? null : p;
}

/** { top: highest open level, stars: { [level]: 1..3 } } */
export const getProgress = () => (testing ? { ...current(), top: MAX } : current());

export const isOpen = n => okLevel(n) && n <= getProgress().top;

/** Save a win. Only ever improves on what is there. */
export function recordWin(n, stars) {
  const p = current();
  if (!okLevel(n)) return p;
  const got = Math.min(3, Math.max(1, Math.round(stars) || 1));
  p.stars[n] = Math.max(p.stars[n] || 0, got);
  p.top = Math.max(p.top, Math.min(n + 1, MAX));
  store(p);
  return p;
}

/** Open the level after n without giving stars. */
export function skipLevel(n) {
  const p = current();
  if (okLevel(n) && n === p.top && n < MAX) {
    p.top = n + 1;
    store(p);
  }
  return p;
}
