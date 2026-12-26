# Square boards for Join the Dots

Makes `packs-a.json`, the square packs and `daily.json` in `flow/levels/`. Needs Node and gcc.

    node tools/flow/square/build.mjs [work folder]     # over an hour, nearly all of it sizes 12 to 14; up to three processes

The result depends only on the seeds in the script. Pools of boards are kept in the work folder (default
`/tmp/lp-square`), so a stopped run carries on, and changing the pack list only remakes pools you delete.

- `gen.c` makes boards. It starts from a full set of lines and changes them by small random moves, steering
  towards fewer solutions until there is exactly one. Solutions are counted exactly, by sweeping the board cell
  by cell, and include ones where a line touches itself. Kept boards have no line touching itself (so no 2x2 of
  one colour and no pair of dots side by side), no 2-cell lines, and no board that mostly hugs the edge.
- `build.mjs` drops turned, mirrored and recoloured copies, scores each board (steps a deducing solver has to
  look ahead, guesses, bends, number of colours), and writes each pack from easier to harder.
- `verify.py` proves again, with a SAT solver and no shared code, that every board has exactly one solution:

      python3 -m venv /tmp/satv && /tmp/satv/bin/pip install python-sat
      /tmp/satv/bin/python tools/flow/square/verify.py [pack id ...]
