#!/bin/sh
set -eu
# Inspect resulting state, independent of command history or command spelling.
[ -d /workspace/reports ] || { printf '%s\n' 'ACADEMY_CHECK_FAILED: Нет каталога reports'; exit 1; }
[ -f /workspace/reports/status.txt ] || { printf '%s\n' 'ACADEMY_CHECK_FAILED: Нет обычного файла status.txt'; exit 1; }
[ ! -L /workspace/reports/status.txt ] || { printf '%s\n' 'ACADEMY_CHECK_FAILED: Символическая ссылка не подходит'; exit 1; }
[ "$(cat /workspace/reports/status.txt)" = 'NEXUS ready' ] || { printf '%s\n' 'ACADEMY_CHECK_FAILED: Содержимое файла отличается от задания'; exit 1; }
printf '%s\n' 'Фактическое состояние соответствует заданию'
