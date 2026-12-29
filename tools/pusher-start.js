// Plays the machine by itself for a while and keeps how the coins ended up, so a new game starts on a real pile.
// Run with: node tools/pusher-start.js [drops] [snakes]   (snakes: for that machine instead. Needed again if the machine's sizes or its physics change)
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createWorld, M as PLAIN } from '../pusher/js/physics.js';
import { SNAKES, putIn, leave, PATH } from '../pusher/js/snakes-machine.js';

const SEEDS = [11, 23], DROPS = Number(process.argv[2]) || 420, snakes = process.argv[3] === 'snakes', M = snakes ? SNAKES : PLAIN;

if (isMainThread) {
  const beds = await Promise.all(SEEDS.map(seed => new Promise((done, fail) =>
    new Worker(new URL(import.meta.url), { workerData: seed, argv: [DROPS, process.argv[3]] }).on('message', done).on('error', fail))));
  writeFileSync(new URL(snakes ? '../pusher/js/snakes-start.js' : '../pusher/js/start.js', import.meta.url),
    `// Made by tools/pusher-start.js: x, y, z and rotation for every coin, for a few different starts.\nexport const BEDS = ${JSON.stringify(beds)};\n`);
  console.log(beds.map(b => b.length / 7).join(', '), 'coins');
} else {
  let seed = workerData;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const module = new WebAssembly.Module(readFileSync(new URL('../pusher/js/physics.wasm', import.meta.url)));
  const w = createWorld(module, random, M);
  const run = steps => { for (let i = 0; i < steps; i++) w.step(); };
  // Rain coins over the bed and the shelf, then play until the pile has the shape playing gives it.
  for (let k = 0; k < 30; k++) {
    for (let q = 0; q < 13; q++) w.add((random() - .5) * (2 * M.halfW - 3), q < 9 ? 1.4 + random() * 9.5 : 17 + random() * 3, (q < 9 ? 2 : 3) + random() * 1.2);
    run(90);
  }
  let won = 0, lost = 0; w.onWin = () => won++; w.onLost = () => lost++;
  for (let d = 0; d < DROPS; d++) {
    const x = (random() - .5) * 22;
    if (snakes) w.throwIn(leave({ ...putIn(d % 2, random), d: PATH }, random));
    else if (w.slotFree(x)) w.dropAt(x);
    run(80);
    if (d % 70 === 69) console.log(workerData, d + 1, 'drops:', w.count, 'coins,', won, 'won,', lost, 'lost');
  }
  const r = x => Math.round(x * 1000) / 1000;
  const keep = w => {
    for (let i = 0; i < 3 * M.period * 240; i++) w.step();     // let anything about to fall do so
    while (Math.abs((w.time + M.period / 2) % M.period - M.period / 2) > .01) w.step();
    return Array.from(w.order.slice(0, w.count)).filter(i => w.pos[i * 4 + 2] > 0)
      .map(i => [...w.pos.slice(i * 4, i * 4 + 3), ...w.rot.slice(i * 4, i * 4 + 4)].map(r));
  };
  // Load it as the game does until that no longer makes any coins fall, or a new game would start by giving coins away.
  let bed = keep(w);
  for (let round = 0; round < 12; round++) {
    const again = createWorld(module, random, M);
    for (const c of bed) { const l = Math.hypot(...c.slice(3)); again.add(c[0], c[1], c[2], c.slice(3).map(v => v / l)); }
    again.settle();
    let fell = 0; again.onWin = again.onLost = () => fell++;
    const next = keep(again);
    console.log(workerData, 'loaded:', fell, 'fell');
    if (!fell) break;
    bed = next;
  }
  parentPort.postMessage(bed.flat());
}
