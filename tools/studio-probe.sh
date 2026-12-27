#!/bin/zsh
set -e
cd "${0:A:h:h}"
function solve_studio_pass() {
 local k a
 k=$1
 for a in Snow Rain; do
  tools/studio-run.sh $a pose sequence $k 43 m_walk_neutral,m_run_neutral,m_run_fast_01 all probe ${@:2} > .local/studio/$k-$a.log 2>&1 &
 done
 wait
 .local/py/bin/python tools/studio-remeasure.py $k
}
solve_studio_pass "$1"
.local/py/bin/python tools/studio-fit.py "$1"
solve_studio_pass "$2" fit
