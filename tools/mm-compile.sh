#!/bin/zsh
set -eu
cd "${0:A:h:h}"
export TMPDIR="$PWD/.local/tmp" CLANG_MODULE_CACHE_PATH="$PWD/.cache/clang"
mkdir -p "$TMPDIR" .local/studio/mm "$CLANG_MODULE_CACHE_PATH"
python3 tools/get-motion-matching.py
clang++ -std=c++17 -O2 -I.local/resources/mm/57b7250e tools/match-reference.cpp -o .local/studio/mm/holden
