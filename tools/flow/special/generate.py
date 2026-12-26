"""Writes packs-b.json and its level files. Same seed, same files. See README.md."""
import json
import os
import random
import sys
from collections import Counter

from board import Board, canonical
from maker import Maker
from rating import rate
from shapes import SHAPES, holes
from solver import Prover

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../flow/levels')
SEED = 26526
SPARE = 4        # finished candidates made for every level kept

# id, name, side, levels, (fewest, most) bridges, (fewest, most) lines
BRIDGES = [
    ('bridge-6', 'First Bridges', 6, 75, (1, 2), (4, 6)),
    ('bridge-7', 'Stepping Stones', 7, 75, (1, 3), (5, 7)),
    ('bridge-8', 'Crossroads', 8, 75, (2, 4), (5, 8)),
    ('bridge-9', 'Over and Under', 9, 75, (2, 5), (6, 9)),
    ('bridge-10', 'Busy Junctions', 10, 75, (3, 6), (7, 10)),
    ('bridge-11', 'Grand Crossing', 11, 75, (3, 6), (8, 12)),
]
SHAPED = [
    ('shape-small', 'Little Shapes', 64, 'small'),
    ('shape-home', 'Around the House', 64, 'home'),
    ('shape-animal', 'Animal Friends', 64, 'animal'),
    ('shape-letter', 'Letter Blocks', 70, 'letter'),
    ('shape-big', 'Big Pictures', 80, 'big'),
]
TALL = [
    ('tall-small', 'Tall Boards', 64, [(5, 7), (5, 8), (6, 8), (6, 9)]),
    ('tall-big', 'Skyscrapers', 72, [(7, 9), (7, 10), (8, 10), (8, 11), (9, 11), (9, 12)]),
]


def place_bridges(side, count, rng):
    """Inside the edge, and never touching one another, so every crossing is easy to read."""
    while True:
        spots = rng.sample([y * side + x for y in range(1, side - 1) for x in range(1, side - 1)], count)
        if all(max(abs(a % side - b % side), abs(a // side - b // side)) > 1
               for i, a in enumerate(spots) for b in spots[:i]):
            return spots


def lines_for(board, rng):
    """(fewest, most) lines that suit a board. Outlines with stepped slopes need more than their area suggests."""
    fewest = max(3, round(board.n / 9.5))
    while not any(Maker(board, rng).cover(3, fewest, 400 * board.n) for _ in range(3)):
        fewest += 1
        if fewest > max(5, board.n / 4.5):
            sys.exit('This outline needs too many lines:\n' + repr((board.w, board.h, board.holes)))
    return fewest, max(fewest + 1, min(14, round(board.n / 6.5)))


def make(board, lines, target, rng, prover):
    """One finished level with its rating, or None if this start led nowhere."""
    lo, hi = lines[0], target
    maker = Maker(board, rng)
    if not maker.cover(lo, hi, 400 * board.n) or not maker.unique(prover, lo, hi, 150):
        return None
    paths = maker.paths
    if sum(len(p) == 3 for p in paths) > 1 + board.n // 60:
        return None
    crossed = [{maker.of[v] for v in board.nodes[c]} for c in board.bridges]
    if sum(len(s) == 1 for s in crossed) > 1:      # a line crossing itself is a treat, not the norm
        return None
    paths = [p[::rng.choice((1, -1))] for p in paths]
    rng.shuffle(paths)
    level = {'w': board.w, 'h': board.h, 'p': [[board.cell[p[0]], board.cell[p[-1]]] for p in paths]}
    if board.bridges:
        level['b'] = board.bridges
    if board.holes:
        level['x'] = board.holes
    level['s'] = [board.route(p) for p in paths]
    return rate(board, paths), level


def collect(count, boards, rng, seen):
    """`boards(i)` gives (board, lines) for the i-th attempt. The most lines allowed varies from attempt to attempt."""
    found, i = [], 0
    while len(found) < count * SPARE and (i < count * SPARE * 10 or len(found) < count):
        board, lines = boards(i)
        assert board.usable()
        prover = Prover(board, lines[1])
        got = make(board, lines, rng.randint(*lines), rng, prover)
        prover.close()
        i += 1
        if got and canonical(got[1]) not in seen:
            seen.add(canonical(got[1]))
            found.append(got)
        if i > count * SPARE * 100:
            sys.exit('This pack asks for more than the boards can give.')
    return found


def spread(found, count):
    """An even spread from easiest to hardest."""
    found.sort(key=lambda f: (f[0], json.dumps(f[1])))
    last = len(found) - 1
    return [found[round(i * last / (count - 1))] for i in range(count)]


def teaches(level):
    """Its only bridge carries a dead straight line and a different second line."""
    b, w = level['b'][0], level['w']
    straight = crossing = 0
    for (cell, _), route in zip(level['p'], level['s']):
        cells = [cell]
        for d in route:
            cells.append(cells[-1] + {'R': 1, 'L': -1, 'D': w, 'U': -w}[d])
        crossing += b in cells
        straight += b in cells and len(set(route)) == 1
    return crossing == 2 and straight >= 1


def main():
    packs, seen = [], set()

    def save(pid, name, group, size, chosen):
        with open(f'{OUT}/{pid}.json', 'w') as f:
            json.dump([lv for _, lv in chosen], f, separators=(',', ':'))
        packs.append({'id': pid, 'name': name, 'group': group, 'size': size, 'count': len(chosen)})
        ks = Counter(len(lv['p']) for _, lv in chosen)
        print(f"{pid:13}{len(chosen):4}  rating {chosen[0][0]:.0f} to {chosen[-1][0]:.0f}  lines {dict(sorted(ks.items()))}",
              flush=True)

    for pid, name, side, count, (b0, b1), lines in BRIDGES:
        rng = random.Random(f'{SEED}/{pid}')
        found = collect(count, lambda i: (
            Board(side, side, place_bridges(side, b0 + i % (b1 - b0 + 1), rng)), lines), rng, seen)
        chosen = spread(found, count)
        if not packs:      # the very first bridge explains itself
            middle = Board(side, side, [2 * side + 2])
            easy = [f for f in collect(count, lambda i: (middle, lines), rng, seen) if teaches(f[1])]
            first = min(easy, key=lambda f: (f[0], json.dumps(f[1])))
            chosen = [first] + [f for f in chosen if f is not first][:count - 1]
        save(pid, name, 'Bridges', side, chosen)

    def by_board(pid, name, count, specs):
        """The same number of levels from every board, then all sorted together."""
        rng = random.Random(f'{SEED}/{pid}')
        chosen = []
        for n, (w, h, gone) in enumerate(specs):
            board = Board(w, h, (), gone)
            lines = lines_for(board, rng)
            share = count // len(specs) + (n < count % len(specs))
            chosen += spread(collect(share, lambda i: (board, lines), rng, seen), share)
        chosen.sort(key=lambda f: (f[0], json.dumps(f[1])))
        longest = [max(w, h) for w, h, _ in specs]
        save(pid, name, 'Shapes', '-'.join(map(str, sorted({min(longest), max(longest)}))), chosen)

    for pid, name, count, theme in SHAPED:
        by_board(pid, name, count, [holes(a) for a in SHAPES[theme]])
    for pid, name, count, sizes in TALL:
        by_board(pid, name, count, [(w, h, []) for w, h in sizes])

    with open(f'{OUT}/packs-b.json', 'w') as f:
        json.dump(packs, f, separators=(',', ':'))
    print(sum(p['count'] for p in packs), 'levels')


if __name__ == '__main__':
    main()
