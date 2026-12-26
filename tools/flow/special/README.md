# Bridge, shape and tall levels

Makes `flow/levels/packs-b.json` and the level files it lists.

    python3 -m venv /tmp/venv && /tmp/venv/bin/pip install python-sat
    /tmp/venv/bin/python generate.py    # about 3 minutes, one process, same files every time
    /tmp/venv/bin/python verify.py      # proves every finished level again with a different SAT engine

- `board.py`: board as a graph (a bridge is two nodes), plus the rotation, mirror and colour-order check for repeats
- `maker.py`: random full cover, then re-cut where a second answer differs until there is none
- `solver.py`: the proof. Asks for any answer other than ours; stray loops are banned as they turn up
- `rating.py`: difficulty, from how far simple reasoning gets. Packs are sorted by it
- `shapes.py`: the drawings. Add one and it joins its theme's pack
- `generate.py`: pack list, sizes and seed

Good-looking lines only: at least 3 cells, never touching themselves (crossing at a bridge is fine), no 2x2 of one colour.
