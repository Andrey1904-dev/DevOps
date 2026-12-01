#!/bin/sh
set -eu
kill -STOP "$$"
while :; do
  date +%s > /workspace/heartbeat
  sleep 1
done
