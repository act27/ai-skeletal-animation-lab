#!/bin/zsh
set -e
cd "${0:A:h:h}"
export TMPDIR="$PWD/.local/tmp" XDG_CACHE_HOME="$PWD/.cache" BLENDER_USER_CONFIG="$PWD/.local/blender/config" BLENDER_USER_SCRIPTS="$PWD/.local/blender/scripts" BLENDER_USER_DATAFILES="$PWD/.local/blender/datafiles" PYTHONDONTWRITEBYTECODE=1
mkdir -p "$TMPDIR" "$BLENDER_USER_CONFIG" .local/studio
exec /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python blender/people-eval.py -- "$@"
