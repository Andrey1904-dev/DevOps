#!/bin/sh
set -eu
# Preserve the agent's negative-check marker without revealing the exam solution.
for component in /opt/academy/check.sh /opt/academy/python-check.py; do
  if output=$("$component"); then
    continue
  else
    status=$?
    case "$output" in
      "ACADEMY_CHECK_FAILED: "*) echo "ACADEMY_CHECK_FAILED: Критерии экзамена не выполнены." ;;
    esac
    exit "$status"
  fi
done
printf 'Экзамен автоматизации: SQL и Python, ошибки и сохранность данных проверены.\n'
