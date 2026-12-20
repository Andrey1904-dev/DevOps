-- Only for an explicitly approved removal, after stopping the worker.
begin;
drop function public.nexus_telegram(text,text);
drop function nexus_chat.steps(bigint);
drop table nexus_chat.sent,nexus_chat.links,nexus_chat.runtime;
drop schema nexus_chat;
drop role nexus_worker;
commit;
