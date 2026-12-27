#!/bin/zsh
# 单独的动作/角色组合，只用第一批生成的参数，不针对这批调整。
set -eu
cd "${0:A:h:h}"
tools/foot-pass.sh check2 1 m-B2-A m-C01-A m-B9-A m-C11-A m-C14-C m-B6-C m-C17-C p-B1-C p-B2-C p-C1-C p-C2-C p-C4-C p-C5-C f-B01-B f-B02-B f-B09-B f-C02-B f-C04-B f-C05-B f-C14-B m-B3-C p-B3-C f-B03-C
tools/space-pass.sh check2 留出原规则
