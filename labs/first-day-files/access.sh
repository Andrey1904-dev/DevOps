#!/bin/sh
set -eu
fail() { printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
cd /workspace
[ -d shift ] && [ ! -L shift ] || fail 'Нужен каталог shift'
[ "$(stat -c '%u:%g:%a' shift)" = '1000:1000:750' ] || fail 'Проверь владельца, группу и доступ к каталогу смены'
[ -f shift/report.txt ] && [ ! -L shift/report.txt ] || fail 'Нужен обычный файл отчёта'
[ "$(stat -c '%u:%g:%a' shift/report.txt)" = '1000:1000:640' ] || fail 'Проверь чтение и запись файла у каждого класса'
printf 'NEXUS online\n' | cmp -s - shift/report.txt || fail 'Проверь текст отчёта и перевод строки'
echo 'Каталог, владелец, группа, режим и данные отчёта проверены.'
