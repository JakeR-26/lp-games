// Makes flags/data/flags.json, flags/data/levels.json and flags/js/places.js.
// The packages it reads are not kept in this repo. In an empty folder outside it, run
//   npm init -y && npm i flag-icons@7.10.0 world-countries@5.1.0 world-atlas svgo topojson-client
// then, with Playwright available: node tools/flags/build.cjs <that folder>
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..'), mods = path.resolve(process.argv[2], 'node_modules');
const load = file => import(pathToFileURL(file).href);

// The same order every time it is run.
function shuffler(seed) {
  const next = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
}

// Points from the centre of the Earth to the middle of an outline. Its length grows with the area inside.
function middle(outline) {
  const sum = [0, 0, 0], at = outline.map(([lon, lat]) => {
    const a = lon * Math.PI / 180, b = lat * Math.PI / 180;
    return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
  });
  for (let i = 1; i < at.length; i++) {
    const [a, b] = [at[i], at[i - 1]];       // these maps go round land clockwise
    const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], size = Math.hypot(...cross);
    if (size) cross.forEach((v, k) => { sum[k] += v * Math.asin(Math.min(1, size)) / size; });
  }
  return sum;
}

(async () => {
  const { COUNTRIES } = await load(`${root}/shared/countries.js`);
  const match = await load(`${root}/flags/js/match.js`);
  const { optimize } = await load(`${mods}/svgo/lib/svgo-node.js`);
  const ids = COUNTRIES.map(c => c.id);

  // Artwork: smaller files, and a stated size because Firefox will not draw a picture without one.
  const art = {};
  for (const id of ids) {
    const svg = fs.readFileSync(`${mods}/flag-icons/flags/4x3/${id.toLowerCase()}.svg`, 'utf8');
    const small = optimize(svg, { multipass: true, floatPrecision: 2 }).data;
    if (!small.includes('viewBox="0 0 640 480"')) throw new Error(`${id}: unexpected size`);
    art[id] = small.replace('<svg ', '<svg width="640" height="480" ');
  }
  fs.writeFileSync(`${root}/flags/data/flags.json`, JSON.stringify(art));

  // Middle of each country's largest piece of land, so France is not dragged towards French Guiana.
  const { feature } = require(`${mods}/topojson-client/dist/topojson-client.js`);
  const atlas = JSON.parse(fs.readFileSync(`${mods}/world-atlas/countries-10m.json`));
  const codes = JSON.parse(fs.readFileSync(`${mods}/world-countries/countries.json`));
  const shapes = feature(atlas, atlas.objects.countries).features;
  const places = {};
  for (const id of ids) {
    const num = codes.find(c => c.cca2 === id).ccn3;
    const shape = shapes.find(s => id === 'XK' ? s.properties.name === 'Kosovo' : s.id === num);
    if (!shape) throw new Error(`${id}: not on the map`);
    const parts = shape.geometry.type === 'Polygon' ? [shape.geometry.coordinates] : shape.geometry.coordinates;
    const [x, y, z] = parts.map(([outline]) => middle(outline)).sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0];
    const lat = Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI, lon = Math.atan2(y, x) * 180 / Math.PI;
    places[id] = [Math.round(lat * 10) / 10, Math.round(lon * 10) / 10];
  }
  fs.writeFileSync(`${root}/flags/js/places.js`, `// Made by tools/flags/build.cjs. The middle of each country: [north, east] in degrees.\nexport const PLACES = {\n${ids.map(id => `  ${id}: [${places[id]}],`).join('\n')}\n};\n`);

  // Colour families of every flag, drawn by a real browser as in the game.
  const browser = await chromium.launch(), page = await browser.newPage(), maps = {};
  for (const id of ids) {
    const b64 = await page.evaluate(async ([svg, w, h]) => {
      const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; await img.decode();
      const c = new OffscreenCanvas(w, h).getContext('2d'); c.drawImage(img, 0, 0, w, h);
      const d = c.getImageData(0, 0, w, h).data; let s = '';
      for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768));
      return btoa(s);
    }, [art[id], match.W, match.H]);
    maps[id] = match.families(Buffer.from(b64, 'base64'));
  }
  await browser.close();

  // Best known countries first, in a different order in each pack.
  const order = seed => { const mix = shuffler(seed); return [1, 2, 3, 4, 5].flatMap(f => mix(COUNTRIES.filter(c => c.fame === f).map(c => c.id))); };

  // Three flags that each show a different piece of the answer and together leave some of it to work out.
  // Shares are measured on every seventh pixel, which is plenty for choosing.
  const uses = {}, thin = list => Uint8Array.from({ length: Math.ceil(list.length / 7) }, (_, i) => list[i * 7]);
  function clues(answer, mix, fame) {
    const known = COUNTRIES.filter(c => c.id !== answer && c.fame <= Math.max(3, fame)).map(c => c.id);
    const whole = thin(maps[answer]), size = whole.reduce((n, v) => n + (v > 0), 0);
    const shown = (...masks) => { let n = 0; for (let i = 0; i < whole.length; i++) if (masks.some(m => m[i])) n++; return n / size; };
    const measure = (list, low, high) => list.filter(id => !match.isTwin(maps[id], maps[answer]))
      .map(id => { const mask = thin(match.matchMask(maps[id], maps[answer])); return { id, mask, share: shown(mask) }; })
      .filter(f => f.share > low && f.share < high);
    let found = measure(mix(known).slice(0, 30), .05, .6);
    if (found.length < 6) found = measure(known, .01, .8);     // a flag with unusual colours, such as Somalia
    let best = null;
    for (let t = 0; t < 80; t++) {
      const three = mix(found).slice(0, 3);
      if (three.length < 3) break;
      const total = shown(...three.map(f => f.mask));
      // Every clue has to earn its place: without it, less of the flag would show.
      const least = Math.min(...three.map(f => total - shown(...three.filter(x => x !== f).map(x => x.mask))));
      const score = -Math.abs(total - .55) + Math.min(least, .1) * 3 - three.reduce((n, f) => n + (uses[f.id] || 0), 0) * .01;
      if (!best || score > best.score) best = { score, total, three };
    }
    if (!best) throw new Error(`${answer}: no clues`);
    best.three.forEach(f => { uses[f.id] = (uses[f.id] || 0) + 1; });
    return best;
  }
  const mix = shuffler(77), totals = [];
  const headStart = order(20).map(id => {
    const { three, total } = clues(id, mix, COUNTRIES.find(c => c.id === id).fame);
    totals.push([id, total]);
    return [id, ...three.map(f => f.id)];
  });
  totals.sort((a, b) => a[1] - b[1]);
  console.log('least shown', totals.slice(0, 8), 'most shown', totals.slice(-5));
  for (const a of ids) for (const b of ids) if (a < b && match.isTwin(maps[a], maps[b])) console.log('same design', a, b);

  const packs = [
    { id: 'tour', name: 'World tour', about: 'Six guesses. Each one shows how far away you are.', guesses: 6, map: true, levels: order(10).map(id => [id]) },
    { id: 'start', name: 'Head start', about: 'Three flags are matched for you. You get three guesses.', guesses: 3, levels: headStart },
    { id: 'only', name: 'Flags only', about: 'Six guesses, with only the matching parts to go on.', guesses: 6, levels: order(30).map(id => [id]) },
  ];
  fs.writeFileSync(`${root}/flags/data/levels.json`, `[\n${packs.map(p => JSON.stringify(p)).join(',\n')}\n]\n`);
})();
