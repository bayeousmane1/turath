-- Annule community-tawfeex.sql : l'application revient à ce qu'elle était, avec community_market et community_forum.
-- Rien n'est effacé : les publications, les réponses, les réactions, les photos et les voix restent dans la base et dans l'espace de fichiers.
-- Relancer community-tawfeex.sql remet tout en marche.
begin;
do $$ declare t text; begin
 foreach t in array array['market_reactions','forum_answers','forum_votes','forum_replies','forum_follows','answer_requests','market_orders','forum_flags','forum_reply_flags'] loop
  if to_regclass('turath_private.'||t) is not null then execute format('drop trigger if exists tawfeex_apres on turath_private.%I',t); end if;
 end loop;
end $$;
drop policy if exists tawfeex_deposer on storage.objects;
drop policy if exists tawfeex_retrouver on storage.objects;
drop policy if exists tawfeex_effacer on storage.objects;
drop function if exists public.tawfeex(text,jsonb),turath_reader.tawfeex(text,jsonb),turath_private.tawfeex_rend(jsonb),turath_private.tawfeex_regir(text,jsonb,uuid),
 turath_private.tawfeex_agir(text,jsonb,uuid),turath_private.tawfeex_lire(text,jsonb,uuid),turath_private.tawfeex_paroles(uuid[],uuid,uuid[]),turath_private.tawfeex_cartes(uuid[],uuid,uuid[],boolean),
 turath_private.tawfeex_fichiers(jsonb),turath_private.tawfeex_joindre(jsonb,uuid,integer),turath_private.tawfeex_depot(),turath_private.tawfeex_apres(),
 turath_private.tawfeex_avertir(uuid,text,uuid,uuid,uuid),turath_private.tawfeex_merite(uuid),turath_private.tawfeex_recompte(uuid);
drop view if exists turath_private.tawfeex_posts,turath_private.tawfeex_reponses,turath_private.tawfeex_auteurs;
commit;
