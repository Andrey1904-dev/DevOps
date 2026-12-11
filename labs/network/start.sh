#!/bin/sh
set -eu
/opt/academy/reset.sh
if [ "${ACADEMY_SCENARIO:-}" = network-dns-tls ]; then exec /opt/academy/secure-start.sh; fi
# PID 1 reaps its child and restarts the server after a deliberate lab reset.
while :; do
  if [ "${ACADEMY_SCENARIO:-}" = site-recovery ] && [ "$(cat /workspace/service.conf 2>/dev/null || true)" != 'mode=run' ]; then
    sleep 0.2
    continue
  fi
  NETWORK_VARIANT="$(cat /workspace/.variant)" python3 /opt/academy/service.py &
  service=$!
  wait "$service" || true
  sleep 0.2
done
