# Compose стенд NEXUS

Реальные сервисы — Python HTTP-приложение, Nginx и CNCF Distribution Registry. Сеть internal, публикаций портов, Docker socket и bind mounts нет. Контейнеры работают с UID 1000, read-only root, без capabilities, с ограничениями CPU/RAM/PID. Registry хранит данные во временной tmpfs; после удаления стенда они исчезают.

Сборка: docker build -t devops-academy-compose:1 labs/compose.

Приёмка: npm run test:compose. Она создаёт отдельный Compose-проект, ждёт healthchecks, проверяет ответ через Nginx на v1, v2 и после rollback на v1, записывает и читает blob Registry и удаляет собственный проект в finally. Проверенный Registry digest хранится в registry-image.txt. Для первого запуска загрузи указанный образ через docker pull.

Это инженерная приёмка стенда. Сценарий compose-release теперь доступен в агенте и даёт XP за исправление реального Nginx 502. Для его приёмки используй npm run test:compose:agent. lab.yaml меняет только старт proxy, создавая ошибочный upstream в /tmp/learner.conf. Агент проверяет метки владения контейнерами и сетью перед сбросом и удалением. npm run test:registry дополнительно проверяет полный OCI image manifest, получение объектов по digest и исполнение полученного образа Docker для архитектуры среды сборки (amd64 или arm64). Публикация ученического приложения реализована отдельным сценарием release-publish. Каждый автозачёт относится только к контракту выбранного сценария.

## Учебная публикация приложения

Сценарий release-publish переиспользует этот образ и Compose, но создаёт собственный проект. Ученик запускает publish-release.py publish v2 в терминале proxy. Это публикует настоящий HTTP-образ и пишет план с digest. Агент получает проверенный архив непосредственно из stdout неизменяемого verifier, не читая ученический tar из /tmp. После загрузки контейнер v2 обязан использовать именно полученный image ID. Для зачёта требуется возврат исходного image ID v1 и история HTTP v1→v2→v1.

Целевые проверки — npm run test:publish и node scripts/acceptance/publish.mjs. Вторая использует настоящий браузер и xterm, проверяет автоматический импорт digest и отсутствие повторных XP. Проверка двух архитектур требует отдельных запусков.
