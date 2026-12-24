-- Essai de community-kamil.sql avec des lecteurs fictifs. Tout est annulé à la fin : rien ne reste.
begin;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true),set_config('request.headers','{"cf-connecting-ip":"192.0.2.7"}',true);
do $$
declare
 adm text:='essai-organisateur-0000000'; d1 text:='essai-lecteur-000000000001'; d2 text:='essai-lecteur-000000000002';
 s jsonb:='[1,670,1365,2030,2933,3789,4631]'; k jsonb; r jsonb; t jsonb; c text; i int; vus jsonb:='[]';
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
 begin perform 1 from turath_private.kamils;raise exception 'tables lisibles';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if exists(select 1 from turath_private.kamil_parts p join turath_private.kamils k on k.id=p.kamil where k.code=current_setting('kamil.code') and (p.holder is not null or p.name<>'' or p.past<>'{}'))
  or exists(select 1 from turath_private.kamil_devices d join turath_private.kamils k on k.id=d.kamil where k.code=current_setting('kamil.code')) then raise exception 'traces après la clôture';end if;
end$$;
rollback;
select 'PASS community-kamil' as result;
