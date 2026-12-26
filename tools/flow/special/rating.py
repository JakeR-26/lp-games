"""How hard a level is for a person: how far simple reasoning gets.

Round 0 is what follows directly from the dots. In each later round, an edge is settled if assuming the opposite
runs straight into a contradiction. Edges settled late cost more; edges never settled this way cost most.
"""
from itertools import groupby

from solver import Prover


def rate(board, paths):
    prover = Prover(board, len(paths), 'minisat22')
    known = prover.dots(paths)
    m = len(board.edges)
    follow = prover.sat.propagate
    open_edges = set(range(1, m + 1)) - {abs(x) for x in follow(known)[1]}
    # Bends only separate levels that are otherwise equally easy.
    cost, rounds = sum(len(list(groupby(board.route(p)))) - 1 for p in paths) / 10, 0
    while open_edges:
        rounds += 1
        learnt = []
        for e in sorted(open_edges):
            if not follow(known + [e])[0]:
                learnt.append(-e)
            elif not follow(known + [-e])[0]:
                learnt.append(e)
        if not learnt:
            break
        known += learnt
        left = open_edges - {abs(x) for x in follow(known)[1]} - {abs(x) for x in learnt}
        cost += rounds * (len(open_edges) - len(left))
        open_edges = left
    prover.close()
    return cost + (rounds + 3) * len(open_edges)
