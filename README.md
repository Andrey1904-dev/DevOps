# DevOps Academy
Русская образовательная платформа с нуля до DevSecOps. Новая независимая кодовая база. **Текущий этап — foundation/vertical slice, не полный продукт и не первый учебный релиз.**

## Локальный запуск
Нужен Node.js 24 и npm 11. Установлены точные версии; lockfile в Git.

```sh
npm ci
npm run dev
```

Приложение: http://localhost:4173. В managed Codex использовать `sites-preview start /workspace/devops-academy`; preview relay в текущей сессии не запустился, браузерная проверка пока не подтверждена.

```sh
npm run typecheck
npm test
npm run validate-content
npm run build
npm run test:e2e
```

Последняя команда требует Chromium/WebKit (`npx playwright install --with-deps chromium webkit`) и рабочего browser preview. Не считать подготовленные E2E пройденными.

## Что реализовано
- Три содержательных начальных урока, объективные теоретические проверки, четыре подсказки и разбор.
- Локальная история попыток в IndexedDB, идемпотентный XP, начальные повторения.
- Заметки, закладки, ручной контекст наставника для ChatGPT.
- График 2/2 и настраиваемый часовой пояс, карта последующей программы.
- Отдельный реальный Docker-агент и одна лаборатория. Запуск и ограничения: [LABORATORIES](docs/LABORATORIES.md).

```sh
docker build -t devops-academy-navigation:1 labs/navigation-files
npm run agent
```

Локальное сопряжение: код из terminal, http://127.0.0.1:4318. Агент не открывается публично. Встроенного xterm пока нет; команды исполняются вручную в настоящем Terminal внутри контейнера. Учебные файлы временные.

## Данные и честные границы
Supabase/Auth/cloud sync не настроены. Сейчас данные доступны только этому браузеру; экспортируйте резервную копию в настройках. Очистка browser storage удаляет локальные данные. Теоретический quiz не подтверждает практический навык. Ранги учебные; зарплата/трудоустройство не гарантируются.
Service Worker формируется только production build; offline-тест в браузере ещё требуется. Наставник работает ручным копированием контекста, без API. На iPhone Docker недоступен.

Продолжение: [PROGRESS](docs/PROGRESS.md), [BACKLOG](docs/BACKLOG.md), [HANDOFF](docs/HANDOFF.md), [MASTER_SPEC](MASTER_SPEC.md).
