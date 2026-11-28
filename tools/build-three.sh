#!/bin/sh
# Rebuilds vendor/three.module.min.js as a tree-shaken subset of three.js.
# Only needed when the app starts using a new THREE.* symbol (add it to three-entry.js).
# The site itself has no build step: the output is committed.
set -e
cd "$(dirname "$0")/.."
VERSION=0.170.0
TMP=$(mktemp -d)
(cd "$TMP" && npm init -y >/dev/null && npm i "three@$VERSION" esbuild >/dev/null 2>&1)
cp tools/three-entry.js "$TMP/entry.js"
"$TMP/node_modules/.bin/esbuild" "$TMP/entry.js" --bundle --minify --format=esm \
  --legal-comments=none \
  --banner:js='/** @license three.js r170, Copyright 2010-2024 Three.js Authors, SPDX-License-Identifier: MIT. Tree-shaken subset, see tools/build-three.sh */' \
  --outfile=vendor/three.module.min.js
rm -rf "$TMP"
ls -l vendor/three.module.min.js
