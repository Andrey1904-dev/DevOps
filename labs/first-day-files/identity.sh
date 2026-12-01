#!/bin/sh
set -eu
fail() { printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
f=/workspace/identity.txt
[ -f "$f" ] && [ ! -L "$f" ] || fail 'Нужен обычный identity.txt в /workspace'
{ id -u; id -g; id -Gn; } | cmp -s - "$f" || fail 'Проверь UID, основной GID и список имён групп, каждое поле на своей строке'
echo 'Отчёт совпадает с идентификаторами процесса внутри контейнера.'
