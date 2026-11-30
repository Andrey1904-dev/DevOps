# DevOps Academy local lab agent

Реальный экспериментальный loopback-агент. Запуск из корня: `npx tsx apps/lab-agent/src/server.ts`. Подробная инструкция, модель угроз, ограничения и реально выполненные проверки: [LABORATORIES](../../docs/LABORATORIES.md).

Не открывайте порт 4318 наружу, не проксируйте его в облако и не отключайте проверку Origin/Host. PWA не имеет прямого доступа к агенту; его интерфейс открывается отдельно. Не запускайте до освоения prerequisites лаборатории. Доказательства имеют источник personal-local-agent и не подтверждают независимую квалификацию.


Каталог: `navigation-files` и `first-day-files`. Перед запуском соберите оба образа:

```sh
docker build -t devops-academy-navigation:1 labs/navigation-files
docker build -t devops-academy-first-day:1 labs/first-day-files
npm run test:lab
```

Для итоговой миссии выберите её в локальном интерфейсе; контейнер `devops-academy-first-day`. `labId` в JSON API выбирает только фиксированный разрешённый образ, произвольных Docker команд нет. Default без labId остаётся `navigation-files`.
