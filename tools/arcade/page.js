// Runs an arcade machine's own page script in Node, with no picture or sound, so that its rules can be measured by playing it.
// Everything that decides tickets is the real code. Only the drawing, the sounds and the paper printer are stand-ins.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const pusher = new URL('../../pusher/', import.meta.url);

/** Anything asked of the page: any property is another nothing, any call gives a nothing, and as a number it is 0. */
const nothing = () => {
  const kept = new Map();
  const it = new Proxy(function () {}, {
    get(_, k) {
      if (kept.has(k)) return kept.get(k);
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then') return undefined;
      const v = nothing(); kept.set(k, v); return v;
    },
    set(_, k, v) { kept.set(k, v); return true; },
    apply: () => nothing(), construct: () => nothing(),
  });
  return it;
};

const STANDINS = {
  'js/view.js': `export const createView = () => ({ resize() {}, toScreen: () => [0, 0], slotAt: () => -1, aim: () => 0, draw() {}, jackpot() {}, parts: globalThis.nothing() });`,
  'js/printer.js': `export const createPrinter = (paper, goal, { onCount }) => ({ el: globalThis.nothing(), place() {}, print(n) { onCount(n); }, step() {}, stop() {}, waiting: 0, busy: false });`,
  'js/fireworks.js': `export const createFireworks = () => ({ resize() {}, launch() {}, step() {} });`,
};
/** Opens a machine. edit(source, file) may change its code first, to try other numbers. Only one to a process. */
export async function openMachine({ script = 'js/piggies.js', random = Math.random, edit = s => s } = {}) {
  let frame = null, now = 0;
  const stored = new Map(), give = o => { for (const [k, value] of Object.entries(o)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }); };
  Math.random = random;
  give({
    nothing, window: globalThis, document: Object.assign(nothing(), { hidden: false, querySelector: () => null }), navigator: nothing(), location: { search: process.env.TRY ? '?debug&try' : '?debug', hash: '', pathname: '/pusher/', reload() {} },
    localStorage: { getItem: k => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, String(v)) },
    performance: { now: () => now }, requestAnimationFrame: f => { frame = f; return 1; }, cancelAnimationFrame: () => { frame = null; },
    ResizeObserver: class { observe() {} }, matchMedia: () => ({ matches: true, addEventListener() {} }), addEventListener() {}, setTimeout: () => 0, innerWidth: 390, innerHeight: 844, devicePixelRatio: 1, Image: nothing(), Path2D: nothing(),
    fetch: async url => ({ ok: true, arrayBuffer: async () => readFileSync(url) }),
  });
  registerHooks({
    load(url, context, next) {
      const file = url.split('?')[0];
      if (!file.startsWith('file:') || file.includes('/tools/')) return next(url, context);
      const name = Object.keys(STANDINS).find(k => file === new URL(k, pusher).href), as = source => ({ format: 'module', shortCircuit: true, source });
      const text = readFileSync(new URL(file), 'utf8');
      const exported = [...text.matchAll(/^export (?:async )?(?:function|const|let) (\w+)/gm)].map(m => m[1]);
      if (name) return as([STANDINS[name], ...exported.filter(x => !STANDINS[name].includes(`const ${x} `)).map(x => `export const ${x} = globalThis.nothing();`)].join('\n'));
      if (file.endsWith('/shared/pwa.js')) return as('');
      if (file.endsWith('/js/sound.js')) return as(exported.map(x => `export const ${x} = () => {};`).join('\n'));
      return as(edit(text.replace(/IDLE_S = \d+/, 'IDLE_S = 1e9'), file));      // nobody here to tap a resting machine awake
    },
  });
  await import(new URL(script, pusher));
  for (let i = 0; i < 50 && !globalThis.tf; i++) await new Promise(r => setImmediate(r));
  const wardrobe = await import(new URL('arcade/wardrobe.js', pusher));
  return {
    tf: globalThis.tf, stored, tickets: wardrobe.tickets, addTickets: wardrobe.addTickets, wardrobe,
    get now() { return now / 1000; },
    /** One picture's worth of time. */
    tick() { now += 1000 / 60; const f = frame; frame = null; f?.(now); return !!f; },
  };
}
/** The same numbers every time for the same seed. */
export const seeded = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
