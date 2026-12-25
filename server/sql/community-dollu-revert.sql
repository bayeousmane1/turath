-- TURÂTH 0.9 · Retrait complet du Dollu partagé : salles, pages, parts et fonctions. Les Dollu gardés sur les appareils ne sont pas touchés.
begin;
drop function if exists public.community_dollu(text,jsonb);
drop function if exists turath_private.dollu_state(uuid,bytea,boolean);
drop function if exists turath_private.dollu_items_ok(jsonb,text);
drop function if exists turath_private.dollu_origin();
drop function if exists turath_private.dollu_int(jsonb,text);
drop function if exists turath_private.dollu_text(text,integer);
drop function if exists turath_private.dollu_token(jsonb,text);
drop function if exists turath_private.dollu_link(text);
drop table if exists turath_private.dollu_devices,turath_private.dollu_parts,turath_private.dollu_pages,turath_private.dollu_items,
 turath_private.dollu_rooms,turath_private.dollu_limits,turath_private.dollu_salt;
commit;
