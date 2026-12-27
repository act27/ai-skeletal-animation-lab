#!/bin/zsh
set -e
cd "${0:A:h:h}"
export ACC_DIR="${1:-shoes}" BIND_SOLE=1 SOLVE_METHODS=full PYTHONDONTWRITEBYTECODE=1 TMPDIR="$PWD/.local/tmp" XDG_CACHE_HOME="$PWD/.cache"
p=.local/py/bin/python
$p tools/plant-space.py
node tools/accad-solve.js
$p tools/accad-review.py "${2:-时空二}"
