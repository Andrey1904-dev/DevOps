# Фактический прогресс — передача по ТЗ №003

Добавлены 4 урока о процессах и журналах, 8 вопросов и 12 карточек. На ARM64 проверены остановка и продолжение процесса по PID и диагностика реально завершившегося с ошибкой задания. В браузере четыре успешные проверки дали две практические компетенции и 80 XP.

Глава «Пользователи, группы и права» включает два урока, четыре вопроса, шесть карточек и две лаборатории. Облачный снимок восстановлен в чистом профиле Chromium. Проверен автоматический зачёт настоящего результата из окна агента.

Mac M4: обе лаборатории прошли Docker/HTTP-проверки; терминал открывает bash с UID 1000. Личная проверка приносит 40 XP за лабораторию и 100 XP за босса однократно. Снимок IndexedDB содержит результаты; навыки и награды выводятся из событий. Облачная отправка и восстановление запускаются пользователем в настройках.

ТЗ №004. Проверены CRC архива, целостность Git и ветка feat/personalization на macOS ARM64. CI использует общую команду сборки обеих лабораторий.

Дата:30 ноября 2026. Ветка feat/personalization. Базовые коммиты e987bac/e3a8dbc сохранены, полезные изменения не откатывались. Финальное состояние отмечается tag transfer-ready-2026-11-30; hash доступен через git rev-parse этой метки и в отчёте. Production/remote публикации нет.

## Завершён текущий интеграционный этап
Аудит исходных 3 уроков и расширение до 20 материалов,40quiz/60cards/160hints/40manual alternatives. Добавлены явные определения, второй вопрос в каждом эталоне, разнообразные ключи. Содержательное ревью и найденные дефекты сохранены в CONTENT_AUDIT_002/CONTENT_REVIEW_FINAL_002. Блокеры final-lab setup и ложных промежуточных checker claims исправлены: финальный путь включает сборку нужного образа/выборfirst-day-files, промежуточная практика явно ручная. Навигация не требует одного «магического» маршрута; критерий и альтернативы согласованы.
Individual JSON+Markdown/order.json и воспроизводимый compile pipeline.40 контрактов/160 тематических вариантов используют общий checker. Движок выводит несколько задач, текущая теория требует все assessment IDs, XP за первое успешное событие темы сохраняется при расширении материала. Stable IDs/history не удаляются, max hints переживает смену версии/контекста/restore.
20 реальных шаблонов обращений с инициатором/условиями/prerequisites/инструментами/историей/отчётом; результат awaiting-review, не самоподтверждение навыка. Snapshot/restore сохраняет ticket histories без дублей.
Ежедневный planner180×7 по умолчанию,120/180/240 мин, персональные дни/добровольный отдых,2/2 дополнительно и совместимость старого schedule. Breaks, доступные задачи/prerequisites, fatigue review. Скорость/карьерные даты не выдумываются: observations ещё не собираются, full adaptation не заявлена.
Две реальные Dockerlabs: navigation-files/first-day-files, собственные allowlisted состояния, reset/check/cleanup/resources, symlink/hardlink rejection. Node loopback агент и настоящий Terminal/docker exec; xterm/PTY не реализован. Итоговая файловая практика не равна готовому boss reward engine.
Локальный запуск без cloud path: doctor/setup/dev/preview/labs build-stop-clean/check/export. .env.example без секретов, .gitignore исключает caches/data/build/env/export. LOCAL_SETUP_MACOS/LOCAL_HANDOFF/CONTINUE_PROMPT готовы.

## Реальные проверки текущей сессии
- Baseline:48/48; после интеграции **66/66 tests в 9 файлах** — PASS. Доменные правила, schema/DAG, несколько проверок, XP, review, planner, storage/restore, agent security, RTL learning/profile/planner/ticket.
- Lint/typecheck/content+mission validation/production build — PASS на момент интеграционного прогона. Финальный чистый npm ci и повторный quality gate выполняются перед коммитом, результат в TESTING.
- `npx tsx scripts/test-terminal-content.ts` и `npm run test:lab` — PASS на реальном Linux x86_64 Docker: двеlabs, исходное/неверное/корректное/альтернативное/reset/сохранность/изоляция; HTTP auth/Origin/Host/lockout/lifecycle. Временные test containers удалены.
- Doctor: Node24.22.3/npm11.19.1/Git2.56.1/Docker29.9.2, Linuxx64 — PASS.
- OCI pinned Ubuntu index реально содержит arm64/amd64, lockfile содержит darwin-arm64 native packages. Mac физически не проверен.
- Официальные Node/Docker Mac/license страницы HTTP200. Уроки проверяли авторы/reviewer; NIST SSDF в повторной проверке дал 403, а не прежний 200; это не доказательство неверного адреса.
- Browser preview relay4173 недоступен. Не запускались Chromium/WebKit/visual/a11y/Lighthouse/physical iPhone/productionoffline. Подготовленные E2E не выдаются за пройденные.

## Что остаётся
Первый релиз неполный: browser/mobile/offline и physicalARM64 приёмка, Auth/RLS/cloud sync/queue/account isolation, mastery/exams/achievements/ranks, full boss reward gate, incident engine, PTY/lab import, career/дальнейшая программа. MainJS~1.13MB доgzip, perf не измерен. Полная исходная MASTER_SPEC1–54 в файлах отсутствует, сохранена выжимка и нормативные дополнения; это не повод перепроектировать проект.

Согласно ТЗ 003 разработка останавливается после стабильного коммита/экспорта. **Первый локальный шаг** — doctor/setup/check, ARM64 Docker и browser/screenshots/reload/backup/daily-vs-legacy приёмка. Не начинать новую большую функцию до неё.

Финальный quality gate: чистыйnpmci(304пакета),последующийcheck иповторныйcheck —66/66/lint/types/content/buildPASS;частичныйпрогресс1из2виденвUI/RTL. ПовторнаякомпиляциянеизменяетSHA256generatedcatalogs. Portablelabs:build/doctor иобаDocker/HTTP/terminalQAпрогонаPASS. npm audit0/Gitleaksno leaks. Состояниеостанавливаетсяпослекоммита/tag/export;проверкаэкспортногоcloneбудетвTRANSFER_INFOиитоговомотчёте,никакойновойкрупнойфункциинедобавляется.

Локальная приёмка Mac: lint, typecheck, 66 модульных тестов, валидация 20 уроков и сборка прошли. Проверены повторное начисление XP, перезагрузка, повторение, подсказка, заметка, отказ при повреждённой копии и переключение контекста. Исправлено доступное имя ссылки на расписание. Для нативных зависимостей нужен обычный ARM64 Node 24.22.3. Встроенный Node из ChatGPT не загрузил rolldown из-за проверки подписи macOS. Docker CLI отсутствует, test:lab и test:terminal остаются открытыми. Основной JS при сборке весит 270,57 КБ gzip.

ТЗ №009, 2 декабря. Опубликованы 8 дополнительных уроков Linux и экзамен с вариантами, карьерные артефакты и наблюдения темпа. Автоматическая копия использует ревизию для защиты от перезаписи другой версии. Полная cloud/offline приёмка остаётся открытой.

Сеть: проверены реальные socket/HTTP и интеграция двух сценариев с каталогом evidence. Содержательная проверка заменила повторяющиеся вопросы четырёх теоретических уроков на тематические. Полнота раздела сетей и сквозной cloud-приёмки пока не заявлена.

ТЗ012: 40 уроков, 10 сценариев агента (включая 2 экзамена). Добавлен DNS/TLS-стенд, проверяемый secure-integration.mjs. Полное завершение сетей и последующих направлений остаётся открытым.
