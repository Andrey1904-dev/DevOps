#!/bin/sh
set -eu
cd /workspace
log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >> shift.log; }
log 'INFO job=export event=start'
if ! cat source.txt > /dev/null 2>&1; then
  log 'ERROR job=export reason=source_unreadable path=source.txt'
  exit 3
fi
cp source.txt delivery.txt
log 'INFO job=export event=delivered'
