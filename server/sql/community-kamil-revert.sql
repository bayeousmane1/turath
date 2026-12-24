-- Retire le Khatm Kamil en ligne. Le mode sans Internet de l'application continue de fonctionner.
begin;
drop function if exists public.community_kamil(text,jsonb);
drop function if exists turath_private.kamil_reply(uuid,bytea,integer),turath_private.kamil_person(uuid,bytea,jsonb),turath_private.kamil_age(timestamptz),
 turath_private.kamil_phone(text),turath_private.kamil_bump(uuid,integer[],boolean),turath_private.kamil_next(uuid),turath_private.kamil_round(uuid,integer),
 turath_private.kamil_state(uuid,jsonb,bytea,boolean),turath_private.kamil_readers(uuid),turath_private.kamil_link(text),
 turath_private.kamil_token(jsonb,text),turath_private.kamil_text(text,integer),turath_private.kamil_int(jsonb,text);
drop table if exists turath_private.kamil_salt,turath_private.kamil_limits,turath_private.kamil_devices,turath_private.kamil_parts,
 turath_private.kamil_rounds,turath_private.kamils;
commit;
