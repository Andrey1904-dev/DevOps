#!/bin/sh
set -eu
fail() { printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
# Inspect state, never a prescribed sequence or command history.
base=/workspace/academy/handoff
for directory in /workspace/academy "$base" "$base/active" "$base/backup" "$base/archive"; do
  [ -d "$directory" ] && [ ! -L "$directory" ] || fail "Нужен обычный каталог $directory"
done
for file in active/status.txt backup/status.txt archive/notes.txt keep.txt; do
  [ -f "$base/$file" ] && [ ! -L "$base/$file" ] || fail "Нужен обычный файл $file"
done
cmp -s /opt/academy/expected-status.txt "$base/active/status.txt" || fail 'В active/status.txt ожидается строка NEXUS ready с переводом строки'
cmp -s "$base/active/status.txt" "$base/backup/status.txt" || fail 'Резервная копия status.txt отличается от оригинала'
[ ! "$base/active/status.txt" -ef "$base/backup/status.txt" ] || fail 'Нужна отдельная копия status.txt, а не второе имя того же файла'
cmp -s /opt/academy/seed/academy/handoff/notes.txt "$base/archive/notes.txt" || fail 'В перенесённой заметке потеряно исходное содержимое'
cmp -s /opt/academy/seed/academy/handoff/keep.txt "$base/keep.txt" || fail 'keep.txt нужно сохранить без изменений'
[ ! -e "$base/notes.txt" ] && [ ! -L "$base/notes.txt" ] || fail 'Старое имя notes.txt осталось: перенос ещё не завершён'
[ ! -e "$base/obsolete.txt" ] && [ ! -L "$base/obsolete.txt" ] || fail 'Учебный временный obsolete.txt ещё не удалён'
printf '%s\n' 'Создание, копия, перенос, безопасное удаление и сохранность исходных данных проверены по состоянию файлов. Сам факт чтения cat требует объяснения ученика.'
