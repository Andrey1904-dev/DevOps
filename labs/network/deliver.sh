#!/bin/sh
set -eu
cd /workspace
url=$(cat client.url)
# The client is deliberately limited to the exercise's own HTTP listener.
case "$url" in http://127.0.0.1:*/dispatch) ;; *) echo 'Недопустимый адрес задания' >&2; exit 2;; esac
port=${url#http://127.0.0.1:}; port=${port%/dispatch}
case "$port" in ''|*[!0-9]*) exit 2;; esac
tmp=$(mktemp /workspace/.receipt.XXXXXX)
trap 'rm -f -- "$tmp"' EXIT
code=$(curl --noproxy '*' --silent --show-error --max-time 2 --output "$tmp" --write-out '%{http_code}' "$url")
[ "$code" = 200 ] || { echo "HTTP $code" >&2; exit 1; }
mv -f -- "$tmp" receipt.txt
