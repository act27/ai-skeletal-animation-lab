#!/bin/zsh
set -eu
cd "${0:A:h:h}"
tools/foot-pass.sh moving 1 m-A1-A m-B10-A m-B11-A m-B12-A m-B13-A m-B14-A m-B15-A m-B16-A m-B22-A m-B23-A m-C12-A m-C13-A m-C14-A m-C15-A m-C16-A m-C17-A m-C24-A m-C25-A m-B24-A m-B25-A m-C26-A m-C27-A m-B6-A m-B4-A m-B5-A m-B7-A m-B8-A m-C06-A m-C07-A m-C08-A m-C09-A m-C10-A
tools/dense-pass.sh moving dense3
