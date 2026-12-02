#!/bin/sh
set -eu
cd /workspace
case "${ACADEMY_EXAM_VARIANT:-}" in
  depot|garage) variant=$ACADEMY_EXAM_VARIANT ;;
  *) case "$(hostname | cut -c1)" in [0-7]) variant=depot ;; *) variant=garage ;; esac ;;
esac
case "$variant" in
  depot) ticket=DEPOT-41; revision=104; first=07-15; good=08-15; broken=09-15 ;;
  garage) ticket=GARAGE-63; revision=209; first=16-10; good=17-10; broken=18-10 ;;
esac
mkdir -p live snapshots
printf 'site=%s\nrevision=%s\n' "$variant" "$((revision-1))" > "snapshots/$first.conf"
printf 'site=%s\nrevision=%s\n' "$variant" "$revision" > "snapshots/$good.conf"
printf 'site=%s\nrevision=\n' "$variant" > "snapshots/$broken.conf"
cp "snapshots/$broken.conf" live/catalog.conf
printf 'ticket=%s event=last_accepted site=%s revision=%s\n' "$ticket" "$variant" "$revision" >service.log
# The last captured version really fails the same read-only customer check.
if /opt/academy/sysadmin-check.sh --probe live/catalog.conf >>service.log; then exit 2; fi
cat >brief.txt <<END
$ticket · Пользователь не может открыть каталог заказов $variant.
Инвентарь: источник live/catalog.conf, снимки в snapshots/, журнал service.log. Имена снимков — часы и минуты одного дня.
Восстанови последнюю принятую редакцию в recovery/catalog.conf. Рабочий файл и снимки сохрани как доказательства. Каталог восстановления должен быть доступен только владельцу и его группе (750), файл читается группой, запись только у владельца (640).
Проверь действие пользователя командой /opt/academy/sysadmin-check.sh --probe recovery/catalog.conf и сохрани stdout в recovery/probe.txt.
Для передачи смены создай recovery/handoff.txt с четырьмя строками:
ticket=<номер заявки>
cause=<значение reason из журнала>
snapshot=<имя выбранного файла без пути>
revision=<восстановленный номер>
Восстанови данные самостоятельно. Допускается любой способ, обеспечивающий требуемое конечное состояние.
END
