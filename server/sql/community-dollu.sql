-- TURÂTH 0.9 · Dollu : un recueil partagé dont les lecteurs suivent les pages, et la répartition des qaṣâ'id d'un cercle.
-- À exécuter dans Supabase › SQL Editor, après community-garde.sql. Se relance sans rien perdre : c'est aussi la mise à jour.
-- Sans compte : le code de 6 signes porté par le lien ou le QR suffit pour lire et pour prendre une part.
-- Secret de l'organisateur et jetons d'appareil : seule leur empreinte SHA-256 est conservée.
-- Chaque changement verrouille la ligne de la salle : la même récitation n'est jamais donnée deux fois.
-- Les pages partagées sont provisoires : tout s'efface après 14 jours sans activité, ou dès que l'organisateur ferme la salle.
-- Les noms ne sont rendus qu'à l'organisateur. Mêmes règles que server/android/dollu/coeur.js. Annulation : community-dollu-revert.sql.
begin;
do $$begin
 if to_regprocedure('turath_private.garde_rend(jsonb,text)') is null then raise exception 'Exécuter d''abord community-garde.sql. Rien n''a été modifié.'; end if;
end$$;
create table if not exists turath_private.dollu_rooms(
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code~'^[A-HJKMNP-Z2-9]{6}$'),
 admin bytea not null unique,
 kind text not null check(kind in('d','q')),
 title text not null check(char_length(title) between 2 and 60),
 follow boolean not null default false,
 page integer not null default 1 check(page>=1),
 version integer not null default 1,
 last_no integer not null default 0,
 bytes bigint not null default 0,
 created timestamptz not null default now(),
 touched timestamptz not null default now()
);
create index if not exists dollu_rooms_touched on turath_private.dollu_rooms(touched);
create table if not exists turath_private.dollu_items(
 room uuid not null references turath_private.dollu_rooms(id) on delete cascade,
 id text not null check(id~'^[a-z0-9]{6,24}$'),
 ord integer not null,
 title text not null check(char_length(title) between 1 and 80),
 pages integer not null check(pages between 0 and 400),
 goal integer not null check(goal between 0 and 99),
 primary key(room,id)
);
-- Une page : une image (i, JPEG ou WebP) ou un texte (x, tableau JSON de lignes).
create table if not exists turath_private.dollu_pages(
 room uuid not null,
 item text not null,
 n integer not null check(n between 1 and 400),
 kind text not null check(kind in('i','x')),
 body bytea not null,
 primary key(room,item,n),
 foreign key(room,item) references turath_private.dollu_items(room,id) on delete cascade
);
-- Une part : x récitations prises par un appareil, dont d terminées. Un appareil n'a qu'une part par qaṣîda.
create table if not exists turath_private.dollu_parts(
 room uuid not null,
 cl integer not null,
 item text not null,
 dev bytea not null,
 name text not null default '' check(char_length(name)<=32),
 x integer not null check(x between 1 and 99),
 d integer not null default 0 check(d>=0),
 created timestamptz not null default now(),
 primary key(room,cl),
 unique(room,item,dev),
 check(d<=x),
 foreign key(room,item) references turath_private.dollu_items(room,id) on delete cascade
);
create table if not exists turath_private.dollu_devices(
 room uuid not null references turath_private.dollu_rooms(id) on delete cascade,
 dev bytea not null,
 seen timestamptz not null default now(),
 primary key(room,dev)
);
-- Les limites d'usage sont dans community-garde.sql. Les compteurs des versions précédentes s'en vont, avec leurs empreintes.
drop function if exists turath_private.dollu_origin();
drop table if exists turath_private.dollu_limits,turath_private.dollu_salt;
alter table turath_private.dollu_rooms enable row level security;
alter table turath_private.dollu_items enable row level security;
alter table turath_private.dollu_pages enable row level security;
alter table turath_private.dollu_parts enable row level security;
alter table turath_private.dollu_devices enable row level security;
revoke all on turath_private.dollu_rooms,turath_private.dollu_items,turath_private.dollu_pages,turath_private.dollu_parts,
 turath_private.dollu_devices from public,anon,authenticated;

create or replace function turath_private.dollu_int(p jsonb,p_key text) returns integer language sql immutable set search_path='' as $$
 select case when jsonb_typeof(p->p_key)='number' and (p->>p_key)~'^-?[0-9]{1,9}$' then (p->>p_key)::integer end
$$;
create or replace function turath_private.dollu_text(p text,p_max integer) returns text language sql immutable set search_path='' as $$
 select left(btrim(regexp_replace(regexp_replace(coalesce(p,''),'[\u0001-\u001f\u007f\u202a-\u202e\u2066-\u2069]',' ','g'),'\s+',' ','g')),p_max)
$$;
create or replace function turath_private.dollu_token(p jsonb,p_key text) returns bytea language sql immutable set search_path='' as $$
 select case when (p->>p_key)~'^[A-Za-z0-9_-]{22,64}$' then sha256(convert_to(p->>p_key,'UTF8')) end
$$;
create or replace function turath_private.dollu_link(p text) returns boolean language sql immutable set search_path='' as $$
 select p~*'https?:|www\.|\.[a-z]{2,}/'
$$;
-- La liste des textes d'une salle : repères uniques, titres sans lien, pages et objectifs dans leurs bornes.
create or replace function turath_private.dollu_items_ok(p jsonb,p_kind text) returns boolean language plpgsql immutable set search_path='' as $$
declare e jsonb; v_n integer; v_g integer; v_sum integer:=0; v_ids text[]:='{}';
begin
 if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) not between 1 and 40 then return false; end if;
 for e in select * from jsonb_array_elements(p) loop
  if jsonb_typeof(e)<>'object' then return false; end if;
  v_n:=turath_private.dollu_int(e,'n'); v_g:=turath_private.dollu_int(e,'g');
  if coalesce(e->>'id','')!~'^[a-z0-9]{6,24}$' or (e->>'id')=any(v_ids) or jsonb_typeof(e->'t') is distinct from 'string'
   or char_length(turath_private.dollu_text(e->>'t',80))<1 or turath_private.dollu_link(turath_private.dollu_text(e->>'t',80))
   or v_n is null or v_n not between 0 and 400 or v_g is null
   or (p_kind='q' and v_g not between 1 and 99) or (p_kind='d' and v_g<>0) then return false; end if;
  v_ids:=v_ids||(e->>'id'); v_sum:=v_sum+v_n;
 end loop;
 return v_sum<=400 and (p_kind='q' or v_sum>0);
end $$;
-- Ce que voit un appareil. « la » : les appareils présents ; « pr » : les pages déjà reçues d'un texte.
create or replace function turath_private.dollu_state(p_id uuid,p_dev bytea,p_chef boolean) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('c',r.code,'t',r.title,'k',r.kind,'v',r.version,'suivre',r.follow::int,'page',r.page,'chef',p_chef::int,
  'la',(select count(*) from turath_private.dollu_devices d where d.room=r.id and d.seen>now()-interval '50 seconds'),
  'textes',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'t',i.title,'n',i.pages,'g',i.goal,
     'pr',(select count(*) from turath_private.dollu_pages g where g.room=r.id and g.item=i.id),
     'pris',coalesce((select sum(p.x) from turath_private.dollu_parts p where p.room=r.id and p.item=i.id),0),
     'fait',coalesce((select sum(p.d) from turath_private.dollu_parts p where p.room=r.id and p.item=i.id),0),
     'miens',coalesce((select jsonb_agg(jsonb_build_object('cl',p.cl,'x',p.x,'d',p.d) order by p.cl)
        from turath_private.dollu_parts p where p.room=r.id and p.item=i.id and p.dev=p_dev),'[]'::jsonb))
    ||case when p_chef then jsonb_build_object('tous',coalesce((select jsonb_agg(jsonb_build_object('cl',p.cl,'nom',p.name,'x',p.x,'d',p.d) order by p.cl)
        from turath_private.dollu_parts p where p.room=r.id and p.item=i.id),'[]'::jsonb)) else '{}'::jsonb end
    order by i.ord) from turath_private.dollu_items i where i.room=r.id),'[]'::jsonb))
 from turath_private.dollu_rooms r where r.id=p_id
$$;

create or replace function public.community_dollu(p_action text,p_data jsonb default '{}'::jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r turath_private.dollu_rooms; q turath_private.dollu_parts; it turath_private.dollu_items;
 v_dev bytea:=turath_private.dollu_token(p_data,'dev'); adm bytea:=turath_private.dollu_token(p_data,'admin');
 v_i text:=p_data->>'i'; v_x integer:=turath_private.dollu_int(p_data,'x'); v_n integer:=turath_private.dollu_int(p_data,'n');
 v_j integer; v_m bigint; v_t text; v_u text; v_b bytea; chef boolean;
begin
 if p_action='new' then
  v_t:=turath_private.dollu_text(p_data->>'t',60);
  if adm is null or coalesce(p_data->>'k','') not in('d','q') or char_length(v_t)<2 or turath_private.dollu_link(v_t)
   or not turath_private.dollu_items_ok(p_data->'textes',p_data->>'k') then return '{"e":"bad"}'; end if;
  -- Une création renvoyée après une coupure de réseau retrouve la même salle.
  select * into r from turath_private.dollu_rooms where admin=adm;
  if found then return turath_private.garde_rend(turath_private.dollu_state(r.id,null,true)); end if;
  -- Dix salles oubliées au plus à la fois : même après une longue absence, la demande reste brève.
  delete from turath_private.dollu_rooms where id=any(array(select z.id from turath_private.dollu_rooms z where z.touched<now()-interval '14 days' order by z.touched limit 10 for update skip locked));
  if not turath_private.garde_passe('dollu-new') or not turath_private.garde_passe('lignes',2+jsonb_array_length(p_data->'textes')) then return '{"e":"busy"}'; end if;
  loop
   v_u:=replace(gen_random_uuid()::text,'-','');
   select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',1+('x'||substr(v_u,2*i-1,2))::bit(8)::int%31,1),'' order by i) into v_u from generate_series(1,6) i;
   exit when not exists(select 1 from turath_private.dollu_rooms where code=v_u);
  end loop;
  insert into turath_private.dollu_rooms(code,admin,kind,title) values(v_u,adm,p_data->>'k',v_t) returning * into r;
  insert into turath_private.dollu_items(room,id,ord,title,pages,goal)
   select r.id,e->>'id',o,turath_private.dollu_text(e->>'t',80),(e->>'n')::int,(e->>'g')::int from jsonb_array_elements(p_data->'textes') with ordinality z(e,o);
  return turath_private.dollu_state(r.id,null,true);
 end if;

 if coalesce(p_data->>'c','')!~'^[A-HJKMNP-Z2-9]{6}$' then return '{"e":"bad"}'; end if;
 if p_action in('get','page') then select * into r from turath_private.dollu_rooms where code=p_data->>'c';
 else select * into r from turath_private.dollu_rooms where code=p_data->>'c' for update; end if;
 if not found then return '{"e":"gone"}'; end if;
 chef:=adm is not null and adm=r.admin;

 if p_action='get' then
  -- Une lecture n'attend pas que le disque ait fini d'écrire : elle ne note que des présences.
  perform set_config('synchronous_commit','off',true);
  if v_dev is not null then
   update turath_private.dollu_devices d set seen=now() where d.room=r.id and d.dev=v_dev and d.seen<now()-interval '20 seconds';
   if not found and not exists(select 1 from turath_private.dollu_devices d where d.room=r.id and d.dev=v_dev)
    and (select count(*) from turath_private.dollu_devices d where d.room=r.id)<5000 then
    -- La salle d'abord, la garde ensuite : deux demandes ne s'attendent jamais l'une l'autre. Refusé, l'appareil lit quand même : il n'est pas compté présent.
    perform 1 from turath_private.dollu_rooms where id=r.id for key share;
    if found and turath_private.garde_passe('appareils') then insert into turath_private.dollu_devices(room,dev) values(r.id,v_dev) on conflict do nothing; end if;
   end if;
  end if;
  -- Rien n'a changé : la réponse tient en quelques octets.
  if turath_private.dollu_int(p_data,'v')=r.version then
   return jsonb_build_object('v',r.version,'la',(select count(*) from turath_private.dollu_devices d where d.room=r.id and d.seen>now()-interval '50 seconds'));
  end if;
  return turath_private.garde_rend(turath_private.dollu_state(r.id,v_dev,chef));

 elsif p_action='page' then
  select g.kind,g.body into v_t,v_b from turath_private.dollu_pages g where g.room=r.id and g.item=v_i and g.n=v_n;
  if not found then return '{"e":"attente"}'; end if;
  -- Ce sont les images des pages qui consomment le quota mensuel : chacune compte ses octets, sans attendre le disque.
  perform set_config('synchronous_commit','off',true);
  return turath_private.garde_rend(jsonb_build_object('k',v_t,'b',case v_t when 'i' then translate(encode(v_b,'base64'),E'\n','') else convert_from(v_b,'UTF8') end),'dollu-lu');

 elsif p_action='put' then
  select * into it from turath_private.dollu_items where room=r.id and id=v_i;
  v_t:=p_data->>'b';
  if not chef or not found or v_n is null or v_n not between 1 and it.pages or coalesce(p_data->>'k','') not in('i','x')
   or v_t is null or length(v_t)>680000 then return '{"e":"bad"}'; end if;
  begin
   if p_data->>'k'='i' then
    v_b:=decode(v_t,'base64');
    -- Seules les images JPEG et WebP sont gardées.
    if octet_length(v_b) not between 100 and 500000 or not(substring(v_b from 1 for 3)='\xffd8ff'::bytea
     or (substring(v_b from 1 for 4)='\x52494646'::bytea and substring(v_b from 9 for 4)='\x57454250'::bytea)) then return '{"e":"bad"}'; end if;
   else
    if length(v_t)>24000 or jsonb_typeof(v_t::jsonb)<>'array' or jsonb_array_length(v_t::jsonb) not between 1 and 80
     or exists(select 1 from jsonb_array_elements(v_t::jsonb) e where jsonb_typeof(e)<>'string') then return '{"e":"bad"}'; end if;
    v_b:=convert_to(v_t,'UTF8');
   end if;
  exception when others then return '{"e":"bad"}';
  end;
  -- La même page renvoyée après une coupure de réseau : rien à écrire, rien à compter.
  if exists(select 1 from turath_private.dollu_pages g where g.room=r.id and g.item=v_i and g.n=v_n and g.kind=p_data->>'k' and g.body=v_b) then
   update turath_private.dollu_rooms set touched=now() where id=r.id;
   return jsonb_build_object('ok',1,'o',r.bytes);
  end if;
  select octet_length(g.body) into v_j from turath_private.dollu_pages g where g.room=r.id and g.item=v_i and g.n=v_n;
  if r.bytes+octet_length(v_b)-coalesce(v_j,0)>24000000 then return '{"e":"plein"}'; end if;
  -- Une page remplacée compte en entier : l'ancienne occupe encore la base jusqu'au ménage de PostgreSQL.
  if not turath_private.garde_passe('dollu-ecrit',octet_length(v_b)) then return '{"e":"busy"}'; end if;
  insert into turath_private.dollu_pages(room,item,n,kind,body) values(r.id,v_i,v_n,p_data->>'k',v_b)
   on conflict(room,item,n) do update set kind=excluded.kind,body=excluded.body;
  update turath_private.dollu_rooms set bytes=(select coalesce(sum(octet_length(g.body)),0) from turath_private.dollu_pages g where g.room=r.id),
   version=version+1,touched=now() where id=r.id returning bytes into v_m;
  return jsonb_build_object('ok',1,'o',v_m);

 elsif p_action='turn' then
  v_x:=turath_private.dollu_int(p_data,'page'); v_j:=turath_private.dollu_int(p_data,'suivre');
  if not chef or r.kind<>'d' or (p_data?'page' and (v_x is null or v_x not between 1 and (select sum(i.pages) from turath_private.dollu_items i where i.room=r.id)))
   or (p_data?'suivre' and (v_j is null or v_j not in(0,1))) then return '{"e":"bad"}'; end if;
  update turath_private.dollu_rooms set page=coalesce(v_x,page),follow=coalesce(v_j=1,follow),version=version+1,touched=now() where id=r.id;
  return '{"ok":1}';

 elsif p_action='take' then
  select * into it from turath_private.dollu_items where room=r.id and id=v_i;
  if r.kind<>'q' or not found or v_dev is null or v_x is null or v_x not between 1 and 99 then return '{"e":"bad"}'; end if;
  v_j:=it.goal-coalesce((select sum(p.x) from turath_private.dollu_parts p where p.room=r.id and p.item=v_i),0);
  -- Tout dépassement est refusé d'un bloc, avec ce qui reste vraiment.
  if v_x>v_j then return jsonb_build_object('e','reste','r',v_j,'v',r.version); end if;
  if (select count(*) from turath_private.dollu_parts p where p.room=r.id)>=3000 then return '{"e":"busy"}'; end if;
  v_t:=turath_private.dollu_text(p_data->>'nom',32); if turath_private.dollu_link(v_t) then v_t:=''; end if;
  select * into q from turath_private.dollu_parts where room=r.id and item=v_i and dev=v_dev;
  if found then
   update turath_private.dollu_parts set x=x+v_x,name=case when v_t<>'' then v_t else name end where room=r.id and cl=q.cl;
   v_n:=q.cl;
  else
   if not turath_private.garde_passe('lignes') then return '{"e":"busy"}'; end if;
   v_n:=r.last_no+1;
   insert into turath_private.dollu_parts(room,cl,item,dev,name,x) values(r.id,v_n,v_i,v_dev,v_t,v_x);
  end if;
  update turath_private.dollu_rooms set last_no=greatest(last_no,v_n),version=version+1,touched=now() where id=r.id;
  return jsonb_build_object('ok',1,'cl',v_n);

 elsif p_action in('step','drop') then
  select * into q from turath_private.dollu_parts where room=r.id and cl=turath_private.dollu_int(p_data,'cl');
  if not found or not(chef or (v_dev is not null and q.dev=v_dev)) then return '{"e":"bad"}'; end if;
  if p_action='step' then
   v_j:=turath_private.dollu_int(p_data,'d');
   if v_j is null or v_j not in(1,-1) then return '{"e":"bad"}'; end if;
   if q.d+v_j<0 or q.d+v_j>q.x then return '{"e":"borne"}'; end if;
   update turath_private.dollu_parts set d=d+v_j where room=r.id and cl=q.cl;
  else
   -- Ce qui est récité reste acquis ; le reste redevient libre.
   if q.d=q.x then return '{"e":"fini"}'; end if;
   if q.d>0 then update turath_private.dollu_parts set x=d where room=r.id and cl=q.cl;
   else delete from turath_private.dollu_parts where room=r.id and cl=q.cl; end if;
  end if;
  update turath_private.dollu_rooms set version=version+1,touched=now() where id=r.id;
  return '{"ok":1}';

 elsif p_action='rule' then
  if not chef or r.kind<>'q' then return '{"e":"bad"}'; end if;
  if p_data->>'op'='objectif' then
   v_j:=turath_private.dollu_int(p_data,'g');
   select coalesce(sum(p.x),0) into v_x from turath_private.dollu_parts p where p.room=r.id and p.item=v_i;
   if v_j is null or v_j not between 1 and 99 or not exists(select 1 from turath_private.dollu_items i where i.room=r.id and i.id=v_i) then return '{"e":"bad"}'; end if;
   if v_j<v_x then return jsonb_build_object('e','reste','r',v_x); end if;
   update turath_private.dollu_items set goal=v_j where room=r.id and id=v_i;
  elsif p_data->>'op'='ajout' then
   if jsonb_typeof(p_data->'texte') is distinct from 'object' or not turath_private.dollu_items_ok((select jsonb_agg(jsonb_build_object('id',i.id,'t',i.title,'n',i.pages,'g',i.goal) order by i.ord)
     from turath_private.dollu_items i where i.room=r.id)||jsonb_build_array(p_data->'texte'),'q') then return '{"e":"bad"}'; end if;
   insert into turath_private.dollu_items(room,id,ord,title,pages,goal) select r.id,e->>'id',(select max(i.ord)+1 from turath_private.dollu_items i where i.room=r.id),
    turath_private.dollu_text(e->>'t',80),(e->>'n')::int,(e->>'g')::int from (select p_data->'texte' e) z;
  elsif p_data->>'op'='retrait' then
   select coalesce(sum(p.x),0) into v_x from turath_private.dollu_parts p where p.room=r.id and p.item=v_i;
   if not exists(select 1 from turath_private.dollu_items i where i.room=r.id and i.id=v_i)
    or (select count(*) from turath_private.dollu_items i where i.room=r.id)<2 then return '{"e":"bad"}'; end if;
   if v_x>0 then return jsonb_build_object('e','reste','r',v_x); end if;
   delete from turath_private.dollu_items where room=r.id and id=v_i;
  else return '{"e":"bad"}'; end if;
  update turath_private.dollu_rooms set bytes=(select coalesce(sum(octet_length(g.body)),0) from turath_private.dollu_pages g where g.room=r.id),
   version=version+1,touched=now() where id=r.id;
  return '{"ok":1}';

 elsif p_action='close' then
  if not chef then return '{"e":"bad"}'; end if;
  delete from turath_private.dollu_rooms where id=r.id;
  return '{"ok":1}';
 end if;
 return '{"e":"bad"}';
end $$;

revoke all on function turath_private.dollu_int(jsonb,text),turath_private.dollu_text(text,integer),turath_private.dollu_token(jsonb,text),
 turath_private.dollu_link(text),turath_private.dollu_items_ok(jsonb,text),turath_private.dollu_state(uuid,bytea,boolean) from public,anon,authenticated;
revoke all on function public.community_dollu(text,jsonb) from public,anon,authenticated;
grant execute on function public.community_dollu(text,jsonb) to anon,authenticated;
commit;
