# Архитектурные решения
## ADR-001: независимая база и локальная эксплуатация
2026-11-30. /workspace не содержал Git checkout. Создан /workspace/devops-academy; remote отсутствует. Предыдущие репозитории не менялись. Внешние сервисы/production не создавались. Сначала локальный учебный цикл; Supabase будет добавлен по Phase 4 после реальной проверки RLS и стоимости.
## ADR-002: модульный монолит
Правила assessment/XP/review/planner пока в packages/domain, schema в packages/content-engine; пакеты без реализации не создаются. Один React app и отдельный loopback агент. Контент в JSON+Markdown. UI читает contentBlocks Markdown из JSON; Markdown-файлы служат редактируемой читабельной копией. Дублирование — известный долг: нужен единый pipeline Markdown→catalog. Сейчас validator блокирует расхождение текста блоков с Markdown.
## ADR-003: зависимости по работающей функции
React 19, Vite 8, TS 6.0.3 — совместимый набор на дату реализации (TS 7.0.2 npm latest не поддерживается typescript-eslint 8.74, peer <6.1; выбран последний поддерживаемый stable TS6); exact версии и package-lock зафиксированы. Использованы Router, Tailwind4, Lucide, Query, Dexie, Zod, react-markdown/remark-gfm. Zustand пока не нужен: state локально или Query/IndexedDB. RHF, Recharts, Flow, CodeMirror, xterm и shadcn не установлены до соответствующей функции; текущие нативные формы и семантические контролы избегают пустых обёрток. Это отложенное применение стека, не отказ от целевых компонентов.
## ADR-004: проверка не равна mastery
Три закрытых вопроса проверяют начальное понимание, XP один раз по lessonId. Skill confirmation и профессиональное повышение отсутствуют до полной evidence модели. Открытые альтернативные задачи имеют ручные критерии. Локальные данные и импорт не являются независимой сертификацией.
## ADR-005: безопасный локальный агент раньше PTY
Docker доступен в тестовой Linux среде, что позволило проверить настоящий checker и изоляцию. Local UI + Terminal команда docker exec работает без HTTPS→loopback обходов. Встроенный xterm/PT Y и PWA import ещё отсутствуют. Не подменять их симуляцией.
## ADR-006: offline shell production-only
Build генерирует версионированный Service Worker со списком assets/content bundle. Navigation network-first/offline index fallback, static cache; activate удаляет только старые academy caches. Это оболочка, а не cloud sync queue. Dev не регистрирует SW. Реальная браузерная offline проверка обязательна до релиза.
## ADR-007: master specification preservation
MASTER_SPEC.md содержит исполнимую выжимку, не дословный исходник. Полное пользовательское сообщение остаётся источником приоритета. Дословное сохранение исходных 54 разделов остаётся открытой задачей, не скрывается.
## Проверенные официальные источники
Загружены https://vite.dev/guide/, https://react.dev/learn, https://supabase.com/changelog.md. Проверены Docker run/Node HTTP docs в лабораторной работе; официальные источники 3 уроков вернули HTTP200. Supabase пока не реализован, поэтому changelog не используется как доказательство работающего Auth/RLS. Бесплатные тарифы/региональная доступность ещё не проверены; сервис не выбран и не создан.
