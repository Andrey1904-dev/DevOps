#!/bin/bash
# Запуск из обычного терминала Mac. Не останавливает уже работающие службы.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/.git/local/bin:$HOME/.docker/bin:$PATH"
export NEXUS_ACCEPTANCE=1
unset PLAYWRIGHT_BASE_URL PWDEBUG
umask 077
mkdir -p .local/nexus-acceptance
results=$(mktemp -d "$PWD/.local/nexus-acceptance/$(date -u +%Y%m%dT%H%M%SZ).XXXXXXXX")
echo "Отчёт приёмки: $results"
# Playwright очищает --output перед стартом. Журналы хранятся уровнем выше.
web=0
linux=0
PLAYWRIGHT_JSON_OUTPUT_FILE="$results/chromium.json" \
  node_modules/.bin/playwright test tests/e2e/service-route.spec.ts \
  --project=chromium --workers=1 --retries=0 --trace=off --reporter=list,json \
  --output="$results/playwright" 2>&1 | tee "$results/chromium.log" || web=$?
if [ "$web" -eq 0 ]; then
  python3 -B scripts/check-nexus-result.py "$results/chromium.json" || web=$?
fi
printf 'Chromium=%s\n' "$web" > "$results/chromium.status"
python3 -B labs/service-route/accept_linux.py 2>&1 | tee "$results/linux.log" || linux=$?
printf 'Chromium=%s Linux/Docker=%s\n' "$web" "$linux" | tee "$results/summary.txt"
echo "Отчёт приёмки: $results"
[ "$web" -eq 0 ] && [ "$linux" -eq 0 ]
