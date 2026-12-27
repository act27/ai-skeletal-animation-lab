#!/bin/zsh
# 已运行本机取样和 tools/studio-probe.sh 后，原生 Blender 双机位渲染。指定同一标签可断点续拍。
set -e
cd "${0:A:h:h}"
tag="${1:-入棚一}"
for a in Snow Rain;do
 tools/studio-run.sh "$a" pose sequence "$tag" "${2:-43,88}" m_walk_neutral,m_run_neutral,m_run_fast_01 all fit > ".local/studio/$tag-$a.log" 2>&1 &
done
wait
