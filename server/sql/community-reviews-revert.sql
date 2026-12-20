-- Retire les avis sur les vendeurs (supprime aussi les avis déjà laissés).
drop function if exists public.community_reviews(text,jsonb);
drop table if exists turath_private.market_reviews;
