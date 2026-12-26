"""Boards as graphs. A normal cell is one node; a bridge is two nodes (its across lane and its up/down lane)."""


class Board:
    def __init__(self, w, h, bridges=(), holes=()):
        self.w, self.h = w, h
        self.bridges, self.holes = sorted(bridges), sorted(holes)
        bset, xset = set(bridges), set(holes)
        self.cell = []            # node -> cell
        across, down = {}, {}     # cell -> node, for each direction of travel
        for c in range(w * h):
            if c in xset:
                continue
            across[c] = down[c] = len(self.cell)
            self.cell.append(c)
            if c in bset:
                down[c] = len(self.cell)
                self.cell.append(c)
        self.n = len(self.cell)
        self.lane = [self.cell[v] in bset for v in range(self.n)]
        self.nodes = {c: {across[c], down[c]} for c in across}
        self.edges = []
        for c in across:
            if c % w < w - 1 and c + 1 in across:
                self.edges.append((across[c], across[c + 1]))
            if c + w in down:
                self.edges.append((down[c], down[c + w]))
        self.nbr = [[] for _ in range(self.n)]
        self.eid = {}
        for i, (a, b) in enumerate(self.edges):
            self.nbr[a].append(b)
            self.nbr[b].append(a)
            self.eid[a, b] = self.eid[b, a] = i
        # 2x2 blocks touching a bridge need their own check; elsewhere "no self-touching" already rules them out.
        self.blocks = []
        for c in across:
            if c % w < w - 1:
                sq = (c, c + 1, c + w, c + w + 1)
                if all(q in across for q in sq) and any(q in bset for q in sq):
                    self.blocks.append([tuple(self.nodes[q]) for q in sq])

    def usable(self):
        """Every bridge has a cell on all four sides, and the board is in one piece."""
        if any(len(self.nbr[v]) != 2 for v in range(self.n) if self.lane[v]):
            return False
        seen, todo = {0}, [0]
        while todo:
            for q in self.nbr[todo.pop()]:
                for t in self.nodes[self.cell[q]]:
                    if t not in seen:
                        seen.add(t)
                        todo.append(t)
        return len(seen) == self.n

    def route(self, path):
        out = ''
        for a, b in zip(path, path[1:]):
            out += {1: 'R', -1: 'L', self.w: 'D', -self.w: 'U'}[self.cell[b] - self.cell[a]]
        return out


def _symmetries(w, h):
    for flip in (0, 1):
        for turn in range(4):
            def at(c, flip=flip, turn=turn):
                x, y, ww, hh = c % w, c // w, w, h
                if flip:
                    x = ww - 1 - x
                for _ in range(turn):
                    x, y, ww, hh = hh - 1 - y, x, hh, ww
                return y * ww + x
            yield (h, w) if turn % 2 else (w, h), at


def canonical(level):
    """The same for any two levels that differ only by rotation, mirror image or colour order."""
    return min(
        (size, tuple(sorted(map(at, level.get('b', ())))), tuple(sorted(map(at, level.get('x', ())))),
         tuple(sorted(tuple(sorted(map(at, pair))) for pair in level['p'])))
        for size, at in _symmetries(level['w'], level['h']))
