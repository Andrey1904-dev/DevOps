#!/bin/sh
set -eu
attempt=0
while [ ! -f /workspace/.academy-ready ]; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 100 ] || exit 2
  sleep 0.05
done
