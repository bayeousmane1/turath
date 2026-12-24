-- Base d'essai vide : le strict nécessaire de Supabase pour installer community-kamil.sql. À ne jamais lancer en production.
drop schema if exists turath_private cascade;
drop function if exists public.community_kamil(text,jsonb);
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema turath_private;
revoke all on schema turath_private from public;
create function turath_private.is_staff() returns boolean language sql stable as 'select false';
revoke all on function turath_private.is_staff() from public;
