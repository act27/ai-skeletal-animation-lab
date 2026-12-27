#!/bin/zsh
set -eu
cd "${0:A:h:h}"
for group in dense dense2; do
  sourceGroup=shoes
  if [[ "$group" = "dense2" ]]; then sourceGroup=check2; fi
  for method in control anchored; do
   PLANT_PASS="$method" tools/anchor-pass.sh "$group"
   node tools/playback-score.js "$sourceGroup" "$group" "$method"
  done
done
