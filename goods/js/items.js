// All the goods that can appear on a shelf. Artwork lives in items/a.js and items/b.js.
import a from './items/a.js';
import b from './items/b.js';

const ART = { ...a, ...b };
export const ITEM_IDS = Object.keys(ART);
const urls = new Map();
export function itemURL(id) {
  if (!urls.has(id)) urls.set(id, `data:image/svg+xml,${encodeURIComponent(ART[id])}`);
  return urls.get(id);
}
export const itemName = id => id.replaceAll('-', ' ');
