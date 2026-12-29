// All the goods that can appear on a shelf. The everyday ones are always here (the home page uses them too);
// each aisle's own drawings are only fetched when one of its levels is opened.
import a from './items/a.js';
import b from './items/b.js';
import { themeOf } from './themes.js';

const ART = { ...a, ...b };
const urls = new Map();
/** Fetches the drawings for a level. Wait for this before using itemURL. */
export async function loadArt(level) {
  const files = await Promise.all(themeOf(level).art.map(f => import(`./items/${f}.js`)));
  Object.assign(ART, ...files.map(f => f.default));
}
export function itemURL(id) {
  if (!urls.has(id)) urls.set(id, `data:image/svg+xml,${encodeURIComponent(ART[id])}`);
  return urls.get(id);
}
export const itemName = id => id.replaceAll('-', ' ');
