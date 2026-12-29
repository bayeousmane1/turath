-- Essais des comptes d'exemple de Tawfeex. Sur une base d'essai seulement (voir essai-tawfeex.sh) : tout se défait à la fin.
do $$begin
 if exists(select 1 from pg_roles where rolname='supabase_admin') and current_setting('turath.essai',true) is distinct from 'oui' then
  raise exception 'Ce contrôle est réservé à une base d''essai. Rien n''a été fait.'; end if;
end$$;
begin;
-- De 1 à 18, de vrais membres : 17 modère, 18 administre. Au-delà de 100, les comptes d'exemple : 101 est le premier.
create function pg_temp.qui(i integer) returns uuid language sql immutable as $$ select case when i>100 then ('00000000-0000-4000-8000-'||lpad(to_hex(i-100),12,'0'))::uuid else ('eeeeeeee-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid end $$;
create function pg_temp.moi(i integer,p_aal text default 'aal1') returns void language plpgsql as $$ begin
 perform set_config('role','none',true);
 perform set_config('request.jwt.claims',case when coalesce(i,0)=0 then '' else jsonb_build_object('role','authenticated','sub',pg_temp.qui(i),'aal',p_aal)::text end,true);
 perform set_config('role',case when i is null then 'none' when i=0 then 'anon' else 'authenticated' end,true);
end $$;
-- Les quatre listes disent qu'elles savent montrer un exemple, comme l'application le fait ; un écran qui ne le dit pas n'en reçoit aucun (voir plus bas).
create function pg_temp.t(p_action text,d jsonb default '{}') returns jsonb language sql volatile as $$ select public.tawfeex(p_action,case when p_action in ('accueil','fil','marche','chercher') then '{"ex":1}'::jsonb else '{}' end||d) $$;
create function pg_temp.refuse(p_action text,d jsonb,p_attendu text) returns void language plpgsql as $$ begin
 begin perform public.tawfeex(p_action,d); exception when others then
  if sqlstate=p_attendu or sqlerrm=p_attendu then return; end if; raise exception 'refus inattendu de % % : % %',p_action,d,sqlstate,sqlerrm; end;
 raise exception 'accepté à tort : % %',p_action,d; end $$;
create function pg_temp.vrai(p boolean,p_quoi text) returns void language plpgsql as $$ begin if p is distinct from true then raise exception 'ÉCHEC : %',p_quoi; end if; end $$;
create function pg_temp.graine(p uuid) returns boolean language sql immutable as $$ select p::text like '00000000-0000-4000-800_-%' $$;
create function pg_temp.g(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8001-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8002-'||lpad(n::text,12,'0'))::uuid $$;
-- Tout un fil, page après page, par la même porte que l'application : les numéros, dans l'ordre où on les lit.
create function pg_temp.tout(p_action text,d jsonb) returns uuid[] language plpgsql as $$ declare v jsonb; r uuid[]:='{}'; a jsonb; i integer:=0; begin
 loop
  v:=pg_temp.t(p_action,d||case when a is null then '{}' else jsonb_build_object('apres',a) end);
  r:=r||array(select (e->>'id')::uuid from jsonb_array_elements(v->'posts') with ordinality x(e,n) order by n);
  a:=v->'apres'; i:=i+1; exit when a is null or a='null'::jsonb; if i>60 then raise exception 'fil sans fin : % %',p_action,d; end if;
 end loop; return r; end $$;
-- Les vrais membres d'abord, tous, une seule fois ; les exemples ensuite, tous, une seule fois.
create function pg_temp.dabord(p uuid[],p_vrais integer,p_exemples integer,p_quoi text) returns void language plpgsql as $$ begin
 perform pg_temp.vrai(cardinality(p)=(select count(distinct x) from unnest(p) x),p_quoi||' : une publication revient deux fois');
 perform pg_temp.vrai(cardinality(p)=p_vrais+p_exemples and not exists(select from unnest(p[1:p_vrais]) x where pg_temp.graine(x)) and not exists(select from unnest(p[p_vrais+1:]) x where not pg_temp.graine(x)),
  p_quoi||' : '||cardinality(p)||' lus, '||(select count(*) from unnest(p) x where pg_temp.graine(x))||' exemples, le premier en '||coalesce((select min(n) from unnest(p) with ordinality z(x,n) where pg_temp.graine(x)),0)||', '||p_vrais||' + '||p_exemples||' attendus'); end $$;
-- Tout ce qu'un compte d'exemple a écrit ou reçu, à un signe près.
create function pg_temp.empreinte() returns text language sql as $$ select md5(string_agg(x,'|' order by x)) from (
 select 'p'||p::text as x from turath_private.market_posts p where turath_private.tawfeex_exemple(p.author)
 union all select 'r'||b::text from turath_private.forum_answers b where turath_private.tawfeex_exemple(b.author)
 union all select 'z'||z::text from turath_private.forum_replies z where turath_private.tawfeex_exemple(z.author)
 union all select 'v'||v.answer||v.actor from turath_private.forum_votes v where turath_private.tawfeex_exemple(v.actor)
 union all select 'a'||a.post||a.actor||a.kind from turath_private.market_reactions a where turath_private.tawfeex_exemple(a.actor)
 union all select 's'||f.author||f.actor from turath_private.forum_follows f where turath_private.tawfeex_exemple(f.actor)
 union all select 'o'||o::text from turath_private.market_orders o where turath_private.tawfeex_exemple(o.buyer) or exists(select from turath_private.market_posts p where p.id=o.post and turath_private.tawfeex_exemple(p.author))
 union all select 'n'||n::text from turath_private.market_reviews n where turath_private.tawfeex_exemple(n.seller)
 union all select 'q'||q::text from turath_private.answer_requests q where turath_private.tawfeex_exemple(q.target)
 union all select 'm'||m::text from public.direct_messages m where turath_private.tawfeex_exemple(m.sender_id)
 union all select 'l'||l::text from public.message_receipts l where turath_private.tawfeex_exemple(l.reader_id)
 union all select 'i'||i::text from turath_private.tawfeex_avis i where turath_private.tawfeex_exemple(i.pour)
 union all select 'c'||c.user_id||c.display_name||c.bio||c.languages::text||c.directory_visible from public.community_profiles c where turath_private.tawfeex_exemple(c.user_id)
 union all select 'e'||e.qui||e.utiles from turath_private.tawfeex_membres e where turath_private.tawfeex_exemple(e.qui)
 union all select 'd'||d.user_id||d.specialties||d.evidence from public.scholar_applications d where turath_private.tawfeex_exemple(d.user_id)
 union all select 'g'||g.user_id||(g.revoked_at is null) from turath_private.community_members g where turath_private.tawfeex_exemple(g.user_id)) t $$;

insert into auth.users(id,email,email_confirmed_at,created_at,last_sign_in_at) select pg_temp.qui(i),'essai'||i||'@example.com',now(),now(),now() from unnest('{1,2,3,17,18}'::integer[]) i;
-- Le 18 administre sans être inscrit parmi les membres, comme le vrai compte de l'administration.
insert into turath_private.community_members(user_id,joined_at) select pg_temp.qui(i),now()-interval '30 days' from unnest('{1,2,3,17}'::integer[]) i;
insert into public.community_profiles(user_id,display_name,bio,directory_visible) select pg_temp.qui(i),case i when 1 then 'Awa Vraie' when 2 then 'Bilal Vrai' when 3 then 'Coumba Vraie' when 17 then 'Khady Équipe' else 'Lamine Équipe' end,'Texte de présentation',true from unnest('{1,2,3,17,18}'::integer[]) i;
insert into turath_private.staff_roles(user_id,role) values(pg_temp.qui(17),'moderator'),(pg_temp.qui(18),'admin');
update turath_private.open_settings set public_since=now()-interval '1 year';
update turath_private.tawfeex_reglages set reponses_depuis=now()-interval '1 year',part=1,exemples=true;
update turath_private.market_posts set state='withdrawn' where not turath_private.tawfeex_exemple(author);
-- Une publication, telle que la base la garde : un visiteur n'y a pas accès lui-même.
create function pg_temp.lu(n integer) returns turath_private.market_posts language sql stable security definer as $$ select p from turath_private.market_posts p where p.id=pg_temp.g(n) $$;
-- Les dates se comptent depuis l'instant du geste : on part d'une remise à neuf faite maintenant, pour comparer au signe près plus bas.
do $$ begin perform turath_private.tawfeex_exemples_neuf(); end $$;
create temp table avant as select pg_temp.empreinte() as e;
grant select on avant to anon,authenticated;

-- Les textes et la base disent la même chose.
do $$ declare v jsonb; n integer; begin
 perform pg_temp.vrai((select count(*)=30 from auth.users u where turath_private.tawfeex_exemple(u.id)) and (select count(*)=30 from auth.identities i where turath_private.tawfeex_exemple(i.user_id) and i.provider='email' and i.provider_id=i.user_id::text),'trente comptes, chacun avec son identité');
 perform pg_temp.vrai(not exists(select from public.community_profiles c where turath_private.tawfeex_exemple(c.user_id) and c.display_name not like '% · Exemple'),'chaque nom porte la mention, même dans une ancienne version');
 perform pg_temp.vrai(not exists(select from auth.users u where turath_private.tawfeex_exemple(u.id) and u.email not like '%.test'),'aucune adresse ne peut recevoir de courrier');
 perform pg_temp.vrai(not exists(select from public.community_profiles c where turath_private.tawfeex_exemple(c.user_id) and turath_private.is_verified(c.user_id)) and (select count(*)=1 from public.scholar_applications a where turath_private.tawfeex_exemple(a.user_id)),'aucun « Savant vérifié » inventé ; une demande attend, pour l’essai');
 perform pg_temp.vrai((select count(*) from turath_private.market_posts p where turath_private.tawfeex_exemple(p.author))=(select count(*) from turath_private.tawfeex_exemples_textes()),'toutes les publications sont là');
 perform pg_temp.vrai(not exists(select from turath_private.tawfeex_exemples_textes() t join turath_private.market_posts p on p.id=t.id where p.aimes<>coalesce((t.x->>'aime')::integer,0) or p.reponses<>coalesce(jsonb_array_length(t.x->'suite'),0) or p.stock<>coalesce((t.x->>'stock')::integer,1) or p.state<>'published'),'j’aime, réponses et exemplaires exacts');
 perform pg_temp.vrai(not exists(select from turath_private.tawfeex_exemples_reponses() t join turath_private.forum_answers b on b.id=t.id where b.utiles<>coalesce((t.x->>'utile')::integer,0) or b.author=(select p.author from turath_private.market_posts p where p.id=b.post)),'mercis exacts, et personne ne se répond à soi-même');
 perform pg_temp.vrai(not exists(select from turath_private.forum_answers b join turath_private.market_posts p on p.id=b.post where turath_private.tawfeex_exemple(b.author) and b.created not between p.created and now()) and not exists(select from public.direct_messages m where turath_private.tawfeex_exemple(m.sender_id) and m.created_at>now()),'chaque chose vient après celle à quoi elle répond');
 -- Ce que l'application vérifie quand un membre publie est vrai aussi pour ces textes : mêmes limites, mêmes fichiers.
 perform pg_temp.vrai(not exists(select from turath_private.market_posts p where turath_private.tawfeex_exemple(p.author) and turath_private.tawfeex_joindre(p.medias,p.author,6)<>p.medias),'chaque image, chaque vocal et le film sont des fichiers de l’application');
 select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='turath_private' and p.proname like 'tawfeex_exemple%' and (has_function_privilege('authenticated',p.oid,'execute') or has_function_privilege('anon',p.oid,'execute'));
 perform pg_temp.vrai(n=0,'fonctions fermées à l’application');
end $$;

-- Combien d'exemples chaque écran doit montrer, compté sans passer par lui.
create temp table attendu as select count(*)::integer as tout,count(*) filter(where p.question)::integer as questions,count(*) filter(where p.question and p.reponses=0)::integer as seules,
 count(*) filter(where p.annonce and p.stock>0)::integer as marche,count(*) filter(where p.annonce and p.stock>0 and p.rayon='livres')::integer as livres,count(*) filter(where p.topic='Soufisme')::integer as soufisme
 from turath_private.tawfeex_posts p where turath_private.tawfeex_exemple(p.author) and p.state='published';
create temp table vraies(quoi text,id uuid);
grant select on attendu,vraies to anon,authenticated;

-- Deux vraies publications et une vraie annonce : elles passent devant tous les exemples, dans chaque fil, pour chacun.
do $$ declare q uuid; p uuid; a uuid; x attendu; i integer; v uuid[]; begin
 select * into x from attendu;
 perform pg_temp.moi(1); q:=(pg_temp.t('publier','{"k":"q","t":"Comment réviser une longue sourate ?","s":"Coran","droits":true}')->>'id')::uuid; p:=(pg_temp.t('publier','{"k":"p","x":"Une nouvelle du soufisme dans mon quartier.","s":"Soufisme","droits":true}')->>'id')::uuid;
 perform pg_temp.moi(2); a:=(pg_temp.t('publier','{"k":"a","t":"Livre du soufisme","x":"Très bon état.","px":3000,"total":3000,"r":"livres","st":2,"droits":true}')->>'id')::uuid;
 perform pg_temp.moi(null); insert into vraies values('q',q),('p',p),('a',a);
 -- Une vraie publication, même ancienne et sans aucune réaction, passe devant un exemple très aimé.
 update turath_private.market_posts set created=now()-interval '80 days' where id=p;
 foreach i in array array[0,3,18] loop
  perform pg_temp.moi(i);
  perform pg_temp.dabord(pg_temp.tout('fil','{"mode":"toi","n":7}'),3,x.tout,'« Pour toi » lu par '||i); perform pg_temp.dabord(pg_temp.tout('fil','{"mode":"recents","n":9}'),3,x.tout,'les plus récents lus par '||i);
  perform pg_temp.dabord(pg_temp.tout('fil','{"mode":"questions","n":4}'),1,x.questions,'les questions lues par '||i); perform pg_temp.dabord(pg_temp.tout('fil','{"mode":"sans-reponse"}'),1,x.seules,'les questions sans réponse lues par '||i);
  perform pg_temp.dabord(pg_temp.tout('fil','{"mode":"toi","s":"Soufisme","n":2}'),1,x.soufisme,'un sujet lu par '||i);
  perform pg_temp.dabord(pg_temp.tout('marche','{"n":5}'),1,x.marche,'le Marché lu par '||i); perform pg_temp.dabord(pg_temp.tout('marche','{"n":5,"tri":"prix"}'),1,x.marche,'le moins cher d’abord, lu par '||i);
  perform pg_temp.dabord(pg_temp.tout('marche','{"n":5,"tri":"prix-haut"}'),1,x.marche,'le plus cher d’abord, lu par '||i); perform pg_temp.dabord(pg_temp.tout('marche','{"n":2,"r":"livres"}'),1,x.livres,'un rayon lu par '||i);
  v:=pg_temp.tout('chercher','{"q":"soufisme","n":3}'); perform pg_temp.vrai(v[1:2]<@array[p,a] and cardinality(v)>4 and (select bool_and(pg_temp.graine(z)) from unnest(v[3:]) z),'la recherche lue par '||i||' : '||v::text);
 end loop;
 -- Sous la vraie annonce d'un membre, aucun exemple ; sous un exemple, d'autres exemples.
 perform pg_temp.moi(0); perform pg_temp.vrai(not exists(select from jsonb_array_elements(pg_temp.t('un',jsonb_build_object('id',a))->'proches') e where pg_temp.graine((e->>'id')::uuid)),'rien d’inventé sous une vraie annonce');
 perform pg_temp.vrai(exists(select from jsonb_array_elements(pg_temp.t('un',jsonb_build_object('id',pg_temp.g(101)))->'proches') e where pg_temp.graine((e->>'id')::uuid)),'d’autres exemples sous un exemple');
 -- Avant de publier, on montre à un vrai membre les vraies questions qui ressemblent à la sienne, jamais un exemple.
 perform pg_temp.moi(3); perform pg_temp.vrai(not exists(select from jsonb_array_elements(pg_temp.t('semblables','{"t":"Comment réviser une longue sourate avant de dormir ?"}')) e where pg_temp.graine((e->>'id')::uuid)),'questions semblables : les vraies seulement');
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('semblables','{"t":"Comment réviser une longue sourate avant de dormir ?"}'))=1,'et la vraie est bien trouvée');
end $$;

-- Lire sans compte, comme à l'arrivée : une publication, ses réponses, ses réactions, la page d'une personne.
do $$ declare v jsonb; begin
 perform pg_temp.moi(0); v:=pg_temp.t('un',jsonb_build_object('id',pg_temp.g(301)));
 perform pg_temp.vrai(jsonb_array_length(v->'reponses')=(select reponses from pg_temp.lu(301)),'toutes les réponses se lisent sans compte'); perform pg_temp.vrai(v->'post'->>'nom' like '% · Exemple','la mention suit le nom : '||coalesce(v->'post'->>'nom','rien'));
 v:=pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(101))); perform pg_temp.vrai(v->>'nom' like 'Oustaz Idrissa Sall%' and not v ? 'ecrire' and not v ? 'sv','la page d’un exemple, sans bouton pour écrire : '||left(v::text,300));
 v:=pg_temp.t('accueil'); perform pg_temp.vrai(jsonb_array_length(v->'posts')>5 and jsonb_array_length(v->'marche')>3,'l’accueil n’est pas vide');
 -- Masqués sur un appareil : plus aucun, nulle part. Les vraies publications restent.
 perform pg_temp.vrai(cardinality(pg_temp.tout('fil','{"mode":"toi","ex":0}'))=3 and cardinality(pg_temp.tout('marche','{"ex":0}'))=1 and cardinality(pg_temp.tout('chercher','{"q":"soufisme","ex":0}'))=2,'masqués du fil, du Marché et de la recherche');
 perform pg_temp.vrai(pg_temp.t('accueil','{"ex":0}')::text not like '%00000000-0000-4000-800%','masqués de l’accueil'); perform pg_temp.vrai((pg_temp.t('un',jsonb_build_object('id',pg_temp.g(301),'ex',0))->>'absent')::boolean,'masqués par leur adresse aussi');
 perform pg_temp.moi(3); perform pg_temp.vrai(pg_temp.t('accueil','{"ex":0}')::text not like '%00000000-0000-4000-800%','masqués de l’accueil d’un membre');
 -- Une version de l'application d'avant les exemples ne dit rien : elle n'en reçoit aucun, qui que ce soit qui lise.
 perform pg_temp.vrai(public.tawfeex('fil','{"mode":"toi"}')::text||public.tawfeex('fil','{"mode":"questions"}')::text||public.tawfeex('marche','{}')::text||public.tawfeex('chercher','{"q":"soufisme"}')::text||public.tawfeex('accueil','{}')::text not like '%00000000-0000-4000-800%','aucun exemple pour un membre dont l’écran ne les connaît pas');
 perform pg_temp.moi(18); perform pg_temp.vrai(public.tawfeex('fil','{"mode":"toi"}')::text||public.tawfeex('marche','{}')::text||public.tawfeex('accueil','{}')::text not like '%00000000-0000-4000-800%','ni pour l’administration');
 perform pg_temp.moi(0); perform pg_temp.vrai(public.tawfeex('fil','{"mode":"toi"}')::text||public.tawfeex('marche','{}')::text||public.tawfeex('chercher','{"q":"soufisme"}')::text||public.tawfeex('accueil','{}')::text not like '%00000000-0000-4000-800%','ni pour un visiteur');
 perform pg_temp.vrai(jsonb_array_length(public.tawfeex('fil','{"mode":"toi"}')->'posts')=3 and jsonb_array_length(public.tawfeex('marche','{}')->'posts')=1,'et les vraies publications, elles, sont là'); perform pg_temp.moi(3);
 -- L'annuaire ne les montre qu'à qui les demande, après les vraies personnes ; et l'application d'aujourd'hui ne les voit pas du tout.
 perform pg_temp.vrai(pg_temp.t('membres')::text not like '%00000000-0000-4000-800%','l’annuaire commence sans eux'); v:=pg_temp.t('membres','{"ex":1,"n":40}'); perform pg_temp.vrai(v::text like '%00000000-0000-4000-800%' and not pg_temp.graine((v->0->>'id')::uuid),'puis les montre à la demande, en dernier');
 perform pg_temp.vrai(not exists(select from public.community_directory c where pg_temp.graine(c.user_id)),'l’ancien annuaire ne change pas'); perform pg_temp.vrai(public.community_forum('feed')::text not like '%00000000-0000-4000-800%' and public.community_market('feed')::text not like '%00000000-0000-4000-800%','les anciens écrans non plus');
 perform pg_temp.moi(0); perform pg_temp.vrai(public.community_guest(null,null,'feed','')::text not like '%00000000-0000-4000-800%','ni l’ancien fil sans compte');
end $$;

-- Un vrai membre peut aimer, garder et signaler un exemple, rien d'autre. Un exemple ne peut rien faire à un vrai membre.
do $$ declare q uuid; a uuid; b uuid; n integer; begin
 select id into q from vraies where quoi='q'; select id into a from vraies where quoi='a';
 perform pg_temp.moi(3); n:=(pg_temp.t('un',jsonb_build_object('id',pg_temp.g(201)))->'post'->>'j')::integer;
 perform pg_temp.t('aimer',jsonb_build_object('id',pg_temp.g(201),'oui',true)); perform pg_temp.t('garder',jsonb_build_object('id',pg_temp.g(201),'oui',true)); perform pg_temp.vrai((pg_temp.t('un',jsonb_build_object('id',pg_temp.g(201)))->'post'->>'j')::integer=n+1,'un vrai j’aime compte');
 perform pg_temp.vrai(cardinality(pg_temp.tout('fil','{"mode":"gardes"}'))=1,'et se retrouve dans ce qu’on a gardé');
 perform pg_temp.refuse('repondre',jsonb_build_object('id',pg_temp.g(301),'x','Ma réponse'),'exemple'); perform pg_temp.refuse('repliquer',jsonb_build_object('id',pg_temp.r(30101),'x','Ma réaction'),'exemple'); perform pg_temp.refuse('utile',jsonb_build_object('id',pg_temp.r(30101),'oui',true),'exemple');
 perform pg_temp.refuse('suivre',jsonb_build_object('id',pg_temp.qui(101),'oui',true),'exemple'); perform pg_temp.refuse('reserver',jsonb_build_object('id',pg_temp.g(101),'total',12000),'exemple');
 perform pg_temp.t('signaler',jsonb_build_object('id',pg_temp.g(202),'quoi','post','motif','Autre raison'));
 perform pg_temp.vrai(not turath_private.can_contact(pg_temp.qui(101)) and turath_private.can_contact(pg_temp.qui(1)),'on n’écrit pas en privé à un exemple');
 begin perform public.community_ask('ask',jsonb_build_object('post',q,'target',pg_temp.qui(101))); raise exception 'accepté à tort : demander à un exemple'; exception when insufficient_privilege or invalid_parameter_value or raise_exception then if sqlerrm like 'accepté%' then raise; end if; end;
 perform pg_temp.refuse('publier',jsonb_build_object('k','p','x','Une image livrée avec l’application','droits',true,'m',jsonb_build_array(jsonb_build_object('t','i','p','exemples/bazin.webp','g','exemples/bazin.webp','w',900,'h',1080,'c','#a08040'))),'medias');
 perform pg_temp.moi(102);
 perform pg_temp.refuse('aimer',jsonb_build_object('id',q,'oui',true),'exemple'); perform pg_temp.refuse('garder',jsonb_build_object('id',q,'oui',true),'exemple'); perform pg_temp.refuse('signaler',jsonb_build_object('id',q,'quoi','post','motif','Autre raison'),'exemple'); perform pg_temp.refuse('repondre',jsonb_build_object('id',q,'x','Une réponse'),'exemple');
 perform pg_temp.refuse('signaler',jsonb_build_object('id',pg_temp.qui(1),'quoi','membre','motif','Autre raison'),'exemple');
 perform pg_temp.refuse('suivre',jsonb_build_object('id',pg_temp.qui(1),'oui',true),'exemple'); perform pg_temp.refuse('reserver',jsonb_build_object('id',a,'total',3000),'exemple'); perform pg_temp.vrai(not turath_private.can_contact(pg_temp.qui(1)),'un exemple n’écrit pas à un vrai membre');
 perform pg_temp.moi(1); b:=(pg_temp.t('repondre',jsonb_build_object('id',a,'x','Encore disponible ?'))->>'id')::uuid; perform pg_temp.moi(102); perform pg_temp.refuse('utile',jsonb_build_object('id',b,'oui',true),'exemple'); perform pg_temp.refuse('repliquer',jsonb_build_object('id',b,'x','Une réaction'),'exemple');
end $$;
-- Entre eux, tout marche comme entre de vrais membres : c'est ce que l'administration essaie en se connectant à l'un d'eux.
do $$ declare v jsonb; p uuid; b uuid; c uuid; f uuid; m jsonb:=jsonb_build_array(jsonb_build_object('t','i','p','exemples/bazin.webp','g','exemples/bazin.webp','w',900,'h',1080,'c','#a08040')); begin
 perform pg_temp.moi(104); p:=(pg_temp.t('publier',jsonb_build_object('k','q','t','Une question écrite pendant l’essai','droits',true,'m',m))->>'id')::uuid; perform pg_temp.vrai(not pg_temp.graine(p) or p::text not like '%8001-%','une publication écrite pendant l’essai a un numéro ordinaire');
 perform pg_temp.moi(105); b:=(pg_temp.t('repondre',jsonb_build_object('id',p,'x','Une réponse pendant l’essai'))->>'id')::uuid; perform pg_temp.moi(104); perform pg_temp.t('utile',jsonb_build_object('id',b)); perform pg_temp.t('choisir',jsonb_build_object('id',b)); perform pg_temp.t('repliquer',jsonb_build_object('id',b,'x','Merci'));
 perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(130),'oui',true)); perform pg_temp.t('aimer',jsonb_build_object('id',pg_temp.g(101),'oui',true));
 -- Une réservation va de la demande à l'avis.
 c:=(pg_temp.t('reserver',jsonb_build_object('id',pg_temp.g(101),'total',(select net from pg_temp.lu(101))))->>'id')::uuid; perform pg_temp.moi(101); perform pg_temp.t('commande',jsonb_build_object('id',c,'faire','accepter')); perform pg_temp.t('commande',jsonb_build_object('id',c,'faire','remettre'));
 perform pg_temp.moi(104); perform pg_temp.t('commande',jsonb_build_object('id',c,'faire','recevoir')); perform public.community_reviews('leave',jsonb_build_object('order',c,'stars',5,'body','Essai'));
 perform pg_temp.moi(101); perform pg_temp.vrai(pg_temp.t('commandes','{"cote":"ventes"}')::text like '%'||c||'%','la vente terminée se retrouve chez le vendeur'); v:=pg_temp.t('activite'); perform pg_temp.vrai(jsonb_array_length(v->'avis')>5,'son activité est vivante : '||left(v::text,200));
 perform pg_temp.t('modifier',jsonb_build_object('id',pg_temp.g(101),'px',1,'total',1,'st',900,'st0',(select stock from pg_temp.lu(101)))); perform pg_temp.t('modifier',jsonb_build_object('id',pg_temp.g(202),'x','Un autre texte','m',m));
 perform pg_temp.moi(102); perform pg_temp.t('retirer',jsonb_build_object('id',pg_temp.g(103))); update public.community_profiles set display_name='Un autre nom',bio='Une autre page' where user_id=pg_temp.qui(102);
 -- L'administration, avec son vrai compte, peut tout faire avec eux.
 perform pg_temp.moi(18); perform pg_temp.t('repondre',jsonb_build_object('id',pg_temp.g(301),'x','Une réponse de l’équipe')); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(101),'oui',true));
 insert into public.direct_threads(member_low,member_high) values(pg_temp.qui(101),pg_temp.qui(18)) returning id into f; insert into public.direct_messages(thread_id,client_id,body) values(f,gen_random_uuid(),'Bonjour');
 perform pg_temp.moi(101); perform pg_temp.vrai(turath_private.can_contact(pg_temp.qui(18)) and (pg_temp.t('pouls')->>'m')::integer>0,'le message arrive'); insert into public.direct_messages(thread_id,client_id,body) values(f,gen_random_uuid(),'Bonjour à toi');
 perform pg_temp.vrai(pg_temp.t('fil','{"mode":"toi"}')::text like '%00000000-0000-4000-8001%','un exemple voit les exemples'); v:=pg_temp.t('membres','{"n":60}');
 perform pg_temp.vrai(not exists(select from jsonb_array_elements(v) e where not pg_temp.graine((e->>'id')::uuid) and e->>'id'<>pg_temp.qui(18)::text),'son annuaire : les exemples et l’administration, aucun vrai membre');
end $$;

-- « Demander une réponse » : sur une vraie question, de vrais membres ; sur une question d'exemple, des exemples et l'administration. On n'invite jamais quelqu'un à faire ce qui lui serait refusé.
do $$ declare q uuid; v jsonb; g uuid:=pg_temp.g(306); begin
 select id into q from vraies where quoi='q'; perform pg_temp.moi(18);
 v:=public.community_ask('candidates',jsonb_build_object('post',q)); perform pg_temp.vrai(jsonb_array_length(v)>=2 and v::text not like '%00000000-0000-4000-8000%','sur une vraie question, aucun exemple proposé : '||left(v::text,300));
 v:=public.community_ask('candidates',jsonb_build_object('post',g)); perform pg_temp.vrai(jsonb_array_length(v)>=10 and not exists(select from jsonb_array_elements(v) e where not pg_temp.graine((e->>'user_id')::uuid)),'sur une question d’exemple, aucun vrai membre proposé : '||left(v::text,300));
 begin perform public.community_ask('ask',jsonb_build_object('post',g,'target',pg_temp.qui(1))); raise exception 'accepté à tort : un vrai membre invité chez un exemple'; exception when insufficient_privilege then null; end;
 begin perform public.community_ask('ask',jsonb_build_object('post',q,'target',pg_temp.qui(105))); raise exception 'accepté à tort : un exemple invité chez un vrai membre'; exception when insufficient_privilege then null; end;
 perform pg_temp.vrai((public.community_ask('ask',jsonb_build_object('post',g,'target',(select (e->>'user_id')::uuid from jsonb_array_elements(v) e where not (e->>'asked')::boolean limit 1)))->>'ok')::boolean,'l’administration invite un exemple chez un exemple');
 perform pg_temp.moi(1); perform pg_temp.vrai((public.community_ask('ask',jsonb_build_object('post',q,'target',pg_temp.qui(3)))->>'ok')::boolean,'un vrai membre invite un vrai membre, comme avant');
end $$;

-- L'annuaire sans recherche : les exemples ne prennent la place de personne. Soixante-dix membres remerciés une fois, moins que les exemples.
do $$ declare v jsonb; n integer; k uuid[]; o uuid; begin
 perform pg_temp.moi(null); select array_agg(('eeeeeeee-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid order by i) into k from generate_series(201,270) i;
 insert into auth.users(id,email,email_confirmed_at,created_at,last_sign_in_at) select x,'essai-'||x||'@example.com',now(),now()-interval '200 days',now()-interval '90 days' from unnest(k) x;
 insert into turath_private.community_members(user_id,joined_at) select x,now()-interval '200 days' from unnest(k) x;
 insert into public.community_profiles(user_id,display_name,directory_visible,created_at) select x,'Aide '||x,true,now()-interval '200 days' from unnest(k) x;
 insert into turath_private.tawfeex_membres(qui,utiles) select x,1 from unnest(k) x on conflict(qui) do update set utiles=1;
 perform pg_temp.moi(3);
 select count(*) into n from generate_series(0,150,30) de cross join lateral jsonb_array_elements(pg_temp.t('membres',jsonb_build_object('ex',1,'n',30,'de',de))) e where not pg_temp.graine((e->>'id')::uuid) and coalesce((e->>'ut')::integer,0)>0;
 perform pg_temp.vrai(n>=60,'soixante vrais membres remerciés dans l’annuaire : '||n);
 -- Les ventes inventées ne sont pas des ventes, et l'essai d'un exemple n'est pas une personne active de plus.
 perform pg_temp.moi(null); update auth.users set last_sign_in_at=now() where turath_private.tawfeex_exemple(id);
 perform pg_temp.vrai(turath_private.tawfeex_actifs()=(select count(*) from auth.users u where not turath_private.tawfeex_exemple(u.id) and u.last_sign_in_at>now()-interval '30 days'),'les actifs du mois sont de vraies personnes');
 perform pg_temp.vrai((select count(*)>10 from turath_private.market_orders where state='completed'),'des ventes d’exemple sont allées au bout');
 -- Celles des exemples entre eux, et celle que l'administration essaie chez l'un d'eux avec son propre compte.
 perform pg_temp.moi(18); o:=(pg_temp.t('reserver',jsonb_build_object('id',pg_temp.g(105),'total',(select net from pg_temp.lu(105))))->>'id')::uuid; perform pg_temp.moi(106); perform pg_temp.t('commande',jsonb_build_object('id',o,'faire','accepter')); perform pg_temp.t('commande',jsonb_build_object('id',o,'faire','remettre')); perform pg_temp.moi(18); perform pg_temp.t('commande',jsonb_build_object('id',o,'faire','recevoir'));
 perform pg_temp.moi(18,'aal2'); v:=public.community_market('ledger'); perform pg_temp.moi(null);
 perform pg_temp.vrai((v->>'count')::integer=(select count(*) from turath_private.market_orders c join turath_private.market_posts p on p.id=c.post where c.state='completed' and not turath_private.tawfeex_exemple(c.buyer) and not turath_private.tawfeex_exemple(p.author)),'le bilan ne compte que les vraies ventes : '||v::text);
 perform pg_temp.vrai((select state='completed' from turath_private.market_orders where id=o),'l’administration a acheté chez un exemple, pour essayer');
 delete from auth.users where id=any(k);
end $$;

-- L'écran de l'administration : réservé, complet, réversible.
do $$ declare v jsonb; x jsonb; n integer; begin
 perform pg_temp.moi(0); perform pg_temp.refuse('exemples','{}','42501'); perform pg_temp.moi(3); perform pg_temp.refuse('exemples','{}','42501'); perform pg_temp.moi(101,'aal2'); perform pg_temp.refuse('exemples','{}','42501');
 perform pg_temp.moi(17,'aal2'); perform pg_temp.refuse('exemples','{}','42501'); perform pg_temp.moi(18); perform pg_temp.refuse('exemples','{}','42501'); perform pg_temp.refuse('exemples','{"faire":"neuf"}','42501');
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('exemples'); perform pg_temp.refuse('exemples','{"faire":"autre"}','incomplet');
 perform pg_temp.vrai((v->>'visibles')::boolean and jsonb_array_length(v->'comptes')=30 and length(v->>'cle')>30,'la liste et le mot de passe'); x:=v->'comptes'->0;
 perform pg_temp.vrai(x->>'nom'='Oustaz Idrissa Sall' and x->>'m' like '%.test' and length(x->>'essai')>10 and (x->>'pub')::integer>0 and (x->>'msg')::integer>0,'chaque compte dit quoi essayer : '||x::text);
 perform set_config('essai.cle',v->>'cle',true); perform pg_temp.moi(null);
 perform pg_temp.vrai((select bool_and(u.encrypted_password=extensions.crypt(current_setting('essai.cle'),u.encrypted_password)) from auth.users u where turath_private.tawfeex_exemple(u.id)),'ce mot de passe ouvre chacun des trente comptes');
 -- Cachés à tous d'un geste, puis rendus. L'administration garde sa liste, et un compte d'exemple se voit encore lui-même.
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('exemples','{"faire":"masquer"}'); perform pg_temp.vrai(not (v->>'visibles')::boolean and jsonb_array_length(v->'comptes')=30,'masqués');
 foreach n in array array[0,3,18] loop perform pg_temp.moi(n); perform pg_temp.vrai(cardinality(pg_temp.tout('fil','{"mode":"toi"}'))=3 and cardinality(pg_temp.tout('marche','{}'))=1 and pg_temp.t('accueil')::text not like '%00000000-0000-4000-800%','plus aucun exemple pour '||n); end loop;
 perform pg_temp.moi(101); perform pg_temp.vrai(cardinality(pg_temp.tout('fil','{"mode":"toi"}'))>100,'un compte d’exemple voit toujours les siens');
 perform pg_temp.moi(18,'aal2'); perform pg_temp.vrai((pg_temp.t('exemples','{"faire":"montrer"}')->>'visibles')::boolean,'rendus'); v:=pg_temp.t('sante'); perform pg_temp.moi(null); perform pg_temp.vrai((v->>'exemples')::integer=30 and (v->>'membres')::integer=(select count(*) from turath_private.community_members m where m.revoked_at is null and not turath_private.tawfeex_exemple(m.user_id)),'la santé ne compte que les vrais membres : '||v::text);
end $$;

-- L'administration, avec sa vraie publication et sa vraie annonce, essayées depuis des exemples : après la remise à neuf, il lui reste ce que de vrais membres ont fait.
create temp table essayees(question uuid,annonce uuid);
do $$ declare q uuid; a uuid; c uuid; begin
 perform pg_temp.moi(18); q:=(pg_temp.t('publier','{"k":"q","t":"Une vraie question de l’équipe ?","droits":true}')->>'id')::uuid; a:=(pg_temp.t('publier','{"k":"a","t":"Une vraie annonce de l’équipe","px":1000,"total":1000,"r":"livres","st":1,"droits":true}')->>'id')::uuid;
 perform pg_temp.moi(null); insert into essayees values(q,a);
 perform pg_temp.moi(1); perform pg_temp.t('aimer',jsonb_build_object('id',q,'oui',true)); perform pg_temp.t('repondre',jsonb_build_object('id',q,'x','Une vraie réponse')); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(18),'oui',true));
 perform pg_temp.moi(105); perform pg_temp.t('aimer',jsonb_build_object('id',q,'oui',true)); perform pg_temp.t('repondre',jsonb_build_object('id',q,'x','Une réponse d’essai')); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(18),'oui',true));
 c:=(pg_temp.t('reserver',jsonb_build_object('id',a,'total',1000))->>'id')::uuid; perform pg_temp.moi(18); perform pg_temp.t('commande',jsonb_build_object('id',c,'faire','accepter')); perform pg_temp.t('commande',jsonb_build_object('id',c,'faire','remettre'));
 perform pg_temp.moi(105); perform pg_temp.t('commande',jsonb_build_object('id',c,'faire','recevoir')); perform pg_temp.moi(null); perform pg_temp.vrai((select stock=0 from turath_private.market_posts where id=a),'l’annonce est épuisée par la vente d’essai');
end $$;
-- Une autre réponse retenue à la place de la première, sur chaque question d'exemple qui en a une.
do $$ declare r record; n integer:=0; begin
 perform pg_temp.moi(null); create temp table choix on commit drop as select p.author,(select b.id from turath_private.forum_answers b where b.post=p.id and not b.chosen and turath_private.tawfeex_exemple(b.author) order by b.id limit 1) as autre
  from turath_private.market_posts p where turath_private.tawfeex_exemple(p.author) and p.question and exists(select from turath_private.forum_answers b where b.post=p.id and b.chosen);
 for r in select * from choix where autre is not null loop perform set_config('role','none',true); perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',r.author,'aal','aal1')::text,true); perform pg_temp.t('choisir',jsonb_build_object('id',r.autre)); n:=n+1; end loop;
 perform pg_temp.moi(null); perform pg_temp.vrai(n>10,'des choix changés sur '||n||' questions');
end $$;

-- Après tous ces essais, un seul geste remet tout à neuf, au signe près. Les vrais membres gardent ce qu'ils ont aimé et gardé, et leurs propres publications.
do $$ declare v text; n integer; q uuid; begin
 select id into q from vraies where quoi='q'; perform pg_temp.moi(null); select e into v from avant; perform pg_temp.vrai(v<>pg_temp.empreinte(),'les essais avaient bien tout changé');
 perform pg_temp.moi(18,'aal2'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('exemples','{"faire":"neuf"}')->'comptes')=30,'remis à neuf'); perform pg_temp.moi(null);
 perform pg_temp.vrai((select aimes from turath_private.market_posts where id=pg_temp.g(201))=(select coalesce((t.x->>'aime')::integer,0)+1 from turath_private.tawfeex_exemples_textes() t where t.n=201),'le j’aime du vrai membre reste');
 perform pg_temp.vrai((select count(*)=2 from turath_private.market_reactions where post=pg_temp.g(201) and actor=pg_temp.qui(3)),'ce qu’il avait gardé aussi');
 delete from turath_private.market_reactions where actor=pg_temp.qui(3); perform pg_temp.vrai(v=pg_temp.empreinte(),'tout le reste est revenu au signe près');
 perform pg_temp.vrai(not exists(select from public.direct_messages m where m.sender_id=pg_temp.qui(18)) and not exists(select from turath_private.forum_answers b where b.author=pg_temp.qui(18)),'la conversation et la réponse d’essai de l’administration sont parties');
 perform pg_temp.vrai((select count(*)=3 from turath_private.market_posts p join vraies using(id) where p.state='published') and (select count(*)=2 from turath_private.forum_answers b where b.author=pg_temp.qui(1)),'aucune vraie publication, aucune vraie réponse touchée');
 perform pg_temp.vrai((select array_agg(action order by id)='{exemples_masquer,exemples_montrer,exemples_neuf}' from turath_private.market_log where actor=pg_temp.qui(18) and action like 'exemples%'),'le journal garde chaque geste');
 perform pg_temp.vrai(coalesce(current_setting('request.jwt.claims',true),'')='','la remise à neuf rend la place de celui qui l’a demandée');
 -- Ce que de vrais membres ont fait chez l'administration est toujours annoncé, au nom de l'un d'eux ; l'exemplaire de la vente d'essai est revenu.
 perform pg_temp.vrai((select p.stock=1 and p.state='published' from turath_private.market_posts p join essayees v on v.annonce=p.id),'l’exemplaire de la vente d’essai est revenu');
 perform pg_temp.moi(18); perform pg_temp.vrai((select count(*)=3 and bool_and(e->>'nom' like 'Awa Vraie%') from jsonb_array_elements(pg_temp.t('activite')->'avis') e where e->>'o' in ('aime','reponse','suivi')),'les vrais avis restent, au nom d’un vrai membre : '||left(pg_temp.t('activite')::text,900)); perform pg_temp.moi(null);
 -- La demande de vérification inventée se lit comme telle, et passe après les vraies.
 perform pg_temp.vrai((select bool_and(a.evidence like 'Exemple, demande inventée (%' and a.created_at<now()-interval '30 days') from public.scholar_applications a where turath_private.tawfeex_exemple(a.user_id)),'la demande inventée se dit inventée');
 -- Un compte que l'administration aurait suspendu ou retiré de l'annuaire revient lui aussi.
 update turath_private.community_members set revoked_at=now() where user_id=pg_temp.qui(103); update public.community_profiles set directory_visible=false where user_id=pg_temp.qui(103); update auth.users set banned_until=now()+interval '1 year' where id=pg_temp.qui(103);
 perform turath_private.tawfeex_exemples_creer(); perform turath_private.tawfeex_exemples_neuf(); perform pg_temp.vrai(v=pg_temp.empreinte() and (select banned_until is null from auth.users where id=pg_temp.qui(103)),'un compte suspendu revient');
end $$;
rollback;
select 'PASS comptes d’exemple : les vrais membres d’abord, rien ne se mélange, masquer, essayer, remettre à neuf';
