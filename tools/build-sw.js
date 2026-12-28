// Writes sw.js with the list of files to keep offline and a version made from their contents.
// Run `npm run build:offline` after changing any file the site uses. `--check` only reports whether it is up to date.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(join(dir, e.name)) : [relative(root, join(dir, e.name))]);
const files = ['index.html', 'test.html', 'home.js', 'home.css', 'manifest.webmanifest',
  ...['shared', 'goods', 'flow', 'outline', 'flags', 'pusher', 'icons'].flatMap(d => walk(join(root, d)))]
  .filter(f => /\.(html|js|css|json|png|svg|wasm|webmanifest)$/.test(f)).sort();

const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(root, f)));
const template = readFileSync(join(root, 'tools/sw-template.js'), 'utf8');
const out = template
  .replace("'__VERSION__'", `'${hash.update(template).digest('hex').slice(0, 12)}'`)
  .replace("['__FILES__']", JSON.stringify(files, null, 1));

if (process.argv.includes('--check')) {
  let now = '';
  try { now = readFileSync(join(root, 'sw.js'), 'utf8'); } catch { /* not built yet */ }
  if (now !== out) { console.error('sw.js is out of date: run npm run build:offline'); process.exit(1); }
} else {
  writeFileSync(join(root, 'sw.js'), out);
  console.log(`sw.js: ${files.length} files`);
}
