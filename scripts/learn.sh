#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
export PATH="$PWD/.git/local/bin:$HOME/.docker/bin:$PATH"
exec npm run dev
