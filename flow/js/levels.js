// Level packs, fetched only when opened and then kept in memory.
const cache = new Map();
const get = file => {
  if (!cache.has(file)) {
    cache.set(file, fetch(new URL(`../levels/${file}.json`, import.meta.url))
      .then(r => { if (!r.ok) throw new Error(`Could not load ${file}`); return r.json(); })
      .catch(e => { cache.delete(file); throw e; }));
  }
  return cache.get(file);
};
export const getPack = id => get(id);
export const getPacks = async () => (await Promise.all(['packs-a', 'packs-b', 'packs-c'].map(get))).flat();
