#!/bin/zsh
cd "${0:A:h}"
export PATH="$PWD/.git/local/bin:$HOME/.docker/bin:$PATH"
node scripts/start-academy.mjs
if [ $? -ne 0 ]; then read '?Нажми Enter, чтобы закрыть окно'; fi
