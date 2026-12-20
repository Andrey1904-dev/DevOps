#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
for image in postgres:16 supabase/gotrue:v2.199.0 postgrest/postgrest:v12.2.12; do docker image inspect "$image" >/dev/null; done
for port in 4191 45670 45671 45672 45673;do
 if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null;then echo "Port $port busy";exit 1;fi
done
mkdir -p .local
folder=$(mktemp -d "$PWD/.local/nexus-telegram.XXXXXX")
network="nexus-notify-$$"
cleanup(){
 for pid in ${site_pid:-} ${proxy_pid:-};do kill "$pid" 2>/dev/null || true;done
 for cid in $(docker ps --filter label=nexus.test="$network" -q);do docker stop "$cid" >/dev/null;done
 docker network rm "$network" >/dev/null
}
(
 cd browser-release
 ../node_modules/.bin/tsc --ignoreConfig --noEmit --target ES2022 --module ESNext --moduleResolution Bundler --jsx react-jsx --skipLibCheck --strict --resolveJsonModule --allowImportingTsExtensions --types vite/client,node apps/web/src/pages.tsx vite.config.ts
 ../node_modules/.bin/vite build --outDir "$folder/static/DevOps"
)
ln -s "$PWD/browser-release/content" "$folder/content"
ln -s "$PWD/packages" "$folder/packages"
python3 - "$folder" <<'PY'
import os,sys,pathlib,re
root=pathlib.Path.cwd()
os.chdir(sys.argv[1])
code=(root/'browser-release/audit.py').read_text().replace('../packages/','packages/')
exec(compile(code,'audit.py','exec'))
for f in [*pathlib.Path('static/DevOps').rglob('index.html'),*pathlib.Path('static/DevOps/assets').glob('*.js')]:
 text=f.read_text().replace('https://diepjfzehaxqrklormgw.supabase.co','http://127.0.0.1:45670')
 f.write_text(re.sub(r'sb_publishable_[A-Za-z0-9_-]+','local-test',text))
PY
docker network create "$network" >/dev/null
trap cleanup EXIT
export POSTGRES_PASSWORD=$(openssl rand -hex 18)
export GOTRUE_JWT_SECRET=$(openssl rand -hex 32)
export GOTRUE_DB_DATABASE_URL=postgres://postgres:$POSTGRES_PASSWORD@nxpg:5432/postgres?search_path=auth
export PGRST_DB_URI=postgres://postgres:$POSTGRES_PASSWORD@nxpg:5432/postgres
export PGRST_JWT_SECRET=$GOTRUE_JWT_SECRET
export PGOPTIONS="-c search_path=public"
docker run --rm --label nexus.test="$network" --name "${network}-pg" --network-alias nxpg -p 127.0.0.1:45673:5432 --network "$network" -d --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD postgres:16
for i in {1..25}; do docker exec "${network}-pg" pg_isready -h 127.0.0.1 -U postgres >/dev/null && break; sleep 1;done
docker exec -i "${network}-pg" psql -U postgres -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true),'')::jsonb $$;

create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true),'')::json->>'sub')::uuid $$;
grant usage on schema auth to authenticated;
SQL
docker run --rm --label nexus.test="$network" -d --name "${network}-auth" --network "$network" -p 127.0.0.1:45671:9999 -e GOTRUE_DB_DATABASE_URL -e GOTRUE_JWT_SECRET -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:45670/auth/v1 -e GOTRUE_SITE_URL=http://127.0.0.1:4191/DevOps/ -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_PASSWORD_MIN_LENGTH=6 -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_LOG_LEVEL=error supabase/gotrue:v2.199.0
docker run --rm --label nexus.test="$network" -d --name "${network}-rest" --network "$network" -p 127.0.0.1:45672:3000 -e PGRST_DB_URI -e PGRST_JWT_SECRET -e PGRST_DB_ANON_ROLE=anon -e PGRST_DB_SCHEMAS=public postgrest/postgrest:v12.2.12
for i in {1..25}; do curl -fsS http://127.0.0.1:45671/health >/dev/null 2>&1 && break; sleep 1;done
query(){ docker exec -i "${network}-pg" psql -q -U postgres -v ON_ERROR_STOP=1; }
query <supabase/migrations/202612190001_pages_progress.sql
query <supabase/migrations/202612200001_nexus_chat.sql
export NEXUS_TEST_PASSWORD=$(openssl rand -hex 20)
echo "alter role nexus_worker login password '$NEXUS_TEST_PASSWORD'; notify pgrst,'reload schema';" | query
unset GOTRUE_JWT_SECRET PGRST_JWT_SECRET POSTGRES_PASSWORD GOTRUE_DB_DATABASE_URL PGRST_DB_URI
node telegram/test/proxy.mjs &
proxy_pid=$!
python3 -m http.server 4191 --bind 127.0.0.1 --directory "$folder/static" >/dev/null 2>&1 &
site_pid=$!
sleep 1
node browser-release/check-account.mjs
node browser-release/check-account.mjs --webkit
node telegram/test/flow.ts
query <telegram/rollback.sql
echo "Migration rollback OK"
