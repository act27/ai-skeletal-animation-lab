#!/bin/zsh
set -eu
cd "${0:A:h:h}"
export ACC_DIR="$2" BIND_SOLE=1 SOLVE_METHODS=full PYTHONDONTWRITEBYTECODE=1 TMPDIR="$PWD/.local/tmp" XDG_CACHE_HOME="$PWD/.cache"
p=.local/py/bin/python
from=$1
shift 2
node tools/dense-takes.js "$from" "$@"
$p tools/plant-fit.py "$@"
$p tools/plant-space.py "$@"
node tools/accad-solve.js "$@"
node tools/sole-between.js "$ACC_DIR" full "$@"
