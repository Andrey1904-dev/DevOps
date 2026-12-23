# Передача локальному Codex — ТЗ №003

## 23.12.2026 · NEXUS 3.2 Final r1 · Windows

Windows 11 x86-64, 16 ГБ. Следующий шаг после отдельного согласования среды — [WSL2 Ubuntu](LOCAL_SETUP_WINDOWS.md), свежий клон локальной ветки в Linux и один стенд first-day-files с проверкой отрицательного случая, успеха и возврата квитанции. Далее проходить [остальные работы](LABORATORIES.md) по одной. На Mac используется [отдельное руководство](LOCAL_SETUP_MACOS.md). Не переносить зависимости или образы между ОС.

[Результаты и ограничения аудита](WINDOWS_AUDIT.md) · [Точка входа](../README.md)

---

**Архив.** Ниже сохранены сведения о предыдущих ревизиях.

## 20.12.2026 · Telegram для NEXUS

Локальный прогон bash telegram/local-test.sh собирает собственный вариант Pages и временный стенд без реального Telegram. Доступ к секретам тесту не нужен. По окончании контейнеры остановлены. [Статус и ограничения](NEXUS_TELEGRAM.md)

## 20.12.2026 · Объяснения для старта с нуля

Гостевой просмотр http://127.0.0.1:4186/DevOps/ из .local/zero/site. При остановке запустить из корня python3 -m http.server 4186 --bind 127.0.0.1 --directory .local/zero/site. У приложения рабочий адрес Auth, синтетические входы в этом превью не выполнять. Старый порт 4183 показывает прежний кандидат. [Матрица и ограничения](ZERO_EXPLANATIONS.md)

## 19.12.2026 · Единый маршрут NEXUS

Гостевое превью из .local/missions/site на 127.0.0.1:4183/DevOps/. Изолированный стенд аккаунтов остановлен. Превью использует адрес рабочего Auth, для синтетических входов нужно локальное зеркало. [Проверки и ограничения](NEXUS_MISSIONS.md)

## 19.12.2026 · Вход на Pages

Готовая статика только для проверки в .local/auth/candidate. Тестовые службы остановлены. Публичный сайт и настройки Supabase не менялись. [Проверки и ограничения](PAGES_AUTH.md)

## 19.12.2026 · NEXUS 3.2 r1

Ветка browser-release 49f293a на http://127.0.0.1:4181/DevOps/ . Не смешивать профили разных адресов и сборок. В отдельной копии тестовой истории проверены повторный импорт и продолжение. Оригинальные рабочие копии и личный профиль оставлены без изменений. [Сборки, команды и ограничения](NEXUS_R1.md)

## Точная точка продолжения
Ветка **feat/personalization**. Состояние передачи фиксируется Git-меткой **transfer-ready-2026-11-30**; её полный hash: `git rev-parse transfer-ready-2026-11-30`. Точный финальный hash также предоставлен в отчёте и файле TRANSFER_INFO.txt рядом с bundle. Предыдущий подтверждённый базовый коммит — e3a8dbc. Remote не настроен, push/production не выполнялись. Bundle сохраняет все ветки и историю; Git-метка исключает необходимость угадывать состояние по облачному разговору.

Обязательное чтение: AGENTS, MASTER_SPEC, SPEC_002, LOCAL_SETUP_MACOS, ARCHITECTURE, CONTENT_STANDARD, CURRICULUM, WORLD_AND_NARRATIVE, PERSONALIZATION, PROGRESS, BACKLOG, ACCEPTANCE, KNOWN_ISSUES, TESTING. Полного дословного исходника MASTER_SPEC1–54 в файлах нет; выжимка честно помечена. Доступные требования, дополнения 55–68, ежедневный режим и ТЗ 002/003 сохранены. Не выдумывать отсутствующие формулировки и не откатывать прогресс из-за этого.

## Архитектура и реальные функции
React/Vite/strict TypeScript6.0.3/Router/Tailwind, Query, Zod, Dexie local-first. Чистые движки в packages/domain, content schema в content-engine. UI ещё преимущественно в main.tsx; новые Planner/Tickets/MissionBrief/PersonalizationSettings вынесены отдельно. Не переписывать рабочую архитектуру ради переноса.
20 опубликованных начальных уроков,40 объективных quiz-заданий,60 карточек,160 ступеней подсказок;40 ручных альтернатив, не считая их автоматически проверенными. Individual JSON+Markdown — источники; order.json задаёт последовательность, index.json — собранный каталог. compile-content формирует метаданные навыков/миссий и каталог; CI проверяет отсутствие необъяснённого расхождения.160 тематических контекстов 40 общих заданий не являются 160 новыми уроками.
Движок отображает обе проверки каждого урока. Все текущие assessment IDs нужны для статуса «теория изучена». XP10 за первый успех в теме начисляется один раз; старая награда не исчезает при добавлении нового вопроса. Сохранение истории/selected answers/version/variant/hints/AI, review без фиктивной первой попытки, notes/bookmarks/reading position, snapshot export и atomic additive restore. Max hints сохраняется через смену контекста/версии/restore.
Рабочие тикеты:20 шаблонов запросов по урокам, prerequisites, история наблюдений и отчёт в IndexedDB. Отчёт получает awaiting-review, не автоматическое подтверждение навыка/XP. Это не полный инцидентный движок P1–P4.
Ежедневный planner: default180 мин×7, presets120/180/240, персональные дни/отдых, перерывы 50/10, распределение доступных theory/practice/lab/review, fatigue review, без штрафов. Старые schedule безmode трактуются как 2/2; новые defaultdaily. Pure measured-pace/forecast engine есть, но глобального измерения study sessions/подтверждённых evidence пока нет: UI не придумывает скорость и карьерную дату.
Персонализация 6 режимов/4 тона/profanity switch/story/explanation/mission style работает. Default dark+profanity — явное требование. Оригинальная NEXUSвселенная,5 организаций/6 персонажей, ноль сюжетных GTA VI спойлеров. Интересы не навыки. Юмор не направлен на незнание ученика и реальные трагедии.

## Лаборатории и терминал
Две реальные лаборатории: navigation-files и first-day-files. Последняя — связанный handoff filesystem scenario с созданием/копией/переносом/чтением/безопасным удалением и сохранностью исходников. Проверяется конечное состояние, не точная команда; symlink/hardlink подмены отклоняются. Reset/readiness/limits/cleanup работают на Linux.
Агент Node/TS только 127.0.0.1:4318, one-time pairing5min/session15min, Host/Origin/CSRF/rebinding protections и lockout. Фиксированный allowlist, no host shell/API/Docker socket/home mounts/privileged; network none, CPU0.5/RAM128MiB/PID32/tmpfs16MiB/TTL30min. На Mac DockerDesktop предоставляет Linux VM; это не эмуляция systemd полной ОС.
**Встроенного xterm/PTY нет.** Работает безопасный отдельный local UI + настоящий docker exec из Terminal. Экспорт lab evidence неподписанный личный, импорт в PWA и независимое подтверждение не реализованы. Не начислять XP за произвольно импортированный passed:true.
Промежуточные /academy/create/copy/read упражнения проверяются вручную; final checker покрывает только /academy/handoff. Не засчитывать final автоматически за все промежуточные задачи. Итоговая миссия есть как учебный материал+реальный checker; полный boss engine с per-skill результатами/achievement/100XP ещё не готов.

## Что проверено
В этой сессии: baseline48, затем 66/66 unit/content/domain/planner/security/storage/RTL тестов, lint/typecheck,20lesson content/mission validation и production build. Реальные Docker/HTTP тесты обеих лабораторий и terminal-content script PASS на Linux x86_64. Bootstrap doctor PASS. Ubuntu закреплённый OCI index содержит linux/arm64 и amd64. Lockfile содержит native darwin-arm64 packages Vite/Tailwind/esbuild. Это static/manifest совместимость, не физический Mac тест.
Итоговые команды и результаты чистой установки/security/export описаны в PROGRESS/TESTING. Remote GitHub CI не запускался. Browser preview relay неоднократно отказал; Chromium/WebKit/visual/a11y/offline-install/physical iPhone/M4/Lighthouse не выполнены и должны быть первыми локальными проверками. Сборка имеет warning большого JS (~1.13MB до gzip), показатели Lighthouse неизвестны.

## Supabase и незавершённое
Supabase Auth, реальные PostgreSQL migrations/RLS/cloud sync/queue/account isolation пока отсутствуют. Никаких существующих проектов/БД/секретов не использовано. Не имитировать аккаунт. Между Mac/iPhone пока ручной backup; новыеorigin создают отдельный локальный профиль.
Не готов первый релиз: browser/mobile/offline приёмка, cloud, полная mastery evidence/exams/ranks/achievements, полноценный boss reward flow и incident center, PTY/import доказательств, career vacancies/interviews/projects, adaptive observations остаются открытыми.40quiz и 20 текстов не доказывают профессиональное освоение. Полная академия до DevSecOps впереди.

## Первый локальный шаг
1. Не менять код до `npm run doctor` и `npm run local:setup`.
2. `npm run check`, `npm run labs:build`, `npm run test:terminal`, `npm run test:lab` на ARM64.
3. `npx playwright install chromium webkit`, `npm run test:e2e`; открыть screenshots, исправить реальные дефекты на 320..1440/dark/light; физический iPhone и production4180 offline проверить отдельно.
4. Проверить backup/restore и старое 2/2/newdaily, оба задания урока и сохранение max hints.
5. Сохранить fixes/tests/docs отдельным локальным коммитом. Затем — полноценная evidence model и итоговая boss приёмка; после неё безопасная real terminal/import интеграция, Auth/RLS новой изолированной среды, cloud sync, career. Не переходить к новым большим фазам до стабильности текущего этапа.

Текущая облачная задача заканчивается передачей. Для локального Codex действуют исходные разрешения: обычные локальные файлы/deps/tests/commits разрешены; расходы/production/real secrets/старые проекты/данные/security weakening требуют отдельного согласования. Не запрашивать подтверждение для каждой обратимой правки.

## 2026-12-12 — локальный маршрут NEXUS

Перед изменениями прочитай [стандарт мини-тем](LEARNING_DESIGN.md). На этом Mac рабочие файлы лежат в основном проекте, а последовательность коммитов — в .local/terraform-review. Сначала сравни файлы, не делай reset. На другом компьютере расположение копии может отличаться.

Для ученического прохода используй [руководство](../labs/service-route/GUIDE.md). Терминальная версия проверена через локальную пару сокетов. В отдельном финале проверь расхождение с контрактом, объяснение до изменения, два новых ответа и соответствие трёх ID. Смысл текста оценивается вручную. Не публикуй папку попытки.

Для проверки реального браузера из корня проекта в обычном терминале Mac с имеющимися зависимостями и Chromium:

```sh
PATH="$PWD/.git/local/bin:$PATH" node_modules/.bin/playwright test tests/e2e/service-route.spec.ts --project=chromium --reporter=list
```

Проверка использует собственный браузерный контекст. В рабочей среде удалось только обнаружить тест через --list. Chromium завершался SIGTRAP, порт 4173 был недоступен. Не засчитывать этот сценарий до реального прогона. Для режима --linux нужны работающий локальный Docker и готовый базовый образ. Успех на Mac без Docker не подтверждает Linux.

## 2026-12-12 — единая приёмка NEXUS

В обычном терминале Mac из корня проекта с установленными зависимостями, Chromium, локальным Docker и готовым базовым образом devops-academy-compose:1 выполнить одну команду.

```sh
bash scripts/accept-nexus.sh
```

Сценарий вызывает только один тест Playwright в чистом контексте без GUI, снимков и трассы. Затем независимо запускает автоматическую проверку существующей лаборатории через Linux. Нужны два нулевых кода. При отказе одного этапа сохранить его ошибку. Не засчитывать обнаружение теста, jsdom или socketpair за живой прогон. Не переносить технический результат в XP ученика.

Docker использует временные контейнеры без сети, портов и каталогов хоста. Проверяются ответы изнутри по loopback, отклонение собранного образа с неверной версией, ID при возврате v1 и свежие доказательства для двух каналов. Образы без тегов могут остаться в кеше. Общая очистка не выполняется.

## 2026-12-12 — где искать результат приёмки

Новые запуски scripts/accept-nexus.sh сохраняют отдельные каталоги в .local/nexus-acceptance. До повторного запуска проверь самый новый каталог. summary.txt появляется после обоих этапов. При прерывании смотри chromium.status и журналы chromium.log, linux.log. Для браузера проверь chromium.json скриптом scripts/check-nexus-result.py. Не засчитывай старый общий test-results/.last-run.json или один лишь запуск браузера. Для прогонов до этой правки итоговые коды были только в терминале.
