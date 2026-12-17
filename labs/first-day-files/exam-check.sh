#!/bin/sh
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: Критерии экзамена не выполнены.\n'; exit 1; }
cd /workspace
if [ -d incoming/night ]; then variant=garage; sub=night; lane=bay-07; else variant=dispatch; sub=day; lane=dispatch-12; fi
src="incoming/$sub/$lane/service.conf"
for d in incoming "incoming/$sub" "incoming/$sub/$lane" incoming/archive release; do
  [ -d "$d" ] && [ ! -L "$d" ] || fail
done
for f in "$src" shift.log incoming/archive/retired.conf release/service.conf release/errors.log backup.conf; do
  [ -f "$f" ] && [ ! -L "$f" ] && [ "$(stat -c %h "$f")" = 1 ] || fail
done
for f in "$src" release/service.conf backup.conf; do
  cmp -s "/opt/academy/exam/$variant/service.conf" "$f" || fail
done
cmp -s "/opt/academy/exam/$variant/shift.fixture" shift.log || fail
printf 'mode=retired\n' | cmp -s - incoming/archive/retired.conf || fail
grep ' ERROR ' shift.log | cmp -s - release/errors.log || fail
[ "$(stat -c '%u:%g:%a' release)" = 1000:1000:750 ] || fail
[ "$(stat -c '%u:%g:%a' release/service.conf)" = 1000:1000:640 ] || fail
printf 'Экзамен пройден · %s\n' "$variant"
