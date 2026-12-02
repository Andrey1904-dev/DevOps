#!/bin/sh
set -eu
/opt/academy/reset.sh
# PID 1 reaps its child and restarts the server after a deliberate lab reset.
while :; do
  NETWORK_VARIANT="$(cat /workspace/.variant)" python3 /opt/academy/service.py &
  service=$!
  wait "$service" || true
  sleep 0.2
done
