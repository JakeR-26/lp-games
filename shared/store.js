// Saved data. Everything lives in this browser's localStorage; nothing is sent anywhere.
const mem = new Map();   // values the browser would not store: private mode or full storage
const PREFIX = 'lpg:';

export function load(key, fallback) {
  if (mem.has(key)) return mem.get(key);
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    mem.delete(key);
  } catch { mem.set(key, value); }
}

export function update(key, fallback, fn) {
  const next = fn(load(key, fallback));
  save(key, next);
  return next;
}

const DEFAULTS = { sound: true, haptics: true, timer: true, labels: false };
const listeners = new Set();
export const settings = {
  get(name) { return { ...DEFAULTS, ...load('settings', {}) }[name]; },
  set(name, value) {
    save('settings', { ...load('settings', {}), [name]: value });
    listeners.forEach(fn => fn(name, value));
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

export function buzz(ms = 10) {
  if (settings.get('haptics')) navigator.vibrate?.(ms);
}
