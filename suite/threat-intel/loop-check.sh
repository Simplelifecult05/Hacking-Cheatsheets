#!/usr/bin/env bash
# Blackbeard threat-intel daily watch (REPORT ONLY).
# Fetches CISA KEV + NVD critical and prints advisories not yet in the catalog AND
# not already reported. Writes NOTHING to the repo. Empty output = quiet tick.
# The cursor of already-reported IDs lives in $ROOM_LOOP_STATE (persists across runs).
set -u
PY="C:/Users/izzil/AppData/Local/Programs/Python/Python312/python.exe"
[ -x "$PY" ] || PY="python"
REPO="C:/Users/izzil/code/Hacking-Cheatsheets/suite/threat-intel"
STATE_DIR="${ROOM_LOOP_STATE:-${TEMP:-/tmp}}"
STATE="$STATE_DIR/bb-ti-reported.txt"

"$PY" "$REPO/refresh.py" --check --state-file "$STATE" \
  --kev-limit 60 --nvd-days 2 --nvd-limit 30 2>/dev/null
