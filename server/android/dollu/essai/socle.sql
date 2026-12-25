-- Base d'essai vide : le strict nécessaire de Supabase pour installer community-dollu.sql. À ne jamais lancer en production.
drop function if exists public.community_dollu(text,jsonb);
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema if not exists turath_private;
revoke all on schema turath_private from public;
