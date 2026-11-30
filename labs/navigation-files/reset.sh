#!/bin/sh
set -eu
# Only the isolated, ephemeral lab workspace is removed. No host mounts exist.
find /workspace -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
