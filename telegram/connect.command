#!/bin/zsh
set -eu
echo 'NEXUS · только новый токен из BotFather после отзыва старого.'
echo 'Введи его в скрытом поле Связки ключей и повтори при запросе. В чат ничего отправлять не нужно.'
/usr/bin/security add-generic-password -U -a nexus-worker -s devops.academy.nexus.telegram -w
echo 'Сохранено в Связке ключей. Бот ещё не запущен.'
