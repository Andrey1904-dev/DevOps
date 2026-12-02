#!/bin/sh
set -eu
cd /workspace
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=nexus.test -addext subjectAltName=DNS:nexus.test -keyout tls.key -out trust.pem >/dev/null 2>&1
dnsmasq --keep-in-foreground --port=1053 --listen-address=127.0.0.1 --bind-interfaces --no-hosts --no-resolv --address=/nexus.test/127.0.0.1 --pid-file= --no-daemon &
exec python3 /opt/academy/secure-service.py
