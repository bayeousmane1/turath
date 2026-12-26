-- Contrôles des fiches de séance, sur une base d'essai (jamais en ligne) : psql -v ON_ERROR_STOP=1 -f check-seance.sql. Textes d'essai inventés. Tout est annulé à la fin.
do $$begin
 if exists(select 1 from pg_roles where rolname='supabase_admin') and current_setting('turath.essai',true) is distinct from 'oui' then
  raise exception 'Ce contrôle est réservé à une base d''essai. Rien n''a été fait.'; end if;
end$$;
begin;
do $$
declare
 a text:=repeat('A',24); b text:=repeat('B',24); d1 text:=repeat('1',24); d2 text:=repeat('2',24);
 f jsonb:='{"t":"  Veillée   du jeudi ","g":"Cercle des Jardins","l":"Salle du marché","d":"2026-12-31","h":"21:00","e":[{"id":"ouverture1","t":"Ouverture"},{"id":"kamil00001","t":"Khatm Kamil","k":"k","c":"ABC234"},{"id":"dollu00001","t":"Dollu","k":"d"}]}';
 r jsonb; c text; q text; n integer:=0;
begin
 -- Création : la fiche est rendue propre, avec toutes ses clés ; une création renvoyée deux fois retrouve la même fiche.
 r:=public.community_seance('new',jsonb_build_object('admin',a,'f',f));
 c:=r->>'c'; assert c~'^[A-HJKMNP-Z2-9]{6}$' and (r->>'chef')::int=1 and (r->>'v')::int=1 and r->>'cur'='' and (r->>'vus')::int=0; n:=n+1;
 assert r->'f'->>'t'='Veillée du jeudi' and r->'f'->>'n'='' and (r->'f'->>'j')::int=-1
  and r->'f'->'e'->1='{"id":"kamil00001","t":"Khatm Kamil","h":"","k":"k","c":"ABC234"}'::jsonb and r->'f'->'e'->2->>'c'=''; n:=n+1;
 assert public.community_seance('new',jsonb_build_object('admin',a,'f',f||'{"t":"Autre titre"}'))->>'c'=c; n:=n+1;
 -- Refus : secret trop court, titre trop court, lien, date impossible, date et jour ensemble, étapes mal formées.
 assert public.community_seance('new',jsonb_build_object('admin','court','f',f))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"t":"A"}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"t":42}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"g":"voir https://exemple.fr"}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"l":"plan : site.fr/x"}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"d":"2026-02-30"}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"d":"demain"}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"j":4}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"d":"","j":7}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"d":"","j":1.5}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"h":"24:00"}'))->>'e'='bad'; n:=n+1;
 assert public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"e":[]}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"e":[{"id":"court","t":"A"}]}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"e":[{"id":"etape00001","t":"A"},{"id":"etape00001","t":"B"}]}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"e":[{"id":"etape00001","t":" "}]}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"e":[{"id":"etape00001","t":"A","k":"z"}]}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"e":[{"id":"etape00001","t":"A","c":"ABC234"}]}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||'{"e":[{"id":"etape00001","t":"A","k":"k","c":"abc"}]}'))->>'e'='bad'
  and public.community_seance('new',jsonb_build_object('admin',b,'f',f||jsonb_build_object('e',(select jsonb_agg(jsonb_build_object('id','etape'||lpad(i::text,3,'0'),'t','Étape')) from generate_series(1,25) i))))->>'e'='bad'; n:=n+1;
 assert not exists(select 1 from turath_private.seance_rooms where code<>c); n:=n+1;
 -- Lecture : sans compte, par le code ; le secret et le nombre d'appareils ne sont jamais rendus à un invité.
 assert public.community_seance('get','{"c":"ZZZZZZ"}')->>'e'='gone' and public.community_seance('get','{"c":"abc"}')->>'e'='bad' and public.community_seance('get','{"c":7}')->>'e'='bad'; n:=n+1;
 r:=public.community_seance('get',jsonb_build_object('c',c,'dev',d1));
 assert (r->>'chef')::int=0 and not(r?'vus') and r->'f'->>'t'='Veillée du jeudi' and r::text!~'AAAA'; n:=n+1;
 perform public.community_seance('get',jsonb_build_object('c',c,'dev',d1));
 perform public.community_seance('get',jsonb_build_object('c',c,'dev',d2));
 perform public.community_seance('get',jsonb_build_object('c',c,'dev','court'));
 perform public.community_seance('get',jsonb_build_object('c',c));
 r:=public.community_seance('get',jsonb_build_object('c',c,'admin',a));
 assert (r->>'chef')::int=1 and (r->>'vus')::int=2; n:=n+1;
 -- Rien n'a changé : quelques octets.
 assert public.community_seance('get',jsonb_build_object('c',c,'v',1))='{"v":1}'::jsonb
  and public.community_seance('get',jsonb_build_object('c',c,'v',1,'admin',a))='{"v":1,"vus":2}'::jsonb
  and public.community_seance('get',jsonb_build_object('c',c,'v',0))?'f' and public.community_seance('get',jsonb_build_object('c',c,'v','1'))?'f'; n:=n+1;
 -- L'étape en cours : seul l'organisateur la pose, sur une étape qui existe.
 assert public.community_seance('cur',jsonb_build_object('c',c,'admin',b,'id','kamil00001'))->>'e'='bad'
  and public.community_seance('cur',jsonb_build_object('c',c,'id','kamil00001'))->>'e'='bad'
  and public.community_seance('cur',jsonb_build_object('c',c,'admin',a,'id','inconnue01'))->>'e'='bad'
  and public.community_seance('cur',jsonb_build_object('c',c,'admin',a))->>'e'='bad'
  and public.community_seance('cur',jsonb_build_object('c',c,'admin',a,'id',3))->>'e'='bad'; n:=n+1;
 r:=public.community_seance('cur',jsonb_build_object('c',c,'admin',a,'id','kamil00001'));
 assert r->>'cur'='kamil00001' and (r->>'v')::int=2 and public.community_seance('get',jsonb_build_object('c',c,'v',1))->>'cur'='kamil00001'; n:=n+1;
 -- Modifier : l'étape en cours est gardée si elle existe encore, oubliée sinon ; le code ne change pas.
 r:=public.community_seance('set',jsonb_build_object('c',c,'admin',a,'f',f||'{"t":"Veillée du vendredi","d":"","j":5}'));
 assert r->>'c'=c and r->>'cur'='kamil00001' and (r->>'v')::int=3 and r->'f'->>'t'='Veillée du vendredi' and (r->'f'->>'j')::int=5 and r->'f'->>'d'=''; n:=n+1;
 r:=public.community_seance('set',jsonb_build_object('c',c,'admin',a,'f',f||'{"e":[{"id":"ouverture1","t":"Ouverture"}]}'));
 assert r->>'cur'='' and (r->>'v')::int=4 and jsonb_array_length(r->'f'->'e')=1; n:=n+1;
 assert public.community_seance('set',jsonb_build_object('c',c,'admin',b,'f',f))->>'e'='bad'
  and public.community_seance('set',jsonb_build_object('c',c,'f',f))->>'e'='bad'
  and public.community_seance('set',jsonb_build_object('c',c,'admin',a,'f',f||'{"t":"A"}'))->>'e'='bad'
  and public.community_seance('rien',jsonb_build_object('c',c,'admin',a))->>'e'='bad'
  and (public.community_seance('get',jsonb_build_object('c',c))->>'v')::int=4; n:=n+1;
 assert (public.community_seance('cur',jsonb_build_object('c',c,'admin',a,'id',''))->>'v')::int=5; n:=n+1;
 -- Les tables ne s'ouvrent à personne : tout passe par la fonction.
 assert not has_table_privilege('anon','turath_private.seance_rooms','select') and not has_table_privilege('authenticated','turath_private.seance_devices','select')
  and has_function_privilege('anon','public.community_seance(text,jsonb)','execute') and not has_function_privilege('anon','turath_private.seance_fiche(jsonb)','execute'); n:=n+1;
 -- Une fiche rouverte par son organisateur reste en vie ; oubliée 400 jours, elle s'efface à la création suivante.
 q:=public.community_seance('new',jsonb_build_object('admin',b,'f',f))->>'c';
 update turath_private.seance_rooms set touched=now()-interval '399 days';
 perform public.community_seance('get',jsonb_build_object('c',c,'admin',a));
 update turath_private.seance_rooms set touched=touched-interval '2 days' where code=q;
 perform public.community_seance('new',jsonb_build_object('admin',repeat('C',24),'f',f));
 assert exists(select 1 from turath_private.seance_rooms where code=c) and not exists(select 1 from turath_private.seance_rooms where code=q); n:=n+1;
 -- Fermer : l'organisateur seulement ; la fiche et ses compteurs disparaissent.
 assert public.community_seance('close',jsonb_build_object('c',c,'admin',b))->>'e'='bad' and (public.community_seance('close',jsonb_build_object('c',c,'admin',a))->>'ok')::int=1
  and public.community_seance('get',jsonb_build_object('c',c))->>'e'='gone'; n:=n+1;
 assert not exists(select 1 from turath_private.seance_devices); n:=n+1;
 -- Les limites d'usage (community-garde.sql) : la troisième création est refusée, la voisine passe, une création renvoyée retrouve toujours sa fiche.
 update turath_private.garde_plafonds set un=2 where quoi='seance-new';
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.7"}',true);
 for i in 1..3 loop
  r:=public.community_seance('new',jsonb_build_object('admin',repeat('E',23)||i,'f',f));
  assert case when i<3 then r?'c' else r='{"e":"busy"}' end; c:=coalesce(r->>'c',c);
 end loop; n:=n+1;
 assert public.community_seance('new',jsonb_build_object('admin',repeat('E',23)||2,'f',f))->>'c'=c; n:=n+1;
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.8"}',true);
 assert public.community_seance('new',jsonb_build_object('admin',repeat('E',23)||3,'f',f))?'c'; n:=n+1;
 -- Au-delà de la limite des appareils, on lit quand même : seul le compteur de l'organisateur s'arrête.
 update turath_private.garde_plafonds set un=1 where quoi='appareils';
 assert public.community_seance('get',jsonb_build_object('c',c,'dev',d1))->>'c'=c and public.community_seance('get',jsonb_build_object('c',c,'dev',d2))->>'c'=c
  and public.community_seance('get',jsonb_build_object('c',c,'dev',d1))->>'c'=c;
 assert (public.community_seance('get',jsonb_build_object('c',c,'admin',repeat('E',23)||2))->>'vus')::int=1; n:=n+1;
 raise notice 'PASS check-seance : % contrôles',n;
end $$;
rollback;
