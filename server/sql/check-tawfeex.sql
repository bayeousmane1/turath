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
-- Les comptes affichés sont-ils ceux qu'on trouve en comptant ? Appelée à la fin de chaque série de gestes.
create function pg_temp.juste() returns void language plpgsql as $$ declare v text; begin
 perform pg_temp.moi(null);
 select string_agg(p.title||' '||p.aimes||'/'||p.reponses||'/'||p.echos,' · ') into v from turath_private.market_posts p cross join lateral (select
   (select count(*) from turath_private.market_reactions r where r.post=p.id and r.kind='like' and r.actor<>p.author) as j,(select count(*) from turath_private.market_reactions r where r.post=p.id and r.kind='save' and r.actor<>p.author) as g,
   (select count(*) from turath_private.tawfeex_reponses b where b.post=p.id) as n,(select count(distinct b.author) from turath_private.tawfeex_reponses b where b.post=p.id and b.author<>p.author) as q) c
  where (p.aimes,p.reponses,p.echos) is distinct from (c.j::int,c.n::int,(c.j+2*c.g+3*c.q)::int);
 if v is not null then raise exception 'comptes faux : %',v; end if;
 if exists(select from turath_private.forum_answers b where b.utiles<>(select count(*) from turath_private.forum_votes v where v.answer=b.id)) then raise exception 'mercis faux'; end if;
 if exists(select from turath_private.tawfeex_membres m where m.utiles<>(select coalesce(sum(b.utiles),0) from turath_private.forum_answers b where b.author=m.qui and not b.hidden)) then raise exception 'mercis d’un profil faux'; end if;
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
 select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='turath_private' and (p.proname like 'tawfeex%' or p.proname in ('mots_rayon','mots_cherches','texte_net','signes'))
  and p.proname not in ('tawfeex_depot','tawfeex_montre') and (has_function_privilege('authenticated',p.oid,'execute') or has_function_privilege('anon',p.oid,'execute'));
 perform pg_temp.vrai(n=0,'fonctions internes fermées');
 -- « plat » enlève des accents et ne lit rien : un membre en a besoin pour enregistrer son nom, un visiteur non. L'hébergeur relance sans fin ce qui échoue avec le code 40001 : plus aucune fonction ne s'en sert.
 perform pg_temp.vrai(has_function_privilege('authenticated','turath_private.plat(text)','execute') and not has_function_privilege('anon','turath_private.plat(text)','execute') and not exists(select from pg_proc p join pg_namespace s on s.oid=p.pronamespace
  where s.nspname in ('public','turath_private','turath_reader') and p.prosrc like '%errcode=''40001''%'),'pas de refus relancé sans fin');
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
 perform pg_temp.refuse('publier','{"k":"p","t":"","x":" ","droits":true}','incomplet'); perform pg_temp.refuse('publier','{"k":"a","t":"Sans prix","droits":true}','incomplet');
 perform pg_temp.refuse('publier','{"k":"a","t":"Un livre","px":1000,"total":900,"droits":true}','prix'); perform pg_temp.refuse('publier','{"k":"a","t":"Un livre","px":1000,"total":1000,"r":"inconnu","droits":true}','23514');
 perform pg_temp.refuse('publier','{"k":"a","t":"Un livre","px":-5,"total":-5,"droits":true}','incomplet'); perform pg_temp.refuse('publier','{"k":"p","x":"Texte","f":99,"droits":true}','23514');
 -- Un titre seul suffit à une question, un texte seul à un partage, une photo seule aussi.
 q:=pg_temp.t('publier','{"k":"q","t":"Par où commencer pour apprendre l’arabe ?","s":"Apprendre","droits":true}'); perform pg_temp.vrai(q->>'et'='published','publiée tout de suite');
 v:=pg_temp.t('un',q)->'post'; perform pg_temp.vrai(v->>'k'='q' and v->>'nom'='Awa Essai' and not v ? 'x' and not v ? 'px' and not v ? 'j','carte sans champs vides : '||v::text);
 perform pg_temp.t('publier','{"k":"p","x":"Un texte seul, posé sur une page.","f":4,"droits":true}');
 perform pg_temp.moi(null); q:=jsonb_build_array(pg_temp.photo(1)); perform pg_temp.moi(1);
 v:=pg_temp.t('un',pg_temp.t('publier',jsonb_build_object('k','p','m',q,'f',3,'droits',true)))->'post';
 perform pg_temp.vrai(jsonb_array_length(v->'m')=1 and not (v->'m'->0) ? 'intrus' and v->>'f'='3','photo gardée, champ inconnu écarté, couleur choisie gardée : '||v::text);
 v:=pg_temp.t('un',pg_temp.t('publier',jsonb_build_object('k','a','t','Un tapis','px',1000,'total',1000,'f',3,'droits',true)))->'post'; perform pg_temp.vrai(not v ? 'f','une annonce prend la couleur de son rayon : '||v::text);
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
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%';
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
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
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
 v:=pg_temp.t('membres'); perform pg_temp.vrai(v->0->>'nom'='Bilal Essai','savants vérifiés d’abord : '||(v->0)::text); perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%';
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
 v:=pg_temp.t('marche','{"n":2}'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('marche',jsonb_build_object('n',2,'apres',v->'apres'))->'posts')=1,'page suivante'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('fil')->'posts')=3,'les annonces passent aussi dans le fil');
 perform pg_temp.refuse('reserver',a||'{"total":3000}','42501'); perform pg_temp.moi(1); perform pg_temp.refuse('reserver',a||'{"total":3000}','42501'); perform pg_temp.moi(2); perform pg_temp.refuse('reserver',a||'{"total":2000}','prix');
 o:=pg_temp.t('reserver',a||'{"total":3000}'); v:=pg_temp.t('reserver',a||'{"total":3000}'); perform pg_temp.vrai(v->>'id'=o->>'id' and (v->>'deja')::boolean,'réserver deux fois ne prend pas deux exemplaires');
 v:=pg_temp.t('un',a); perform pg_temp.vrai(v->'ma_commande'->>'et'='requested' and v->'post'->>'st'='1' and not v->'post' ? 'nt' and v->'vendeur'->>'annonces'='3','ma réservation, le stock, le vendeur : '||v::text); perform pg_temp.t('reserver',c||'{"total":0}');
 perform pg_temp.moi(3); perform pg_temp.refuse('reserver',c||'{"total":0}','epuise'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('marche')->'posts')=2,'un don réservé quitte le rayon');
 perform pg_temp.moi(1); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select count(*) from jsonb_array_elements(v) e where e->>'o'='commande' and e->>'et'='requested' and e->>'nom'='Bilal Essai' and not e ? 'achat')=2,'le vendeur est prévenu : '||v::text);
 -- La suite de la réservation passe par le module d'origine, qui prévient aussi.
 perform public.community_market('accept',a||jsonb_build_object('order',o->'id')); perform pg_temp.moi(2); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select count(*) from jsonb_array_elements(v) e where e->>'o'='commande' and e->>'et'='accepted' and (e->>'achat')::boolean)=1,'l’acheteur aussi : '||v::text);
 perform pg_temp.moi(1); perform public.community_market('deliver',a||jsonb_build_object('order',o->'id')); perform pg_temp.moi(2); perform public.community_market('complete',a||jsonb_build_object('order',o->'id')); perform public.community_reviews('leave',jsonb_build_object('order',o->'id','stars',5,'body','Parfait'));
 perform pg_temp.moi(0); v:=pg_temp.t('un',a)->'vendeur'; perform pg_temp.vrai(v->>'note'='5.0' and v->>'n'='1','la note du vendeur se lit : '||v::text);
 -- Modifier : le prix, le stock, le texte ; une question ne devient pas une annonce.
 perform pg_temp.moi(1); perform pg_temp.refuse('modifier',b||'{"px":20000,"total":19000}','prix'); perform pg_temp.t('modifier',b||'{"st":4,"st0":1}'); perform pg_temp.vrai(not (pg_temp.t('un',b)->'post') ? 'mo','changer le stock n’est pas retoucher'); perform pg_temp.t('modifier',b||'{"px":20000,"total":20000,"t":"Boubou brodé, prix baissé"}');
 v:=pg_temp.t('un',b)->'post'; perform pg_temp.vrai(v->>'nt'='20000' and v->>'px'='20000' and v->>'st'='4' and (v->>'mo')::boolean and v->>'t' like '%baissé' and v->>'r'='tenues','modifiée : '||v::text); perform pg_temp.t('modifier',b||'{"st":0,"st0":4}'); perform pg_temp.moi(2); perform pg_temp.refuse('modifier',b||'{"st":9}','42501');
 perform pg_temp.vrai(position(b->>'id' in pg_temp.ids(pg_temp.t('marche')->'posts'))=0 and pg_temp.t('un',b)->'post'->>'st'='0','épuisée : hors du rayon, toujours lisible'); perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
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
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis; delete from public.community_blocks; delete from turath_private.forum_follows;
end $$;

-- L'avis d'une sorte qui parle d'une publication, d'une réponse ou d'une réservation précise : dans un même essai, tout porte la même heure.
create function pg_temp.avis(p_sorte text,d jsonb) returns jsonb language sql volatile as $$ select e from jsonb_array_elements(pg_temp.t('activite')->'avis') e where e->>'o'=p_sorte and d->>'id' in (e->>'id',e->>'post') limit 1 $$;

-- Un réseau faible : le même envoi arrive deux fois. Une seule publication, une seule réponse, et la version corrigée l'emporte.
do $$ declare q jsonb; v jsonb; m jsonb; r jsonb; z jsonb; k uuid:=gen_random_uuid(); k2 uuid:=gen_random_uuid(); k3 uuid:=gen_random_uuid(); n integer; begin
 perform pg_temp.moi(null); m:=jsonb_build_array(pg_temp.photo(1)); perform pg_temp.moi(1);
 q:=pg_temp.t('publier',jsonb_build_object('k','p','x','Ma photo du jour','m',m,'droits',true,'cle',k)); perform pg_temp.vrai(not q ? 'deja','premier envoi');
 v:=pg_temp.t('publier',jsonb_build_object('k','p','x','Ma photo du soir','m',m,'droits',true,'cle',k)); perform pg_temp.vrai(v->>'id'=q->>'id' and (v->>'deja')::boolean and v->'effacer'='[]'::jsonb,'le second envoi retrouve la première : '||v::text);
 perform pg_temp.vrai(pg_temp.t('un',q)->'post'->>'x'='Ma photo du soir' and jsonb_array_length(pg_temp.t('fil')->'posts')=1,'une seule publication, corrigée');
 v:=pg_temp.t('publier',jsonb_build_object('k','q','t','Qui a pris cette photo ?','m',m,'droits',true,'cle',k)); perform pg_temp.vrai(v->>'id'=q->>'id' and pg_temp.t('un',q)->'post'->>'k'='q','devenue une question entre les deux envois');
 v:=pg_temp.t('publier',jsonb_build_object('k','a','t','Cette photo','px',500,'total',500,'m',m,'droits',true,'cle',k)); perform pg_temp.vrai(v->>'id'<>q->>'id' and (select count(*) from jsonb_array_elements(pg_temp.t('fil')->'posts'))=1,'devenue une annonce : elle remplace la première');
 -- La même photo dans deux publications : retirer l'une n'efface rien, retirer la dernière si.
 q:=pg_temp.t('publier',jsonb_build_object('k','p','x','Encore elle','m',m,'droits',true)); perform pg_temp.vrai(pg_temp.t('retirer',q)->'effacer'='[]'::jsonb,'les fichiers d’une autre publication restent'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('retirer',v)->'effacer')=2,'plus personne ne s’en sert : effacés');
 -- Une annonce renvoyée ne remet pas en vente ce qui vient d'être réservé.
 v:=pg_temp.t('publier',jsonb_build_object('k','a','t','Un seul livre','px',500,'total',500,'st',1,'droits',true,'cle',k2)); perform pg_temp.moi(2); perform pg_temp.t('reserver',v||'{"total":500}'); perform pg_temp.moi(1);
 perform pg_temp.t('publier',jsonb_build_object('k','a','t','Un seul livre, couverture bleue','px',500,'total',500,'st',1,'droits',true,'cle',k2)); r:=pg_temp.t('un',v)->'post'; perform pg_temp.vrai(r->>'st'='0' and r->>'t' like '%bleue' and r->>'dm'='1','corrigée, toujours réservée : '||r::text);
 -- Réponses et réactions.
 q:=pg_temp.t('publier','{"k":"q","t":"Une question pour le réseau ?","droits":true}'); perform pg_temp.moi(3); r:=pg_temp.t('repondre',q||jsonb_build_object('x','Première version','cle',k)); v:=pg_temp.t('repondre',q||jsonb_build_object('x','Seconde version','c','Un livre','cle',k));
 perform pg_temp.vrai(v->>'id'=r->>'id' and v->>'x'='Seconde version' and v->>'c'='Un livre' and pg_temp.t('un',q)->'post'->>'n'='1','une seule réponse : '||v::text);
 v:=pg_temp.t('repliquer',jsonb_build_object('id',r->'id','x','Merci','cle',k3)); z:=pg_temp.t('repliquer',jsonb_build_object('id',r->'id','x','Merci !','cle',k3)); perform pg_temp.vrai(v->>'id'=z->>'id' and z->>'x'='Merci !' and pg_temp.t('un',q)->'reponses'->0->>'rn'='1','une seule réaction');
 -- La limite du jour ne refuse pas un second envoi dont le premier est passé.
 perform pg_temp.moi(1); perform pg_temp.t('publier',jsonb_build_object('k','p','x','Page du jour','droits',true,'cle',k3));
 perform pg_temp.moi(null); insert into turath_private.market_posts(author,title,body,net,stock,state) select pg_temp.qui(1),'Autre','Autre',0,0,'published' from generate_series(1,20); perform pg_temp.moi(1);
 perform pg_temp.vrai(pg_temp.t('publier','{"k":"p","x":"Vingt envois anciens, mis en ligne aujourd’hui par l’équipe","droits":true}') ? 'id','ils n’usent pas la journée de leur auteur');
 perform pg_temp.moi(null); insert into turath_private.market_log(actor,action) select pg_temp.qui(1),'author_publish' from generate_series(1,20); perform pg_temp.moi(1);
 perform pg_temp.refuse('publier','{"k":"p","x":"Une de trop","droits":true}','limite-jour'); perform pg_temp.vrai((pg_temp.t('publier',jsonb_build_object('k','p','x','Page du jour','droits',true,'cle',k3))->>'deja')::boolean,'renvoyée malgré la limite');
 perform pg_temp.juste(); delete from turath_private.market_log where actor::text like 'eeeeeeee%'; delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Des textes vides à l'œil : retours à la ligne, espaces insécables, signes invisibles.
do $$ declare q jsonb; r jsonb; begin
 perform pg_temp.moi(1); perform pg_temp.refuse('publier',jsonb_build_object('k','p','x',E'\n\n','droits',true),'incomplet'); perform pg_temp.refuse('publier',jsonb_build_object('k','q','t',repeat(chr(160),6),'droits',true),'incomplet');
 perform pg_temp.refuse('publier',jsonb_build_object('k','p','x',repeat(chr(8203),3),'droits',true),'incomplet'); perform pg_temp.refuse('publier',jsonb_build_object('k','a','t',repeat(chr(12644),3),'px',500,'total',500,'droits',true),'incomplet');
 q:=pg_temp.t('publier',jsonb_build_object('k','q','t','  '||chr(8203)||'كيف أتعلّم القراءة؟'||chr(8207)||E' \n','droits',true)); perform pg_temp.vrai(pg_temp.t('un',q)->'post'->>'t'='كيف أتعلّم القراءة؟'||chr(8207),'un texte arabe garde ses marques de sens');
 perform pg_temp.moi(2); perform pg_temp.refuse('repondre',q||jsonb_build_object('x',E'\n\t\n'),'incomplet'); r:=pg_temp.t('repondre',q||'{"x":"Oui"}'); perform pg_temp.refuse('repliquer',r||jsonb_build_object('x',chr(8203)),'incomplet'); perform pg_temp.t('repliquer',r||'{"x":"🤲"}');
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Modifier après la relecture : l'équipe a validé un texte, pas celui qui le remplace.
do $$ declare q jsonb; v jsonb; r jsonb; begin
 perform pg_temp.moi(null); update turath_private.community_members set joined_at=now()-interval '30 days' where user_id=pg_temp.qui(4); perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"p","x":"Un texte correct","droits":true}');
 for i in 4..7 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Doute"}'); end loop; perform pg_temp.moi(18,'aal2'); perform pg_temp.t('trancher',q||'{"quoi":"post","garder":true}');
 for i in 4..7 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Encore"}'); end loop; perform pg_temp.vrai(pg_temp.t('un',q) ? 'post','gardée par l’équipe : elle reste');
 perform pg_temp.moi(1); perform pg_temp.t('modifier',q||'{"x":"Un texte tout autre"}'); perform pg_temp.moi(null); perform pg_temp.vrai((select verifie is null and state='published' and not exists(select from turath_private.market_reactions x where x.post=z.id and x.kind='report') from turath_private.market_posts z where z.id=(q->>'id')::uuid),'réécrite : les signalements repartent de zéro');
 for i in 4..7 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Abusif"}'); end loop; perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'les mêmes personnes peuvent la signaler de nouveau');
 -- Suspendue, puis corrigée : elle attend l'équipe, elle ne revient pas toute seule.
 perform pg_temp.moi(1); v:=pg_temp.t('modifier',q||'{"x":"Un texte apaisé"}'); perform pg_temp.vrai(v->>'et'='pending','elle attend une relecture'); perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'et ne se lit pas encore');
 perform pg_temp.moi(17,'aal2'); perform pg_temp.refuse('a-valider','{}','42501'); perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('a-valider')->'posts'; perform pg_temp.vrai(jsonb_array_length(v)=1 and v->0->>'x'='Un texte apaisé' and v->0->>'sig'='4' and v->0->>'nom'='Awa Essai','l’équipe la voit, avec ses signalements : '||v::text);
 perform pg_temp.refuse('valider',q||'{"garder":false}','incomplet'); perform pg_temp.t('valider',q||'{"garder":true}'); perform pg_temp.moi(2); perform pg_temp.vrai(pg_temp.t('un',q) ? 'post','validée'); perform pg_temp.moi(1); v:=pg_temp.avis('relecture',q); perform pg_temp.vrai(v->>'et'='published' and v->>'su'='post','l’auteur le sait : '||v::text);
 -- Tout passe par l'équipe : une retouche aussi, sauf le nombre d'exemplaires, et sauf ce que publie l'équipe elle-même.
 perform pg_temp.moi(null); update turath_private.forum_rules set policy='review'; perform pg_temp.moi(1); v:=pg_temp.t('modifier',q||'{"x":"Un texte apaisé, encore"}'); perform pg_temp.vrai(v->>'et'='pending','une retouche passe aussi par l’équipe');
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('publier','{"k":"p","x":"Un mot de l’équipe","droits":true}'); perform pg_temp.vrai(v->>'et'='published','l’équipe publie directement'); perform pg_temp.refuse('valider',v||'{"garder":true}','42501');
 -- Une annonce : la part prévue la met en ligne, une autre part change le prix et demande l'accord du vendeur, un refus dit pourquoi et se corrige.
 perform pg_temp.moi(null); update turath_private.forum_rules set policy='notes',basis_points=1000; perform pg_temp.moi(1); r:=pg_temp.t('publier','{"k":"a","t":"Un tapis","px":1000,"total":1100,"droits":true}'); perform pg_temp.vrai(r->>'et'='pending','une annonce attend');
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('a-valider')->'posts'; perform pg_temp.vrai((select e->>'nt'='1000' and e->>'mg'='100' and e->>'px'='1100' from jsonb_array_elements(v) e where e->>'id'=r->>'id'),'prix, part du vendeur et part de TURÂTH : '||v::text);
 perform pg_temp.refuse('valider',r||'{"garder":true,"marge":2000}','incomplet'); perform pg_temp.t('valider',r||'{"garder":true,"marge":200}'); perform pg_temp.moi(1); v:=pg_temp.avis('relecture',r); perform pg_temp.vrai(v->>'et'='offer' and v->>'px'='1200' and v->>'nt'='1000','un autre prix à accepter : '||v::text);
 perform public.community_market('publish',r||'{"total":1200}'); perform pg_temp.moi(2); perform pg_temp.vrai(pg_temp.t('un',r)->'post'->>'px'='1200','acceptée par le vendeur, en ligne');
 perform pg_temp.moi(1); perform pg_temp.refuse('modifier',r||'{"px":1500,"total":1700}','prix'); v:=pg_temp.t('modifier',r||'{"t":"Un tapis de prière"}'); perform pg_temp.vrai(v->>'et'='pending' and pg_temp.t('un',r)->'post'->>'px'='1200','un titre corrigé ne change pas le prix convenu');
 perform pg_temp.moi(18,'aal2'); perform pg_temp.t('valider',r||'{"garder":false,"motif":"Photo floue"}'); perform pg_temp.moi(1); v:=pg_temp.avis('relecture',r); perform pg_temp.vrai(v->>'et'='rejected' and v->>'co'='Photo floue' and pg_temp.t('moi')->>'attente'='2','refusée, avec la raison : '||v::text);
 v:=pg_temp.t('modifier',r||'{"x":"Photo refaite"}'); perform pg_temp.vrai(v->>'et'='pending' and not pg_temp.t('un',r)->'post' ? 'co','corrigée et renvoyée');
 perform pg_temp.moi(null); update turath_private.forum_rules set policy='instant',basis_points=0; delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Une réponse suspendue ne se lit plus, même par l'ancienne porte ; son auteur peut la retirer, l'équipe la rétablir. Ce que dit l'équipe ne disparaît pas tout seul.
do $$ declare q jsonb; r jsonb; r2 jsonb; s jsonb; v jsonb; begin
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"q","t":"Une question tranquille ?","droits":true}'); perform pg_temp.moi(2); r:=pg_temp.t('repondre',q||'{"x":"Réponse blessante"}'); perform pg_temp.moi(3); r2:=pg_temp.t('repondre',q||'{"x":"Réponse à revoir"}');
 perform pg_temp.moi(12); perform pg_temp.t('utile',r); for i in 4..7 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',r||'{"quoi":"reponse","motif":"Blessant"}'); perform pg_temp.t('signaler',r2||'{"quoi":"reponse","motif":"Blessant"}'); end loop;
 perform pg_temp.vrai(pg_temp.t('un',q)->'reponses'='[]'::jsonb and public.community_forum('answers',q)='[]'::jsonb,'elles ne se lisent plus, ni ici ni par l’ancienne porte'); perform pg_temp.vrai(pg_temp.t('fil','{"mode":"sans-reponse"}')->'posts'->0->>'id'=q->>'id','la question attend de nouveau une réponse');
 perform pg_temp.moi(3); v:=pg_temp.avis('relecture',r2); perform pg_temp.vrai(v->>'su'='reponse' and v->>'et'='paused','son auteur le sait : '||v::text); perform pg_temp.t('retirer-reponse',r2);
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('a-relire')->'reponses'; perform pg_temp.vrai(jsonb_array_length(v)=1 and v->0->>'id'=r->>'id','l’équipe relit celle qui reste'); perform pg_temp.refuse('trancher',r2||'{"quoi":"reponse","garder":true}','42501'); perform pg_temp.t('trancher',r||'{"quoi":"reponse","garder":true}');
 perform pg_temp.moi(5); v:=pg_temp.t('un',q); perform pg_temp.vrai(jsonb_array_length(v->'reponses')=1 and v->'post'->>'n'='1' and pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(2)))->>'ut'='1','rétablie, avec son compte et ses mercis');
 perform pg_temp.moi(18,'aal2'); s:=pg_temp.t('publier','{"k":"q","t":"Question de l’équipe ?","droits":true}'); r2:=pg_temp.t('repondre',q||'{"x":"Réponse de l’équipe"}'); v:=pg_temp.t('repliquer',r||'{"x":"Réaction de l’équipe"}');
 for i in 4..9 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',s||'{"quoi":"post","motif":"Test"}'); perform pg_temp.t('signaler',r2||'{"quoi":"reponse","motif":"Test"}'); perform pg_temp.t('signaler',v||'{"quoi":"replique","motif":"Test"}'); end loop;
 perform pg_temp.vrai(pg_temp.t('un',s) ? 'post' and (select count(*) from jsonb_array_elements(pg_temp.t('un',q)->'reponses'))=2 and jsonb_array_length(pg_temp.t('repliques',r))=1,'rien de l’équipe ne disparaît tout seul'); perform pg_temp.moi(17,'aal2'); perform pg_temp.vrai(pg_temp.t('a-relire')->'posts'->0->>'n'='6','mais le reste de l’équipe voit les signalements');
 -- Un membre exclu : ses réponses ne se lisent plus et ne se comptent plus ; elles reviennent avec lui.
 perform pg_temp.moi(null); update turath_private.community_members set revoked_at=now() where user_id=pg_temp.qui(2); perform pg_temp.moi(5); perform pg_temp.vrai(pg_temp.t('un',q)->'post'->>'n'='1' and jsonb_array_length(pg_temp.t('un',q)->'reponses')=1,'le compte suit l’exclusion');
 perform pg_temp.moi(null); update turath_private.community_members set revoked_at=null where user_id=pg_temp.qui(2); perform pg_temp.moi(5); perform pg_temp.vrai(pg_temp.t('un',q)->'post'->>'n'='2','et le retour');
 perform pg_temp.moi(2); perform pg_temp.t('retirer-reponse',r); perform pg_temp.moi(5); perform pg_temp.vrai(pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(2)))->>'ut'='0','les mercis d’une réponse retirée ne restent pas au profil');
 -- Trente signalements par jour : au-delà, on attend.
 perform pg_temp.moi(null); insert into turath_private.market_posts(author,title,body,net,stock,state) select pg_temp.qui(1),'Page '||i,'Texte',0,0,'published' from generate_series(1,31) i; perform pg_temp.moi(10);
 for i in 1..30 loop perform pg_temp.t('signaler',jsonb_build_object('quoi','post','motif','Trop','id',e->'id')) from jsonb_array_elements(pg_temp.t('fil','{"mode":"auteur","n":30}'||jsonb_build_object('a',pg_temp.qui(1)))->'posts') with ordinality x(e,n) where n=i; end loop;
 perform pg_temp.refuse('signaler',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'motif','Encore'),'limite-jour');
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Le ménage. Le téléphone d'un membre reçoit, en ouvrant Tawfeex, les fichiers à lui que plus rien ne montre depuis un jour ; personne d'autre ne les reçoit.
do $$ declare a jsonb; o jsonb; q jsonb; r jsonb; v jsonb; m jsonb; perdu text; frais text; voix text; begin
 perform set_config('storage.allow_delete_query','true',true); perform pg_temp.moi(null); delete from storage.objects;
 m:=jsonb_build_array(pg_temp.photo(1)); perdu:=pg_temp.fichier(1,'webp',900,'2 days'); voix:=pg_temp.fichier(3,'webm',900,'2 days'); update storage.objects set created_at=now()-interval '2 days'; frais:=pg_temp.fichier(1);
 perform pg_temp.moi(1); a:=pg_temp.t('publier',jsonb_build_object('k','a','t','Un tabouret','px',5000,'total',5000,'r','artisanat','st',1,'m',m,'droits',true));
 v:=pg_temp.t('accueil'); perform pg_temp.vrai(v->'menage'=jsonb_build_array(perdu),'un envoi interrompu il y a deux jours, pas celui qui part : '||(v->'menage')::text);
 -- L'annonce est retirée, mais quelqu'un l'a réservée : ses photos restent jusqu'à la fin de la vente, même quand c'est l'acheteur qui la termine.
 perform pg_temp.moi(2); o:=pg_temp.t('reserver',a||'{"total":5000}'); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('retirer',a)->'effacer'='[]'::jsonb,'rien à effacer pendant la vente'); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('accueil')->'menage')=1,'ni au retour');
 perform pg_temp.moi(2); perform pg_temp.vrai(jsonb_array_length(pg_temp.t('un',a)->'post'->'m')=1,'l’acheteur revoit la photo'); perform pg_temp.moi(1); perform pg_temp.t('commande',o||'{"faire":"accepter"}'); perform pg_temp.t('commande',o||'{"faire":"remettre"}');
 perform pg_temp.moi(2); v:=pg_temp.t('commande',o||'{"faire":"recevoir"}'); perform pg_temp.vrai(v->>'et'='completed' and not v ? 'effacer','l’acheteur ne reçoit pas les fichiers du vendeur'); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'menage','ni plus tard');
 perform pg_temp.moi(1); v:=pg_temp.t('accueil')->'menage'; perform pg_temp.vrai(jsonb_array_length(v)=3 and v ? (m->0->>'p') and v ? (m->0->>'g') and v ? perdu,'la vente finie, la photo part aussi : '||v::text);
 -- Une réponse disparaît avec sa question : sa voix ne se lit plus nulle part.
 q:=pg_temp.t('publier','{"k":"q","t":"Qui sait réparer un tabouret ?","droits":true}'); perform pg_temp.moi(3); r:=pg_temp.t('repondre',q||jsonb_build_object('m',jsonb_build_array(jsonb_build_object('t','v','p',voix,'s',4,'o','0123456789abcdef')))); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'menage','la voix sert');
 perform pg_temp.moi(1); perform pg_temp.t('retirer',q); perform pg_temp.moi(3); perform pg_temp.vrai(pg_temp.t('accueil')->'menage'=jsonb_build_array(voix),'question retirée : la voix de la réponse aussi');
 perform pg_temp.moi(0); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'menage','un visiteur ne reçoit rien');
 -- Le membre efface les siens avec ses droits, et il ne reste que l'envoi en cours.
 perform pg_temp.moi(1); delete from storage.objects where name in (select jsonb_array_elements_text(pg_temp.t('accueil')->'menage')); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'menage' and (select count(*) from storage.objects)=1,'le ménage est fait');
 perform pg_temp.moi(null); perform pg_temp.vrai((select count(*) from storage.objects where name in (frais,voix))=2 and (select count(*) from storage.objects)=2,'et rien d’autre n’a bougé');
 delete from storage.objects; delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Les réservations, du premier geste au dernier, même quand l'annonce est retirée entre-temps.
do $$ declare a jsonb; b jsonb; o jsonb; v jsonb; w jsonb; begin
 perform pg_temp.moi(1); a:=pg_temp.t('publier','{"k":"a","t":"Un encensoir","px":5000,"total":5000,"r":"artisanat","st":2,"droits":true}');
 -- Le nombre d'exemplaires ne se remplace que si on le connaît.
 perform pg_temp.moi(2); o:=pg_temp.t('reserver',a||'{"total":5000}'); perform pg_temp.vrai(o->>'et'='requested' and not o ? 'toi' and o->>'j'='5' and o->>'nom'='Awa Essai' and not o ? 'nt' and o->>'px'='5000','ce que voit l’acheteur : '||o::text);
 perform pg_temp.moi(1); perform pg_temp.refuse('modifier',a||'{"st":2,"st0":2}','stock'); perform pg_temp.refuse('modifier',a||'{"st":2}','stock'); perform pg_temp.t('modifier',a||'{"t":"Un encensoir en terre"}'); v:=pg_temp.t('un',a); perform pg_temp.vrai(v->'post'->>'st'='1' and v->'post'->>'dm'='1','corriger le titre ne remet rien en vente : '||(v->'post')::text);
 perform pg_temp.vrai(v->'commandes'->0->>'id'=o->>'id' and (v->'commandes'->0->>'toi')::boolean and v->'commandes'->0->>'nt'='5000' and (v->'commandes'->0->>'vd')::boolean and pg_temp.t('moi')->>'a_toi'='1','le vendeur voit la demande sur son annonce'); perform pg_temp.moi(3); perform pg_temp.vrai(pg_temp.t('un',a)->'commandes'='null'::jsonb and pg_temp.t('commandes')->'commandes'='[]'::jsonb,'personne d’autre');
 perform pg_temp.refuse('commande',o||'{"faire":"accepter"}','42501'); perform pg_temp.moi(2); perform pg_temp.refuse('commande',o||'{"faire":"accepter"}','42501'); perform pg_temp.refuse('commande',o||'{"faire":"recevoir"}','etape');
 -- Retirée du Marché : la vente commencée continue, et l'acheteur la lit toujours.
 perform pg_temp.moi(1); perform pg_temp.t('retirer',a); v:=pg_temp.t('commande',o||'{"faire":"accepter"}'); perform pg_temp.vrai(v->>'et'='accepted' and v->>'ps'='withdrawn' and (v->>'toi')::boolean,'acceptée après le retrait : '||v::text); perform pg_temp.vrai(pg_temp.t('commande',o||'{"faire":"accepter"}')->>'et'='accepted','deux appuis ne font pas deux étapes');
 perform pg_temp.moi(2); v:=pg_temp.t('un',a); perform pg_temp.vrai(v->'post'->>'et'='withdrawn' and v->'ma_commande'->>'et'='accepted','l’acheteur la lit encore, avec la mention'); perform pg_temp.moi(3); perform pg_temp.vrai((pg_temp.t('un',a)->>'absent')::boolean,'les autres non');
 perform pg_temp.moi(2); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai(pg_temp.avis('commande',o)->>'et'='accepted' and pg_temp.t('pouls')->>'a'=jsonb_array_length(v)::text,'la pastille et la page disent le même nombre : '||v::text);
 -- Une remise déclarée trop tôt : l'acheteur le dit, ou le vendeur se corrige.
 perform pg_temp.moi(1); perform pg_temp.t('commande',o||'{"faire":"remettre"}'); perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.t('commandes')->'commandes'->0->>'toi')::boolean,'à l’acheteur de confirmer'); v:=pg_temp.t('commande',o||'{"faire":"pas-recu","motif":"Personne au rendez-vous"}'); perform pg_temp.vrai(v->>'et'='accepted' and v->>'mot'='pas-recu','rien reçu');
 perform pg_temp.moi(1); v:=pg_temp.avis('commande',o); perform pg_temp.vrai(v->>'mot'='pas-recu' and v->>'co'='Personne au rendez-vous' and not v ? 'achat','le vendeur le sait : '||v::text); perform pg_temp.t('commande',o||'{"faire":"remettre"}'); v:=pg_temp.t('commande',o||'{"faire":"corriger"}'); perform pg_temp.vrai(v->>'et'='accepted' and v->>'mot'='corrige','le vendeur se corrige'); perform pg_temp.t('commande',o||'{"faire":"remettre"}');
 perform pg_temp.moi(2); v:=pg_temp.t('commande',o||'{"faire":"recevoir"}'); perform pg_temp.vrai(v->>'et'='completed' and not v ? 'mot','reçue'); perform pg_temp.refuse('commande',o||'{"faire":"annuler"}','etape'); perform public.community_reviews('leave',jsonb_build_object('order',o->'id','stars',4,'body','Bien'));
 perform pg_temp.moi(1); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select e->>'n'='4' from jsonb_array_elements(v) e where e->>'o'='note') and pg_temp.t('commandes')->'commandes'->0->'av'->>'n'='4','le vendeur lit la note : '||v::text);
 -- Refuser, annuler : l'exemplaire revient, chacun sait qui et pourquoi.
 b:=pg_temp.t('publier','{"k":"a","t":"Un pagne","px":900,"total":900,"r":"tenues","st":1,"droits":true}'); perform pg_temp.moi(3); o:=pg_temp.t('reserver',b||'{"total":900}'); perform pg_temp.moi(4); perform pg_temp.refuse('reserver',b||'{"total":900}','epuise');
 perform pg_temp.moi(1); perform pg_temp.refuse('commande',o||'{"faire":"annuler-tout"}','42501'); v:=pg_temp.t('commande',o||'{"faire":"refuser","motif":"Déjà promis"}'); perform pg_temp.vrai(v->>'mot'='vendeur' and v->>'co'='Déjà promis' and pg_temp.t('un',b)->'post'->>'st'='1','refusée, remise en vente');
 perform pg_temp.moi(3); v:=pg_temp.avis('commande',o); perform pg_temp.vrai(v->>'et'='cancelled' and v->>'mot'='vendeur' and v->>'co'='Déjà promis' and (v->>'achat')::boolean,'l’acheteur lit pourquoi : '||v::text); o:=pg_temp.t('reserver',b||'{"total":900}'); v:=pg_temp.t('commande',o||'{"faire":"annuler"}'); perform pg_temp.vrai(v->>'mot'='acheteur','annulée par l’acheteur');
 -- Fermer sa page arrête ses ventes : l'annonce se lit encore, rien ne s'y réserve de neuf, et une demande déjà faite se retrouve.
 o:=pg_temp.t('reserver',b||'{"total":900}'); perform pg_temp.moi(null); update public.community_profiles set directory_visible=false where user_id=pg_temp.qui(1); perform pg_temp.moi(3); perform pg_temp.vrai((pg_temp.t('reserver',b||'{"total":900}')->>'deja')::boolean,'la demande en cours');
 perform pg_temp.t('commande',o||'{"faire":"annuler"}'); perform pg_temp.refuse('reserver',b||'{"total":900}','ferme'); perform pg_temp.vrai(pg_temp.t('un',b)->'post'->>'st'='1','rien de réservé'); perform pg_temp.moi(null); update public.community_profiles set directory_visible=true where user_id=pg_temp.qui(1); perform pg_temp.moi(3);
 -- L'acheteur supprime son compte : l'exemplaire revient. Une annonce suspendue par l'équipe arrête la vente, pas l'annulation.
 o:=pg_temp.t('reserver',b||'{"total":900}'); perform pg_temp.moi(null); delete from public.community_profiles where user_id=pg_temp.qui(3); perform pg_temp.vrai((select stock from turath_private.market_posts where id=(b->>'id')::uuid)=1,'compte supprimé : l’exemplaire revient');
 insert into public.community_profiles(user_id,display_name,bio,directory_visible) values(pg_temp.qui(3),'Coumba Essai','Texte de présentation',true);
 perform pg_temp.moi(4); o:=pg_temp.t('reserver',b||'{"total":900}'); perform pg_temp.moi(18,'aal2'); perform pg_temp.t('trancher',b||'{"quoi":"post","garder":false,"motif":"Contrefaçon"}'); perform pg_temp.moi(1); perform pg_temp.refuse('commande',o||'{"faire":"accepter"}','suspendue'); perform pg_temp.vrai(pg_temp.t('commande',o||'{"faire":"refuser"}')->>'et'='cancelled','refuser reste possible');
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Une demande oubliée : relance après deux jours, article rendu après cinq, et jamais moins de trois jours après la relance. Dix demandes en attente au plus.
do $$ declare a jsonb; o jsonb; v jsonb; n integer; begin
 perform pg_temp.moi(1); a:=pg_temp.t('publier','{"k":"a","t":"Un coffret","px":900,"total":900,"st":1,"droits":true}'); perform pg_temp.moi(2); o:=pg_temp.t('reserver',a||'{"total":900}'); perform pg_temp.moi(1); perform pg_temp.t('vu');
 perform pg_temp.moi(null); update turath_private.tawfeex_vu set le=now()+interval '1 second'; update turath_private.tawfeex_avis set le=now()-interval '3 days'; update turath_private.tawfeex_vu set le=now()-interval '1 hour'; update turath_private.market_orders set created=now()-interval '3 days',changed=now()-interval '3 days';
 perform pg_temp.moi(9); perform pg_temp.t('pouls'); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='1','le vendeur est relancé, sans que personne s’en occupe'); v:=pg_temp.avis('commande',o); perform pg_temp.vrai((v->>'rap')::boolean and v->>'et'='requested','et le voit : '||v::text); v:=pg_temp.t('commandes')->'commandes'->0; perform pg_temp.vrai(v->>'j'='3' and (v->>'rap')::boolean,'relancé le troisième jour, il en garde trois : '||v::text);
 perform pg_temp.moi(null); update turath_private.tawfeex_avis set le=now()-interval '3 days'; perform pg_temp.moi(9); perform pg_temp.t('pouls'); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='0','une seule relance');
 -- Une demande plus vieille que Tawfeex, que personne n'a jamais relancée : elle l'est d'abord, et garde trois jours.
 perform pg_temp.moi(null); update turath_private.market_orders set created=now()-interval '40 days',changed=now()-interval '40 days',rappel=null; perform pg_temp.moi(9); perform pg_temp.t('accueil'); perform pg_temp.t('pouls'); perform pg_temp.moi(null);
 perform pg_temp.vrai((select state='requested' and mot='' and rappel is not null from turath_private.market_orders where id=(o->>'id')::uuid),'relancée avant d’être annulée'); perform pg_temp.moi(2); v:=pg_temp.t('commandes')->'commandes'->0; perform pg_temp.vrai(v->>'j'='3' and (v->>'rap')::boolean,'l’acheteur lit le bon délai : '||v::text);
 perform pg_temp.moi(null); update turath_private.market_orders set rappel=now()-interval '3 days 1 minute'; perform pg_temp.moi(9); perform pg_temp.t('pouls'); perform pg_temp.moi(null); perform pg_temp.vrai((select state='cancelled' and mot='delai' from turath_private.market_orders where id=(o->>'id')::uuid) and (select stock from turath_private.market_posts where id=(a->>'id')::uuid)=1,'sans réponse, l’article revient en vente');
 perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.avis('commande',o)->>'mot'='delai','le vendeur le sait'); perform pg_temp.moi(2); v:=pg_temp.avis('commande',o); perform pg_temp.vrai(v->>'mot'='delai' and (v->>'achat')::boolean,'l’acheteur aussi : '||v::text);
 -- Une remise jamais confirmée relance l'acheteur.
 o:=pg_temp.t('reserver',a||'{"total":900}'); perform pg_temp.moi(1); perform pg_temp.t('commande',o||'{"faire":"accepter"}'); perform pg_temp.t('commande',o||'{"faire":"remettre"}'); perform pg_temp.moi(null); update turath_private.market_orders set changed=now()-interval '3 days' where id=(o->>'id')::uuid; delete from turath_private.tawfeex_avis; perform pg_temp.moi(9); perform pg_temp.t('pouls'); perform pg_temp.moi(2); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai(jsonb_array_length(v)=1 and v->0->>'et'='delivered' and (v->0->>'rap')::boolean,'relance de l’acheteur : '||v::text);
 perform pg_temp.moi(null); insert into turath_private.market_posts(author,title,body,net,stock,state) select pg_temp.qui(5),'Article '||i,'',100,1,'published' from generate_series(1,11) i; perform pg_temp.moi(6); n:=0;
 begin for v in select e from jsonb_array_elements(pg_temp.t('marche',jsonb_build_object('a',pg_temp.qui(5)))->'posts') e loop perform pg_temp.t('reserver',v||'{"total":100}'); n:=n+1; end loop; raise exception 'limite absente'; exception when others then if sqlerrm<>'limite-demandes' then raise; end if; end;
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- L'activité ne parle que de ce qui existe encore, et nomme quelqu'un qui est toujours là.
do $$ declare q jsonb; r jsonb; v jsonb; begin
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"q","t":"Une question aimée ?","droits":true}'); perform pg_temp.moi(2); perform pg_temp.t('aimer',q); r:=pg_temp.t('repondre',q||'{"x":"Voici une réponse"}'); perform pg_temp.moi(3); perform pg_temp.t('aimer',q); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(1)));
 perform pg_temp.t('aimer',q||'{"oui":false}'); perform pg_temp.moi(1); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select e->>'nom'='Bilal Essai' and e->>'n'='1' from jsonb_array_elements(v) e where e->>'o'='aime'),'le j’aime retiré ne nomme plus son auteur : '||v::text);
 perform pg_temp.moi(2); perform pg_temp.t('aimer',q||'{"oui":false}'); perform pg_temp.t('retirer-reponse',r); perform pg_temp.moi(3); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(1),'oui',false)); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('activite')->'avis'='[]'::jsonb and pg_temp.t('pouls')->>'a'='0','plus rien : ni ligne, ni pastille');
 perform pg_temp.moi(2); r:=pg_temp.t('repondre',q||'{"x":"Une autre réponse"}'); perform pg_temp.moi(3); perform pg_temp.t('utile',r); perform pg_temp.moi(2); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='1','utile'); perform pg_temp.moi(1); perform pg_temp.t('retirer',q); perform pg_temp.moi(2); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='0' and pg_temp.t('activite')->'avis'='[]'::jsonb,'question retirée : la pastille n’annonce rien d’introuvable');
 -- Un membre sans profil encore : tout se lit, rien n'échoue.
 perform pg_temp.moi(null); insert into turath_private.community_members(user_id) values(pg_temp.qui(20)); perform pg_temp.moi(20); perform pg_temp.vrai(pg_temp.t('vu')='true'::jsonb and pg_temp.t('activite')->'avis'='[]'::jsonb and pg_temp.t('accueil') ? 'pouls' and pg_temp.t('commandes')->'commandes'='[]'::jsonb,'sans profil');
 perform pg_temp.refuse('aimer',q,'profil'); perform pg_temp.moi(null); delete from turath_private.community_members where user_id=pg_temp.qui(20);
 -- Les comptes bloqués portent un nom.
 perform pg_temp.moi(1); insert into public.community_blocks(blocked_id) values(pg_temp.qui(4)); perform pg_temp.vrai(pg_temp.t('bloques')=jsonb_build_array(jsonb_build_object('id',pg_temp.qui(4),'nom','Dame Essai')),'Comptes bloqués : '||pg_temp.t('bloques')::text); delete from public.community_blocks;
 -- Un partage devient une question tant que personne n'a répondu.
 q:=pg_temp.t('publier','{"k":"p","x":"Comment teindre un boubou ? Le mien est en bazin.","droits":true}'); perform pg_temp.t('modifier',q||'{"k":"q","t":"Comment teindre un boubou ?","x":"Le mien est en bazin."}'); v:=pg_temp.t('un',q)->'post'; perform pg_temp.vrai(v->>'k'='q' and v->>'x'='Le mien est en bazin.' and pg_temp.t('fil','{"mode":"questions"}')->'posts'->0->>'id'=q->>'id','devenu une question : '||v::text);
 perform pg_temp.moi(2); perform pg_temp.t('repondre',q||'{"x":"À la noix de cola"}'); perform pg_temp.moi(1); perform pg_temp.refuse('modifier',q||'{"k":"p"}','repondue'); perform pg_temp.t('modifier',q||'{"k":"a","px":500,"total":500}'); perform pg_temp.vrai(pg_temp.t('un',q)->'post'->>'k'='q' and not pg_temp.t('un',q)->'post' ? 'px','une question ne devient pas une annonce');
 -- Et un membre enregistre toujours son profil lui-même : l'index des noms ne le gêne pas.
 update public.community_profiles set display_name='Awa Essai Ndèye' where user_id=pg_temp.qui(1); perform pg_temp.vrai((select display_name from public.community_profiles where user_id=pg_temp.qui(1))='Awa Essai Ndèye','profil enregistré'); update public.community_profiles set display_name='Awa Essai' where user_id=pg_temp.qui(1);
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- L'application déjà installée lit, vend et retire par ses propres fonctions : rien ne s'y perd, et elle ne passe à côté d'aucune règle d'ici.
do $$ declare a jsonb; b jsonb; o jsonb; q jsonb; r jsonb; v jsonb; m jsonb; voix jsonb; suite text:='Photo, voix ou vidéo jointe : mets TURÂTH à jour pour la voir ou l’écouter.'; begin
 perform pg_temp.moi(null); m:=jsonb_build_array(pg_temp.photo(1)); voix:=jsonb_build_array(jsonb_build_object('t','v','p',pg_temp.fichier(3,'webm'),'s',4,'o','0123456789abcdef'));
 -- Elle ne sait montrer ni une photo ou une voix d'ici, ni un don : une ligne le dit à leur place. Le texte gardé, lui, ne change pas.
 perform pg_temp.moi(1); a:=pg_temp.t('publier',jsonb_build_object('k','p','x','Une page ancienne','m',m,'droits',true)); b:=pg_temp.t('publier','{"k":"a","t":"Un tapis","x":"Encore bon","dn":true,"v":"Thiès","droits":true}'); q:=pg_temp.t('publier','{"k":"q","t":"Une question simple ?","x":"Sans photo","droits":true}');
 perform pg_temp.moi(3); r:=pg_temp.t('repondre',q||jsonb_build_object('m',voix)); perform pg_temp.moi(2);
 perform pg_temp.vrai(public.community_forum('feed',jsonb_build_object('mode','one','id',a->'id'))->0->>'body'=E'Une page ancienne\n\n'||suite and pg_temp.t('un',a)->'post'->>'x'='Une page ancienne','une photo, dans l’ancien fil : '||(public.community_forum('feed',jsonb_build_object('mode','one','id',a->'id'))->0->>'body'));
 perform pg_temp.vrai((select e->>'body'='À donner · Thiès. Mets TURÂTH à jour pour le demander.'||E'\n\nEncore bon' from jsonb_array_elements(public.community_market('feed')) e where e->>'id'=b->>'id') and (select e->>'body'='Sans photo' from jsonb_array_elements(public.community_market('feed')) e where e->>'id'=q->>'id'),'un don, dans l’ancien Marché ; une publication simple n’y change pas');
 perform pg_temp.vrai(public.community_forum('answers',q)->0->>'body'=suite,'une réponse en voix : '||(public.community_forum('answers',q)->0->>'body')); perform pg_temp.moi(0); perform pg_temp.vrai((select e->>'body' like '%'||suite from jsonb_array_elements(public.community_guest()) e where e->>'id'=a->>'id'),'et sans compte');
 -- Une vente menée d'un bout à l'autre par elle : la relance repart à chaque étape, aucune raison ne reste accrochée à la suivante, et l'on sait qui a annulé.
 perform pg_temp.moi(1); a:=pg_temp.t('publier','{"k":"a","t":"Un encrier","px":700,"total":700,"st":3,"droits":true}'); perform pg_temp.moi(2); o:=pg_temp.t('reserver',a||'{"total":700}'); perform pg_temp.moi(null); update turath_private.market_orders set created=now()-interval '3 days',changed=now()-interval '3 days'; perform pg_temp.moi(9); perform pg_temp.t('pouls');
 perform pg_temp.moi(1); perform pg_temp.vrai((pg_temp.t('commandes')->'commandes'->0->>'rap')::boolean,'le vendeur est relancé'); perform public.community_market('accept',a||jsonb_build_object('order',o->'id')); perform public.community_market('deliver',a||jsonb_build_object('order',o->'id'));
 perform pg_temp.moi(2); v:=pg_temp.t('commandes')->'commandes'->0; perform pg_temp.vrai(v->>'et'='delivered' and not v ? 'rap','remise à l’instant, l’acheteur n’est pas encore relancé : '||v::text);
 perform pg_temp.moi(null); update turath_private.market_orders set changed=now()-interval '3 days'; delete from turath_private.tawfeex_avis; perform pg_temp.moi(9); perform pg_temp.t('pouls'); perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.avis('commande',o)->>'rap')::boolean,'trois jours après, il l’est');
 perform pg_temp.t('commande',o||'{"faire":"pas-recu","motif":"Personne au rendez-vous"}'); perform pg_temp.moi(1); perform public.community_market('cancel',a||jsonb_build_object('order',o->'id')); perform pg_temp.moi(2); v:=pg_temp.t('commandes')->'commandes'->0; perform pg_temp.vrai(v->>'et'='cancelled' and v->>'mot'='vendeur' and not v ? 'co','annulée par le vendeur, sans la phrase de l’acheteur : '||v::text);
 o:=pg_temp.t('reserver',a||'{"total":700}'); perform public.community_market('cancel',a||jsonb_build_object('order',o->'id')); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.avis('commande',o)->>'mot'='acheteur','annulée par l’acheteur');
 -- Masquée par des signalements puis corrigée, une publication attend l'équipe, là aussi. Une autre, jamais signalée, se met toujours en ligne.
 perform pg_temp.moi(5); q:=pg_temp.t('publier','{"k":"p","x":"Un mot blessant","droits":true}'); for i in 6..9 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Blessant"}'); end loop;
 perform pg_temp.moi(5); perform pg_temp.vrai(pg_temp.t('modifier',q||'{"x":"Le même, autrement"}')->>'et'='pending','corrigée, elle attend'); begin perform public.community_forum('release',q||'{"total":0}'); raise exception 'remise en ligne sans l’équipe'; exception when insufficient_privilege then null; end;
 perform pg_temp.moi(null); update turath_private.forum_rules set policy='review'; perform pg_temp.moi(5); r:=pg_temp.t('publier','{"k":"p","x":"En attente","droits":true}'); perform pg_temp.moi(null); update turath_private.forum_rules set policy='instant'; perform pg_temp.moi(5); perform pg_temp.vrai(public.community_forum('release',r||'{"total":0}')->>'state'='published','une publication en attente se met en ligne quand la règle change');
 -- Le premier livre, avec ses photos d'avant : une photo ajoutée ici ne les fait pas oublier.
 perform pg_temp.moi(null); m:=jsonb_build_array(pg_temp.photo(1)); insert into turath_private.market_media values((a->>'id')::uuid,'["data:image/png;base64,AAAA"]'); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('un',a)->'post'->>'am'='1','une première photo'); perform pg_temp.t('modifier',a||jsonb_build_object('m',m));
 perform pg_temp.moi(2); v:=pg_temp.t('un',a)->'post'; perform pg_temp.vrai(v->>'am'='1' and jsonb_array_length(v->'m')=1,'une seconde ajoutée, la première reste annoncée : '||v::text);
 perform pg_temp.juste(); perform pg_temp.moi(null); delete from storage.objects; delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
end $$;

-- Fermer, bloquer, exclure : ce qui ne se lit plus ne se lit plus nulle part, et personne n'est nommé après son départ.
do $$ declare a jsonb; q jsonb; r jsonb; v jsonb; w jsonb; begin
 -- « Réservé aux membres » ferme aussi ce qu'une version plus ancienne avait ouvert une à une.
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"p","x":"Une page pour tous","droits":true}'); perform public.community_personal('visibility',q||'{"open":true}'); perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('un',q) ? 'post','ouverte à tous');
 perform pg_temp.moi(1); perform pg_temp.t('ouvrir','{"oui":false}'); perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('un',q)='{"absent":true,"membres":true}'::jsonb and pg_temp.t('fil')->'posts'='[]'::jsonb and public.community_guest()='[]'::jsonb,'fermée partout');
 perform pg_temp.moi(1); perform public.community_personal('visibility',q||'{"open":true}'); perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('un',q)='{"absent":true,"membres":true}'::jsonb,'rouverte une à une, elle reste fermée tant que tout l’est'); perform pg_temp.moi(1); perform pg_temp.t('ouvrir'); perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('un',q) ? 'post','puis tout se rouvre');
 -- Un blocage : ni l'Activité, ni la pastille, ni les sujets ne montrent ce qu'on ne peut plus ouvrir.
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"q","t":"Qui connaît ma rue ?","s":"Ma rue","droits":true}'); perform pg_temp.moi(6); r:=pg_temp.t('repondre',q||'{"x":"Moi"}'); perform pg_temp.moi(3); perform pg_temp.t('utile',r); perform pg_temp.moi(2); perform public.community_ask('ask',jsonb_build_object('post',q->'id','target',pg_temp.qui(6)));
 perform pg_temp.moi(6); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='2' and exists(select from jsonb_array_elements(pg_temp.t('themes')) e where e->>'s'='Ma rue'),'deux avis : '||pg_temp.t('pouls')::text);
 perform pg_temp.moi(1); insert into public.community_blocks(blocked_id) values(pg_temp.qui(6)); perform pg_temp.moi(6); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='0' and pg_temp.t('activite')->'avis'='[]'::jsonb and not exists(select from jsonb_array_elements(pg_temp.t('themes')) e where e->>'s'='Ma rue'),'plus rien de ce qu’elle a écrit : '||pg_temp.t('activite')::text);
 perform pg_temp.moi(1); delete from public.community_blocks where blocked_id=pg_temp.qui(6);
 -- Un membre exclu n'est plus nommé ni compté : la ligne passe à la personne d'avant, à sa date, et ce qui avait été vu ne redevient pas nouveau.
 perform pg_temp.moi(null); delete from turath_private.tawfeex_avis; perform pg_temp.moi(2); perform pg_temp.t('aimer',q); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(1))); perform pg_temp.moi(null);
 update turath_private.market_reactions set le=now()-interval '3 hours'; update turath_private.forum_follows set le=now()-interval '3 hours'; update turath_private.tawfeex_avis set le=now()-interval '3 hours'; perform pg_temp.moi(1); perform pg_temp.t('vu'); perform pg_temp.moi(null); update turath_private.tawfeex_vu set le=now()-interval '1 hour';
 perform pg_temp.moi(4); perform pg_temp.t('aimer',q); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(1))); perform pg_temp.t('garder',q); perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='2' and pg_temp.avis('aime',q)->>'nom'='Dame Essai' and pg_temp.t('moi')->>'abonnes'='2','avant : '||pg_temp.t('activite')::text);
 perform pg_temp.moi(null); update turath_private.community_members set revoked_at=now() where user_id=pg_temp.qui(4); perform pg_temp.moi(1); v:=pg_temp.t('activite')->'avis';
 perform pg_temp.vrai(pg_temp.t('pouls')->>'a'='0' and jsonb_array_length(v)=2 and (select bool_and(e->>'nom'='Bilal Essai' and (e->>'le')::bigint<extract(epoch from now()-interval '2 hours')) from jsonb_array_elements(v) e),'après, le nom et la date de la personne d’avant : '||v::text);
 perform pg_temp.vrai(pg_temp.t('moi')->>'abonnes'='1' and pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(1)))->>'ab'='1' and (select e->>'n'='1' from jsonb_array_elements(v) e where e->>'o'='suivi'),'un abonné : '||pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(1)))::text);
 perform pg_temp.moi(null); update turath_private.community_members set revoked_at=null where user_id=pg_temp.qui(4);
 -- « Gardés » et « Suivis » comptent ce que leurs listes montrent.
 perform pg_temp.moi(3); a:=pg_temp.t('publier','{"k":"p","x":"Une page à garder","droits":true}'); perform pg_temp.moi(5); r:=pg_temp.t('publier','{"k":"p","x":"Une autre","droits":true}'); perform pg_temp.moi(7); perform pg_temp.t('garder',a); perform pg_temp.t('garder',r); perform pg_temp.t('garder',q); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(3))); perform pg_temp.t('suivre',jsonb_build_object('id',pg_temp.qui(5)));
 perform pg_temp.moi(5); perform pg_temp.t('retirer',r); perform pg_temp.moi(3); insert into public.community_blocks(blocked_id) values(pg_temp.qui(7)); perform pg_temp.moi(7); v:=pg_temp.t('moi'); perform pg_temp.vrai(v->>'gardees'='1' and v->>'gardees'=jsonb_array_length(pg_temp.t('fil','{"mode":"gardes"}')->'posts')::text and v->>'suivis'='1','une seule encore lisible : '||v::text);
 perform pg_temp.moi(3); delete from public.community_blocks where blocked_id=pg_temp.qui(7);
 -- Un profil qu'on ne montre pas ne dit pas ses langues non plus ; la personne, elle, les lit toujours.
 perform pg_temp.moi(null); update public.community_profiles set languages='{Wolof,Pulaar}',directory_visible=false where user_id=pg_temp.qui(3); perform pg_temp.moi(7); w:=pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(3))); perform pg_temp.vrai(coalesce(w->'langues','null')='null'::jsonb and coalesce(w->'bio','null')='null'::jsonb,'ni présentation ni langues : '||w::text);
 perform pg_temp.moi(3); perform pg_temp.vrai(pg_temp.t('profil',jsonb_build_object('id',pg_temp.qui(3)))->'langues'='["Wolof","Pulaar"]'::jsonb,'elle, si'); perform pg_temp.moi(null); update public.community_profiles set languages='{}',directory_visible=true where user_id=pg_temp.qui(3);
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.forum_follows where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis; delete from turath_private.tawfeex_vu;
end $$;

-- L'équipe a le dernier mot, et rien de ce qu'elle doit lire ne s'efface avant.
do $$ declare a jsonb; b jsonb; o jsonb; q jsonb; r jsonb; z jsonb; v jsonb; n text; m jsonb; k uuid:=gen_random_uuid(); k2 uuid:=gen_random_uuid(); begin
 -- La note de l'équipe reste dans l'équipe.
 perform pg_temp.moi(6); perform pg_temp.t('signaler',jsonb_build_object('quoi','membre','id',pg_temp.qui(8),'motif','Un faux nom')); perform pg_temp.moi(17,'aal2'); perform pg_temp.t('trancher',jsonb_build_object('quoi','membre','id',pg_temp.qui(8),'garder',false,'motif','Compte à surveiller'));
 perform pg_temp.vrai((select count(*) from public.report_reviews where reason='Compte à surveiller')=1,'l’équipe la relit'); perform pg_temp.moi(6); perform pg_temp.vrai((select count(*) from public.report_reviews)=0,'la personne qui a signalé, non');
 -- Une annonce que l'acheteur ne pouvait plus lire ne se rouvre pas quand elle est retirée.
 perform pg_temp.moi(1); a:=pg_temp.t('publier','{"k":"a","t":"Un sabre","px":800,"total":800,"st":2,"droits":true}'); b:=pg_temp.t('publier','{"k":"a","t":"Un éventail","px":300,"total":300,"st":2,"droits":true}'); z:=pg_temp.t('publier','{"k":"a","t":"Un plateau","px":400,"total":400,"st":2,"droits":true}');
 perform pg_temp.moi(2); o:=pg_temp.t('reserver',a||'{"total":800}'); perform pg_temp.t('reserver',b||'{"total":300}'); r:=pg_temp.t('reserver',z||'{"total":400}'); perform pg_temp.t('commande',r||'{"faire":"annuler"}'); perform pg_temp.moi(18,'aal2'); perform pg_temp.t('trancher',a||'{"quoi":"post","garder":false,"motif":"Interdit ici"}');
 perform pg_temp.moi(1); perform pg_temp.t('retirer',a); perform pg_temp.t('retirer',b); perform pg_temp.t('retirer',z); perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.t('un',a)->>'absent')::boolean and (pg_temp.t('un',z)->>'absent')::boolean and pg_temp.t('un',b)->'post'->>'et'='withdrawn','arrêtée par l’équipe ou abandonnée : non ; en cours : oui');
 perform pg_temp.moi(1); insert into public.community_blocks(blocked_id) values(pg_temp.qui(2)); perform pg_temp.moi(2); perform pg_temp.vrai((pg_temp.t('un',b)->>'absent')::boolean,'ni celle de quelqu’un qui nous bloque'); perform pg_temp.moi(1); delete from public.community_blocks;
 -- Corriger un prix quand l'équipe valide tout n'arrête pas une vente déjà acceptée.
 a:=pg_temp.t('publier','{"k":"a","t":"Une lampe","px":600,"total":600,"st":2,"droits":true}'); perform pg_temp.moi(2); o:=pg_temp.t('reserver',a||'{"total":600}'); perform pg_temp.moi(1); perform pg_temp.t('commande',o||'{"faire":"accepter"}'); perform pg_temp.moi(null); update turath_private.forum_rules set policy='review';
 perform pg_temp.moi(1); perform pg_temp.vrai(pg_temp.t('modifier',a||'{"px":650,"total":650}')->>'et'='pending' and pg_temp.t('commande',o||'{"faire":"remettre"}')->>'et'='delivered','la remise se déclare'); perform pg_temp.moi(null); update turath_private.forum_rules set policy='instant';
 -- La voix d'une réponse signalée reste là tant que l'équipe ne l'a pas entendue, même si la question est retirée. Et un fichier encore montré ne s'efface pas.
 n:=pg_temp.fichier(3,'webm',900,'2 days'); m:=jsonb_build_array(jsonb_build_object('t','v','p',n,'s',4,'o','0123456789abcdef')); perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"q","t":"Une question à voix haute ?","droits":true}'); perform pg_temp.moi(3); r:=pg_temp.t('repondre',q||jsonb_build_object('m',m));
 perform set_config('storage.allow_delete_query','true',true); delete from storage.objects where name=n; perform pg_temp.vrai((select count(*) from storage.objects)=1,'encore montrée : elle reste'); perform pg_temp.moi(6); perform pg_temp.t('signaler',r||'{"quoi":"reponse","motif":"À écouter"}');
 perform pg_temp.moi(1); perform pg_temp.t('retirer',q); perform pg_temp.moi(3); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'menage','rien à effacer encore'); perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('a-relire')->'reponses'; perform pg_temp.vrai(jsonb_array_length(v)=1,'l’équipe l’écoute : '||v::text);
 perform pg_temp.t('trancher',r||'{"quoi":"reponse","garder":false,"motif":"Hors sujet"}'); perform pg_temp.moi(3); perform pg_temp.vrai(pg_temp.t('accueil')->'menage'=jsonb_build_array(n),'décidée : à effacer'); delete from storage.objects where name=n; perform pg_temp.vrai((select count(*) from storage.objects)=0,'effacée');
 -- Ce que l'équipe a gardé, c'est un texte : renvoyé sous un autre, il peut être signalé de nouveau. Masqué, il ne revient pas par un second envoi.
 perform pg_temp.moi(1); q:=pg_temp.t('publier','{"k":"q","t":"Qui a un avis ?","droits":true}'); perform pg_temp.moi(3); r:=pg_temp.t('repondre',q||jsonb_build_object('x','Un avis poli','cle',k)); z:=pg_temp.t('repliquer',jsonb_build_object('id',r->'id','x','Bien dit','cle',k2)); for i in 6..9 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',r||'{"quoi":"reponse","motif":"Non"}'); end loop;
 perform pg_temp.moi(18,'aal2'); perform pg_temp.t('trancher',r||'{"quoi":"reponse","garder":true}'); for i in 6..9 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',z||'{"quoi":"replique","motif":"Non"}'); end loop; perform pg_temp.moi(18,'aal2'); perform pg_temp.t('trancher',z||'{"quoi":"replique","garder":true}');
 perform pg_temp.moi(3); perform pg_temp.t('repondre',q||jsonb_build_object('x','Un avis poli','cle',k)); perform pg_temp.moi(null); perform pg_temp.vrai((select verifie is not null from turath_private.forum_answers where id=(r->>'id')::uuid),'renvoyée à l’identique, elle reste vérifiée');
 perform pg_temp.moi(3); perform pg_temp.t('repondre',q||jsonb_build_object('x','Une insulte','cle',k)); perform pg_temp.t('repliquer',jsonb_build_object('id',r->'id','x','Une autre insulte','cle',k2)); for i in 6..9 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',z||'{"quoi":"replique","motif":"Insulte"}'); perform pg_temp.t('signaler',r||'{"quoi":"reponse","motif":"Insulte"}'); end loop;
 perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('un',q)->'reponses'='[]'::jsonb,'réécrite, elle est masquée à son tour'); perform pg_temp.moi(null); perform pg_temp.vrai((select suspendue from turath_private.forum_replies where id=(z->>'id')::uuid),'la réaction aussi');
 perform pg_temp.moi(3); perform pg_temp.refuse('repondre',q||jsonb_build_object('x','Une insulte','cle',k),'relecture'); perform pg_temp.moi(null); perform pg_temp.vrai((select count(*) from turath_private.forum_answers where cle=k)=1,'pas de seconde copie');
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis; delete from public.community_reports where reporter_id::text like 'eeeeeeee%';
end $$;

-- Trouver : par rayon, au singulier ou au pluriel, par nom, par sujet, avec une faute, avec deux lettres. Et des listes sans trou quand quelque chose bouge.
do $$ declare v jsonb; w jsonb; vus text; a jsonb; r uuid[]; begin
 insert into turath_private.market_posts(author,title,body,net,stock,state,question,topic,locality,rayon,etat,created) values
  (pg_temp.qui(3),'Le Jardin des saints','Relié, comme neuf',4000,1,'published',false,'','Touba','livres','comme-neuf',now()-interval '1 hour'),
  (pg_temp.qui(4),'Perles de bois clair','Trente-trois grains',3000,1,'published',false,'','Dakar','chapelets','use',now()-interval '2 hours'),
  (pg_temp.qui(5),'Une page sur le Coran','Une copie ancienne et son registre',0,0,'published',false,'Coran','','','',now()-interval '3 hours'),
  (pg_temp.qui(6),'Qui garde un vieux registre ?','Pour une recherche',0,0,'published',true,'Histoire','','','',now()-interval '4 hours');
 perform pg_temp.moi(0);
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('marche','{"q":"livre"}')->'posts')=1 and jsonb_array_length(pg_temp.t('marche','{"q":"kurus"}')->'posts')=1 and jsonb_array_length(pg_temp.t('marche','{"q":"occasion"}')->'posts')=1,'un rayon et un état se trouvent par leurs mots');
 perform pg_temp.vrai(jsonb_array_length(pg_temp.t('chercher','{"q":"registres"}')->'posts')=2 and jsonb_array_length(pg_temp.t('chercher','{"q":"chapelets"}')->'posts')=1 and jsonb_array_length(pg_temp.t('chercher','{"q":"registres","s":"Coran"}')->'posts')=1,'pluriel, et sujet choisi avec un mot');
 v:=pg_temp.t('chercher','{"q":"coumba"}'); perform pg_temp.vrai(jsonb_array_length(v->'posts')=1 and v->'membres'=jsonb_build_array(jsonb_build_object('id',pg_temp.qui(3),'nom','Coumba Essai')) and not v ? 'proches','sans compte, une personne se trouve par son nom, sans sa présentation : '||v::text);
 perform pg_temp.vrai(pg_temp.t('chercher','{"q":"penda"}')->'membres'='[]'::jsonb,'pas une personne qui n’a rien publié d’ouvert'); perform pg_temp.moi(7); v:=pg_temp.t('chercher','{"q":"penda"}'); perform pg_temp.vrai(v->'membres'->0->>'nom'='Penda Essai' and v->'posts'='[]'::jsonb and not v ? 'proches','un membre, si, et sans « résultats proches » à côté : '||v::text); perform pg_temp.moi(0);
 v:=pg_temp.t('chercher','{"q":"regitre"}'); perform pg_temp.vrai((v->>'proches')::boolean and jsonb_array_length(v->'posts')=2,'une faute de frappe : les plus proches, dits comme tels : '||v::text); v:=pg_temp.t('marche','{"q":"chaplet"}'); perform pg_temp.vrai((v->>'proches')::boolean and v->'posts'->0->>'r'='chapelets','au Marché aussi'); perform pg_temp.vrai(pg_temp.t('marche','{"q":"chaplet","v":"Dakar"}')->'posts'='[]'::jsonb and not (pg_temp.t('chercher','{"q":"zzzyyyxxx"}')->>'proches')::boolean,'jamais n’importe quoi');
 perform pg_temp.vrai((select count(*) from jsonb_array_elements(pg_temp.t('chercher','{"q":"pe"}')->'posts'))=1 and jsonb_array_length(pg_temp.t('chercher','{"q":"co"}')->'posts')=2,'deux lettres : le début des mots et des noms');
 perform pg_temp.vrai(pg_temp.t('semblables','{"t":"Comment trouver quelqu’un pour cette question ?"}')='[]'::jsonb and jsonb_array_length(pg_temp.t('semblables','{"t":"Quelqu’un garde-t-il un registre ?"}'))=1,'les petits mots ne comptent pas');
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%';
 -- Une annonce part entre deux pages : la suivante ne saute rien.
 insert into turath_private.market_posts(author,title,body,net,stock,state,created) select pg_temp.qui(1+i%5),'Annonce '||i,'',case when i%4=0 then 500 else i*100 end,1,'published',now()-make_interval(mins=>i) from generate_series(1,25) i;
 perform pg_temp.moi(0); for vus in select unnest(array['','prix','prix-haut']) loop v:=pg_temp.t('marche',jsonb_build_object('n',7,'tri',vus)); w:=v->'posts';
  perform pg_temp.moi(null); update turath_private.market_posts set state='withdrawn' where id=(v->'posts'->2->>'id')::uuid; perform pg_temp.moi(0);
  loop exit when v->'apres'='null'::jsonb; v:=pg_temp.t('marche',jsonb_build_object('n',7,'tri',vus,'apres',v->'apres')); w:=w||(v->'posts'); end loop;
  perform pg_temp.vrai(jsonb_array_length(w)=25 and (select count(distinct e->>'id') from jsonb_array_elements(w) e)=25 and (vus='' or (select bool_and(ok) from (select case when vus='prix' then (e->>'px')::int>=lag((e->>'px')::int) over(order by n) else (e->>'px')::int<=lag((e->>'px')::int) over(order by n) end as ok from jsonb_array_elements(w) with ordinality x(e,n)) z)),'Marché « '||vus||' » : vingt-cinq annonces, dans l’ordre');
  perform pg_temp.moi(null); update turath_private.market_posts set state='published' where author::text like 'eeeeeeee%'; perform pg_temp.moi(0); end loop;
 v:=pg_temp.t('chercher','{"q":"annonce","n":10}'); w:=v->'posts'; loop exit when v->'apres'='null'::jsonb; v:=pg_temp.t('chercher',jsonb_build_object('q','annonce','n',10,'apres',v->'apres')); w:=w||(v->'posts'); end loop; perform pg_temp.vrai(jsonb_array_length(w)=25 and (select count(distinct e->>'id') from jsonb_array_elements(w) e)=25,'la recherche aussi');
 -- Une épinglée n'est qu'en tête, pas une seconde fois plus bas.
 perform pg_temp.moi(null); update turath_private.market_posts set epingle=now()+interval '1 day' where title='Annonce 20'; perform pg_temp.moi(0); v:=pg_temp.t('fil','{"n":10}'); w:=v->'posts'; loop exit when v->'apres'='null'::jsonb; v:=pg_temp.t('fil',jsonb_build_object('n',10,'apres',v->'apres')); w:=w||(v->'posts'); end loop;
 perform pg_temp.vrai(jsonb_array_length(w)=25 and (select count(distinct e->>'id') from jsonb_array_elements(w) e)=25 and w->0->>'t'='Annonce 20','l’épinglée ne revient pas'); perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%';
 -- Vingt-cinq réponses, et des votes entre deux pages.
 perform pg_temp.moi(1); a:=pg_temp.t('publier','{"k":"q","t":"Une longue discussion ?","droits":true}'); perform pg_temp.moi(null); insert into turath_private.forum_answers(post,author,body,created) select (a->>'id')::uuid,pg_temp.qui(2+i%9),'Réponse '||i,now()-make_interval(mins=>60-i) from generate_series(1,25) i;
 perform pg_temp.moi(12); v:=pg_temp.t('reponses',a); perform pg_temp.vrai((v->>'suite')::boolean and jsonb_array_length(v->'reponses')=20,'vingt d’abord'); w:=v->'reponses'; perform pg_temp.moi(null); insert into turath_private.forum_votes(answer,actor) select b.id,pg_temp.qui(i) from turath_private.forum_answers b,generate_series(13,16) i where b.body='Réponse 25'; perform pg_temp.moi(12);
 v:=pg_temp.t('reponses',a||jsonb_build_object('vus',(select jsonb_agg(e->'id') from jsonb_array_elements(w) e))); perform pg_temp.vrai(jsonb_array_length(v->'reponses')=5 and not (v->>'suite')::boolean and v->'reponses'->0->>'x'='Réponse 25','puis les cinq qui manquent, même celle qui vient de monter');
 -- Deux cents réactions au plus : les dernières, dans l'ordre.
 perform pg_temp.moi(null); insert into turath_private.forum_replies(answer,author,body,created) select (v->'reponses'->0->>'id')::uuid,pg_temp.qui(5),'Réaction '||i,now()-make_interval(mins=>300-i) from generate_series(1,210) i; perform pg_temp.moi(12);
 w:=pg_temp.t('repliques',v->'reponses'->0); perform pg_temp.vrai(jsonb_array_length(w)=200 and w->0->>'x'='Réaction 11' and w->199->>'x'='Réaction 210','les deux cents dernières');
 perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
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
 perform pg_temp.vrai(pg_temp.t('a-relire')='{"posts":[],"reponses":[],"repliques":[],"autres":[]}'::jsonb,'file vide'); perform pg_temp.moi(9); v:=pg_temp.t('un',q); perform pg_temp.vrai(jsonb_array_length(v->'reponses')=1 and not (v->'reponses'->0) ? 'rn','relue : la publication et la réponse reviennent, pas la réaction : '||v::text);
 for i in 5..9 loop perform pg_temp.moi(i); perform pg_temp.t('signaler',q||'{"quoi":"post","motif":"Encore"}'); end loop; perform pg_temp.vrai(not pg_temp.t('un',q) ? 'absent','déjà relue : elle ne disparaît plus toute seule');
 perform pg_temp.moi(18,'aal2'); perform pg_temp.t('trancher',q||'{"quoi":"post","garder":false,"motif":"Hors sujet"}'); perform pg_temp.moi(1); v:=pg_temp.t('activite')->'avis'; perform pg_temp.vrai((select count(*) from jsonb_array_elements(v) e where e->>'o'='relecture' and e->>'et'='paused' and e->>'co'='Hors sujet')=1,'l’auteur lit la raison : '||v::text); perform pg_temp.vrai(pg_temp.t('modifier',q||'{"x":"Je la remets"}')->>'et'='pending','corrigée, elle attend l’équipe'); perform pg_temp.moi(9); perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'elle ne revient pas toute seule');
 perform pg_temp.moi(6); perform pg_temp.t('signaler',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'motif','Abus')); perform pg_temp.t('signaler',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'motif','Abus')); perform pg_temp.moi(null); perform pg_temp.vrai((select count(*) from public.community_reports where target_id=pg_temp.qui(1))=1,'un membre signalé, une fois par jour');
 -- Profils, messages privés, annonces de savants : la même file que les publications. Du message, l'équipe lit celui-là et aucun autre.
 perform pg_temp.moi(5); insert into public.direct_threads(member_low,member_high) values(pg_temp.qui(4),pg_temp.qui(5)); perform pg_temp.moi(4); insert into public.direct_messages(thread_id,client_id,body) select id,gen_random_uuid(),'Bonjour' from public.direct_threads; insert into public.direct_messages(thread_id,client_id,body) select id,gen_random_uuid(),'Un message blessant' from public.direct_threads;
 perform pg_temp.moi(5); insert into public.community_reports(target_type,target_id,reason) select 'message',id,'Propos blessants' from public.direct_messages where body='Un message blessant';
 perform pg_temp.moi(2); insert into public.scholar_listings(title,description,category,language,mode,status) values('Cours de lecture','Deux heures par semaine.','teaching','fr','online','submitted'); perform pg_temp.moi(6); perform pg_temp.vrai(not pg_temp.t('pouls') ? 'e' and not pg_temp.t('moi') ? 'equipe','rien de l’équipe pour un membre');
 perform pg_temp.moi(null); insert into public.community_reports(reporter_id,target_type,target_id,reason) select pg_temp.qui(6),'listing',id,'Ce cours n’existe pas' from public.scholar_listings where title='Cours de lecture'; insert into public.community_reports(reporter_id,target_type,target_id,reason) values(pg_temp.qui(7),'profile',pg_temp.qui(1),'Usurpe un nom'),(pg_temp.qui(18),'profile',pg_temp.qui(1),'Signalé par l’équipe'),(pg_temp.qui(6),'profile',pg_temp.qui(18),'Contre l’équipe');
 perform pg_temp.moi(5); perform pg_temp.refuse('trancher',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'garder',true),'42501');
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('a-relire')->'autres'; perform pg_temp.vrai(jsonb_array_length(v)=3 and v->0->>'quoi'='membre' and v->0->>'n'='2' and v->0->>'a'=pg_temp.qui(1)::text and v->0->'motifs'='["Abus.", "Usurpe un nom"]'::jsonb,'un profil signalé par deux personnes, sans ce que je signale ni ce qui me concerne : '||v::text);
 perform pg_temp.vrai(exists(select from jsonb_array_elements(v) e where e->>'quoi'='message' and e->>'x'='Un message blessant' and e->>'a'=pg_temp.qui(4)::text and e->>'nom' is not null) and v::text not like '%Bonjour%' and exists(select from jsonb_array_elements(v) e where e->>'quoi'='savant' and e->>'t'='Cours de lecture' and e->>'a'=pg_temp.qui(2)::text),'le message et l’annonce : '||v::text);
 perform pg_temp.vrai(pg_temp.t('moi')->'equipe'->>'relire'=(select (3+jsonb_array_length(a->'posts')+jsonb_array_length(a->'reponses')+jsonb_array_length(a->'repliques'))::text from (select pg_temp.t('a-relire')) z(a)) and (pg_temp.t('pouls')->>'e')::integer=(pg_temp.t('moi')->'equipe'->>'relire')::integer+(pg_temp.t('moi')->'equipe'->>'valider')::integer and (pg_temp.t('moi')->'equipe'->>'valider')::integer>0,'le nombre de choses qui attendent : '||(pg_temp.t('moi')->'equipe')::text);
 perform pg_temp.moi(17); perform pg_temp.vrai(pg_temp.t('moi')->'equipe'->>'relire'='4' and pg_temp.t('moi')->'equipe'->>'valider'='0','un modérateur voit ce qu’il peut traiter, avant même son code : '||(pg_temp.t('moi')->'equipe')::text);
 perform pg_temp.moi(18,'aal2'); perform pg_temp.refuse('trancher',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'garder',false),'incomplet'); perform pg_temp.refuse('trancher',jsonb_build_object('quoi','membre','id',pg_temp.qui(18),'garder',true),'42501');
 perform pg_temp.t('trancher',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'garder',false,'motif','Nom corrigé')); perform pg_temp.t('trancher',jsonb_build_object('quoi',e->>'quoi','id',e->>'id','garder',true)) from jsonb_array_elements(v) e where e->>'quoi'<>'membre'; perform pg_temp.vrai(pg_temp.t('a-relire')->'autres'='[]'::jsonb,'tout est décidé');
 perform pg_temp.refuse('trancher',jsonb_build_object('quoi','membre','id',pg_temp.qui(1),'garder',true),'42501'); perform pg_temp.moi(null); perform pg_temp.vrai((select count(*) from public.report_reviews where status='resolved' and reason='Nom corrigé')=2 and (select count(*) from public.report_reviews where status='dismissed')=2 and (select count(*) from turath_private.audit where actor=pg_temp.qui(18) and action='report_reviews:INSERT')=4,'la décision et sa raison sont gardées');
 perform pg_temp.moi(6); perform pg_temp.t('signaler',jsonb_build_object('quoi','membre','id',pg_temp.qui(9),'motif','Se fait passer pour quelqu’un d’autre')); perform pg_temp.moi(18,'aal2'); perform pg_temp.vrai(pg_temp.t('a-relire')->'autres'->0->'motifs'='["Se fait passer pour quelqu’un d’autre"]'::jsonb,'le motif arrive entier');
 -- Un membre exclu lit comme un visiteur et n'agit plus ; ce qu'il a écrit ne se lit plus.
 perform pg_temp.moi(3); q:=pg_temp.t('publier','{"k":"p","x":"Avant exclusion","droits":true}'); perform pg_temp.moi(null); update turath_private.community_members set revoked_at=now() where user_id=pg_temp.qui(3); perform pg_temp.moi(3); perform pg_temp.refuse('publier','{"k":"p","x":"Après","droits":true}','42501'); perform pg_temp.refuse('pouls','{}','42501'); perform pg_temp.vrai((pg_temp.t('un',q)->>'absent')::boolean,'plus lu'); perform pg_temp.juste(); delete from turath_private.market_posts where author::text like 'eeeeeeee%'; delete from turath_private.tawfeex_avis;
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
 -- La place de tous : loin du plafond, un relevé récent suffit. Quand il a vieilli, le premier qui ouvre Tawfeex le refait ; tout près du plafond, chaque dépôt recompte.
 perform pg_temp.moi(null); perform pg_temp.fichier(7,'mp4',900000000); update turath_private.tawfeex_reglages set fichiers_pris=1000,fichiers_nombre=1,fichiers_vus=now()-interval '5 minutes';
 perform pg_temp.moi(6); perform pg_temp.t('pouls'); insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(6)||'/'||gen_random_uuid()||'.webp'); perform pg_temp.moi(null);
 perform pg_temp.vrai((select fichiers_pris=1000 from turath_private.tawfeex_reglages),'un relevé récent ne se refait pas'); update turath_private.tawfeex_reglages set fichiers_vus=now()-interval '11 minutes'; perform pg_temp.moi(6); perform pg_temp.t('pouls'); perform pg_temp.moi(null);
 perform pg_temp.vrai((select fichiers_pris=(select sum(coalesce((metadata->>'size')::bigint,0)) from storage.objects) and fichiers_nombre=(select count(*) from storage.objects) and fichiers_vus=now() from turath_private.tawfeex_reglages),'un relevé ancien se refait');
 perform pg_temp.moi(6); begin insert into storage.objects(bucket_id,name) values('tawfeex',pg_temp.qui(6)||'/'||gen_random_uuid()||'.webp'); raise exception 'place de tous'; exception when insufficient_privilege then null; end;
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
-- Le trafic des photos : chaque appareil dit ce qu'il a reçu. À 85 % de leur part, elles attendent qu'on les touche. Le jour où TURÂTH paie, un geste relève toutes les limites.
do $$ begin perform pg_temp.moi(null); end $$;
create temp table avant on commit drop as select quoi,un,tous,garanti from turath_private.garde_plafonds;
do $$ declare v jsonb; begin
 perform pg_temp.moi(null); delete from turath_private.garde_totaux; delete from turath_private.garde_connexions; perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.9"}',true);
 update turath_private.garde_plafonds set un=150000000,tous=3000000000,garanti=6000000 where quoi='tawfeex-lu'; update turath_private.garde_plafonds set un=50000000,tous=50000000 where quoi='tawfeex-photos';
 update turath_private.tawfeex_reglages set fichiers_octets=950000000,fichiers_pris=9500000;
 perform pg_temp.moi(0); perform pg_temp.vrai(not pg_temp.t('accueil','{"recu":30000000}') ? 'doigt','les photos s’affichent'); perform pg_temp.vrai(not pg_temp.t('fil','{"recu":12000000}') ? 'doigt','seul l’accueil le dit'); perform pg_temp.t('fil','{"recu":6000000}');
 perform pg_temp.t('fil','{"recu":-9}'); perform pg_temp.t('fil','{"recu":"beaucoup"}'); perform pg_temp.t('fil','{"recu":null}'); perform pg_temp.t('fil','{"recu":[1]}'); perform pg_temp.t('fil','{"recu":1e300}');
 perform pg_temp.moi(null); perform pg_temp.vrai((select n=42000000 from turath_private.garde_totaux where quoi='tawfeex-photos') /* 12 + 12 + 6 + 12 : une seule annonce ne peut pas en dire plus */,'le compte des photos : '||coalesce((select n::text from turath_private.garde_totaux where quoi='tawfeex-photos'),'rien'));
 perform pg_temp.moi(1); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'doigt','84 % : rien ne change'); perform pg_temp.t('accueil','{"recu":600000}'); perform pg_temp.vrai((pg_temp.t('accueil')->>'doigt')::boolean,'85 % : les photos attendent qu’on les touche');
 perform pg_temp.moi(0); perform pg_temp.vrai((pg_temp.t('accueil')->>'doigt')::boolean and pg_temp.t('fil') ? 'posts','pour un visiteur aussi, et le fil se lit toujours');
 -- L'administration voit dans son fil ce qui se remplit, sans son code ; personne d'autre ne le reçoit.
 perform pg_temp.vrai(not pg_temp.t('accueil') ? 'plein','pas pour un visiteur'); perform pg_temp.moi(1); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'plein','pas pour un membre'); perform pg_temp.moi(17); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'plein','pas pour la modération');
 perform pg_temp.moi(18); perform pg_temp.vrai((pg_temp.t('accueil')->>'plein')::integer=85,'85 % : l’administration est prévenue : '||coalesce(pg_temp.t('accueil')->>'plein','rien'));
 -- Une seule connexion ne peut pas, à elle seule, faire attendre les photos de tout le monde.
 perform pg_temp.moi(null); update turath_private.garde_plafonds set un=43000000 where quoi='tawfeex-photos'; perform pg_temp.moi(0); perform pg_temp.t('fil','{"recu":9000000}'); perform pg_temp.moi(null);
 perform pg_temp.vrai((select n=42600000 from turath_private.garde_totaux where quoi='tawfeex-photos'),'au-delà de sa part, une connexion ne compte plus');
 perform pg_temp.moi(null); update turath_private.garde_totaux set jour=jour-30 where quoi='tawfeex-photos'; perform pg_temp.moi(0); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'doigt','un mois plus tard, elles reviennent');
 -- Une lecture refusée ne compte pas les photos qu'elle annonce : l'appareil les redira.
 perform pg_temp.moi(null); delete from turath_private.garde_totaux; delete from turath_private.garde_connexions; update turath_private.garde_plafonds set garanti=1,tous=1 where quoi='tawfeex-lu'; perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('fil','{"recu":5000000}')='{"e":"busy"}'::jsonb,'refusée'); perform pg_temp.moi(null);
 perform pg_temp.vrai(not exists(select from turath_private.garde_totaux where quoi='tawfeex-photos'),'rien de compté'); update turath_private.garde_plafonds set garanti=6000000,tous=3000000000 where quoi='tawfeex-lu'; perform pg_temp.moi(0); perform pg_temp.t('fil','{"recu":5000000}'); perform pg_temp.moi(null); perform pg_temp.vrai((select n=5000000 from turath_private.garde_totaux where quoi='tawfeex-photos'),'redites, elles comptent une fois');
 -- Les comptes actifs comptent aussi : l'alerte en haut du fil et la page de santé regardent la même chose. Une session refermée compte encore, une vieille session qui sert aussi.
 update auth.users set last_sign_in_at=now()-interval '90 days' where id in (pg_temp.qui(4),pg_temp.qui(5)); if to_regclass('auth.sessions') is not null then execute 'insert into auth.sessions(id,user_id,created_at,refreshed_at) values(gen_random_uuid(),$1,now()-interval ''90 days'',now()-interval ''1 day'')' using pg_temp.qui(5); end if;
 perform pg_temp.vrai(turath_private.tawfeex_actifs()=(select count(*) from auth.users where last_sign_in_at>now()-interval '30 days')+(to_regclass('auth.sessions') is not null)::integer,'les comptes actifs : '||turath_private.tawfeex_actifs());
 update turath_private.tawfeex_reglages set fichiers_vus=now()-interval '3 days',actifs=0; perform pg_temp.moi(9); perform pg_temp.t('accueil'); perform pg_temp.moi(null); perform pg_temp.vrai((select actifs=turath_private.tawfeex_actifs() from turath_private.tawfeex_reglages),'relevés de temps en temps');
 update turath_private.tawfeex_reglages set actifs=45000,fichiers_vus=now(); perform pg_temp.moi(18); perform pg_temp.vrai((pg_temp.t('accueil')->>'plein')::integer=90,'90 % des comptes de la formule : '||coalesce(pg_temp.t('accueil')->>'plein','rien')); perform pg_temp.moi(null); update turath_private.tawfeex_reglages set actifs=20,fichiers_vus=now();
 perform pg_temp.refuse('formule','{"nom":"pro"}','42501'); perform pg_temp.moi(1); perform pg_temp.refuse('formule','{"nom":"pro"}','42501'); perform pg_temp.moi(17,'aal2'); perform pg_temp.refuse('formule','{"nom":"pro"}','42501');
 perform pg_temp.moi(18); perform pg_temp.refuse('formule','{"nom":"pro"}','42501'); perform pg_temp.moi(18,'aal2'); perform pg_temp.refuse('formule','{}','incomplet'); perform pg_temp.refuse('formule','{"nom":"max"}','incomplet'); perform pg_temp.refuse('formule','{"photos":"non"}','incomplet');
 -- À la main, pour tout de suite.
 perform pg_temp.t('formule','{"photos":"doigt"}'); v:=pg_temp.t('sante'); perform pg_temp.vrai(v->>'photos'='doigt' and (v->>'doigt')::boolean and v->>'formule'='gratuite' and (v->>'trafic_max')::bigint=5000000000,'photos au toucher : '||v::text);
 perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('accueil') ? 'doigt','l’équipe l’a demandé'); perform pg_temp.moi(18,'aal2'); perform pg_temp.t('formule','{"photos":"auto"}'); perform pg_temp.moi(0); perform pg_temp.vrai(not pg_temp.t('accueil') ? 'doigt','puis rendu');
 -- Le mois entier : quand les Dollu et les wirds ont presque tout pris, Tawfeex se contente de sa petite part, et leur laisse le reste.
 perform pg_temp.moi(null); insert into turath_private.garde_totaux(quoi,jour,n) values('dollu-lu',(now() at time zone 'utc')::date-3,3700000000),('wirds-lu',(now() at time zone 'utc')::date-9,1200000000) on conflict(quoi,jour) do update set n=excluded.n;
 update turath_private.garde_plafonds set garanti=60000 where quoi='tawfeex-lu'; delete from turath_private.garde_connexions; perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('fil') ? 'posts','une petite part reste'); for i in 1..60 loop v:=pg_temp.t('fil'); exit when v ? 'e'; end loop; perform pg_temp.vrai(v ? 'e','puis Tawfeex attend');
 perform pg_temp.moi(18,'aal2'); v:=pg_temp.t('sante'); perform pg_temp.vrai((v->>'trafic')::bigint between 4900000000 and 5000000000,'tout ce qui est sorti ce mois-ci : '||(v->>'trafic'));
 -- La formule Pro : tout se relève d'un geste, puis tout revient.
 perform pg_temp.t('formule','{"nom":"pro"}'); v:=pg_temp.t('sante'); perform pg_temp.vrai(v->>'formule'='pro' and (v->>'trafic_max')::bigint=250000000000 and (v->>'fichiers_max')::bigint=95000000000,'formule Pro : '||v::text);
 perform pg_temp.moi(0); perform pg_temp.vrai(pg_temp.t('fil') ? 'posts','le fil revient aussitôt'); perform pg_temp.moi(null);
 perform pg_temp.vrai((select bool_and(l.tous>a.tous and l.un>a.un and l.un<l.tous) and count(*)=12 from turath_private.garde_plafonds l join avant a using(quoi)),'toutes les limites sont relevées : '||(select string_agg(l.quoi||' '||a.tous||' '||l.tous,', ') from turath_private.garde_plafonds l join avant a using(quoi) where l.tous<=a.tous));
 perform pg_temp.moi(18,'aal2'); perform pg_temp.t('formule','{"nom":"gratuite"}'); perform pg_temp.moi(null);
 perform pg_temp.vrai((select bool_and(l.tous=case l.quoi when 'tawfeex-lu' then 3000000000 when 'tawfeex-photos' then 5000000000 else a.tous end and l.un=case l.quoi when 'tawfeex-lu' then 150000000 when 'tawfeex-photos' then 2500000000 else a.un end) from turath_private.garde_plafonds l join avant a using(quoi)),'elles reviennent comme avant');
 perform pg_temp.vrai((select fichiers_octets=950000000 and membre_octets=60000000 and trafic_octets=5000000000 and formule='gratuite' and photos='auto' from turath_private.tawfeex_reglages),'les réglages aussi');
 perform pg_temp.vrai((select array_agg(action order by id)='{photos_doigt,photos_auto,plan_pro,plan_gratuite}' from turath_private.market_log where action like 'plan%' or action like 'photos%'),'le journal garde chaque geste');
end $$;
rollback;
select 'PASS Tawfeex : droits, publications, fil, discussions, visiteurs, blocages, recherche, Marché, activité, signalements, fichiers, limites, trafic et formule';
