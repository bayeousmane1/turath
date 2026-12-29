-- Annule community-tawfeex.sql : l'application revient à ce qu'elle était, avec community_market et community_forum.
-- Rien n'est effacé : les publications, les réponses, les réactions, les photos et les voix restent dans la base et dans l'espace de fichiers.
-- Une réponse que plusieurs membres ont signalée reste cachée : l'équipe la retrouvera dans sa file à la remise.
-- Relancer community-tawfeex.sql remet tout en marche, comptes compris.
begin;
do $$ begin if exists(select from auth.users where id between '00000000-0000-4000-8000-000000000000'::uuid and '00000000-0000-4000-8000-0000000000ff'::uuid and email like '%.test') then
 raise exception 'Retire d''abord les comptes d''exemple : community-tawfeex-exemples-revert.sql.'; end if; end $$;
-- Les fonctions de l'ancienne application redeviennent exactement ce qu'elles étaient, sauf un code de refus que l'hébergeur relançait sans fin.
do $$ begin if to_regprocedure('turath_private.tawfeex_anciennes(boolean)') is not null then perform turath_private.tawfeex_anciennes(false); end if; end $$;
create or replace view public.community_directory with (security_invoker=true) as
 select p.user_id,p.display_name,p.bio,p.languages,turath_private.is_verified(p.user_id) as verified
 from public.community_profiles p where p.directory_visible;
drop policy if exists report_review_read on public.report_reviews;
create policy report_review_read on public.report_reviews for select to authenticated using((select turath_private.can_moderate()) or exists(select 1 from public.community_reports r where r.id=report_id and r.reporter_id=(select auth.uid())));
drop trigger if exists tawfeex_etape on turath_private.market_orders;
do $$ declare t text; begin
 foreach t in array array['market_reactions','forum_answers','forum_votes','forum_replies','forum_follows','answer_requests','market_orders','market_reviews','market_posts','community_members','forum_flags','forum_reply_flags'] loop
  if to_regclass('turath_private.'||t) is not null then execute format('drop trigger if exists tawfeex_apres on turath_private.%I',t); end if;
 end loop;
end $$;
drop policy if exists tawfeex_deposer on storage.objects;
drop policy if exists tawfeex_retrouver on storage.objects;
drop policy if exists tawfeex_effacer on storage.objects;
drop index if exists public.tawfeex_noms;
drop view if exists turath_private.tawfeex_utiles;
drop function if exists public.tawfeex(text,jsonb),turath_reader.tawfeex(text,jsonb),turath_private.tawfeex_rend(jsonb),turath_private.tawfeex_recu(jsonb),turath_private.tawfeex_au_doigt(),turath_private.tawfeex_trafic(),turath_private.tawfeex_plein(),turath_private.tawfeex_regir(text,jsonb,uuid),turath_private.tawfeex_a_faire(uuid),turath_private.tawfeex_plaintes(uuid),
 turath_private.tawfeex_agir(text,jsonb,uuid),turath_private.tawfeex_lire(text,jsonb,uuid),turath_private.tawfeex_paroles(uuid[],uuid,uuid[]),turath_private.tawfeex_cartes(uuid[],uuid,uuid[],boolean),
 turath_private.tawfeex_fichiers(jsonb),turath_private.tawfeex_joindre(jsonb,uuid,integer),turath_private.tawfeex_depot(),turath_private.tawfeex_apres(),
 turath_private.tawfeex_libres(jsonb,uuid),turath_private.tawfeex_inutiles(uuid),turath_private.tawfeex_relever(),turath_private.tawfeex_delais(),turath_private.tawfeex_commandes(uuid[],uuid),turath_private.tawfeex_avis_de(uuid,uuid[],timestamptz,integer),
 turath_private.tawfeex_proches(text,uuid,uuid[],boolean,text),turath_private.mots_cherches(text),turath_private.texte_net(text),turath_private.signes(text),
 turath_private.tawfeex_avertir(uuid,text,uuid,uuid,uuid),turath_private.tawfeex_merite(uuid),turath_private.tawfeex_recompte(uuid),turath_private.tawfeex_abonnes(uuid),turath_private.tawfeex_etape(),
 turath_private.tawfeex_montre(text),turath_private.tawfeex_actifs(),turath_private.tawfeex_anciennes(boolean),turath_private.tawfeex_avant(text,jsonb,boolean,text),
 turath_private.tawfeex_limites(),turath_private.tawfeex_formule(text),turath_private.tawfeex_parts();
drop view if exists turath_private.tawfeex_posts,turath_private.tawfeex_reponses,turath_private.tawfeex_auteurs;
drop function if exists turath_private.tawfeex_ensemble(uuid,uuid),turath_private.tawfeex_exemples(),turath_private.tawfeex_exemple(uuid);
commit;
