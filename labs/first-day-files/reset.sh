#!/bin/sh
set -eu
variant=garage
if [ -d /workspace/incoming/night ]; then variant=dispatch; fi
# Only isolated ephemeral tmpfs. Never follows learner-created symlinks on the host.
find /workspace -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
cp -R /opt/academy/seed/. /workspace/
chmod -R u+rwX /workspace
mkdir -p /workspace/academy/handoff/active /workspace/academy/handoff/backup /workspace/academy/handoff/archive

case "${ACADEMY_SCENARIO:-}" in
  backup-recovery) /opt/academy/sysadmin-setup.sh ;;
  linux-final-exam)
    cd /workspace
    /opt/academy/exam-setup.sh "$variant" ;;
  process-stall)
    pid=$(pgrep -f '^/bin/sh /opt/academy/nexus-worker.sh$' || true)
    if [ -z "$pid" ]; then /opt/academy/nexus-worker.sh </dev/null >/dev/null 2>&1 & pid=$!; else kill -STOP "$pid"; fi
    while [ "$(ps -o state= -p "$pid")" != T ]; do sleep 0.02; done
    date +%s > /workspace/heartbeat ;;
  log-failure)
    cd /workspace
    cp /opt/academy/order.txt incoming.txt
    printf '%s WARN job=metrics event=retry\n' "$(date -u +%FT%TZ)" > shift.log
    /opt/academy/export-job.sh || [ "$?" = 3 ] ;;
esac
printf "ready\n" > /workspace/.academy-ready
