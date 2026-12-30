#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out="$PWD/work/native"
cache="$out/cache"
target="$out/One Button.app"
case "${1:-}" in
    --universal) archs="arm64 x86_64"; optimization=-O;;
    "") archs=$(uname -m); optimization=-Onone;;
    *) echo "Usage: desktop/build.sh [--universal]" >&2; exit 2;;
esac
mkdir -p "$cache" "$target/Contents/MacOS" "$target/Contents/Resources" "$out/OneButton.iconset"
resources="$target/Contents/Resources"
plutil -lint desktop/Info.plist
cp desktop/Info.plist "$target/Contents/"
xcrun swiftc -module-cache-path "$cache" desktop/Build/Icon.swift -o "$out/icon"
"$out/icon" "$out/OneButton.iconset" "$resources/OneButton.icns"
cp models/portable.json "$resources/models.json"
cp desktop/Web/rings.json "$resources/rings.json"
cp desktop/Web/rewrite.js "$resources/rewrite.js"
cp docs/index.html "$resources/studio.html"
cp docs/eleven.html docs/workshop.html docs/rewrite.html LICENSE CREDITS.md "$resources/"
set --
for arch in $archs; do
    echo "Compiling for $arch"
    xcrun swiftc -parse-as-library "$optimization" -j 3 -swift-version 5 -warnings-as-errors \
        -module-cache-path "$cache" -target "$arch-apple-macosx14.0" desktop/Sources/*.swift desktop/Mac/*.swift -o "$out/onebutton-$arch"
    set -- "$@" "$out/onebutton-$arch"
done
executable="$target/Contents/MacOS/OneButton"
if [ "$#" -eq 1 ]; then cp "$1" "$executable"; else lipo -create "$@" -output "$executable"; fi
lipo -archs "$executable"
python3 -B desktop/bundle.py
echo "$target"
