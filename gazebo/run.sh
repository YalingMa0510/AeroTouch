#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
root=$PWD
task=${1:-bulb}
level=${2:-L1}
case "$task" in bulb|valve|insert|wipe|write) ;; *) echo "Choose bulb, valve, insert, wipe or write." >&2; exit 2;; esac
case "$level" in L1|L2|L3) ;; *) echo "Choose L1, L2 or L3." >&2; exit 2;; esac
if [[ $# -gt 0 ]]; then shift; fi
if [[ $# -gt 0 ]]; then shift; fi
for lib in Remote Pad Paper; do
  [[ -f build/lib$lib.so ]] || { echo 'Run bash build.sh first.' >&2; exit 1; }
done
scene="$root/scenes/$task/$level"
export GZ_SIM_RESOURCE_PATH="$scene${GZ_SIM_RESOURCE_PATH:+:$GZ_SIM_RESOURCE_PATH}"
export GZ_SIM_SYSTEM_PLUGIN_PATH="$root/build${GZ_SIM_SYSTEM_PLUGIN_PATH:+:$GZ_SIM_SYSTEM_PLUGIN_PATH}"
export REMOTE_JOB="$task"
mkdir -p "$root/runs"
REMOTE_OUT=$(mktemp -d "$root/runs/$task-$level-XXXXXXXX")
export REMOTE_OUT
echo "Logs: $REMOTE_OUT"
world="$scene/world.sdf"
if [[ ${1:-} == --tool ]]; then
  shift
  python3 - "$world" "$scene/tool.sdf" "$REMOTE_OUT/preview.sdf" <<'PY'
import sys, xml.etree.ElementTree as ET
scene = ET.parse(sys.argv[1])
scene.find('world').append(ET.parse(sys.argv[2]).find('model'))
scene.write(sys.argv[3], encoding='utf-8')
PY
  world="$REMOTE_OUT/preview.sdf"
fi
exec gz sim "$@" "$world"
