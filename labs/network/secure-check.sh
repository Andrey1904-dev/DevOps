#!/bin/sh
set -eu
cd /workspace
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
for f in dns.txt health.txt; do [ -f "$f" ] && [ ! -L "$f" ] || fail "Проверь $f"; done
dig @127.0.0.1 -p 1053 nexus.test A +short | cmp -s - dns.txt || fail 'Ответ DNS не совпадает с текущим сервером'
printf '127.0.0.1\n' | cmp -s - dns.txt || fail 'DNS не вернул адрес сервиса'
curl -fsS --noproxy '*' --cacert trust.pem --resolve nexus.test:8443:127.0.0.1 https://nexus.test:8443/health | cmp -s - health.txt || fail 'TLS/HTTP ответ отличается'
printf 'NEXUS secure delivery\n' | cmp -s - health.txt || fail 'Проверь содержимое ответа'
echo 'DNS-ответ, TLS-имя и доверие, HTTP и данные подтверждены.'
