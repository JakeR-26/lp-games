"""Prove with a SAT solver that every square board has exactly one solution. See README.md.

Shares nothing with gen.c. Each side between two cells is joined or not; dots have one joined side and other
cells two; joined cells share a colour. Stray loops are ruled out as they turn up. The stored solution must
satisfy this, and with it forbidden nothing else may. Lines that touch themselves count as solutions too.
"""
import json, sys
from itertools import combinations
from pathlib import Path
from pysat.solvers import Cadical153

STEP = {"U": (0, -1), "D": (0, 1), "L": (-1, 0), "R": (1, 0)}


def solutions(level):
    """The set of joined sides of up to two solutions."""
    n, k = level["w"], len(level["p"])
    dot = {c: i for i, pair in enumerate(level["p"]) for c in pair}
    colour = lambda c, i: c * k + i + 1
    sides, at = {}, {c: [] for c in range(n * n)}
    for c in range(n * n):
        for o in ([c + 1] if c % n < n - 1 else []) + ([c + n] if c < n * n - n else []):
            sides[c, o] = n * n * k + len(sides) + 1
            at[c].append(sides[c, o]); at[o].append(sides[c, o])
    s = Cadical153()
    for c, v in at.items():
        need = 1 if c in dot else 2
        for some in combinations(v, need + 1): s.add_clause([-e for e in some])
        for some in combinations(v, len(v) - need + 1): s.add_clause(list(some))
        s.add_clause([colour(c, i) for i in range(k)])
        for i, j in combinations(range(k), 2): s.add_clause([-colour(c, i), -colour(c, j)])
        if c in dot: s.add_clause([colour(c, dot[c])])
    for (a, b), e in sides.items():
        for i in range(k):
            s.add_clause([-e, -colour(a, i), colour(b, i)]); s.add_clause([-e, colour(a, i), -colour(b, i)])
    found = []
    while len(found) < 2 and s.solve():
        true = {v for v in s.get_model() if v > 0}
        near = {c: [] for c in at}
        on = {ab for ab, e in sides.items() if e in true}
        for a, b in on: near[a].append(b); near[b].append(a)
        reached = set()
        def follow(c):
            line, stack = {c}, [c]
            while stack:
                for o in near[stack.pop()]:
                    if o not in line: line.add(o); stack.append(o)
            return line
        for c in dot: reached |= follow(c)
        loose, loops = set(at) - reached, 0
        while loose:
            loop = follow(next(iter(loose))); loose -= loop; loops += 1
            s.add_clause([-sides[ab] for ab in on if ab[0] in loop])
        if not loops:
            found.append(on); s.add_clause([-sides[ab] for ab in on])
    s.delete()
    return found


def stored(level):
    n, on = level["w"], set()
    for (a, _), route in zip(level["p"], level["s"]):
        for d in route:
            b = a + STEP[d][0] + n * STEP[d][1]
            on.add((min(a, b), max(a, b))); a = b
    return on


folder = Path(__file__).resolve().parents[3] / "flow/levels"
bad = 0
for name in sys.argv[1:] or [p["id"] for p in json.loads((folder / "packs-a.json").read_text())] + ["daily"]:
    data = json.loads((folder / f"{name}.json").read_text())
    levels = data["levels"] if name == "daily" else data
    wrong = [i + 1 for i, l in enumerate(levels) if solutions(l) != [stored(l)]]
    bad += len(wrong)
    print(f"{name}: {len(levels) - len(wrong)} of {len(levels)} have exactly one solution", *wrong, flush=True)
sys.exit(bad > 0)
