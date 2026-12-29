#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p work/native/cache
node desktop/Research/design.js
python3 -B desktop/Research/certificate.py
node desktop/Research/rings.js --vectors
node desktop/Research/restart.js --vectors
xcrun swiftc -parse-as-library -O -whole-module-optimization -swift-version 5 -warnings-as-errors \
    -module-cache-path "$PWD/work/native/cache" desktop/Sources/Timing.swift desktop/Research/Replay.swift -o work/native/contacts
work/native/contacts
