// Goods sorting rules. No DOM here: the page, the level generator and the tests all use this file.
//
// Level: { t: seconds, cols, rows, shelves: [{ x, y, w: 3|1, lock?: n, layers: [[item|null, ...w], ...] }] }
//   layers[0] is the front. Only the front layer can be touched. Items are string ids.
//   w:3 is a normal shelf. w:1 is a dispenser: a queue you can take from but never put into.
//   lock:n keeps a shelf shut until n sets have been matched anywhere on the board.
// Position: { shelf, slot } and always means the front layer.

export function createGame(level) {
  return {
    shelves: level.shelves.map(s => ({ w: s.w, lock: s.lock || 0, layers: s.layers.map(l => [...l]) })),
    matches: 0, moves: 0, history: [],
  };
}

const front = s => s.layers[0];
export const itemAt = (g, p) => g.shelves[p.shelf]?.layers[0]?.[p.slot] ?? null;
export const isLocked = (g, i) => g.shelves[i].lock > 0;
export const remaining = g => g.shelves.reduce((n, s) => n + s.layers.flat().filter(Boolean).length, 0);
export const isWon = g => remaining(g) === 0;

export function canTake(g, p) {
  return !!g.shelves[p.shelf] && !isLocked(g, p.shelf) && itemAt(g, p) !== null;
}
export function canPut(g, p) {
  const s = g.shelves[p.shelf];
  return !!s && s.w === 3 && s.lock === 0 && p.slot >= 0 && p.slot < 3 && front(s)[p.slot] === null;
}
export const canMove = (g, from, to) => canTake(g, from) && canPut(g, to);

/** True when no item can be moved anywhere at all. */
export function isStuck(g) {
  if (isWon(g)) return false;
  const room = g.shelves.some(s => s.w === 3 && s.lock === 0 && front(s).includes(null));
  const items = g.shelves.some(s => s.lock === 0 && front(s).some(Boolean));
  return !(room && items);
}

const snapshot = g => JSON.stringify({ shelves: g.shelves, matches: g.matches });

// Every set that leaves the board counts towards the locks, however it was cleared.
function countSet(g, events) {
  g.matches++;
  g.shelves.forEach((s, shelf) => {
    if (s.lock > 0) {
      s.lock--;
      events.push(s.lock ? { type: 'lock', shelf, left: s.lock } : { type: 'unlock', shelf });
    }
  });
}

// Clear matched sets, bring hidden layers forward and open locks until nothing changes.
function settle(g, events) {
  for (let again = true; again;) {
    again = false;
    g.shelves.forEach((s, i) => {
      if (s.lock > 0) return;
      const f = front(s);
      if (s.w === 3 && f[0] !== null && f[0] === f[1] && f[1] === f[2]) {
        events.push({ type: 'match', shelf: i, item: f[0] });
        s.layers[0] = [null, null, null];
        countSet(g, events);
        again = true;
      }
      if (s.layers.length > 1 && front(s).every(v => v === null)) {
        s.layers.shift();
        events.push({ type: 'reveal', shelf: i });
        again = true;
      }
    });
  }
  if (isWon(g)) events.push({ type: 'win' });
  else if (isStuck(g)) events.push({ type: 'stuck' });
  return events;
}

/** Move an item. Returns the list of things that happened, in order, or null if not allowed.
 *  Events: move{from,to,item} match{shelf,item} reveal{shelf} lock{shelf,left} unlock{shelf} win stuck */
export function move(g, from, to) {
  if (!canMove(g, from, to)) return null;
  g.history.push(snapshot(g));
  const item = itemAt(g, from);
  front(g.shelves[from.shelf])[from.slot] = null;
  front(g.shelves[to.shelf])[to.slot] = item;
  g.moves++;
  return settle(g, [{ type: 'move', from: { ...from }, to: { ...to }, item }]);
}

/** Step back one move or booster. Returns false when there is nothing to undo. */
export function undo(g) {
  const prev = g.history.pop();
  if (!prev) return false;
  Object.assign(g, JSON.parse(prev));
  return true;
}

/** Remove one full set of `item`, nearest the front first, even from locked shelves.
 *  Returns events, starting with { type:'remove', item, at:[{shelf,layer,slot}] }, or null. */
export function removeSet(g, item) {
  const at = [];
  g.shelves.forEach((s, shelf) => s.layers.forEach((l, layer) => l.forEach((v, slot) => {
    if (v === item) at.push({ shelf, layer, slot, cost: layer + (s.lock ? 100 : 0) });
  })));
  if (at.length < 3) return null;
  g.history.push(snapshot(g));
  const chosen = at.sort((a, b) => a.cost - b.cost).slice(0, 3).map(({ cost, ...p }) => p);
  for (const p of chosen) g.shelves[p.shelf].layers[p.layer][p.slot] = null;
  // Drop hidden layers that this emptied, so a shelf never reveals a blank layer.
  for (const s of g.shelves) s.layers = s.layers.filter((l, i) => i === 0 || l.some(Boolean));
  const events = [{ type: 'remove', item, at: chosen }];
  countSet(g, events);
  return settle(g, events);
}

/** Mix up every remaining item, keeping which positions are filled. rnd: () => [0,1). */
export function shuffle(g, rnd = Math.random) {
  const spots = [];
  g.shelves.forEach(s => s.layers.forEach(l => l.forEach((v, i) => { if (v !== null) spots.push([l, i, v]); })));
  if (spots.length < 2) return null;
  g.history.push(snapshot(g));
  const bag = spots.map(s => s[2]);
  for (let tries = 0; tries < 50; tries++) {
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    spots.forEach(([l, i], k) => { l[i] = bag[k]; });
    const readyMade = g.shelves.some(s => s.w === 3 && s.layers.some(l => l[0] !== null && l[0] === l[1] && l[1] === l[2]));
    if (!readyMade) break;
  }
  return settle(g, [{ type: 'shuffle' }]);
}
