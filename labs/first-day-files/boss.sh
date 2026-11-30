#!/bin/sh
set -eu
fail() { printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
cd /workspace
for dir in legacy legacy/active legacy/old handover handover/backup; do
  [ -d "$dir" ] && [ ! -L "$dir" ] || fail "Проверь каталог $dir"
done
for file in legacy/active/server.conf legacy/old/server.conf handover/server.conf handover/backup/server.conf; do
  [ -f "$file" ] && [ ! -L "$file" ] || fail "Проверь обычный файл $file"
done
for source in active old; do
  cmp -s "/opt/academy/seed/legacy/$source/server.conf" "legacy/$source/server.conf" || fail 'Изменился архив Геннадия'
done
for file in handover/server.conf handover/backup/server.conf; do
  cmp -s legacy/active/server.conf "$file" || fail 'Проверь версию и содержимое обеих копий'
  [ ! "$file" -ef legacy/active/server.conf ] || fail 'Копия должна быть отдельным файлом'
done
[ ! handover/server.conf -ef handover/backup/server.conf ] || fail 'Backup ссылается на рабочий файл'
printf '%s\n' 'Передача конфигурации и целостность резервной копии проверены.'
