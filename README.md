# DevOps Academy

[Начать обучение](https://andrey1904-dev.github.io/DevOps/) · [Карьерный центр](https://andrey1904-dev.github.io/DevOps/career/) · [Стандарт обучения](docs/LEARNING_DESIGN.md)

На Pages нажми «Начать» или «Продолжить». Для 42 мини-тем Docker не нужен. Цель — Junior DevOps с возможностью начать младшим Linux-администратором. В карьерном центре 12 навыков, задания и вопросы для пробного интервью.

На подготовленном Mac из корня проекта запусти `bash scripts/learn.sh` и открой [локальную академию](http://127.0.0.1:4173/). Для первой живой лаборатории см. [инструкцию](docs/LOCAL_SETUP_MACOS.md#первый-запуск). Техническая приёмка для занятий не требуется.

## Отдельная тренировка с сервисом NEXUS

[Руководство ученика](labs/service-route/GUIDE.md) · [Итоговая передача смены](content/lessons/admin-support.md)

Когда маршрут предложит запустить сервис, из корня проекта выполни `python3 labs/service-route/run.py`. Для этого режима нужны только Python 3.9+ и файлы проекта. В приложении открой «Практикум NEXUS». Четыре этапа каждой мини-темы относятся к этому маршруту. Состояние остального курса учитывается отдельно.

## Первичная настройка проекта

Для новичка на MacM4: [LOCAL_SETUP_MACOS](docs/LOCAL_SETUP_MACOS.md). Для локального Codex: [LOCAL_HANDOFF](docs/LOCAL_HANDOFF.md) и готовый [CONTINUE_PROMPT](docs/CONTINUE_PROMPT.md).

Node24 LTS/npm11, затем из каталога репозитория:

```sh
npm run doctor
npm run local:setup
npm run dev
```

Сайт: http://127.0.0.1:4173. Cloud checkout и Sites preview не требуются. Docker нужен только лабораториям, аккаунт/API/платный хостинг не нужен. Переменные окружения для локального обучения не обязательны; `.env.example` без секретов.

## Что работает

- 20 законченных начальных уроков: IT/профессии/компьютер/CPU/RAM/накопители/ОС/процессы/файлы/клиент-сервер/интернет/Linux/VM-контейнер/setup/terminal/navigation/create/copy-move/read-delete/финальная файловая миссия.
- 40 объективных вопросов,60 review cards,4ступени помощи на вопрос; ручные альтернативы и объяснения не засчитываются автоматически.
- IndexedDB история, идемпотентный XP, несколько проверок урока, notes/bookmarks/reading position, snapshot export и атомарное восстановление.
- 20 рабочих тикетов с историей/отчётом awaiting-review, без фиктивного подтверждения компетенций.
- Ежедневный план2–4часа/default3×7, отдых/перерывы/усталость;2/2опционален, старые настройки не удалены.
- Персонализация6режимов/4тона/отдельная лексика, оригинальный NEXUSсюжет; тематика не меняет проверку и сложность.
- Две реальные изолированные Docker-лаборатории, loopback агент с сопряжением; встроенного xterm пока нет, используется настоящий Terminal/docker exec.

## Команды качества и лабораторий

```sh
npm run check
npm run labs:build
npm run agent
npm run test:terminal
npm run test:lab
npx playwright install chromium webkit
npm run test:e2e
npm audit --audit-level=high
```

Агент: http://127.0.0.1:4318, одноразовый код в Terminal. Сначала изучите команды и условия соответствующего урока. Подробнее: [LABORATORIES](docs/LABORATORIES.md).

Остановка: Control+C в окнах сайта/агента. Безопасная дополнительная очистка:

```sh
npm run labs:stop
npm run labs:clean -- --confirm
```

Удаляются только временные контейнеры двух известных лабораторий с проверкой ownership. Никакого общего Docker prune или удаления пользовательского прогресса.

## Контент и перенос

Источники: individual JSON+Markdown в content/lessons; порядок в content/curriculum/order.json. После авторской правки:

```sh
npm run compile-content
npm run check
```

Не публиковать поверхностный материал ради количества. `/workspace/academy` — путь **внутри учебного Linux**, не обязательный host checkout. Host paths относительные/вычисляются от scripts.

После сохранённого чистого коммита `npm run export:project` создаёт Git bundle с историей и исходный tar.gz в `.local/export`. Remote сейчас не настроен. Перенос фиксирует tag `transfer-ready-2026-11-30`; Node/Docker приложения и пользовательский IndexedDB в bundle не входят. Прогресс экспортируйте отдельно в настройках.

## Открытые ограничения

Supabase Auth/RLS/cloud sync/queue ещё нет. Mac/iPhone пока обмениваются backup вручную. Нет полной mastery/exam/boss rewards/achievements/career/incident/PTY системы. Browser relay в облаке недоступен; физические MacM4/iPhone, visual/a11y/WebKit/production offline ещё требуют локальной приёмки. Service Worker генерируется, но это не доказательство проверенного offline. Не объявляйте релиз готовым по одной сборке.

Факты и следующая задача: [PROGRESS](docs/PROGRESS.md), [BACKLOG](docs/BACKLOG.md), [HANDOFF](docs/HANDOFF.md).
