#!/bin/sh
set -eu
cp /opt/academy/nginx.conf /tmp/learner.conf
sed -i 's/app:8080/app:8089/' /tmp/learner.conf
exec nginx -c /tmp/learner.conf -g 'daemon off;'
