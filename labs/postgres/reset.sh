#!/bin/sh
set -eu
if [ -f /workspace/data/PG_VERSION ]; then pg_ctl -D /workspace/data -m fast -w stop; fi
find /workspace -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
initdb -D /workspace/data -U learner --auth-local=trust --auth-host=reject --no-locale >/dev/null
pg_ctl -D /workspace/data -l /workspace/server.log -o "-k /workspace -c listen_addresses='' -c shared_buffers=16MB -c max_connections=8" -w start >/dev/null
createdb academy
psql -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE nodes (id integer primary key, name text not null, status text not null check(status in ('ok','failed')));
INSERT INTO nodes VALUES (1,'garage','ok'),(2,'city drive','failed'),(3,'cloud','failed');
SQL
touch /workspace/.academy-ready
