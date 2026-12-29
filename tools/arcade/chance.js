// Where a coin from each PIGGIES slot comes down, letters 0 to 6, from 3,000 coins a slot. What is missing goes past the letters.
export const CHANCE = [[.316, .105, .233, .112, 0, 0, 0], [.084, .238, .131, .119, .12, .225, .083], [0, 0, 0, .109, .222, .103, .311]];
/** The slot most likely to light a letter and least likely to put one out. */
export function best(lit) {
  const good = CHANCE.map(c => c.reduce((n, p, i) => n + (lit[i] ? -p : p), 0));
  return good.indexOf(Math.max(...good));
}
