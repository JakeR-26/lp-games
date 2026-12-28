// Plays the machine by itself for a while and keeps how the coins ended up, so a new game starts on a real pile.
// Run with: node tools/pusher-start.js   (needed again if the machine's sizes in physics.js change)
import { writeFileSync } from 'node:fs';
import { createWorld, M } from '../pusher/js/physics.js';

const beds = [11, 23, 37].map(seed => {
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const w = createWorld(random);
  for (let d = 0; d < 190; d++) { w.dropAt((random() - .5) * 12.5); for (let i = 0; i < 130; i++) w.step(); }
  while (Math.abs(w.time % M.period) > .01) w.step();
  const r = x => Math.round(x * 1000) / 1000;
  return Array.from({ length: w.count }, (_, k) => w.order[k]).filter(i => w.pz[i] > 0)
    .flatMap(i => [w.px[i], w.py[i], w.pz[i], w.qx[i], w.qy[i], w.qz[i], w.qw[i]].map(r));
});
writeFileSync(new URL('../pusher/js/start.js', import.meta.url),
  `// Made by tools/pusher-start.js: x, y, z and rotation for every coin, for a few different starts.\nexport const BEDS = ${JSON.stringify(beds)};\n`);
console.log(beds.map(b => b.length / 7).join(', '), 'coins');
