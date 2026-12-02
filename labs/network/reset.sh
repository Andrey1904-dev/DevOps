#!/bin/sh
set -eu
cd /workspace
if [ "${ACADEMY_SCENARIO:-}" = network-dns-tls ] && [ -f .academy-ready ]; then
  rm -f -- dns.txt health.txt
  exit 0
fi
variant=coast
if [ -f .variant ] && [ ! -L .variant ] && [ "$(cat .variant)" = coast ]; then variant=valley; fi
# Stop only our fixed server process, never an arbitrary PID from a request.
pid=$(pgrep -f '^python3 /opt/academy/service.py$' || true)
find /workspace -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
printf '%s\n' "$variant" > .variant
if [ "${ACADEMY_SCENARIO:-}" = network-final-exam ]; then
  printf 'http://127.0.0.1:1/dispatch\n' > client.url
fi
if [ -n "$pid" ]; then kill -TERM "$pid"; /opt/academy/ready.sh; fi
