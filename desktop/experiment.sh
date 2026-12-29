#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p work/native/cache
xcrun swiftc -O -whole-module-optimization -swift-version 5 -module-cache-path "$PWD/work/native/cache" desktop/Sources/AccessPlan.swift desktop/Research/Experiment.swift -o work/native/experiment
work/native/experiment "$@"
