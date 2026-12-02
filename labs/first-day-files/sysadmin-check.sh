#!/bin/sh
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
cd /workspace
if [ "${1:-}" = --probe ]; then
  file=${2:?Укажи путь внутри рабочей области}
  case "$file" in live/catalog.conf|recovery/catalog.conf) ;; *) exit 2 ;; esac
  if ! [ -f "$file" ] || [ -L "$file" ]; then echo 'event=rejected reason=file_unavailable'; exit 3; fi
  if ! grep -Eq '^revision=[0-9]+$' "$file"; then echo 'event=rejected reason=invalid_revision'; exit 3; fi
  if ! grep -Eq '^site=(depot|garage)$' "$file"; then echo 'event=rejected reason=invalid_site'; exit 3; fi
  echo 'event=opened'
  exit 0
fi
case "${ACADEMY_EXAM_VARIANT:-}" in
  depot|garage) variant=$ACADEMY_EXAM_VARIANT ;;
  *) case "$(hostname | cut -c1)" in [0-7]) variant=depot ;; *) variant=garage ;; esac ;;
esac
case "$variant" in
  depot) ticket=DEPOT-41; rev=104; first=07-15; good=08-15; broken=09-15 ;;
  garage) ticket=GARAGE-63; rev=209; first=16-10; good=17-10; broken=18-10 ;;
esac
for dir in live snapshots recovery; do [ -d "$dir" ] && [ ! -L "$dir" ] || fail 'Проверь рабочие каталоги'; done
for file in live/catalog.conf snapshots/"$first".conf snapshots/"$good".conf snapshots/"$broken".conf recovery/catalog.conf recovery/probe.txt recovery/handoff.txt service.log; do
  [ -f "$file" ] && [ ! -L "$file" ] || fail 'Проверь комплект обычных файлов'
done
conf(){ printf 'site=%s\nrevision=%s\n' "$variant" "$1"; }
conf "$((rev-1))" | cmp -s - "snapshots/$first.conf" || fail 'Нарушена сохранность снимков'
conf "$rev" | cmp -s - "snapshots/$good.conf" || fail 'Нарушена сохранность снимков'
for file in live/catalog.conf "snapshots/$broken.conf"; do conf '' | cmp -s - "$file" || fail 'Нарушена сохранность источника'; done
printf 'ticket=%s event=last_accepted site=%s revision=%s\nevent=rejected reason=invalid_revision\n' "$ticket" "$variant" "$rev" | cmp -s - service.log || fail 'Исходный журнал изменён'
[ "$(stat -c '%u:%g:%a' recovery)" = 1000:1000:750 ] && [ "$(stat -c '%u:%g:%a' recovery/catalog.conf)" = 1000:1000:640 ] || fail 'Проверь доступ к результату'
[ "$(stat -c %h recovery/catalog.conf)" = 1 ] || fail 'Восстановленный файл должен быть независимой копией'
conf "$rev" | cmp -s - recovery/catalog.conf || fail 'Проверь редакцию и данные'
/opt/academy/sysadmin-check.sh --probe recovery/catalog.conf | cmp -s - recovery/probe.txt || fail 'Проверь действие пользователя'
printf 'ticket=%s\ncause=invalid_revision\nsnapshot=%s.conf\nrevision=%s\n' "$ticket" "$good" "$rev" | cmp -s - recovery/handoff.txt || fail 'Проверь передачу смены'
printf 'Экзамен пройден · %s\n' "$variant"
