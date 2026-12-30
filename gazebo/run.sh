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
options=()
while [[ ${1:-} == --tool || ${1:-} == --e5 ]]; do
  if [[ $1 == --e5 && ! -f build/libCrosswind.so ]]; then
    echo 'Run bash build.sh to build the E5 wind plugin.' >&2
    exit 1
  fi
  options+=("$1")
  shift
done
if (( ${#options[@]} )); then
  world="$REMOTE_OUT/preview.sdf"
  python3 preview.py "$scene" "$world" "${options[@]}"
fi
exec gz sim "$@" "$world"
