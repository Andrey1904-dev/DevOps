#!/bin/zsh
cd "${0:A:h}"
export PATH="$PWD/.git/local/bin:$HOME/.docker/bin:$PATH"
node scripts/start-academy.mjs --stop
