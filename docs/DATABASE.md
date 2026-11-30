# Локальное хранение и резервная копия

IndexedDB `devops-academy-v1`, Dexie version1:
- events: PK id, indexes lessonId/occurredAt; immutable quiz event id/type/lessonId/assessmentId/time/correct/hintLevel/usedAI.
- settings: PK id, value; name, schedule, lastLesson, note:<lessonId>, bookmark:<lessonId>, position:<lessonId>.
- reviews: PK id, lessonId index, state с датами/interval/history.
Экспорт snapshot readonly transaction; импорт Zod + атомарная rw transaction. События merge по UUID с отказом при конфликте; настройки additive без перезаписи локальных значений, reviews объединяют историю и последнее расписание. Это персональные редактируемые данные, не независимая сертификация.

В настройках можно войти по email и паролю заранее созданного личного аккаунта. Создай его в Supabase Authentication → Users. Таблица academy_backups хранит последний снимок пользователя, включая личные результаты Docker. SELECT, INSERT, UPDATE ограничены владельцем строки через RLS. Клиент использует только publishable key. Локальная работа и JSON-экспорт доступны без входа. Для новой копии проекта задай VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY в apps/web/.env.local.
