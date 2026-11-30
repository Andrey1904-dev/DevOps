#!/bin/sh
set -eu
# Only isolated ephemeral tmpfs. Never follows learner-created symlinks on the host.
find /workspace -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
cp -R /opt/academy/seed/. /workspace/
chmod -R u+rwX /workspace
mkdir -p /workspace/academy/handoff/active /workspace/academy/handoff/backup /workspace/academy/handoff/archive

printf "ready\n" > /workspace/.academy-ready
