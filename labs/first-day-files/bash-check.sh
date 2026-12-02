#!/bin/bash
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
cd /workspace
[ -f backup.sh ] && [ ! -L backup.sh ] || fail 'Нужен обычный backup.sh'
# Execute only inside the disposable container, as its unprivileged user.
for suffix in 'garage' 'night shift'; do
 base=$(mktemp -d /workspace/.check.XXXXXX)
 d="$base/$suffix"
 mkdir "$d"
 trap 'rm -rf -- "$base"' EXIT
 mkdir "$d/source" "$d/target"
 printf 'NEXUS %s\n' "$suffix" > "$d/source/report.txt"
 bash /workspace/backup.sh "$d/source/report.txt" "$d/target/copy.txt" > "$d/stdout" 2> "$d/stderr" || fail 'Сценарий завершился с ошибкой на существующем источнике'
 cmp -s "$d/source/report.txt" "$d/target/copy.txt" || fail 'Копия отличается от источника'
 printf 'existing data\n' > "$d/target/copy.txt"
 if bash /workspace/backup.sh "$d/missing" "$d/target/copy.txt" > "$d/stdout" 2> "$d/stderr"; then fail 'Отсутствующий источник должен дать ненулевой код'; fi
 printf 'existing data\n' | cmp -s - "$d/target/copy.txt" || fail 'Сбой испортил существующий файл назначения'
 [ -s "$d/stderr" ] || fail 'Объясни ошибку в stderr'
 rm -rf -- "$base"
 trap - EXIT
done
printf 'Копирование, пути с пробелами и защита данных при ошибке проверены.\n'
