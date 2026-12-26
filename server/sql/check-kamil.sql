-- Essai de community-kamil.sql avec des lecteurs fictifs, sur une base d'essai (jamais en ligne). Tout est annulé à la fin : rien ne reste.
do $$begin
 if exists(select 1 from pg_roles where rolname='supabase_admin') and current_setting('turath.essai',true) is distinct from 'oui' then
  raise exception 'Ce contrôle est réservé à une base d''essai. Rien n''a été fait.'; end if;
end$$;
begin;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true),set_config('request.headers','{"cf-connecting-ip":"192.0.2.7"}',true);
do $$
declare
 adm text:='essai-organisateur-0000000'; d1 text:='essai-lecteur-000000000001'; d2 text:='essai-lecteur-000000000002';
 s jsonb:='[1,670,1365,2030,2933,3789,4631]'; k jsonb; r jsonb; t jsonb; c text; i int; vus jsonb:='[]'; mot text:='Où en êtes-vous ?';
begin
 k:=public.community_kamil('new',jsonb_build_object('admin',adm,'t','Kamil d''essai','r','h','m','manzil','s',s,'g',2));
 c:=k->>'c';
 if c!~'^[A-HJKMNP-Z2-9]{6}$' or k->'rd'<>'[[1,0,"0000000"]]' then raise exception 'création %',k;end if;
 if public.community_kamil('new',jsonb_build_object('admin',adm,'t','Kamil d''essai','r','h','m','manzil','s',s,'g',2))->>'c'<>c then raise exception 'création renvoyée';end if;
 if public.community_kamil('new',jsonb_build_object('admin',d1,'t','Voir www.exemple.org','r','h','m','manzil','s',s,'g',1))->>'e'<>'bad' then raise exception 'lien dans le titre';end if;
 if public.community_kamil('new',jsonb_build_object('admin',d1,'t','Trou','r','h','m','manzil','s','[2,670]'::jsonb,'g',1))->>'e'<>'bad' then raise exception 'découpage qui ne commence pas au début';end if;
 -- Sept lecteurs reçoivent sept parts différentes ; le second tour s'ouvre avec la dernière.
 for i in 1..7 loop
  r:=public.community_kamil('take',jsonb_build_object('c',c,'dev','essai-foule-00000000000000'||i,'q','1','nom','Lecteur '||i));
  if vus@>jsonb_build_array(r->'part') then raise exception 'part donnée deux fois %',r->'part';end if;
  vus:=vus||jsonb_build_array(r->'part');
 end loop;
 if r->'rd'<>'[[1,0,"1111111"],[2,0,"0000000"]]' then raise exception 'second tour %',r->'rd';end if;
 -- Même appui renvoyé : même part. Part déjà prise : refus.
 t:=public.community_kamil('take',jsonb_build_object('c',c,'dev','essai-foule-000000000000007','q','1'));
 if t->'part'<>r->'part' then raise exception 'appui renvoyé';end if;
 if public.community_kamil('take',jsonb_build_object('c',c,'dev',d2,'n',1,'a',670))->>'e'<>'taken' then raise exception 'part déjà prise';end if;
 -- Relais : le début est lu, la suite redevient libre, un autre la prend et la termine.
 r:=public.community_kamil('take',jsonb_build_object('c',c,'dev',d1,'n',2,'a',1,'q','r'));
 r:=public.community_kamil('back',jsonb_build_object('c',c,'dev',d1,'n',2,'a',1,'at',293));
 if r->'rd'->1<>'[2,[1,294,670,1365,2030,2933,3789,4631],"20000000"]' then raise exception 'relais %',r->'rd'->1;end if;
 r:=public.community_kamil('take',jsonb_build_object('c',c,'dev',d2,'n',2,'a',294));
 -- L'organisateur libère la part ; le lecteur resté hors connexion la termine quand même.
 if public.community_kamil('mark',jsonb_build_object('c',c,'admin',d2,'n',2,'a',294,'st',0))->>'e'<>'admin' then raise exception 'organisateur usurpé';end if;
 perform public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'n',2,'a',294,'st',0));
 r:=public.community_kamil('done',jsonb_build_object('c',c,'dev',d2,'n',2,'a',294,'b',669));
 if r->'rd'->1->>2<>'22000000' then raise exception 'fin hors connexion %',r;end if;
 r:=public.community_kamil('state',jsonb_build_object('c',c,'v',r->'v','l',r->'l'));
 if r-'n'<>jsonb_build_object('v',r->'v','l',r->'l') then raise exception 'réponse trop longue %',r;end if;
 -- Le découpage plus fin ne touche que les parts libres.
 r:=public.community_kamil('cut',jsonb_build_object('c',c,'admin',adm,'s','[100,1000,5000]'::jsonb));
 if r->'rd'->1<>'[2,[1,294,670,1000,1365,2030,2933,3789,4631,5000],"2200000000"]' then raise exception 'découpage %',r->'rd';end if;
 if (r->'who')::text not like '%Lecteur 3%' then raise exception 'prénoms invisibles pour l''organisateur';end if;
 if public.community_kamil('state',jsonb_build_object('c',c,'dev',d1))::text like '%Lecteur%' then raise exception 'prénoms visibles de tous';end if;
 perform public.community_kamil('close',jsonb_build_object('c',c,'admin',adm));
 if public.community_kamil('take',jsonb_build_object('c',c,'dev',d1))->>'e'<>'closed' then raise exception 'pris après la clôture';end if;
 perform set_config('kamil.code',c,true);

 -- Noms : demandés pour prendre une part, vus du seul organisateur.
 k:=public.community_kamil('new',jsonb_build_object('admin',adm||'-2','t','Kamil nommé','r','h','m','manzil','s',s,'g',1,'i',2)); c:=k->>'c'; adm:=adm||'-2';
 if public.community_kamil('new',jsonb_build_object('admin',d1,'t','Kamil','r','h','m','manzil','s',s,'g',1,'i',3))->>'e'<>'bad' then raise exception 'demande inconnue';end if;
 if public.community_kamil('take',jsonb_build_object('c',c,'dev',d1,'q','1'))->>'e'<>'nom' then raise exception 'part prise sans nom';end if;
 r:=public.community_kamil('take',jsonb_build_object('c',c,'dev',d1,'q','1','n',1,'a',1,'nom','  Awa   Ndiaye ','tel','+221 77 123 45 67'));
 if r->>'no'<>'1' or r?'e' then raise exception 'part avec un nom %',r;end if;
 r:=public.community_kamil('take',jsonb_build_object('c',c,'dev',d2,'q','1','n',1,'a',670,'nom','Modou','tel','77'));
 if (r||public.community_kamil('state',jsonb_build_object('c',c)))::text~'Awa|77123' then raise exception 'nom ou numéro visible des autres';end if;
 r:=public.community_kamil('state',jsonb_build_object('c',c,'admin',adm));
 if r?'gens' then raise exception 'numéros envoyés à une application qui ne les demande pas';end if;
 r:=public.community_kamil('state',jsonb_build_object('c',c,'admin',adm,'d',1,'p',0));
 if r#>>'{gens,0,1}'<>'Awa Ndiaye' or r#>>'{gens,0,2}'<>'+221771234567' or r#>>'{gens,1,2}'<>'' or r#>>'{who,0,7}'<>'1' then raise exception 'suivi %',r;end if;
 t:=public.community_kamil('state',jsonb_build_object('c',c,'admin',adm,'d',1,'p',r->'p','v',r->'v','l',r->'l'));
 if t?'gens' or t?'who' or t?'rd' then raise exception 'rien n''a changé, et pourtant %',t;end if;
 -- L'organisateur fait signe à un seul lecteur ; la réponse lui revient.
 if public.community_kamil('call',jsonb_build_object('c',c,'admin',d2,'qui','[1]'::jsonb))->>'e'<>'admin' then raise exception 'appel usurpé';end if;
 if public.community_kamil('call',jsonb_build_object('c',c,'admin',adm,'qui','[1]'::jsonb,'mot','www.exemple.org'))->>'e'<>'bad' then raise exception 'lien dans un appel';end if;
 if public.community_kamil('call',jsonb_build_object('c',c,'admin',adm,'qui','[1,99]'::jsonb,'mot',mot))->>'nb'<>'1' then raise exception 'appel';end if;
 if public.community_kamil('state',jsonb_build_object('c',c,'dev',d1,'v',r->'v','l',r->'l'))#>>'{ap,1}'<>mot or public.community_kamil('state',jsonb_build_object('c',c,'dev',d2))?'ap' then raise exception 'appel reçu';end if;
 if public.community_kamil('reply',jsonb_build_object('c',c,'dev',d1))?'ap' then raise exception 'appel déjà répondu';end if;
 t:=public.community_kamil('state',jsonb_build_object('c',c,'admin',adm,'d',1,'p',r->'p','v',r->'v','l',r->'l'));
 if jsonb_array_length(t->'gens')<>1 or t#>>'{gens,0,6}'<>'1' then raise exception 'réponse %',t;end if;
 -- Confier la part d'un lecteur à un autre, seulement si elle n'a pas changé de mains entre-temps.
 if public.community_kamil('give',jsonb_build_object('c',c,'admin',adm,'n',1,'a',1,'no',2,'de',2))->>'e'<>'taken' then raise exception 'part retirée à un autre';end if;
 r:=public.community_kamil('give',jsonb_build_object('c',c,'admin',adm,'n',1,'a',1,'no',2,'de',1));
 if r?'e' or jsonb_array_length(public.community_kamil('state',jsonb_build_object('c',c,'dev',d2))->'me')<>2 then raise exception 'part confiée %',r;end if;
 r:=public.community_kamil('edit',jsonb_build_object('c',c,'admin',adm,'du',29000000,'i',1));
 if r->>'du'<>'29000000' or public.community_kamil('state',jsonb_build_object('c',c,'admin',adm,'p',0))::text~'77123' then raise exception 'numéros gardés sans raison';end if;
 perform public.community_kamil('close',jsonb_build_object('c',c,'admin',adm));
 perform set_config('kamil.code2',c,true);
 -- Accord de l'organisateur : la part demandée attend, retenue pour un seul lecteur.
 k:=public.community_kamil('new',jsonb_build_object('admin',adm||'-3','t','Kamil validé','r','h','m','manzil','s',s,'g',1,'i',1,'av',2)); c:=k->>'c'; adm:=adm||'-3';
 if public.community_kamil('new',jsonb_build_object('admin',d1,'t','Kamil','r','h','m','manzil','s',s,'g',1,'av',3))->>'e'<>'bad' then raise exception 'accord inconnu';end if;
 r:=public.community_kamil('take',jsonb_build_object('c',c,'dev',d1,'q','1','n',1,'a',1,'nom','Awa'));
 if r?'part' or r->'dem'<>'[1,1,669]' or r#>>'{me,0,3}'<>'3' or r->>'av'<>'2' then raise exception 'demande %',r;end if;
 if public.community_kamil('take',jsonb_build_object('c',c,'dev',d2,'q','1','n',1,'a',1,'nom','Modou'))->>'e'<>'taken' then raise exception 'part demandée deux fois';end if;
 if public.community_kamil('done',jsonb_build_object('c',c,'dev',d1,'n',1,'a',1,'b',669))->>'e'<>'lost' then raise exception 'part terminée sans accord';end if;
 if public.community_kamil('mark',jsonb_build_object('c',c,'admin',d1,'lot','[[1,1,3,1]]'::jsonb,'st',1))->>'e'<>'admin' then raise exception 'accord usurpé';end if;
 r:=public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'lot','[[1,1,3,1]]'::jsonb,'st',1));
 if r->>'nb'<>'1' or r#>>'{rd,0,2}'<>'1000000' then raise exception 'accord %',r;end if;
 -- Refus : la part redevient libre, un mot l'explique à ce seul lecteur ; une réponse tardive ne vaut pas pour un autre.
 perform public.community_kamil('take',jsonb_build_object('c',c,'dev',d2,'q','2','n',1,'a',670,'nom','Modou'));
 if public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'lot','[[1,670,3,1]]'::jsonb,'st',1))->>'nb'<>'0' then raise exception 'accord donné à un autre';end if;
 perform public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'lot','[[1,670,3,2]]'::jsonb,'st',0,'mot','Prenez plutôt la partie 5.'));
 r:=public.community_kamil('state',jsonb_build_object('c',c,'dev',d2));
 if r#>>'{ap,1}'<>'Prenez plutôt la partie 5.' or r->'me'<>'[]' or r#>>'{rd,0,2}'<>'1000000' then raise exception 'refus %',r;end if;
 if public.community_kamil('state',jsonb_build_object('c',c,'dev',d1))?'ap' then raise exception 'mot reçu par un autre';end if;
 -- Marquer plusieurs parts d'un coup ; ce qui a changé entre-temps reste tel quel.
 r:=public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'lot','[[1,1,0],[1,670,0],[1,1365,0]]'::jsonb,'st',2,'nom','Daara de Kaolack'));
 if r->>'nb'<>'2' or r#>>'{rd,0,2}'<>'1220000' then raise exception 'parts marquées %',r;end if;
 if public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'lot','[]'::jsonb,'st',2))->>'e'<>'bad' or public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'lot','[[1]]'::jsonb,'st',2))->>'e'<>'bad' then raise exception 'lot vide ou incomplet';end if;
 -- Application déjà installée : une seule part à la fois, avec son numéro de version « p ».
 if public.community_kamil('mark',jsonb_build_object('c',c,'admin',adm,'n',1,'a',2030,'st',2,'p',4))#>>'{rd,0,2}'<>'1222000' then raise exception 'ancienne application';end if;
 -- L'organisateur cesse de valider : les demandes en attente sont acceptées.
 perform public.community_kamil('take',jsonb_build_object('c',c,'dev',d2,'q','3','n',1,'a',2933,'nom','Modou'));
 if public.community_kamil('edit',jsonb_build_object('c',c,'admin',adm,'av',1))#>>'{rd,0,2}'<>'1222100' then raise exception 'demandes restées en attente';end if;
 perform public.community_kamil('close',jsonb_build_object('c',c,'admin',adm));
 perform set_config('kamil.code3',c,true);
 begin perform 1 from turath_private.kamils;raise exception 'tables lisibles';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if exists(select 1 from turath_private.kamil_parts p join turath_private.kamils k on k.id=p.kamil where k.code in(current_setting('kamil.code'),current_setting('kamil.code2'),current_setting('kamil.code3')) and (p.holder is not null or p.name<>'' or p.past<>'{}'))
  or exists(select 1 from turath_private.kamil_devices d join turath_private.kamils k on k.id=d.kamil where k.code in(current_setting('kamil.code'),current_setting('kamil.code2'),current_setting('kamil.code3'))) then raise exception 'traces après la clôture';end if;
end$$;
-- Les limites d'usage (community-garde.sql) : un refus dit « busy », ne gêne pas la connexion voisine, et n'interrompt pas ceux qui lisent déjà.
do $$
declare
 adm text:='essai-limites-00000000000'; d text:='essai-lecteur-limite-00000'; s jsonb:='[1,670,1365,2030,2933,3789,4631]'; c text; r jsonb; v_id uuid; v bigint;
begin
 delete from turath_private.garde_connexions; delete from turath_private.garde_totaux;
 update turath_private.garde_plafonds set un=2 where quoi='kamil-new';
 for i in 1..3 loop
  r:=public.community_kamil('new',jsonb_build_object('admin',adm||i,'t','Kamil limité','r','h','m','manzil','s',s,'g',0));
  if (case when i<3 then not r?'c' else r<>'{"e":"busy"}' end) then raise exception 'création % : %',i,r;end if;
  c:=coalesce(r->>'c',c);
 end loop;
 if public.community_kamil('new',jsonb_build_object('admin',adm||2,'t','Kamil limité','r','h','m','manzil','s',s,'g',0))->>'c'<>c then raise exception 'création renvoyée après la limite';end if;
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.8"}',true);
 if not public.community_kamil('new',jsonb_build_object('admin',adm||3,'t','Kamil voisin','r','h','m','manzil','s',s,'g',0))?'c' then raise exception 'la connexion voisine est bloquée';end if;
 -- Plus de place pour de nouvelles parts : les sept premières se prennent, le tour suivant attend, il s'ouvre dès que la place revient.
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.9"}',true);
 update turath_private.garde_plafonds set un=6 where quoi='kamil-parts';
 for i in 1..7 loop
  r:=public.community_kamil('take',jsonb_build_object('c',c,'dev',d||i));
  if not r?'part' then raise exception 'part % : %',i,r;end if;
 end loop;
 if r->'rd'<>'[[1,0,"1111111"]]' or public.community_kamil('take',jsonb_build_object('c',c,'dev',d||8))->>'e'<>'none' then raise exception 'tour ouvert malgré la limite';end if;
 update turath_private.garde_plafonds set un=7 where quoi='kamil-parts';
 r:=public.community_kamil('take',jsonb_build_object('c',c,'dev',d||8));
 if r#>>'{part,0}'<>'2' then raise exception 'tour resté fermé %',r;end if;
 -- Relais et découpage : refusés faute de place. Rendre une part entière reste toujours possible.
 if public.community_kamil('back',jsonb_build_object('c',c,'dev',d||8,'n',2,'a',(r#>>'{part,1}')::int,'at',(r#>>'{part,1}')::int))->>'e'<>'busy'
  or public.community_kamil('cut',jsonb_build_object('c',c,'admin',adm||2,'s','[100,700,1400,2100,3000,3800,4700]'::jsonb))->>'e'<>'busy'
  or public.community_kamil('back',jsonb_build_object('c',c,'dev',d||8,'n',2,'a',(r#>>'{part,1}')::int))?'e' then raise exception 'relais ou découpage';end if;
 -- Un appareil de trop lit quand même, sans être compté présent ; un lecteur de plus est refusé, un lecteur déjà inscrit continue.
 update turath_private.garde_plafonds set un=1 where quoi in('appareils','lignes');
 delete from turath_private.garde_connexions where quoi='lignes';
 v:=(public.community_kamil('state',jsonb_build_object('c',c,'dev',d||8))->>'n')::int;
 if public.community_kamil('state',jsonb_build_object('c',c,'dev','essai-passant-0000000000001'))->>'n'<>(v+1)::text or public.community_kamil('state',jsonb_build_object('c',c,'dev','essai-passant-0000000000002'))->>'n'<>(v+1)::text
  or public.community_kamil('state',jsonb_build_object('c',c,'dev','essai-passant-0000000000002'))->>'c'<>c then raise exception 'appareils présents';end if;
 if not public.community_kamil('take',jsonb_build_object('c',c,'dev','essai-nouveau-0000000000001'))?'part' or public.community_kamil('take',jsonb_build_object('c',c,'dev','essai-nouveau-0000000000002'))->>'e'<>'busy'
  or not public.community_kamil('take',jsonb_build_object('c',c,'dev',d||1))?'part' then raise exception 'lecteurs inscrits';end if;
 -- La longue liste de l'organisateur compte son poids ; ce que voit un lecteur part toujours.
 select k.id into v_id from turath_private.kamils k where k.code=c;
 insert into turath_private.kamil_parts(kamil,round,a,b,state,name,taken) select v_id,2,10000+i,10000+i,1,'Lecteur '||i,now() from generate_series(1,600) i;
 update turath_private.garde_plafonds set un=200000 where quoi='etats-lu';
 r:=public.community_kamil('state',jsonb_build_object('c',c,'admin',adm||2));
 select g.n into v from turath_private.garde_connexions g where g.quoi='etats-lu';
 if r?'e' or v is distinct from octet_length(r::text)::bigint or v<20000 then raise exception 'poids d''une longue réponse % %',v,left(r::text,80);end if;
 update turath_private.garde_plafonds set un=v+10 where quoi='etats-lu';
 if public.community_kamil('state',jsonb_build_object('c',c,'admin',adm||2))->>'e'<>'busy' or public.community_kamil('state',jsonb_build_object('c',c,'dev',d||1))->>'c'<>c then raise exception 'longue réponse après la limite';end if;
end$$;
rollback;
select 'PASS community-kamil' as result;
