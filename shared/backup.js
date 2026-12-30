// Copies all saved progress to a text code and back, for moving to another device.
const PREFIX = 'lpg:';
const MARK = 'LPG1.';

/** Where every coin lies in a coin pusher would make the code far too long to send, so that stays behind. */
const LONG = { piggies: ['coins', 'toys'], snakes: ['coins', 'toys'], temple: ['coins', 'toys'], pusher: ['coins'] };
function trim(name, text) {
  if (!LONG[name]) return text;
  const all = JSON.parse(text);
  LONG[name].forEach(k => delete all[k]);
  return JSON.stringify(all);
}

export function makeCode(storage = localStorage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key.startsWith(PREFIX)) data[key.slice(PREFIX.length)] = trim(key.slice(PREFIX.length), storage.getItem(key));
  }
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return MARK + btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''));
}

/** Read a code. Returns the saved values, or null if it is damaged or not one of ours. */
export function readCode(code) {
  const text = code.replace(/\s+/g, '');
  if (!text.startsWith(MARK)) return null;
  try {
    const raw = atob(text.slice(MARK.length));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    for (const v of Object.values(data)) JSON.parse(v);
    return data;
  } catch { return null; }
}

/** Replace this device's progress with the values from readCode. */
export function restore(data, storage = localStorage) {
  const old = [];
  for (let i = 0; i < storage.length; i++) if (storage.key(i).startsWith(PREFIX)) old.push(storage.key(i));
  old.forEach(k => storage.removeItem(k));
  for (const [k, v] of Object.entries(data)) storage.setItem(PREFIX + k, v);
}
