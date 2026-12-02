# Точка продолжения ТЗ №013

Ansible подключён к агенту как ansible-config, автозачёт и 40 XP однократно. Теперь 18 сценариев включая 3 экзамена, уроков 62. Ученический site.yml проверяется реальным выполнением, повтором без изменений и исправлением drift. Compose пока инженерный стенд без ученического автозачёта.

Проект ~/Projects/devops-academy, main. Подготовленный PATH — .git/local/bin и ~/.docker/bin. Пользовательский запуск — «Открыть академию.command», остановка — «Остановить академию.command».

Актуальны 62 урока и 17 сценариев агента, включая 3 экзамена. Supabase принят ранее, повторная перестройка не нужна.

Новые инженерные стенды: labs/compose и labs/ansible. Сборка Dockerfile в каждом каталоге, команды приёмки npm run test:compose и npm run test:ansible. Для Compose нужен образ Registry из labs/compose/registry-image.txt. Проверены healthchecks, Nginx, v1→v2→v1, blob Registry; Ansible — желаемое состояние, идемпотентность и drift repair. Это ещё не ученические сценарии агента.

Продолжить интеграцию этих стендов с заданиями и автозачётом. Затем проект/экзамен Junior DevOps. CI-примеры находятся в content/examples/ci. GitLab runner не запускался. UTM пока отложен; сведения о клоне в labs/vm/README.md.
