-- Retire le catalogue des wirds publié. Les carnets déjà copiés sur les appareils restent lisibles.
begin;
drop function if exists public.community_wirds(text,jsonb);
drop table if exists turath_private.wird_catalog;
commit;
