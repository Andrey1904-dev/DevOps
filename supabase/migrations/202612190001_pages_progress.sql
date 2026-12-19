-- Pages has no compatible representation in the full Academy backup.
begin;
create schema academy_private;
revoke all on schema academy_private from public, anon, authenticated;

-- GoTrue lowercases email. Keep legacy addresses outside the new namespace intact.
create function academy_private.check_pages_login() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if lower(btrim(new.email)) like '%@nexus-academy.invalid' then
    new.email := lower(btrim(new.email));
    if new.email collate "C" !~ '^[a-z0-9][a-z0-9_]{2,31}@nexus-academy[.]invalid$' then
      raise exception 'Invalid Academy login' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger check_pages_login before insert or update of email on auth.users
for each row execute function academy_private.check_pages_login();

create table public.academy_pages_progress (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 1,
  snapshot jsonb not null check (
    pg_column_size(snapshot) < 131072 and
    (jsonb_typeof(snapshot) = 'object' and snapshot -> 'version' = '1'::jsonb
    and jsonb_typeof(snapshot -> 'steps') = 'object'
    and jsonb_typeof(snapshot -> 'quizzes') = 'array'
    and jsonb_typeof(snapshot -> 'trail') = 'array'
    and jsonb_typeof(snapshot -> 'receipts') = 'object'
    and snapshot - array['version','steps','quizzes','trail','mode','scene','receipts'] = '{}'::jsonb) is true
  )
);
create function academy_private.pages_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end $$;
create trigger pages_revision before update on public.academy_pages_progress
for each row execute function academy_private.pages_revision();
alter table public.academy_pages_progress enable row level security;
revoke all on public.academy_pages_progress from public, anon, authenticated;
grant select, insert(snapshot), update(snapshot) on public.academy_pages_progress to authenticated;
-- Supabase anonymous sign-ins also run as authenticated. Require an
-- Academy email claim issued by Auth, never client-supplied user_metadata.
create policy pages_account on public.academy_pages_progress as restrictive
for all to authenticated
using (((select auth.jwt()) ->> 'email') collate "C" ~ '^[a-z0-9][a-z0-9_]{2,31}@nexus-academy[.]invalid$'
       and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false')
with check (((select auth.jwt()) ->> 'email') collate "C" ~ '^[a-z0-9][a-z0-9_]{2,31}@nexus-academy[.]invalid$'
       and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
create policy pages_select on public.academy_pages_progress for select to authenticated
using ((select auth.uid()) = user_id);
create policy pages_insert on public.academy_pages_progress for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy pages_update on public.academy_pages_progress for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
commit;
