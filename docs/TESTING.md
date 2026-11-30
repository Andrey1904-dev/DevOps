# Проверки
## Команды
- npm run lint: ESLint + typescript-eslint; ошибки не отключать ради сборки.
- npm run typecheck: strict TS web/packages/scripts/agent/tests.
- npm test: Vitest domain/content/storage/security и RTL учебный сценарий.
- npm run validate-content: JSON/Zod, уникальность, ссылки, DAG, Markdown existence; ошибки exit1.
- npm run build: TS, Vite production и versioned offline shell.
- npm run test:lab: настоящие Docker и HTTP integrations, образ предварительно собрать.
- npm run test:e2e: Playwright Chromium/WebKit, workflow первого урока/идемпотентность/reload/review/notes, widths320..1440, axe serious/critical и screenshots.
- npm audit --audit-level=high: известные advisories текущих зависимостей.

## Что реально проверялось
Vitest прошёл initial21, затем31 тест; после образовательных исправлений запуск повторяется, окончательный результат в PROGRESS. RTL в jsdom проверяет DOM события и реальные Dexie APIs через fake-indexeddb, не браузерный layout. Storage tests проверяют roundtrip, атомарный отказ при конфликте, schema rejection, review merge и сохранение локальных настроек.
Docker image build и integration выполнены на Linux: initial fail/wrong fail/correct pass/reset fail/alternative pass, docker inspect ограничения. HTTP: pair/session/host/origin/reused code/lockout/missing container vs failed checker. Это настоящие компоненты, не mock backend.

## Ограничения
Managed sites-preview дважды завершился `relay could not open browser port 4173`; browser QA, screenshots, Lighthouse, iOS offline и install не выполнены. Playwright tests подготовлены для CI/доступного preview, не объявляются пройденными. В текущей среде не запускается обходной preview.
Нет Supabase, поэтому Auth/RLS двумя пользователями/cloud sync/Postgres restore не проверены. Нет физического Mac M4/iPhone. Linux Docker подтверждает checker/security, не полную Apple/Safari совместимость. Полный release gate пока открыт.

CI workflow подготовлен, удалённый GitHub запуск отсутствует: remote не задан. Отчёты сохраняются workflow после реального запуска. Будущая проверка production SW должна использовать production-serving environment, так как dev SW не регистрирует.

Финальный результат этой сессии: 35/35 tests, lint/typecheck/content/build и реальные Docker/HTTP integration PASS. Gitleaks8.24.2 directory scan не нашёл утечек; npm audit — 0 advisories. Эти проверки не закрывают browser/release gate.

## Сессия персонализации (дополнение55–68)
`npm run lint`, `npm run typecheck`, `npm test` (48/48 в6 файлах), `npm run build` с content+mission validator прошли. Новые tests проверяют6 режимов,4 юмора и profanity opt-out, общий checker во всех12 вариантах, неизменность контракта, eligibility по prerequisites, XP идемпотентность между темами, roundtrip профиля/variantId, отказ malformed profile, max hints при restore и UI сохранения/применения автомобильного professional режима.
Один первоначальный тест ошибочно ожидал доступность третьей миссии только после it-system-model: её канонический prerequisite включает также engineering-roles. Исправлена ошибочная предпосылка теста, производственные gates не ослаблялись.
Playwright дополнен сценарием profile/reload/context/hints. `sites-preview start /workspace/devops-academy` снова завершился relay4173 timeout; браузерные E2E/visual/mobile/a11y в этой сессии не запускались. Docker code не менялся, лабораторные интеграции не повторялись; их предыдущий PASS остаётся историческим результатом.

## Итоговый интеграционный gate ТЗ002/003
После расширения до20уроков:66/66 tests в9 файлах PASS, lint/typecheck/content+mission validation/build PASS. Добавлены multi-assessment/legacyXP, daily/shift planner, ticket state/идемпотентность/restore/RTL. Изменение ожидаемого числа опубликованных уроков3→20 соответствует реально добавленным17материалам; semantics tests не отключались. Первоначальные failures выявили старое предположение оединственномquestion, canonicalmetadata paths ипустойстрокеMarkdown; исправленыисточники/проверкапоtaskId, не ослабленreleasegate.
Реально выполнены `npx tsx scripts/test-terminal-content.ts`, `npm run test:lab`:PASS terminal/navigation/create/copy/move/read/delete/finale;PASS обеDockerlabs иHTTPsecurity/lifecycle. Script terminalQA не заменяет итоговыйchecker, тот проверен отдельно интеграцией агента. Linuxx86_64, неphysicalARM64.
`npm run doctor`:Node24.22.3/npm11.19.1/Git2.56.1/Docker29.9.2 Linuxx64. OCI pinnedUbuntu index содержитarm64/amd64, lockfile содержитdarwin-arm64bindings. Node/DockerMac/license docsHTTP200. Gitleaks8.24.2 directoryscan~3.22MB — noleaks, npm audit —0advisories на момент прогона. Финальнаячистаяустановка`npm ci && npm run check` выполняетсяпередкоммитом; еёрезультатдописываетсяниже.
Browser/E2E/visual/WebKit/a11y/offline/physicaldevices не выполнялись из-за previewrelay. ЛокальныйCodex должен выполнитьподготовленныеPlaywrighttests иизучитьscreenshots. ПодготовкаGitHubActions не означаетremoteCIproof.

### Финальная стабилизация перед коммитом
`npm ci` установил304пакета изlockfile. `npm run check` после этого и повторно после отображения частичного прогресса: lint/typecheck,66/66tests, content/mission validation20уроков, productionbuild — PASS. Main1128.85KB/270.57KBgzip, warningразмера сохраняется. `npm run compile-content` повторён ссравнениемSHA256generatedfiles — PASS, воспроизводимость подтверждена.
`npm run doctor -- --docker` — PASS. `npm run labs:build && npm run test:lab && npm run test:terminal` — PASS дляобоихобразов/настоящихсценариев/HTTPзащиты/промежуточныхкоманд. Testконтейнерыудаленыfinally/--rm. `git diff --check` — PASS. npm audit0advisories/Gitleaksno leaks — фактическиеотдельныепрогоныэтойсессии. Процедураexportпослекоммита должнапроверитьgitbundleverify иcloneизbundleвкаталогспробелами;результатбудетвотчёте/TRANSFER_INFO, таккакэкспортсоздаётсяизпоследнегокоммита.
Не выполненыbrowser/physicalARM64/RLS/cloudtests — причинысохраненывыше. Онинеобходилисьи невыдаютсязаPASS.
