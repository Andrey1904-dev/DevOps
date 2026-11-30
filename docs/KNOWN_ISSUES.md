# Известные ограничения передачи

1. Первый учебный релиз и вся академия не готовы, хотя начальные 20 уроков интегрированы. Fullmastery/exams/ranks/achievements/bossreward gate, incident engine, career и продвинутые главы впереди.
2. Cloud отсутствует: SupabaseAuth/Postgres migrations/RLS/sync/queue/account isolation ещё не реализованы и не проверены. Локальные данные редактируемы и не независимая сертификация. Два аккаунта/RLS не проверялись.
3. Нет xterm/PTY и PWA lab-evidence import. Реальный безопасный вариант — localagent+Terminal/dockerexec. Экспорт агента неподписанный; нельзя присваиватьXP за произвольный JSONpassed:true.
4. Реальные Docker/HTTP/terminal проверки выполнены на Linuxx86_64. OCI/nativepackages подтверждают наличие ARM64 вариантов, а не исполнение на M4. Физический Mac/iPhone остаются обязательной локальной проверкой.
5. Browser preview relay недоступен в облаке. Chromium/WebKit/screenshots/visual/a11y/Lighthouse/productionoffline/iOSinstall не выполнены. Подготовленные Playwright tests могут выявить проблемы при первом локальном запуске.
6. Большой initialJS (~1.13MB доgzip) из-за встроенного каталога. LazyMarkdown есть, дальнейшее route/content splitting и измерение нужны после функциональной приёмки. Lighthouseпоказатели неизвестны.
7. Dailyplanner распределяет доступные задачи, breaks/fatigue/rest; measuredpace/forecast API есть, но реальные study-session observations пока не собираются глобально. Прогноз даты честно недоступен без evidence. Это не законченная адаптивность.
8.20 тикетныхшаблонов умеют сохранять наблюдения/отчёт awaiting-review; это не полноценный центр инцидентов с независимой приёмкой. Отчёт не выдаёт skill/XP.
9. Finalchecker проверяет только handoff. Промежуточные create/copy/read области проверяются вручную. Лаборатории временные, TTL30min, session15min; долгой практике нужны сохранение заметок/новая попытка, pause/resume ещё нет.
10. IndividualJSON+Markdown дублируют тексты, validator контролирует совпадение; полный Markdown→metadata compiler ещё не выделен. Git-каталог собирается воспроизводимо, но семантику текста проверяет редактор.
11. Нет дословного MASTER_SPEC1–54 в файлах; сохранены честно обозначенная выжимка и дополнения 55–68/002/daily/003. Не выдумывать пропуски и не обнулять реализованные решения.
12. Remote не настроен. CIфайлы подготовлены, remoteActions не запускался; перенос черезbundle. Production/платные ресурсы/реальные секреты не использовались.

Исправления этой сессии: дополнительный охват вопросов и термины, нет раннего RAMдистрактора, literal printfescape, конечныйlabimage/setup, отсутствие ложного intermediatechecker, согласованные пути навигации, сохранение XP/hints, dailydefault и безопасные portablecommands. Остаточные общие wrong-answer feedback и качество отвлекающих вариантов желательно улучшать после наблюдений реального ученика, не выдавая quizzes за практическую квалификацию.
