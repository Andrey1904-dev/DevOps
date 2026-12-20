-- Candidate only. Depends on 202612190001_pages_progress. No login credential in DDL.
begin;
create role nexus_worker nologin noinherit;
create schema nexus_chat;
revoke all on schema nexus_chat from public, anon, authenticated;
grant usage on schema nexus_chat to nexus_worker;

create table nexus_chat.runtime (
 singleton boolean primary key default true check(singleton),
 username text check (username ~ '^[A-Za-z0-9_]{5,32}$'),
 cursor_id bigint not null default 0,
 polled timestamptz
);
insert into nexus_chat.runtime default values;
create table nexus_chat.links (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 chat bigint unique check(chat>0),
 code_hash bytea unique,
 expires timestamptz,
 enabled boolean not null default false,
 paused boolean not null default false,
 resume_note boolean not null default false,
 zone text not null default 'Asia/Yekaterinburg',
 at_time text not null default '19:00' check(at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 weekdays text not null default '12345' check(weekdays ~ '^[1-7]{1,7}$'),
 last_active timestamptz,
 study_days date[] not null default '{}',
 last_exam text,
 exam_at timestamptz,
 review_index int not null default 0,
 check ((chat is not null and code_hash is null and expires is null)
     or (chat is null and code_hash is not null and expires is not null and not enabled))
);
-- No messages, raw identifiers or study records in the short-lived delivery guard.
create table nexus_chat.sent (
 account_key bytea not null, recipient_key bytea not null,
 local_day date not null, reserved timestamptz not null,
 fingerprint bytea not null, template text not null,
 primary key(account_key, local_day), unique(recipient_key, local_day)
);
create index sent_retention on nexus_chat.sent(reserved);
alter table nexus_chat.links enable row level security;
alter table nexus_chat.runtime enable row level security;
alter table nexus_chat.sent enable row level security;
revoke all on all tables in schema nexus_chat from public,anon,authenticated;
grant select,update on nexus_chat.runtime to nexus_worker;
grant select,update,delete on nexus_chat.links to nexus_worker;
grant select,insert,delete on nexus_chat.sent to nexus_worker;
create policy worker_runtime on nexus_chat.runtime to nexus_worker using(true) with check(true);
create policy worker_links on nexus_chat.links to nexus_worker using(true) with check(true);
create policy worker_sent on nexus_chat.sent to nexus_worker using(true) with check(true);

-- Only linked users and their mission stages, never the full snapshot or receipts.
create function nexus_chat.steps(recipient bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
 select p.snapshot->'steps' from nexus_chat.links l
 join public.academy_pages_progress p on p.user_id=l.owner_id
 where l.chat=recipient
$$;
revoke all on function nexus_chat.steps(bigint) from public,anon,authenticated;
grant execute on function nexus_chat.steps(bigint) to nexus_worker;

-- No caller-supplied user, chat, date, progress or credential.
create function public.nexus_telegram(action text, mission text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 uid uuid := auth.uid();
 instant timestamptz := clock_timestamp();
 code text;
 bot text;
 link nexus_chat.links%rowtype;
begin
 if uid is null or (auth.jwt()->>'email') collate "C" !~ '^[a-z0-9][a-z0-9_]{2,31}@nexus-academy[.]invalid$'
    or (auth.jwt()->>'email') is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false'
    or not exists(select 1 from auth.sessions s where s.user_id=uid and s.id=(auth.jwt()->>'session_id')::uuid)
 then raise insufficient_privilege; end if;
 if action='unlink' then
   delete from nexus_chat.links where owner_id=uid;
   return '{"linked":false}'::jsonb;
 end if;
 if action in ('study','exam') then
   if action='exam' and (mission is null or mission !~ '^[a-z0-9-]{1,48}$') then raise invalid_parameter_value; end if;
   update nexus_chat.links set last_active=instant,
     study_days=array(select distinct day from unnest(study_days || array[(instant at time zone zone)::date]) day
                       where day>=(instant at time zone zone)::date-6 order by day),
     last_exam=case when action='exam' then mission else last_exam end,
     exam_at=case when action='exam' then instant else exam_at end
   where owner_id=uid and chat is not null;
   return '{}'::jsonb;
 end if;
 select username into bot from nexus_chat.runtime where polled>instant-interval '2 minutes';
 if action='issue' then
   if bot is null then raise exception 'offline'; end if;
   code:=replace(gen_random_uuid()::text,'-','');
   insert into nexus_chat.links(owner_id,code_hash,expires)
   values(uid,sha256(convert_to(code,'UTF8')),instant+interval '5 minutes')
   on conflict(owner_id) do update set code_hash=excluded.code_hash,expires=excluded.expires
   where nexus_chat.links.chat is null;
   if not found then raise exception 'already linked'; end if;
   return jsonb_build_object('code',code,'bot',bot,'linked',false);
 elsif action='status' then
   select * into link from nexus_chat.links where owner_id=uid;
   return jsonb_build_object('linked',link.chat is not null,'bot',bot,
    'pending',coalesce(link.expires>instant,false),
    'enabled',coalesce(link.enabled and not link.paused,false));
 else raise invalid_parameter_value; end if;
end $$;
revoke all on function public.nexus_telegram(text,text) from public,anon,authenticated;
grant execute on function public.nexus_telegram(text,text) to authenticated;
commit;
