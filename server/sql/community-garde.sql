-- TURÂTH 0.9 · Garde : des limites d'usage pour ce qui est ouvert à tous sans compte (Khatm Kamil, Dollu, Séance, Wirds).
-- À exécuter dans Supabase › SQL Editor, après community-moderation-search.sql et AVANT community-wird-catalog.sql, community-kamil.sql,
-- community-dollu.sql et community-seance.sql, qui s'en servent. Se relance sans rien perdre : c'est aussi la mise à jour.
-- But : qu'une seule connexion ne puisse ni prendre la part des autres, ni vider le quota mensuel de données, ni remplir la base.
-- « Une connexion » est une adresse Internet. Un opérateur mobile en donne une seule à des milliers d'abonnés : les seuils par connexion
-- sont donc larges, et un refus ne prend la part de personne. Ce qui est refusé rend {"e":"busy"}, que l'application connaît déjà.
-- L'adresse n'est pas gardée : seulement une empreinte salée, différente chaque jour, effacée dès les premières demandes comptées du lendemain.
-- Consommation : select * from turath_private.garde_etat;  Annulation : community-garde-revert.sql.
begin;
-- quoi : l'action. un : par connexion et par jour. tous : pour toute l'application.
-- jours : la durée sur laquelle « tous » se compte, jour courant compris ; vide, « tous » est ce qui est présent dans la base à cet instant.
-- garanti : quand le total est atteint, ce que chaque connexion garde encore pour le jour. Personne n'est donc coupé par les autres.
create table if not exists turath_private.garde_plafonds(
 quoi text primary key,
 un bigint not null check(un>0),
 tous bigint not null check(tous>0),
 jours integer check(jours between 1 and 31),
 garanti bigint not null default 0 check(garanti>=0 and (garanti=0 or jours is not null)) -- la place de la base, elle, ne se dépasse pas
);
-- Un seuil déjà réglé à la main reste tel quel. Pour en changer : update turath_private.garde_plafonds set un=… where quoi='…';
insert into turath_private.garde_plafonds(quoi,un,tous,jours,garanti) values
 ('kamil-new',         200,       5000,    1,       10), -- Kamils créés
 ('kamil-parts',    100000,     500000, null,        0), -- parts de Kamil, 180 octets chacune ; un Kamil en compte quatre de plus
 ('dollu-new',         150,       3000,    1,       10), -- Dollu et distributions créés
 ('dollu-ecrit', 100000000,  200000000, null,        0), -- octets des pages envoyées
 ('dollu-lu',   3500000000, 3800000000,   30, 12000000), -- octets des pages rendues : 300 lecteurs d'un Dollu de 20 pages, même les plus lourdes, tiennent dans une connexion ; la part gardée, ces 20 pages une fois
 ('seance-new',        100,       2000,    1,       10), -- fiches de séance créées
 ('lignes',          40000,     200000, null,        0), -- lecteurs inscrits, textes et parts de Dollu, fiches : 250 octets chacun
 ('appareils',       30000,     150000, null,        0), -- appareils comptés présents, pris sur les mêmes lignes ; au-delà ils lisent quand même, et il reste de la place pour créer
 ('wirds-lu',    500000000,  800000000,   30, 10000000), -- octets du catalogue des wirds
 ('etats-lu',    300000000, 1000000000,    1, 10000000)  -- octets des réponses de plus de 16 Kio, comme la liste complète que reçoit l'organisateur d'un grand Kamil
on conflict(quoi) do nothing;
create table if not exists turath_private.garde_connexions(
 jour date not null,
 cle bytea not null,
 quoi text not null,
 n bigint not null,
 primary key(jour,cle,quoi)
);
-- Les totaux du jour, sans aucune trace des connexions. Gardés un mois.
create table if not exists turath_private.garde_totaux(
 quoi text not null,
 jour date not null,
 n bigint not null,
 primary key(quoi,jour)
);
create table if not exists turath_private.garde_sel(id boolean primary key default true check(id),sel uuid not null default gen_random_uuid());
insert into turath_private.garde_sel default values on conflict do nothing;
alter table turath_private.garde_plafonds enable row level security;
alter table turath_private.garde_connexions enable row level security;
alter table turath_private.garde_totaux enable row level security;
alter table turath_private.garde_sel enable row level security;

-- L'empreinte de la connexion. « cf-connecting-ip » est posé par l'hébergeur : un appareil ne peut pas le choisir.
-- En IPv6, un abonné reçoit des milliards d'adresses : c'est son réseau (/48) qui compte. Adresse absente ou illisible : null.
create or replace function turath_private.garde_cle() returns bytea language plpgsql stable set search_path='' as $$
declare h jsonb; v_ip inet;
begin
 h:=nullif(current_setting('request.headers',true),'')::jsonb;
 v_ip:=btrim(coalesce(nullif(h->>'cf-connecting-ip',''),split_part(h->>'x-forwarded-for',',',1)))::inet;
 if family(v_ip)=6 and not v_ip<<='::ffff:0:0/96'::inet then v_ip:=network(set_masklen(v_ip,48)); end if;
 return (select sha256(convert_to(s.sel::text||((now() at time zone 'utc')::date-date '2000-01-01')::text||host(v_ip),'UTF8')) from turath_private.garde_sel s);
exception when others then return null;
end $$;

-- Ce que tous ont déjà pris : la somme des derniers jours, ou ce qui est présent dans la base.
-- Les lignes présentes viennent des statistiques de PostgreSQL : une valeur approchée, mais immédiate même sur une grande table.
create or replace function turath_private.garde_pris(p_quoi text,p_jours integer) returns bigint language plpgsql stable set search_path='' as $$
declare v bigint;
begin
 if p_jours is not null then
  select sum(t.n) into v from turath_private.garde_totaux t where t.quoi=p_quoi and t.jour>(now() at time zone 'utc')::date-p_jours;
 elsif p_quoi='dollu-ecrit' then
  if to_regclass('turath_private.dollu_rooms') is not null then select sum(r.bytes) into v from turath_private.dollu_rooms r; end if;
 else
  select sum(z.poids*pg_stat_get_live_tuples(to_regclass('turath_private.'||z.t))) into v from (values
   ('kamil-parts','kamil_parts',1),('kamil-parts','kamils',4),
   ('lignes','kamil_devices',1),('lignes','dollu_rooms',2),('lignes','dollu_items',1),('lignes','dollu_parts',1),('lignes','dollu_devices',1),
   ('lignes','seance_rooms',10),('lignes','seance_devices',1)) z(quoi,t,poids) where z.quoi=case p_quoi when 'appareils' then 'lignes' else p_quoi end;
 end if;
 return coalesce(v,0);
end $$;

-- Vrai si l'action peut se faire, et alors elle est comptée. Faux : elle ne l'est pas, un refus ne prend la part de personne.
-- p_poids : ce que l'action consomme (1 par défaut, un nombre de parts, un nombre d'octets). Rien à consommer, ou une action sans limite : vrai.
-- Les verrous sont pris toujours dans le même ordre : la salle, puis kamil-new, dollu-new ou seance-new, puis appareils ou lignes, kamil-parts, etats-lu.
create or replace function turath_private.garde_passe(p_quoi text,p_poids bigint default 1) returns boolean language plpgsql set search_path='' as $$
declare l turath_private.garde_plafonds; v_jour date:=(now() at time zone 'utc')::date; v_cle bytea; v_moi bigint; v_libre bigint; v_max bigint;
begin
 select * into l from turath_private.garde_plafonds where quoi=p_quoi;
 if not found or coalesce(p_poids,0)<=0 then return true; end if;
 v_cle:=turath_private.garde_cle();
 select c.n into v_moi from turath_private.garde_connexions c where c.jour=v_jour and c.cle=v_cle and c.quoi=p_quoi;
 if v_moi is null then
  -- Première demande du jour : les empreintes d'hier s'effacent, dix mille au plus à la fois pour que la demande reste brève. Une ligne tenue par une
  -- autre demande est laissée à celle-ci, sans attendre.
  delete from turath_private.garde_connexions where ctid=any(array(select c.ctid from turath_private.garde_connexions c where c.jour<v_jour limit 10000 for update skip locked));
  delete from turath_private.garde_totaux where ctid=any(array(select t.ctid from turath_private.garde_totaux t where t.jour<v_jour-31 for update skip locked));
  v_moi:=0;
 end if;
 v_libre:=l.tous-turath_private.garde_pris(p_quoi,l.jours)-p_poids;
 if v_cle is null then
  -- Sans adresse, seul le total est tenu : mieux vaut laisser passer que de mettre tout le monde dans le même panier.
  if v_libre<0 or p_poids>l.un then return false; end if;
 else
  -- Le total est atteint : il reste à chacun sa part gardée. Une réserve présente dans la base ne se renouvelle pas chaque jour : une connexion
  -- s'y arrête quand elle a pris le double de ce qui reste libre.
  v_max:=least(l.un,case when v_libre<0 then l.garanti when l.jours is null then 2*v_libre end);
  if v_moi+p_poids>v_max then return false; end if;
  insert into turath_private.garde_connexions as c(jour,cle,quoi,n) values(v_jour,v_cle,p_quoi,p_poids)
   on conflict(jour,cle,quoi) do update set n=c.n+excluded.n where c.n+excluded.n<=v_max;
  if not found then return false; end if;
 end if;
 if l.jours is not null then
  insert into turath_private.garde_totaux as t(quoi,jour,n) values(p_quoi,v_jour,p_poids) on conflict(quoi,jour) do update set n=t.n+excluded.n;
 end if;
 return true;
end $$;

-- Une réponse prête à partir. Jusqu'à 16 Kio elle part toujours, sans être comptée. Un participant n'en reçoit pas de plus longue : 12 Ko pour le plus
-- grand Dollu possible, 6 Ko pour la plus grande séance ou pour un Kamil par pages dont trente tours restent ouverts. Il n'est donc jamais refusé.
-- Au-delà (page de Dollu, liste complète de l'organisateur), elle est comptée à son poids exact.
create or replace function turath_private.garde_rend(p jsonb,p_quoi text default 'etats-lu') returns jsonb language plpgsql set search_path='' as $$
declare v bigint;
begin
 if pg_column_size(p)>16384 then
  v:=octet_length(p::text);
  if v>16384 and not turath_private.garde_passe(p_quoi,v) then return '{"e":"busy"}'; end if;
 end if;
 return p;
end $$;

-- Pour l'administration : où en est chaque limite.
create or replace view turath_private.garde_etat as
 select g.quoi,g.un as par_connexion_et_par_jour,g.garanti as part_gardee,g.tous as au_total,
  coalesce(g.jours||case when g.jours>1 then ' jours' else ' jour' end,'présents') as periode,turath_private.garde_pris(g.quoi,g.jours) as pris,round(100.0*turath_private.garde_pris(g.quoi,g.jours)/g.tous,1) as pour_cent
 from turath_private.garde_plafonds g order by g.quoi;

revoke all on turath_private.garde_plafonds,turath_private.garde_connexions,turath_private.garde_totaux,turath_private.garde_sel,turath_private.garde_etat
 from public,anon,authenticated;
revoke all on function turath_private.garde_cle(),turath_private.garde_pris(text,integer),turath_private.garde_passe(text,bigint),
 turath_private.garde_rend(jsonb,text) from public,anon,authenticated;
-- Tawfeex a ses propres limites, et connaît la formule de Supabase en cours. S'il est déjà installé, les siennes reviennent avec celles-ci.
do $$ begin if to_regprocedure('turath_private.tawfeex_limites()') is not null then perform turath_private.tawfeex_limites(); end if; end $$;
commit;
