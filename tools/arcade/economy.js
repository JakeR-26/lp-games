// How long the prizes last: plays thousands of quick PIGGIES games, spends the tickets, and says how much has been won by when.
//   node tools/arcade/economy.js
// The letters and the jackpot are worked out coin by coin. What the pile gives was measured with play.js.
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { SLOTS, SHELF } = await import('../../pusher/arcade/wardrobe.js');
const { CHANCE, best } = await import('./chance.js');
const PAYS = [2, 1, 1, 1, 1, 1, 2], JACKPOT = 200, GROWS = 3;            // as in pusher/js/piggies.js
const PARTY_S = 8;                                                        // no coins go in while a jackpot is celebrated
// a: coins a second. care: how often they pick the best slot. pile: tickets a coin from bundles and badges.
const PLAYERS = { 'taps as fast as possible': { a: 4.5, care: 0, pile: .15 }, 'taps anywhere': { a: 2.25, care: 0, pile: .34 }, 'easy pace': { a: 1.05, care: .5, pile: .36 }, 'aims every coin': { a: .4, care: 1, pile: .36 } };
const PRICES = [...SHELF, ...Object.values(SLOTS).flat()].map(x => x.tickets).filter(Boolean).sort((x, y) => x - y);

/** Minutes of play at which each thing was bought: always one of the six cheapest left, saved up for. */
function play({ a, care, pile }) {
  const left = [...PRICES], at = [], lit = Array(7).fill(false);
  const want = () => left.splice(Math.random() * Math.min(6, left.length) | 0, 1)[0];
  let jackpot = JACKPOT, have = 0, coins = 0, goal = want();
  while (goal) {
    coins++;
    if (coins % GROWS < 1) jackpot++;
    const slot = Math.random() < care ? best(lit) : Math.random() * 3 | 0;
    let luck = Math.random(), n = 0;
    while (n < 7 && (luck -= CHANCE[slot][n]) >= 0) n++;
    if (n < 7 && (lit[n] = !lit[n])) {
      have += PAYS[n];
      if (lit.every(Boolean)) { have += jackpot; jackpot = JACKPOT; lit.fill(false); coins += Math.round(PARTY_S * a); }
    }
    if (Math.random() < pile / 25) have += 25;
    while (goal && have >= goal) { have -= goal; at.push(coins / a / 60); goal = want(); }
  }
  return at;
}
console.log(`${PRICES.length} things for ${PRICES.reduce((x, y) => x + y)} tickets, from ${PRICES[0]} to ${PRICES.at(-1)}`);
for (const [name, p] of Object.entries(PLAYERS)) {
  const games = Array.from({ length: 20 }, () => play(p)), mean = f => games.reduce((n, g) => n + f(g), 0) / games.length;
  console.log(`${name}: first after ${mean(g => g[0] * 60).toFixed(0)}s; owned after ${[5, 10, 30, 60, 120, 300, 600].map(m => `${m}m ${Math.round(mean(g => g.filter(t => t <= m).length))}`).join(', ')}; longest wait ${mean(g => Math.max(...g.map((t, i) => t - (g[i - 1] ?? 0)))).toFixed(0)}m; everything ${mean(g => g.at(-1) / 60).toFixed(1)}h`);
}

// Snakes and Ladders at an easy pace, with the board's own rules. A roll about every 17.5 coins, and what the pile gives, were measured with play.js.
const { takeTurn, JACKPOT: FIRST } = await import('../../pusher/js/snakes-rules.js');
const a = 1.05, ROLL = 1 / 17.5, PILE = .24, waits = [], owned = [];
let earned = 0, played = 0;
for (let k = 0; k < 20; k++) {
  const left = [...PRICES], at = [], g = { square: 1, jackpot: FIRST, double: false }, want = () => left.splice(Math.random() * Math.min(6, left.length) | 0, 1)[0];
  let have = 0, coins = 0, last = 0, goal = want();
  while (goal) {
    coins++;
    if (Math.random() < ROLL) {
      const t = takeTurn(Object.assign(g, g.choice && { board: g.choice[Math.random() * 2 | 0], choice: null }), 1 + Math.floor(Math.random() * 6)), n = t.won || (t.kind === 'tickets' ? t.n : 0);
      if (t.won) { waits.push((coins - last) / a / 60); last = coins; }
      have += n; earned += n;
    }
    if (Math.random() < PILE / 25) { have += 25; earned += 25; }
    while (goal && have >= goal) { have -= goal; at.push(coins / a / 60); goal = want(); }
  }
  played += coins; owned.push(at);
}
waits.sort((x, y) => x - y);
const mean = f => owned.reduce((n, g) => n + f(g), 0) / owned.length;
console.log(`Snakes and Ladders, easy pace: ${(earned / played * 100).toFixed(0)} tickets per 100 coins; a jackpot every ${(waits.reduce((x, y) => x + y) / waits.length).toFixed(1)}m, nine in ten within ${waits[waits.length * .9 | 0].toFixed(0)}m; owned after ${[5, 10, 30, 60, 120, 300].map(m => `${m}m ${Math.round(mean(g => g.filter(t => t <= m).length))}`).join(', ')}; everything ${mean(g => g.at(-1) / 60).toFixed(1)}h`);
