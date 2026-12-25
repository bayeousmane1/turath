-- TURÂTH 0.9 · Retrait complet des fiches de séance : fiches, compteurs et fonctions. Les séances gardées sur les appareils ne sont pas touchées.
begin;
drop function if exists public.community_seance(text,jsonb);
drop function if exists turath_private.seance_state(uuid,boolean);
drop function if exists turath_private.seance_fiche(jsonb);
drop function if exists turath_private.seance_origin();
drop function if exists turath_private.seance_text(text,integer);
drop function if exists turath_private.seance_link(text);
drop function if exists turath_private.seance_token(jsonb,text);
drop function if exists turath_private.seance_str(jsonb,text);
drop function if exists turath_private.seance_hour(text);
drop function if exists turath_private.seance_date(text);
drop table if exists turath_private.seance_devices,turath_private.seance_rooms,turath_private.seance_limits,turath_private.seance_salt;
commit;
