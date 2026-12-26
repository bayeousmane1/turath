-- TURÂTH 0.9 · Khatm Kamil : le Coran partagé entre les lecteurs d'une assemblée.
-- À exécuter dans Supabase › SQL Editor, après community-garde.sql. Se relance sans rien perdre : c'est aussi la mise à jour.
-- Sans compte : le code de 6 signes porté par le QR suffit pour participer.
-- Secret de l'organisateur et jetons d'appareil : seule leur empreinte SHA-256 est conservée.
-- Chaque changement verrouille la ligne du Kamil : deux personnes ne reçoivent jamais la même part.
-- Noms et téléphones : demandés si l'organisateur le choisit, rendus à lui seul, effacés à la clôture ; tout s'efface après 30 jours sans activité.
-- Mêmes règles que server/android/kamil/moteur.js (mode sans Internet), qui envoie, lui, tous les tours inachevés. Annulation : community-kamil-revert.sql.
begin;
do $$begin
 if to_regprocedure('turath_private.garde_rend(jsonb,text)') is null then raise exception 'Exécuter d''abord community-garde.sql. Rien n''a été modifié.'; end if;
end$$;
create table if not exists turath_private.kamils(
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
create index if not exists kamils_touched on turath_private.kamils(touched);
-- Suivi des lecteurs. ask : nom facultatif (0), demandé (1), demandé avec le téléphone (2). due : heure limite.
-- people : version de la liste des lecteurs. last_no : dernier numéro donné, par ordre d'arrivée.
-- say : prise des parts. 0 libre, 1 l'organisateur est prévenu, 2 il donne son accord avant chaque lecture.
alter table turath_private.kamils
 add column if not exists ask smallint not null default 0 check(ask in(0,1,2)),
 add column if not exists say smallint not null default 0 check(say in(0,1,2)),
 add column if not exists due timestamptz,
 add column if not exists people integer not null default 1,
 add column if not exists last_no integer not null default 0;
create table if not exists turath_private.kamil_rounds(
 kamil uuid not null references turath_private.kamils(id) on delete cascade,
 n integer not null,
 ended timestamptz,
 primary key(kamil,n)
);
-- Une part = les versets a à b d'un tour. 0 libre, 1 en lecture, 2 terminée, 3 demandée : elle attend l'accord de l'organisateur.
create table if not exists turath_private.kamil_parts(
 kamil uuid not null,
 round integer not null,
 a integer not null,
 b integer not null check(b>=a),
 state smallint not null default 0 check(state in(0,1,2,3)),
 holder bytea,
 name text not null default '',
 request text not null default '',
 taken timestamptz,
 seen timestamptz,
 done timestamptz,
 pos integer not null default 0,
 past bytea[] not null default '{}',
 primary key(kamil,round,a),
 foreign key(kamil,round) references turath_private.kamil_rounds(kamil,n) on delete cascade
);
-- name : seulement pour une personne sans téléphone. rev : version du Kamil au dernier changement de cette part.
alter table turath_private.kamil_parts add column if not exists rev integer not null default 0;
alter table turath_private.kamil_parts drop constraint if exists kamil_parts_name_check;
alter table turath_private.kamil_parts add constraint kamil_parts_name_check check(char_length(name)<=32);
alter table turath_private.kamil_parts drop constraint if exists kamil_parts_state_check;
alter table turath_private.kamil_parts add constraint kamil_parts_state_check check(state in(0,1,2,3));
create index if not exists kamil_parts_free on turath_private.kamil_parts(kamil,round,a) where state=0;
create index if not exists kamil_parts_holder on turath_private.kamil_parts(kamil,holder) where holder is not null;
create table if not exists turath_private.kamil_devices(
 kamil uuid not null references turath_private.kamils(id) on delete cascade,
 device bytea not null,
 seen timestamptz not null default now(),
 primary key(kamil,device)
);
-- Un lecteur = un appareil. L'organisateur lui fait signe (called, word) ; il répond : 1 lit encore, 2 rend sa part, 3 a terminé.
alter table turath_private.kamil_devices
 add column if not exists no integer,
 add column if not exists name text not null default '' check(char_length(name)<=32),
 add column if not exists phone text not null default '' check(phone~'^(\+?[0-9]{6,15})?$'),
 add column if not exists came timestamptz not null default now(),
 add column if not exists called timestamptz,
 add column if not exists word text not null default '' check(char_length(word)<=140),
 add column if not exists answer smallint not null default 0 check(answer in(0,1,2,3)),
 add column if not exists answered timestamptz,
 add column if not exists rev integer not null default 0;
create unique index if not exists kamil_devices_no on turath_private.kamil_devices(kamil,no) where no is not null;
-- Les limites d'usage sont dans community-garde.sql. Les compteurs des versions précédentes s'en vont, avec leurs empreintes.
drop table if exists turath_private.kamil_limits,turath_private.kamil_salt;
alter table turath_private.kamils enable row level security;
alter table turath_private.kamil_rounds enable row level security;
alter table turath_private.kamil_parts enable row level security;
alter table turath_private.kamil_devices enable row level security;
revoke all on turath_private.kamils,turath_private.kamil_rounds,turath_private.kamil_parts,turath_private.kamil_devices from public,anon,authenticated;

create or replace function turath_private.kamil_int(p jsonb,p_key text) returns integer language sql immutable set search_path='' as $$
 select case when jsonb_typeof(p->p_key)='number' and (p->>p_key)~'^-?[0-9]{1,9}$' then (p->>p_key)::integer end
$$;
create or replace function turath_private.kamil_text(p text,p_max integer) returns text language sql immutable set search_path='' as $$
 select left(btrim(regexp_replace(regexp_replace(coalesce(p,''),'[\u0001-\u001f\u007f\u202a-\u202e\u2066-\u2069]',' ','g'),'\s+',' ','g')),p_max)
$$;
create or replace function turath_private.kamil_token(p jsonb,p_key text) returns bytea language sql immutable set search_path='' as $$
 select case when (p->>p_key)~'^[A-Za-z0-9_-]{22,64}$' then sha256(convert_to(p->>p_key,'UTF8')) end
$$;
create or replace function turath_private.kamil_link(p text) returns boolean language sql immutable set search_path='' as $$
 select p~*'https?:|www\.|\.[a-z]{2,}/'
$$;
create or replace function turath_private.kamil_phone(p text) returns text language sql immutable set search_path='' as $$
 select case when x~'^\+?[0-9]{6,15}$' then x else '' end from (select regexp_replace(left(coalesce(p,''),40),'[^0-9+]','','g') x) t
$$;
-- Des secondes écoulées plutôt qu'une date : l'heure de chaque téléphone peut être fausse.
create or replace function turath_private.kamil_age(p timestamptz) returns integer language sql stable set search_path='' as $$
 select coalesce(round(extract(epoch from now()-p))::integer,-1)
$$;
create or replace function turath_private.kamil_readers(p_id uuid) returns integer language sql stable set search_path='' as $$
 select (count(distinct holder)+count(distinct lower(name)) filter(where holder is null and name<>''))::integer
 from turath_private.kamil_parts where kamil=p_id and state=2
$$;

-- Ce que l'appareil doit savoir : presque rien si sa version est à jour, sinon l'état du Kamil.
-- « stable » : toutes les lectures voient le même instantané.
create or replace function turath_private.kamil_state(p_id uuid,p jsonb,p_dev bytea,p_chef boolean) returns jsonb
 language plpgsql stable set search_path='' as $$
declare k turath_private.kamils; d turath_private.kamil_devices; o jsonb; same boolean; forme boolean; finie boolean; suite boolean; v_v integer; v_w integer; v_p integer;
begin
 select * into k from turath_private.kamils where id=p_id;
 v_v:=turath_private.kamil_int(p,'v'); same:=v_v is not distinct from k.version;
 forme:=turath_private.kamil_int(p,'l') is not distinct from k.layout;
 o:=jsonb_build_object('v',k.version,'l',k.layout,
  'n',(select count(*) from turath_private.kamil_devices z where z.kamil=k.id and z.seen>now()-interval '90 seconds'));
 if p_dev is not null then
  select * into d from turath_private.kamil_devices z where z.kamil=k.id and z.device=p_dev;
  -- L'organisateur fait signe à ce lecteur, qui n'a pas encore répondu.
  if d.no is not null then o:=o||jsonb_build_object('no',d.no); end if;
  if d.called is not null and d.answer=0 then o:=o||jsonb_build_object('ap',jsonb_build_array(turath_private.kamil_age(d.called),d.word)); end if;
 end if;
 if not same then
  finie:=not exists(select 1 from turath_private.kamil_rounds r where r.kamil=k.id and r.ended is null);
  o:=o||jsonb_build_object('c',k.code,'t',k.title,'r',k.riwaya,'m',k.mode,'g',k.goal,'o',k.open::int,'z',k.closed::int,'note',k.note,
   'i',k.ask,'av',k.say,'du',floor(extract(epoch from k.due)/60)::int,
   'k',(select count(*) from turath_private.kamil_rounds r where r.kamil=k.id and r.ended is not null),
   'el',coalesce(round(extract(epoch from case when finie then (select max(r.ended) from turath_private.kamil_rounds r where r.kamil=k.id) else now() end-k.begun))::int,0),
   'lec',case when k.closed then k.readers when finie then turath_private.kamil_readers(k.id) else 0 end,
   -- Une part abandonnée garde son tour ouvert, et chaque tour ouvert pèse sur chaque réponse. Au-delà de 3 000 parts, un lecteur ne reçoit que ce que
   -- montre son écran : le premier tour inachevé, le premier où il reste une part libre, ceux où il en tient une, et les tours redécoupés. Un tour passé
   -- sous silence a donc toujours le découpage d'origine, que l'appareil retrouve seul quand ce tour revient. L'organisateur reçoit tout.
   'rd',(select jsonb_agg(jsonb_build_array(t.n,case when forme then null when t.s=k.starts then to_jsonb(0) else to_jsonb(t.s) end,t.e) order by t.n)
     from (select y.*,sum(length(y.e)) over() total,min(y.n) over() premier,min(y.n) filter(where strpos(y.e,'0')>0) over() libre
      from (select p2.round n,array_agg(p2.a order by p2.a) s,string_agg(p2.state::text,'' order by p2.a) e,bool_or(p2.holder=p_dev and p2.state in(1,3)) sien
       from turath_private.kamil_parts p2 where p2.kamil=k.id and p2.round in (select r.n from turath_private.kamil_rounds r where r.kamil=k.id
        and (r.ended is null or finie and r.n=(select max(z.n) from turath_private.kamil_rounds z where z.kamil=k.id))) group by p2.round) y) t
     where p_chef or t.total<=3000 or t.n in(t.premier,t.libre) or t.sien or t.s<>k.starts));
  if not forme then o:=o||jsonb_build_object('s',k.starts); end if;
  if p_dev is not null then
   o:=o||jsonb_build_object('me',coalesce((select jsonb_agg(jsonb_build_array(q.round,q.a,q.b,q.state) order by q.round,q.a)
    from turath_private.kamil_parts q where q.kamil=k.id and q.holder=p_dev),'[]'::jsonb));
  end if;
 end if;
 if p_chef then
  -- « d » : l'appareil de l'organisateur garde ses listes et ne demande que ce qui a changé. « w » : 1 rafraîchit les lectures, 2 tous les lecteurs.
  -- Le dernier signe d'une ligne de « who » : 1 si le lecteur a pris la part lui-même.
  v_w:=coalesce(turath_private.kamil_int(p,'w'),0); v_p:=turath_private.kamil_int(p,'p');
  suite:=coalesce(forme and v_v>0 and turath_private.kamil_int(p,'d')=1,false);
  o:=o||jsonb_build_object('p',k.people);
  if not same or v_w>0 then
   o:=o||jsonb_build_object('suite',suite::int,'who',coalesce((select jsonb_agg(case when q.state=0 then jsonb_build_array(q.round,q.a,0) else
     jsonb_build_array(q.round,q.a,q.state,coalesce(nullif(z.name,''),q.name),turath_private.kamil_age(q.taken),
      case when q.holder is null then -1 else turath_private.kamil_age(coalesce(q.seen,q.taken)) end,q.pos,coalesce(z.no,0),(q.request<>'')::int) end order by q.round,q.a)
    from turath_private.kamil_parts q left join turath_private.kamil_devices z on z.kamil=q.kamil and z.device=q.holder
    where q.kamil=k.id and case when suite then not same and q.rev>v_v or v_w>0 and q.state in(1,3) else q.state in(1,3) or q.state=2 and (z.no is not null or q.name<>'') end),'[]'::jsonb));
  end if;
  -- « p » : la version de la liste déjà connue. Sans elle (application plus ancienne), la liste n'est pas envoyée.
  if v_p<>k.people or v_w=2 then
   o:=o||jsonb_build_object('gens',coalesce((select jsonb_agg(jsonb_build_array(z.no,z.name,z.phone,turath_private.kamil_age(z.came),turath_private.kamil_age(z.seen),
     turath_private.kamil_age(z.called),z.answer,turath_private.kamil_age(z.answered)) order by z.no)
    from turath_private.kamil_devices z where z.kamil=k.id and z.no is not null and (v_w=2 or z.rev>v_p)),'[]'::jsonb));
  end if;
 end if;
 return turath_private.garde_rend(o);
end $$;

create or replace function turath_private.kamil_round(p_id uuid,p_n integer) returns void language plpgsql set search_path='' as $$
begin
 insert into turath_private.kamil_rounds(kamil,n) values(p_id,p_n);
 insert into turath_private.kamil_parts(kamil,round,a,b)
  select k.id,p_n,s.a,coalesce(lead(s.a) over(order by s.a)-1,case k.riwaya when 'h' then 6236 else 6214 end)
  from turath_private.kamils k,unnest(k.starts) s(a) where k.id=p_id;
 update turath_private.kamils set layout=layout+1 where id=p_id;
end $$;
-- Un nouveau tour s'ouvre dès que la dernière part libre est prise, si l'objectif le permet. Refusé par la garde, il s'ouvrira à la prochaine prise.
create or replace function turath_private.kamil_next(p_id uuid) returns void language plpgsql set search_path='' as $$
declare k turath_private.kamils; v_last integer;
begin
 select * into k from turath_private.kamils where id=p_id;
 if not k.open or exists(select 1 from turath_private.kamil_parts where kamil=p_id and state=0) then return; end if;
 select max(n) into v_last from turath_private.kamil_rounds where kamil=p_id;
 if k.goal<>0 and v_last>=k.goal then return; end if;
 if (select count(*) from turath_private.kamil_parts where kamil=p_id)+cardinality(k.starts)>20000 then return; end if;
 if not turath_private.garde_passe('kamil-parts',cardinality(k.starts)) then return; end if;
 perform turath_private.kamil_round(p_id,v_last+1);
end $$;
-- p_rounds : les tours où une part vient d'être terminée ou rouverte.
drop function if exists turath_private.kamil_bump(uuid,integer,boolean);
create or replace function turath_private.kamil_bump(p_id uuid,p_rounds integer[] default null,p_layout boolean default false) returns void
 language plpgsql set search_path='' as $$
declare v_layout boolean:=p_layout;
begin
 if p_rounds is not null then
  update turath_private.kamil_rounds r set ended=null where r.kamil=p_id and r.n=any(p_rounds) and r.ended is not null
   and exists(select 1 from turath_private.kamil_parts p where p.kamil=p_id and p.round=r.n and p.state<>2);
  -- Un tour terminé se rouvre : les appareils ne connaissent plus son découpage, il leur est renvoyé.
  v_layout:=v_layout or found;
  update turath_private.kamil_rounds r set ended=now() where r.kamil=p_id and r.n=any(p_rounds) and r.ended is null
   and not exists(select 1 from turath_private.kamil_parts p where p.kamil=p_id and p.round=r.n and p.state<>2);
 end if;
 update turath_private.kamils set version=version+1,layout=layout+v_layout::int,touched=now() where id=p_id;
end $$;
-- Un lecteur se présente : un numéro par ordre d'arrivée, son nom, son téléphone s'il est demandé. Rend l'erreur, ou rien.
create or replace function turath_private.kamil_person(p_id uuid,p_dev bytea,p jsonb) returns text language plpgsql set search_path='' as $$
declare k turath_private.kamils; d turath_private.kamil_devices; v_name text; v_phone text;
begin
 select * into k from turath_private.kamils where id=p_id;
 select * into d from turath_private.kamil_devices where kamil=p_id and device=p_dev;
 v_name:=case when p?'nom' then turath_private.kamil_text(p->>'nom',32) else coalesce(d.name,'') end;
 v_phone:=case when k.ask<2 then '' when p?'tel' then turath_private.kamil_phone(p->>'tel') else coalesce(d.phone,'') end;
 if turath_private.kamil_link(v_name) then v_name:=''; end if;
 if k.ask>0 and char_length(v_name)<2 then return 'nom'; end if;
 if d.no is not null and v_name=d.name and v_phone=d.phone then return null; end if;
 if d.device is null and not turath_private.garde_passe('lignes') then return 'busy'; end if;
 update turath_private.kamils set people=people+1,last_no=last_no+(d.no is null)::int,touched=now() where id=p_id returning * into k;
 insert into turath_private.kamil_devices(kamil,device,no,name,phone,rev) values(p_id,p_dev,k.last_no,v_name,v_phone,k.people)
  on conflict(kamil,device) do update set no=coalesce(kamil_devices.no,excluded.no),name=excluded.name,phone=excluded.phone,rev=excluded.rev;
 return null;
end $$;
-- Réponse à l'organisateur : 1 est donnée par le lecteur ; 2 et 3 se déduisent de sa dernière part, rendue ou terminée.
create or replace function turath_private.kamil_reply(p_id uuid,p_dev bytea,p_r integer) returns void language plpgsql set search_path='' as $$
declare v_rev integer;
begin
 if not exists(select 1 from turath_private.kamil_devices where kamil=p_id and device=p_dev and called is not null and answer<p_r)
  or p_r>1 and exists(select 1 from turath_private.kamil_parts where kamil=p_id and holder=p_dev and state=1) then return; end if;
 update turath_private.kamils set people=people+1,touched=now() where id=p_id returning people into v_rev;
 update turath_private.kamil_devices set answer=p_r,answered=now(),rev=v_rev where kamil=p_id and device=p_dev;
end $$;

create or replace function public.community_kamil(p_action text,p_data jsonb default '{}'::jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k turath_private.kamils; x turath_private.kamil_parts; d turath_private.kamil_devices;
 dev bytea:=turath_private.kamil_token(p_data,'dev'); adm bytea:=turath_private.kamil_token(p_data,'admin');
 v_n integer:=turath_private.kamil_int(p_data,'n'); v_a integer:=turath_private.kamil_int(p_data,'a'); v_b integer:=turath_private.kamil_int(p_data,'b');
 v_i integer; v_j integer; v_m integer; v_o integer; v_s integer[]; v_t text; v_u text; v_total integer; v_p jsonb; v_d bytea[];
begin
 if p_action='new' then
  v_t:=turath_private.kamil_text(p_data->>'t',60); v_i:=turath_private.kamil_int(p_data,'g');
  v_m:=case when p_data?'i' then turath_private.kamil_int(p_data,'i') else 0 end; v_o:=case when p_data?'av' then turath_private.kamil_int(p_data,'av') else 0 end;
  v_total:=case p_data->>'r' when 'h' then 6236 when 'w' then 6214 end;
  if adm is null or v_total is null or v_i is null or v_i not between 0 and 1000 or v_m is null or v_m not in(0,1,2) or v_o is null or v_o not in(0,1,2) or char_length(v_t)<2 or turath_private.kamil_link(v_t)
   or coalesce(p_data->>'m','') not in('manzil','juz','hizb','nisf','rub','thumn','sourate','page','carte')
   or jsonb_typeof(p_data->'s') is distinct from 'array' then return '{"e":"bad"}'; end if;
  if jsonb_array_length(p_data->'s') not between 2 and 1000
   or exists(select 1 from jsonb_array_elements(p_data->'s') e where jsonb_typeof(e)<>'number' or e::text!~'^[0-9]{1,4}$') then return '{"e":"bad"}'; end if;
  select array_agg(e::text::int order by o) into v_s from jsonb_array_elements(p_data->'s') with ordinality z(e,o);
  if v_s[1]<>1 or v_s[cardinality(v_s)]>v_total or exists(select 1 from generate_subscripts(v_s,1) i where i>1 and v_s[i]<=v_s[i-1]) then return '{"e":"bad"}'; end if;
  -- Une création renvoyée après une coupure de réseau retrouve le même Kamil.
  select * into k from turath_private.kamils where admin=adm;
  if found then return turath_private.kamil_state(k.id,'{}',null,true); end if;
  -- Trois Kamils oubliés au plus à la fois : même après une longue absence, la demande reste brève.
  delete from turath_private.kamils where id=any(array(select z.id from turath_private.kamils z where z.touched<now()-interval '30 days' order by z.touched limit 3 for update skip locked));
  -- Un Kamil compte quatre parts de plus que les siennes : sa propre ligne et ses index.
  if not turath_private.garde_passe('kamil-new') or not turath_private.garde_passe('kamil-parts',cardinality(v_s)+4) then return '{"e":"busy"}'; end if;
  loop
   v_u:=replace(gen_random_uuid()::text,'-','');
   select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',1+('x'||substr(v_u,2*i-1,2))::bit(8)::int%31,1),'' order by i) into v_u from generate_series(1,6) i;
   insert into turath_private.kamils(code,admin,title,riwaya,mode,starts,goal,ask,say) values(v_u,adm,v_t,p_data->>'r',p_data->>'m',v_s,v_i,v_m,v_o)
    on conflict do nothing returning * into k;
   exit when found;
   -- Deux demandes du même organisateur au même instant : la seconde retrouve le Kamil de la première.
   select * into k from turath_private.kamils where admin=adm;
   if found then return turath_private.kamil_state(k.id,'{}',null,true); end if;
  end loop;
  perform turath_private.kamil_round(k.id,1);
  return turath_private.kamil_state(k.id,'{}',null,true);
 end if;

 if p_action='state' then
  -- Une lecture n'attend pas que le disque ait fini d'écrire : elle ne note que des présences.
  perform set_config('synchronous_commit','off',true);
  -- Les Kamils oubliés s'effacent même si personne n'en crée de nouveau.
  if random()<.001 then
   delete from turath_private.kamils where id=any(array(select z.id from turath_private.kamils z where z.touched<now()-interval '30 days' order by z.touched limit 3 for update skip locked));
  end if;
  select * into k from turath_private.kamils where code=p_data->>'c';
  if not found then return '{"e":"code"}'; end if;
  if dev is not null and not k.closed then
   update turath_private.kamil_devices z set seen=now() where z.kamil=k.id and z.device=dev and z.seen<now()-interval '20 seconds';
   if not found and not exists(select 1 from turath_private.kamil_devices z where z.kamil=k.id and z.device=dev)
    and (select count(*) from turath_private.kamil_devices z where z.kamil=k.id)<20000 then
    -- La salle d'abord, la garde ensuite : deux demandes ne s'attendent jamais l'une l'autre. Refusé, l'appareil lit quand même : il n'est pas compté présent.
    perform 1 from turath_private.kamils where id=k.id for key share;
    if found and turath_private.garde_passe('appareils') then insert into turath_private.kamil_devices(kamil,device) values(k.id,dev) on conflict do nothing; end if;
   end if;
   v_i:=turath_private.kamil_int(p_data,'pos');
   update turath_private.kamil_parts p set seen=now(),pos=case when v_i between p.a and p.b then v_i else p.pos end
    from (select q.round,q.a from turath_private.kamil_parts q where q.kamil=k.id and q.holder=dev and q.state=1
      and (q.seen<now()-interval '20 seconds' or v_i between q.a and q.b and v_i<>q.pos) for update skip locked) z
    where p.kamil=k.id and p.round=z.round and p.a=z.a;
  end if;
  return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin);
 end if;

 select * into k from turath_private.kamils where code=p_data->>'c' for no key update;
 if not found then return '{"e":"code"}'; end if;
 if p_action in('give','mark','cut','open','goal','edit','free','call','close','delete') then
  if adm is distinct from k.admin and not coalesce(turath_private.is_staff(),false) then return '{"e":"admin"}'; end if;
  if p_action='delete' then delete from turath_private.kamils where id=k.id; return '{"gone":1}'; end if;
 elsif dev is null then return '{"e":"bad"}';
 end if;
 if k.closed then return '{"e":"closed"}'; end if;

 if p_action='take' then
  v_t:=turath_private.kamil_text(p_data->>'q',40);
  if v_t<>'' then
   select * into x from turath_private.kamil_parts where kamil=k.id and holder=dev and request=v_t limit 1;
   if found then return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin)||jsonb_build_object(case x.state when 3 then 'dem' else 'part' end,jsonb_build_array(x.round,x.a,x.b)); end if;
  end if;
  if not k.open then return '{"e":"paused"}'; end if;
  v_u:=turath_private.kamil_person(k.id,dev,p_data);
  if v_u is not null then return jsonb_build_object('e',v_u); end if;
  if (select count(*) from turath_private.kamil_parts where kamil=k.id and holder=dev and state in(1,3))>=10 then return '{"e":"many"}'; end if;
  if v_a is not null then
   select * into x from turath_private.kamil_parts where kamil=k.id and a=v_a and state=0 and (v_n is null or round=v_n) order by round limit 1;
   if not found then return '{"e":"taken"}'; end if;
  else
   perform turath_private.kamil_next(k.id);
   select * into x from turath_private.kamil_parts where kamil=k.id and state=0
    and round=(select min(round) from turath_private.kamil_parts where kamil=k.id and state=0) order by random() limit 1;
   if not found then return '{"e":"none"}'; end if;
  end if;
  -- L'accord de l'organisateur est demandé : la part est retenue (« dem »), sa lecture commencera quand il l'aura donné.
  v_m:=case when k.say=2 and adm is distinct from k.admin then 3 else 1 end;
  update turath_private.kamil_parts set state=v_m,holder=dev,name='',request=v_t,taken=now(),seen=now(),pos=0,rev=k.version+1
   where kamil=k.id and round=x.round and a=x.a;
  update turath_private.kamils set begun=coalesce(begun,now()) where id=k.id;
  perform turath_private.kamil_next(k.id); perform turath_private.kamil_bump(k.id);
  return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin)||jsonb_build_object(case v_m when 3 then 'dem' else 'part' end,jsonb_build_array(x.round,x.a,x.b));

 elsif p_action='done' then
  -- Accepte aussi la part lue hors connexion puis libérée entre-temps, même redécoupée ou confiée à un autre.
  select count(*),count(*) filter(where state=2),count(*) filter(where state<>2 and (state=1 and holder=dev or dev=any(past))) into v_i,v_j,v_m
   from turath_private.kamil_parts where kamil=k.id and round=v_n and a>=v_a and b<=v_b;
  if v_i=0 then return '{"e":"bad"}'; end if;
  if v_m>0 then
   update turath_private.kamil_parts set state=2,done=now(),taken=coalesce(taken,now()),name='',holder=dev,rev=k.version+1
    where kamil=k.id and round=v_n and a>=v_a and b<=v_b and state<>2 and (state=1 and holder=dev or dev=any(past));
   perform turath_private.kamil_reply(k.id,dev,3); perform turath_private.kamil_bump(k.id,array[v_n]);
  elsif v_j<v_i then return '{"e":"lost"}'; end if;

 elsif p_action='undo' then
  update turath_private.kamil_parts set state=1,done=null,seen=now(),rev=k.version+1
   where kamil=k.id and round=v_n and a>=v_a and b<=v_b and state=2 and holder=dev and done>now()-interval '15 minutes';
  if not found then return '{"e":"lost"}'; end if;
  perform turath_private.kamil_bump(k.id,array[v_n]);

 elsif p_action='back' then
  select * into x from turath_private.kamil_parts where kamil=k.id and round=v_n and a=v_a and state in(1,3) and holder=dev;
  if not found then return '{"e":"lost"}'; end if;
  if x.state=3 then
   -- Demande retirée avant la réponse : la part n'a jamais été à ce lecteur.
   update turath_private.kamil_parts set state=0,holder=null,request='',rev=k.version+1 where kamil=k.id and round=v_n and a=v_a;
   perform turath_private.kamil_bump(k.id);
  elsif coalesce(jsonb_typeof(p_data->'at'),'null')='null' then
   update turath_private.kamil_parts set state=0,holder=null,name='',request='',pos=0,past=past||dev,rev=k.version+1 where kamil=k.id and round=v_n and a=v_a;
   perform turath_private.kamil_reply(k.id,dev,2); perform turath_private.kamil_bump(k.id,array[v_n]);
  else
   v_i:=turath_private.kamil_int(p_data,'at');
   if v_i is null or v_i not between x.a and x.b then return '{"e":"bad"}'; end if;
   if v_i<x.b and not turath_private.garde_passe('kamil-parts') then return '{"e":"busy"}'; end if;
   update turath_private.kamil_parts set state=2,done=now(),b=v_i where kamil=k.id and round=v_n and a=v_a;
   if v_i<x.b then insert into turath_private.kamil_parts(kamil,round,a,b) values(k.id,v_n,v_i+1,x.b); end if;
   perform turath_private.kamil_reply(k.id,dev,2); perform turath_private.kamil_bump(k.id,array[v_n],true);
  end if;

 elsif p_action='name' then
  v_u:=turath_private.kamil_person(k.id,dev,p_data);
  if v_u is not null then return jsonb_build_object('e',v_u); end if;

 elsif p_action='reply' then
  perform turath_private.kamil_reply(k.id,dev,1);

 elsif p_action='give' then
  -- « no » : un lecteur, par son numéro ; sinon une personne sans téléphone. « de » : le numéro de celui qui l'avait (0 : sans téléphone),
  -- pour ne jamais retirer une part prise à l'instant par quelqu'un d'autre.
  v_i:=turath_private.kamil_int(p_data,'no'); v_j:=turath_private.kamil_int(p_data,'de');
  select * into d from turath_private.kamil_devices where kamil=k.id and no=v_i;
  if v_i is not null and not found then return '{"e":"bad"}'; end if;
  update turath_private.kamil_parts p set state=1,past=case when p.holder is null or p.state=3 then p.past else p.past||p.holder end,holder=d.device,
    name=case when v_i is null then turath_private.kamil_text(p_data->>'nom',32) else '' end,request='',taken=now(),seen=d.seen,pos=0,rev=k.version+1
   where p.kamil=k.id and p.round=v_n and p.a=v_a and (p.state=0 or p.state in(1,3)
    and v_j=coalesce((select z.no from turath_private.kamil_devices z where z.kamil=k.id and z.device=p.holder),0));
  if not found then return '{"e":"taken"}'; end if;
  update turath_private.kamils set begun=coalesce(begun,now()) where id=k.id;
  perform turath_private.kamil_next(k.id); perform turath_private.kamil_bump(k.id);

 elsif p_action='mark' then
  -- « lot » : plusieurs parts à la fois, [tour, verset, statut connu, numéro du lecteur] ; celle qui a changé entre-temps reste telle quelle.
  -- Une part demandée : 1 l'accorde, 0 la refuse, avec un mot pour le lecteur s'il y en a un.
  v_i:=turath_private.kamil_int(p_data,'st'); v_t:=turath_private.kamil_text(p_data->>'mot',140); v_u:=turath_private.kamil_text(p_data->>'nom',32);
  v_p:=case when p_data?'lot' then p_data->'lot' else jsonb_build_array(jsonb_build_array(v_n,v_a)) end;
  if v_i is null or v_i not in(0,1,2) or turath_private.kamil_link(v_t) or jsonb_typeof(v_p)<>'array' then return '{"e":"bad"}'; end if;
  if jsonb_array_length(v_p) not between 1 and 1000 or exists(select 1 from jsonb_array_elements(v_p) e where case when jsonb_typeof(e)<>'array' then true
    else jsonb_array_length(e) not between 2 and 4 or exists(select 1 from jsonb_array_elements(e) y where jsonb_typeof(y)<>'number' or y::text!~'^[0-9]{1,6}$') end) then return '{"e":"bad"}'; end if;
  with q as (select distinct p.round,p.a,p.state,p.holder from jsonb_array_elements(v_p) e
     join turath_private.kamil_parts p on p.kamil=k.id and p.round=(e->>0)::int and p.a=(e->>1)::int and p.state=coalesce((e->>2)::int,p.state)
     left join turath_private.kamil_devices z on z.kamil=k.id and z.device=p.holder
     where coalesce((e->>3)::int,coalesce(z.no,0))=coalesce(z.no,0)),
   u as (update turath_private.kamil_parts p set state=v_i,done=case when v_i=2 then now() end,rev=k.version+1,
      taken=case when v_i>0 and p.state in(0,3) then now() else p.taken end,
      past=case when v_i=0 and p.state<>3 and p.holder is not null then p.past||p.holder else p.past end,
      name=case when v_i=0 then '' when p.holder is null and p_data?'nom' then v_u else p.name end,
      holder=case when v_i>0 then p.holder end,request=case when v_i>0 then p.request else '' end,pos=case when v_i>0 then p.pos else 0 end
     from q where p.kamil=k.id and p.round=q.round and p.a=q.a)
   select count(*),array_agg(distinct q.round),array_agg(q.holder) filter(where q.state=3) into v_j,v_s,v_d from q;
  if v_j>0 then
   if v_i>0 then
    update turath_private.kamils set begun=coalesce(begun,now()) where id=k.id;
    perform turath_private.kamil_next(k.id);
   elsif v_t<>'' and v_d is not null then
    update turath_private.kamils set people=people+1 where id=k.id;
    update turath_private.kamil_devices set called=now(),word=v_t,answer=0,answered=null,rev=k.people+1 where kamil=k.id and device=any(v_d);
   end if;
   perform turath_private.kamil_bump(k.id,v_s);
  elsif not p_data?'lot' then return '{"e":"bad"}';
  end if;
  return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin)||jsonb_build_object('nb',v_j);

 elsif p_action='cut' then
  if jsonb_typeof(p_data->'s') is distinct from 'array' then return '{"e":"bad"}'; end if;
  if jsonb_array_length(p_data->'s') not between 1 and 1000
   or exists(select 1 from jsonb_array_elements(p_data->'s') e where jsonb_typeof(e)<>'number' or e::text!~'^[0-9]{1,4}$') then return '{"e":"bad"}'; end if;
  select array_agg(distinct e::text::int) into v_s from jsonb_array_elements(p_data->'s') e;
  select count(*) into v_i from turath_private.kamil_parts p,unnest(v_s) y where p.kamil=k.id and p.state=0 and y>p.a and y<=p.b;
  if v_i=0 or v_i+(select count(*) from turath_private.kamil_parts where kamil=k.id)>20000 then return '{"e":"bad"}'; end if;
  if not turath_private.garde_passe('kamil-parts',v_i) then return '{"e":"busy"}'; end if;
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
  -- « du » : heure limite en minutes depuis 1970 ; 0 l'enlève.
  v_t:=case when p_data?'t' then turath_private.kamil_text(p_data->>'t',60) else k.title end;
  v_u:=case when p_data?'note' then turath_private.kamil_text(p_data->>'note',140) else k.note end;
  v_i:=case when p_data?'i' then turath_private.kamil_int(p_data,'i') else k.ask end;
  v_j:=case when p_data?'du' then turath_private.kamil_int(p_data,'du') else 0 end;
  v_o:=case when p_data?'av' then turath_private.kamil_int(p_data,'av') else k.say end;
  if char_length(v_t)<2 or turath_private.kamil_link(v_t) or turath_private.kamil_link(v_u) or v_i is null or v_i not in(0,1,2) or v_j is null or v_j<0 or v_o is null or v_o not in(0,1,2) then return '{"e":"bad"}'; end if;
  update turath_private.kamils set title=v_t,note=v_u,ask=v_i,say=v_o,
   due=case when not p_data?'du' then due when v_j>0 then to_timestamp(v_j*60::double precision) end where id=k.id;
  -- Le téléphone n'est plus demandé : ceux déjà donnés sont effacés.
  if v_i<2 and k.ask=2 then
   update turath_private.kamil_devices set phone='',rev=k.people+1 where kamil=k.id and phone<>'';
   update turath_private.kamils set people=people+1 where id=k.id;
  end if;
  -- L'accord n'est plus demandé : les demandes en attente sont acceptées.
  if v_o<2 and k.say=2 then update turath_private.kamil_parts set state=1,taken=now(),rev=k.version+1 where kamil=k.id and state=3; end if;
  perform turath_private.kamil_bump(k.id);

 elsif p_action='free' then
  v_i:=turath_private.kamil_int(p_data,'min');
  if v_i is null or v_i<5 then return '{"e":"bad"}'; end if;
  -- Le silence se compte depuis le dernier signe du lecteur, ou depuis que la part lui est confiée.
  update turath_private.kamil_parts set state=0,past=past||holder,holder=null,name='',request='',pos=0,rev=k.version+1
   where kamil=k.id and state=1 and holder is not null and greatest(seen,taken)<=now()-make_interval(mins=>v_i);
  get diagnostics v_j=row_count;
  if v_j>0 then perform turath_private.kamil_bump(k.id); end if;
  return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin)||jsonb_build_object('nb',v_j);

 elsif p_action='call' then
  if jsonb_typeof(p_data->'qui') is distinct from 'array' then return '{"e":"bad"}'; end if;
  v_t:=turath_private.kamil_text(p_data->>'mot',140);
  if jsonb_array_length(p_data->'qui') not between 1 and 1000 or turath_private.kamil_link(v_t)
   or exists(select 1 from jsonb_array_elements(p_data->'qui') e where jsonb_typeof(e)<>'number' or e::text!~'^[0-9]{1,6}$') then return '{"e":"bad"}'; end if;
  select array_agg(distinct e::text::int) into v_s from jsonb_array_elements(p_data->'qui') e;
  update turath_private.kamil_devices set called=now(),word=v_t,answer=0,answered=null,rev=k.people+1 where kamil=k.id and no=any(v_s);
  get diagnostics v_j=row_count;
  if v_j=0 then return '{"e":"lost"}'; end if;
  update turath_private.kamils set people=people+1,touched=now() where id=k.id;
  return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin)||jsonb_build_object('nb',v_j);

 elsif p_action='close' then
  -- Fin : noms, téléphones et empreintes d'appareil sont effacés, seuls les totaux restent.
  update turath_private.kamils set readers=turath_private.kamil_readers(k.id),closed=true,open=false,people=people+1 where id=k.id;
  update turath_private.kamil_parts set state=case state when 3 then 0 else state end,holder=null,name='',request='',pos=0,past='{}' where kamil=k.id and (holder is not null or name<>'' or past<>'{}');
  delete from turath_private.kamil_devices where kamil=k.id;
  perform turath_private.kamil_bump(k.id,null,true);
 else return '{"e":"bad"}';
 end if;
 return turath_private.kamil_state(k.id,p_data,dev,adm=k.admin);
end $$;
revoke all on function turath_private.kamil_int(jsonb,text),turath_private.kamil_text(text,integer),turath_private.kamil_token(jsonb,text),
 turath_private.kamil_link(text),turath_private.kamil_phone(text),turath_private.kamil_age(timestamptz),turath_private.kamil_readers(uuid),
 turath_private.kamil_state(uuid,jsonb,bytea,boolean),turath_private.kamil_round(uuid,integer),turath_private.kamil_next(uuid),
 turath_private.kamil_bump(uuid,integer[],boolean),turath_private.kamil_person(uuid,bytea,jsonb),turath_private.kamil_reply(uuid,bytea,integer) from public,anon,authenticated;
revoke all on function public.community_kamil(text,jsonb) from public,anon,authenticated;
grant execute on function public.community_kamil(text,jsonb) to anon,authenticated;
commit;
