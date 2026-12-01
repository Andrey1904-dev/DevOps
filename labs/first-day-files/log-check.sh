#!/bin/sh
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
for f in diagnosis.txt delivery.txt source.txt shift.log; do [ -f "$f" ] && [ ! -L "$f" ] || fail "Проверь $f"; done
printf 'source_unreadable source.txt\n' | cmp -s - diagnosis.txt || fail 'Укажи reason и path из ошибочной записи'
for f in delivery.txt source.txt; do cmp -s /opt/academy/order.txt "$f" || fail 'Проверь содержимое заказа'; done
grep -q 'ERROR job=export reason=source_unreadable' shift.log && grep -q 'INFO job=export event=delivered' shift.log || fail 'Сохрани исходную ошибку и повтори запуск задания'
echo 'Подтверждены причина сбоя и доставка заказа.'
