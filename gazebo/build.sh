#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
pkg-config --exists gz-sim8 gz-plugin2-register || { echo 'Install Gazebo Harmonic development headers (gz-sim8 and gz-plugin2-register).' >&2; exit 1; }
for name in Remote Pad Paper Crosswind; do
  src=$name
  if [[ $name == Paper ]]; then src=Tool; fi
  g++ -std=c++17 -O2 -fPIC -shared "plugins/$src.cpp" -o "build/lib$name.so" \
      $(pkg-config --cflags --libs gz-sim8 gz-plugin2-register) -Wl,-z,defs
done
