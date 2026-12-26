// Builds packs-a.json, the square packs and daily.json from boards made by gen.c. See README.md.
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '../../../flow/levels');
const work = process.argv[2] || '/tmp/lp-square';
mkdirSync(work, { recursive: true });
const gen = join(work, 'gen');
execFileSync('gcc', ['-O2', '-Wall', '-o', gen, join(here, 'gen.c'), '-lm']);

// [id, name, group, size, levels, fewest colours, most colours, boards to choose from]
const PACKS = [
  ['first', 'First steps', 'Start here', 5, 60, 4, 6, 700],
  ['pocket', 'Pocket', 'Classic', 5, 100, 4, 6, 1400],
  ['postcard', 'Postcard', 'Classic', 6, 150, 5, 7, 500],
  ['notebook', 'Notebook', 'Classic', 7, 150, 6, 8, 400],
  ['patchwork', 'Patchwork', 'Classic', 8, 150, 7, 9, 300],
  ['tapestry', 'Tapestry', 'Classic', 9, 150, 8, 10, 300],
  ['ribbons', 'Ribbons', 'Twisty', 7, 100, 5, 6, 300],
  ['shoelaces', 'Shoelaces', 'Twisty', 8, 100, 6, 7, 250],
  ['spaghetti', 'Spaghetti', 'Twisty', 9, 100, 7, 8, 200],
  ['picnic', 'Picnic rug', 'Big', 10, 120, 9, 11, 180],
  ['tablecloth', 'Tablecloth', 'Big', 11, 100, 10, 12, 140],
  ['quilt', 'Quilt', 'Big', 12, 100, 11, 13, 125],
  ['carpet', 'Carpet', 'Giant', 13, 40, 13, 15, 45],
  ['marquee', 'Marquee', 'Giant', 14, 24, 14, 16, 30],
];
const DAILY = [6, 7, 8, 9].map(n => [`daily${n}`, n, 150, n - 1, n + 1]);
const WEEK = [9, 9, 6, 7, 7, 8, 8]; // the first day, 2026-12-26, is a Saturday
const DAYS = 400;

const run = promisify(execFile);
const PARTS = 3; // the biggest boards take minutes each, so their pools are made by three processes with their own seeds
async function boards(id, size, kmin, kmax, n, seed) {
  const parts = size < 13 ? [[id, n, seed]]
    : Array.from({ length: PARTS }, (_, i) => [`${id}-${i + 1}`, Math.ceil(n / PARTS), seed * 10 + i]);
  const texts = await Promise.all(parts.map(async ([name, count, from]) => {
    const file = join(work, `${name}.txt`);
    if (!existsSync(file)) { // finished pools are kept, so an interrupted run can carry on
      const { stdout } = await run(gen, ['make', size, kmin, kmax, count, from].map(String), { maxBuffer: 1 << 26 });
      writeFileSync(`${file}.part`, stdout);
      renameSync(`${file}.part`, file);
    }
    return readFileSync(file, 'utf8').trim();
  }));
  return texts.join('\n').split('\n').map(l => JSON.parse(l));
}

const STEP = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
function look(l) {
  const n = l.w, rim = v => v === 0 || v === n - 1;
  let along = 0, bends = 0;
  l.p.forEach(([a], i) => {
    let x = a % n, y = Math.floor(a / n), was = '';
    for (const d of l.s[i]) {
      const [dx, dy] = STEP[d];
      along += dx ? rim(y) : rim(x);
      bends += was !== '' && was !== d;
      was = d; x += dx; y += dy;
    }
  });
  return { rim: along / (4 * (n - 1)), bends: bends / (n * n), short: l.s.filter(s => s.length === 2).length };
}
/** The same for every turned, mirrored or recoloured copy of a board. */
function shape(l) {
  const n = l.w, all = [];
  for (let t = 0; t < 8; t++) {
    const move = c => {
      let x = c % n, y = Math.floor(c / n);
      if (t & 1) x = n - 1 - x;
      if (t & 2) y = n - 1 - y;
      return t & 4 ? x * n + y : y * n + x;
    };
    all.push(l.p.map(p => p.map(move).sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]).join(';'));
  }
  return `${n}:${all.sort()[0]}`;
}

const seen = new Set();
function choose(pool, want, from = 0) {
  const ok = pool.filter(l => {
    const v = look(l), key = shape(l);
    if (v.rim > (l.w < 7 ? 0.9 : 0.8) || v.short > Math.max(2, Math.floor(l.p.length / 3)) || seen.has(key)) return false;
    seen.add(key);
    l.view = v;
    return true;
  });
  if (ok.length < want) throw new Error(`only ${ok.length} of ${want} boards of size ${pool[0].w}`);
  const input = ok.map(l => [l.w, l.p.length, ...l.p.flat()].join(' ')).join('\n');
  const lines = execFileSync(gen, ['check'], { input, encoding: 'utf8' }).trim().split('\n');
  ok.forEach((l, i) => {
    const [found, looks, guesses] = lines[i].split(' ').map(Number);
    if (found !== 1 && found > -1) throw new Error(`not unique: ${JSON.stringify(l)}`);
    l.hard = Math.log1p(looks) + 1.5 * Math.log1p(guesses) + 4 * l.view.bends - 0.3 * (l.p.length - l.w);
  });
  ok.sort((a, b) => a.hard - b.hard);
  // Spread evenly over the pool, or over its harder part.
  const first = Math.min(ok.length - want, Math.floor(ok.length * from));
  const span = ok.length - first;
  return Array.from({ length: want }, (_, i) => ok[first + Math.floor(i * span / want)]);
}
const clean = ({ w, h, p, s }) => ({ w, h, p, s });
const save = (file, data) => writeFileSync(join(out, `${file}.json`), JSON.stringify(data));

// The day's place in the pool jumps about, so that easy and hard days mix.
const pools = Object.fromEntries(await Promise.all(DAILY.map(async ([id, size, n, kmin, kmax], i) => {
  const need = Array.from({ length: DAYS }, (_, d) => WEEK[d % 7]).filter(s => s === size).length;
  const list = choose(await boards(id, size, kmin, kmax, n, 2000 + i), need);
  return [size, list.map((_, j) => list[(j * 47 + 11) % list.length])];
})));
save('daily', { start: '2026-12-26', levels: Array.from({ length: DAYS }, (_, d) => clean(pools[WEEK[d % 7]].pop())) });

// Small boards come first and the list grows as packs finish, so there is something to play early on.
const list = [];
for (const [i, [id, name, group, size, count, kmin, kmax, pool]] of PACKS.entries()) {
  save(id, choose(await boards(id, size, kmin, kmax, pool, 1000 + i), count, group === 'Twisty' ? 0.4 : 0).map(clean));
  list.push({ id, name, group, size, count });
  save('packs-a', list);
  console.error(`${id}: ${count}`);
}
