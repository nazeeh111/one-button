#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p work/native/cache
xcrun swiftc -parse-as-library -swift-version 5 -warnings-as-errors -module-cache-path "$PWD/work/native/cache" \
    desktop/Sources/Types.swift desktop/Sources/Keys.swift desktop/Sources/Aim.swift \
    desktop/Research/Sweeps.swift -o work/native/sweeps
work/native/sweeps "$@"
