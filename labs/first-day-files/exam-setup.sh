#!/bin/sh
set -eu
variant=$1
case "$variant" in garage) path=incoming/night/bay-07 ;; dispatch) path=incoming/day/dispatch-12 ;; *) exit 2 ;; esac
mkdir -p "$path" incoming/archive
cp "/opt/academy/exam/$variant/service.conf" "$path/service.conf"
cp "/opt/academy/exam/$variant/shift.fixture" shift.log
printf 'mode=retired\n' > incoming/archive/retired.conf
cat >ticket.txt <<TICKET
NEXUS · передача смены · $variant
Сохрани исходные данные. Найди под incoming/ единственный service.conf.
Передай неизменённое содержимое в release/service.conf и независимую копию в backup.conf.
Каталог release доступен владельцу для управления, группе для чтения и обхода, остальным закрыт.
У release/service.conf владелец может читать и писать, группа — читать, у остальных нет доступа.
В release/errors.log оставь полные строки уровня ERROR из shift.log, в исходном порядке.
Все результаты — обычные отдельные файлы в /workspace. После проверки можно сбросить лабораторию для другого варианта.
TICKET
