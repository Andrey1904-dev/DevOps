#!/bin/sh
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
cd /workspace/repository 2>/dev/null || fail 'Нужен repository'
git rev-parse --git-dir >/dev/null 2>&1 || fail 'Инициализируй Git'
[ "$(git branch --show-current)" = main ] || fail 'Вернись в main'
[ -z "$(git status --porcelain)" ] || fail 'Рабочее дерево должно быть чистым'
printf 'NEXUS ready\nbackup verified\n' | cmp -s - status.txt || fail 'Проверь итоговое содержимое'
[ "$(git rev-list --count HEAD)" -ge 3 ] || fail 'Нужна история разработки'
git rev-list --merges HEAD | grep -q . || fail 'Сохрани отдельный merge-коммит'
git branch --merged main | grep -q feature-backup || fail 'Ветка feature-backup должна быть интегрирована'
echo 'История Git, merge, данные и чистое дерево проверены.'
