#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
 echo "请先安装 Node.js 22 或更新版本。"
 exit 1
fi
exec node tools/open-motion.js --live
