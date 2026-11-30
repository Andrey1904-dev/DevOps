# Подготовка развёртывания
Production не опубликован. Внешние ресурсы не создавались; расходы 0. Основной кандидат Cloudflare Pages, альтернатива GitHub Pages; актуальные тарифы и региональные условия ещё требуют проверки.
Build: Node24, npm ci, npm run validate-content, npm run build. Output dist/. SPA требует fallback всех client routes на index.html; для Cloudflare Pages добавить redirects (подготовлен в public). На GitHub Pages history-router требует отдельного fallback/base решения — пока не поддерживается без доработки.
Service Worker регистрируется только production build и HTTPS/localhost. Безопасные headers в public/_headers; после настройки хостинга проверить фактические ответы. Не считать файл гарантией примененных headers.
Supabase env не задан, клиент не подключается. Не добавлять service_role или секреты в VITE_*; будущий publishable key публичен по назначению, защита через RLS. Production deploy требует отдельного согласования пользователя по исходному ТЗ.
Preview managed: sites-preview start /workspace/devops-academy. В текущей сессии relay не открыл 4173 дважды; маршрут браузерного preview отсутствует. Не объявлять интерфейс визуально проверенным.
Перед релизом: browser E2E/visual/mobile/a11y/offline, физические Mac/iPhone, cloud Auth/RLS/sync, security/backup audit, полная проверка стартовой главы и отдельное разрешение на deployment.
