"""Uniqueness proof by SAT.

One solver is built per board and reused for every dot layout tried on it, by passing the dots as assumptions.
Variables: line[e] (edge is drawn), end[v] (node is a dot), col[v][k]. Every node has one colour; a dot has one drawn
edge, any other node exactly two; a drawn edge joins equal colours. That allows exactly the covers of the board by
joined pairs plus, possibly, stray closed loops. Loops are never legal, so each one met is banned for good.
A bridge lane is a node with only two neighbours, so both lanes of every bridge are always used.
"""
from itertools import combinations
from pysat.solvers import Solver


class Prover:
    def __init__(self, board, colours, name='glucose4'):
        self.b, self.k = board, colours
        n, m = board.n, len(board.edges)
        self.end = [m + 1 + v for v in range(n)]
        self.col = [[m + n + 1 + v * colours + c for c in range(colours)] for v in range(n)]
        self.top = m + n + n * colours
        self.sat = Solver(name=name)
        add = self.sat.add_clause
        for v in range(n):
            es = [board.eid[v, q] + 1 for q in board.nbr[v]]
            e = self.end[v]
            add(es)
            for pair in combinations(es, 2):
                add([-e, -pair[0], -pair[1]])
            for trio in combinations(es, 3):
                add([-x for x in trio])
            for x in es:                      # not a dot: at least two, so any all-but-one group has one
                add([e] + [y for y in es if y != x])
            add(self.col[v])
            for a, b in combinations(self.col[v], 2):
                add([-a, -b])
        for i, (a, b) in enumerate(board.edges):
            for c in range(colours):
                add([-(i + 1), -self.col[a][c], self.col[b][c]])
                add([-(i + 1), self.col[a][c], -self.col[b][c]])

    def close(self):
        self.sat.delete()

    def dots(self, paths):
        ends = {}
        for c, p in enumerate(paths):
            ends[p[0]] = ends[p[-1]] = c
        out = [self.col[v][c] for v, c in ends.items()]
        out += [self.end[v] if v in ends else -self.end[v] for v in range(self.b.n)]
        return out

    def _loops(self, drawn):
        nbr = [[] for _ in range(self.b.n)]
        for i in drawn:
            a, b = self.b.edges[i]
            nbr[a].append((b, i))
            nbr[b].append((a, i))
        seen = set()

        def trace(v):
            used, todo = set(), [v]
            seen.add(v)
            while todo:
                for q, i in nbr[todo.pop()]:
                    used.add(i)
                    if q not in seen:
                        seen.add(q)
                        todo.append(q)
            return used
        for v in range(self.b.n):
            if v not in seen and len(nbr[v]) == 1:
                trace(v)
        return [trace(v) for v in range(self.b.n) if v not in seen]

    def other(self, paths):
        """Drawn edges of a solution different from `paths` for the same dots, or None if there is none."""
        mine = [self.b.eid[a, b] for p in paths for a, b in zip(p, p[1:])]
        # All solutions have equally many edges, so a different one must leave out one of ours.
        self.top += 1
        self.sat.add_clause([-self.top] + [-(i + 1) for i in mine])
        ask = [self.top] + self.dots(paths)
        while self.sat.solve(assumptions=ask):
            model = self.sat.get_model()
            drawn = [i for i in range(len(self.b.edges)) if model[i] > 0]
            loops = self._loops(drawn)
            if not loops:
                break
            for loop in loops:
                self.sat.add_clause([-(i + 1) for i in loop])
        else:
            drawn = None
        self.sat.add_clause([-self.top])
        return None if drawn is None else (set(mine), set(drawn))
