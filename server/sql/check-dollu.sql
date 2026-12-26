-- Contrôles du Dollu partagé, sur une base d'essai (jamais en ligne) : psql -v ON_ERROR_STOP=1 -f check-dollu.sql. Textes d'essai inventés. Tout est annulé à la fin.
do $$begin
 if exists(select 1 from pg_roles where rolname='supabase_admin') and current_setting('turath.essai',true) is distinct from 'oui' then
  raise exception 'Ce contrôle est réservé à une base d''essai. Rien n''a été fait.'; end if;
end$$;
begin;
do $$
declare
 a text:=repeat('A',24); b text:=repeat('B',24); d1 text:=repeat('1',24); d2 text:=repeat('2',24); d3 text:=repeat('3',24);
 r jsonb; c text; q text; n integer:=0; img text:='/9j/4AAQSkZJRgABAQAAAQABAAD/'||repeat('A',400);
 v_n bigint;
begin
 -- Création, refus des listes mal formées, création renvoyée deux fois.
 r:=public.community_dollu('new',jsonb_build_object('admin',a,'k','q','t','Partage du cercle','textes','[{"id":"texteaaa","t":"Premier cahier","n":2,"g":4},{"id":"textebbb","t":"Poème des saisons","n":0,"g":3}]'::jsonb));
 c:=r->>'c'; assert c~'^[A-HJKMNP-Z2-9]{6}$' and (r->>'chef')::int=1 and jsonb_array_length(r->'textes')=2; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin',a,'k','q','t','Autre titre','textes','[{"id":"textezzz","t":"Z","n":0,"g":1}]'::jsonb))->>'c'=c; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin',b,'k','q','t','Cercle','textes','[]'::jsonb))->>'e'='bad'; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin',b,'k','q','t','Cercle','textes','[{"id":"texteaaa","t":"A","n":0,"g":0}]'::jsonb))->>'e'='bad'; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin',b,'k','q','t','Cercle','textes','[{"id":"texteaaa","t":"A","n":0,"g":1},{"id":"texteaaa","t":"B","n":0,"g":1}]'::jsonb))->>'e'='bad'; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin',b,'k','q','t','voir https://exemple.fr','textes','[{"id":"texteaaa","t":"A","n":0,"g":1}]'::jsonb))->>'e'='bad'; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin','court','k','q','t','Cercle','textes','[{"id":"texteaaa","t":"A","n":0,"g":1}]'::jsonb))->>'e'='bad'; n:=n+1;
 assert public.community_dollu('get','{"c":"ZZZZZZ"}')->>'e'='gone' and public.community_dollu('get','{"c":"abc"}')->>'e'='bad'; n:=n+1;
 -- Prises partielles : 2 sur 4, puis 1, puis un dépassement refusé d'un bloc, puis la dernière.
 assert (public.community_dollu('take',jsonb_build_object('c',c,'dev',d1,'i','texteaaa','x',2,'nom','Awa'))->>'cl')::int=1; n:=n+1;
 assert (public.community_dollu('take',jsonb_build_object('c',c,'dev',d2,'i','texteaaa','x',1))->>'ok')::int=1; n:=n+1;
 r:=public.community_dollu('take',jsonb_build_object('c',c,'dev',d3,'i','texteaaa','x',2));
 assert r->>'e'='reste' and (r->>'r')::int=1; n:=n+1;
 assert (public.community_dollu('take',jsonb_build_object('c',c,'dev',d3,'i','texteaaa','x',1))->>'ok')::int=1; n:=n+1;
 r:=public.community_dollu('take',jsonb_build_object('c',c,'dev',repeat('4',24),'i','texteaaa','x',1));
 assert r->>'e'='reste' and (r->>'r')::int=0; n:=n+1;
 assert public.community_dollu('take',jsonb_build_object('c',c,'dev',d1,'i','texteaaa','x',0))->>'e'='bad'
  and public.community_dollu('take',jsonb_build_object('c',c,'dev',d1,'i','texteaaa','x','2'))->>'e'='bad'
  and public.community_dollu('take',jsonb_build_object('c',c,'i','textebbb','x',1))->>'e'='bad'
  and public.community_dollu('take',jsonb_build_object('c',c,'dev',d1,'i','inconnu1','x',1))->>'e'='bad'; n:=n+1;
 -- Chacun voit ses parts ; les noms ne vont qu'à l'organisateur.
 r:=public.community_dollu('get',jsonb_build_object('c',c,'dev',d1));
 assert r->'textes'->0->'miens'='[{"cl":1,"x":2,"d":0}]'::jsonb and not(r->'textes'->0?'tous') and r::text!~'Awa' and (r->>'chef')::int=0; n:=n+1;
 r:=public.community_dollu('get',jsonb_build_object('c',c,'admin',a));
 assert r->'textes'->0->'tous'->0->>'nom'='Awa' and (r->'textes'->0->>'pris')::int=4; n:=n+1;
 assert (public.community_dollu('get',jsonb_build_object('c',c,'dev',d1,'v',(r->>'v')::int))->>'la')::int=1; n:=n+1;
 -- Avancer, corriger, rendre.
 assert public.community_dollu('step',jsonb_build_object('c',c,'dev',d2,'cl',1,'d',1))->>'e'='bad'; n:=n+1;
 assert (public.community_dollu('step',jsonb_build_object('c',c,'dev',d1,'cl',1,'d',1))->>'ok')::int=1
  and public.community_dollu('step',jsonb_build_object('c',c,'dev',d1,'cl',1,'d',2))->>'e'='bad'; n:=n+1;
 assert (public.community_dollu('drop',jsonb_build_object('c',c,'dev',d1,'cl',1))->>'ok')::int=1; n:=n+1;
 assert public.community_dollu('drop',jsonb_build_object('c',c,'dev',d1,'cl',1))->>'e'='fini'
  and public.community_dollu('step',jsonb_build_object('c',c,'dev',d1,'cl',1,'d',1))->>'e'='borne'; n:=n+1;
 assert public.community_dollu('drop',jsonb_build_object('c',c,'dev',d3,'cl',2))->>'e'='bad'
  and (public.community_dollu('drop',jsonb_build_object('c',c,'admin',a,'cl',2))->>'ok')::int=1; n:=n+1;
 r:=public.community_dollu('get',jsonb_build_object('c',c));
 assert (r->'textes'->0->>'pris')::int=2 and (r->'textes'->0->>'fait')::int=1; n:=n+1;
 -- Réglages de l'organisateur.
 assert public.community_dollu('rule',jsonb_build_object('c',c,'admin',a,'op','objectif','i','texteaaa','g',1))->>'e'='reste'
  and (public.community_dollu('rule',jsonb_build_object('c',c,'admin',a,'op','objectif','i','texteaaa','g',2))->>'ok')::int=1
  and public.community_dollu('rule',jsonb_build_object('c',c,'admin',b,'op','objectif','i','texteaaa','g',9))->>'e'='bad'; n:=n+1;
 assert (public.community_dollu('rule',jsonb_build_object('c',c,'admin',a,'op','ajout','texte','{"id":"texteccc","t":"Feuillets","n":1,"g":5}'::jsonb))->>'ok')::int=1
  and public.community_dollu('rule',jsonb_build_object('c',c,'admin',a,'op','ajout','texte','{"id":"texteccc","t":"Doublon","n":1,"g":5}'::jsonb))->>'e'='bad'
  and public.community_dollu('rule',jsonb_build_object('c',c,'admin',a,'op','retrait','i','texteaaa'))->>'e'='reste'; n:=n+1;
 -- Pages : seul l'organisateur en dépose ; images JPEG ou WebP et lignes de texte seulement.
 assert public.community_dollu('put',jsonb_build_object('c',c,'dev',d1,'i','texteaaa','n',1,'k','i','b',img))->>'e'='bad'; n:=n+1;
 assert (public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',img))->>'ok')::int=1; n:=n+1;
 assert public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',3,'k','i','b',img))->>'e'='bad'
  and public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',2,'k','i','b','PHN2Zz4='||repeat('A',400)))->>'e'='bad'
  and public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',2,'k','i','b','pas du base64 !'))->>'e'='bad'
  and public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',2,'k','x','b','{"a":1}'))->>'e'='bad'
  and public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',2,'k','x','b','[1,2]'))->>'e'='bad'; n:=n+1;
 assert (public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',2,'k','x','b','["Le fleuve descend vers la mer","et la mer l’attend"]'))->>'ok')::int=1; n:=n+1;
 assert public.community_dollu('page',jsonb_build_object('c',c,'i','texteaaa','n',1))->>'b'=img
  and (public.community_dollu('page',jsonb_build_object('c',c,'i','texteaaa','n',2))->>'b')::jsonb->>1='et la mer l’attend'
  and public.community_dollu('page',jsonb_build_object('c',c,'i','textebbb','n',1))->>'e'='attente'; n:=n+1;
 r:=public.community_dollu('get',jsonb_build_object('c',c));
 assert (r->'textes'->0->>'pr')::int=2 and (select bytes from turath_private.dollu_rooms where code=c)>300; n:=n+1;
 assert (public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',img))->>'o')::bigint=(select bytes from turath_private.dollu_rooms where code=c); n:=n+1;
 -- Un Dollu partagé : seul le guide tourne la page ; on n'y prend pas de part.
 r:=public.community_dollu('new',jsonb_build_object('admin',b,'k','d','t','Recueil du soir','textes','[{"id":"texteaaa","t":"Premier cahier","n":12,"g":0},{"id":"textebbb","t":"Poème","n":8,"g":0}]'::jsonb));
 q:=r->>'c';
 assert (public.community_dollu('turn',jsonb_build_object('c',q,'admin',b,'page',6,'suivre',1))->>'ok')::int=1
  and public.community_dollu('turn',jsonb_build_object('c',q,'admin',a,'page',7))->>'e'='bad'
  and public.community_dollu('turn',jsonb_build_object('c',q,'admin',b,'page',21))->>'e'='bad'
  and public.community_dollu('take',jsonb_build_object('c',q,'dev',d1,'i','texteaaa','x',1))->>'e'='bad'
  and public.community_dollu('turn',jsonb_build_object('c',c,'admin',a,'page',1))->>'e'='bad'; n:=n+1;
 r:=public.community_dollu('get',jsonb_build_object('c',q,'dev',d2));
 assert (r->>'page')::int=6 and (r->>'suivre')::int=1 and (r->>'la')::int=1; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin',repeat('C',24),'k','d','t','Vide','textes','[{"id":"texteaaa","t":"A","n":0,"g":0}]'::jsonb))->>'e'='bad'; n:=n+1;
 -- Rien n'est lisible sans passer par la fonction ; seule l'empreinte des secrets est gardée.
 assert not has_table_privilege('anon','turath_private.dollu_rooms','select') and not has_table_privilege('authenticated','turath_private.dollu_pages','select')
  and has_function_privilege('anon','public.community_dollu(text,jsonb)','execute') and not has_function_privilege('anon','turath_private.dollu_state(uuid,bytea,boolean)','execute'); n:=n+1;
 assert (select admin from turath_private.dollu_rooms where code=c)=sha256(convert_to(a,'UTF8')) and not exists(select 1 from turath_private.dollu_parts where encode(dev,'escape')~'^1+$'); n:=n+1;
 -- Les salles oubliées s'effacent à la création suivante, avec leurs pages ; la fermeture efface tout de suite.
 update turath_private.dollu_rooms set touched=now()-interval '15 days' where code=c;
 perform public.community_dollu('new',jsonb_build_object('admin',repeat('D',24),'k','q','t','Suivante','textes','[{"id":"texteaaa","t":"A","n":0,"g":1}]'::jsonb));
 assert not exists(select 1 from turath_private.dollu_rooms where code=c) and not exists(select 1 from turath_private.dollu_pages) and not exists(select 1 from turath_private.dollu_parts); n:=n+1;
 assert public.community_dollu('close',jsonb_build_object('c',q,'admin',a))->>'e'='bad' and (public.community_dollu('close',jsonb_build_object('c',q,'admin',b))->>'ok')::int=1
  and public.community_dollu('get',jsonb_build_object('c',q))->>'e'='gone'; n:=n+1;
 -- Les limites d'usage (community-garde.sql). Création : la troisième est refusée, la voisine passe, une création renvoyée retrouve toujours sa salle.
 update turath_private.garde_plafonds set un=2 where quoi='dollu-new';
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.7"}',true);
 for i in 1..3 loop
  r:=public.community_dollu('new',jsonb_build_object('admin',repeat('E',23)||i,'k','q','t','Cercle '||i,'textes','[{"id":"texteaaa","t":"A","n":2,"g":5}]'::jsonb));
  assert case when i<3 then r?'c' else r='{"e":"busy"}' end; c:=coalesce(r->>'c',c);
 end loop; n:=n+1;
 assert public.community_dollu('new',jsonb_build_object('admin',repeat('E',23)||2,'k','q','t','Cercle','textes','[{"id":"texteaaa","t":"A","n":2,"g":5}]'::jsonb))->>'c'=c; n:=n+1;
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.8"}',true);
 assert public.community_dollu('new',jsonb_build_object('admin',repeat('E',23)||3,'k','q','t','Cercle 3','textes','[{"id":"texteaaa","t":"A","n":2,"g":5}]'::jsonb))?'c'; n:=n+1;
 -- Pages envoyées : la même page renvoyée ne coûte rien, une page remplacée compte en entier, un refus laisse l'ancienne en place.
 a:=repeat('E',23)||2; v_n:=octet_length(decode(img,'base64'));
 update turath_private.garde_plafonds set un=3*v_n where quoi='dollu-ecrit';
 perform public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',img));
 assert public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',img))=jsonb_build_object('ok',1,'o',v_n);
 assert (select g.n from turath_private.garde_connexions g where g.quoi='dollu-ecrit')=v_n; n:=n+1;
 b:=overlay(img placing 'B' from 200);
 assert (public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',b))->>'o')::bigint=v_n
  and public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',img))->>'ok'='1'
  and public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',b))='{"e":"busy"}'; n:=n+1;
 -- Pages lues : une image compte ses octets, tels qu'ils partent ; une page de texte part toujours.
 img:=img||repeat('A',20000); update turath_private.garde_plafonds set un=100000 where quoi='dollu-ecrit';
 assert public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',1,'k','i','b',img))->>'ok'='1' and public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',2,'k','x','b','["Un vers"]'))->>'ok'='1';
 r:=public.community_dollu('page',jsonb_build_object('c',c,'i','texteaaa','n',1)); assert r->>'b'=img;
 update turath_private.garde_plafonds set un=2*octet_length(r::text) where quoi='dollu-lu';
 assert public.community_dollu('page',jsonb_build_object('c',c,'i','texteaaa','n',1))=r and public.community_dollu('page',jsonb_build_object('c',c,'i','texteaaa','n',1))='{"e":"busy"}'
  and public.community_dollu('page',jsonb_build_object('c',c,'i','texteaaa','n',2))->>'k'='x'; n:=n+1;
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.9"}',true);
 assert public.community_dollu('page',jsonb_build_object('c',c,'i','texteaaa','n',1))->>'b'=img; n:=n+1;
 -- Le plus grand partage possible, 40 textes aux titres les plus longs et une part dans chacun : un participant n'est ni compté, ni refusé.
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.10"}',true); update turath_private.garde_plafonds set un=1,tous=1 where quoi='etats-lu';
 b:=public.community_dollu('new',jsonb_build_object('admin',repeat('F',24),'k','q','t',repeat('ش',60),'textes',
  (select jsonb_agg(jsonb_build_object('id','t'||lpad(i::text,23,'0'),'t',repeat('ش',80),'n',10,'g',99)) from generate_series(1,40) i)))->>'c';
 for i in 1..40 loop r:=public.community_dollu('take',jsonb_build_object('c',b,'dev',d3,'i','t'||lpad(i::text,23,'0'),'x',90,'nom','Awa')); end loop;
 r:=public.community_dollu('get',jsonb_build_object('c',b,'dev',d3));
 assert r->>'c'=b and octet_length(r::text)>12000 and not exists(select 1 from turath_private.garde_connexions g where g.quoi='etats-lu'); n:=n+1;
 -- Au-delà de la limite des appareils, on lit quand même ; seul le nombre de présents ne monte plus.
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.9"}',true);
 update turath_private.garde_plafonds set un=1 where quoi in('appareils','lignes');
 assert (public.community_dollu('get',jsonb_build_object('c',c,'dev',d1))->>'la')::int=1 and (public.community_dollu('get',jsonb_build_object('c',c,'dev',d2))->>'la')::int=1
  and public.community_dollu('get',jsonb_build_object('c',c,'dev',d2))->>'c'=c; n:=n+1;
 -- Une part nouvelle prend une ligne ; celui qui en a déjà une la complète sans rien prendre de plus.
 assert public.community_dollu('take',jsonb_build_object('c',c,'dev',d1,'i','texteaaa','x',1))->>'ok'='1' and public.community_dollu('take',jsonb_build_object('c',c,'dev',d2,'i','texteaaa','x',1))='{"e":"busy"}'
  and public.community_dollu('take',jsonb_build_object('c',c,'dev',d1,'i','texteaaa','x',1))->>'ok'='1'; n:=n+1;
 -- Une salle pleine le dit toujours de la même façon.
 update turath_private.dollu_rooms set bytes=24000000 where code=c;
 assert public.community_dollu('put',jsonb_build_object('c',c,'admin',a,'i','texteaaa','n',2,'k','i','b',img))='{"e":"plein"}'; n:=n+1;
 raise notice 'PASS check-dollu : % contrôles',n;
end $$;
rollback;
