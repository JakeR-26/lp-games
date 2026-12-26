"""Checks the finished files from scratch: every level has exactly one answer, the stored one, and none repeat.

Uses a fresh solver for each level and a different SAT engine from the generator.
"""
import json
import os
import sys

from board import Board, canonical
from solver import Prover

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../flow/levels')
STEP = {'R': (1, 0), 'L': (-1, 0), 'D': (0, 1), 'U': (0, -1)}


def nodes(board, level):
    """The stored routes as node lists."""
    paths = []
    for (cell, last), route in zip(level['p'], level['s']):
        path = [min(board.nodes[cell])]
        for d in route:
            cell += STEP[d][0] + STEP[d][1] * board.w
            path.append(next(q for q in board.nbr[path[-1]] if board.cell[q] == cell))
        assert cell == last
        paths.append(path)
    assert sorted(v for p in paths for v in p) == list(range(board.n)), 'not a full cover'
    return paths


def main():
    seen, total = set(), 0
    for pack in json.load(open(f'{HERE}/packs-b.json')):
        levels = json.load(open(f"{HERE}/{pack['id']}.json"))
        assert len(levels) == pack['count']
        for i, level in enumerate(levels, 1):
            board = Board(level['w'], level['h'], level.get('b', ()), level.get('x', ()))
            assert board.usable()
            paths = nodes(board, level)
            prover = Prover(board, len(paths), 'cadical153')
            assert prover.sat.solve(assumptions=prover.dots(paths)), 'the solver must accept the stored answer'
            if prover.other(paths) is not None:
                sys.exit(f"{pack['id']} {i} has a second answer")
            prover.close()
            assert canonical(level) not in seen, f"{pack['id']} {i} is a repeat"
            seen.add(canonical(level))
            total += 1
    print(total, 'levels, each with exactly one answer, no repeats')


if __name__ == '__main__':
    main()
