-- TURÂTH 0.9 · Retrait des limites d'usage. Aucun Kamil, Dollu, séance ou wird n'est touché.
-- Tant qu'un de ces modules s'en sert, il continue de fonctionner, mais sans aucune limite. Quand plus aucun ne s'en sert, tout disparaît.
-- Pour remettre les limites : community-garde.sql.
begin;
drop view if exists turath_private.garde_etat;
drop table if exists turath_private.garde_plafonds,turath_private.garde_connexions,turath_private.garde_totaux,turath_private.garde_sel;
do $$begin
 if exists(select 1 from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in('public','turath_private') and p.proname not like 'garde\_%' and p.prosrc~'garde_(passe|rend)') then
  create or replace function turath_private.garde_passe(p_quoi text,p_poids bigint default 1) returns boolean language sql immutable set search_path='' as 'select true';
  create or replace function turath_private.garde_rend(p jsonb,p_quoi text default 'etats-lu') returns jsonb language sql immutable set search_path='' as 'select p';
  revoke all on function turath_private.garde_passe(text,bigint),turath_private.garde_rend(jsonb,text) from public,anon,authenticated;
 else
  drop function if exists turath_private.garde_rend(jsonb,text),turath_private.garde_passe(text,bigint);
 end if;
end$$;
drop function if exists turath_private.garde_pris(text,integer),turath_private.garde_cle();
commit;
