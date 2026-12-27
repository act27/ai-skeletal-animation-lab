#!/bin/zsh
set -eu
cd "${0:A:h:h}"
export ACC_DIR="$1" PLANT_PASS="${PLANT_PASS:-anchored}" BIND_SOLE=1 PYTHONDONTWRITEBYTECODE=1 TMPDIR="$PWD/.local/tmp" XDG_CACHE_HOME="$PWD/.cache"
shift
[[ "$PLANT_PASS" = "control" || "$PLANT_PASS" = "anchored" ]] || exit 2
export SOLVE_METHODS="$PLANT_PASS"
.local/py/bin/python tools/plant-space.py "$@"
node tools/accad-solve.js "$@"
node tools/sole-between.js "$ACC_DIR" "$PLANT_PASS" "$@"
