// Plays an arcade machine as different sorts of people would and counts where the tickets come from.
//   node tools/arcade/play.js <player> <seconds> <seed> [script] [what to change, as JSON: { "JACKPOT = 200": "JACKPOT = 300" }]
import { openMachine, seeded } from './page.js';
import { best } from './chance.js';

const [player = 'tapper', seconds = '60', seed = '1', script = 'js/piggies.js', changes = '{}'] = process.argv.slice(2);
const random = seeded(+seed * 7919), choose = seeded(+seed * 104729);      // the player's own choices are kept apart from the machine's luck

const aim = (lit, slots) => slots === 3 && lit?.length === 7 ? best(lit) : choose() * slots | 0;
// In Snakes and Ladders a coin lands on the light more often if it goes in at the right part of the light's seven second swing: about 1 in 10, not 1 in 15.
const GOOD = [[0, 2.1], [.7, 3.5]], timed = (slot, time) => time % 7 >= GOOD[slot][0] && time % 7 < GOOD[slot][1];
// every: seconds between coins. care: how often they pick the best slot rather than any. waits: they watch each coin down first.
const PLAYERS = {
  masher: { every: .13, care: 0, one: true }, tapper: { every: .4, care: 0 }, casual: { every: .9, care: .5 }, careful: { every: .4, care: 1, waits: true },
};
const p = PLAYERS[player], swaps = Object.entries(JSON.parse(changes));
const m = await openMachine({ script, random, edit: s => swaps.reduce((t, [a, b]) => t.replace(a, b), s) });
const slots = script.includes('piggies') ? 3 : 2, s = () => m.tf.state;
const got = { jackpots: 0, pile: 0 }; let next = 0, topUps = 0, before = 0, wins = 0, toys = m.tf.toys?.size, side = 0;
const badgesAt = [];
while (m.now < +seconds) {
  if (m.now >= next && !m.tf.party) {
    if (slots === 2 && p.waits && ![0, 1].some(k => timed(k, m.tf.world.time))) { m.tick(); continue; }
    if (!s().pot) { s().pot += 50; topUps++; }
    if (p.one && choose() < .01) side = choose() * slots | 0;
    m.tf.insert(p.one ? side : choose() < p.care ? (slots === 2 ? +!timed(0, m.tf.world.time) : aim(s().lit, slots)) : choose() * slots | 0);
    next = m.now + p.every * (.7 + choose() * .6) + (p.waits && slots === 3 ? 2.1 : 0);
  }
  const had = m.tf.toys?.size, coins = m.tf.world.count;
  if (!m.tick()) { console.error('the machine stopped'); break; }
  const now = m.tickets(), won = now - before; before = now;
  if (won) { const k = s().jackpots > wins ? 'jackpots' : m.tf.toys?.size < had ? 'pile' : slots === 3 ? 'letters' : 'squares'; got[k] = (got[k] ?? 0) + won; };
  wins = s().jackpots;
  while (badgesAt.length < (s().badges?.length ?? 0)) badgesAt.push(s().dropped);
}
const n = s().dropped, per = x => +(x / n * 100).toFixed(1);
console.log(JSON.stringify({ player, seed: +seed, seconds: Math.round(m.now), coins: n, per100: per(m.tickets()), from: Object.fromEntries(Object.entries(got).map(([k, v]) => [k, per(v)])), wins, pot: s().pot, topUps, inside: m.tf.world.count, badgesAt, rolls: s().rolls, waiting: s().waiting, square: s().square }));
