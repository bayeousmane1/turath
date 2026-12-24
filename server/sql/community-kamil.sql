-- TURÂTH 0.9 · Khatm Kamil : le Coran partagé entre les lecteurs d'une assemblée.
-- À exécuter une fois dans Supabase › SQL Editor, après community-moderation-search.sql.
-- Sans compte : le code de 6 signes porté par le QR suffit pour participer.
-- Secret de l'organisateur et jetons d'appareil : seule leur empreinte SHA-256 est conservée.
-- Chaque changement verrouille la ligne du Kamil : deux personnes ne reçoivent jamais la même part.
-- Prénoms facultatifs, visibles du seul organisateur, effacés à la clôture ; tout s'efface après 30 jours sans activité.
-- Mêmes règles que server/android/kamil/moteur.js (mode sans Internet). Annulation : community-kamil-revert.sql.
begin;
create table turath_private.kamils(
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code~'^[A-HJKMNP-Z2-9]{6}$'),
 admin bytea not null unique,
 title text not null check(char_length(title) between 2 and 60),
 note text not null default '' check(char_length(note)<=140),
 riwaya text not null check(riwaya in('h','w')),
 mode text not null check(mode in('manzil','juz','hizb','nisf','rub','thumn','sourate','page','carte')),
 starts integer[] not null check(cardinality(starts) between 2 and 1000),
 goal integer not null check(goal between 0 and 1000),
 open boolean not null default true,
 closed boolean not null default false,
 readers integer not null default 0,
 version integer not null default 1,
 layout integer not null default 1,
 begun timestamptz,
 created timestamptz not null default now(),
 touched timestamptz not null default now()
);
create index kamils_touched on turath_private.kamils(touched);
create table turath_private.kamil_rounds(
 kamil uuid not null references turath_private.kamils(id) on delete cascade,
 n integer not null,
 ended timestamptz,
 primary key(kamil,n)
);
-- Une part = les versets a à b d'un tour. 0 libre, 1 en lecture, 2 terminée.
create table turath_private.kamil_parts(
 kamil uuid not null,
 round integer not null,
 a integer not null,
 b integer not null check(b>=a),
 state smallint not null default 0 check(state in(0,1,2)),
 holder bytea,
 name text not null default '' check(char_length(name)<=24),
 request text not null default '',
 taken timestamptz,
 seen timestamptz,
 done timestamptz,
 pos integer not null default 0,
 past bytea[] not null default '{}',
 primary key(kamil,round,a),
 foreign key(kamil,round) references turath_private.kamil_rounds(kamil,n) on delete cascade
);
create index kamil_parts_free on turath_private.kamil_parts(kamil,round,a) where state=0;
create index kamil_parts_holder on turath_private.kamil_parts(kamil,holder) where holder is not null;
create table turath_private.kamil_devices(
 kamil uuid not null references turath_private.kamils(id) on delete cascade,
 device bytea not null,
 seen timestamptz not null default now(),
 primary key(kamil,device)
);
-- Nombre de créations du jour par connexion : empreinte salée, effacée le lendemain.
create table turath_private.kamil_limits(
 day date not null default current_date,
 origin bytea not null,
 n integer not null default 1,
 primary key(day,origin)
);
create table turath_private.kamil_salt(id boolean primary key default true check(id),salt uuid not null default gen_random_uuid());
insert into turath_private.kamil_salt default values;
alter table turath_private.kamils enable row level security;
alter table turath_private.kamil_rounds enable row level security;
alter table turath_private.kamil_parts enable row level security;
alter table turath_private.kamil_devices enable row level security;
alter table turath_private.kamil_limits enable row level security;
alter table turath_private.kamil_salt enable row level security;
revoke all on turath_private.kamils,turath_private.kamil_rounds,turath_private.kamil_parts,turath_private.kamil_devices,
 turath_private.kamil_limits,turath_private.kamil_salt from public,anon,authenticated;

create function turath_private.kamil_int(p jsonb,p_key text) returns integer language sql immutable set search_path='' as $$
 select case when jsonb_typeof(p->p_key)='number' and (p->>p_key)~'^-?[0-9]{1,9}$' then (p->>p_key)::integer end
$$;
create function turath_private.kamil_text(p text,p_max integer) returns text language sql immutable set search_path='' as $$
 select left(btrim(regexp_replace(regexp_replace(coalesce(p,''),'[\u0001-\u001f\u007f\u202a-\u202e\u2066-\u2069]',' ','g'),'\s+',' ','g')),p_max)
$$;
create function turath_private.kamil_token(p jsonb,p_key text) returns bytea language sql immutable set search_path='' as $$
 select case when (p->>p_key)~'^[A-Za-z0-9_-]{22,64}$' then sha256(convert_to(p->>p_key,'UTF8')) end
$$;
create function turath_private.kamil_link(p text) returns boolean language sql immutable set search_path='' as $$
 select p~*'https?:|www\.|\.[a-z]{2,}/'
$$;
create function turath_private.kamil_readers(p_id uuid) returns integer language sql stable set search_path='' as $$
 select (count(distinct holder)+count(distinct lower(name)) filter(where holder is null and name<>''))::integer
 from turath_private.kamil_parts where kamil=p_id and state=2
$$;

-- Ce que l'appareil doit savoir : presque rien si sa version est à jour, sinon l'état du Kamil.
-- « stable » : toutes les lectures voient le même instantané.
create function turath_private.kamil_state(p_id uuid,p jsonb,p_dev bytea,p_chef boolean) returns jsonb
 language plpgsql stable set search_path='' as $$
declare k turath_private.kamils; o jsonb; same boolean; forme boolean; finie boolean;
begin
 select * into k from turath_private.kamils where id=p_id;
 same:=turath_private.kamil_int(p,'v') is not distinct from k.version;
 forme:=turath_private.kamil_int(p,'l') is not distinct from k.layout;
 o:=jsonb_build_object('v',k.version,'l',k.layout,
  'n',(select count(*) from turath_private.kamil_devices d where d.kamil=k.id and d.seen>now()-interval '90 seconds'));
 if not same then
  finie:=not exists(select 1 from turath_private.kamil_rounds r where r.kamil=k.id and r.ended is null);
  o:=o||jsonb_build_object('c',k.code,'t',k.title,'r',k.riwaya,'m',k.mode,'g',k.goal,'o',k.open::int,'z',k.closed::int,'note',k.note,
   'k',(select count(*) from turath_private.kamil_rounds r where r.kamil=k.id and r.ended is not null),
   'el',coalesce(round(extract(epoch from case when finie then (select max(r.ended) from turath_private.kamil_rounds r where r.kamil=k.id) else now() end-k.begun))::int,0),
   'lec',case when k.closed then k.readers when finie then turath_private.kamil_readers(k.id) else 0 end,
   'rd',(select jsonb_agg(jsonb_build_array(t.n,case when forme then null when t.s=k.starts then to_jsonb(0) else to_jsonb(t.s) end,t.e) order by t.n)
     from (select p2.round n,array_agg(p2.a order by p2.a) s,string_agg(p2.state::text,'' order by p2.a) e from turath_private.kamil_parts p2
      where p2.kamil=k.id and p2.round in (select r.n from turath_private.kamil_rounds r where r.kamil=k.id
       and (r.ended is null or finie and r.n=(select max(z.n) from turath_private.kamil_rounds z where z.kamil=k.id))) group by p2.round) t));
  if not forme then o:=o||jsonb_build_object('s',k.starts); end if;
  if p_dev is not null then
   o:=o||jsonb_build_object('me',coalesce((select jsonb_agg(jsonb_build_array(q.round,q.a,q.b,q.state) order by q.round,q.a)
    from turath_private.kamil_parts q where q.kamil=k.id and q.holder=p_dev),'[]'::jsonb));
  end if;
 end if;
 if p_chef and (not same or turath_private.kamil_int(p,'w')=1) then
  o:=o||jsonb_build_object('who',coalesce((select jsonb_agg(jsonb_build_array(q.round,q.a,q.state,q.name,
    round(extract(epoch from now()-q.taken))::int,case when q.holder is null then -1 else round(extract(epoch from now()-coalesce(q.seen,q.taken)))::int end,q.pos) order by q.round,q.a)
   from turath_private.kamil_parts q where q.kamil=k.id and (q.state=1 or q.state=2 and q.name<>'')),'[]'::jsonb));
 end if;
 return o;
end $$;

create function turath_private.kamil_round(p_id uuid,p_n integer) returns void language plpgsql set search_path='' as $$
begin
 insert into turath_private.kamil_rounds(kamil,n) values(p_id,p_n);
 insert into turath_private.kamil_parts(kamil,round,a,b)
  select k.id,p_n,s.a,coalesce(lead(s.a) over(order by s.a)-1,case k.riwaya when 'h' then 6236 else 6214 end)
  from turath_private.kamils k,unnest(k.starts) s(a) where k.id=p_id;
 update turath_private.kamils set layout=layout+1 where id=p_id;
end $$;
-- Un nouveau tour s'ouvre dès que la dernière part libre est prise, si l'objectif le permet.
create function turath_private.kamil_next(p_id uuid) returns void language plpgsql set search_path='' as $$
declare k turath_private.kamils; v_last integer;
begin
 select * into k from turath_private.kamils where id=p_id;
 if not k.open or exists(select 1 from turath_private.kamil_parts where kamil=p_id and state=0) then return; end if;
 select max(n) into v_last from turath_private.kamil_rounds where kamil=p_id;
 if k.goal<>0 and v_last>=k.goal then return; end if;
 if (select count(*) from turath_private.kamil_parts where kamil=p_id)+cardinality(k.starts)>20000 then return; end if;
 perform turath_private.kamil_round(p_id,v_last+1);
end $$;
create function turath_private.kamil_bump(p_id uuid,p_round integer default null,p_layout boolean default false) returns void
 language plpgsql set search_path='' as $$
begin
 if p_round is not null then
  update turath_private.kamil_rounds r set ended=case when exists(select 1 from turath_private.kamil_parts p where p.kamil=p_id and p.round=p_round and p.state<>2)
   then null else coalesce(r.ended,now()) end where r.kamil=p_id and r.n=p_round;
 end if;
 update turath_private.kamils set version=version+1,layout=layout+p_layout::int,touched=now() where id=p_id;
end $$;

create function public.community_kamil(p_action text,p_data jsonb default '{}'::jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k turath_private.kamils; x turath_private.kamil_parts;
 dev bytea:=turath_private.kamil_token(p_data,'dev'); adm bytea:=turath_private.kamil_token(p_data,'admin');
 v_n integer:=turath_private.kamil_int(p_data,'n'); v_a integer:=turath_private.kamil_int(p_data,'a'); v_b integer:=turath_private.kamil_int(p_data,'b');
 v_i integer; v_j integer; v_m integer; v_s integer[]; v_t text; v_u text; v_total integer;
begin
 if p_action='new' then
  v_t:=turath_private.kamil_text(p_data->>'t',60); v_i:=turath_private.kamil_int(p_data,'g');
  v_total:=case p_data->>'r' when 'h' then 6236 when 'w' then 6214 end;
  if adm is null or v_total is null or v_i is null or v_i not between 0 and 1000 or char_length(v_t)<2 or turath_private.kamil_link(v_t)
   or coalesce(p_data->>'m','') not in('manzil','juz','hizb','nisf','rub','thumn','sourate','page','carte')
   or jsonb_typeof(p_data->'s') is distinct from 'array' then return '{"e":"bad"}'; end if;
  if jsonb_array_length(p_data->'s') not between 2 and 1000
   or exists(select 1 from jsonb_array_elements(p_data->'s') e where jsonb_typeof(e)<>'number' or e::text!~'^[0-9]{1,4}$') then return '{"e":"bad"}'; end if;
  select array_agg(e::text::int order by o) into v_s from jsonb_array_elements(p_data->'s') with ordinality z(e,o);
  if v_s[1]<>1 or v_s[cardinality(v_s)]>v_total or exists(select 1 from generate_subscripts(v_s,1) i where i>1 and v_s[i]<=v_s[i-1]) then return '{"e":"bad"}'; end if;
  -- Une création renvoyée après une coupure de réseau retrouve le même Kamil.
  select * into k from turath_private.kamils where admin=adm;
  if found then return turath_private.kamil_state(k.id,'{}',null,true); end if;
  delete from turath_private.kamils where touched<now()-interval '30 days';
  delete from turath_private.kamil_limits where day<current_date;
  insert into turath_private.kamil_limits(origin) select sha256(convert_to(s.salt::text||current_date::text||coalesce(
    nullif(current_setting('request.headers',true),'')::jsonb->>'cf-connecting-ip',
    split_part(nullif(current_setting('request.headers',true),'')::jsonb->>'x-forwarded-for',',',1),''),'UTF8')) from turath_private.kamil_salt s
   on conflict(day,origin) do update set n=kamil_limits.n+1 returning n into v_j;
  -- Un opérateur mobile partage souvent une adresse entre des milliers d'abonnés : la limite par connexion reste large.
  -- La dernière limite protège l'espace de la base, commune à toute l'application.
  if v_j>200 or (select sum(l.n) from turath_private.kamil_limits l)>5000
   or pg_stat_get_live_tuples('turath_private.kamil_parts'::regclass)>1000000 then return '{"e":"busy"}'; end if;
  loop
   v_u:=replace(gen_random_uuid()::text,'-','');
   select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',1+('x'||substr(v_u,2*i-1,2))::bit(8)::int%31,1),'' order by i) into v_u from generate_series(1,6) i;
   insert into turath_private.kamils(code,admin,title,riwaya,mode,starts,goal) values(v_u,adm,v_t,p_data->>'r',p_data->>'m',v_s,v_i)
    on conflict do nothing returning * into k;
   exit when found;
  end loop;
  perform turath_private.kamil_round(k.id,1);
  return turath_private.kamil_state(k.id,'{}',null,true);
 end if;

 if p_action='state' then
  select * into k from turath_private.kamils where code=p_data->>'c';
  if not found then return '{"e":"code"}'; end if;
  if dev is not null and not k.closed then
   insert into turath_private.kamil_devices(kamil,device) select k.id,dev
    where exists(select 1 from turath_private.kamil_devices d where d.kamil=k.id and d.device=dev)
     or (select count(*) from turath_private.kamil_devices d where d.kamil=k.id)<20000
    on conflict(kamil,device) do update set seen=now() where kamil_devices.seen<now()-interval '20 seconds';
   v_i:=turath_private.kamil_int(p_data,'pos');
   update turath_private.kamil_parts p set seen=now(),pos=case when v_i between p.a and p.b then v_i else p.pos end
    from (select q.round,q.a from turath_private.kamil_parts q where q.kamil=k.id and q.holder=dev and q.state=1
      and (q.seen<now()-interval '20 seconds' or v_i between q.a and q.b and v_i<>q.pos) for update skip locked) z
    where p.kamil=k.id and p.round=z.round and p.a=z.a;
  end if;
  return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin);
 end if;

 select * into k from turath_private.kamils where code=p_data->>'c' for update;
 if not found then return '{"e":"code"}'; end if;
 if p_action in('give','mark','cut','open','goal','edit','free','close','delete') then
  if adm is distinct from k.admin and not coalesce(turath_private.is_staff(),false) then return '{"e":"admin"}'; end if;
  if p_action='delete' then delete from turath_private.kamils where id=k.id; return '{"gone":1}'; end if;
 elsif dev is null then return '{"e":"bad"}';
 end if;
 if k.closed then return '{"e":"closed"}'; end if;

 if p_action='take' then
  v_t:=turath_private.kamil_text(p_data->>'q',40);
  if v_t<>'' then
   select * into x from turath_private.kamil_parts where kamil=k.id and holder=dev and request=v_t limit 1;
   if found then return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin)||jsonb_build_object('part',jsonb_build_array(x.round,x.a,x.b)); end if;
  end if;
  if not k.open then return '{"e":"paused"}'; end if;
  if (select count(*) from turath_private.kamil_parts where kamil=k.id and holder=dev and state=1)>=10 then return '{"e":"many"}'; end if;
  if v_a is not null then
   select * into x from turath_private.kamil_parts where kamil=k.id and a=v_a and state=0 and (v_n is null or round=v_n) order by round limit 1;
   if not found then return '{"e":"taken"}'; end if;
  else
   select * into x from turath_private.kamil_parts where kamil=k.id and state=0
    and round=(select min(round) from turath_private.kamil_parts where kamil=k.id and state=0) order by random() limit 1;
   if not found then return '{"e":"none"}'; end if;
  end if;
  update turath_private.kamil_parts set state=1,holder=dev,name=turath_private.kamil_text(p_data->>'nom',24),request=v_t,taken=now(),seen=now(),pos=0
   where kamil=k.id and round=x.round and a=x.a;
  update turath_private.kamils set begun=coalesce(begun,now()) where id=k.id;
  perform turath_private.kamil_next(k.id); perform turath_private.kamil_bump(k.id);
  return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin)||jsonb_build_object('part',jsonb_build_array(x.round,x.a,x.b));

 elsif p_action='done' then
  -- Accepte aussi la part lue hors connexion puis libérée entre-temps, même redécoupée.
  select count(*),count(*) filter(where state=2),count(*) filter(where state<>2 and (state=1 and holder=dev or dev=any(past))) into v_i,v_j,v_m
   from turath_private.kamil_parts where kamil=k.id and round=v_n and a>=v_a and b<=v_b;
  if v_i=0 then return '{"e":"bad"}'; end if;
  if v_m>0 then
   update turath_private.kamil_parts set state=2,done=now(),name=case when state=1 and holder=dev then name else '' end,holder=dev
    where kamil=k.id and round=v_n and a>=v_a and b<=v_b and state<>2 and (state=1 and holder=dev or dev=any(past));
   perform turath_private.kamil_bump(k.id,v_n);
  elsif v_j<v_i then return '{"e":"lost"}'; end if;

 elsif p_action='undo' then
  update turath_private.kamil_parts set state=1,done=null,seen=now()
   where kamil=k.id and round=v_n and a>=v_a and b<=v_b and state=2 and holder=dev and done>now()-interval '15 minutes';
  if not found then return '{"e":"lost"}'; end if;
  perform turath_private.kamil_bump(k.id,v_n);

 elsif p_action='back' then
  select * into x from turath_private.kamil_parts where kamil=k.id and round=v_n and a=v_a and state=1 and holder=dev;
  if not found then return '{"e":"lost"}'; end if;
  if coalesce(jsonb_typeof(p_data->'at'),'null')='null' then
   update turath_private.kamil_parts set state=0,holder=null,name='',request='',pos=0,past=past||dev where kamil=k.id and round=v_n and a=v_a;
   perform turath_private.kamil_bump(k.id,v_n);
  else
   v_i:=turath_private.kamil_int(p_data,'at');
   if v_i is null or v_i not between x.a and x.b then return '{"e":"bad"}'; end if;
   update turath_private.kamil_parts set state=2,done=now(),b=v_i where kamil=k.id and round=v_n and a=v_a;
   if v_i<x.b then insert into turath_private.kamil_parts(kamil,round,a,b) values(k.id,v_n,v_i+1,x.b); end if;
   perform turath_private.kamil_bump(k.id,v_n,true);
  end if;

 elsif p_action='name' then
  update turath_private.kamil_parts set name=turath_private.kamil_text(p_data->>'nom',24) where kamil=k.id and holder=dev and state=1;

 elsif p_action='give' then
  update turath_private.kamil_parts set state=1,holder=null,name=turath_private.kamil_text(p_data->>'nom',24),request='',taken=now(),pos=0
   where kamil=k.id and round=v_n and a=v_a and state=0;
  if not found then return '{"e":"taken"}'; end if;
  update turath_private.kamils set begun=coalesce(begun,now()) where id=k.id;
  perform turath_private.kamil_next(k.id); perform turath_private.kamil_bump(k.id);

 elsif p_action='mark' then
  v_i:=turath_private.kamil_int(p_data,'st');
  select * into x from turath_private.kamil_parts where kamil=k.id and round=v_n and a=v_a;
  if not found or v_i is null or v_i not in(0,1,2) then return '{"e":"bad"}'; end if;
  if v_i=0 then
   update turath_private.kamil_parts set state=0,past=case when holder is null then past else past||holder end,holder=null,name='',request='',pos=0,done=null
    where kamil=k.id and round=v_n and a=v_a;
  else
   update turath_private.kamil_parts set taken=case when state=0 then now() else taken end,state=v_i,done=case when v_i=2 then now() end
    where kamil=k.id and round=v_n and a=v_a;
   update turath_private.kamils set begun=coalesce(begun,now()) where id=k.id;
   perform turath_private.kamil_next(k.id);
  end if;
  perform turath_private.kamil_bump(k.id,v_n);

 elsif p_action='cut' then
  if jsonb_typeof(p_data->'s') is distinct from 'array' then return '{"e":"bad"}'; end if;
  if jsonb_array_length(p_data->'s') not between 1 and 1000
   or exists(select 1 from jsonb_array_elements(p_data->'s') e where jsonb_typeof(e)<>'number' or e::text!~'^[0-9]{1,4}$') then return '{"e":"bad"}'; end if;
  select array_agg(distinct e::text::int) into v_s from jsonb_array_elements(p_data->'s') e;
  select count(*) into v_i from turath_private.kamil_parts p,unnest(v_s) y where p.kamil=k.id and p.state=0 and y>p.a and y<=p.b;
  if v_i=0 or v_i+(select count(*) from turath_private.kamil_parts where kamil=k.id)>20000 then return '{"e":"bad"}'; end if;
  insert into turath_private.kamil_parts(kamil,round,a,b,past)
   select k.id,p.round,y,coalesce(lead(y) over(partition by p.round,p.a order by y)-1,p.b),p.past
   from turath_private.kamil_parts p,unnest(v_s) y where p.kamil=k.id and p.state=0 and y>p.a and y<=p.b;
  update turath_private.kamil_parts p set b=z.y-1 from (select q.round,q.a,min(y) y from turath_private.kamil_parts q,unnest(v_s) y
    where q.kamil=k.id and q.state=0 and y>q.a and y<=q.b group by q.round,q.a) z
   where p.kamil=k.id and p.round=z.round and p.a=z.a;
  perform turath_private.kamil_bump(k.id,null,true);

 elsif p_action='open' then
  update turath_private.kamils set open=(turath_private.kamil_int(p_data,'o')=1) is true where id=k.id;
  perform turath_private.kamil_next(k.id); perform turath_private.kamil_bump(k.id);

 elsif p_action='goal' then
  v_i:=turath_private.kamil_int(p_data,'g');
  if v_i is null or v_i not between 0 and 1000 or v_i<>0 and v_i<(select max(n) from turath_private.kamil_rounds where kamil=k.id) then return '{"e":"bad"}'; end if;
  update turath_private.kamils set goal=v_i where id=k.id;
  perform turath_private.kamil_next(k.id); perform turath_private.kamil_bump(k.id);

 elsif p_action='edit' then
  v_t:=case when p_data?'t' then turath_private.kamil_text(p_data->>'t',60) else k.title end;
  v_u:=case when p_data?'note' then turath_private.kamil_text(p_data->>'note',140) else k.note end;
  if char_length(v_t)<2 or turath_private.kamil_link(v_t) or turath_private.kamil_link(v_u) then return '{"e":"bad"}'; end if;
  update turath_private.kamils set title=v_t,note=v_u where id=k.id;
  perform turath_private.kamil_bump(k.id);

 elsif p_action='free' then
  v_i:=turath_private.kamil_int(p_data,'min');
  if v_i is null or v_i<5 then return '{"e":"bad"}'; end if;
  update turath_private.kamil_parts set state=0,past=past||holder,holder=null,name='',request='',pos=0
   where kamil=k.id and state=1 and holder is not null and coalesce(seen,taken)<=now()-make_interval(mins=>v_i);
  get diagnostics v_j=row_count;
  if v_j>0 then perform turath_private.kamil_bump(k.id); end if;
  return turath_private.kamil_state(k.id,p_data,dev,true)||jsonb_build_object('nb',v_j);

 elsif p_action='close' then
  -- Fin : prénoms et empreintes d'appareil sont effacés, seuls les totaux restent.
  update turath_private.kamils set readers=turath_private.kamil_readers(k.id),closed=true,open=false where id=k.id;
  update turath_private.kamil_parts set holder=null,name='',request='',pos=0,past='{}' where kamil=k.id and (holder is not null or name<>'' or past<>'{}');
  delete from turath_private.kamil_devices where kamil=k.id;
  perform turath_private.kamil_bump(k.id);
 else return '{"e":"bad"}';
 end if;
 return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin);
end $$;
revoke all on function turath_private.kamil_int(jsonb,text),turath_private.kamil_text(text,integer),turath_private.kamil_token(jsonb,text),
 turath_private.kamil_link(text),turath_private.kamil_readers(uuid),turath_private.kamil_state(uuid,jsonb,bytea,boolean),
 turath_private.kamil_round(uuid,integer),turath_private.kamil_next(uuid),turath_private.kamil_bump(uuid,integer,boolean) from public,anon,authenticated;
revoke all on function public.community_kamil(text,jsonb) from public,anon,authenticated;
grant execute on function public.community_kamil(text,jsonb) to anon,authenticated;
commit;
