-- Retire « Demander une réponse » (efface aussi les demandes en cours).
drop function if exists public.community_ask(text,jsonb);
drop table if exists turath_private.answer_requests;
