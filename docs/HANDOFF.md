# Актуальная передача — ТЗ №003

Главу начинай с linux-process-view после linux-access. Пересобери образы через npm run labs:build. В разделе лабораторий открой агента из приложения и выбери «Очередь замерла» или «Сорванная доставка». Проверка стоит 40 XP за сценарий однократно. Systemctl и journalctl разбираются на примере вывода, реальная лаборатория журналов читает shift.log.

Текущая рабочая ветка — main, origin — Andrey1904-dev/DevOps. Docker Desktop проверен на M4. Из корня проекта выполни `export PATH="$PWD/.git/local/bin:$HOME/.docker/bin:$PATH"`, затем `npm run dev` и в отдельном окне `npm run agent`. В разделе «Лаборатории» открой агент, введи локальный код, создай контейнер и подключи терминал. Оставь вкладку «Лаборатории» открытой на 127.0.0.1:4173 или :4174. Если открыть агент кнопкой из этой вкладки, проверка автоматически попадает в прогресс. Для отдельно открытого агента доступен импорт JSON. Для резервирования войди в свой аккаунт через настройки. Миграция уже применена к проекту diepjfzehaxqrklormgw. Инструкции ТЗ №003 ниже относятся к архиву.

Для ТЗ №004 используй требования в MASTER_SPEC.md. Архив восстановлен в ~/Projects/devops-academy с исходного коммита 98c0921. Обе лаборатории собираются через npm run labs:build.

**Начните с docs/LOCAL_HANDOFF.md и docs/LOCAL_SETUP_MACOS.md.** Они позволяют продолжить без облачной переписки. Готовый запрос — docs/CONTINUE_PROMPT.md.

Ветка feat/personalization. Полный точный hash состояния передачи: `git rev-parse transfer-ready-2026-11-30`. База e3a8dbc сохранена; remote не настроен. Экспорт через git bundle содержит все исходники/историю/tags. После завершения коммита рабочее дерево должно быть чистым. Коммит переноса указан в итоговом отчёте и TRANSFER_INFO.txt, экспорт не включает личные данные браузера.

Фаза: интегрирована начальная программа и локальная основа; первый релиз **не готов**. Завершено:20 уроков,40quiz,60cards,160hints,160 контекстов,20 шаблонов тикетов,2 реальныеlabs, ежедневный 180 мин default сlegacy2/2, multi-assessment completion и сохранение старогоXP, local backup/restore, документы и переносимые scripts. Аудит исправил раннюю RAM-терминологию, определения, охват проверок, printf-примеры, final-image setup и границы промежуточного checker.

Изменённые области: apps/web main/Planner/Tickets/storage/MissionBrief; domain progress/planner/tickets/personalization; content20individual JSON+MD+order/skills/missions; apps/lab-agent allowlist/HTTP/security; labs/first-day-files; compile/doctor/export/terminalQA scripts; tests/CI/docs. Настройки персонализации и исходные правила сохранены.

Проверки:66/66 unit+RTL tests, lint/typecheck/content/build PASS; реальные Docker/HTTP/terminalQA PASS наLinuxx86_64. Последний clean-install/scan/export результат смотреть TESTING. Static ARM64 compatibility подтверждена поOCI+lockfile, не поphysicalMac. Browserrelay отказал: E2E/screenshots/WebKit/a11y/offline/Lighthouse не выполнены.

Команды: npm run doctor; npm run local:setup; npm run check; npm run labs:build; npm run agent; npm run test:terminal; npm run test:lab; npx playwright install chromium webkit; npm run test:e2e. Web127.0.0.1:4173, productionpreview4180, agent127.0.0.1:4318. Control+C останавливает процессы; npm run labs:clean -- --confirm удаляет только собственные временные лаборатории. Нет зависимости от hostкаталога/workspace: одноимённый путь внутри Linux намеренный.

Открыто: physicalMac/iPhone/browseracceptance, cloudAuth/RLS/queue, fullmastery/exams/bossXP/achievements/ranks, PTY/importevidence, fullincidents/career/advancedcontent. Локальный результатне независимаясертификация. Сохраняются существующие no-spoiler/no-fake-progress/no-secrets/no-prod/no-cost требования. Нетполнойдословной 1–54 спецификации, невыдумыватьпропуски.

Следующая задача: на Mac подтвердить установку,66 тестов,2labsARM64, затемPlaywrightdark/light320..1440/screenshotreview/backup/lesson2tasks/dailyplanner/notes/tickets. Исправить обнаруженные дефекты отдельным коммитом. Далее evidence/boss gate → безопасныйterminal/import → isolatedAuth/RLS/sync →career; не начинать это до локальной стабильности.

Действия пользователя: скачать bundle, установить Node24/Git и DockerDesktopARM64 дляlabs, выполнить команды переноса изLOCAL_SETUP_MACOS, открыть проект в локальномCodex. Облачная задача после подготовки экспорта завершается без новых больших функций.

На этом Mac из корня проекта используй `export PATH="$PWD/.git/local/bin:$PATH"` для подготовленных Node и npm. После установки и запуска Docker Desktop выполни `npm run labs:build`, `npm run test:lab` и `npm run test:terminal`. Затем проверь перенос валидной резервной копии в чистый профиль и продолжи интеграцию терминала.
