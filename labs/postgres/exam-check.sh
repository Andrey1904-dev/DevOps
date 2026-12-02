#!/bin/sh
set -eu
/opt/academy/check.sh >/dev/null
/opt/academy/python-check.py >/dev/null
# Both independently executed components must satisfy their contracts.
printf 'Экзамен автоматизации: SQL и Python, ошибки и сохранность данных проверены.\n'
