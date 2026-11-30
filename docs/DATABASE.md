# Хранилища и целевая база
## Текущее состояние
Облачная база не создана, Supabase не настроен. SQL migrations и RLS ещё не реализованы и не проверены. Никакие существующие БД не изменялись.
IndexedDB `devops-academy-v1`, Dexie version1:
- events: PK id, indexes lessonId/occurredAt; immutable quiz event id/type/lessonId/assessmentId/time/correct/hintLevel/usedAI.
- settings: PK id, value; name, schedule, lastLesson, note:<lessonId>, bookmark:<lessonId>, position:<lessonId>.
- reviews: PK id, lessonId index, state с датами/interval/history.
Экспорт snapshot readonly transaction; импорт Zod + атомарная rw transaction. События merge по UUID с отказом при конфликте; настройки additive без перезаписи локальных значений, reviews объединяют историю и последнее расписание. Это персональные редактируемые данные, не независимая сертификация.
## Следующая облачная задача
Источник identity auth.users. Не создавать свои пароли. Сначала schema profiles/settings/event attempts/review/notes/bookmarks/sync; Git content хранить по ID/version без копирования всех текстов. Каждая пользовательская таблица должна иметь user_id FK с delete cascade/явной retention, RLS ownership SELECT/INSERT/UPDATE WITH CHECK и нужные индексы. Append-only attempts/XP не UPDATE через клиент. Сервер выводит XP, проверяет allowed transitions; публика не получает права писать итоги.
Перед миграциями прочитать текущую Supabase документацию, создать новую временную среду, проверить оба направления RLS двумя пользователями: own CRUD allowed, other read/write denied, owner reassignment denied. Также проверить anon и grants, idempotency, offline merge, restore. Полный список сущностей остаётся в MASTER_SPEC; нормализация и разрешённые операции должны быть описаны вместе с реальной миграцией.
