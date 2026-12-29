-- TURÂTH 0.9 · Tawfeex : le fil, les réponses, le Marché, l'activité, les photos et les voix.
-- À exécuter dans Supabase › SQL Editor, après community-open.sql, community-reviews.sql, community-ask.sql et community-garde.sql.
-- Se relance sans rien perdre : c'est aussi la mise à jour. Aucune publication, réponse ni compte n'est effacé ou réécrit.
-- community_market, community_forum et community_guest restent en place : une version plus ancienne de l'application continue de marcher.
-- Ce qui change pour les lecteurs sans compte : ils voient aussi les photos, les voix et les réponses, à partir de l'installation seulement.
-- Un membre qui réserve ses publications aux membres y réserve aussi ses réponses.
-- Annulation : community-tawfeex-revert.sql. Essais, sur une base locale seulement : essai-tawfeex.sh.
begin;
do $$ begin
 if to_regprocedure('turath_private.garde_passe(text,bigint)') is null or to_regclass('turath_private.market_reviews') is null
  or to_regclass('turath_private.answer_requests') is null or to_regclass('turath_private.open_settings') is null then
  raise exception 'Exécute d''abord community-open.sql, community-reviews.sql, community-ask.sql et community-garde.sql';
 end if;
end $$;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- Réglages. Pour en changer : update turath_private.tawfeex_reglages set fichiers_octets=…;
create table if not exists turath_private.tawfeex_reglages(
 seul boolean primary key default true check(seul),
 reponses_depuis timestamptz not null default now(),   -- une réponse plus ancienne reste réservée aux membres
 fichiers_octets bigint not null default 950000000,    -- photos, voix et vidéos de tous : l'hébergement gratuit en garde un milliard d'octets
 membre_octets bigint not null default 60000000,       -- et celles d'un seul membre
 signalements smallint not null default 4 check(signalements>1), -- membres différents qui signalent : le contenu attend une relecture
 part real not null default 0.1 check(part>0 and part<=1), -- une lecture sur dix est comptée, pour dix
 delai_jours smallint not null default 5 check(delai_jours between 3 and 60) -- une demande de réservation restée sans réponse rend l'article après ce délai
);
alter table turath_private.tawfeex_reglages add column if not exists delai_jours smallint not null default 5 check(delai_jours between 3 and 60),
 add column if not exists fichiers_pris bigint not null default 0, -- la place que prenaient tous les fichiers au dernier relevé, leur nombre, et quand
 add column if not exists fichiers_nombre integer not null default 0,add column if not exists fichiers_vus timestamptz,
 add column if not exists formule text not null default 'gratuite' check(formule in ('gratuite','pro')), -- celle de Supabase, dite depuis « Santé de Tawfeex »
 add column if not exists trafic_octets bigint not null default 5000000000, -- ce qu'elle laisse sortir de la base en un mois, tous services compris
 add column if not exists photos text not null default 'auto' check(photos in ('auto','doigt')), -- « doigt » : pour tout le monde, les photos attendent qu'on les touche
 add column if not exists actifs integer not null default 0, -- les comptes actifs depuis trente jours, au dernier relevé
 add column if not exists exemples boolean not null default true; -- les comptes d'exemple se voient, ou restent cachés à tous
insert into turath_private.tawfeex_reglages default values on conflict do nothing;
-- Ce que chaque formule de Supabase permet, par connexion et par jour, puis pour tous : la gratuite d'abord, la Pro ensuite. Une adresse partagée par tout un opérateur doit grandir avec le reste.
-- tawfeex-lu : octets du fil, estimés après compression, soit 25 000 pages par connexion et par jour ; le reste du mois va aux Kamils, aux Dollu et aux wirds.
-- tawfeex-photos : octets des photos, des voix et des vidéos. L'hébergeur les sert sans passer par la base, chaque appareil dit donc ce qu'il a reçu. Des milliers d'abonnés sont parfois
-- derrière une seule adresse : elle peut en dire la moitié du mois en un jour, car ce qui n'est pas compté est quand même parti.
create or replace function turath_private.tawfeex_parts() returns table(quoi text,un bigint,tous bigint,un_pro bigint,tous_pro bigint) language sql immutable set search_path='' as $$
 values ('tawfeex-lu',150000000::bigint,3000000000::bigint,1500000000::bigint,120000000000::bigint),('tawfeex-photos',2500000000,5000000000,120000000000,240000000000),
  ('dollu-lu',3500000000,3800000000,15000000000,60000000000),('wirds-lu',500000000,800000000,5000000000,20000000000),('etats-lu',300000000,1000000000,500000000,1500000000),
  ('dollu-ecrit',100000000,200000000,500000000,2000000000),('kamil-parts',100000,500000,1000000,5000000),('lignes',40000,200000,400000,2000000),('appareils',30000,150000,300000,1500000),
  ('kamil-new',200,5000,2000,50000),('dollu-new',150,3000,1500,30000),('seance-new',100,2000,1000,20000)
$$;
-- Passer d'une formule à l'autre : tout se relève, ou tout revient, d'un seul geste.
create or replace function turath_private.tawfeex_formule(p_nom text) returns void language plpgsql volatile security definer set search_path='' as $$
declare v_pro boolean:=p_nom='pro';
begin
 update turath_private.tawfeex_reglages set formule=p_nom,trafic_octets=case when v_pro then 250000000000 else 5000000000 end,
  fichiers_octets=case when v_pro then 95000000000 else 950000000 end,membre_octets=case when v_pro then 500000000 else 60000000 end where seul;
 if to_regclass('turath_private.garde_plafonds') is not null then
  update turath_private.garde_plafonds l set un=case when v_pro then z.un_pro else z.un end,tous=case when v_pro then z.tous_pro else z.tous end from turath_private.tawfeex_parts() z where z.quoi=l.quoi;
 end if;
end $$;
-- Les limites propres à Tawfeex. community-garde.sql appelle aussi cette fonction : quand les limites ont été retirées puis remises, celles-ci reviennent avec les autres, à la mesure de la formule en cours.
create or replace function turath_private.tawfeex_limites() returns void language plpgsql volatile security definer set search_path='' as $$
begin
 if exists(select from turath_private.garde_plafonds g where g.quoi='tawfeex-lu') then return; end if;
 insert into turath_private.garde_plafonds(quoi,un,tous,jours,garanti) select z.quoi,z.un,z.tous,30,case z.quoi when 'tawfeex-lu' then 6000000 else 0 end
  from turath_private.tawfeex_parts() z where z.quoi like 'tawfeex-%' on conflict(quoi) do nothing;
 if (select g.formule='pro' from turath_private.tawfeex_reglages g where g.seul) then perform turath_private.tawfeex_formule('pro'); end if;
end $$;
do $$ begin perform turath_private.tawfeex_limites(); end $$;

-- Les comptes d'exemple : des personnes inventées, dont les publications montrent à qui arrive ce qu'on peut faire ici. Leurs numéros sont réservés : l'application les reconnaît et le dit
-- partout où elle les montre, et rien ne peut les faire passer pour de vrais membres. Ils sont créés par community-tawfeex-exemples.sql ; sans lui, rien de ceci ne sert.
create or replace function turath_private.tawfeex_exemple(p uuid) returns boolean language sql immutable parallel safe set search_path='' as $$
 select p between '00000000-0000-4000-8000-000000000000'::uuid and '00000000-0000-4000-8000-0000000000ff'::uuid
$$;
create or replace function turath_private.tawfeex_exemples() returns uuid[] language sql stable security definer set search_path='' as $$
 select coalesce(array_agg(c.user_id),'{}') from public.community_profiles c where c.user_id between '00000000-0000-4000-8000-000000000000'::uuid and '00000000-0000-4000-8000-0000000000ff'::uuid
$$;
-- Ils ne se mêlent pas aux vrais membres : ni réponse, ni voix, ni message, ni réservation, dans un sens comme dans l'autre. Seul un administrateur peut tout essayer avec eux.
create or replace function turath_private.tawfeex_ensemble(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$
 select turath_private.tawfeex_exemple(a)=turath_private.tawfeex_exemple(b) or exists(select from turath_private.staff_roles s where s.user_id in (a,b) and s.role in ('admin','super_admin'))
$$;

-- Un texte sans accents, sans signes de transcription ni voyelles arabes : « khassaide » trouve « Khassaïdes », « القران » trouve « القرآن ».
create or replace function turath_private.plat(t text) returns text language sql immutable parallel safe set search_path='' as $$
 select regexp_replace(normalize(lower(coalesce(t,'')),NFKD),'[\u0300-\u036f\u0640\u064b-\u065f\u0670\u02be\u02bf\u2018\u2019''`]','','g')
$$;
-- Ce qu'on tape pour trouver un rayon ou un état : « livre », « kurus » ou « occasion » trouvent des annonces qui ne les écrivent pas.
create or replace function turath_private.mots_rayon(p_rayon text,p_etat text,p_don boolean) returns text language sql immutable parallel safe set search_path='' as $$
 select case p_rayon when 'livres' then ' livre livres ouvrage' when 'chapelets' then ' chapelet chapelets kurus tasbih misbaha' when 'tenues' then ' tenue tenues habit habits vetement vetements'
   when 'parfums' then ' parfum parfums encens thiouraye' when 'tapis' then ' tapis' when 'calligraphie' then ' calligraphie' when 'audio' then ' audio' when 'artisanat' then ' artisanat'
   when 'gouts' then ' saveurs' when 'cours' then ' cours lecon lecons' when 'services' then ' service services' else '' end
  ||case p_etat when 'neuf' then ' neuf neuve' when 'comme-neuf' then ' comme neuf' when 'use' then ' occasion' else '' end||case when p_don then ' don gratuit' else '' end
$$;
-- Un texte débarrassé des blancs et des signes invisibles à ses deux bouts, et le nombre de signes qui se voient vraiment.
create or replace function turath_private.texte_net(t text) returns text language sql immutable parallel safe set search_path='' as $$
 select regexp_replace(coalesce(t,''),'^[\s\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+|[\s\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+$','','g')
$$;
create or replace function turath_private.signes(t text) returns integer language sql immutable parallel safe set search_path='' as $$
 select length(regexp_replace(coalesce(t,''),'[\s\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0]','','g'))
$$;
-- Les mots d'une recherche, du plus long au plus court, prêts à être comparés. Le pluriel ne compte pas : « chapelets » trouve « chapelet ».
create or replace function turath_private.mots_cherches(q text) returns text[] language sql immutable parallel safe set search_path='' as $$
 select array_agg('%'||replace(replace(replace(m,'\','\\'),'%','\%'),'_','\_')||'%' order by length(m) desc,m) from (
  select case when m ~ '^[a-z]{4,}s$' then left(m,-1) when m ~ '^[a-z]{3,}[ae]ux$' then left(m,-1) else m end as m from regexp_split_to_table(turath_private.plat(left(q,100)),'\s+') m where m<>'' limit 6) z
$$;

alter table turath_private.market_posts
 add column if not exists rayon text not null default '',
 add column if not exists etat text not null default '',
 add column if not exists don boolean not null default false,       -- une annonce sans prix : à donner
 add column if not exists fond smallint not null default 0,         -- la page sur laquelle un texte seul est posé
 add column if not exists medias jsonb not null default '[]',
 add column if not exists epingle timestamptz,                      -- en tête du fil jusqu'à cette date
 add column if not exists verifie timestamptz,                      -- relue par l'équipe après signalement
 add column if not exists retouche timestamptz,
 add column if not exists cle uuid,                                 -- le numéro de l'envoi : le même envoi arrivé deux fois ne publie qu'une fois
 add column if not exists aimes integer not null default 0,
 add column if not exists reponses integer not null default 0,
 add column if not exists echos integer not null default 0;         -- l'accueil fait par les autres : j'aime, garder ×2, chaque personne qui répond ×3
-- Le texte où l'on cherche se recalcule tout seul : quand sa recette change, la colonne est refaite, rien d'autre ne bouge.
do $$ begin
 if exists(select from pg_attribute a join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid='turath_private.market_posts'::regclass and a.attname='texte'
  and pg_get_expr(d.adbin,d.adrelid) not like '%mots_rayon%') then
  drop view if exists turath_private.tawfeex_posts; alter table turath_private.market_posts drop column texte;
 end if;
end $$;
alter table turath_private.market_posts
 add column if not exists texte text generated always as (turath_private.plat(title||' '||topic||' '||locality||' '||left(body,800)
  ||turath_private.mots_rayon(case when net>0 and rayon='' then 'livres' else rayon end,etat,don))) stored,
 -- L'ordre du fil, en jours : la date, plus ce que l'accueil fait gagner. Dix échos valent deux jours et demi, cent en valent cinq.
 add column if not exists chaleur double precision generated always as (
  extract(epoch from (created-timestamptz '1970-01-01 00:00:00+00'))/86400+1.1*ln(1+greatest(echos,0))
  +case when question and reponses=0 then 0.5 else 0 end) stored;
alter table turath_private.market_posts
 drop constraint if exists market_posts_title_check,drop constraint if exists market_posts_body_check,
 drop constraint if exists tawfeex_texte,drop constraint if exists tawfeex_rayon,drop constraint if exists tawfeex_etat,
 drop constraint if exists tawfeex_fond,drop constraint if exists tawfeex_don,drop constraint if exists tawfeex_medias;
alter table turath_private.market_posts
 add constraint tawfeex_texte check(length(title)<=140 and length(body)<=3000 and (length(btrim(title||body))>=2 or medias<>'[]'::jsonb)),
 add constraint tawfeex_rayon check(rayon in ('','livres','chapelets','tenues','parfums','tapis','calligraphie','audio','artisanat','gouts','cours','services','divers')),
 add constraint tawfeex_etat check(etat in ('','neuf','comme-neuf','bon','use')),
 add constraint tawfeex_fond check(fond between 0 and 24),
 add constraint tawfeex_don check(not don or (net=0 and not question)),
 add constraint tawfeex_medias check(jsonb_typeof(medias)='array' and jsonb_array_length(medias)<=6);
create index if not exists tawfeex_fil on turath_private.market_posts(chaleur desc,id desc) where state='published';
create index if not exists tawfeex_marche on turath_private.market_posts(created desc,id desc) where state='published' and (net>0 or don);
create index if not exists tawfeex_prix on turath_private.market_posts((net+margin),created desc,id desc) where state='published' and (net>0 or don);
create index if not exists tawfeex_epingle on turath_private.market_posts(epingle) where epingle is not null;
create index if not exists tawfeex_recherche on turath_private.market_posts using gin(texte extensions.gin_trgm_ops) where state='published';
create index if not exists tawfeex_sujet on turath_private.market_posts(topic,chaleur desc,id desc) where state='published' and topic<>'';
create index if not exists tawfeex_joints on turath_private.market_posts(id) where medias<>'[]'::jsonb;
create index if not exists tawfeex_signales on turath_private.market_reactions(post) where kind='report';
create unique index if not exists tawfeex_envoi on turath_private.market_posts(author,cle) where cle is not null and state<>'withdrawn';
create index if not exists tawfeex_noms on public.community_profiles using gin(turath_private.plat(display_name) extensions.gin_trgm_ops);

alter table turath_private.market_reactions add column if not exists le timestamptz not null default now();
alter table turath_private.forum_votes add column if not exists le timestamptz not null default now();
alter table turath_private.forum_flags add column if not exists le timestamptz not null default now();
alter table turath_private.forum_follows add column if not exists le timestamptz not null default now();
alter table turath_private.forum_answers
 add column if not exists medias jsonb not null default '[]',
 add column if not exists utiles integer not null default 0,
 add column if not exists cle uuid,
 add column if not exists suspendue boolean not null default false, -- cachée par les signalements, en attente de l'équipe ; « hidden » est vrai aussi, pour les versions plus anciennes de l'application
 add column if not exists verifie timestamptz;
alter table turath_private.forum_answers drop constraint if exists forum_answers_body_check,drop constraint if exists tawfeex_reponse;
alter table turath_private.forum_answers add constraint tawfeex_reponse check(length(body)<=3000 and (length(btrim(body))>=2 or medias<>'[]'::jsonb)
 and jsonb_typeof(medias)='array' and jsonb_array_length(medias)<=3);
create unique index if not exists tawfeex_envoi_reponse on turath_private.forum_answers(author,cle) where cle is not null and not hidden;
create index if not exists tawfeex_joints_reponses on turath_private.forum_answers(id) where medias<>'[]'::jsonb;

-- Les réactions à une réponse, sur un seul niveau.
create table if not exists turath_private.forum_replies(
 id uuid primary key default gen_random_uuid(),
 answer uuid not null references turath_private.forum_answers(id) on delete cascade,
 author uuid not null references public.community_profiles(user_id) on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 1000),
 created timestamptz not null default now(),
 hidden boolean not null default false,
 suspendue boolean not null default false,
 verifie timestamptz,
 cle uuid
);
alter table turath_private.forum_replies add column if not exists cle uuid;
create unique index if not exists tawfeex_envoi_replique on turath_private.forum_replies(author,cle) where cle is not null and not hidden;
create index if not exists forum_replies_answer on turath_private.forum_replies(answer,created);
create index if not exists forum_replies_author on turath_private.forum_replies(author,created);
create table if not exists turath_private.forum_reply_flags(
 reply uuid not null references turath_private.forum_replies(id) on delete cascade,
 actor uuid not null references public.community_profiles(user_id) on delete cascade,
 reason text not null check(length(btrim(reason)) between 2 and 300),
 le timestamptz not null default now(),
 primary key(reply,actor)
);
alter table turath_private.forum_reply_flags add column if not exists le timestamptz not null default now();
create index if not exists forum_reply_flags_actor on turath_private.forum_reply_flags(actor);

-- Les réservations. « mot » dit pourquoi l'étape a changé : qui a annulé, le délai passé, ou une remise déclarée trop tôt.
alter table turath_private.market_orders
 add column if not exists mot text not null default '',
 add column if not exists motif text not null default '',
 add column if not exists rappel timestamptz;                       -- la personne attendue a été relancée, une fois par étape
alter table turath_private.market_orders drop constraint if exists tawfeex_mot;
alter table turath_private.market_orders add constraint tawfeex_mot check(mot in ('','acheteur','vendeur','delai','pas-recu','corrige') and length(motif)<=120);
create index if not exists tawfeex_demandes on turath_private.market_orders(created) where state='requested';
create index if not exists tawfeex_rappels on turath_private.market_orders(changed) where rappel is null and state in ('requested','delivered');

-- L'activité : une ligne par sujet, pas une par geste. Cent personnes qui aiment une publication n'en font qu'une.
create table if not exists turath_private.tawfeex_avis(
 pour uuid not null references public.community_profiles(user_id) on delete cascade,
 sorte text not null,
 objet uuid not null,
 post uuid references turath_private.market_posts(id) on delete cascade,
 acteur uuid references public.community_profiles(user_id) on delete set null,
 le timestamptz not null default now(),
 primary key(pour,sorte,objet)
);
alter table turath_private.tawfeex_avis drop constraint if exists tawfeex_avis_sorte_check;
alter table turath_private.tawfeex_avis add constraint tawfeex_avis_sorte_check check(sorte in ('aime','reponse','replique','utile','choisie','suivi','demande','commande','note','relecture'));
create index if not exists tawfeex_avis_le on turath_private.tawfeex_avis(pour,le desc);
create index if not exists tawfeex_avis_post on turath_private.tawfeex_avis(post);
create index if not exists tawfeex_avis_acteur on turath_private.tawfeex_avis(acteur);
create table if not exists turath_private.tawfeex_vu(
 qui uuid primary key references public.community_profiles(user_id) on delete cascade,
 le timestamptz not null default now()
);
create table if not exists turath_private.tawfeex_membres(
 qui uuid primary key references public.community_profiles(user_id) on delete cascade,
 utiles integer not null default 0
);
create index if not exists tawfeex_membres_utiles on turath_private.tawfeex_membres(utiles desc) where utiles>0;
create index if not exists tawfeex_exclus on turath_private.community_members(user_id) where revoked_at is not null;
alter table turath_private.tawfeex_membres enable row level security;
alter table turath_private.tawfeex_reglages enable row level security;
alter table turath_private.forum_replies enable row level security;
alter table turath_private.forum_reply_flags enable row level security;
alter table turath_private.tawfeex_avis enable row level security;
alter table turath_private.tawfeex_vu enable row level security;

-- Qui peut être lu : un compte confirmé, ni fermé ni exclu. « ouvert » : lisible aussi sans compte.
drop view if exists turath_private.tawfeex_posts,turath_private.tawfeex_reponses,turath_private.tawfeex_auteurs;
create view turath_private.tawfeex_auteurs as
 select a.user_id,a.display_name as nom,a.bio,a.languages,a.directory_visible as annuaire,a.created_at as depuis,
  exists(select from public.scholar_reviews r where r.user_id=a.user_id and r.status='approved') as savant,
  not exists(select from turath_private.closed_authors c where c.user_id=a.user_id) as ouvert
 from public.community_profiles a join auth.users x on x.id=a.user_id
 where x.email_confirmed_at is not null and x.deleted_at is null and (x.banned_until is null or x.banned_until<=now())
  and (exists(select from turath_private.community_members m where m.user_id=a.user_id and m.revoked_at is null)
   or exists(select from turath_private.staff_roles s where s.user_id=a.user_id));
create view turath_private.tawfeex_posts as
 select p.id,p.author,p.title,p.body,p.topic,p.locality,p.question,p.net,p.net+p.margin as total,p.don,p.net>0 or p.don as annonce,p.stock,p.state,p.comment,
  p.etat,p.fond,
  -- Une annonce retirée ne montre plus ses photos une fois sa dernière vente finie : elles sont effacées.
  case when p.state<>'withdrawn' or exists(select from turath_private.market_orders o where o.post=p.id and o.state in ('requested','accepted','delivered')) then p.medias else '[]'::jsonb end as medias,
  p.epingle,p.retouche,p.aimes,p.reponses,p.created,p.chaleur,p.texte,
  case when p.net>0 or p.don then coalesce(nullif(p.rayon,''),'livres') else '' end as rayon,a.nom,a.savant,
  -- Qui réserve ses publications aux membres les ferme toutes, même celles qu'une version plus ancienne avait ouvertes une à une.
  a.ouvert and (p.created>=(select s.public_since from turath_private.open_settings s where s.singleton) or exists(select from turath_private.open_posts o where o.post=p.id)
   or turath_private.tawfeex_exemple(p.author)) as ouvert
 from turath_private.market_posts p join turath_private.tawfeex_auteurs a on a.user_id=p.author;
create view turath_private.tawfeex_reponses as
 select b.id,b.post,b.author,b.body,b.citation,b.created,b.chosen,b.utiles,b.medias,a.nom,a.savant,
  a.ouvert and (b.created>=(select g.reponses_depuis from turath_private.tawfeex_reglages g where g.seul) or turath_private.tawfeex_exemple(b.author)) as ouvert
 from turath_private.forum_answers b join turath_private.tawfeex_auteurs a on a.user_id=b.author
 where not b.hidden;

-- Les comptes d'une publication, refaits à chaque geste : toujours exacts, même si plusieurs personnes agissent ensemble.
create or replace function turath_private.tawfeex_recompte(p_post uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform from turath_private.market_posts where id=p_post for update;
 update turath_private.market_posts p set aimes=n.aimes,reponses=n.reponses,echos=n.aimes+2*n.gardes+3*n.gens from (
  select (select count(*) from turath_private.market_reactions r where r.post=p_post and r.kind='like' and r.actor<>q.author) as aimes,
   (select count(*) from turath_private.market_reactions r where r.post=p_post and r.kind='save' and r.actor<>q.author) as gardes,
   -- Seules les réponses qu'on peut lire : celles d'un membre exclu ne comptent plus.
   (select count(*) from turath_private.tawfeex_reponses b where b.post=p_post) as reponses,
   (select count(distinct b.author) from turath_private.tawfeex_reponses b where b.post=p_post and b.author<>q.author) as gens
  from turath_private.market_posts q where q.id=p_post) n
 where p.id=p_post and (p.aimes,p.reponses,p.echos) is distinct from (n.aimes::int,n.reponses::int,(n.aimes+2*n.gardes+3*n.gens)::int);
end $$;
create or replace function turath_private.tawfeex_merite(p_qui uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 -- Sa ligne d'abord, la somme ensuite : deux mercis au même instant comptent tous les deux.
 insert into turath_private.tawfeex_membres(qui) select c.user_id from public.community_profiles c where c.user_id=p_qui on conflict do nothing;
 perform from turath_private.tawfeex_membres m where m.qui=p_qui for update;
 update turath_private.tawfeex_membres m set utiles=n.n from (select coalesce(sum(b.utiles),0)::integer as n from turath_private.forum_answers b where b.author=p_qui and not b.hidden) n where m.qui=p_qui and m.utiles<>n.n;
end $$;
-- Les abonnés d'une personne, sans les membres exclus.
create or replace function turath_private.tawfeex_abonnes(p_qui uuid) returns bigint language sql stable security definer set search_path='' as $$
 select count(*) from turath_private.forum_follows f where f.author=p_qui and not exists(select from turath_private.community_members m where m.user_id=f.actor and m.revoked_at is not null)
$$;
create or replace function turath_private.tawfeex_avertir(p_pour uuid,p_sorte text,p_objet uuid,p_post uuid,p_acteur uuid) returns void
language sql security definer set search_path='' as $$
 insert into turath_private.tawfeex_avis as t(pour,sorte,objet,post,acteur)
 select p_pour,p_sorte,p_objet,p_post,p_acteur
  where p_pour is distinct from p_acteur and exists(select from public.community_profiles c where c.user_id=p_pour)
   and not exists(select from public.community_blocks b where b.blocker_id=p_pour and b.blocked_id=p_acteur)
 on conflict(pour,sorte,objet) do update set acteur=excluded.acteur,post=excluded.post,le=now()
  -- Aimer, retirer puis aimer encore ne fait pas remonter l'avis.
  where t.sorte not in ('aime','utile','suivi') or t.acteur is distinct from excluded.acteur
$$;
create or replace function turath_private.tawfeex_apres() returns trigger language plpgsql security definer set search_path='' as $$
declare v_auteur uuid; v_post uuid; v_n integer; v_seuil integer:=(select g.signalements from turath_private.tawfeex_reglages g where g.seul);
begin
 if tg_table_name='market_reactions' then
  v_post:=coalesce(new.post,old.post);
  if coalesce(new.kind,old.kind)<>'report' then
   perform turath_private.tawfeex_recompte(v_post);
   if tg_op='INSERT' and new.kind='like' then
    select author into v_auteur from turath_private.market_posts where id=v_post;
    perform turath_private.tawfeex_avertir(v_auteur,'aime',v_post,v_post,new.actor);
   end if;
  elsif tg_op='INSERT' then
   -- Plusieurs membres différents signalent : la publication attend une relecture. Un compte du jour même ne compte pas.
   select count(*) into v_n from turath_private.market_reactions r join turath_private.community_members m on m.user_id=r.actor
    where r.post=v_post and r.kind='report' and m.joined_at<now()-interval '1 day';
   if v_n>=v_seuil then
    -- Ce que publie l'équipe reste en ligne : elle est peut-être seule, et personne d'autre ne pourrait le rétablir. Le signalement attend dans sa file.
    update turath_private.market_posts p set state='paused',comment='Signalée par plusieurs membres. L’équipe la relit.',changed=now()
     where p.id=v_post and p.state='published' and p.verifie is null and not exists(select from turath_private.staff_roles s where s.user_id=p.author);
   end if;
  end if;
 elsif tg_table_name='forum_answers' then
  v_post:=coalesce(new.post,old.post);
  perform turath_private.tawfeex_recompte(v_post);
  if tg_op='DELETE' or (tg_op='UPDATE' and new.hidden<>old.hidden) then perform turath_private.tawfeex_merite(coalesce(new.author,old.author)); end if;
  if tg_op='INSERT' then
   select author into v_auteur from turath_private.market_posts where id=v_post;
   perform turath_private.tawfeex_avertir(v_auteur,'reponse',v_post,v_post,new.author);
  elsif tg_op='UPDATE' and new.chosen and not old.chosen then
   perform turath_private.tawfeex_avertir(new.author,'choisie',new.id,v_post,(select author from turath_private.market_posts where id=v_post));
  end if;
 elsif tg_table_name='forum_votes' then
  update turath_private.forum_answers b set utiles=(select count(*) from turath_private.forum_votes v where v.answer=b.id)
   where b.id=coalesce(new.answer,old.answer) returning b.author,b.post into v_auteur,v_post;
  if found then perform turath_private.tawfeex_merite(v_auteur); if tg_op='INSERT' then perform turath_private.tawfeex_avertir(v_auteur,'utile',new.answer,v_post,new.actor); end if; end if;
 elsif tg_table_name='forum_replies' then
  -- Celui qui a répondu est prévenu, et ceux qui parlent déjà sous cette réponse aussi.
  select b.author,b.post into v_auteur,v_post from turath_private.forum_answers b where b.id=new.answer;
  perform turath_private.tawfeex_avertir(q.qui,'replique',new.answer,v_post,new.author) from (
   select v_auteur as qui union select r.author from turath_private.forum_replies r where r.answer=new.answer and not r.hidden) q;
 elsif tg_table_name='forum_follows' then
  perform turath_private.tawfeex_avertir(new.author,'suivi',new.author,null,new.actor);
 elsif tg_table_name='answer_requests' then
  perform turath_private.tawfeex_avertir(new.target,'demande',new.post,new.post,new.asker);
 elsif tg_table_name='market_orders' then
  if tg_op='DELETE' then
   -- L'acheteur a supprimé son compte : l'article mis de côté pour lui revient en vente.
   if old.state in ('requested','accepted') then update turath_private.market_posts set stock=least(1000,stock+1) where id=old.post; end if;
   return null;
  end if;
  select author into v_auteur from turath_private.market_posts where id=new.post;
  if new.state='cancelled' and new.mot='delai' then
   perform turath_private.tawfeex_avertir(v_auteur,'commande',new.id,new.post,new.buyer); perform turath_private.tawfeex_avertir(new.buyer,'commande',new.id,new.post,v_auteur);
  elsif auth.uid()=new.buyer then perform turath_private.tawfeex_avertir(v_auteur,'commande',new.id,new.post,new.buyer);
  else perform turath_private.tawfeex_avertir(new.buyer,'commande',new.id,new.post,v_auteur); end if;
 elsif tg_table_name='market_reviews' then
  perform turath_private.tawfeex_avertir(new.seller,'note',new.order_id,(select o.post from turath_private.market_orders o where o.id=new.order_id),new.buyer);
 elsif tg_table_name='market_posts' then
  -- Une décision prise par quelqu'un d'autre que l'auteur : validée, autre prix proposé, refusée, suspendue, remise en ligne.
  if new.state<>old.state and new.author is distinct from auth.uid() then perform turath_private.tawfeex_avertir(new.author,'relecture',new.id,new.id,null); end if;
 elsif tg_table_name='community_members' then
  -- Un membre exclu, ou de retour : ses réponses ne se lisent plus, ou se lisent de nouveau. Les comptes suivent.
  perform turath_private.tawfeex_recompte(q.post) from (select distinct b.post from turath_private.forum_answers b where b.author=new.user_id order by b.post) q;
 elsif tg_table_name='forum_flags' then
  select count(*) into v_n from turath_private.forum_flags f join turath_private.community_members m on m.user_id=f.actor
   where f.answer=new.answer and m.joined_at<now()-interval '1 day';
  if v_n>=v_seuil then
   update turath_private.forum_answers b set suspendue=true,hidden=true,chosen=false where b.id=new.answer and b.verifie is null and not b.hidden
     and not exists(select from turath_private.staff_roles s where s.user_id=b.author) returning b.author,b.post into v_auteur,v_post;
   if found then perform turath_private.tawfeex_avertir(v_auteur,'relecture',new.answer,v_post,null); end if;
  end if;
 elsif tg_table_name='forum_reply_flags' then
  select count(*) into v_n from turath_private.forum_reply_flags f join turath_private.community_members m on m.user_id=f.actor
   where f.reply=new.reply and m.joined_at<now()-interval '1 day';
  if v_n>=v_seuil then update turath_private.forum_replies r set suspendue=true where r.id=new.reply and r.verifie is null
    and not exists(select from turath_private.staff_roles s where s.user_id=r.author); end if;
 end if;
 return null;
end $$;
-- Une réservation change d'étape, dans cette version de l'application ou dans une plus ancienne qui ne connaît que les étapes : la relance repart de zéro,
-- la raison de l'étape d'avant ne reste pas accrochée à la suivante, et l'on sait toujours qui a annulé.
create or replace function turath_private.tawfeex_etape() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.state<>old.state then
  new.rappel:=null;
  if (new.mot,new.motif) is not distinct from (old.mot,old.motif) then new.mot:=''; new.motif:=''; end if;
  if new.state='cancelled' and new.mot='' then
   new.mot:=case when auth.uid()=new.buyer then 'acheteur' when auth.uid()=(select p.author from turath_private.market_posts p where p.id=new.post) then 'vendeur' else '' end;
  end if;
 end if;
 return new;
end $$;
drop trigger if exists tawfeex_etape on turath_private.market_orders;
create trigger tawfeex_etape before update of state on turath_private.market_orders for each row execute function turath_private.tawfeex_etape();
do $$ declare t text; quand text; v_suivi boolean:=true; begin
 for t,quand in values ('market_reactions','insert or delete'),('forum_answers','insert or delete or update of hidden,suspendue,chosen'),
  ('forum_votes','insert or delete'),('forum_replies','insert'),('forum_follows','insert'),('answer_requests','insert'),
  ('market_orders','insert or delete or update of state'),('market_reviews','insert'),('market_posts','update of state'),('community_members','update of revoked_at'),
  ('forum_flags','insert'),('forum_reply_flags','insert') loop
  v_suivi:=v_suivi and exists(select from pg_trigger where tgrelid=format('turath_private.%I',t)::regclass and tgname='tawfeex_apres' and tgenabled<>'D');
  execute format('drop trigger if exists tawfeex_apres on turath_private.%I',t);
  execute format('create trigger tawfeex_apres after %s on turath_private.%I for each row execute function turath_private.tawfeex_apres()',quand,t);
 end loop;
 -- Les comptes de ce qui existait avant ces déclencheurs, ou de ce qui a bougé pendant une annulation. Seul ce qui est faux est réécrit.
 -- Une mise à jour les trouve déjà en place : tout est suivi depuis, et une communauté très remplie ne se recompte pas pour rien.
 if not v_suivi then
  perform turath_private.tawfeex_recompte(p.id) from turath_private.market_posts p where p.aimes>0 or p.reponses>0 or p.echos>0
   or exists(select from turath_private.market_reactions r where r.post=p.id) or exists(select from turath_private.forum_answers b where b.post=p.id) order by p.id;
  update turath_private.forum_answers b set utiles=n.n from (select a.id,count(v.actor)::integer as n from turath_private.forum_answers a left join turath_private.forum_votes v on v.answer=a.id group by a.id) n
   where n.id=b.id and b.utiles<>n.n;
  perform turath_private.tawfeex_merite(q.author) from (select distinct author from turath_private.forum_answers union select qui from turath_private.tawfeex_membres) q;
 end if;
end $$;

-- Les photos, les voix et les vidéos vivent dans un espace de fichiers, hors de la base. Chacun ne dépose que dans son dossier ;
-- le nom est tiré au hasard et un fichier ne se remplace pas. Toute personne qui a l'adresse d'un fichier peut l'ouvrir.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('tawfeex','tawfeex',true,8388608,array['image/webp','image/jpeg','audio/webm','audio/mp4','video/mp4','video/webm'])
 on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create or replace function turath_private.tawfeex_depot() returns boolean language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); g turath_private.tawfeex_reglages; v_n bigint; v_o bigint;
begin
 if u is null or not turath_private.is_member() or not exists(select from public.community_profiles c join auth.users x on x.id=c.user_id
   where c.user_id=u and x.email_confirmed_at is not null and x.deleted_at is null and (x.banned_until is null or x.banned_until<=now())) then return false; end if;
 select * into g from turath_private.tawfeex_reglages where seul;
 select count(*) filter(where o.created_at>now()-interval '1 day'),coalesce(sum((o.metadata->>'size')::bigint),0) into v_n,v_o
  from storage.objects o where o.bucket_id='tawfeex' and o.name collate "C">=u||'/' and o.name collate "C"<u||'0';
 -- Une photo compte deux fichiers, la petite et la grande.
 if v_n>=80 or v_o>=g.membre_octets then return false; end if;
 -- Loin du plafond, le dernier relevé suffit. Tout près, on recompte à chaque dépôt.
 if g.fichiers_pris<g.fichiers_octets/10*9 and g.fichiers_vus>now()-interval '2 days' then return true; end if;
 return (select coalesce(sum((o.metadata->>'size')::bigint),0) from storage.objects o where o.bucket_id='tawfeex')<g.fichiers_octets;
end $$;
drop policy if exists tawfeex_deposer on storage.objects;
drop policy if exists tawfeex_retrouver on storage.objects;
drop policy if exists tawfeex_effacer on storage.objects;
create policy tawfeex_deposer on storage.objects for insert to authenticated with check(bucket_id='tawfeex'
 and split_part(name,'/',1)=(select auth.uid())::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg|webm|m4a|mp4)$' and (select turath_private.tawfeex_depot()));
create policy tawfeex_retrouver on storage.objects for select to authenticated using(bucket_id='tawfeex'
 and (split_part(name,'/',1)=(select auth.uid())::text or (select turath_private.can_moderate())));

-- Ce qui est joint : i, une photo (p petite, g grande) ; v, une voix (s secondes, o l'onde) ; f, une vidéo (a son image fixe).
-- Seuls les fichiers réellement déposés par l'auteur sont acceptés, et seuls les champs connus sont gardés. Un compte d'exemple peut aussi garder les images livrées avec l'application.
create or replace function turath_private.tawfeex_joindre(p jsonb,u uuid,p_max integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare e jsonb; r jsonb:='[]'; v_noms text[]:='{}'; v_voix integer:=0; v_film integer:=0;
 v_nom text:='^('||u||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'||case when turath_private.tawfeex_exemple(u) then '|exemples/[a-z0-9-]{1,40}' else '' end||')\.';
begin
 if p is null or p='null'::jsonb or p='[]'::jsonb then return r; end if;
 if jsonb_typeof(p)<>'array' or jsonb_array_length(p)>p_max or octet_length(p::text)>8000 then raise exception 'medias' using errcode='22023'; end if;
 for e in select value from jsonb_array_elements(p) loop
  if e->>'t'='i' and e->>'p' ~ (v_nom||'(webp|jpg)$') and e->>'g' ~ (v_nom||'(webp|jpg)$') and e->>'w' ~ '^[1-9][0-9]{0,4}$' and e->>'h' ~ '^[1-9][0-9]{0,4}$'
   and e->>'c' ~ '^#[0-9a-f]{6}$' then
   r:=r||jsonb_build_object('t','i','p',e->>'p','g',e->>'g','w',(e->>'w')::int,'h',(e->>'h')::int,'c',e->>'c');
   v_noms:=v_noms||case when e->>'p'=e->>'g' and e->>'p' like 'exemples/%' then array[e->>'p'] else array[e->>'p',e->>'g'] end;
  elsif e->>'t'='v' and e->>'p' ~ (v_nom||'(webm|m4a|mp4)$') and e->>'s' ~ '^[1-9][0-9]{0,2}$' and (e->>'s')::int<=180 and e->>'o' ~ '^[0-9a-z]{8,64}$' then
   r:=r||jsonb_build_object('t','v','p',e->>'p','s',(e->>'s')::int,'o',e->>'o'); v_noms:=v_noms||(e->>'p'); v_voix:=v_voix+1;
  elsif e->>'t'='f' and e->>'p' ~ (v_nom||'(webm|mp4)$') and e->>'a' ~ (v_nom||'(webp|jpg)$') and e->>'s' ~ '^[1-9][0-9]{0,2}$' and (e->>'s')::int<=180
   and e->>'w' ~ '^[1-9][0-9]{0,4}$' and e->>'h' ~ '^[1-9][0-9]{0,4}$' then
   r:=r||jsonb_build_object('t','f','p',e->>'p','a',e->>'a','s',(e->>'s')::int,'w',(e->>'w')::int,'h',(e->>'h')::int); v_noms:=v_noms||array[e->>'p',e->>'a']; v_film:=v_film+1;
  else raise exception 'medias' using errcode='22023'; end if;
 end loop;
 if v_voix>1 or v_film>1 or (select count(distinct n) from unnest(v_noms) n)<>cardinality(v_noms)
  or (select count(*) from storage.objects o where o.bucket_id='tawfeex' and o.name collate "C"=any(v_noms))<>(select count(*) from unnest(v_noms) n where n not like 'exemples/%') then
  raise exception 'medias' using errcode='22023'; end if;
 return r;
end $$;
create or replace function turath_private.tawfeex_fichiers(p jsonb) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(f),'[]') from jsonb_array_elements(p) e cross join lateral unnest(array[e->>'p',e->>'g',e->>'a']) f where f is not null
$$;
-- Les fichiers qui servent encore. Une annonce retirée garde ses photos tant qu'une réservation est en cours ; une réponse suit sa publication, mais si quelqu'un l'a signalée elle attend d'abord l'équipe.
create or replace view turath_private.tawfeex_utiles as
 select z.author,f.nom from turath_private.market_posts z cross join lateral jsonb_array_elements_text(turath_private.tawfeex_fichiers(z.medias)) f(nom) where z.medias<>'[]'::jsonb
   and (z.state<>'withdrawn' or exists(select from turath_private.market_orders o where o.post=z.id and o.state in ('requested','accepted','delivered')))
 union all select b.author,f.nom from turath_private.forum_answers b cross join lateral jsonb_array_elements_text(turath_private.tawfeex_fichiers(b.medias)) f(nom) where b.medias<>'[]'::jsonb
   and (not b.hidden or b.suspendue) and (exists(select from turath_private.market_posts z where z.id=b.post and z.state<>'withdrawn') or exists(select from turath_private.forum_flags s where s.answer=b.id));
-- Un fichier encore montré ne s'efface pas, même demandé par erreur.
create or replace function turath_private.tawfeex_montre(p_nom text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from turath_private.tawfeex_utiles t where t.author=case when p_nom ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/' then split_part(p_nom,'/',1)::uuid end and t.nom=p_nom)
$$;
create policy tawfeex_effacer on storage.objects for delete to authenticated using(bucket_id='tawfeex'
 and (split_part(name,'/',1)=(select auth.uid())::text or (select turath_private.can_moderate())) and not turath_private.tawfeex_montre(name));
-- Parmi ces fichiers, ceux que plus rien ne montre : les seuls qu'on efface.
create or replace function turath_private.tawfeex_libres(p jsonb,u uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(f),'[]') from jsonb_array_elements_text(p) f where f not like 'exemples/%' and not exists(select from turath_private.tawfeex_utiles t where t.author=u and t.nom=f)
$$;
-- Les fichiers d'un membre qui ne servent plus, après un jour : un envoi interrompu, un retrait fait sans réseau, une vente finie après le retrait de l'annonce.
-- Le serveur ne peut pas effacer un fichier lui-même : le téléphone du membre le fait en ouvrant Tawfeex.
create or replace function turath_private.tawfeex_inutiles(u uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with utiles as materialized (select t.nom from turath_private.tawfeex_utiles t where t.author=u)
 select coalesce(jsonb_agg(q.name),'[]') from (select o.name from storage.objects o where o.bucket_id='tawfeex' and o.name collate "C">=u||'/' and o.name collate "C"<u||'0' and o.created_at<now()-interval '1 day'
   and not exists(select from utiles where utiles.nom=o.name) order by o.created_at limit 100) q
$$;
-- Les comptes actifs depuis trente jours, comme l'hébergeur les compte : une session qui a servi, ou une connexion, même refermée depuis.
create or replace function turath_private.tawfeex_actifs() returns integer language plpgsql stable security definer set search_path='' as $$
declare v integer;
begin
 if to_regclass('auth.sessions') is null then select count(*) into v from auth.users where last_sign_in_at>now()-interval '30 days' and not turath_private.tawfeex_exemple(id); return v; end if;
 execute 'select count(*) from auth.users u where not turath_private.tawfeex_exemple(u.id) and (u.last_sign_in_at>now()-interval ''30 days'' or u.id in (select s.user_id from auth.sessions s where greatest(s.created_at,s.refreshed_at::timestamptz)>now()-interval ''30 days''))' into v;
 return v;
end $$;
-- La place prise par tous les fichiers et le nombre de comptes actifs se relèvent de temps en temps, d'autant moins souvent qu'ils sont nombreux : les compter un par un à chaque dépôt finirait par faire attendre tout le monde.
create or replace function turath_private.tawfeex_relever() returns void language plpgsql volatile security definer set search_path='' as $$
begin
 perform from turath_private.tawfeex_reglages g where g.seul and (g.fichiers_vus is null or g.fichiers_vus<now()-make_interval(mins=>10+least(greatest(g.fichiers_nombre,g.actifs)/1000,1400))) for update skip locked;
 if found then
  update turath_private.tawfeex_reglages g set fichiers_pris=q.octets,fichiers_nombre=q.n,fichiers_vus=now(),actifs=turath_private.tawfeex_actifs()
   from (select count(*)::integer as n,coalesce(sum((o.metadata->>'size')::bigint),0) as octets from storage.objects o where o.bucket_id='tawfeex') q where g.seul;
 end if;
end $$;
-- Une demande restée sans réponse : la personne attendue est relancée après deux jours ; après le délai, l'article revient en vente et les deux sont prévenus.
-- Le délai ne tombe jamais sur quelqu'un qui n'a pas été relancé : une demande plus vieille que Tawfeex, ou oubliée pendant que personne n'ouvrait l'application, garde trois jours après sa relance.
-- Personne n'a besoin de s'en occuper : chaque membre qui ouvre Tawfeex fait avancer les plus anciennes. Celles des comptes d'exemple attendent qui les essaie.
create or replace function turath_private.tawfeex_delais() returns void language plpgsql volatile security definer set search_path='' as $$
declare o record; v_jours integer:=(select g.delai_jours from turath_private.tawfeex_reglages g where g.seul);
begin
 for o in select z.id,z.post from turath_private.market_orders z where z.state='requested' and z.created<now()-make_interval(days=>v_jours)
   and z.rappel<now()-make_interval(days=>v_jours-2) and not turath_private.tawfeex_exemple(z.buyer) order by z.created limit 20 loop
  -- Une annonce qu'un autre geste tient en ce moment attend le passage suivant.
  perform from turath_private.market_posts where id=o.post for update skip locked;
  if found then
   update turath_private.market_orders set state='cancelled',mot='delai',motif='',changed=now() where id=o.id and state='requested';
   if found then update turath_private.market_posts set stock=least(1000,stock+1) where id=o.post; end if;
  end if;
 end loop;
 for o in select z.id,z.post,z.buyer,z.state,p.author from turath_private.market_orders z join turath_private.market_posts p on p.id=z.post
   where z.rappel is null and z.state in ('requested','delivered') and z.changed<now()-interval '2 days' and not turath_private.tawfeex_exemple(z.buyer) order by z.changed limit 20 for update of z skip locked loop
  update turath_private.market_orders set rappel=now() where id=o.id;
  if o.state='requested' then perform turath_private.tawfeex_avertir(o.author,'commande',o.id,o.post,o.buyer);
  else perform turath_private.tawfeex_avertir(o.buyer,'commande',o.id,o.post,o.author); end if;
 end loop;
 perform turath_private.tawfeex_relever();
end $$;

-- Les cartes du fil, dans l'ordre demandé. Les champs vides sont omis : une page de fil tient en quelques Ko.
-- k q question, p partage, a annonce · t titre · x texte · lg coupé · s sujet · v ville · r rayon · e état · px prix · dn à donner · st stock · f fond
-- nt ce que reçoit le vendeur, dm les demandes et rv les réservations en cours, pour lui seul · m photos et voix · am anciennes photos · le date · mo retouchée
-- j j'aime · n réponses · jm gm sm les gestes du lecteur · et l'étape quand elle n'est pas en ligne · mr la meilleure réponse
create or replace function turath_private.tawfeex_cartes(p_ids uuid[],u uuid,p_bloques uuid[],p_entier boolean) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',p.id,'a',p.author,'nom',p.nom,'sv',nullif(p.savant,false),
  'k',case when p.question then 'q' when p.annonce then 'a' else 'p' end,'t',nullif(p.title,''),
  'x',nullif(case when p_entier then p.body else left(p.body,360) end,''),'lg',nullif(not p_entier and length(p.body)>360,false),
  's',nullif(p.topic,''),'v',nullif(p.locality,''),'r',nullif(p.rayon,''),'e',nullif(p.etat,''),'px',nullif(p.total,0),'dn',nullif(p.don,false),
  'st',case when p.annonce then p.stock end,'f',nullif(p.fond,0),'m',nullif(p.medias,'[]'::jsonb),
  'am',case when u is not null then (select jsonb_array_length(x.files) from turath_private.market_media x where x.post=p.id) end,
  'le',extract(epoch from p.created)::bigint,'mo',nullif(p.retouche is not null,false),'j',nullif(p.aimes,0),'n',nullif(p.reponses,0),
  'ep',nullif(coalesce(p.epingle>now(),false),false),
  'jm',nullif(exists(select from turath_private.market_reactions r where r.post=p.id and r.actor=u and r.kind='like'),false),
  'gm',nullif(exists(select from turath_private.market_reactions r where r.post=p.id and r.actor=u and r.kind='save'),false),
  'sm',nullif(exists(select from turath_private.forum_follows f where f.actor=u and f.author=p.author),false),
  'et',case when p.state<>'published' then p.state end,'co',case when p.author=u then nullif(p.comment,'') end,
  'pr',case when p.author=u then not p.ouvert end,'nt',case when p.author=u then nullif(p.net,0) end,
  'dm',case when p.author=u and p.annonce then nullif((select count(*) from turath_private.market_orders o where o.post=p.id and o.state='requested'),0) end,
  'rv',case when p.author=u and p.annonce then nullif((select count(*) from turath_private.market_orders o where o.post=p.id and o.state in ('accepted','delivered')),0) end,
  'mr',case when p.reponses>0 and not p.annonce and not p_entier then (select jsonb_strip_nulls(jsonb_build_object('id',b.id,'a',b.author,'nom',b.nom,'sv',nullif(b.savant,false),
    'x',nullif(left(b.body,220),''),'vx',(select (m->>'s')::int from jsonb_array_elements(b.medias) m where m->>'t'='v' limit 1),'u',nullif(b.utiles,0),'ch',nullif(b.chosen,false)))
   from turath_private.tawfeex_reponses b where b.post=p.id and (u is not null or b.ouvert) and b.author<>all(p_bloques)
   order by b.chosen desc,b.utiles desc,b.savant desc,b.created limit 1) end
 )) order by i.n),'[]')
 from unnest(p_ids) with ordinality i(id,n) join turath_private.tawfeex_posts p on p.id=i.id
$$;
create or replace function turath_private.tawfeex_paroles(p_ids uuid[],u uuid,p_bloques uuid[]) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',b.id,'a',b.author,'nom',b.nom,'sv',nullif(b.savant,false),'x',nullif(b.body,''),'c',nullif(b.citation,''),
  'm',nullif(b.medias,'[]'::jsonb),'le',extract(epoch from b.created)::bigint,'u',nullif(b.utiles,0),'ch',nullif(b.chosen,false),
  'um',nullif(exists(select from turath_private.forum_votes v where v.answer=b.id and v.actor=u),false),
  'rn',nullif(s.n,0),'rs',nullif(s.premieres,'[]'::jsonb))) order by i.n),'[]')
 from unnest(p_ids) with ordinality i(id,n) join turath_private.tawfeex_reponses b on b.id=i.id
 cross join lateral (select count(*) as n,coalesce(jsonb_agg(jsonb_build_object('id',r.id,'a',r.author,'nom',a.nom,'x',r.body,'le',extract(epoch from r.created)::bigint)
   order by r.created,r.id) filter(where r.rang<=2),'[]') as premieres
  from (select z.*,row_number() over(order by z.created,z.id) as rang from turath_private.forum_replies z where z.answer=b.id and not z.hidden and not z.suspendue
    and z.author<>all(p_bloques)) r join turath_private.tawfeex_auteurs a on a.user_id=r.author
  where u is not null or (a.ouvert and (r.created>=(select g.reponses_depuis from turath_private.tawfeex_reglages g where g.seul) or turath_private.tawfeex_exemple(r.author)))) s
$$;
-- Les réservations, vues par l'acheteur ou par le vendeur : t p l'annonce et sa photo · ps son étape quand elle n'est plus en ligne · vd c'est moi qui vends · a nom l'autre personne
-- px ce que paie l'acheteur · nt ce que reçoit le vendeur, pour lui seul · et l'étape · mot co pourquoi · toi c'est à moi d'agir · rap déjà relancée · j les jours qui restent pour répondre · ec on peut s'écrire · av l'avis laissé
create or replace function turath_private.tawfeex_commandes(p_ids uuid[],u uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',o.id,'post',p.id,'t',coalesce(nullif(p.title,''),left(p.body,80)),'r',case when p.rayon='' then 'livres' else p.rayon end,
   'p',case when p.state<>'withdrawn' or exists(select from turath_private.market_orders x where x.post=p.id and x.state in ('requested','accepted','delivered')) then (select e from jsonb_array_elements(p.medias) e where e->>'t' in ('i','f') limit 1) end,'ps',nullif(p.state,'published'),
   'vd',nullif(p.author=u,false),'a',w.autre,'nom',c.display_name,'px',nullif(o.net+o.margin,0),'dn',nullif(o.net=0,false),'nt',case when p.author=u then nullif(o.net,0) end,
   'et',o.state,'mot',nullif(o.mot,''),'co',nullif(o.motif,''),'le',extract(epoch from o.created)::bigint,'ch',extract(epoch from o.changed)::bigint,
   'toi',nullif(case when p.author=u then o.state in ('requested','accepted') else o.state='delivered' end,false),'rap',nullif(o.rappel is not null and o.state in ('requested','delivered'),false),
   'j',case when o.state='requested' then greatest(0,ceil(extract(epoch from greatest(o.created+make_interval(days=>g.delai_jours),coalesce(o.rappel,now())+make_interval(days=>g.delai_jours-2))-now())/86400))::integer end,
   'ec',nullif(turath_private.can_contact(w.autre),false),
   'av',(select jsonb_build_object('n',v.stars,'x',v.body) from turath_private.market_reviews v where v.order_id=o.id))) order by i.n),'[]')
 from unnest(p_ids) with ordinality i(id,n) join turath_private.market_orders o on o.id=i.id join turath_private.market_posts p on p.id=o.post and u in (o.buyer,p.author)
  cross join (select z.delai_jours from turath_private.tawfeex_reglages z where z.seul) g cross join lateral (select case when p.author=u then o.buyer else p.author end as autre) w left join public.community_profiles c on c.user_id=w.autre
$$;
-- Les avis qui parlent encore de quelque chose : un j'aime retiré, une réponse effacée ou une personne bloquée n'en laissent pas, ni une publication qu'on ne peut plus ouvrir.
-- « qui » est quelqu'un de toujours là : la dernière personne qui a fait le geste, sinon la plus récente des autres, et alors à sa date à elle : ce qu'on avait déjà vu ne redevient pas nouveau.
-- Une vente garde le nom de l'autre, même exclu depuis. La pastille et la page Activité passent toutes deux par ici : elles disent toujours le même nombre.
create or replace function turath_private.tawfeex_avis_de(u uuid,p_bloques uuid[],p_depuis timestamptz,p_max integer)
returns table(sorte text,objet uuid,post uuid,qui uuid,le timestamptz) language sql stable security definer set search_path='' as $$
 select t.sorte,t.objet,t.post,q.qui,q.le from turath_private.tawfeex_avis t left join turath_private.market_posts p on p.id=t.post
  -- La dernière personne, si elle est toujours là et n'a pas repris son geste.
  cross join lateral (select t.acteur<>all(p_bloques) and (t.sorte in ('commande','note') or exists(select from turath_private.tawfeex_auteurs a where a.user_id=t.acteur)) and case t.sorte
    when 'aime' then exists(select from turath_private.market_reactions r where r.post=t.objet and r.actor=t.acteur and r.kind='like')
    when 'reponse' then exists(select from turath_private.forum_answers b where b.post=t.objet and b.author=t.acteur and not b.hidden)
    when 'utile' then exists(select from turath_private.forum_votes v join turath_private.forum_answers b on b.id=v.answer and not b.hidden where v.answer=t.objet and v.actor=t.acteur)
    when 'suivi' then exists(select from turath_private.forum_follows f where f.author=u and f.actor=t.acteur)
    when 'replique' then exists(select from turath_private.forum_replies r join turath_private.forum_answers b on b.id=r.answer and not b.hidden where r.answer=t.objet and r.author=t.acteur and not r.hidden and not r.suspendue)
    when 'choisie' then exists(select from turath_private.forum_answers b where b.id=t.objet and b.chosen and not b.hidden)
    else t.sorte<>'relecture' end as oui) l
  -- Sinon, quelqu'un d'autre.
  left join lateral (select z.qui,z.le from (
    (select r.actor as qui,r.le from turath_private.market_reactions r where t.sorte='aime' and l.oui is not true and r.post=t.objet and r.kind='like' order by r.le desc,r.actor limit 50)
    union all (select b.author,b.created from turath_private.forum_answers b where t.sorte='reponse' and l.oui is not true and b.post=t.objet and not b.hidden order by b.created desc,b.author limit 50)
    union all (select v.actor,v.le from turath_private.forum_votes v join turath_private.forum_answers b on b.id=v.answer and not b.hidden where t.sorte='utile' and l.oui is not true and v.answer=t.objet order by v.le desc,v.actor limit 50)
    union all (select f.actor,f.le from turath_private.forum_follows f where t.sorte='suivi' and l.oui is not true and f.author=u order by f.le desc,f.actor limit 50)
    union all (select r.author,r.created from turath_private.forum_replies r join turath_private.forum_answers b on b.id=r.answer and not b.hidden
      where t.sorte='replique' and l.oui is not true and r.answer=t.objet and not r.hidden and not r.suspendue order by r.created desc,r.author limit 50)) z
   where z.qui<>u and z.qui<>all(p_bloques) and exists(select from turath_private.tawfeex_auteurs a where a.user_id=z.qui) order by z.le desc,z.qui limit 1) w on true
  cross join lateral (select case when l.oui then t.acteur else w.qui end as qui,case when l.oui or t.sorte='relecture' then t.le else least(w.le,t.le) end as le) q
  -- Ce que cette personne peut ouvrir : ce qu'elle a publié, et ce que publient ceux qui sont toujours là et qu'aucun blocage ne sépare d'elle.
  cross join lateral (select case when p.author=u then p.state<>'withdrawn' else p.state='published' and p.author<>all(p_bloques) and exists(select from turath_private.tawfeex_auteurs a where a.user_id=p.author) end as oui) y
 where t.pour=u and (p_depuis is null or t.le>p_depuis and q.le>p_depuis) and case t.sorte
   when 'relecture' then y.oui and (t.objet<>t.post or p.author=u)
   when 'commande' then q.qui is not null and exists(select from turath_private.market_orders o where o.id=t.objet)
   when 'note' then q.qui is not null and exists(select from turath_private.market_reviews v where v.order_id=t.objet)
   else q.qui is not null and (t.post is null or y.oui) end
 order by q.le desc,t.objet limit p_max
$$;
-- Rien ne correspond exactement : les publications récentes dont les mots ressemblent le plus à ceux qu'on a tapés. Un mot de moins de quatre lettres ressemble à tout : on ne devine rien.
create or replace function turath_private.tawfeex_proches(p_q text,u uuid,p_bloques uuid[],p_annonces boolean,p_sujet text) returns uuid[] language sql stable security definer set search_path='' as $$
 with mots as materialized (select m from regexp_split_to_table(turath_private.plat(left(p_q,100)),'[^[:alnum:]]+') m where length(m)>=4 order by length(m) desc,m limit 3)
 select coalesce(array_agg(z.id order by turath_private.tawfeex_exemple(z.author),z.s desc,z.chaleur desc),'{}') from (select y.id,y.author,y.chaleur,y.s from (
   select p.id,p.author,p.chaleur,(select min(extensions.word_similarity(m,left(p.texte,300))) from mots) as s
    from turath_private.tawfeex_posts p where p.id in (select q.id from turath_private.market_posts q where q.state='published' and (not p_annonces or q.net>0 or q.don) order by q.created desc limit 2000)
     and (u is not null or p.ouvert) and p.author<>all(p_bloques) and (not p_annonces or p.stock>0) and (p_sujet='' or p.topic=p_sujet) and exists(select from mots)) y
  where y.s>=0.45 order by turath_private.tawfeex_exemple(y.author),y.s desc,y.chaleur desc limit 8) z
$$;

-- Ce qu'on signale hors des publications : un profil, une annonce de savant, un message privé. Du message privé, l'équipe ne lit que celui-là, copié au moment du signalement.
-- Chacun est relu par quelqu'un d'autre : ni ce qu'on a signalé soi-même, ni ce qui nous concerne.
create or replace function turath_private.tawfeex_plaintes(u uuid) returns table(id uuid,quoi text,cible uuid,qui uuid,motif text,le timestamptz) language sql stable security definer set search_path='' as $$
 select q.* from (select r.id,case r.target_type when 'profile' then 'membre' when 'listing' then 'savant' else 'message' end as quoi,r.target_id,
   case r.target_type when 'profile' then r.target_id when 'listing' then (select l.owner_id from public.scholar_listings l where l.id=r.target_id)
    else (select e.sender_id from public.report_evidence e where e.report_id=r.id) end as qui,r.reason,r.created_at
  from public.community_reports r where r.reporter_id<>u and not exists(select from public.report_reviews w where w.report_id=r.id and w.status<>'in_review')) q
 where q.qui is distinct from u
$$;
-- Ce qui attend l'équipe, pour qu'elle le voie sans ouvrir chaque file. Rien pour les autres membres.
create or replace function turath_private.tawfeex_a_faire(u uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('relire',
   (select count(distinct r.post) from turath_private.market_reactions r join turath_private.market_posts p on p.id=r.post where r.kind='report' and p.state in ('published','paused') and p.author<>u)
   +(select count(distinct f.answer) from turath_private.forum_flags f join turath_private.forum_answers b on b.id=f.answer where (not b.hidden or b.suspendue) and b.author<>u)
   +(select count(distinct f.reply) from turath_private.forum_reply_flags f join turath_private.forum_replies z on z.id=f.reply where not z.hidden and z.author<>u)
   +(select count(distinct (x.quoi,x.cible)) from turath_private.tawfeex_plaintes(u) x),
  'valider',case when s.role in ('admin','super_admin') then (select count(*) from turath_private.market_posts p where p.state='pending' and p.author<>u) else 0 end)
 from turath_private.staff_roles s where s.user_id=u
$$;

-- La lecture, avec ou sans compte. u vaut null pour un visiteur.
-- L'hébergeur arrondit les nombres à quinze chiffres : la place où reprendre une liste doit garder les siens, sinon une publication revient d'une page à l'autre.
-- Chaque demande est préparée pour ses propres mots : sans cela, quelques recherches de deux lettres ralentiraient toutes celles qui suivent.
-- Une liste reprend après la dernière publication vue. Celle qui monte pendant la lecture n'y revient pas : c'est le propre d'un fil vivant, elle sera en tête à la prochaine ouverture.
-- Le fil, le Marché et la recherche donnent d'abord tout ce que publient les vrais membres, puis les exemples : ils ne passent devant personne. La place où reprendre dit alors « 1 » en dernier.
create or replace function turath_private.tawfeex_lire(p_action text,d jsonb,u uuid) returns jsonb language plpgsql volatile security definer
 set search_path='' set extra_float_digits=1 set plan_cache_mode='force_custom_plan' as $$
declare v_bloques uuid[]:='{}'; v_n integer:=least(30,greatest(1,coalesce((d->>'n')::integer,16))); v_de integer:=least(3000,greatest(0,coalesce((d->>'de')::integer,0)));
 v_id uuid; v_ids uuid[]; v_vals double precision[]; v_mode text; v_sujet text:=btrim(coalesce(d->>'s','')); v_val double precision; v_cur uuid; v_prix integer; v_ligne turath_private.tawfeex_posts;
 v_mots text[]; v_mot text; v_q text; v_ville text; v_rayon text; v_tri text; v_noms uuid[]; v jsonb; r jsonb;
 v_ex uuid[]:=turath_private.tawfeex_exemples(); v_tour integer;
 -- Les quatre listes n'apportent d'exemples qu'à un écran qui les demande : ceux d'avant ne connaissent ni leur mention, ni leurs images. Une page ouverte exprès se lit toujours.
 v_veut boolean:=coalesce(d->>'ex',case when p_action in ('accueil','fil','marche','chercher') then '0' else '1' end)<>'0'; v_cache jsonb:=jsonb_build_object('ex',v_veut::integer); v_i uuid[]; v_c double precision[];
begin
 if u is not null then
  select coalesce(array_agg(case when blocker_id=u then blocked_id else blocker_id end),'{}') into v_bloques from public.community_blocks where u in (blocker_id,blocked_id);
 end if;
 -- L'équipe montre ou cache les exemples à tous, et chacun peut les masquer sur son appareil. Eux se voient toujours entre eux.
 if turath_private.tawfeex_exemple(u) is not true and not (v_veut and (select g.exemples from turath_private.tawfeex_reglages g where g.seul)) then v_bloques:=v_bloques||v_ex; end if;
 if p_action='accueil' then
  r:=turath_private.tawfeex_lire('fil',jsonb_build_object('mode','toi','n',v_n)||v_cache,u)
   ||jsonb_build_object('marche',turath_private.tawfeex_lire('marche','{"n":8}'||v_cache,u)->'posts','themes',turath_private.tawfeex_lire('themes',v_cache,u));
  if u is not null then r:=r||jsonb_build_object('membres',turath_private.tawfeex_lire('membres','{"n":8,"ex":0}',u),'pouls',turath_private.tawfeex_lire('pouls',v_cache,u))
    ||jsonb_strip_nulls(jsonb_build_object('menage',nullif(turath_private.tawfeex_inutiles(u),'[]'::jsonb))); end if;
  -- L'équipe voit monter ce qui se remplit sans avoir à ouvrir la page de santé.
  if exists(select from turath_private.staff_roles s where s.user_id=u and s.role in ('admin','super_admin')) then r:=r||jsonb_build_object('plein',turath_private.tawfeex_plein()); end if;
  return r||case when turath_private.tawfeex_au_doigt() then '{"doigt":true}'::jsonb else '{}'::jsonb end
   ||case when (select g.exemples from turath_private.tawfeex_reglages g where g.seul) then '{}'::jsonb else '{"ex":0}'::jsonb end;
 elsif p_action='fil' then
  v_mode:=coalesce(d->>'mode','toi');
  if v_mode not in ('toi','recents','questions','sans-reponse','partages','suivis','gardes','auteur','miens') then raise exception 'mode' using errcode='22023'; end if;
  if u is null and v_mode in ('suivis','gardes','miens') then raise insufficient_privilege; end if;
  v_id:=(d->>'a')::uuid; v_val:=(d->'apres'->>0)::double precision; v_cur:=(d->'apres'->>1)::uuid;
  if v_mode='suivis' then v_noms:=array(select f.author from turath_private.forum_follows f where f.actor=u); end if;
  if v_mode='miens' then
   select array_agg(q.id order by q.cle desc,q.id desc),array_agg(q.cle order by q.cle desc,q.id desc) into v_ids,v_vals from (
    select p.id,extract(epoch from p.created)::double precision as cle from turath_private.market_posts p where p.author=u and p.state<>'withdrawn'
     and (v_val is null or (extract(epoch from p.created)::double precision,p.id)<(v_val,v_cur))
     order by p.created desc,p.id desc limit v_n+1) q;
  else
   for v_tour in coalesce((d->'apres'->>2)::integer,0)..1 loop
   if v_mode in ('toi','questions','partages') then
   select array_agg(q.id order by q.cle desc,q.id desc),array_agg(q.cle order by q.cle desc,q.id desc) into v_i,v_c from (
    select p.id,p.chaleur as cle from turath_private.tawfeex_posts p where p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques)
     and case when v_tour=1 then p.author=any(v_ex) else p.author<>all(v_ex) end
     and (v_mode<>'questions' or p.question) and (v_mode<>'partages' or not (p.question or p.annonce)) and (v_sujet='' or p.topic=v_sujet)
     -- Une publication épinglée est déjà en tête : elle ne revient pas plus bas.
     and (v_mode<>'toi' or v_sujet<>'' or p.epingle is null or p.epingle<=now())
     and (v_val is null or (p.chaleur,p.id)<(v_val,v_cur)) order by p.chaleur desc,p.id desc limit v_n+1-coalesce(cardinality(v_ids),0)) q;
   else
   select array_agg(q.id order by q.cle desc,q.id desc),array_agg(q.cle order by q.cle desc,q.id desc) into v_i,v_c from (
    select p.id,extract(epoch from p.created)::double precision as cle from turath_private.tawfeex_posts p where p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques)
     and case when v_tour=1 then p.author=any(v_ex) else p.author<>all(v_ex) end and (v_mode<>'auteur' or p.author=v_id) and (v_mode<>'sans-reponse' or (p.question and p.reponses=0)) and (v_sujet='' or p.topic=v_sujet)
     and (v_mode<>'suivis' or p.author=any(v_noms))
     and (v_mode<>'gardes' or exists(select from turath_private.market_reactions x where x.post=p.id and x.actor=u and x.kind='save'))
     and (coalesce(d->>'k','')='' or d->>'k'=case when p.question then 'q' when p.annonce then 'a' else 'p' end)
     and (v_val is null or (extract(epoch from p.created)::double precision,p.id)<(v_val,v_cur)) order by p.created desc,p.id desc limit v_n+1-coalesce(cardinality(v_ids),0)) q;
   end if;
   v_ids:=coalesce(v_ids,'{}')||coalesce(v_i,'{}'); v_vals:=coalesce(v_vals,'{}')||coalesce(v_c,'{}');
   exit when cardinality(v_ids)>v_n; v_val:=null; v_cur:=null;
   end loop;
  end if;
  v:=case when cardinality(v_ids)>v_n then jsonb_build_array(v_vals[v_n],v_ids[v_n])||case when exists(select from turath_private.market_posts p where p.id=v_ids[v_n] and p.author=any(v_ex)) then '[1]'::jsonb else '[]' end end;
  v_ids:=coalesce(v_ids[1:v_n],'{}');
  if v_mode='toi' and coalesce(d->'apres','null')='null'::jsonb and v_sujet='' then
   v_ids:=array(select p.id from turath_private.tawfeex_posts p where p.epingle>now() and p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques) order by p.epingle desc)||v_ids;
  end if;
  return jsonb_build_object('posts',turath_private.tawfeex_cartes(v_ids,u,v_bloques,false),'apres',v);
 elsif p_action='marche' then
  v_q:=btrim(left(coalesce(d->>'q',''),100)); v_rayon:=coalesce(d->>'r',''); v_ville:=turath_private.plat(btrim(left(coalesce(d->>'v',''),100))); v_tri:=coalesce(d->>'tri','');
  v_id:=(d->>'sauf')::uuid; v_mots:=turath_private.mots_cherches(v_q);
  v_mot:='%'||replace(replace(replace(v_ville,'\','\\'),'%','\%'),'_','\_')||'%'; -- la ville fait partie du texte où l'on cherche : l'index la trouve
  v_prix:=(d->'apres'->>0)::integer; v_val:=(d->'apres'->>1)::double precision; v_cur:=(d->'apres'->>2)::uuid;
  v_ids:='{}';
  for v_tour in coalesce((d->'apres'->>3)::integer,0)..1 loop
  v_ids:=v_ids||array(select p.id from turath_private.tawfeex_posts p where p.state='published' and p.annonce and (u is not null or p.ouvert) and p.author<>all(v_bloques)
    and case when v_tour=1 then p.author=any(v_ex) else p.author<>all(v_ex) end and (v_rayon='' or p.rayon=v_rayon) and (v_mots is null or p.texte like all(v_mots)) and (v_ville='' or (p.texte like v_mot and strpos(turath_private.plat(p.locality),v_ville)>0))
    and (coalesce(d->>'e','')='' or p.etat=d->>'e') and (d->>'min' is null or p.total>=(d->>'min')::integer) and (d->>'max' is null or p.total<=(d->>'max')::integer)
    and (d->>'dn' is distinct from 'true' or p.don) and (d->>'a' is null or p.author=(d->>'a')::uuid) and (v_id is null or p.id<>v_id) and (d->>'tout'='true' or p.stock>0)
    and (v_cur is null or case v_tri when 'prix' then p.total>v_prix when 'prix-haut' then p.total<v_prix else false end
     or ((v_tri not in ('prix','prix-haut') or p.total=v_prix) and (extract(epoch from p.created)::double precision,p.id)<(v_val,v_cur)))
   order by case when v_tri='prix' then p.total end,case when v_tri='prix-haut' then p.total end desc,p.created desc,p.id desc limit v_n+1-cardinality(v_ids));
  exit when cardinality(v_ids)>v_n; v_prix:=null; v_val:=null; v_cur:=null;
  end loop;
  if cardinality(v_ids)=0 and coalesce(d->'apres','null')='null'::jsonb and v_mots is not null and v_rayon||v_ville||coalesce(d->>'e','')||coalesce(d->>'min','')||coalesce(d->>'max','')='' and d->>'dn' is distinct from 'true' then
   v_ids:=turath_private.tawfeex_proches(v_q,u,v_bloques,true,'');
   return jsonb_build_object('posts',turath_private.tawfeex_cartes(v_ids,u,v_bloques,false),'apres',null,'proches',cardinality(v_ids)>0);
  end if;
  return jsonb_build_object('posts',turath_private.tawfeex_cartes(coalesce(v_ids[1:v_n],'{}'),u,v_bloques,false),
   'apres',case when cardinality(v_ids)>v_n then (select jsonb_build_array(p.total,extract(epoch from p.created)::double precision,p.id)||case when p.author=any(v_ex) then '[1]'::jsonb else '[]' end
     from turath_private.tawfeex_posts p where p.id=v_ids[v_n]) end);
 elsif p_action='un' then
  v_id:=(d->>'id')::uuid;
  -- Une annonce retirée par son vendeur reste lisible pour qui l'a réservée, sauf s'il a renoncé, si l'un a bloqué l'autre, ou si l'équipe l'avait arrêtée avant : sa raison y est alors restée.
  select * into v_ligne from turath_private.tawfeex_posts p where p.id=v_id and (p.author=u or (p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques))
   or (p.state='withdrawn' and p.comment='' and p.author<>all(v_bloques) and exists(select from turath_private.market_orders o where o.post=p.id and o.buyer=u and o.state<>'cancelled')));
  -- Sans compte, on apprend seulement qu'il faut se connecter : une publication réservée aux membres ne montre rien d'elle.
  if not found then return jsonb_build_object('absent',true,'membres',u is null and exists(select from turath_private.tawfeex_posts p where p.id=v_id and p.state='published' and p.author<>all(v_bloques))); end if;
  r:=case when v_ligne.state='published' or v_ligne.author=u then turath_private.tawfeex_lire('reponses',jsonb_build_object('id',v_id)||v_cache,u) else '{"reponses":[]}' end
   ||jsonb_build_object('post',turath_private.tawfeex_cartes(array[v_id],u,v_bloques,true)->0);
  if v_ligne.annonce then
   -- Sous la vraie annonce d'un membre, pas d'exemple.
   r:=r||jsonb_build_object('proches',turath_private.tawfeex_lire('marche',jsonb_build_object('r',v_ligne.rayon,'sauf',v_id,'n',6)||case when v_ligne.author=any(v_ex) then v_cache else '{"ex":0}' end,u)->'posts',
    'vendeur',(select jsonb_build_object('n',count(*),'note',round(avg(w.stars),1),'annonces',(select count(*) from turath_private.tawfeex_posts z where z.author=v_ligne.author
      and z.state='published' and z.annonce and z.stock>0 and (u is not null or z.ouvert))) from turath_private.market_reviews w where w.seller=v_ligne.author),
    -- Ma réservation en cours, si j'achète ; celles des autres, si je vends.
    'ma_commande',turath_private.tawfeex_commandes(array(select o.id from turath_private.market_orders o where o.post=v_id and o.buyer=u and o.state in ('requested','accepted','delivered')),u)->0,
    'commandes',case when v_ligne.author=u then turath_private.tawfeex_commandes(array(select o.id from turath_private.market_orders o where o.post=v_id and o.state in ('requested','accepted','delivered')
      order by o.state='requested' desc,o.created limit 20),u) end);
  end if;
  return r;
 elsif p_action='reponses' then
  v_id:=(d->>'id')::uuid;
  if not exists(select from turath_private.tawfeex_posts p where p.id=v_id and (p.author=u or (p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques))))
   then raise insufficient_privilege; end if;
  -- « vus » : celles déjà à l'écran. L'ordre change avec les votes, un simple numéro de page en ferait sauter.
  v_noms:=array(select (e)::uuid from jsonb_array_elements_text(case when jsonb_typeof(d->'vus')='array' then d->'vus' else '[]' end) e);
  select array_agg(q.id order by q.rang) into v_ids from (
   select b.id,row_number() over(order by b.chosen desc,case when d->>'tri'='recentes' then 0 else b.utiles end desc,
     case when d->>'tri'='recentes' then b.created end desc,b.created,b.id) as rang
   from turath_private.tawfeex_reponses b where b.post=v_id and (u is not null or b.ouvert) and b.author<>all(v_bloques) and b.id<>all(v_noms) order by rang limit 21) q;
  return jsonb_build_object('reponses',turath_private.tawfeex_paroles(coalesce(v_ids[1:20],'{}'),u,v_bloques),'suite',cardinality(v_ids)>20,
   -- Des réponses que ce visiteur ne peut pas lire : leur nombre seulement, pour l'inviter à se connecter.
   'cachees',case when u is null then nullif((select count(*) from turath_private.tawfeex_reponses b where b.post=v_id and not b.ouvert),0) end);
 elsif p_action='repliques' then
  v_id:=(d->>'id')::uuid;
  if not exists(select from turath_private.tawfeex_reponses b join turath_private.tawfeex_posts p on p.id=b.post where b.id=v_id and p.state='published' and p.author<>all(v_bloques)
   and b.author<>all(v_bloques) and (u is not null or (b.ouvert and p.ouvert))) then raise insufficient_privilege; end if;
  -- Les deux cents dernières, dans l'ordre où elles ont été écrites.
  return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'a',q.author,'nom',q.nom,'x',q.body,'le',extract(epoch from q.created)::bigint) order by q.created,q.id) from (
   select z.*,a.nom from turath_private.forum_replies z join turath_private.tawfeex_auteurs a on a.user_id=z.author
    where z.answer=v_id and not z.hidden and not z.suspendue and z.author<>all(v_bloques)
     and (u is not null or (a.ouvert and (z.created>=(select g.reponses_depuis from turath_private.tawfeex_reglages g where g.seul) or turath_private.tawfeex_exemple(z.author)))) order by z.created desc,z.id desc limit 200) q),'[]');
 elsif p_action='chercher' then
  v_q:=btrim(left(coalesce(d->>'q',''),100)); v_mots:=turath_private.mots_cherches(v_q);
  if v_mots is null then return '{"posts":[],"membres":[]}'; end if;
  v_val:=(d->'apres'->>0)::double precision; v_cur:=(d->'apres'->>1)::uuid; v_mode:=coalesce(d->>'k','');
  if length(regexp_replace(v_mots[1],'[^[:alnum:]]','','g'))<3 then
   -- Une ou deux lettres : on ne regarde que les publications récentes, et seulement le début des mots. « Ba » trouve Cheikh Ba, pas « tableau ».
   v_mots:=array(select '% '||substr(m,2) from unnest(v_mots) m);
   for v_tour in coalesce((d->'apres'->>2)::integer,0)..1 loop
   select array_agg(q.id order by q.chaleur desc,q.id desc),array_agg(q.chaleur order by q.chaleur desc,q.id desc),coalesce(v_noms,'{}')||coalesce(array_agg(q.author) filter(where q.nomme),'{}') into v_i,v_c,v_noms from (
    select p.id,p.chaleur,p.author,' '||turath_private.plat(p.nom) like all(v_mots) as nomme from turath_private.tawfeex_posts p
     where case when v_tour=1 then p.author=any(v_ex) else p.author<>all(v_ex) end and p.id in (select z.id from turath_private.market_posts z where z.state='published' order by z.created desc limit 2000) and (' '||p.texte like all(v_mots) or ' '||turath_private.plat(p.nom) like all(v_mots))
      and (v_sujet='' or p.topic=v_sujet) and (v_mode='' or v_mode=case when p.question then 'q' when p.annonce then 'a' else 'p' end) and (u is not null or p.ouvert) and p.author<>all(v_bloques)
      and (v_val is null or (p.chaleur,p.id)<(v_val,v_cur)) order by p.chaleur desc,p.id desc limit v_n+1-coalesce(cardinality(v_ids),0)) q;
   v_ids:=coalesce(v_ids,'{}')||coalesce(v_i,'{}'); v_vals:=coalesce(v_vals,'{}')||coalesce(v_c,'{}');
   exit when cardinality(v_ids)>v_n; v_val:=null; v_cur:=null;
   end loop;
  else
   -- Les personnes dont le nom contient ces mots : on les montre, et ce qu'elles publient aussi.
   v_noms:=array(select c.user_id from public.community_profiles c where turath_private.plat(c.display_name) like v_mots[1] and turath_private.plat(c.display_name) like all(v_mots) limit 60);
   for v_tour in coalesce((d->'apres'->>2)::integer,0)..1 loop
   select array_agg(q.id order by q.chaleur desc,q.id desc),array_agg(q.chaleur order by q.chaleur desc,q.id desc) into v_i,v_c from (select z.id,z.chaleur from (
     (select p.id,p.chaleur from turath_private.tawfeex_posts p where p.state='published' and case when v_tour=1 then p.author=any(v_ex) else p.author<>all(v_ex) end and p.texte like v_mots[1] and p.texte like all(v_mots) and (v_sujet='' or p.topic=v_sujet)
       and (v_mode='' or v_mode=case when p.question then 'q' when p.annonce then 'a' else 'p' end) and (u is not null or p.ouvert) and p.author<>all(v_bloques)
       and (v_val is null or (p.chaleur,p.id)<(v_val,v_cur)) order by p.chaleur desc,p.id desc limit v_n+1)
     union (select p.id,p.chaleur from turath_private.tawfeex_posts p where p.state='published' and case when v_tour=1 then p.author=any(v_ex) else p.author<>all(v_ex) end and p.author=any(v_noms) and (v_sujet='' or p.topic=v_sujet)
       and (v_mode='' or v_mode=case when p.question then 'q' when p.annonce then 'a' else 'p' end) and (u is not null or p.ouvert) and p.author<>all(v_bloques)
       and (v_val is null or (p.chaleur,p.id)<(v_val,v_cur)) order by p.chaleur desc,p.id desc limit v_n+1)) z order by z.chaleur desc,z.id desc limit v_n+1-coalesce(cardinality(v_ids),0)) q;
   v_ids:=coalesce(v_ids,'{}')||coalesce(v_i,'{}'); v_vals:=coalesce(v_vals,'{}')||coalesce(v_c,'{}');
   exit when cardinality(v_ids)>v_n; v_val:=null; v_cur:=null;
   end loop;
  end if;
  v_val:=(d->'apres'->>0)::double precision;
  -- Un membre trouve les personnes de l'annuaire ; un visiteur, seulement celles dont il peut déjà lire une publication.
  v:=case when v_val is not null or v_mode<>'' then '[]' else coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',q.user_id,'nom',q.nom,'sv',nullif(q.savant,false),
     'bio',case when u is not null then nullif(left(q.bio,120),'') end,'ut',nullif(q.ut,0),'sm',nullif(q.suivi,false))) order by q.user_id=any(v_ex),q.savant desc,q.ut desc,q.nom) from (
    select a.*,coalesce(n.utiles,0) as ut,exists(select from turath_private.forum_follows f where f.actor=u and f.author=a.user_id) as suivi
     from turath_private.tawfeex_auteurs a left join turath_private.tawfeex_membres n on n.qui=a.user_id where a.user_id=any(v_noms) and a.user_id is distinct from u and a.user_id<>all(v_bloques)
      and case when u is not null then a.annuaire else a.ouvert and exists(select from turath_private.tawfeex_posts z where z.author=a.user_id and z.state='published' and z.ouvert) end
     order by a.user_id=any(v_ex),a.savant desc,ut desc,a.nom limit 8) q),'[]') end;
  if cardinality(v_ids)=0 and v='[]'::jsonb and v_val is null and v_mode='' then
   v_ids:=turath_private.tawfeex_proches(v_q,u,v_bloques,false,v_sujet);
   return jsonb_build_object('posts',turath_private.tawfeex_cartes(v_ids,u,v_bloques,false),'apres',null,'membres',v,'proches',cardinality(v_ids)>0);
  end if;
  return jsonb_build_object('posts',turath_private.tawfeex_cartes(coalesce(v_ids[1:v_n],'{}'),u,v_bloques,false),'apres',case when cardinality(v_ids)>v_n then jsonb_build_array(v_vals[v_n],v_ids[v_n])
   ||case when exists(select from turath_private.market_posts p where p.id=v_ids[v_n] and p.author=any(v_ex)) then '[1]'::jsonb else '[]' end end,'membres',v);
 elsif p_action='semblables' then
  -- Avant de poser une question : celles qui lui ressemblent, par leurs mots les plus parlants. Les petits mots de tous les jours ne comptent pas, ni les questions d'exemple : elles ne remplacent pas la sienne.
  v_mots:=(select array_agg('%'||z.m||'%') from (select m from regexp_split_to_table(turath_private.plat(regexp_replace(left(coalesce(d->>'t',''),140),'[''’]',' ','g')),'[^[:alnum:]]+') m
    where length(m)>=4 and m<>all('{avec,dans,pour,sans,sous,vers,chez,entre,comment,pourquoi,quand,quel,quelle,quels,quelles,quelque,quelques,quelqu,cette,cela,ceux,celle,celui,celles,leur,leurs,notre,votre,nous,vous,elle,elles,mais,donc,alors,aussi,tres,plus,moins,bien,tout,toute,tous,toutes,faire,fait,faut,peut,peux,peuvent,puis,avoir,etre,suis,sont,etait,serait,quoi,dont,comme,apres,avant,depuis,pendant,encore,deja,juste,merci,bonjour,bonsoir,salam,salut,aider,savoir,sait,connait,connaissez,trouver,trouve,chercher,cherche,besoin,question,reponse}'::text[])
    group by m order by length(m) desc,m limit 4) z);
  if v_mots is null then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'t',q.title,'n',q.reponses) order by q.communs desc,q.chaleur desc) from (
   select p.id,p.title,p.reponses,p.chaleur,(select count(*) from unnest(v_mots) m where p.texte like m) as communs from turath_private.tawfeex_posts p
    where p.state='published' and p.question and p.texte like any(v_mots) and (u is not null or p.ouvert) and p.author<>all(v_bloques) and (turath_private.tawfeex_exemple(u) or p.author<>all(v_ex))
    order by communs desc,p.chaleur desc limit 4) q
   where q.communs>=least(2,cardinality(v_mots))),'[]');
 elsif p_action='themes' then
  -- Les sujets dont on parle en ce moment : ceux des deux mille dernières publications.
  return coalesce((select jsonb_agg(jsonb_build_object('s',q.topic,'n',q.n) order by q.n desc,q.topic) from (
   select p.topic,count(*) as n from turath_private.tawfeex_posts p where p.id in (select z.id from turath_private.market_posts z where z.state='published' order by z.created desc limit 2000)
     and p.topic<>'' and p.created>now()-interval '90 days' and (u is not null or p.ouvert) and p.author<>all(v_bloques) group by p.topic order by n desc,p.topic limit 12) q),'[]');
 elsif p_action='profil' then
  v_id:=(d->>'id')::uuid;
  if v_id=any(v_bloques) and not exists(select from public.community_blocks where blocker_id=u and blocked_id=v_id) then return '{"absent":true}'; end if;
  select jsonb_strip_nulls(jsonb_build_object('id',a.user_id,'nom',a.nom,'sv',nullif(a.savant,false),'depuis',to_char(a.depuis,'YYYY-MM'),
    'bio',case when u is not null and (a.annuaire or a.user_id=u) then nullif(a.bio,'') end,'langues',case when u is not null and (a.annuaire or a.user_id=u) then to_jsonb(a.languages) end,
    'q',s.q,'p',s.p,'an',s.an,'rp',(select count(*) from turath_private.tawfeex_reponses b join turath_private.tawfeex_posts z on z.id=b.post
      where b.author=a.user_id and z.state='published' and (u is not null or (b.ouvert and z.ouvert))),
    'ut',coalesce((select n.utiles from turath_private.tawfeex_membres n where n.qui=a.user_id),0),
    'ab',turath_private.tawfeex_abonnes(a.user_id),
    'nv',(select count(*) from turath_private.market_reviews w where w.seller=a.user_id),'note',(select round(avg(w.stars),1) from turath_private.market_reviews w where w.seller=a.user_id),
    'sm',nullif(exists(select from turath_private.forum_follows f where f.actor=u and f.author=a.user_id),false),
    'ecrire',nullif(u is not null and a.user_id<>u and a.annuaire and a.user_id<>all(v_bloques) and turath_private.tawfeex_ensemble(u,a.user_id),false),
    'bq',nullif(exists(select from public.community_blocks b where b.blocker_id=u and b.blocked_id=a.user_id),false),'moi',nullif(a.user_id=u,false)))
   into r from turath_private.tawfeex_auteurs a cross join lateral (
    select count(*) filter(where p.question) as q,count(*) filter(where not p.question and not p.annonce) as p,count(*) filter(where p.annonce) as an
     from turath_private.tawfeex_posts p where p.author=a.user_id and p.state='published' and (u is not null or p.ouvert)) s
   where a.user_id=v_id and (u is not null or a.ouvert and s.q+s.p+s.an>0);
  return coalesce(r,'{"absent":true}');
 elsif p_action='reponses-de' then
  v_id:=(d->>'id')::uuid;
  if v_id=any(v_bloques) then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',q.id,'post',q.post,'t',nullif(q.titre,''),'x',nullif(left(q.body,300),''),'m',nullif(q.medias,'[]'::jsonb),
    'le',extract(epoch from q.created)::bigint,'u',nullif(q.utiles,0),'ch',nullif(q.chosen,false))) order by q.created desc,q.id desc) from (
   select b.*,coalesce(nullif(p.title,''),left(p.body,120)) as titre from turath_private.tawfeex_reponses b join turath_private.tawfeex_posts p on p.id=b.post
    where b.author=v_id and p.state='published' and p.author<>all(v_bloques) and (u is not null or (b.ouvert and p.ouvert)) order by b.created desc,b.id desc limit 20 offset v_de) q),'[]');
 end if;
 -- La suite se lit avec un compte.
 if u is null then raise insufficient_privilege; end if;
 if p_action='membres' then
  -- « q » cherche dans le nom et la présentation, « sv » ne garde que les savants vérifiés, « lg » une langue parlée.
  v_q:=turath_private.plat(btrim(left(coalesce(d->>'q',''),100))); v_mot:=turath_private.plat(btrim(left(coalesce(d->>'lg',''),40)));
  v_mots:=array[v_mot]||case v_mot when 'francais' then array['fr'] when 'arabe' then array['ar'] when 'wolof' then array['wo'] when 'anglais' then array['en'] else '{}' end;
  -- Sans recherche : les savants vérifiés et les personnes dont les réponses servent le plus, avant tout le monde.
  -- Les exemples ne se suivent pas : ils viennent en dernier, et seulement dans l'annuaire, qui les demande. Un compte d'exemple, lui, ne trouve que ceux avec qui il peut agir.
  return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',q.user_id,'nom',q.nom,'sv',nullif(q.savant,false),'bio',nullif(left(q.bio,120),''),'ut',nullif(q.ut,0),
    'sm',nullif(q.suivi,false))) order by q.user_id=any(v_ex),q.suivi,q.savant desc,q.ut desc,q.nom) from (
   select a.*,exists(select from turath_private.forum_follows f where f.actor=u and f.author=a.user_id) as suivi,coalesce(n.utiles,0) as ut
    from turath_private.tawfeex_auteurs a left join turath_private.tawfeex_membres n on n.qui=a.user_id
    where a.annuaire and a.user_id<>u and a.user_id<>all(v_bloques) and (a.savant or not coalesce((d->>'sv')::boolean,false))
     and case when turath_private.tawfeex_exemple(u) or a.user_id=any(v_ex) and d->>'ex' is distinct from '1' then turath_private.tawfeex_ensemble(u,a.user_id) else true end
     and case when v_q<>'' or v_mot<>'' then strpos(turath_private.plat(a.nom||' '||coalesce(a.bio,'')),v_q)>0
       and (v_mot='' or exists(select from unnest(a.languages) l where turath_private.plat(btrim(l))=any(v_mots))) else a.user_id=any(array(
      (select r.user_id from public.scholar_reviews r where r.status='approved' order by r.reviewed_at desc limit 60) union
      (select z.qui from turath_private.tawfeex_membres z where z.utiles>0 and z.qui<>all(v_ex) order by z.utiles desc limit 60) union
      (select c.user_id from public.community_profiles c where c.directory_visible and c.user_id<>all(v_ex) order by c.created_at desc limit 20) union (select unnest(v_ex)))) end
    order by a.user_id=any(v_ex),suivi,a.savant desc,ut desc,a.nom limit v_n offset v_de) q),'[]');
 elsif p_action='bloques' then
  return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',b.blocked_id,'nom',a.nom)) order by a.nom nulls last,b.blocked_id) from public.community_blocks b
   left join turath_private.tawfeex_auteurs a on a.user_id=b.blocked_id where b.blocker_id=u),'[]');
 elsif p_action='pouls' then
  perform turath_private.tawfeex_delais();
  return jsonb_strip_nulls(jsonb_build_object('e',(select nullif((f.x->>'relire')::integer+(f.x->>'valider')::integer,0) from (select turath_private.tawfeex_a_faire(u)) f(x)),
   'a',(select count(*) from turath_private.tawfeex_avis_de(u,v_bloques,(select le from turath_private.tawfeex_vu where qui=u),99)),
   'm',(select count(*) from (select from public.direct_messages m join public.direct_threads t on t.id=m.thread_id where u in (t.member_low,t.member_high) and m.sender_id<>u
     and m.created_at>now()-interval '30 days' and not exists(select from public.message_receipts x where x.message_id=m.id and x.reader_id=u)
     and not exists(select from public.thread_preferences f where f.user_id=u and f.thread_id=t.id and f.archived) limit 99) z)));
 elsif p_action='activite' then
  delete from turath_private.tawfeex_avis where pour=u and le<now()-interval '120 days';
  -- « su » dit de quoi parle une relecture : une publication, une réponse ou une réaction.
  return jsonb_build_object('vu',(select extract(epoch from le)::bigint from turath_private.tawfeex_vu where qui=u),
   'avis',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('o',q.sorte,'id',q.objet,'post',q.post,'a',q.qui,'nom',c.display_name,
     't',left(coalesce(nullif(p.title,''),nullif(p.body,'')),120),'k',case when p.question then 'q' when p.net>0 or p.don then 'a' when p.id is not null then 'p' end,
     'le',extract(epoch from q.le)::bigint,
     'n',case q.sorte when 'aime' then p.aimes when 'reponse' then p.reponses when 'suivi' then turath_private.tawfeex_abonnes(u)
       when 'utile' then b.utiles when 'note' then (select w.stars from turath_private.market_reviews w where w.order_id=q.objet) end,
     'et',case q.sorte when 'commande' then o.state when 'relecture' then case when q.objet=q.post then p.state when coalesce(b.suspendue,z.suspendue) then 'paused' when coalesce(b.hidden,z.hidden) then 'rejected' else 'published' end end,
     'su',case when q.sorte='relecture' then case when q.objet=q.post then 'post' when b.id is not null then 'reponse' else 'replique' end end,
     'mot',nullif(o.mot,''),'rap',nullif(o.rappel is not null and o.state in ('requested','delivered'),false),
     'co',case when q.sorte='relecture' and q.objet=q.post then nullif(p.comment,'') when q.sorte='commande' then nullif(o.motif,'') end,
     'px',case when q.sorte='relecture' and q.objet=q.post and p.state='offer' then p.net+p.margin end,'nt',case when q.sorte='relecture' and q.objet=q.post and p.state='offer' then p.net end,
     'achat',case when q.sorte='commande' then nullif(p.author<>u,false) end)) order by q.le desc,q.objet)
    from turath_private.tawfeex_avis_de(u,v_bloques,null,40) q left join turath_private.market_posts p on p.id=q.post left join public.community_profiles c on c.user_id=q.qui
     left join turath_private.market_orders o on q.sorte='commande' and o.id=q.objet left join turath_private.forum_answers b on q.sorte in ('utile','relecture') and b.id=q.objet
     left join turath_private.forum_replies z on q.sorte='relecture' and z.id=q.objet),'[]'));
 elsif p_action='vu' then
  insert into turath_private.tawfeex_vu(qui) select c.user_id from public.community_profiles c where c.user_id=u on conflict(qui) do update set le=now();
  return 'true';
 elsif p_action='commandes' then
  -- D'abord ce qui attend un geste de ma part, puis ce qui est en cours, puis ce qui est fini.
  perform turath_private.tawfeex_delais();
  v_mode:=coalesce(d->>'cote','');
  select array_agg(q.id order by q.rang,q.changed desc,q.id) into v_ids from (select o.id,o.changed,case when o.toi then 0 when o.state in ('requested','accepted','delivered') then 1 else 2 end as rang from (
    select x.id,x.state,x.changed,x.state='delivered' as toi from turath_private.market_orders x where x.buyer=u and v_mode<>'ventes'
    union all select x.id,x.state,x.changed,x.state in ('requested','accepted') from turath_private.market_posts p join turath_private.market_orders x on x.post=p.id where p.author=u and v_mode<>'achats') o
   order by rang,o.changed desc,o.id limit 21 offset v_de) q;
  return jsonb_build_object('commandes',turath_private.tawfeex_commandes(coalesce(v_ids[1:20],'{}'),u),'suite',case when cardinality(v_ids)>20 then v_de+20 end);
 elsif p_action='moi' then
  return (select jsonb_build_object('policy',g.policy,'bp',g.basis_points,'ouvert',not exists(select from turath_private.closed_authors where user_id=u),
    'publiees',(select count(*) from turath_private.market_posts where author=u and state='published'),
    'attente',(select count(*) from turath_private.market_posts where author=u and state in ('pending','offer','paused','rejected')),
    -- Les mêmes que dans les listes : ni ce qui a été retiré ou masqué, ni les personnes qui ne sont plus là.
    'gardees',(select count(*) from turath_private.market_reactions x join turath_private.tawfeex_posts p on p.id=x.post where x.actor=u and x.kind='save' and p.state='published' and p.author<>all(v_bloques)),
    'suivis',(select count(*) from turath_private.forum_follows f join turath_private.tawfeex_auteurs a on a.user_id=f.author where f.actor=u and f.author<>all(v_bloques)),
    'abonnes',turath_private.tawfeex_abonnes(u),
    'commandes',q.n,'a_toi',q.toi,
    'octets',(select coalesce(sum((o.metadata->>'size')::bigint),0) from storage.objects o where o.bucket_id='tawfeex' and o.name collate "C">=u||'/' and o.name collate "C"<u||'0'),
    'octets_max',(select s.membre_octets from turath_private.tawfeex_reglages s where s.seul)) from turath_private.forum_rules g cross join (
    select count(*) as n,count(*) filter(where o.toi) as toi from (select x.state='delivered' as toi from turath_private.market_orders x where x.buyer=u and x.state in ('requested','accepted','delivered')
     union all select x.state in ('requested','accepted') from turath_private.market_posts p join turath_private.market_orders x on x.post=p.id where p.author=u and x.state in ('requested','accepted','delivered')) o) q
   where g.singleton)||jsonb_strip_nulls(jsonb_build_object('equipe',turath_private.tawfeex_a_faire(u)));
 end if;
 return null;
end $$;

-- Les gestes d'un membre.
create or replace function turath_private.tawfeex_agir(p_action text,d jsonb,u uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p turath_private.market_posts; b turath_private.forum_answers; c turath_private.market_orders; g turath_private.forum_rules; v_id uuid; v_oui boolean:=coalesce((d->>'oui')::boolean,true);
 v_k text:=d->>'k'; v_t text:=turath_private.texte_net(d->>'t'); v_x text:=turath_private.texte_net(d->>'x'); v_s text:=turath_private.texte_net(d->>'s'); v_v text:=turath_private.texte_net(d->>'v');
 v_cle uuid:=(d->>'cle')::uuid; v_m jsonb; v_net integer; v_marge integer; v_stock integer; v_don boolean; v_motif text:=turath_private.texte_net(left(coalesce(d->>'motif',''),300));
 v_relire boolean; v_neuf boolean; v_change boolean; v_etat text; v_vend boolean; v_faire text:=d->>'faire';
begin
 if not exists(select from public.community_profiles where user_id=u) then raise exception 'profil' using errcode='P0001'; end if;
 if p_action in ('publier','repondre','repliquer') and not exists(select from public.community_profiles where user_id=u and directory_visible) then raise exception 'profil' using errcode='P0001'; end if;
 -- Une personne, un geste compté à la fois : deux appuis en même temps ne dépassent pas une limite. Ce verrou se prend toujours avant celui d'une publication.
 if p_action in ('publier','repondre','repliquer','reserver','signaler') then perform pg_advisory_xact_lock(hashtextextended(u::text,31)); end if;
 if p_action='publier' and v_cle is not null then
  select * into p from turath_private.market_posts where author=u and cle=v_cle and state<>'withdrawn' for update;
  if found then
   -- Le même envoi, arrivé une deuxième fois : le réseau avait perdu la réponse. On garde la première publication, avec ce qui a été corrigé entre-temps.
   if (v_k='a')=(p.net>0 or p.don) and (v_k='a' or p.reponses=0 or (v_k='q')=p.question) then
    return turath_private.tawfeex_agir('modifier',(d-'st')||jsonb_build_object('id',p.id)||case when d ? 'st' and not exists(select from turath_private.market_orders o where o.post=p.id)
      then jsonb_build_object('st',d->'st','st0',p.stock) else '{}' end,u)||'{"deja":true}';
   elsif p.reponses=0 and not exists(select from turath_private.market_orders o where o.post=p.id) then update turath_private.market_posts set state='withdrawn',changed=now() where id=p.id;
   else v_cle:=null; end if;
   p:=null;
  end if;
 end if;
 if p_action in ('publier','modifier') then
  select * into strict g from turath_private.forum_rules where singleton for share;
  if p_action='modifier' then
   select * into p from turath_private.market_posts where id=(d->>'id')::uuid and author=u and state<>'withdrawn' for update;
   if not found then raise insufficient_privilege; end if;
   v_k:=case when p.question then 'q' when p.net>0 or p.don then 'a' else 'p' end;
   -- Tant que personne n'a répondu, un partage peut devenir une question, et l'inverse.
   if v_k<>'a' and d->>'k' in ('q','p') and d->>'k'<>v_k then
    if p.reponses>0 then raise exception 'repondue' using errcode='P0001'; end if;
    v_k:=d->>'k';
   end if;
   if not d ? 't' then v_t:=p.title; end if;
   if not d ? 'x' then v_x:=p.body; end if;
   if not d ? 's' then v_s:=p.topic; end if;
   if not d ? 'v' then v_v:=p.locality; end if;
   -- Le nombre d'exemplaires ne se remplace que si la personne le connaissait : entre-temps, quelqu'un a pu réserver.
   if v_k='a' and d ? 'st' and (d->>'st0')::integer is distinct from p.stock then raise exception 'stock' using errcode='P0001'; end if;
  elsif d->'droits' is distinct from 'true'::jsonb then raise exception 'droits' using errcode='P0001'; end if;
  v_net:=case when v_k<>'a' then 0 when d ? 'px' then (d->>'px')::integer else coalesce(p.net,0) end;
  v_don:=v_k='a' and v_net=0 and coalesce((d->>'dn')::boolean,p.don,false);
  v_stock:=case when v_k<>'a' then 0 when d ? 'st' then (d->>'st')::integer else coalesce(p.stock,1) end;
  if v_k is null or v_k not in ('q','p','a') or v_net is null or v_net<0 or v_stock is null or v_stock not between (case when p_action='publier' and v_k='a' then 1 else 0 end) and 1000
   or (v_k='q' and (length(v_t)<6 or turath_private.signes(v_t)<4)) or (v_k='a' and (turath_private.signes(v_t)<2 or not (v_net>0 or v_don))) then raise exception 'incomplet' using errcode='22023'; end if;
  -- Un prix auquel on ne touche pas garde sa part pour TURÂTH, même si la règle a changé depuis.
  v_marge:=case when p_action='modifier' and v_net=p.net and not d ? 'px' then p.margin else round(v_net::numeric*g.basis_points/10000)::integer end;
  if v_net>0 and d ? 'px' and (d->>'total')::integer is distinct from v_net+v_marge then raise exception 'prix' using errcode='P0001'; end if;
  v_relire:=(g.policy='review' or (g.policy='notes' and v_k='a')) and not exists(select from turath_private.staff_roles r where r.user_id=u);
  -- Les envois du jour se comptent dans le journal : une publication validée par l'équipe prend la date de sa mise en ligne, et n'use pas la journée de son auteur.
  if p_action='publier' and (select count(*) from turath_private.market_log where actor=u and action='author_publish' and created>now()-interval '24 hours')>=20 then raise exception 'limite-jour' using errcode='P0001'; end if;
  v_m:=case when p_action='publier' or d ? 'm' then turath_private.tawfeex_joindre(d->'m',u,6) else p.medias end;
  if v_k='p' and turath_private.signes(v_t||v_x)<2 and v_m='[]'::jsonb then raise exception 'incomplet' using errcode='22023'; end if;
  if p_action='publier' then
   insert into turath_private.market_posts(author,title,body,topic,locality,question,net,margin,don,stock,rayon,etat,fond,medias,cle,state)
    values(u,v_t,v_x,v_s,v_v,v_k='q',v_net,v_marge,v_don,v_stock,case when v_k='a' then coalesce(d->>'r','divers') else '' end,
     case when v_k='a' then coalesce(d->>'e','') else '' end,case when v_k<>'a' then coalesce((d->>'f')::integer,0) else 0 end,v_m,v_cle,
     case when v_relire then 'pending' else 'published' end) returning * into p;
   insert into turath_private.market_log(actor,post,action,amount) values(u,p.id,'author_publish',v_marge);
   return jsonb_build_object('id',p.id,'et',p.state);
  end if;
  v_neuf:=(v_t,v_x,v_s,v_v,v_m,v_k='q') is distinct from (p.title,p.body,p.topic,p.locality,p.medias,p.question);
  v_change:=v_neuf or (v_net,v_don) is distinct from (p.net,p.don);
  -- Refusée, suspendue ou en attente d'un prix : une fois corrigée, elle retourne devant l'équipe. En ligne, elle n'y retourne que si la règle le demande.
  v_etat:=case when v_change and (p.state in ('offer','rejected','paused') or (p.state='published' and v_relire)) then 'pending' else p.state end;
  -- L'équipe avait validé l'ancien texte, pas le nouveau : les signalements comptent de nouveau, à partir de zéro.
  if v_neuf and p.verifie is not null then delete from turath_private.market_reactions where post=p.id and kind='report'; end if;
  update turath_private.market_posts set title=v_t,body=v_x,topic=v_s,locality=v_v,question=v_k='q',net=v_net,margin=v_marge,don=v_don,stock=v_stock,
   rayon=case when v_k='a' then coalesce(d->>'r',rayon) else rayon end,etat=case when v_k='a' then coalesce(d->>'e',etat) else etat end,
   fond=case when v_k<>'a' then coalesce((d->>'f')::integer,fond) else 0 end,medias=v_m,
   state=v_etat,comment=case when v_etat<>p.state then '' else comment end,epingle=case when v_etat='published' then epingle end,verifie=case when v_neuf then null else verifie end,
   -- Changer le nombre d'exemplaires n'est pas retoucher le texte.
   retouche=case when v_change and p.state in ('published','paused') then now() else retouche end,changed=now() where id=p.id;
  -- Les fichiers qui ne servent plus : l'application les efface.
  return jsonb_build_object('id',p.id,'et',v_etat,'effacer',turath_private.tawfeex_libres(turath_private.tawfeex_fichiers(p.medias),u));
 elsif p_action='retirer' then
  select * into p from turath_private.market_posts where id=(d->>'id')::uuid and author=u and state<>'withdrawn' for update;
  if not found then raise insufficient_privilege; end if;
  -- Ce que l'équipe avait arrêté garde sa raison : l'annonce ne se rouvre pas pour qui l'avait réservée.
  update turath_private.market_posts set state='withdrawn',epingle=null,comment=case when p.state in ('paused','rejected') then coalesce(nullif(p.comment,''),'Arrêtée par l’équipe.') else '' end,changed=now() where id=p.id;
  return jsonb_build_object('effacer',turath_private.tawfeex_libres(turath_private.tawfeex_fichiers(p.medias),u));
 elsif p_action='suivre' then
  v_id:=(d->>'id')::uuid;
  if v_oui then
   if not turath_private.tawfeex_ensemble(u,v_id) then raise exception 'exemple' using errcode='P0001'; end if;
   if not turath_private.can_contact(v_id) or not exists(select from turath_private.tawfeex_auteurs where user_id=v_id) then raise insufficient_privilege; end if;
   if (select count(*) from turath_private.forum_follows where actor=u and le>now()-interval '1 day')>=300 then raise exception 'limite-jour' using errcode='P0001'; end if;
   insert into turath_private.forum_follows(actor,author) values(u,v_id) on conflict do nothing;
  else delete from turath_private.forum_follows where actor=u and author=v_id; end if;
  return to_jsonb(v_oui);
 elsif p_action='ouvrir' then
  -- Ses publications et ses réponses se lisent sans compte, ou seulement entre membres.
  if v_oui then delete from turath_private.closed_authors where user_id=u;
  else
   insert into turath_private.closed_authors values(u) on conflict do nothing;
   -- Une version plus ancienne savait en ouvrir une à une : elles se ferment avec les autres, là aussi.
   delete from turath_private.open_posts o using turath_private.market_posts z where z.id=o.post and z.author=u;
  end if;
  return to_jsonb(v_oui);
 elsif p_action='commande' then
  -- Une réservation avance d'une étape. Le vendeur accepte, refuse, déclare la remise ou se corrige ; l'acheteur confirme, ou dit qu'il n'a rien reçu ; chacun peut annuler avant la remise.
  -- Une annonce retirée n'arrête pas les ventes déjà commencées, ni une annonce corrigée qui attend l'équipe ; une annonce que l'équipe a arrêtée, si.
  select o.post into v_id from turath_private.market_orders o join turath_private.market_posts z on z.id=o.post where o.id=(d->>'id')::uuid and u in (o.buyer,z.author);
  if v_id is null then raise insufficient_privilege; end if;
  select * into p from turath_private.market_posts where id=v_id for update;
  select * into c from turath_private.market_orders where id=(d->>'id')::uuid for update;
  if c.id is null then raise insufficient_privilege; end if;
  v_vend:=p.author=u;
  v_etat:=case when v_faire='accepter' and v_vend then 'accepted' when v_faire='refuser' and v_vend then 'cancelled' when v_faire='annuler' then 'cancelled' when v_faire='remettre' and v_vend then 'delivered'
   when v_faire='recevoir' and not v_vend then 'completed' when v_faire='pas-recu' and not v_vend then 'accepted' when v_faire='corriger' and v_vend then 'accepted' end;
  if v_etat is null then raise insufficient_privilege; end if;
  if c.state=v_etat then return turath_private.tawfeex_commandes(array[c.id],u)->0; end if; -- déjà fait : la réponse s'était perdue, ou deux appuis
  if not (case v_faire when 'accepter' then c.state='requested' when 'refuser' then c.state='requested' when 'annuler' then c.state in ('requested','accepted') when 'remettre' then c.state='accepted'
   else c.state='delivered' end) then raise exception 'etape' using errcode='P0001'; end if;
  if v_faire in ('accepter','remettre') and p.state in ('paused','rejected') then raise exception 'suspendue' using errcode='P0001'; end if;
  if v_faire='accepter' and not turath_private.can_contact(c.buyer) then raise insufficient_privilege; end if;
  update turath_private.market_orders set state=v_etat,mot=case v_faire when 'refuser' then 'vendeur' when 'annuler' then case when v_vend then 'vendeur' else 'acheteur' end when 'pas-recu' then 'pas-recu' when 'corriger' then 'corrige' else '' end,
   motif=case when v_faire in ('refuser','annuler','pas-recu') then left(v_motif,120) else '' end,rappel=null,changed=now() where id=c.id;
  if v_etat='cancelled' then update turath_private.market_posts set stock=least(1000,stock+1) where id=p.id; end if;
  return (turath_private.tawfeex_commandes(array[c.id],u)->0)||case when v_vend and p.state='withdrawn' then jsonb_build_object('effacer',turath_private.tawfeex_libres(turath_private.tawfeex_fichiers(p.medias),u)) else '{}' end;
 end if;
 if p_action='signaler' then
  if length(v_motif)<2 then raise exception 'incomplet' using errcode='22023'; end if;
  if (select count(*) from turath_private.market_reactions where actor=u and kind='report' and le>now()-interval '1 day')+(select count(*) from turath_private.forum_flags where actor=u and le>now()-interval '1 day')
   +(select count(*) from turath_private.forum_reply_flags where actor=u and le>now()-interval '1 day')+(select count(*) from public.community_reports where reporter_id=u and created_at>now()-interval '1 day')>=30
   then raise exception 'limite-jour' using errcode='P0001'; end if;
  if d->>'quoi'='membre' then
   v_id:=(d->>'id')::uuid;
   if v_id=u or not exists(select from turath_private.tawfeex_auteurs where user_id=v_id) then raise insufficient_privilege; end if;
   if turath_private.tawfeex_exemple(u) and not turath_private.tawfeex_ensemble(u,v_id) then raise exception 'exemple' using errcode='P0001'; end if;
   if not exists(select from public.community_reports where reporter_id=u and target_type='profile' and target_id=v_id and created_at>now()-interval '1 day') then
    insert into public.community_reports(reporter_id,target_type,target_id,reason) values(u,'profile',v_id,rpad(v_motif,greatest(5,length(v_motif)),'.')); end if;
   return 'true';
  end if;
 end if;
 -- Les réactions aux réponses.
 if p_action='retirer-replique' then
  update turath_private.forum_replies set hidden=true where id=(d->>'id')::uuid and author=u and not hidden;
  if not found then raise insufficient_privilege; end if;
  return 'true';
 end if;
 if p_action in ('repliquer','utile','choisir','retirer-reponse') or (p_action='signaler' and d->>'quoi' in ('reponse','replique')) then
  if d->>'quoi'='replique' then select * into b from turath_private.forum_answers where id=(select answer from turath_private.forum_replies where id=(d->>'id')::uuid and author<>u and not hidden);
  else select * into b from turath_private.forum_answers where id=(d->>'id')::uuid; end if;
  -- Une réponse suspendue ne se lit plus, mais son auteur peut encore la retirer.
  if b.id is null or (b.hidden and not (b.suspendue and p_action='retirer-reponse')) then raise insufficient_privilege; end if;
  v_id:=b.post;
 else v_id:=(d->>'id')::uuid; end if;
 -- Toujours la publication d'abord, puis la réponse : deux gestes en même temps ne se bloquent pas.
 select * into p from turath_private.market_posts where id=v_id for update;
 if not found then raise insufficient_privilege; end if;
 if p_action='retirer-reponse' then
  if b.author<>u then raise insufficient_privilege; end if;
  update turath_private.forum_answers set hidden=true,suspendue=false,chosen=false where id=b.id;
  return jsonb_build_object('effacer',turath_private.tawfeex_libres(turath_private.tawfeex_fichiers(b.medias),u));
 end if;
 -- Une publication d'exemple se lit, s'aime, se garde et se signale. Pour le reste, l'application propose d'écrire la sienne : personne n'attend de réponse ici.
 if p.state<>'published' then raise insufficient_privilege; end if;
 if not (turath_private.tawfeex_ensemble(u,p.author) and (b.id is null or turath_private.tawfeex_ensemble(u,b.author))) then
  if turath_private.tawfeex_exemple(u) or p_action not in ('aimer','garder','signaler') then raise exception 'exemple' using errcode='P0001'; end if;
 elsif p.author<>u and not turath_private.can_contact(p.author) or b.author<>u and not turath_private.can_contact(b.author) then raise insufficient_privilege; end if;
 if p_action in ('aimer','garder') then
  if p_action='aimer' and p.author=u then raise insufficient_privilege; end if;
  if v_oui then insert into turath_private.market_reactions(post,actor,kind) values(p.id,u,case p_action when 'aimer' then 'like' else 'save' end) on conflict do nothing;
  else delete from turath_private.market_reactions where post=p.id and actor=u and kind=case p_action when 'aimer' then 'like' else 'save' end; end if;
  return jsonb_build_object('j',(select aimes from turath_private.market_posts where id=p.id));
 elsif p_action='repondre' then
  v_m:=turath_private.tawfeex_joindre(d->'m',u,3);
  if turath_private.signes(v_x)<2 and v_m='[]'::jsonb then raise exception 'incomplet' using errcode='22023'; end if;
  -- Le même envoi arrivé deux fois : une seule réponse, dans sa dernière version.
  if v_cle is not null then
   select * into b from turath_private.forum_answers where author=u and cle=v_cle and post=p.id and (not hidden or suspendue) for update;
   if found then
    if b.hidden then raise exception 'relecture' using errcode='P0001'; end if;
    if (v_x,turath_private.texte_net(d->>'c'),v_m) is distinct from (b.body,b.citation,b.medias) then
     -- L'équipe avait gardé l'ancien texte, pas le nouveau : les signalements comptent de nouveau, à partir de zéro.
     if b.verifie is not null then delete from turath_private.forum_flags where answer=b.id; end if;
     update turath_private.forum_answers set body=v_x,citation=turath_private.texte_net(d->>'c'),medias=v_m,verifie=null where id=b.id;
    end if;
    return turath_private.tawfeex_paroles(array[b.id],u,'{}')->0;
   end if;
  end if;
  if (select count(*) from turath_private.forum_answers where author=u and created>now()-interval '24 hours')>=60 then raise exception 'limite-jour' using errcode='P0001'; end if;
  insert into turath_private.forum_answers(post,author,body,citation,medias,cle) values(p.id,u,v_x,turath_private.texte_net(d->>'c'),v_m,v_cle) returning * into b;
  return turath_private.tawfeex_paroles(array[b.id],u,'{}')->0;
 elsif p_action='repliquer' then
  if turath_private.signes(v_x)<1 then raise exception 'incomplet' using errcode='22023'; end if;
  v_id:=null;
  if v_cle is not null then
   select r.id,r.body is distinct from v_x,r.verifie is not null into v_id,v_neuf,v_relire from turath_private.forum_replies r where r.author=u and r.cle=v_cle and r.answer=b.id and not r.hidden for update;
   if v_neuf then
    if v_relire then delete from turath_private.forum_reply_flags where reply=v_id; end if;
    update turath_private.forum_replies set body=v_x,verifie=null where id=v_id;
   end if;
  end if;
  if v_id is null then
   if (select count(*) from turath_private.forum_replies where author=u and created>now()-interval '24 hours')>=120 then raise exception 'limite-jour' using errcode='P0001'; end if;
   insert into turath_private.forum_replies(answer,author,body,cle) values(b.id,u,v_x,v_cle) returning id into v_id;
  end if;
  return (select jsonb_build_object('id',r.id,'a',u,'nom',(select display_name from public.community_profiles where user_id=u),'x',r.body,'le',extract(epoch from r.created)::bigint) from turath_private.forum_replies r where r.id=v_id);
 elsif p_action='utile' then
  if b.author=u then raise insufficient_privilege; end if;
  if v_oui then insert into turath_private.forum_votes(answer,actor) values(b.id,u) on conflict do nothing; else delete from turath_private.forum_votes where answer=b.id and actor=u; end if;
  return jsonb_build_object('u',(select utiles from turath_private.forum_answers where id=b.id));
 elsif p_action='choisir' then
  if p.author<>u or not p.question then raise insufficient_privilege; end if;
  update turath_private.forum_answers set chosen=false where post=p.id and chosen and (id<>b.id or not v_oui);
  if v_oui then update turath_private.forum_answers set chosen=true where id=b.id and not chosen; end if;
  return to_jsonb(v_oui);
 elsif p_action='signaler' then
  if d->>'quoi'='post' and p.author<>u then
   insert into turath_private.market_reactions(post,actor,kind,reason) values(p.id,u,'report',v_motif) on conflict(post,actor,kind) do update set reason=excluded.reason;
  elsif d->>'quoi'='reponse' and b.author<>u then
   insert into turath_private.forum_flags(answer,actor,reason) values(b.id,u,v_motif) on conflict(answer,actor) do update set reason=excluded.reason;
  elsif d->>'quoi'='replique' then
   insert into turath_private.forum_reply_flags(reply,actor,reason) values((d->>'id')::uuid,u,v_motif) on conflict(reply,actor) do update set reason=excluded.reason;
  else raise insufficient_privilege; end if;
  return 'true';
 elsif p_action='reserver' then
  if p.author=u or not (p.net>0 or p.don) then raise insufficient_privilege; end if;
  select o.id into v_id from turath_private.market_orders o where o.post=p.id and o.buyer=u and o.state in ('requested','accepted','delivered');
  if v_id is not null then return (turath_private.tawfeex_commandes(array[v_id],u)->0)||'{"deja":true}'; end if;
  -- Qui ferme sa page ne vend plus : dans la première application, il ne pourrait même pas accepter.
  if not exists(select from public.community_profiles where user_id=p.author and directory_visible) then raise exception 'ferme' using errcode='P0001'; end if;
  if p.stock<1 then raise exception 'epuise' using errcode='P0001'; end if;
  if (d->>'total')::integer is distinct from p.net+p.margin then raise exception 'prix' using errcode='P0001'; end if;
  if (select count(*) from turath_private.market_orders where buyer=u and state='requested')>=10 then raise exception 'limite-demandes' using errcode='P0001'; end if;
  if (select count(*) from turath_private.market_orders where buyer=u and created>now()-interval '24 hours')>=30 then raise exception 'limite-jour' using errcode='P0001'; end if;
  insert into turath_private.market_orders(post,buyer,net,margin) values(p.id,u,p.net,p.margin) returning id into v_id;
  update turath_private.market_posts set stock=stock-1 where id=p.id;
  return turath_private.tawfeex_commandes(array[v_id],u)->0;
 end if;
 return null;
end $$;

-- L'équipe : relire ce qui est signalé, valider, épingler, suivre la place et le trafic. Personne ne juge ses propres textes.
create or replace function turath_private.tawfeex_regir(p_action text,d jsonb,u uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_id uuid:=(d->>'id')::uuid; v_garder boolean:=coalesce((d->>'garder')::boolean,false); v_motif text:=turath_private.texte_net(left(coalesce(d->>'motif',''),300)); v_auteur uuid; v_post uuid; v_limites jsonb;
 v_ligne turath_private.market_posts; v_marge integer; v_ids uuid[];
begin
 if not turath_private.can_moderate() then raise insufficient_privilege; end if;
 if p_action='a-relire' then
  return jsonb_build_object(
   'posts',coalesce((select jsonb_agg(to_jsonb(q) order by q.et='paused' desc,q.n desc) from (select p.id,p.author as a,c.display_name as nom,p.title as t,left(p.body,600) as x,p.medias as m,p.state as et,
      extract(epoch from p.created)::bigint as le,count(*) as n,jsonb_agg(distinct r.reason) as motifs from turath_private.market_posts p join turath_private.market_reactions r on r.post=p.id and r.kind='report'
      join public.community_profiles c on c.user_id=p.author where p.state in ('published','paused') and p.author<>u group by p.id,c.display_name order by p.state='paused' desc,n desc limit 30) q),'[]'),
   'reponses',coalesce((select jsonb_agg(to_jsonb(q) order by q.susp desc,q.n desc) from (select b.id,b.post,b.author as a,c.display_name as nom,left(b.body,600) as x,b.medias as m,b.suspendue as susp,
      extract(epoch from b.created)::bigint as le,count(*) as n,jsonb_agg(distinct f.reason) as motifs from turath_private.forum_answers b join turath_private.forum_flags f on f.answer=b.id
      join public.community_profiles c on c.user_id=b.author where (not b.hidden or b.suspendue) and b.author<>u group by b.id,c.display_name order by b.suspendue desc,n desc limit 30) q),'[]'),
   'repliques',coalesce((select jsonb_agg(to_jsonb(q) order by q.susp desc,q.n desc) from (select z.id,b.post,z.author as a,c.display_name as nom,z.body as x,z.suspendue as susp,
      extract(epoch from z.created)::bigint as le,count(*) as n,jsonb_agg(distinct f.reason) as motifs from turath_private.forum_replies z join turath_private.forum_reply_flags f on f.reply=z.id
      join turath_private.forum_answers b on b.id=z.answer join public.community_profiles c on c.user_id=z.author where not z.hidden and z.author<>u group by z.id,b.post,c.display_name order by z.suspendue desc,n desc limit 30) q),'[]'),
   'autres',coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(q)) order by q.n desc,q.le) from (select z.cible as id,z.quoi,z.qui as a,c.display_name as nom,l.title as t,left(coalesce(e.body,l.description,nullif(c.bio,'')),2000) as x,
      z.n,z.le,z.motifs,nullif(exists(select from turath_private.community_members m where m.user_id=z.qui and m.revoked_at is not null),false) as susp
     from (select x.cible,x.quoi,(array_agg(x.qui))[1] as qui,(array_agg(x.id order by x.le))[1] as premier,count(*) as n,extract(epoch from min(x.le))::bigint as le,jsonb_agg(distinct x.motif) as motifs
       from turath_private.tawfeex_plaintes(u) x group by x.cible,x.quoi order by count(*) desc,min(x.le) limit 30) z
     left join public.report_evidence e on z.quoi='message' and e.report_id=z.premier left join public.scholar_listings l on z.quoi='savant' and l.id=z.cible
     left join public.community_profiles c on c.user_id=z.qui) q),'[]'));
 elsif p_action='trancher' then
  if not v_garder and length(v_motif)<2 then raise exception 'incomplet' using errcode='22023'; end if;
  if d->>'quoi'='post' then
   update turath_private.market_posts set state=case when v_garder then 'published' else 'paused' end,comment=case when v_garder then '' else v_motif end,
     verifie=case when v_garder then now() end,epingle=case when v_garder then epingle end,reviewed_by=u,changed=now()
    where id=v_id and author<>u and state in ('published','paused') returning author,id into v_auteur,v_post;
   if not found then raise insufficient_privilege; end if;
   delete from turath_private.market_reactions where post=v_id and kind='report';
  elsif d->>'quoi'='reponse' then
   select post into v_post from turath_private.forum_answers where id=v_id;
   perform from turath_private.market_posts where id=v_post for update;
   update turath_private.forum_answers set hidden=not v_garder,suspendue=false,chosen=chosen and v_garder,verifie=now() where id=v_id and author<>u and (not hidden or suspendue) returning author into v_auteur;
   if not found then raise insufficient_privilege; end if;
   delete from turath_private.forum_flags where answer=v_id;
  elsif d->>'quoi'='replique' then
   update turath_private.forum_replies set hidden=not v_garder,suspendue=false,verifie=now() where id=v_id and author<>u and not hidden returning author,(select post from turath_private.forum_answers where id=answer) into v_auteur,v_post;
   if not found then raise insufficient_privilege; end if;
   delete from turath_private.forum_reply_flags where reply=v_id;
  elsif d->>'quoi' in ('membre','savant','message') then
   -- La décision et sa raison restent dans l'équipe. Suspendre un accès ou retirer une annonce se fait à part, par un administrateur.
   insert into public.report_reviews(report_id,status,reason) select x.id,case when v_garder then 'dismissed' else 'resolved' end,case when length(v_motif)<2 then 'Rien à reprocher' else v_motif end
     from turath_private.tawfeex_plaintes(u) x where x.cible=v_id and x.quoi=d->>'quoi'
    on conflict(report_id) do update set status=excluded.status,reason=excluded.reason;
   if not found then raise insufficient_privilege; end if;
   return 'true';
  else raise exception 'incomplet' using errcode='22023'; end if;
  insert into turath_private.market_log(actor,post,action) values(u,v_post,case when v_garder then 'keep_' else 'remove_' end||(d->>'quoi'));
  -- L'auteur sait toujours ce qui a été décidé.
  perform turath_private.tawfeex_avertir(v_auteur,'relecture',v_id,v_post,null);
  return 'true';
 elsif p_action='epingler' then
  update turath_private.market_posts set epingle=case when coalesce((d->>'jours')::integer,0)>0 then now()+make_interval(days=>least(30,(d->>'jours')::integer)) end where id=v_id and state='published';
  if not found then raise insufficient_privilege; end if;
  insert into turath_private.market_log(actor,post,action) values(u,v_id,'pin');
  return 'true';
 end if;
 if not turath_private.is_staff() then raise insufficient_privilege; end if;
 if p_action='a-valider' then
  -- La plus ancienne d'abord. « mg » est la part de TURÂTH prévue par la règle, « sig » le nombre de signalements qu'elle porte encore.
  v_ids:=array(select z.id from turath_private.market_posts z where z.state='pending' and z.author<>u and (d->'apres' is null or d->'apres'='null'::jsonb
    or (extract(epoch from z.created)::double precision,z.id)>((d->'apres'->>0)::double precision,(d->'apres'->>1)::uuid)) order by z.created,z.id limit 13);
  return jsonb_build_object('posts',coalesce((select jsonb_agg(e||jsonb_strip_nulls(jsonb_build_object('nt',nullif(z.net,0),'mg',nullif(z.margin,0),
     'sig',nullif((select count(*) from turath_private.market_reactions r where r.post=z.id and r.kind='report'),0))) order by n)
    from jsonb_array_elements(turath_private.tawfeex_cartes(v_ids[1:12],u,'{}',true)) with ordinality x(e,n) join turath_private.market_posts z on z.id=(e->>'id')::uuid),'[]'),
   'apres',case when cardinality(v_ids)>12 then (select jsonb_build_array(extract(epoch from z.created)::double precision,z.id) from turath_private.market_posts z where z.id=v_ids[12]) end);
 elsif p_action='valider' then
  select * into v_ligne from turath_private.market_posts where id=v_id and state='pending' and author<>u for update;
  if not found then raise insufficient_privilege; end if;
  v_marge:=case when v_garder and v_ligne.net>0 then coalesce((d->>'marge')::integer,v_ligne.margin) else v_ligne.margin end;
  if v_marge not between 0 and v_ligne.net or (not v_garder and length(v_motif)<2) then raise exception 'incomplet' using errcode='22023'; end if;
  -- La part prévue par la règle : en ligne tout de suite. Une autre part change le prix affiché : l'auteur doit d'abord l'accepter.
  update turath_private.market_posts set margin=v_marge,comment=v_motif,reviewed_by=u,changed=now(),state=case when not v_garder then 'rejected' when v_marge<>v_ligne.margin then 'offer' else 'published' end,
    verifie=case when v_garder and v_marge=v_ligne.margin then now() end,
    -- Une nouvelle publication entre dans le fil au moment où elle y arrive, pas à celui où elle a commencé à attendre. Une ancienne, corrigée, garde sa date.
    created=case when v_garder and v_marge=v_ligne.margin and retouche is null and aimes=0 and reponses=0 then now() else created end where id=v_ligne.id;
  delete from turath_private.market_reactions where post=v_ligne.id and kind='report';
  insert into turath_private.market_log(actor,post,action,amount) values(u,v_ligne.id,case when v_garder then 'approve' else 'reject' end,v_marge);
  return 'true';
 elsif p_action='sante' then
  if to_regclass('turath_private.garde_etat') is not null then
   select jsonb_agg(jsonb_build_object('quoi',quoi,'pris',pris,'max',au_total,'periode',periode,'pc',pour_cent) order by pour_cent desc,quoi) into v_limites from turath_private.garde_etat;
  end if;
  -- Les vrais membres et ce qu'ils publient : les exemples ne gonflent aucun de ces nombres.
  v_ids:=turath_private.tawfeex_exemples();
  return jsonb_build_object('comptes',(select count(*) from auth.users where deleted_at is null and id<>all(v_ids)),'comptes_7j',(select count(*) from auth.users where deleted_at is null and created_at>now()-interval '7 days' and id<>all(v_ids)),
   'actifs_30j',turath_private.tawfeex_actifs(),'membres',(select count(*) from turath_private.community_members where revoked_at is null and user_id<>all(v_ids)),
   'publications',(select count(*) from turath_private.market_posts where state='published' and author<>all(v_ids)),'publications_7j',(select count(*) from turath_private.market_posts where state='published' and created>now()-interval '7 days' and author<>all(v_ids)),
   'reponses',(select count(*) from turath_private.forum_answers where not hidden and author<>all(v_ids)),'reponses_7j',(select count(*) from turath_private.forum_answers where not hidden and created>now()-interval '7 days' and author<>all(v_ids)),
   'exemples',cardinality(v_ids),
   'base',pg_database_size(current_database()),
   'fichiers',(select jsonb_build_object('n',count(*),'octets',coalesce(sum((o.metadata->>'size')::bigint),0)) from storage.objects o where o.bucket_id='tawfeex'),
   'fichiers_max',(select fichiers_octets from turath_private.tawfeex_reglages where seul),
   'limites',v_limites,'trafic',turath_private.tawfeex_trafic(),'doigt',turath_private.tawfeex_au_doigt())
   ||(select jsonb_build_object('trafic_max',g.trafic_octets,'formule',g.formule,'photos',g.photos) from turath_private.tawfeex_reglages g where g.seul)||jsonb_build_object(
   'orphelins',jsonb_array_length(turath_private.tawfeex_regir('orphelins','{}',u)));
 elsif p_action='formule' then
  -- Le jour où TURÂTH paie Supabase, un seul geste relève toutes les limites, celles des Kamils, des Dollu, des séances et des wirds comprises. Et l'inverse.
  if coalesce(d->>'photos','auto') not in ('auto','doigt') or coalesce(d->>'nom','pro') not in ('gratuite','pro') or not (d ? 'photos' or d ? 'nom') then raise exception 'incomplet' using errcode='22023'; end if;
  update turath_private.tawfeex_reglages set photos=coalesce(d->>'photos',photos) where seul;
  if d ? 'nom' then perform turath_private.tawfeex_formule(d->>'nom'); end if;
  insert into turath_private.market_log(actor,action) values(u,case when d ? 'nom' then 'plan_'||(d->>'nom') else 'photos_'||(d->>'photos') end);
  return 'true';
 elsif p_action='exemples' then
  -- Les comptes d'exemple : les voir, les montrer ou les cacher, les remettre à neuf, entrer dans l'un d'eux. Le contenu et ces gestes viennent de community-tawfeex-exemples.sql.
  if to_regprocedure('turath_private.tawfeex_exemples_regir(jsonb,uuid)') is null then return '{"absent":true}'; end if;
  return turath_private.tawfeex_exemples_regir(d,u);
 elsif p_action='orphelins' then
  -- Ce que les téléphones n'ont pas effacé eux-mêmes : les fichiers d'un compte supprimé, et ceux d'un membre qui n'est pas revenu depuis.
  return coalesce((with utiles as materialized (select t.nom from turath_private.tawfeex_utiles t)
   select jsonb_agg(q.name) from (select o.name from storage.objects o where o.bucket_id='tawfeex' and (o.created_at<now()-interval '1 day'
     or not exists(select from auth.users c where c.id=case when o.name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/' then split_part(o.name,'/',1)::uuid end)) and not exists(select from utiles where utiles.nom=o.name)
   order by o.created_at limit 100) q),'[]');
 end if;
 return null;
end $$;

-- Les photos, les voix et les vidéos reçues par un appareil, annoncées avec sa lecture suivante. Une annonce sur dix est comptée, pour dix.
create or replace function turath_private.tawfeex_recu(p jsonb) returns void language plpgsql volatile security definer set search_path='' as $$
declare v_part real:=(select g.part from turath_private.tawfeex_reglages g where g.seul); v bigint;
begin
 if jsonb_typeof(p) is distinct from 'number' or to_regclass('turath_private.garde_plafonds') is null then return; end if;
 v:=least(12000000,greatest(0,p::text::numeric));
 if v>0 and random()<v_part then perform turath_private.garde_passe('tawfeex-photos',ceil(v/v_part)::bigint); end if;
end $$;
-- Au-delà de sa formule, Supabase écrit un e-mail, laisse un délai, puis coupe tout jusqu'au mois suivant : la connexion, les Kamils et les Dollu aussi.
-- À 85 % de leur part, les photos attendent donc qu'on les touche, pour tout le monde. Elles reviennent d'elles-mêmes quand les jours chargés sortent du mois.
create or replace function turath_private.tawfeex_au_doigt() returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 if (select g.photos='doigt' from turath_private.tawfeex_reglages g where g.seul) then return true; end if;
 if to_regclass('turath_private.garde_plafonds') is null then return false; end if;
 return coalesce((select turath_private.garde_pris(l.quoi,l.jours)>=0.85*l.tous from turath_private.garde_plafonds l where l.quoi='tawfeex-photos'),false);
end $$;
-- Ce que la base a envoyé depuis trente jours : le fil, les Dollu, les wirds, les longues listes.
create or replace function turath_private.tawfeex_trafic() returns bigint language plpgsql stable security definer set search_path='' as $$
begin
 if to_regclass('turath_private.garde_totaux') is null then return 0; end if;
 return coalesce((select sum(t.n) from turath_private.garde_totaux t where t.quoi like '%-lu' and t.jour>(now() at time zone 'utc')::date-30),0);
end $$;
-- Ce qui se remplit le plus, en pour cent de la formule : la base, les fichiers, les comptes actifs, le trafic, et chaque limite d'usage. La page de santé montre les mêmes.
create or replace function turath_private.tawfeex_plein() returns integer language plpgsql stable security definer set search_path='' as $$
declare v numeric;
begin
 select greatest(pg_database_size(current_database())/case when g.formule='pro' then 8e9 else 5e8 end,g.fichiers_pris::numeric/g.fichiers_octets,g.actifs/case when g.formule='pro' then 1e5 else 5e4 end,turath_private.tawfeex_trafic()::numeric/g.trafic_octets) into v
  from turath_private.tawfeex_reglages g where g.seul;
 if to_regclass('turath_private.garde_etat') is not null then v:=greatest(v,(select max(e.pour_cent)/100 from turath_private.garde_etat e)); end if;
 return round(100*v);
end $$;
-- Une réponse prête à partir. Quand une connexion ou tout le mois a dépassé sa part, la lecture attend : le reste de l'application n'est pas privé de réseau.
create or replace function turath_private.tawfeex_rend(v jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare l record; v_part real:=(select g.part from turath_private.tawfeex_reglages g where g.seul); v_poids bigint; v_moi bigint;
begin
 if to_regclass('turath_private.garde_plafonds') is null then return v; end if; -- limites retirées par community-garde-revert.sql
 select * into l from turath_private.garde_plafonds where quoi='tawfeex-lu';
 if not found then return v; end if;
 v_poids:=ceil(greatest(1,octet_length(v::text)/3)/v_part);
 select c.n into v_moi from turath_private.garde_connexions c where c.jour=(now() at time zone 'utc')::date and c.cle=turath_private.garde_cle() and c.quoi='tawfeex-lu';
 if coalesce(v_moi,0)+v_poids>(case when turath_private.garde_pris('tawfeex-lu',l.jours)+v_poids>l.tous or turath_private.tawfeex_trafic()+v_poids>0.95*(select g.trafic_octets from turath_private.tawfeex_reglages g where g.seul) then l.garanti else l.un end) then return '{"e":"busy"}'; end if;
 if random()<v_part then perform turath_private.garde_passe('tawfeex-lu',v_poids); end if;
 return v;
end $$;

create or replace function turath_reader.tawfeex(p_action text,p_data jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb;
begin
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>40000 then raise exception 'incomplet' using errcode='22023'; end if;
 -- Un compte exclu, fermé ou sans adresse confirmée lit comme un visiteur, et n'agit pas.
 if u is not null and not (turath_private.is_member() and exists(select from auth.users where id=u and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<=now()))) then u:=null; end if;
 if p_action in ('accueil','fil','marche','un','reponses','repliques','chercher','semblables','themes','profil','reponses-de','membres','bloques','pouls','activite','vu','commandes','moi') then
  v:=turath_private.tawfeex_rend(turath_private.tawfeex_lire(p_action,p_data,u));
  -- Une lecture refusée ne compte pas les photos qu'elle annonce : l'appareil les redira avec la suivante.
  if v->>'e' is distinct from 'busy' then perform turath_private.tawfeex_recu(p_data->'recu'); end if;
  return v;
 end if;
 if u is null then raise insufficient_privilege; end if;
 if p_action in ('a-relire','trancher','epingler','a-valider','valider','sante','formule','orphelins','exemples') then v:=turath_private.tawfeex_regir(p_action,p_data,u);
 elsif p_action in ('publier','modifier','retirer','repondre','repliquer','retirer-reponse','retirer-replique','aimer','garder','utile','choisir','suivre','signaler','reserver','commande','ouvrir') then
  v:=turath_private.tawfeex_agir(p_action,p_data,u);
 end if;
 if v is null then raise exception 'action inconnue' using errcode='22023'; end if;
 return v;
end $$;
create or replace function public.tawfeex(p_action text,p_data jsonb default '{}') returns jsonb language sql volatile security invoker set search_path='' as $$select turath_reader.tawfeex(p_action,p_data)$$;

-- L'application déjà installée lit par ses propres fonctions, qui restent telles quelles, à quelques détails près. L'annulation les remet comme avant.
-- Elle ne sait montrer ni une photo ou une voix d'ici, ni un don : une ligne le dit à leur place. Une publication corrigée après des signalements attend l'équipe, là aussi.
-- Et elle ne sait pas dire qu'un compte est un exemple : elle ne les montre à personne, sauf à un administrateur et entre eux.
-- L'administration n'est pas inscrite parmi les membres : « Demander une réponse » la refusait, à tort.
create or replace function turath_private.tawfeex_avant(p_texte text,p_medias jsonb,p_don boolean,p_lieu text) returns text language sql immutable set search_path='' as $$
 select concat_ws(E'\n\n',case when p_don then 'À donner'||coalesce(' · '||nullif(p_lieu,''),'')||'. Mets TURÂTH à jour pour le demander.' end,nullif(p_texte,''),
  case when p_medias<>'[]'::jsonb then 'Photo, voix ou vidéo jointe : mets TURÂTH à jour pour la voir ou l’écouter.' end)
$$;
create or replace function turath_private.tawfeex_anciennes(p_avec boolean) returns void language plpgsql volatile set search_path='' as $$
declare x record; v text;
begin
 for x in select * from (values
   ('turath_private.forum(text,jsonb)','p.title,p.body,p.topic,p.question,p.locality','p.title,turath_private.tawfeex_avant(p.body,p.medias,p.don,p.locality) as body,p.topic,p.question,p.locality'),
   ('turath_private.forum(text,jsonb)','b.author,b.body,b.created,b.citation','b.author,turath_private.tawfeex_avant(b.body,b.medias,false,null) as body,b.created,b.citation'),
   ('turath_private.forum(text,jsonb)','or item.reviewed_by is not null','or (item.reviewed_by is not null or item.retouche is not null)'),
   ('turath_private.market(text,jsonb)','p.title,p.body,p.locality,p.net','p.title,turath_private.tawfeex_avant(p.body,p.medias,p.don,p.locality) as body,p.locality,p.net'),
   ('turath_reader.feed(timestamptz,uuid,text,text)','p.title,p.body,p.topic,p.question,p.created','p.title,turath_private.tawfeex_avant(p.body,p.medias,p.don,p.locality) as body,p.topic,p.question,p.created'),
   ('turath_reader.feed(timestamptz,uuid,text,text)','where p.state=''published'' and u.email_confirmed_at is not null','where p.state=''published'' and not turath_private.tawfeex_exemple(p.author) and u.email_confirmed_at is not null'),
   ('turath_private.market(text,jsonb)','from turath_private.market_orders where state=''completed''','from turath_private.market_orders o where state=''completed'' and not turath_private.tawfeex_exemple(buyer) and not turath_private.tawfeex_exemple((select p.author from turath_private.market_posts p where p.id=o.post))'),
   ('public.community_ask(text,jsonb)','not exists(select from turath_private.community_members where user_id=u and revoked_at is null) then','not turath_private.is_member() then'),
   ('public.community_ask(text,jsonb)','and turath_private.can_contact(p.user_id)','and turath_private.can_contact(p.user_id) and turath_private.tawfeex_ensemble(p.user_id,(select author from turath_private.market_posts where id=q))'),
   ('public.community_ask(text,jsonb)','order by exists(select from turath_private.forum_follows f','order by turath_private.tawfeex_exemple(p.user_id),exists(select from turath_private.forum_follows f'),
   ('public.community_ask(text,jsonb)','or not turath_private.can_contact(t) then','or not turath_private.can_contact(t) or not turath_private.tawfeex_ensemble(t,(select author from turath_private.market_posts where id=q)) then'),
   ('turath_private.can_contact(uuid)','p_other<>auth.uid() and turath_private.member_active(p_other)','p_other<>auth.uid() and turath_private.tawfeex_ensemble(auth.uid(),p_other) and turath_private.member_active(p_other)')) z(quoi,avant,apres) loop
  v:=pg_get_functiondef(to_regprocedure(x.quoi));
  if not p_avec then if strpos(v,x.apres)>0 then execute replace(v,x.apres,x.avant); end if;
  elsif strpos(v,x.apres)=0 then
   if coalesce(strpos(v,x.avant),0)=0 then raise exception 'Fonction inattendue : %',x.quoi; end if;
   execute replace(v,x.avant,x.apres);
  end if;
 end loop;
end $$;
do $$ begin perform turath_private.tawfeex_anciennes(true); end $$;
create or replace view public.community_directory with (security_invoker=true) as
 select p.user_id,p.display_name,p.bio,p.languages,turath_private.is_verified(p.user_id) as verified
 from public.community_profiles p where p.directory_visible and p.user_id not between '00000000-0000-4000-8000-000000000000'::uuid and '00000000-0000-4000-8000-0000000000ff'::uuid;
-- La raison d'une décision de l'équipe reste dans l'équipe : une ancienne règle la laissait lire à la personne qui avait signalé.
drop policy if exists report_review_read on public.report_reviews;
create policy report_review_read on public.report_reviews for select to authenticated using((select turath_private.can_moderate()));

revoke all on turath_private.tawfeex_reglages,turath_private.forum_replies,turath_private.forum_reply_flags,turath_private.tawfeex_avis,turath_private.tawfeex_vu,turath_private.tawfeex_membres,
 turath_private.tawfeex_auteurs,turath_private.tawfeex_posts,turath_private.tawfeex_reponses,turath_private.tawfeex_utiles from public,anon,authenticated;
revoke all on function turath_private.plat(text),turath_private.mots_rayon(text,text,boolean),turath_private.texte_net(text),turath_private.signes(text),turath_private.mots_cherches(text),
 turath_private.tawfeex_exemple(uuid),turath_private.tawfeex_exemples(),turath_private.tawfeex_ensemble(uuid,uuid),
 turath_private.tawfeex_parts(),turath_private.tawfeex_formule(text),turath_private.tawfeex_limites(),turath_private.tawfeex_abonnes(uuid),turath_private.tawfeex_etape(),turath_private.tawfeex_montre(text),turath_private.tawfeex_actifs(),
 turath_private.tawfeex_avant(text,jsonb,boolean,text),turath_private.tawfeex_anciennes(boolean),
 turath_private.tawfeex_libres(jsonb,uuid),turath_private.tawfeex_inutiles(uuid),turath_private.tawfeex_relever(),turath_private.tawfeex_delais(),turath_private.tawfeex_commandes(uuid[],uuid),turath_private.tawfeex_avis_de(uuid,uuid[],timestamptz,integer),
 turath_private.tawfeex_proches(text,uuid,uuid[],boolean,text),turath_private.tawfeex_recompte(uuid),turath_private.tawfeex_merite(uuid),turath_private.tawfeex_avertir(uuid,text,uuid,uuid,uuid),turath_private.tawfeex_apres(),
 turath_private.tawfeex_depot(),turath_private.tawfeex_joindre(jsonb,uuid,integer),turath_private.tawfeex_fichiers(jsonb),turath_private.tawfeex_cartes(uuid[],uuid,uuid[],boolean),
 turath_private.tawfeex_paroles(uuid[],uuid,uuid[]),turath_private.tawfeex_plaintes(uuid),turath_private.tawfeex_a_faire(uuid),turath_private.tawfeex_lire(text,jsonb,uuid),turath_private.tawfeex_agir(text,jsonb,uuid),turath_private.tawfeex_regir(text,jsonb,uuid),
 turath_private.tawfeex_recu(jsonb),turath_private.tawfeex_au_doigt(),turath_private.tawfeex_trafic(),turath_private.tawfeex_plein(),turath_private.tawfeex_rend(jsonb),turath_reader.tawfeex(text,jsonb),public.tawfeex(text,jsonb) from public,anon,authenticated;
grant execute on function turath_private.tawfeex_depot(),turath_private.tawfeex_montre(text) to authenticated;
-- Un membre enregistre lui-même son profil : l'index des noms doit pouvoir calculer le sien. Cette fonction ne lit rien, elle enlève des accents.
grant execute on function turath_private.plat(text) to authenticated,service_role;
-- L'hébergeur relance sans fin une demande refusée avec le code 40001. Trois anciennes fonctions s'en servaient pour dire « le prix a changé » ou « recharge la page » : elles répondent maintenant tout de suite.
do $$ declare f oid; begin
 for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','turath_private','turath_reader') and p.prosrc like '%errcode=''40001''%' loop
  execute replace(pg_get_functiondef(f),'errcode=''40001''','errcode=''23514''');
 end loop;
end $$;
grant execute on function turath_reader.tawfeex(text,jsonb),public.tawfeex(text,jsonb) to anon,authenticated;
commit;
