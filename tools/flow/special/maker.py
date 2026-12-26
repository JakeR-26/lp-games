"""Finds a full cover of a board by lines that is the only answer for its own dots.

Start from a random cover, ask the prover for a second answer, then re-cut the cover near where the two disagree.
Repeat until there is no second answer. The board state is always a legal, good-looking cover.
"""
import math

SHORTEST = 3


class Maker:
    def __init__(self, board, rng):
        self.b, self.rng = board, rng

    # --- a cover: self.paths, a list of node lists; self.of, node -> its path ---
    def _index(self):
        self.of = {v: i for i, p in enumerate(self.paths) for v in p}

    def _touches(self, a, b):
        """Would joining the last node of a to the first node of b make a line that touches itself?"""
        inb = set(b)
        links = sum(q in inb for v in a for q in self.b.nbr[v])
        return links != 1

    def _faults(self, paths):
        bad = 0
        for p in paths:
            bad += max(0, SHORTEST - len(p)) + self.b.lane[p[0]] + self.b.lane[p[-1]]
            if len(p) == 3 and self.b.lane[p[1]]:     # straight over a bridge and nothing else: too plain
                bad += 1
        return bad

    def _curled(self, line):
        s = set(line)
        return any(all(any(v in s for v in cell) for cell in sq) for sq in self.b.blocks)

    def _move(self, v, q):
        """Re-cut around the edge v-q, where v ends a line. Returns (paths removed, paths added) or None."""
        i, j = self.of[v], self.of[q]
        if i == j:
            return None
        mine, other = self.paths[i], self.paths[j]
        if mine[-1] != v:
            mine = mine[::-1]
        at = other.index(q)
        if len(other) > 1 and self.rng.random() < .5:
            other, at = other[::-1], len(other) - 1 - at
        head, tail = other[:at], other[at:]
        if self._touches(mine, tail):
            return None
        joined = mine + tail
        if self._curled(joined):
            return None
        return (i, j), [joined] + ([head] if head else [])

    def _split(self, v):
        i = self.of[v]
        p = self.paths[i]
        at = p.index(v)
        return ((i,), [p[:at], p[at:]]) if at else None

    def _apply(self, change):
        gone, new = change
        self.paths = [p for i, p in enumerate(self.paths) if i not in gone] + new
        self._index()

    def _gain(self, change):
        gone, new = change
        return self._faults(new) - self._faults([self.paths[i] for i in gone])

    def _propose(self, near=None):
        rng = self.rng
        if near is None or rng.random() < .1:
            v = rng.randrange(self.b.n)
        else:
            v = rng.choice(near)
        p = self.paths[self.of[v]]
        if rng.random() < .12:
            return self._split(v)
        if v != p[0] and v != p[-1]:      # q in the middle of a line: some neighbour must be a line end
            ends = [q for q in self.b.nbr[v] if q in (self.paths[self.of[q]][0], self.paths[self.of[q]][-1])]
            return self._move(rng.choice(ends), v) if ends else None
        return self._move(v, rng.choice(self.b.nbr[v]))

    def cover(self, lo, hi, steps):
        """A random cover with lo..hi lines and no faults."""
        self.paths = [[v] for v in range(self.b.n)]
        self._index()
        bad = self._faults(self.paths)
        for t in range(steps):
            k = len(self.paths)
            if bad == 0 and lo <= k <= hi and t > 6 * self.b.n:
                return True
            ch = self._propose()
            if not ch:
                continue
            gain = self._gain(ch)
            cost = gain + .7 * (max(0, k + len(ch[1]) - len(ch[0]) - hi) - max(0, k - hi)
                                + max(0, lo - k - len(ch[1]) + len(ch[0])) - max(0, lo - k))
            if cost <= 0 or self.rng.random() < math.exp(-cost / .35):
                self._apply(ch)
                bad += gain
        return False

    def unique(self, prover, lo, hi, tries):
        """Refine the cover until the prover finds no second answer. Returns the number of proofs used, or 0."""
        diff = prover.other(self.paths)
        for t in range(1, tries + 1):
            if diff is None:
                return t
            wrong = diff[0] ^ diff[1]
            near = sorted({v for i in wrong for v in self.b.edges[i]})
            before, before_diff = self.paths, diff
            # One to three legal re-cuts, starting where the two answers disagree.
            for _ in range(self.rng.choice((1, 1, 2, 3))):
                for _ in range(300):
                    ch = self._propose(near)
                    if ch and lo <= len(self.paths) + len(ch[1]) - len(ch[0]) <= hi and self._gain(ch) <= 0:
                        self._apply(ch)
                        break
            diff = prover.other(self.paths)
            if diff is not None:
                worse = len(diff[0] ^ diff[1]) - len(wrong)
                if worse > 0 and self.rng.random() > math.exp(-worse / 2.5):
                    self.paths, diff = before, before_diff
                    self._index()
        return 0
