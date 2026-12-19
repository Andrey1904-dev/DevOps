-- Stop client writes first. Retain every account and snapshot for recovery.
begin;
drop trigger if exists check_pages_login on auth.users;
drop function if exists academy_private.check_pages_login();
revoke all on public.academy_pages_progress from public, anon, authenticated;
revoke insert(snapshot), update(snapshot) on public.academy_pages_progress from authenticated;
alter table public.academy_pages_progress set schema academy_private;
commit;
