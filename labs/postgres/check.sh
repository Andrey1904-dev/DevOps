#!/bin/sh
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
[ -f /workspace/report.sql ] && [ ! -L /workspace/report.sql ] || fail 'Нужен report.sql'
# Each transaction rolls back learner statements and fixture changes.
for mode in original extra empty; do
 file=$(mktemp /workspace/.query.XXXXXX)
 trap 'rm -f -- "$file"' EXIT
 printf 'BEGIN;\n' > "$file"
 case "$mode" in extra) printf "INSERT INTO nodes VALUES (4,'night','failed');\n" >> "$file";; empty) printf 'DELETE FROM nodes;\n' >> "$file";; esac
 cat /workspace/report.sql >> "$file"
 printf '\nROLLBACK;\n' >> "$file"
 case "$mode" in original) expected='3|2';; extra) expected='4|3';; empty) expected='0|0';; esac
 output=$(psql -X -qAt -v ON_ERROR_STOP=1 -f "$file" 2>/dev/null) || fail 'Запрос не выполнен'
 [ "$output" = "$expected" ] || fail 'Проверь total и failed для исходного, дополненного и пустого набора'
 rm -f -- "$file"
 trap - EXIT
done
echo 'SQL выполнен настоящим PostgreSQL на трёх наборах данных.'
