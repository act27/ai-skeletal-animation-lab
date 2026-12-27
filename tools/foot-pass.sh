#!/bin/zsh
set -e
cd "${0:A:h:h}"
export ACC_DIR="${1:-shoes}" BIND_SOLE="${2:-1}" PYTHONDONTWRITEBYTECODE=1 TMPDIR="$PWD/.local/tmp" XDG_CACHE_HOME="$PWD/.cache" MPLCONFIGDIR="$PWD/.local/mpl"
p=.local/py/bin/python
if (( $# > 2 )); then
 node tools/accad-bake.js "${@:3}"
else
 node tools/accad-bake.js
fi
node tools/accad-landmarks.js
$p tools/gait-evidence.py
$p tools/plant-fit.py
node tools/accad-solve.js
$p tools/accad-review.py "$ACC_DIR"
