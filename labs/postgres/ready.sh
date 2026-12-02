#!/bin/sh
set -eu
n=0
while [ ! -f /workspace/.academy-ready ]; do n=$((n+1)); [ "$n" -lt 200 ] || exit 2; sleep 0.05; done
pg_isready -q
