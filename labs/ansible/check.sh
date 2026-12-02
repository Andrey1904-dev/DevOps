#!/bin/sh
set -eu
fail(){ printf 'ACADEMY_CHECK_FAILED: %s\n' "$1"; exit 1; }
cd /workspace
[ -f site.yml ] && [ ! -L site.yml ] || fail 'Нужен site.yml'
# Restrict inventory and privileges to this local disposable container.
run(){ ansible-playbook -i localhost, -c local /workspace/site.yml > /workspace/.ansible-output 2>&1 || fail 'Playbook завершился с ошибкой. Проверь .ansible-output'; }
verify(){
 [ -d shift ] && [ ! -L shift ] || fail 'Нужен обычный каталог shift'
 [ -f shift/service.conf ] && [ ! -L shift/service.conf ] || fail 'Нужен обычный service.conf'
 printf 'site=garage\nport=8080\n' | cmp -s - shift/service.conf || fail 'Проверь содержимое'
 [ "$(stat -c %a shift)" = 750 ] || fail 'Проверь права каталога'
 [ "$(stat -c %a shift/service.conf)" = 640 ] || fail 'Проверь права файла'
}
run
verify
run
grep -Eq 'changed=0[[:space:]]' .ansible-output || fail 'Повторное применение не должно менять состояние'
printf 'damaged\n' > shift/service.conf
run
verify
echo 'Ansible: желаемое состояние, повтор без изменений и исправление drift проверены.'
