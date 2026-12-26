"""The three visible sides of a box as a graph, numbered as in flow/js/engine.js.

The level is stored as a flat net, W + D across and D + H down: the top at the upper left, the left side below it
and the right side next to that. The upper right corner of the net is empty.
"""
from itertools import permutations

from board import Board


class BoxBoard(Board):
    def __init__(self, width, depth, height):
        w, h = width + depth, depth + height
        super().__init__(w, h, (), [y * w + x for y in range(depth) for x in range(width, w)])
        self.box = [width, depth, height]
        node = {c: v for v, c in enumerate(self.cell)}
        self.folds = []       # edges of the graph that run over the box edge between the top and the right side
        for y in range(depth):
            a, b = node[y * w + width - 1], node[depth * w + w - 1 - y]
            self.folds.append((a, b))
            self.nbr[a].append(b)
            self.nbr[b].append(a)
            self.eid[a, b] = self.eid[b, a] = len(self.edges)
            self.edges.append((a, b))

    def route(self, path):
        steps = {1: 'R', -1: 'L', self.w: 'D', -self.w: 'U'}
        # Over the fold: right off the top, or up off the right side.
        return ''.join('R' if (a, b) in self.folds else 'U' if (b, a) in self.folds
                       else steps[self.cell[b] - self.cell[a]] for a, b in zip(path, path[1:]))

    def side(self, v):
        x, y = self.cell[v] % self.w, self.cell[v] // self.w
        return 'top' if y < self.box[1] else 'left' if x < self.box[0] else 'right'

    def joins(self, paths):
        """The pairs of sides that some line runs between."""
        return {frozenset((self.side(a), self.side(b))) for p in paths for a, b in zip(p, p[1:])
                if self.side(a) != self.side(b)}


def canonical(level):
    """The same for any two boxes that differ only by turning, mirroring or colour order."""
    size = level['box']
    width, depth, _ = size

    def place(c):       # steps from the near corner along each axis, -1 on the axis the side faces
        x, y = c % level['w'], c // level['w']
        if y < depth:
            return width - 1 - x, depth - 1 - y, -1
        return (width - 1 - x, -1, y - depth) if x < width else (-1, x - width, y - depth)
    pairs = [[place(c) for c in pair] for pair in level['p']]
    return min(([size[i] for i in o], sorted(sorted([p[i] for i in o] for p in pair) for pair in pairs))
               for o in permutations(range(3)))
