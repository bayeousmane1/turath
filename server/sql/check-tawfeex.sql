-- Essais de Tawfeex. Sur une base d'essai seulement (voir essai-tawfeex.sh) : tout se défait à la fin.
do $$begin
 if exists(select 1 from pg_roles where rolname='supabase_admin') and current_setting('turath.essai',true) is distinct from 'oui' then
  raise exception 'Ce contrôle est réservé à une base d''essai. Rien n''a été fait.'; end if;
end$$;
begin;
create function pg_temp.qui(i integer) returns uuid language sql immutable as $$ select ('eeeeeeee-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid $$;
-- Prend la place de quelqu'un : 0 pour un visiteur sans compte, null pour l'administrateur de la base.
create function pg_temp.moi(i integer,p_aal text default 'aal1') returns void language plpgsql as $$ begin
 perform set_config('role','none',true);
 perform set_config('request.jwt.claims',case when coalesce(i,0)=0 then '' else jsonb_build_object('role','authenticated','sub',pg_temp.qui(i),'aal',p_aal)::text end,true);
 perform set_config('role',case when i is null then 'none' when i=0 then 'anon' else 'authenticated' end,true);
end $$;
create function pg_temp.t(p_action text,d jsonb default '{}') returns jsonb language sql volatile as $$ select public.tawfeex(p_action,d) $$;
create function pg_temp.refuse(p_action text,d jsonb,p_attendu text) returns void language plpgsql as $$ begin
 begin perform public.tawfeex(p_action,d); exception when others then
  if sqlstate=p_attendu or sqlerrm=p_attendu then return; end if; raise exception 'refus inattendu de % % : % %',p_action,d,sqlstate,sqlerrm; end;
 raise exception 'accepté à tort : % %',p_action,d; end $$;
create function pg_temp.vrai(p boolean,p_quoi text) returns void language plpgsql as $$ begin if p is distinct from true then raise exception 'ÉCHEC : %',p_quoi; end if; end $$;
create function pg_temp.ids(p jsonb) returns text language sql immutable as $$ select coalesce(string_agg(e->>'id',',' order by n),'') from jsonb_array_elements(p) with ordinality x(e,n) $$;
create function pg_temp.fichier(i integer,p_ext text default 'webp',p_octets integer default 40000,p_age interval default '0') returns text language plpgsql as $$ declare v text:=pg_temp.qui(i)||'/'||gen_random_uuid()||'.'||p_ext; begin
 insert into storage.objects(bucket_id,name,owner_id,metadata,created_at) values('tawfeex',v,pg_temp.qui(i)::text,jsonb_build_object('size',p_octets),now()-p_age); return v; end $$;
create function pg_temp.photo(i integer) returns jsonb language sql as $$ select jsonb_build_object('t','i','p',pg_temp.fichier(i),'g',pg_temp.fichier(i),'w',1200,'h',900,'c','#a08040','intrus','<script>') $$;

insert into auth.users(id,email_confirmed_at,created_at,last_sign_in_at) select pg_temp.qui(i),case when i<>19 then now() end,now(),now() from generate_series(1,20) i;
insert into turath_private.community_members(user_id,joined_at) select pg_temp.qui(i),now()-interval '30 days' from generate_series(1,18) i;
insert into public.community_profiles(user_id,display_name,bio,directory_visible) select pg_temp.qui(i),(array['Awa','Bilal','Coumba','Dame','Élimane','Fatou','Gora','Habib','Ibou','Jaara','Khady','Lamine','Modou','Ndeye','Omar','Penda','Rokhaya','Serigne'])[i]||' Essai','Texte de présentation',true
 from generate_series(1,18) i;
insert into turath_private.staff_roles(user_id,role) values(pg_temp.qui(17),'moderator'),(pg_temp.qui(18),'admin');
insert into public.scholar_applications(user_id,specialties,evidence) values(pg_temp.qui(2),'Langue arabe','Dix années d’enseignement');
insert into public.scholar_reviews(user_id,status,reason) values(pg_temp.qui(2),'approved','Vu');
update turath_private.open_settings set public_since=now()-interval '1 year';
update turath_private.tawfeex_reglages set reponses_depuis=now()-interval '1 hour',part=1;
-- Ce que la base contenait déjà ne doit pas gêner les comptes de cet essai.
update turath_private.market_posts set state='withdrawn' where author::text not like 'eeeeeeee%';

do $$ declare n integer; begin
 perform pg_temp.vrai(not has_schema_privilege('anon','turath_private','usage'),'un visiteur n’entre pas dans le schéma privé');
 select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='turath_private' and (p.proname like 'tawfeex%' or p.proname='plat')
  and p.proname<>'tawfeex_depot' and (has_function_privilege('authenticated',p.oid,'execute') or has_function_privilege('anon',p.oid,'execute'));
 perform pg_temp.vrai(n=0,'fonctions internes fermées');
 select count(*) into n from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='turath_private' and (c.relname like 'tawfeex%' or c.relname like 'forum_repl%') and c.relkind in ('r','v')
  and (has_table_privilege('authenticated',c.oid,'select,insert,update,delete') or has_table_privilege('anon',c.oid,'select,insert,update,delete'));
 perform pg_temp.vrai(n=0,'tables et vues internes fermées');
 select count(*) into n from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='turath_private' and (c.relname like 'tawfeex%' or c.relname like 'forum_repl%') and c.relkind='r' and not c.relrowsecurity;
 perform pg_temp.vrai(n=0,'protection des lignes active partout');
end $$;

-- Publier, et ce qui est refusé.
do $$ declare q jsonb; v jsonb; f text; begin
 perform pg_temp.moi(0);
 perform pg_temp.refuse('publier','{"k":"q","t":"Une question sans compte","droits":true}','42501');
 perform pg_temp.refuse('activite','{}','42501'); perform pg_temp.refuse('membres','{}','42501'); perform pg_temp.refuse('fil','{"mode":"suivis"}','42501'); perform pg_temp.refuse('sante','{}','42501');
 perform pg_temp.moi(19); perform pg_temp.refuse('publier','{"k":"q","t":"Adresse non confirmée","droits":true}','42501');
 perform pg_temp.moi(20); perform pg_temp.refuse('publier','{"k":"q","t":"Pas encore membre","droits":true}','42501');
 perform pg_temp.moi(1);
 perform pg_temp.refuse('publier','{"k":"q","t":"Sans confirmer ses droits"}','droits');
 perform pg_temp.refuse('publier','{"k":"q","t":"Quoi","droits":true}','incomplet'); perform pg_temp.refuse('publier','{"k":"z","t":"Une sorte inconnue","droits":true}','incomplet');
 perform pg_temp.refuse('publier','{"k":"p","t":"","x":" ","droits":true}','23514'); perform pg_temp.refuse('publier','{"k":"a","t":"Sans prix","droits":true}','incomplet');
 perform pg_temp.refuse('publier','{"k":"a","t":"Un livre","px":1000,"total":900,"droits":true}','prix'); perform pg_temp.refuse('publier','{"k":"a","t":"Un livre","px":1000,"total":1000,"r":"inconnu","droits":true}','23514');
 perform pg_temp.refuse('publier','{"k":"a","t":"Un livre","px":-5,"total":-5,"droits":true}','incomplet'); perform pg_temp.refuse('publier','{"k":"p","x":"Texte","f":99,"droits":true}','23514');
 -- Un titre seul suffit à une question, un texte seul à un partage, une photo seule aussi.
 q:=pg_temp.t('publier','{"k":"q","t":"Par où commencer pour apprendre l’arabe ?","s":"Apprendre","droits":true}'); perform pg_temp.vrai(q->>'et'='published','publiée tout de suite');
 v:=pg_temp.t('un',q)->'post'; perform pg_temp.vrai(v->>'k'='q' and v->>'nom'='Awa Essai' and not v ? 'x' and not v ? 'px' and not v ? 'j','carte sans champs vides : '||v::text);
 perform pg_temp.t('publier','{"k":"p","x":"Un texte seul, posé sur une page.","f":4,"droits":true}');
 perform pg_temp.moi(null); q:=jsonb_build_array(pg_temp.photo(1)); perform pg_temp.moi(1);
 v:=pg_temp.t('un',pg_temp.t('publier',jsonb_build_object('k','p','m',q,'f',3,'droits',true)))->'post';
 perform pg_temp.vrai(jsonb_array_length(v->'m')=1 and not (v->'m'->0) ? 'intrus' and not v ? 'f','photo gardée, champ inconnu écarté, pas de page sous une photo : '||v::text);
 -- Les fichiers d'un autre, un fichier absent, deux fois le même, une adresse étrangère.
 perform pg_temp.moi(null); q:=jsonb_build_array(pg_temp.photo(2)); f:=pg_temp.fichier(1); perform pg_temp.moi(1);
 perform pg_temp.refuse('publier',jsonb_build_object('k','p','x','Texte','m',q,'droits',true),'medias');
 perform pg_temp.refuse('publier',jsonb_build_object('k','p','x','Texte','droits',true,'m',jsonb_build_array(jsonb_build_object('t','i','p',f,'g',pg_temp.qui(1)||'/'||gen_random_uuid()||'.webp','w',10,'h',10,'c','#ffffff'))),'medias');
 perform pg_temp.refuse('publier',jsonb_build_object('k','p','x','Texte','droits',true,'m',jsonb_build_array(jsonb_build_object('t','i','p',f,'g',f,'w',10,'h',10,'c','#ffffff'))),'medias');
 perform pg_temp.refuse('publier','{"k":"p","x":"Texte","droits":true,"m":[{"t":"i","p":"https://exemple.invalid/a.webp","g":"b","w":1,"h":1,"c":"#ffffff"}]}','medias');
 perform pg_temp.refuse('publier','{"k":"p","x":"Texte","droits":true,"m":{"t":"i"}}','medias');
 -- Commission de l'administration, puis validation avant publication.
 perform pg_temp.moi(null); update turath_private.forum_rules set basis_points=500,policy='notes'; perform pg_temp.moi(1);
 perform pg_temp.refuse('publier','{"k":"a","t":"Un livre","px":1000,"total":1000,"droits":true}','prix');
 q:=pg_temp.t('publier','{"k":"a","t":"Un livre à relire","px":1000,"total":1050,"r":"livres","droits":true}'); perform pg_temp.vrai(q->>'et'='pending','en attente');
 v:=pg_temp.t('un',q)->'post'; perform pg_temp.vrai(v->>'et'='pending' and v->>'px'='1050' and v->>'nt'='1000','l’auteur voit sa publication en attente, et sa part : '||v::text); perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'les autres non');
 perform pg_temp.moi(null); update turath_private.forum_rules set basis_points=0,policy='instant'; update turath_private.market_posts set state='withdrawn' where author=pg_temp.qui(1); perform pg_temp.moi(1);
 for i in 1..15 loop perform pg_temp.t('publier',jsonb_build_object('k','p','x','Partage '||i,'droits',true)); end loop;
 begin for i in 16..21 loop perform pg_temp.t('publier',jsonb_build_object('k','p','x','Partage '||i,'droits',true)); end loop; raise exception 'limite absente';
 exception when others then if sqlerrm<>'limite-jour' then raise; end if; end;
 perform pg_temp.moi(null); delete from turath_private.market_posts where author=pg_temp.qui(1);
end $$;

-- Le fil : page après page, sans trou ni doublon ; l'accueil des autres fait monter ; les gestes se comptent juste.
do $$ declare v jsonb; vus text[]:='{}'; tous integer; a uuid; b uuid; r jsonb; begin
 insert into turath_private.market_posts(author,title,body,net,stock,state,question,topic,created)
  select pg_temp.qui(1+i%5),'Question numéro '||i||' ?','Texte '||i,0,0,'published',i%2=0,case when i%3=0 then 'Livres' else '' end,now()-make_interval(hours=>i) from generate_series(1,47) i;
 perform pg_temp.moi(6); v:=pg_temp.t('fil','{"n":10}');
 loop vus:=vus||string_to_array(pg_temp.ids(v->'posts'),','); exit when v->'apres'='null'::jsonb; v:=pg_temp.t('fil',jsonb_build_object('n',10,'apres',v->'apres')); end loop;
 perform pg_temp.vrai(cardinality(vus)=47 and (select count(distinct x) from unnest(vus) x)=47,'47 publications en cinq pages : '||cardinality(vus));
 v:=pg_temp.t('fil','{"mode":"recents","n":30}'); vus:=string_to_array(pg_temp.ids(v->'posts'),','); v:=pg_temp.t('fil',jsonb_build_object('mode','recents','n',30,'apres',v->'apres'));
 vus:=vus||string_to_array(pg_temp.ids(v->'posts'),','); perform pg_temp.vrai((select count(distinct x) from unnest(vus) x)=47 and v->'apres'='null'::jsonb,'l’ordre du temps aussi');
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('fil','{"s":"Livres","n":30}')->'posts')=15,'un sujet'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('fil','{"mode":"sans-reponse","n":30}')->'posts')=23,'sans réponse');
 a:=vus[40]::uuid; perform pg_temp.vrai((select array_position(string_to_array(pg_temp.ids(pg_temp.t('fil','{"n":10}')->'posts'),','),a::text)) is null,'une ancienne publication n’est pas en tête');
 for i in 6..16 loop perform pg_temp.moi(i); if (pg_temp.t('un',jsonb_build_object('id',a))->'post'->>'a')::uuid<>pg_temp.qui(i) then r:=pg_temp.t('aimer',jsonb_build_object('id',a)); r:=pg_temp.t('aimer',jsonb_build_object('id',a)); end if; end loop;
 perform pg_temp.vrai(r->>'j'='11','onze personnes, chacune une fois : '||r::text);
 perform pg_temp.vrai(array_position(string_to_array(pg_temp.ids(pg_temp.t('fil','{"n":10}')->'posts'),','),a::text)=1,'aimée par onze personnes, elle remonte en tête');
 r:=pg_temp.t('aimer',jsonb_build_object('id',a,'oui',false)); perform pg_temp.vrai(r->>'j'='10' and not (pg_temp.t('un',jsonb_build_object('id',a))->'post') ? 'jm','un j’aime se retire');
 perform pg_temp.moi(null); b:=(select author from turath_private.market_posts where id=a); perform pg_temp.moi((select i from generate_series(1,5) i where pg_temp.qui(i)=b));
 perform pg_temp.refuse('aimer',jsonb_build_object('id',a),'42501');
 -- Garder, suivre.
 perform pg_temp.moi(7); perform pg_temp.t('garder',jsonb_build_object('id',a)); perform pg_temp.vrai(pg_temp.ids(pg_temp.t('fil','{"mode":"gardes"}')->'posts')=a::text,'gardée');
 perform pg_temp.vrai(pg_temp.t('fil','{"mode":"suivis"}')->'posts'='[]'::jsonb,'personne suivi'); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(3))); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(3)));
 perform pg_temp.vrai((select bool_and(e->>'a'=pg_temp.qui(3)::text and (e->>'sm')::boolean) and count(*)=10 from jsonb_array_elements(pg_temp.t('fil','{"mode":"suivis","n":30}')->'posts') e),'le fil des personnes suivies');
 perform pg_temp.refuse('suivre',jsonb_build_object('id',pg_temp.qui(7)),'42501');
 -- Épinglée par l'équipe : en tête, une seule fois, et seulement sur la première page.
 perform pg_temp.moi(17,'aal1'); perform pg_temp.refuse('epingler',jsonb_build_object('id',vus[47],'jours',2),'42501'); perform pg_temp.moi(17,'aal2'); perform pg_temp.t('epingler',jsonb_build_object('id',vus[47],'jours',2));
 perform pg_temp.moi(0); v:=pg_temp.t('fil','{"n":10}'); perform pg_temp.vrai(v->'posts'->0->>'id'=vus[47] and (v->'posts'->0->>'ep')::boolean,'épinglée en tête, pour les visiteurs aussi');
 perform pg_temp.moi(null); delete from turath_private.market_posts where author::text like 'eeeeeeee%';
end $$;

-- Une discussion : réponses, voix, réactions, réponse retenue ; ce que voit un visiteur.
do $$ declare q jsonb; r1 jsonb; r2 jsonb; r3 jsonb; v jsonb; m jsonb; x jsonb; begin
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"q","t":"Qui relie les livres anciens à Dakar ?","x":"Le mien perd ses pages.","s":"Livres","v":"Dakar","droits":true}');
 perform pg_temp.moi(2); r1:=pg_temp.t('repondre',q||'{"x":"Un atelier près du marché, il reprend la couture.","c":"Vu sur place"}'); perform pg_temp.vrai((r1->>'sv')::boolean and r1->>'c'='Vu sur place','réponse d’un savant vérifié : '||r1::text);
 perform pg_temp.moi(null); m:=jsonb_build_array(jsonb_build_object('t','v','p',pg_temp.fichier(3,'webm'),'s',42,'o','0123456789abcdefghij')); perform pg_temp.moi(3);
 r2:=pg_temp.t('repondre',q||jsonb_build_object('m',m)); perform pg_temp.vrai(r2->'m'->0->>'s'='42' and not r2 ? 'x','une voix seule suffit : '||r2::text);
 perform pg_temp.refuse('repondre',q||'{"x":" "}','incomplet'); perform pg_temp.moi(null); m:=m||jsonb_build_array(jsonb_build_object('t','v','p',pg_temp.fichier(3,'webm'),'s',4,'o','0123456789')); perform pg_temp.moi(3); perform pg_temp.refuse('repondre',q||jsonb_build_object('m',m),'medias');
 perform pg_temp.moi(4); r3:=pg_temp.t('repondre',q||'{"x":"Je ne sais pas, mais cela m’intéresse."}'); perform pg_temp.refuse('utile',r3,'42501'); perform pg_temp.refuse('choisir',r1,'42501');
 perform pg_temp.vrai((pg_temp.t('utile',jsonb_build_object('id',r2->'id'))->>'u')::int=1,'utile'); perform pg_temp.moi(5); perform pg_temp.vrai((pg_temp.t('utile',jsonb_build_object('id',r2->'id'))->>'u')::int=2,'utile deux fois');
 v:=pg_temp.t('fil')->'posts'->0; perform pg_temp.vrai(v->'mr'->>'id'=r2->>'id' and v->'mr'->>'vx'='42' and v->>'n'='3','la meilleure réponse est celle que les membres trouvent utile : '||v::text);
 perform pg_temp.moi(1); perform pg_temp.t('choisir',jsonb_build_object('id',r1->'id')); v:=pg_temp.t('un',q);
 perform pg_temp.vrai(pg_temp.ids(v->'reponses')=concat_ws(',',r1->>'id',r2->>'id',r3->>'id') and (v->'reponses'->0->>'ch')::boolean,'retenue, puis utile, puis la plus ancienne : '||(v->'reponses')::text);
 perform pg_temp.t('choisir',jsonb_build_object('id',r3->'id')); perform pg_temp.vrai((select count(*) from jsonb_array_elements(pg_temp.t('un',q)->'reponses') e where (e->>'ch')::boolean)=1,'une seule réponse retenue');
 perform pg_temp.t('choisir',jsonb_build_object('id',r3->'id','oui',false)); perform pg_temp.vrai((select count(*) from jsonb_array_elements(pg_temp.t('un',q)->'reponses') e where (e->>'ch')::boolean)=0,'on peut changer d’avis'); perform pg_temp.t('choisir',jsonb_build_object('id',r1->'id'));
 for i in 1..4 loop perform pg_temp.moi(i); x:=pg_temp.t('repliquer',jsonb_build_object('id',r1->'id','x','Merci '||i)); end loop;
 -- Dans une même transaction toutes les heures sont égales : les écarter, comme dans la vie.
 perform pg_temp.moi(null); update turath_private.forum_replies set created=created+make_interval(secs=>right(body,1)::int) where body like 'Merci %'; perform pg_temp.moi(4);
 v:=pg_temp.t('un',q)->'reponses'->0; perform pg_temp.vrai(v->>'rn'='4' and jsonb_array_length(v->'rs')=2 and v->'rs'->0->>'x'='Merci 1','quatre réactions, deux montrées : '||v::text);
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('repliques',jsonb_build_object('id',r1->'id')))=4,'et toutes à la demande'); perform pg_temp.moi(3); perform pg_temp.refuse('retirer-replique',x,'42501'); perform pg_temp.moi(4); perform pg_temp.t('retirer-replique',x);
 -- Sans compte : la question, les réponses et les voix ; rien de ce qu'un membre a réservé.
 perform pg_temp.moi(0); v:=pg_temp.t('un',q); perform pg_temp.vrai(jsonb_array_length(v->'reponses')=3 and v->'cachees'='null'::jsonb and v->'reponses'->0->>'rn'='3' and not v::text ~ '"(um|jm|gm|sm)"','un visiteur lit la discussion : '||v::text);
 perform pg_temp.moi(3); perform pg_temp.vrai(pg_temp.t('ouvrir','{"oui":false}')='false'::jsonb,'réservé aux membres'); perform pg_temp.moi(0); v:=pg_temp.t('un',q); perform pg_temp.vrai(pg_temp.ids(v->'reponses')=concat_ws(',',r1->>'id',r3->>'id') and v->>'cachees'='1','sa réponse n’est plus lue sans compte, son nombre est dit');
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('repliques',jsonb_build_object('id',r1->'id')))=2,'sa réaction non plus'); perform pg_temp.refuse('repliques',jsonb_build_object('id',r2->'id'),'42501'); perform pg_temp.vrai((pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(3)))->>'absent')::boolean,'ni son profil');
 perform pg_temp.moi(1); perform pg_temp.t('ouvrir','{"oui":false}'); perform pg_temp.moi(0); v:=pg_temp.t('un',q); perform pg_temp.vrai(v='{"absent":true,"membres":true}'::jsonb and pg_temp.t('fil')->'posts'='[]'::jsonb,'une publication réservée : seulement une invitation à se connecter : '||v::text); perform pg_temp.refuse('reponses',q,'42501');
 perform pg_temp.moi(5); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('un',q)->'reponses')=3,'un membre lit tout');
 perform pg_temp.moi(1); perform pg_temp.t('ouvrir'); perform pg_temp.moi(3); perform pg_temp.t('ouvrir');
 -- Une réponse plus ancienne que l'installation reste entre membres.
 perform pg_temp.moi(null); update turath_private.forum_answers set created=now()-interval '2 hours' where id=(r3->>'id')::uuid; perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('un',q)->>'cachees'='1','réponse d’avant l’installation : toujours réservée');
 -- Bloquer coupe dans les deux sens, partout.
 perform pg_temp.moi(5); insert into public.community_blocks(blocked_id) values(pg_temp.qui(2)); v:=pg_temp.t('un',q); perform pg_temp.vrai(pg_temp.ids(v->'reponses')=concat_ws(',',r2->>'id',r3->>'id'),'ses réponses disparaissent'); perform pg_temp.refuse('repliquer',jsonb_build_object('id',r1->'id','x','Non'),'42501');
 perform pg_temp.vrai(pg_temp.t('chercher','{"q":"bilal"}')->'membres'='[]'::jsonb and (pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(2)))->>'bq')::boolean,'on retrouve son profil pour débloquer, pas dans la recherche');
 perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(5)))->>'absent')::boolean and pg_temp.t('membres','{"q":"elimane"}')='[]'::jsonb,'l’autre ne la trouve plus'); perform pg_temp.moi(5); delete from public.community_blocks where blocked_id=pg_temp.qui(2);
 -- Retirer sa réponse, retirer sa publication : les fichiers à effacer sont rendus.
 perform pg_temp.moi(3); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('retirer-reponse',jsonb_build_object('id',r2->'id'))->'effacer')=1,'fichier de la voix à effacer'); perform pg_temp.refuse('retirer',q,'42501');
 perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('un',q)->'post'->>'n'='2','le compte suit'); perform pg_temp.t('retirer',q); perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'retirée'); perform pg_temp.refuse('repondre',q||'{"x":"Trop tard"}','42501');
 perform pg_temp.moi(null); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Chercher, avec ou sans accents, en français ou en arabe ; les questions déjà posées.
do $$ declare v jsonb; begin
 insert into turath_private.market_posts(author,title,body,net,stock,state,question,topic,locality) values(pg_temp.qui(1),'Où écouter des khassaïdes à Thiès ?','Le soir, en famille.',0,0,'published',true,'Khassaïdes','Thiès'),
  (pg_temp.qui(2),'كيف أتعلّم القراءة؟','سؤال عن التعلّم',0,0,'published',true,'Apprendre',''),(pg_temp.qui(3),'Remise de 50% sur les cahiers','Chez ʿAbd al-Qâdir',2000,3,'published',false,'','Touba');
 perform pg_temp.moi(0);
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('chercher','{"q":"KHASSAIDES thies"}')->'posts')=1,'sans accents'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('chercher','{"q":"أتعلم"}')->'posts')=1,'sans les signes de lecture arabes');
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('chercher','{"q":"abd al-qadir"}')->'posts')=1,'sans signes de transcription'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('chercher','{"q":"50%"}')->'posts')=1 and pg_temp.t('chercher','{"q":"5_%"}')->'posts'='[]'::jsonb,'les signes % et _ sont des lettres comme les autres');
 perform pg_temp.vrai(pg_temp.t('chercher','{"q":"  "}')='{"posts":[],"membres":[]}'::jsonb and pg_temp.t('chercher','{"q":"khassaides touba"}')->'posts'='[]'::jsonb,'tous les mots comptent');
 v:=pg_temp.t('semblables','{"t":"Où peut-on écouter les Khassaides ?"}'); perform pg_temp.vrai(jsonb_array_length(v)=1 and v->0->>'t' like 'Où écouter%','une question semblable existe déjà : '||v::text); perform pg_temp.vrai(pg_temp.t('semblables','{"t":"Où est"}')='[]'::jsonb,'mots trop courts');
 v:=pg_temp.t('themes'); perform pg_temp.vrai(jsonb_array_length(v)=2,'sujets du moment : '||v::text); perform pg_temp.moi(5); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('chercher','{"q":"elimane"}')->'membres')=0 and jsonb_array_length(pg_temp.t('membres','{"q":"coumba"}'))=1,'un membre, pas soi-même');
 v:=pg_temp.t('membres'); perform pg_temp.vrai(v->0->>'nom'='Bilal Essai','savants vérifiés d’abord : '||(v->0)::text); perform pg_temp.moi(null); delete from turath_private.market_posts where author::text like 'eeeeeeee%';
 -- L'annuaire se filtre : savants vérifiés, langue parlée (écrite en toutes lettres ou en code), mot de la présentation.
 update public.community_profiles set languages=array['Français ','wo'],bio='Couture et broderie' where user_id=pg_temp.qui(3); perform pg_temp.moi(5);
 perform pg_temp.vrai(pg_temp.t('membres','{"lg":"Wolof"}')->0->>'nom' like 'Coumba%' and jsonb_array_length(pg_temp.t('membres','{"lg":"français"}'))=1 and pg_temp.t('membres','{"lg":"Arabe"}')='[]'::jsonb
  and pg_temp.t('membres','{"q":"broderie"}')->0->>'nom' like 'Coumba%' and pg_temp.t('membres','{"q":"broderie","lg":"Anglais"}')='[]'::jsonb,'langue et présentation');
 v:=pg_temp.t('membres','{"sv":true}'); perform pg_temp.vrai(jsonb_array_length(v)>=1 and not exists(select from jsonb_array_elements(v) x where x->>'sv' is null),'savants vérifiés seulement : '||v::text);
 perform pg_temp.moi(null); update public.community_profiles set languages='{}',bio='' where user_id=pg_temp.qui(3);
end $$;

-- Le Marché : rayons, prix, ville, état, dons ; réserver, conclure, prévenir.
do $$ declare a jsonb; b jsonb; c jsonb; v jsonb; o jsonb; begin
 perform pg_temp.moi(1); a:=pg_temp.t('publier','{"k":"a","t":"Chapelet en bois","px":3000,"total":3000,"r":"chapelets","e":"neuf","v":"Dakar","st":2,"droits":true}');
 b:=pg_temp.t('publier','{"k":"a","t":"Boubou brodé","px":25000,"total":25000,"r":"tenues","e":"bon","v":"Thiès","droits":true}'); c:=pg_temp.t('publier','{"k":"a","t":"Livres d’école","dn":true,"r":"livres","v":"Dakar","droits":true}');
 perform pg_temp.moi(0);
 perform pg_temp.vrai(pg_temp.ids(pg_temp.t('marche','{"tri":"prix"}')->'posts')=concat_ws(',',c->>'id',a->>'id',b->>'id'),'du moins cher au plus cher'); perform pg_temp.vrai(pg_temp.ids(pg_temp.t('marche','{"tri":"prix-haut"}')->'posts')=concat_ws(',',b->>'id',a->>'id',c->>'id'),'et l’inverse');
 perform pg_temp.vrai(pg_temp.ids(pg_temp.t('marche','{"r":"tenues"}')->'posts')=b->>'id' and pg_temp.ids(pg_temp.t('marche','{"v":"thies"}')->'posts')=b->>'id' and pg_temp.ids(pg_temp.t('marche','{"e":"neuf"}')->'posts')=a->>'id' and pg_temp.ids(pg_temp.t('marche','{"dn":true}')->'posts')=c->>'id'
  and pg_temp.ids(pg_temp.t('marche','{"min":1000,"max":5000}')->'posts')=a->>'id' and pg_temp.ids(pg_temp.t('marche','{"q":"brode"}')->'posts')=b->>'id','rayon, ville, état, don, prix, mots');
 v:=pg_temp.t('marche','{"n":2}'); perform pg_temp.vrai(v->>'suite'='2' and jsonb_array_length(pg_temp.t('marche','{"n":2,"de":2}')->'posts')=1,'page suivante'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('fil')->'posts')=3,'les annonces passent aussi dans le fil');
 perform pg_temp.refuse('reserver',a||'{"total":3000}','42501'); perform pg_temp.moi(1); perform pg_temp.refuse('reserver',a||'{"total":3000}','prix'); perform pg_temp.moi(2); perform pg_temp.refuse('reserver',a||'{"total":2000}','prix');
 o:=pg_temp.t('reserver',a||'{"total":3000}'); begin perform pg_temp.t('reserver',a||'{"total":3000}'); raise exception 'double réservation'; exception when unique_violation then null; end;
 v:=pg_temp.t('un',a); perform pg_temp.vrai(v->'ma_commande'->>'et'='requested' and v->'post'->>'st'='1' and not v->'post' ? 'nt' and v->'vendeur'->>'annonces'='3','ma réservation, le stock, le vendeur : '||v::text); perform pg_temp.t('reserver',c||'{"total":0}');
 perform pg_temp.moi(3); perform pg_temp.refuse('reserver',c||'{"total":0}','prix'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('marche')->'posts')=2,'un don réservé quitte le rayon');
 perform pg_temp.moi(1); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select count(*) from jsonb_array_elements(v) e where e->>'o'='commande' and e->>'et'='requested' and e->>'nom'='Bilal Essai' and not e ? 'achat')=2,'le vendeur est prévenu : '||v::text);
 -- La suite de la réservation passe par le module d'origine, qui prévient aussi.
 perform public.community_market('accept',a||jsonb_build_object('order',o->'id')); perform pg_temp.moi(2); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select count(*) from jsonb_array_elements(v) e where e->>'o'='commande' and e->>'et'='accepted' and (e->>'achat')::boolean)=1,'l’acheteur aussi : '||v::text);
 perform pg_temp.moi(1); perform public.community_market('deliver',a||jsonb_build_object('order',o->'id')); perform pg_temp.moi(2); perform public.community_market('complete',a||jsonb_build_object('order',o->'id')); perform public.community_reviews('leave',jsonb_build_object('order',o->'id','stars',5,'body','Parfait'));
 perform pg_temp.moi(0); v:=pg_temp.t('un',a)->'vendeur'; perform pg_temp.vrai(v->>'note'='5.0' and v->>'n'='1','la note du vendeur se lit : '||v::text);
 -- Modifier : le prix, le stock, le texte ; une question ne devient pas une annonce.
 perform pg_temp.moi(1); perform pg_temp.refuse('modifier',b||'{"px":20000,"total":19000}','prix'); perform pg_temp.t('modifier',b||'{"st":4}'); perform pg_temp.vrai(not (pg_temp.t('un',b)->'post') ? 'mo','changer le stock n’est pas retoucher'); perform pg_temp.t('modifier',b||'{"px":20000,"total":20000,"t":"Boubou brodé, prix baissé"}');
 v:=pg_temp.t('un',b)->'post'; perform pg_temp.vrai(v->>'nt'='20000' and v->>'px'='20000' and v->>'st'='4' and (v->>'mo')::boolean and v->>'t' like '%baissé' and v->>'r'='tenues','modifiée : '||v::text); perform pg_temp.t('modifier',b||'{"st":0}'); perform pg_temp.moi(2); perform pg_temp.refuse('modifier',b||'{"st":9}','42501');
 perform pg_temp.vrai(position(b->>'id' in pg_temp.ids(pg_temp.t('marche')->'posts'))=0 and pg_temp.t('un',b)->'post'->>'st'='0','épuisée : hors du rayon, toujours lisible'); perform pg_temp.moi(null); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- L'activité : une ligne par sujet, un compte de nouveautés, pas de ligne en trop.
do $$ declare q jsonb; r jsonb; v jsonb; n integer; begin
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"q","t":"Une question pour l’activité ?","droits":true}'); perform pg_temp.vrai(pg_temp.t('pouls')='{"a":0,"m":0}'::jsonb,'rien de neuf');
 for i in 2..9 loop perform pg_temp.moi(i); perform pg_temp.t('aimer',q); r:=pg_temp.t('repondre',q||jsonb_build_object('x','Réponse '||i)); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(1))); end loop;
 perform pg_temp.moi(1); perform pg_temp.t('utile',r); perform pg_temp.t('choisir',r); perform pg_temp.t('repliquer',r||'{"x":"Merci"}');
 v:=pg_temp.t('activite'); perform pg_temp.vrai(jsonb_array_length(v->'avis')=3 and (select bool_and(e->>'n'='8' and e->>'nom'='Ibou Essai') from jsonb_array_elements(v->'avis') e),'huit personnes, trois lignes : '||v::text); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='3','trois nouveautés');
 perform pg_temp.moi(null); update turath_private.tawfeex_avis set le=le-interval '1 minute'; perform pg_temp.moi(1); perform pg_temp.t('vu'); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='0','vues');
 perform pg_temp.moi(9); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select string_agg(e->>'o',',' order by e->>'o') from jsonb_array_elements(v) e)='choisie,replique,utile','celui qui a répondu : retenue, réaction, utile : '||v::text);
 -- Aimer, retirer, aimer encore : l'auteur n'est pas dérangé deux fois par la même personne.
 perform pg_temp.t('aimer',q||'{"oui":false}'); perform pg_temp.t('aimer',q); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='0','pas de relance'); perform pg_temp.moi(10); perform pg_temp.t('aimer',q); perform pg_temp.moi(1);
 perform pg_temp.moi(null); select count(*) into n from turath_private.tawfeex_avis where pour=pg_temp.qui(1) and le=now(); perform pg_temp.vrai(n=1,'une autre personne, si');
 -- Une personne bloquée ne prévient plus.
 perform pg_temp.moi(1); insert into public.community_blocks(blocked_id) values(pg_temp.qui(10)); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai(not v::text like '%Jaara%','ni ne se voit : '||v::text);
 -- Demander une réponse passe par le module d'origine.
 perform public.community_ask('ask',jsonb_build_object('post',q->'id','target',pg_temp.qui(11))); perform pg_temp.moi(11); perform pg_temp.vrai(pg_temp.t('activite')->'avis'->0->>'o'='demande','on me demande de répondre');
 perform pg_temp.moi(null); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis; delete from public.community_blocks; delete from turath_private.forum_follows;
end $$;

-- Les signalements et l'équipe.
do $$ declare q jsonb; r jsonb; s jsonb; v jsonb; begin
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"p","x":"Un partage signalé","droits":true}'); perform pg_temp.refuse('signaler',q||'{"quoi":"post","motif":"Moi-même"}','42501'); perform pg_temp.moi(2); r:=pg_temp.t('repondre',q||'{"x":"Une réponse signalée"}'); perform pg_temp.moi(3); s:=pg_temp.t('repliquer',r||'{"x":"Une réaction signalée"}');
 perform pg_temp.moi(null); update turath_private.community_members set joined_at=now() where user_id=pg_temp.qui(4);
 for i in 4..7 loop perform pg_temp.moi(i); perform pg_temp.refuse('signaler',q||'{"quoi":"post","motif":""}','incomplet'); perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Publicité"}'); perform pg_temp.t('signaler',r||'{"quoi":"reponse","motif":"Blessant"}'); perform pg_temp.t('signaler',s||'{"quoi":"replique","motif":"Blessant"}'); end loop;
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('un',q)->'reponses')=1,'trois signalements anciens et un compte du jour : rien ne disparaît');
 perform pg_temp.moi(8); perform pg_temp.t('signaler',s||'{"quoi":"replique","motif":"Blessant"}'); perform pg_temp.t('signaler',r||'{"quoi":"reponse","motif":"Blessant"}'); perform pg_temp.vrai(pg_temp.t('un',q)->'reponses'='[]'::jsonb and not (pg_temp.t('un',q)->'post') ? 'n','la réponse attend une relecture');
 perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Publicité"}'); perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'la publication aussi'); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('un',q)->'post'->>'et'='paused' and exists(select from jsonb_array_elements(pg_temp.t('activite')->'avis') e where e->>'o'='relecture' and e->>'et'='paused'),'l’auteur le sait');
 perform pg_temp.moi(5); perform pg_temp.refuse('a-relire','{}','42501'); perform pg_temp.moi(17); perform pg_temp.refuse('a-relire','{}','42501'); perform pg_temp.moi(17,'aal2'); v:=pg_temp.t('a-relire');
 perform pg_temp.vrai(v->'posts'->0->>'n'='5' and v->'posts'->0->'motifs'='["Publicité"]'::jsonb and v->'reponses'->0->>'n'='5' and v->'repliques'->0->>'n'='5','tout est dans la file : '||v::text); perform pg_temp.refuse('sante','{}','42501');
 perform pg_temp.refuse('trancher',q||'{"quoi":"post","garder":false}','incomplet'); perform pg_temp.t('trancher',q||'{"quoi":"post","garder":true}'); perform pg_temp.t('trancher',r||'{"quoi":"reponse","garder":true}'); perform pg_temp.t('trancher',s||'{"quoi":"replique","garder":false,"motif":"Blessant"}');
 perform pg_temp.vrai(pg_temp.t('a-relire')='{"posts":[],"reponses":[],"repliques":[]}'::jsonb,'file vide'); perform pg_temp.moi(9); v:=pg_temp.t('un',q); perform pg_temp.vrai(jsonb_array_length(v->'reponses')=1 and not (v->'reponses'->0) ? 'rn','relue : la publication et la réponse reviennent, pas la réaction : '||v::text);
 for i in 5..9 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Encore"}'); end loop; perform pg_temp.vrai(not pg_temp.t('un',q) ? 'absent','déjà relue : elle ne disparaît plus toute seule');
 perform pg_temp.moi(18,'aal2'); perform pg_temp.t('trancher',q||'{"quoi":"post","garder":false,"motif":"Hors sujet"}'); perform pg_temp.moi(1); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select count(*) from jsonb_array_elements(v) e where e->>'o'='relecture' and e->>'et'='paused' and e->>'co'='Hors sujet')=1,'l’auteur lit la raison : '||v::text); perform pg_temp.refuse('modifier',q||'{"x":"Je la remets"}','42501');
 perform pg_temp.moi(6); perform pg_temp.t('signaler',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'motif','Abus')); perform pg_temp.t('signaler',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'motif','Abus')); perform pg_temp.moi(null); perform pg_temp.vrai((select count(*) from public.community_reports where target_id=pg_temp.qui(1))=1,'un membre signalé, une fois par jour');
 -- Un membre exclu lit comme un visiteur et n'agit plus ; ce qu'il a écrit ne se lit plus.
 perform pg_temp.moi(3); q:=pg_temp.t('publier','{"k":"p","x":"Avant exclusion","droits":true}'); perform pg_temp.moi(null); update turath_private.community_members set revoked_at=now() where user_id=pg_temp.qui(3); perform pg_temp.moi(3); perform pg_temp.refuse('publier','{"k":"p","x":"Après","droits":true}','42501'); perform pg_temp.refuse('pouls','{}','42501'); perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'plus lu'); perform pg_temp.moi(null); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- L'espace de fichiers : chacun dans son dossier, dans la limite de la place. Le verrou est celui que lève le service de fichiers.
do $$ declare n text; v jsonb; begin
 perform set_config('storage.allow_delete_query','true',true);
 perform pg_temp.moi(5); n:=pg_temp.qui(5)||'/'||gen_random_uuid()||'.webp'; insert into storage.objects(bucket_id,name) values('tawfeex',n); perform pg_temp.vrai((select count(*) from storage.objects)=1,'je ne vois que les miens');
 begin insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(6)||'/'||gen_random_uuid()||'.webp'); raise exception 'dossier d’un autre'; exception when insufficient_privilege then null; end;
 begin insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(5)||'/page.html'); raise exception 'nom libre'; exception when insufficient_privilege then null; end;
 begin insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(5)||'/../'||pg_temp.qui(6)||'/'||gen_random_uuid()||'.webp'); raise exception 'chemin détourné'; exception when insufficient_privilege then null; end;
 perform pg_temp.moi(0); begin insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(5)||'/'||gen_random_uuid()||'.webp'); raise exception 'sans compte'; exception when insufficient_privilege then null; end; perform pg_temp.vrai((select count(*) from storage.objects)=0,'un visiteur ne liste rien');
 perform pg_temp.moi(6); delete from storage.objects where name=n; perform pg_temp.moi(5); perform pg_temp.vrai((select count(*) from storage.objects where name=n)=1,'personne n’efface chez moi'); update storage.objects set name=pg_temp.qui(5)||'/'||gen_random_uuid()||'.webp' where name=n; perform pg_temp.vrai((select count(*) from storage.objects where name=n)=1,'un fichier ne se remplace pas');
 delete from storage.objects where name=n; perform pg_temp.vrai((select count(*) from storage.objects)=0,'je peux effacer les miens');
 perform pg_temp.moi(null); perform pg_temp.fichier(5,'webp',1000) from generate_series(1,80); perform pg_temp.moi(5); begin insert into storage.objects(bucket_id,name) values('tawfeex',n); raise exception 'limite du jour'; exception when insufficient_privilege then null; end;
 perform pg_temp.moi(null); update storage.objects set created_at=now()-interval '3 days' where name like pg_temp.qui(5)||'/%'; perform pg_temp.moi(5); insert into storage.objects(bucket_id,name) values('tawfeex',n); perform pg_temp.moi(null); perform pg_temp.fichier(5,'mp4',60000000); perform pg_temp.moi(5);
 begin insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(5)||'/'||gen_random_uuid()||'.webp'); raise exception 'place d’un membre'; exception when insufficient_privilege then null; end; perform pg_temp.vrai((pg_temp.t('moi')->>'octets')::bigint>60000000,'ma place prise se lit');
 perform pg_temp.moi(null); perform pg_temp.fichier(7,'mp4',900000000); perform pg_temp.moi(6); begin insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(6)||'/'||gen_random_uuid()||'.webp'); raise exception 'place de tous'; exception when insufficient_privilege then null; end;
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('sante'); perform pg_temp.vrai((v->'fichiers'->>'octets')::bigint>950000000 and v->>'comptes_7j'>='20' and (v->>'base')::bigint>1000000 and (v->>'orphelins')::int=80 and v ? 'actifs_30j' and v->'limites'->0 ? 'pc','la santé du serveur : '||v::text);
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('orphelins'))=80,'fichiers sans usage depuis plus d’un jour'); delete from storage.objects where name in (select jsonb_array_elements_text(pg_temp.t('orphelins'))); perform pg_temp.vrai(pg_temp.t('orphelins')='[]'::jsonb,'l’équipe les efface');
 -- Un compte supprimé ne laisse pas ses photos : elles partent sans attendre un jour. Un envoi en cours, lui, n'est pas touché.
 perform pg_temp.moi(null); delete from storage.objects; perform pg_temp.fichier(6); n:=pg_temp.fichier(99); perform pg_temp.moi(18,'aal2');
 perform pg_temp.vrai(pg_temp.t('orphelins')=jsonb_build_array(n),'les fichiers d’un compte supprimé'); delete from storage.objects where name=n; perform pg_temp.vrai(pg_temp.t('orphelins')='[]'::jsonb,'l’équipe les efface aussi');
 perform pg_temp.moi(null); perform pg_temp.vrai((select count(*) from storage.objects)=1,'l’envoi en cours est resté'); delete from storage.objects;
end $$;

-- Le trafic : une connexion ou un mois trop gourmands attendent, les autres continuent.
do $$ declare v jsonb; begin
 insert into turath_private.market_posts(author,title,body,net,stock,state,question) select pg_temp.qui(1),'Question longue '||i||' ?',repeat('Texte ',200),0,0,'published',true from generate_series(1,20) i;
 update turath_private.garde_plafonds set un=60000,tous=1000000,garanti=3000 where quoi='tawfeex-lu'; delete from turath_private.garde_totaux where quoi='tawfeex-lu'; delete from turath_private.garde_connexions where quoi='tawfeex-lu';
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.1"}',true); perform pg_temp.moi(0); for i in 1..60 loop v:=pg_temp.t('fil'); exit when v ? 'e'; end loop; perform pg_temp.vrai(v='{"e":"busy"}'::jsonb,'une connexion trop gourmande attend');
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.2"}',true); perform pg_temp.vrai(pg_temp.t('fil') ? 'posts','les autres lisent'); perform pg_temp.moi(null); update turath_private.garde_plafonds set tous=1000 where quoi='tawfeex-lu'; delete from turath_private.garde_connexions; perform pg_temp.moi(0);
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.3"}',true); perform pg_temp.vrai(pg_temp.t('themes') ? 'e' is not true,'le mois est épuisé : chacun garde une petite part'); for i in 1..60 loop v:=pg_temp.t('fil'); exit when v ? 'e'; end loop; perform pg_temp.vrai(v ? 'e','puis attend');
 perform pg_temp.moi(2); perform pg_temp.vrai(pg_temp.t('publier','{"k":"p","x":"On peut toujours publier","droits":true}') ? 'id','agir reste possible');
 begin perform pg_temp.t('fil',jsonb_build_object('x',repeat('a',50000))); raise exception 'demande trop lourde'; exception when invalid_parameter_value then null; end; perform pg_temp.refuse('inconnue','{}','action inconnue');
end $$;
rollback;
select 'PASS Tawfeex : droits, publications, fil, discussions, visiteurs, blocages, recherche, Marché, activité, signalements, fichiers, limites';
