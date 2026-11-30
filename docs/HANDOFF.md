# Передача контекста — 2026-11-30

**Актуально:** ветка feat/personalization, 48/48 тестов; следующие задачи и новые файлы — в разделе «Актуализация после дополнения55–68» ниже. Исходная запись первой сессии сохранена как история.

## Где продолжать
/workspace/devops-academy, ветка main, независимая база, remote не задан. В начале новой задачи читать AGENTS.md, MASTER_SPEC.md, PROGRESS.md, BACKLOG.md и git status. Исходные репозитории/БД не изменялись. Не перепроектировать работающие модули.

## Фаза и последняя работа
Foundation/Phase1 с реализованным end-to-end local learning и 3 эталонными уроками; browser acceptance не выполнен, первый релиз не готов. Последняя задача: интеграция контента/UI/domain/агента, исправление педагогических ошибок (показ terms/sources/interview, постоянный max hint, answer/version evidence, no fake review), transactional restore, документация, финальные проверки и локальный коммит.

## Файлы и решения
apps/web/src/main.tsx — маршруты и React UI; storage.ts — Dexie и backup schema; Markdown.tsx lazy; styles.css — темы/адаптивность. packages/domain — immutable events/XP/review/2-on2-off; packages/content-engine — Zod/DAG/content checks. content/lessons — 3 JSON+Markdown эталона. labs/navigation-files и apps/lab-agent — реальный loopback Docker workflow. scripts — validation/offline build. tests и CI — gates.
Полная навигация работает, но career/campaign/skills честно показывают только начальное состояние и план без выдуманных features. Native forms вместо RHF/shadcn пока; Flow/Recharts/xterm/CodeMirror отложены до working feature. TS6.0.3 выбран после peer-конфликта TS7/typescript-eslint. Нет force/legacy-peer-deps. Markdown body duplication проверяется validator; единый compiler ещё нужен.
MASTER_SPEC — исполнимая выжимка, не дословная копия 54 разделов. Оригинальное пользовательское сообщение приоритетно; дословное сохранение ещё открыто.

## Проверки
lint/typecheck/content/build PASS. npm test35/35: domain14/content6/storage10/security4/RTL1. Docker real integration + HTTP integration PASS, initial/wrong/correct/alternative/reset/resources/security. npm audit zero advisories. Gitleaks8.24.2 no leaks. Build warning main593.68KB остаётся, Markdown lazy164.22KB. Отчёт PROGRESS содержит реальные команды.
E2E Playwright подготовлен, но НЕ запущен: sites-preview relay4173 timeout дважды. Нет screenshots/WebKit/physical M4/iPhone/Lighthouse/offline/install. Не выдавать RTL/Docker Linux за эти проверки.

## Запуск
```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run validate-content
npm run build
docker build -t devops-academy-navigation:1 labs/navigation-files
npm run agent
npm run test:lab
```
Web4173. Managed preview: sites-preview start /workspace/devops-academy, открывать только возвращённый URL. При инфраструктурном отказе не обходить relay. Агент http://127.0.0.1:4318, одноразовый код stdout5min, session15min, lab TTL30min. Лабораторные команды требуют будущих Linux уроков и не назначаются новичку из первых3 тем. Тестовые контейнеры/сервер завершены; локальный образ оставлен для повторного теста.
В другом подходящем окружении/CI: npx playwright install --with-deps chromium webkit; npm run test:e2e. Remote GitHub CI ещё не запускался.

## Следующее
1. Рабочий browser preview → E2E/визуальная приёмка 320..1440/dark/light/ошибки/long text/a11y.
2. Исправить наблюдаемые проблемы, добавить production-offline browser case, проверить backup через browser.
3. После Phase1 acceptance — полноценная следующая глава до ~20 стартовых уроков и расширение real labs; не генерировать ради количества.
4. PTY/xterm/evidence import и security tests; mastery/exams/alt task verification.
5. Новая Supabase среда после проверки тарифа/региона и разрешения на ресурсы при необходимости; Auth/RLS двумя пользователями/синхронизация. Ничего не подключено, секретов нет.

## Git и разрешения
Все исходники и docs включаются в локальный коммит этой сессии; незакоммиченных изменений после завершения быть не должно (проверить git status). Hash смотреть git log -1. Рабочая директория не production. Нет разрешения на production deploy/расходы/real secrets/старые repo/глобальные настройки. Текущая локальная работа не требует участия пользователя.

# Актуализация после дополнения55–68
Текущая ветка **feat/personalization**, baseline e987bac. Последняя задача — работающая персонализация первых3 уроков + профиль + сохранение/restore и документы; не начинать заново. Все изменения этой сессии должны быть сохранены локальным коммитом, final hash — git log -1. Перед завершением git status должен быть пустым.
Новые исходники: packages/domain/src/personalization.ts (schema/default/tone/theme), packages/content-engine/personalization.ts (contract validation/selection/canonical checker/eligibility), content/personalization/{missions,explanations}.json, apps/web/src/{PersonalizationSettings,MissionBrief}.tsx. main/storage/domain events дополнены без удаления старой истории. Setting key personalization входит в backup v1, optional variantId сохраняет совместимость. Hint storage общая по task/version; restore теперь берёт максимум, чтобы не уменьшать раскрытую помощь.
Документы WORLD_AND_NARRATIVE/PERSONALIZATION обязательны к чтению вместе с исходными инструкциями. MASTER_SPEC дополнен нормативными55–68; исходные1–54 всё ещё выжимка. Default dark+profanity соответствует прямому выбору пользователя; professional и profanity off поддерживаются независимо. Без спойлеров GTA VI и насмешек над незнанием. Контекст не меняет навыки, tools, complexity, criterion, самостоятельность и XP.
Реальные проверки: lint/typecheck/build/content+mission validation PASS,48/48 tests. Новый RTL тест профиля и варианты/checker/backup tests. Playwright сценарий расширен, но НЕ запущен — повторный relay4173 timeout. Browser QA не выполнен; не обходить preview инфраструктуру. Docker/lab integration не повторялась, код агента неизменен; предыдущий результат PASS исторический.
Сейчас3 урока/12 контекстов/3 quiz/9cards/1 отдельная Dockerlab. Не считать варианты новыми уроками или новым независимым evidence. Полный incident engine, персонажи на всей программе, боссы, CITY DRIVE реальные сценарии, облако и20уроков ещё впереди. Выбор формата incident в настройках — подача задачи, не готовая multi-step lab.
Следующее: восстановить browser preview → подготовленные Chromium/WebKit/mobile/a11y/reload/profile tests → исправления → продолжение законченной стартовой главы. Действия пользователя/разрешения для текущей локальной работы не нужны. Ничего не публиковалось, расходов нет.
