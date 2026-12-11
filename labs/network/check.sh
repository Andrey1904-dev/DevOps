#!/bin/sh
set -eu
cd /workspace
fail() { printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
examfail() { fail 'Критерии экзамена не выполнены.'; }
regular() { [ -f "$1" ] && [ ! -L "$1" ]; }
# Verify the actual socket of our known service instead of trusting a submitted port number.
port=$(ss -H -ltnp | awk '/"python3"/ && $4 ~ /^127[.]0[.]0[.]1:/ {sub(/^.*:/,"",$4);print $4}')
case "$port" in ''|*[!0-9]*) fail 'Служба недоступна: проверь состояние и конфигурацию.';; esac
url=http://127.0.0.1:$port
variant=$(cat .variant)
case "$variant" in coast|valley) ;; *) exit 2;; esac
case "$ACADEMY_SCENARIO" in
  site-recovery)
    [ "$(cat service.conf 2>/dev/null || true)" = 'mode=run' ] || fail 'Служба не запущена.'
    response=$(curl -fsS --noproxy '*' --max-time 2 "$url/health" 2>/dev/null) || fail 'HTTP /health не отвечает.'
    [ "$response" = "NEXUS ready $variant" ] || fail 'HTTP /health вернул неверное содержимое.'
    response=$(curl -fsS --noproxy '*' --max-time 2 "$url/dispatch" 2>/dev/null) || fail 'Пользовательское действие не отвечает.'
    [ "$response" = "receipt:$variant:accepted" ] || fail 'Пользовательское действие вернуло неверный ответ.'
    echo 'Сервис восстановлен: /health и /dispatch отвечают через живой HTTP.' ;;
  network-loopback)
    regular endpoint.txt && printf '%s/health\n' "$url" | cmp -s - endpoint.txt || fail 'Проверь URL и фактический порт слушателя.'
    regular health.txt && printf 'NEXUS ready %s\n' "$variant" | cmp -s - health.txt || fail 'Сохрани полный ответ службы.'
    curl -fsS --noproxy '*' --max-time 2 "$url/health" | cmp -s - health.txt || fail 'Ответ службы отличается от сохранённого.'
    echo 'TCP-порт и ответ HTTP подтверждены.' ;;
  network-final-exam)
    regular client.url && printf '%s/dispatch\n' "$url" | cmp -s - client.url || examfail
    regular receipt.txt && printf 'receipt:%s:accepted\n' "$variant" | cmp -s - receipt.txt || examfail
    regular incident.txt && printf 'wrong_port %s 200\n' "$port" | cmp -s - incident.txt || examfail
    curl -fsS --noproxy '*' --max-time 2 "$url/dispatch" | cmp -s - receipt.txt || examfail
    printf 'Экзамен пройден · %s\n' "$variant" ;;
  *) exit 2 ;;
esac
