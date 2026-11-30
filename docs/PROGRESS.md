# Фактический прогресс — 2026-11-30

**Последняя сессия:** персонализация55–68, 48/48 тестов. Подробности в конце журнала; ранние результаты ниже относятся к первой сессии.

Фаза 0 и Phase 1: foundation и реализованный вертикальный сценарий с тремя эталонами; браузерная приёмка остаётся открытой. Первый учебный релиз не достигнут.

## Реализовано
- Новый независимый Git-репозиторий в /workspace/devops-academy. Старые проекты и базы не затрагивались, remote отсутствует.
- React/Vite/TypeScript6.0.3, Router/Tailwind/Query/Dexie/Zod, exact dependencies/lockfile, ESLint и CI workflow. TS7 отклонён из-за реального peer-конфликта с typescript-eslint, обход peer checks не применялся.
- Адаптивный dashboard, академия/урок, карта кампании, начальные skills/review/planner/career/settings, темы, реальные нулевые показатели. Незавершённые части обозначены, фиктивной авторизации/терминала/аналитики нет.
- 3 содержательных урока, 3 объективные проверки, 12 подсказок, 9 карточек, 3 открытых альтернативных задачи с ручными критериями. Все 7 уникальных официальных ссылок вернули HTTP200 при проверке.
- Attempts с выбранным ответом/версией/подсказкой/AI, persistent max hint, idempotent XP, notes/bookmarks/reading position/manual mentor export. Quiz не подтверждает практику.
- Review initial state без фиктивной попытки, реальные ответы меняют интервалы/историю. Начальный 2/2 planner с датой/часовым поясом/нагрузкой, не полноценная адаптация.
- Полный snapshot export и атомарный additive restore events/settings/reviews. Конфликты не удаляют историю и не приводят к частичному импорту.
- Production Service Worker/manifest/offline shell, lazy Markdown. Реальный browser offline ещё не проверен.
- Реальный loopback Docker-агент, pairing/session/Host/Origin/rate lockout, одна воспроизводимая файловая лаборатория. Terminal workflow пока manual docker exec, не xterm.

## Реально выполненные проверки
- `npm run lint` — PASS.
- `npm run typecheck` — PASS.
- `npm test` — 35/35 в 5 файлах (domain14/content6/storage10/agent4/UI1).
- `npm run validate-content` — PASS, 3 урока, включая проверку соответствия блоков Markdown/JSON; провал блокирует build.
- `npm run build` — PASS. Main593.68KB/181.90KB gzip, lazy Markdown164.22KB/49.18KB gzip. Warning main>500KB остаётся; Lighthouse не запускался.
- `npm run test:lab` — PASS на настоящем Docker: initial/wrong fail, correct/alternative pass, reset, inspect isolation; HTTP auth/Host/Origin/pair/reuse/lockout/health/lifecycle, execution-error отдельно от negative result.
- Реальный Docker build и multiarch manifest проверены агентом. Mac M4 физически не проверен.
- `npm audit --audit-level=high` — 0 известных уязвимостей на момент прогона.
- `docker run --rm -v /workspace/devops-academy:/repo:ro zricethezav/gitleaks:v8.24.2 dir /repo --no-banner --redact` — no leaks found, ~1.20MB scanned.
- `git diff --check` — PASS; после staged review повторяется перед коммитом.

## Непроверенное / отсутствующее
sites-preview relay дважды не смог открыть 4173, в том числе после корректировки dev port. Playwright Chromium/WebKit E2E/visual/a11y подготовлены, но не запускались. Нет screenshots/Lighthouse/iPhone/M4/offline-install proof. RTL/jsdom не заменяет layout QA.
Нет Supabase Auth/RLS/cloud sync/queue, PTY/xterm, mastery/exams, полноценного карьерного трекера и полного контента. Внешние ресурсы не создавались, production не опубликован, расходов нет. MASTER_SPEC содержит честно помеченную выжимку исходного сообщения.

## Следующая задача
Восстановить доступный browser preview и пройти подготовленные E2E/mobile/a11y/screenshots. Исправить дефекты, завершить приёмку вертикального среза, затем расширять законченную стартовую главу и реальную практику по BACKLOG.

# Сессия 2 — персонализация55–68 (2026-11-30)
Продолжение существующего кода, baseline e987bac, новая ветка feat/personalization. Никакие работающие модули не переписаны и данные не удалены.
Реализовано: профиль интересов и6 режимов подачи,4 тона с отдельным profanity switch (default dark+profanity),3 стиля объяснений, плотность сюжета и форма обращения; persistence/export/restore. Первые3 урока персонализированы:12 контекстов4 организаций, характеры Виктора/Макса/Сергея, бизнес-причина, common contracts и общий checker. Экран кампании использует утверждённые сюжетные оболочки, будущие главы честно обозначены запланированными. Terms/техническая теория сохранены, добавлены аналогии с границами. Variant ID сохраняется в новых событиях; старые совместимы. Смена темы не сбрасывает hints/не дублирует XP. При restore подсказки объединяются максимумом.
Обновлены MASTER_SPEC (нормативные55–68), CURRICULUM/CONTENT_STANDARD/DESIGN_SYSTEM/BACKLOG/ACCEPTANCE; новые WORLD_AND_NARRATIVE/PERSONALIZATION. Всего по-прежнему3 законченных урока,3 quiz,9 review cards и1 отдельная лаборатория; тематические варианты не выданы за новые уроки/компетенции. Спойлерный игровой контент не используется.
Проверки: lint/typecheck,48/48 tests и build+content/mission validation PASS. RTL подтверждает save→применение professional automotive→другой контекст с сохранённым hint. Новый Playwright сценарий подготовлен, не выполнен: очередной sites-preview relay4173 timeout. Browser/mobile/physical devices не проверены. Новых зависимостей/секретов/внешних ресурсов нет, Docker logic не менялась.
Открыто: полная персонализация всей программы, самостоятельные дополнительные инциденты/боссы/история событий, CITY DRIVE контент, cloud profile/sync. Следующая задача — browser acceptance после восстановления preview, затем следующая законченная стартовая глава с теми же техническими gates. Первый релиз и вся академия ещё не готовы.
