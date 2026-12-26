"""Writes packs-c.json and its level files, the cubes and boxes. Same seed, same files. See README.md.

`boxes.py --check` instead proves the finished files again with a different SAT engine.
"""
import json
import os
import random
import sys
from multiprocessing import Pool

from box import BoxBoard, canonical
from maker import Maker
from rating import rate
from solver import Prover

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../flow/levels')
SEED = 26526
SPARE = 3        # finished candidates made for every level kept

# id, name, group, label, levels, boxes as (left side, right side, height)
PACKS = [
    ('cube-3', 'Sugar Cubes', 'Cubes', '3x3x3', 30, [(3, 3, 3)]),
    ('cube-4', 'Gift Boxes', 'Cubes', '4x4x4', 100, [(4, 4, 4)]),
    ('cube-5', 'Toy Blocks', 'Cubes', '5x5x5', 100, [(5, 5, 5)]),
    ('cube-6', 'Puzzle Cubes', 'Cubes', '6x6x6', 100, [(6, 6, 6)]),
    ('cube-7', 'Giant Cubes', 'Cubes', '7x7x7', 60, [(7, 7, 7)]),
    ('box-small', 'Matchboxes', 'Boxes', '3-5', 80, [(4, 3, 3), (3, 4, 5), (5, 3, 3), (3, 3, 5)]),
    ('box-low', 'Shoeboxes', 'Boxes', '3-6', 80, [(5, 5, 3), (6, 4, 3), (4, 6, 4), (6, 6, 3)]),
    ('box-tall', 'Towers', 'Boxes', '3-9', 80, [(3, 3, 7), (4, 3, 8), (4, 4, 7), (4, 4, 9)]),
    ('box-big', 'Packing Crates', 'Boxes', '5-9', 80, [(5, 6, 7), (7, 5, 6), (5, 5, 9), (6, 6, 8)]),
]


def make(board, lines, rng, prover):
    maker = Maker(board, rng)
    hi = rng.randint(*lines)
    if not maker.cover(lines[0], hi, 400 * board.n) or not maker.unique(prover, lines[0], hi, 150):
        return None
    paths = [p[::rng.choice((1, -1))] for p in maker.paths]
    # Lines must run over all three folds, or it is just flat boards side by side.
    if sum(len(p) == 3 for p in paths) > 1 + board.n // 40 or len(board.joins(paths)) < 3:
        return None
    rng.shuffle(paths)
    return rate(board, paths), {'w': board.w, 'h': board.h, 'box': board.box,
                                'p': [[board.cell[p[0]], board.cell[p[-1]]] for p in paths],
                                's': [board.route(p) for p in paths]}


def some(job):
    pid, size, count = job
    rng = random.Random(f'{SEED}/{pid}/{size}')
    board = BoxBoard(*size)
    lines = max(3, round(board.n / 12)), max(4, min(15, round(board.n / 8)))
    found, seen = [], set()
    for _ in range(count * SPARE * 60):
        if len(found) == count * SPARE:
            break
        prover = Prover(board, lines[1])
        got = make(board, lines, rng, prover)
        prover.close()
        if got and str(canonical(got[1])) not in seen:
            seen.add(str(canonical(got[1])))
            found.append(got)
    assert len(found) >= count, (pid, size, len(found))
    found.sort(key=lambda f: (f[0], json.dumps(f[1])))
    last = len(found) - 1       # an even spread from easiest to hardest
    return [found[round(i * last / (count - 1))] for i in range(count)]


def check(pid):
    levels = json.load(open(f'{OUT}/{pid}.json'))
    for i, level in enumerate(levels, 1):
        board = BoxBoard(*level['box'])
        paths = []
        for (cell, last), route in zip(level['p'], level['s']):
            path = [board.cell.index(cell)]
            for d in route:
                path.append(next(q for q in board.nbr[path[-1]] if board.route([path[-1], q]) == d))
            assert board.cell[path[-1]] == last
            paths.append(path)
        assert sorted(v for p in paths for v in p) == list(range(board.n)), 'not a full cover'
        prover = Prover(board, len(paths), 'cadical153')
        assert prover.sat.solve(assumptions=prover.dots(paths)), 'the solver must accept the stored answer'
        assert prover.other(paths) is None, f'{pid} {i} has a second answer'
        prover.close()
    return [str(canonical(level)) for level in levels]


def main():
    with Pool() as pool:
        if '--check' in sys.argv:
            keys = [k for keys in pool.map(check, [p[0] for p in PACKS], 1) for k in keys]
            assert len(set(keys)) == len(keys), 'a level repeats'
            print(len(keys), 'levels, each with exactly one answer, no repeats')
            return
        jobs = [(pid, size, count // len(sizes)) for pid, _, _, _, count, sizes in PACKS for size in sizes]
        done = dict(zip([j[:2] for j in jobs], pool.map(some, jobs, 1)))
    packs = []
    for pid, name, group, label, count, sizes in PACKS:
        chosen = sorted((f for size in sizes for f in done[pid, size]), key=lambda f: (f[0], json.dumps(f[1])))
        with open(f'{OUT}/{pid}.json', 'w') as f:
            json.dump([level for _, level in chosen], f, separators=(',', ':'))
        packs.append({'id': pid, 'name': name, 'group': group, 'size': label, 'count': len(chosen)})
        ks = [len(level['p']) for _, level in chosen]
        print(f'{pid:10}{len(chosen):4}  rating {chosen[0][0]:.0f} to {chosen[-1][0]:.0f}  lines {min(ks)}-{max(ks)}')
    with open(f'{OUT}/packs-c.json', 'w') as f:
        json.dump(packs, f, separators=(',', ':'))
    print(sum(p['count'] for p in packs), 'levels')


if __name__ == '__main__':
    main()
