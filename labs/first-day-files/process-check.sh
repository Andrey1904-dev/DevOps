#!/bin/sh
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
pid=$(pgrep -f '^/bin/sh /opt/academy/nexus-worker.sh$') || fail 'Исходный обработчик отсутствует. Сбрось лабораторию.'
[ -f diagnosis.txt ] && [ ! -L diagnosis.txt ] && printf '%s T\n' "$pid" | cmp -s - diagnosis.txt || fail 'Запиши PID и букву исходного состояния в diagnosis.txt'
before=$(cat heartbeat) || fail 'Нет отметки работы'
sleep 2
after=$(cat heartbeat) || fail 'Нет отметки работы'
[ "$before" != "$after" ] || fail 'Обработчик не обновляет отметку'
echo 'Наблюдение записано, обработчик снова обновляет очередь.'
