create table public.academy_backups (user_id uuid primary key references auth.users(id) on delete cascade, snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'), saved_at timestamptz not null default now());
alter table public.academy_backups enable row level security;
revoke all on public.academy_backups from anon, authenticated;
grant select, insert, update on public.academy_backups to authenticated;
create policy read_own on public.academy_backups for select to authenticated using ((select auth.uid()) = user_id);
create policy insert_own on public.academy_backups for insert to authenticated with check ((select auth.uid()) = user_id);
create policy update_own on public.academy_backups for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
