-- Lecture seule : c'est le seul fichier check-… à lancer en ligne. Indique quels scripts de Tawfeex et des espaces partagés sont déjà installés dans cette base.
-- Les exécuter dans l'ordre de la colonne « ordre », en sautant ceux marqués « oui ».
-- « NON » : jamais installé. « à relancer » : une version plus ancienne est en place ; relancer le même fichier la met à jour sans rien perdre.
select s.ordre, s.fichier,
 case when not case s.kind
   when 't' then to_regclass(s.obj) is not null
   when 's' then exists(select 1 from pg_namespace where nspname=s.obj)
   else exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname=s.obj)
 end then 'NON'
 when s.marque is not null and not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname||'.'||p.proname=s.fonction and strpos(p.prosrc,s.marque)>0) then 'à relancer'
 else 'oui' end as installe
from (values
 (1,'community-foundation.sql','t','turath_private.staff_roles',null,null),
 (2,'community-market.sql','t','turath_private.market_posts',null,null),
 (3,'community-forum.sql','t','turath_private.forum_rules',null,null),
 (4,'community-moderation-search.sql','f','turath_private.can_moderate',null,null),
 (5,'community-invitations-rich-chat.sql','t','turath_private.community_members',null,null),
 (6,'community-account-requests.sql','t','public.account_removal_requests',null,null),
 (7,'community-admin-console.sql','f','turath_private.admin_members',null,null),
 (8,'community-admin-books.sql','t','turath_private.editorial_inbox',null,null),
 (9,'community-practice.sql','s','turath_reader',null,null),
 (10,'community-open.sql','t','turath_private.open_settings',null,null),
 (11,'community-reviews.sql','t','turath_private.market_reviews','public.community_reviews','community_blocks'),
 (12,'community-ask.sql','t','turath_private.answer_requests','public.community_ask','revoked_at'),
 (13,'community-garde.sql','t','turath_private.garde_plafonds',null,null),
 (14,'community-wird-catalog.sql','t','turath_private.wird_catalog','public.community_wirds','garde_passe'),
 (15,'community-kamil.sql','t','turath_private.kamils','public.community_kamil','garde_passe'),
 (16,'community-dollu.sql','t','turath_private.dollu_rooms','public.community_dollu','garde_passe'),
 (17,'community-seance.sql','t','turath_private.seance_rooms','public.community_seance','garde_passe'),
 (18,'community-tawfeex.sql','t','turath_private.tawfeex_membres','turath_private.tawfeex_lire','tawfeex_exemple'),
 (19,'community-tawfeex-exemples.sql','f','turath_private.tawfeex_exemples_neuf',null,null)
) s(ordre,fichier,kind,obj,fonction,marque)
order by s.ordre;
