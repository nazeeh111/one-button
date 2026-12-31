#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p work/native/cache
xcrun swiftc -parse-as-library -j 3 -swift-version 5 -warnings-as-errors \
    -module-cache-path "$PWD/work/native/cache" desktop/Sources/*.swift \
    desktop/Mac/Input.swift desktop/Mac/Accessibility.swift desktop/Mac/SystemPort.swift desktop/Mac/Appearance.swift desktop/Mac/MessagePanel.swift \
    desktop/Tests/*.swift -o work/native/test
work/native/test "$@"
