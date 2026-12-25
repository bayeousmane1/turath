-- Lecture seule. Indique quels scripts du Cercle sont déjà installés dans cette base.
-- Les exécuter dans l'ordre de la colonne « ordre », en sautant ceux marqués « oui ».
select s.ordre, s.fichier,
 case when case s.kind
   when 't' then to_regclass(s.obj) is not null
   when 's' then exists(select 1 from pg_namespace where nspname=s.obj)
   else exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname=s.obj)
 end then 'oui' else 'NON' end as installe
from (values
 (1,'community-foundation.sql','t','turath_private.staff_roles'),
 (2,'community-market.sql','t','turath_private.market_posts'),
 (3,'community-forum.sql','t','turath_private.forum_rules'),
 (4,'community-moderation-search.sql','f','turath_private.can_moderate'),
 (5,'community-invitations-rich-chat.sql','t','turath_private.community_members'),
 (6,'community-account-requests.sql','t','public.account_removal_requests'),
 (7,'community-admin-console.sql','f','turath_private.admin_members'),
 (8,'community-admin-books.sql','t','turath_private.editorial_inbox'),
 (9,'community-practice.sql','s','turath_reader'),
 (10,'community-open.sql','t','turath_private.open_settings'),
 (11,'community-reviews.sql','t','turath_private.market_reviews'),
 (12,'community-ask.sql','t','turath_private.answer_requests'),
 (13,'community-wird-catalog.sql','t','turath_private.wird_catalog'),
 (14,'community-kamil.sql','t','turath_private.kamils'),
 (15,'community-dollu.sql','t','turath_private.dollu_rooms')
) s(ordre,fichier,kind,obj)
order by s.ordre;
