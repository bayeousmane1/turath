-- TURÂTH 0.9 · Séance : une fiche à code court (programme de la soirée, Khatm Kamil, Dollu, Distribution) que tout le monde ouvre avec un seul lien ou un seul QR.
-- À exécuter dans Supabase › SQL Editor, après community-moderation-search.sql. Se relance sans rien perdre : c'est aussi la mise à jour.
-- Sans compte : le code de 6 signes porté par le lien ou le QR suffit pour lire. Seul l'organisateur, qui garde un secret sur son appareil, peut modifier.
-- Secret de l'organisateur et jetons d'appareil : seule leur empreinte SHA-256 est conservée. Les jetons ne servent qu'à compter les appareils qui ont ouvert la fiche.
-- Aucun lien n'est accepté dans un texte. Une fiche que son organisateur n'a pas ouverte depuis 400 jours est effacée.
-- Mêmes règles que server/android/seance/coeur.js. Annulation : community-seance-revert.sql.
begin;
create table if not exists turath_private.seance_rooms(
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code~'^[A-HJKMNP-Z2-9]{6}$'),
 admin bytea not null unique,
 fiche jsonb not null,
 cur text not null default '',
 version integer not null default 1,
 created timestamptz not null default now(),
 touched timestamptz not null default now()
);
create index if not exists seance_rooms_touched on turath_private.seance_rooms(touched);
create table if not exists turath_private.seance_devices(
 room uuid not null references turath_private.seance_rooms(id) on delete cascade,
 dev bytea not null,
 primary key(room,dev)
);
-- Créations du jour par connexion : empreinte salée, effacée le lendemain.
create table if not exists turath_private.seance_limits(
 day date not null default current_date,
 origin bytea not null,
 n integer not null default 0,
 primary key(day,origin)
);
create table if not exists turath_private.seance_salt(id boolean primary key default true check(id),salt uuid not null default gen_random_uuid());
insert into turath_private.seance_salt default values on conflict do nothing;
alter table turath_private.seance_rooms enable row level security;
alter table turath_private.seance_devices enable row level security;
alter table turath_private.seance_limits enable row level security;
alter table turath_private.seance_salt enable row level security;
revoke all on turath_private.seance_rooms,turath_private.seance_devices,turath_private.seance_limits,turath_private.seance_salt from public,anon,authenticated;

-- Un texte propre : ni signe de commande, ni sens d'écriture forcé, espaces réunis, longueur bornée.
create or replace function turath_private.seance_text(p text,p_max integer) returns text language sql immutable set search_path='' as $$
 select left(btrim(regexp_replace(regexp_replace(coalesce(p,''),
  '[\u0001-\u001f\u007f\u00a0\u1680\u2000-\u200a\u2028\u2029\u202a-\u202f\u205f\u2066-\u2069\u3000\ufeff]',' ','g'),'\s+',' ','g')),p_max)
$$;
create or replace function turath_private.seance_link(p text) returns boolean language sql immutable set search_path='' as $$
 select p~*'https?:|www\.|\.[a-z]{2,}/'
$$;
create or replace function turath_private.seance_token(p jsonb,p_key text) returns bytea language sql immutable set search_path='' as $$
 select case when jsonb_typeof(p->p_key)='string' and (p->>p_key)~'^[A-Za-z0-9_-]{22,64}$' then sha256(convert_to(p->>p_key,'UTF8')) end
$$;
-- Un champ de texte : absent, il vaut vide ; d'une autre nature, il rend null et la fiche est refusée.
create or replace function turath_private.seance_str(p jsonb,p_key text) returns text language sql immutable set search_path='' as $$
 select case when p->p_key is null or jsonb_typeof(p->p_key)='null' then '' when jsonb_typeof(p->p_key)='string' then p->>p_key end
$$;
create or replace function turath_private.seance_hour(p text) returns boolean language sql immutable set search_path='' as $$
 select p~'^([01][0-9]|2[0-3]):[0-5][0-9]$'
$$;
create or replace function turath_private.seance_date(p text) returns boolean language sql immutable set search_path='' as $$
 select case when p~'^20[2-9][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' then
  substr(p,9,2)::integer<=case substr(p,6,2)::integer when 2 then case when substr(p,1,4)::integer%4=0 then 29 else 28 end when 4 then 30 when 6 then 30 when 9 then 30 when 11 then 30 else 31 end
  else false end
$$;
-- La fiche rendue propre, ou null si elle n'est pas acceptable : titre, groupe, lieu, mot d'accueil, date ou jour de la semaine, heure, 1 à 24 étapes.
create or replace function turath_private.seance_fiche(p jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare y jsonb; v_t text; v_g text; v_l text; v_n text; v_d text; v_h text; v_j integer:=-1;
 v_et text; v_eh text; v_k text; v_c text; v_id text; v_ids text[]:='{}'; v_e jsonb:='[]'::jsonb;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null; end if;
 v_t:=turath_private.seance_str(p,'t'); v_g:=turath_private.seance_str(p,'g'); v_l:=turath_private.seance_str(p,'l');
 v_n:=turath_private.seance_str(p,'n'); v_d:=turath_private.seance_str(p,'d'); v_h:=turath_private.seance_str(p,'h');
 if v_t is null or v_g is null or v_l is null or v_n is null or v_d is null or v_h is null then return null; end if;
 if p->'j' is not null and jsonb_typeof(p->'j')<>'null' then
  if jsonb_typeof(p->'j')<>'number' then return null; end if;
  if (p->>'j')::numeric<>trunc((p->>'j')::numeric) or (p->>'j')::numeric not between -1 and 6 then return null; end if;
  v_j:=(p->>'j')::numeric::integer;
 end if;
 if jsonb_typeof(p->'e') is distinct from 'array' or jsonb_array_length(p->'e') not between 1 and 24 then return null; end if;
 v_t:=turath_private.seance_text(v_t,60); v_g:=turath_private.seance_text(v_g,60); v_l:=turath_private.seance_text(v_l,80); v_n:=turath_private.seance_text(v_n,240);
 if char_length(v_t)<2 or turath_private.seance_link(v_t) or turath_private.seance_link(v_g) or turath_private.seance_link(v_l) or turath_private.seance_link(v_n)
  or (v_d<>'' and not turath_private.seance_date(v_d)) or (v_h<>'' and not turath_private.seance_hour(v_h)) or (v_d<>'' and v_j<>-1) then return null; end if;
 for y in select z.e from jsonb_array_elements(p->'e') with ordinality z(e,o) order by z.o loop
  if jsonb_typeof(y)<>'object' then return null; end if;
  v_et:=turath_private.seance_str(y,'t'); v_eh:=turath_private.seance_str(y,'h'); v_k:=turath_private.seance_str(y,'k'); v_c:=turath_private.seance_str(y,'c');
  v_id:=case when jsonb_typeof(y->'id')='string' then y->>'id' end;
  if v_et is null or v_eh is null or v_k is null or v_c is null or v_id is null or v_id!~'^[a-z0-9]{6,12}$' or v_id=any(v_ids)
   or v_k not in('','k','d','q') or (v_eh<>'' and not turath_private.seance_hour(v_eh))
   or (v_c<>'' and (v_c!~'^[A-HJKMNP-Z2-9]{6}$' or v_k='')) then return null; end if;
  v_et:=turath_private.seance_text(v_et,60);
  if v_et='' or turath_private.seance_link(v_et) then return null; end if;
  v_ids:=v_ids||v_id;
  v_e:=v_e||jsonb_build_array(jsonb_build_object('id',v_id,'t',v_et,'h',v_eh,'k',v_k,'c',v_c));
 end loop;
 return jsonb_build_object('t',v_t,'g',v_g,'l',v_l,'n',v_n,'d',v_d,'j',v_j,'h',v_h,'e',v_e);
end $$;
-- Ce que reçoit un appareil. « vus » (le nombre d'appareils qui ont ouvert la fiche) ne va qu'à l'organisateur.
create or replace function turath_private.seance_state(p_id uuid,p_chef boolean) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('c',r.code,'v',r.version,'cur',r.cur,'f',r.fiche,'chef',p_chef::int)
  ||case when p_chef then jsonb_build_object('vus',(select count(*) from turath_private.seance_devices d where d.room=r.id)) else '{}'::jsonb end
 from turath_private.seance_rooms r where r.id=p_id
$$;
create or replace function turath_private.seance_origin() returns bytea language sql stable set search_path='' as $$
 select sha256(convert_to(s.salt::text||current_date::text||coalesce(
   nullif(current_setting('request.headers',true),'')::jsonb->>'cf-connecting-ip',
   split_part(nullif(current_setting('request.headers',true),'')::jsonb->>'x-forwarded-for',',',1),''),'UTF8')) from turath_private.seance_salt s
$$;

create or replace function public.community_seance(p_action text,p_data jsonb default '{}'::jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r turath_private.seance_rooms;
 adm bytea:=turath_private.seance_token(p_data,'admin'); v_dev bytea:=turath_private.seance_token(p_data,'dev');
 v_f jsonb; v_u text; v_j integer; v_id text; chef boolean;
begin
 if p_action='new' then
  v_f:=turath_private.seance_fiche(p_data->'f');
  if adm is null or v_f is null then return '{"e":"bad"}'; end if;
  -- Une création renvoyée après une coupure de réseau retrouve la même fiche.
  select * into r from turath_private.seance_rooms where admin=adm;
  if found then return turath_private.seance_state(r.id,true); end if;
  delete from turath_private.seance_rooms where touched<now()-interval '400 days';
  delete from turath_private.seance_limits where day<current_date;
  insert into turath_private.seance_limits(origin,n) values(turath_private.seance_origin(),1)
   on conflict(day,origin) do update set n=seance_limits.n+1 returning n into v_j;
  -- Un opérateur mobile partage souvent une adresse entre des milliers d'abonnés : la limite par connexion reste large.
  if v_j>40 or (select sum(l.n) from turath_private.seance_limits l)>2000 then return '{"e":"busy"}'; end if;
  loop
   v_u:=replace(gen_random_uuid()::text,'-','');
   select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',1+('x'||substr(v_u,2*i-1,2))::bit(8)::int%31,1),'' order by i) into v_u from generate_series(1,6) i;
   exit when not exists(select 1 from turath_private.seance_rooms where code=v_u);
  end loop;
  insert into turath_private.seance_rooms(code,admin,fiche) values(v_u,adm,v_f) returning * into r;
  return turath_private.seance_state(r.id,true);
 end if;

 if jsonb_typeof(p_data->'c') is distinct from 'string' or (p_data->>'c')!~'^[A-HJKMNP-Z2-9]{6}$' then return '{"e":"bad"}'; end if;
 if p_action='get' then select * into r from turath_private.seance_rooms where code=p_data->>'c';
 else select * into r from turath_private.seance_rooms where code=p_data->>'c' for update; end if;
 if not found then return '{"e":"gone"}'; end if;
 chef:=adm is not null and adm=r.admin;

 if p_action='get' then
  if chef then
   -- L'organisateur qui rouvre sa fiche la garde en vie.
   update turath_private.seance_rooms set touched=now() where id=r.id and touched<now()-interval '1 day';
  elsif v_dev is not null and (select count(*) from turath_private.seance_devices d where d.room=r.id)<5000 then
   insert into turath_private.seance_devices(room,dev) values(r.id,v_dev) on conflict do nothing;
  end if;
  -- Rien n'a changé : la réponse tient en quelques octets.
  if jsonb_typeof(p_data->'v')='number' and (p_data->>'v')::numeric=r.version then
   return jsonb_build_object('v',r.version)||case when chef then jsonb_build_object('vus',(select count(*) from turath_private.seance_devices d where d.room=r.id)) else '{}'::jsonb end;
  end if;
  return turath_private.seance_state(r.id,chef);

 elsif p_action='set' then
  v_f:=turath_private.seance_fiche(p_data->'f');
  if not chef or v_f is null then return '{"e":"bad"}'; end if;
  -- L'étape en cours reste la même si elle existe toujours dans le nouveau programme.
  update turath_private.seance_rooms set fiche=v_f,version=version+1,touched=now(),
   cur=case when exists(select 1 from jsonb_array_elements(v_f->'e') x where x->>'id'=r.cur) then r.cur else '' end where id=r.id;
  return turath_private.seance_state(r.id,true);

 elsif p_action='cur' then
  v_id:=case when jsonb_typeof(p_data->'id')='string' then p_data->>'id' end;
  if not chef or v_id is null or (v_id<>'' and not exists(select 1 from jsonb_array_elements(r.fiche->'e') x where x->>'id'=v_id)) then return '{"e":"bad"}'; end if;
  update turath_private.seance_rooms set cur=v_id,version=version+1,touched=now() where id=r.id;
  return turath_private.seance_state(r.id,true);

 elsif p_action='close' then
  if not chef then return '{"e":"bad"}'; end if;
  delete from turath_private.seance_rooms where id=r.id;
  return '{"ok":1}';
 end if;
 return '{"e":"bad"}';
end $$;

revoke all on function turath_private.seance_text(text,integer),turath_private.seance_link(text),turath_private.seance_token(jsonb,text),turath_private.seance_str(jsonb,text),
 turath_private.seance_hour(text),turath_private.seance_date(text),turath_private.seance_fiche(jsonb),turath_private.seance_state(uuid,boolean),turath_private.seance_origin() from public,anon,authenticated;
revoke all on function public.community_seance(text,jsonb) from public,anon,authenticated;
grant execute on function public.community_seance(text,jsonb) to anon,authenticated;
commit;
