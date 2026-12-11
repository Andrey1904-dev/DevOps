# Kubernetes 5.1–5.3: продолжение одного сервиса

Источник `distinguished-sre/learning` @ `cfaf1980f7021b3a7d0a79abc23f42cee48f2724`, уроки [5.1](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/01-why-k8s-cluster.md), [5.2](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/02-pods-deployments.md), [5.3](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/03-services-dns.md). Сверены 90 quiz с ключами/объяснениями, 36 открытых эталонных ответов, практика и три break-скрипта. Внешние скрипты не исполнялись: они меняют kubeconfig, Deployment и Service в предполагаемом kind-кластере. Лицензия на перенос текста, кода, квизов и визуалов не установлена.

## 5.1 — кластер и контекст

- Источник учит желаемому состоянию, control plane/kubelet, Namespace, kind и kubectl context. [Kubernetes components](https://kubernetes.io/docs/concepts/overview/components/) и [контексты](https://kubernetes.io/docs/tasks/access-application-cluster/configure-access-multiple-clusters/) подтверждают модель. Автор сообщает kind 0.33.0/kubectl 1.37.1 и прямо отмечает, что кластер и `break.sh` не запускались. На нашем Mac доступен kubectl 1.36.1, но `current-context is not set`: живого кластера нет. **Отложить** создание кластера до продолжения после первого локального релиза; kind потребует Docker-ресурсы и образ узла, но не платный аккаунт. Не обращаться к неизвестному кластеру.

## 5.2 — Pod и Deployment

- Источник разбирает Pod, ReplicaSet, Deployment, label/selector, image pull, `logs`, `exec`, `port-forward` и самовосстановление. [Kubernetes Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) подтверждает связь Deployment и ReplicaSet. Автор статически проверял манифесты, запуск Pod в кластере не делал. Наш `kubectl create deployment ... --dry-run=client -o yaml` **воспроизведён** только как генерация локального манифеста; запуск/replicas/rollout **не проверены**. В Academy уже есть один HTTP-сервис и Registry; **объединить** понятие того же digest в кластере с заключением `registry-release-lab`, не создавать параллельный сервис. Mac ARM64 совместим с клиентским CLI, образу нужен подходящий manifest.

## 5.3 — Service и DNS

- Источник учит selector, EndpointSlice, port/targetPort, ClusterIP, DNS, NodePort/LoadBalancer и изменение endpoint при замене Pod. [Kubernetes Service](https://kubernetes.io/docs/concepts/services-networking/service/) и [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) подтверждают связи. Автор отмечает статическую проверку манифеста без живого кластера. Наш `kubectl create service clusterip ... --dry-run=client -o yaml` **воспроизведён** только локально; DNS/endpoint/доступность **не проверены**. **Объединить** порядок диагностики контекст → Pod → selector → endpoints в заключение текущего выпуска, живую практику отложить до отдельного kind-стенда. Для ClusterIP не нужен платный сервис; LoadBalancer в публичном облаке может стоить денег и не входит в эту проверку.

В Academy обновлён существующий `registry-release-lab` как вход в продолжение, без нового сайта, курса или клонированных «Заметок». `compile-content`, `validate-content` и headless `/lesson/registry-release-lab` — **PASS**. Статус содержания — **подтверждено источником**; клиентский dry-run — **воспроизведено**, но это не живая приёмка Kubernetes. Отсутствие настроенного контекста — фактическая граница среды, не препятствие для независимого аудита следующих уроков.

## 5.4 — Ingress и Gateway

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/04-ingress-gateway.md): путь HTTP через controller, Host/path, Gateway/HTTPRoute, TLS и conditions. Проверены 30 quiz, 12 open-ответов, задания и `break/5.4/break.sh` чтением. Скрипт изменяет HTTPRoute/EnvoyProxy/Secret в кластере и не запускался. Автор прямо отмечает, что кластер не поднимался, а CRD Gateway не были проверены схемой; версии kind 0.33, Kubernetes 1.36, Gateway API 1.6.1 и Envoy Gateway 1.9.2 — заявления источника.
- [Kubernetes Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/) подтверждает необходимость контроллера и замороженность API; [Gateway troubleshooting](https://gateway-api.sigs.k8s.io/docs/concepts/troubleshooting/) — чтение conditions. **Объединить** понятие в продолжение `registry-release-lab`; живой Gateway и TLS в кластере **отложить**. Для локального kind платный балансировщик не нужен; публичный адрес может требовать оплачиваемый ресурс.

## 5.5 — состояние и PostgreSQL

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/05-storage-statefulset-postgres.md): PV/PVC/StorageClass, StatefulSet, постоянное имя Pod, жизненный цикл данных и backup. 30 quiz, 12 open-ответов и `break/5.5/break.sh` проверены чтением. Скрипт прямо предупреждает об удалении учебных данных; не запускался. Автор проверял PostgreSQL 18 в Docker и манифест статически, но не кластер.
- [StatefulSet](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/) подтверждает `volumeClaimTemplates` и настраиваемую retention policy. **Объединить** правило PVC ≠ backup с текущим сервисом, **отложить** живой StatefulSet/restore до отдельного кластера. В Mac ARM64 kind нужен совместимый образ и дисковое место; облачный PV может стоить денег, здесь его нет.

## 5.6 — ConfigMap и Secret

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/06-config-secrets.md): отделение настроек от образа, способы передачи ConfigMap/Secret, изменения и подключение к БД. 30 quiz, 12 open-ответов и `break/5.6/break.sh` просмотрены; скрипт меняет кластерные объекты, не выполнялся. Автор проверял манифесты статически и base64 локально, кластер не поднимал.
- [ConfigMap](https://kubernetes.io/docs/concepts/configuration/configmap/) предназначен для неконфиденциальных значений; [Kubernetes Secrets good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) указывает, что base64 не шифрование. **Объединить** различие в продолжение урока релиза; реальные Secret/RBAC и обновление Pod **не проверены**. Для локального понимания платные зависимости отсутствуют.

## 5.7 — probes и rollout

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/07-probes-resources-rollouts.md): readiness/liveness/startup, requests/limits, rolling update, остановка и rollback. 30 quiz, 12 open-ответов и `break/5.7/break.sh` прочитаны; он меняет Deployment и не запускался. Автор статически проверял манифест и локально воспроизводил OOM, но кластерный rollout не выполнял.
- [Kubernetes probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/) различает удаление Pod из трафика по readiness и рестарт по liveness. **Объединить** диагностический порядок в продолжение `registry-release-lab`; **отложить** live rollout/ресурсные лимиты до kind. Наличие правильной теории и headless отображения не доказывает обновление без простоя.

Два собственных раздела продолжения добавлены к тому же учебному сервису; `compile-content`, `validate-content`, headless `/lesson/registry-release-lab` — **PASS**. Статусы четырёх уроков: охват **подтверждено источником**, Kubernetes API/runtime **не проверены**. Нет копирования внешнего кода, квизов, текста или схем из-за неподтверждённой лицензии. Установка Envoy или публичного LoadBalancer не выполнялась.

## 5.8 — Job, CronJob, DaemonSet

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/08-jobs-cronjob-daemonset.md): завершаемая работа, расписание, агент на узле и проверяемый backup. Прочитаны 30 quiz, 12 open-ответов, задания и `break/5.8/break.sh`; скрипт меняет CronJob и DaemonSet и не запускался. Автор проверял `pg_dump` в Docker и манифесты статически, но не кластер.
- [Kubernetes Job](https://kubernetes.io/docs/concepts/workloads/controllers/job/) описывает повторы; [CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) предупреждает, что запуск по расписанию приблизителен и задача должна быть идемпотентной; [DaemonSet](https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/) — Pod на выбранных узлах. **Объединить** выбор объекта и требование проверить восстановление бэкапа в продолжение существующего релиза. Живой CronJob/backup **отложить** до изолированного kind с собственными данными. Платный сервис не нужен.

## 5.9 — Helm

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/09-helm.md): chart/templates/values, рендер, release/revision, upgrade/rollback. Прочитаны 30 quiz, 12 open-ответов, задания и `break/5.9/break.sh`; скрипт меняет файлы учебного chart и не выполнялся. Автор сообщает локальный Helm 4.3.0 и `helm lint/template`, но установку в кластер не проверял.
- [Helm template](https://helm.sh/docs/helm/helm_template/) подтверждает локальный рендер, [Helm usage](https://helm.sh/docs/intro/using_helm/) — управление release. У нас Helm CLI не установлен: **не проверено** даже локальное исполнение. **Объединить** границу рендера в продолжение урока, **отложить** chart и release до действующего кластера. В первом маршруте нужен один Compose-релиз, не вторая система выпуска; локальный Helm не требует платного сервиса.

## 5.10 — Kustomize

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/10-kustomize.md): base/overlay, patch, изображения, generators, build/diff/apply. Прочитаны 30 quiz, 12 open-ответов, задания и `break/5.10/break.sh`; скрипт правит учебный overlay и не запускался. Автор сообщает локальный kubectl 1.37.1 и Kustomize 5.8.1; кластерного apply не было.
- [Kubernetes Kustomize guide](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/) различает локальную сборку и применение. На Mac kubectl 1.36.1: в одноразовых собственных base/overlay выполнено `kubectl kustomize`, имя Service изменилось на `dev-academy-demo` — **воспроизведено**. API-сервер, diff и apply **не проверены**. **Объединить** локальную проверку итогового манифеста в продолжение; кластерную практику отложить. Mac ARM64 пригоден, платного ресурса нет.

Один собственный раздел добавлен в `registry-release-lab`; `compile-content`, `validate-content`, headless учебный путь — **PASS**. Не путать рендер YAML с приёмкой Kubernetes. Лицензия на исходные материалы не подтверждена, копирования нет.

## 5.11 — HPA

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/11-scaling-hpa.md): requests/CPU, metrics-server, формула реплик, границы и диагностика. Прочитаны 30 quiz, 12 open-ответов, задания и `break/5.11/break.sh`; скрипт меняет HPA/Deployment и metrics-server, не запускался. Автор проверял только Helm render/schema, сам кластер не поднимал.
- [Kubernetes HPA](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) подтверждает зависимость CPU utilization от request и источника метрик. **Объединить** принцип в продолжение текущего выпуска; HPA и нагрузочный тест **отложить** до кластерного стенда. Для Mac ARM64 kind/metrics-server требуют ресурсов, платный сервис не нужен.

## 5.12 — RBAC, PSS, NetworkPolicy

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/12-k8s-security.md): API-права, ServiceAccount, Pod Security и сетевые политики. 30 quiz, 12 open-ответов, задания и `break/5.12/break.sh` просмотрены; скрипт правит объекты namespace, не исполнялся. Автор проверял шаблоны/схемы статически, но `auth can-i`, PSA и NetworkPolicy в кластере не проверял.
- [RBAC practices](https://kubernetes.io/docs/concepts/security/rbac-good-practices/) поддерживают минимальные права; [PSS](https://kubernetes.io/docs/concepts/security/pod-security-standards/) задаёт профили; [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/) зависит от реализации CNI. **Объединить** различие трёх границ в продолжение; реальные правила **отложить** до собственного кластера с поддержкой NetworkPolicy. Оплачиваемые сервисы не нужны для локального чтения.

## 5.13 — кластерная диагностика

- [Исходный урок](https://github.com/distinguished-sre/learning/blob/cfaf1980f7021b3a7d0a79abc23f42cee48f2724/devops/05-kubernetes/13-k8s-troubleshooting.md): context/namespace, Pod status, events, прежние логи, Service/Endpoint/Gateway и rollback. Прочитаны 35 quiz, 12 open-ответов, задания и `break/5.13/break.sh`. Скрипт меняет Deployment и Service; не запускался. Автор прямо отмечает отсутствие кластерного прогона и примерный формат выводов.
- [Kubernetes debug Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) подтверждает events и `logs --previous`. **Объединить** диагностический порядок в продолжение текущего релиза; живой инцидент/откат **не проверены**. У нас есть живая миссия восстановления в контейнерном стенде, но она не является проверкой Kubernetes. Mac ARM64 подходит для клиента kubectl, кластер требует отдельной среды.

Два собственных раздела продолжения добавлены к `registry-release-lab`; `compile-content`, `validate-content`, headless учебный URL — **PASS**. Все 13 уроков темы 5 теперь учтены с источниками, но живая кластерная практика остаётся **не проверена**. Лицензия на внешний текст, код, визуалы и квизы не подтверждена, копирования нет.
