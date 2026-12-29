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
 part real not null default 0.1 check(part>0 and part<=1) -- une lecture sur dix est comptée, pour dix
);
insert into turath_private.tawfeex_reglages default values on conflict do nothing;
insert into turath_private.garde_plafonds(quoi,un,tous,jours,garanti) values
 ('tawfeex-lu',150000000,3000000000,30,6000000) -- octets du fil, estimés après compression, soit 25 000 pages par connexion et par jour ; le reste du mois va aux Kamils, aux Dollu et aux wirds
on conflict(quoi) do nothing;

-- Un texte sans accents, sans signes de transcription ni voyelles arabes : « khassaide » trouve « Khassaïdes », « القران » trouve « القرآن ».
create or replace function turath_private.plat(t text) returns text language sql immutable parallel safe set search_path='' as $$
 select regexp_replace(normalize(lower(coalesce(t,'')),NFKD),'[\u0300-\u036f\u0640\u064b-\u065f\u0670\u02be\u02bf\u2018\u2019''`]','','g')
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
 add column if not exists aimes integer not null default 0,
 add column if not exists reponses integer not null default 0,
 add column if not exists echos integer not null default 0;         -- l'accueil fait par les autres : j'aime, garder ×2, chaque personne qui répond ×3
alter table turath_private.market_posts
 add column if not exists texte text generated always as (turath_private.plat(title||' '||topic||' '||locality||' '||left(body,800))) stored,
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
create index if not exists tawfeex_epingle on turath_private.market_posts(epingle) where epingle is not null;
create index if not exists tawfeex_recherche on turath_private.market_posts using gin(texte extensions.gin_trgm_ops) where state='published';

alter table turath_private.market_reactions add column if not exists le timestamptz not null default now();
alter table turath_private.forum_votes add column if not exists le timestamptz not null default now();
alter table turath_private.forum_follows add column if not exists le timestamptz not null default now();
alter table turath_private.forum_answers
 add column if not exists medias jsonb not null default '[]',
 add column if not exists utiles integer not null default 0,
 add column if not exists suspendue boolean not null default false,
 add column if not exists verifie timestamptz;
alter table turath_private.forum_answers drop constraint if exists forum_answers_body_check,drop constraint if exists tawfeex_reponse;
alter table turath_private.forum_answers add constraint tawfeex_reponse check(length(body)<=3000 and (length(btrim(body))>=2 or medias<>'[]'::jsonb)
 and jsonb_typeof(medias)='array' and jsonb_array_length(medias)<=3);

-- Les réactions à une réponse, sur un seul niveau.
create table if not exists turath_private.forum_replies(
 id uuid primary key default gen_random_uuid(),
 answer uuid not null references turath_private.forum_answers(id) on delete cascade,
 author uuid not null references public.community_profiles(user_id) on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 1000),
 created timestamptz not null default now(),
 hidden boolean not null default false,
 suspendue boolean not null default false,
 verifie timestamptz
);
create index if not exists forum_replies_answer on turath_private.forum_replies(answer,created);
create index if not exists forum_replies_author on turath_private.forum_replies(author,created);
create table if not exists turath_private.forum_reply_flags(
 reply uuid not null references turath_private.forum_replies(id) on delete cascade,
 actor uuid not null references public.community_profiles(user_id) on delete cascade,
 reason text not null check(length(btrim(reason)) between 2 and 300),
 primary key(reply,actor)
);
create index if not exists forum_reply_flags_actor on turath_private.forum_reply_flags(actor);

-- L'activité : une ligne par sujet, pas une par geste. Cent personnes qui aiment une publication n'en font qu'une.
create table if not exists turath_private.tawfeex_avis(
 pour uuid not null references public.community_profiles(user_id) on delete cascade,
 sorte text not null check(sorte in ('aime','reponse','replique','utile','choisie','suivi','demande','commande','relecture')),
 objet uuid not null,
 post uuid references turath_private.market_posts(id) on delete cascade,
 acteur uuid references public.community_profiles(user_id) on delete set null,
 le timestamptz not null default now(),
 primary key(pour,sorte,objet)
);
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
  p.etat,p.fond,p.medias,p.epingle,p.retouche,p.aimes,p.reponses,p.created,p.chaleur,p.texte,
  case when p.net>0 or p.don then coalesce(nullif(p.rayon,''),'livres') else '' end as rayon,a.nom,a.savant,
  (a.ouvert and p.created>=(select s.public_since from turath_private.open_settings s where s.singleton))
   or exists(select from turath_private.open_posts o where o.post=p.id) as ouvert
 from turath_private.market_posts p join turath_private.tawfeex_auteurs a on a.user_id=p.author;
create view turath_private.tawfeex_reponses as
 select b.id,b.post,b.author,b.body,b.citation,b.created,b.chosen,b.utiles,b.medias,a.nom,a.savant,
  a.ouvert and b.created>=(select g.reponses_depuis from turath_private.tawfeex_reglages g where g.seul) as ouvert
 from turath_private.forum_answers b join turath_private.tawfeex_auteurs a on a.user_id=b.author
 where not b.hidden and not b.suspendue;

-- Les comptes d'une publication, refaits à chaque geste : toujours exacts, même si plusieurs personnes agissent ensemble.
create or replace function turath_private.tawfeex_recompte(p_post uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform from turath_private.market_posts where id=p_post for update;
 update turath_private.market_posts p set aimes=n.aimes,reponses=n.reponses,echos=n.aimes+2*n.gardes+3*n.gens from (
  select (select count(*) from turath_private.market_reactions r where r.post=p_post and r.kind='like' and r.actor<>q.author) as aimes,
   (select count(*) from turath_private.market_reactions r where r.post=p_post and r.kind='save' and r.actor<>q.author) as gardes,
   (select count(*) from turath_private.forum_answers b where b.post=p_post and not b.hidden and not b.suspendue) as reponses,
   (select count(distinct b.author) from turath_private.forum_answers b where b.post=p_post and not b.hidden and not b.suspendue and b.author<>q.author) as gens
  from turath_private.market_posts q where q.id=p_post) n
 where p.id=p_post and (p.aimes,p.reponses,p.echos) is distinct from (n.aimes::int,n.reponses::int,(n.aimes+2*n.gardes+3*n.gens)::int);
end $$;
create or replace function turath_private.tawfeex_merite(p_qui uuid) returns void language sql security definer set search_path='' as $$
 insert into turath_private.tawfeex_membres as t(qui,utiles) select c.user_id,(select coalesce(sum(b.utiles),0) from turath_private.forum_answers b where b.author=p_qui and not b.hidden)
  from public.community_profiles c where c.user_id=p_qui on conflict(qui) do update set utiles=excluded.utiles where t.utiles<>excluded.utiles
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
    update turath_private.market_posts set state='paused',comment='Signalée par plusieurs membres. L’équipe la relit.',changed=now()
     where id=v_post and state='published' and verifie is null returning author into v_auteur;
    if found then perform turath_private.tawfeex_avertir(v_auteur,'relecture',v_post,v_post,null); end if;
   end if;
  end if;
 elsif tg_table_name='forum_answers' then
  v_post:=coalesce(new.post,old.post);
  perform turath_private.tawfeex_recompte(v_post);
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
  select author into v_auteur from turath_private.market_posts where id=new.post;
  if auth.uid()=new.buyer then perform turath_private.tawfeex_avertir(v_auteur,'commande',new.id,new.post,new.buyer);
  else perform turath_private.tawfeex_avertir(new.buyer,'commande',new.id,new.post,v_auteur); end if;
 elsif tg_table_name='forum_flags' then
  select count(*) into v_n from turath_private.forum_flags f join turath_private.community_members m on m.user_id=f.actor
   where f.answer=new.answer and m.joined_at<now()-interval '1 day';
  if v_n>=v_seuil then
   update turath_private.forum_answers set suspendue=true,chosen=false where id=new.answer and verifie is null and not hidden and not suspendue
    returning author,post into v_auteur,v_post;
   if found then perform turath_private.tawfeex_avertir(v_auteur,'relecture',new.answer,v_post,null); end if;
  end if;
 elsif tg_table_name='forum_reply_flags' then
  select count(*) into v_n from turath_private.forum_reply_flags f join turath_private.community_members m on m.user_id=f.actor
   where f.reply=new.reply and m.joined_at<now()-interval '1 day';
  if v_n>=v_seuil then update turath_private.forum_replies set suspendue=true where id=new.reply and verifie is null; end if;
 end if;
 return null;
end $$;
do $$ declare t text; quand text; begin
 for t,quand in values ('market_reactions','insert or delete'),('forum_answers','insert or delete or update of hidden,suspendue,chosen'),
  ('forum_votes','insert or delete'),('forum_replies','insert'),('forum_follows','insert'),('answer_requests','insert'),
  ('market_orders','insert or update of state'),('forum_flags','insert'),('forum_reply_flags','insert') loop
  execute format('drop trigger if exists tawfeex_apres on turath_private.%I',t);
  execute format('create trigger tawfeex_apres after %s on turath_private.%I for each row execute function turath_private.tawfeex_apres()',quand,t);
 end loop;
end $$;
-- Les comptes de ce qui existe déjà.
select turath_private.tawfeex_recompte(id) from turath_private.market_posts where aimes=0 and reponses=0
 and (exists(select from turath_private.market_reactions r where r.post=id) or exists(select from turath_private.forum_answers b where b.post=id));
update turath_private.forum_answers b set utiles=(select count(*) from turath_private.forum_votes v where v.answer=b.id)
 where utiles=0 and exists(select from turath_private.forum_votes v where v.answer=b.id);
select turath_private.tawfeex_merite(q.author) from (select distinct author from turath_private.forum_answers where utiles>0) q;

-- Les photos, les voix et les vidéos vivent dans un espace de fichiers, hors de la base. Chacun ne dépose que dans son dossier ;
-- le nom est tiré au hasard et un fichier ne se remplace pas. Toute personne qui a l'adresse d'un fichier peut l'ouvrir.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('tawfeex','tawfeex',true,8388608,array['image/webp','image/jpeg','audio/webm','audio/mp4','video/mp4','video/webm'])
 on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create or replace function turath_private.tawfeex_depot() returns boolean language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); g turath_private.tawfeex_reglages; v_n bigint; v_o bigint;
begin
 if u is null or not turath_private.is_member() or not exists(select from public.community_profiles where user_id=u) then return false; end if;
 select * into g from turath_private.tawfeex_reglages where seul;
 select count(*) filter(where o.created_at>now()-interval '1 day'),coalesce(sum((o.metadata->>'size')::bigint),0) into v_n,v_o
  from storage.objects o where o.bucket_id='tawfeex' and o.name>=u||'/' and o.name<u||'0';
 -- Une photo compte deux fichiers, la petite et la grande.
 if v_n>=80 or v_o>=g.membre_octets then return false; end if;
 return (select coalesce(sum((o.metadata->>'size')::bigint),0) from storage.objects o where o.bucket_id='tawfeex')<g.fichiers_octets;
end $$;
drop policy if exists tawfeex_deposer on storage.objects;
drop policy if exists tawfeex_retrouver on storage.objects;
drop policy if exists tawfeex_effacer on storage.objects;
create policy tawfeex_deposer on storage.objects for insert to authenticated with check(bucket_id='tawfeex'
 and split_part(name,'/',1)=(select auth.uid())::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg|webm|m4a|mp4)$' and (select turath_private.tawfeex_depot()));
create policy tawfeex_retrouver on storage.objects for select to authenticated using(bucket_id='tawfeex'
 and (split_part(name,'/',1)=(select auth.uid())::text or (select turath_private.can_moderate())));
create policy tawfeex_effacer on storage.objects for delete to authenticated using(bucket_id='tawfeex'
 and (split_part(name,'/',1)=(select auth.uid())::text or (select turath_private.can_moderate())));

-- Ce qui est joint : i, une photo (p petite, g grande) ; v, une voix (s secondes, o l'onde) ; f, une vidéo (a son image fixe).
-- Seuls les fichiers réellement déposés par l'auteur sont acceptés, et seuls les champs connus sont gardés.
create or replace function turath_private.tawfeex_joindre(p jsonb,u uuid,p_max integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare e jsonb; r jsonb:='[]'; v_noms text[]:='{}'; v_voix integer:=0; v_film integer:=0;
 v_nom text:='^'||u||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.';
begin
 if p is null or p='null'::jsonb or p='[]'::jsonb then return r; end if;
 if jsonb_typeof(p)<>'array' or jsonb_array_length(p)>p_max or octet_length(p::text)>8000 then raise exception 'medias' using errcode='22023'; end if;
 for e in select value from jsonb_array_elements(p) loop
  if e->>'t'='i' and e->>'p' ~ (v_nom||'(webp|jpg)$') and e->>'g' ~ (v_nom||'(webp|jpg)$') and e->>'w' ~ '^[1-9][0-9]{0,4}$' and e->>'h' ~ '^[1-9][0-9]{0,4}$'
   and e->>'c' ~ '^#[0-9a-f]{6}$' then
   r:=r||jsonb_build_object('t','i','p',e->>'p','g',e->>'g','w',(e->>'w')::int,'h',(e->>'h')::int,'c',e->>'c'); v_noms:=v_noms||array[e->>'p',e->>'g'];
  elsif e->>'t'='v' and e->>'p' ~ (v_nom||'(webm|m4a|mp4)$') and e->>'s' ~ '^[1-9][0-9]{0,2}$' and (e->>'s')::int<=180 and e->>'o' ~ '^[0-9a-z]{8,64}$' then
   r:=r||jsonb_build_object('t','v','p',e->>'p','s',(e->>'s')::int,'o',e->>'o'); v_noms:=v_noms||(e->>'p'); v_voix:=v_voix+1;
  elsif e->>'t'='f' and e->>'p' ~ (v_nom||'(webm|mp4)$') and e->>'a' ~ (v_nom||'(webp|jpg)$') and e->>'s' ~ '^[1-9][0-9]{0,2}$' and (e->>'s')::int<=180
   and e->>'w' ~ '^[1-9][0-9]{0,4}$' and e->>'h' ~ '^[1-9][0-9]{0,4}$' then
   r:=r||jsonb_build_object('t','f','p',e->>'p','a',e->>'a','s',(e->>'s')::int,'w',(e->>'w')::int,'h',(e->>'h')::int); v_noms:=v_noms||array[e->>'p',e->>'a']; v_film:=v_film+1;
  else raise exception 'medias' using errcode='22023'; end if;
 end loop;
 if v_voix>1 or v_film>1 or (select count(distinct n) from unnest(v_noms) n)<>cardinality(v_noms)
  or (select count(*) from storage.objects o where o.bucket_id='tawfeex' and o.name=any(v_noms))<>cardinality(v_noms) then
  raise exception 'medias' using errcode='22023'; end if;
 return r;
end $$;
create or replace function turath_private.tawfeex_fichiers(p jsonb) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(f),'[]') from jsonb_array_elements(p) e cross join lateral unnest(array[e->>'p',e->>'g',e->>'a']) f where f is not null
$$;

-- Les cartes du fil, dans l'ordre demandé. Les champs vides sont omis : une page de fil tient en quelques Ko.
-- k q question, p partage, a annonce · t titre · x texte · lg coupé · s sujet · v ville · r rayon · e état · px prix · dn à donner · st stock · f fond
-- nt ce que reçoit le vendeur, pour lui seul · m photos et voix · am anciennes photos · le date · mo retouchée · j j'aime · n réponses · jm gm sm les gestes du lecteur · mr la meilleure réponse
create or replace function turath_private.tawfeex_cartes(p_ids uuid[],u uuid,p_bloques uuid[],p_entier boolean) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',p.id,'a',p.author,'nom',p.nom,'sv',nullif(p.savant,false),
  'k',case when p.question then 'q' when p.annonce then 'a' else 'p' end,'t',nullif(p.title,''),
  'x',nullif(case when p_entier then p.body else left(p.body,360) end,''),'lg',nullif(not p_entier and length(p.body)>360,false),
  's',nullif(p.topic,''),'v',nullif(p.locality,''),'r',nullif(p.rayon,''),'e',nullif(p.etat,''),'px',nullif(p.total,0),'dn',nullif(p.don,false),
  'st',case when p.annonce then p.stock end,'f',nullif(p.fond,0),'m',nullif(p.medias,'[]'::jsonb),
  'am',case when u is not null and p.medias='[]'::jsonb then (select jsonb_array_length(x.files) from turath_private.market_media x where x.post=p.id) end,
  'le',extract(epoch from p.created)::bigint,'mo',nullif(p.retouche is not null,false),'j',nullif(p.aimes,0),'n',nullif(p.reponses,0),
  'ep',nullif(coalesce(p.epingle>now(),false),false),
  'jm',nullif(exists(select from turath_private.market_reactions r where r.post=p.id and r.actor=u and r.kind='like'),false),
  'gm',nullif(exists(select from turath_private.market_reactions r where r.post=p.id and r.actor=u and r.kind='save'),false),
  'sm',nullif(exists(select from turath_private.forum_follows f where f.actor=u and f.author=p.author),false),
  'et',case when p.author=u and p.state<>'published' then p.state end,'co',case when p.author=u then nullif(p.comment,'') end,
  'pr',case when p.author=u then not p.ouvert end,'nt',case when p.author=u then nullif(p.net,0) end,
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
  where u is not null or (a.ouvert and r.created>=(select g.reponses_depuis from turath_private.tawfeex_reglages g where g.seul))) s
$$;

-- La lecture, avec ou sans compte. u vaut null pour un visiteur.
-- L'hébergeur arrondit les nombres à quinze chiffres : la place où reprendre un fil doit garder les siens, sinon une publication revient d'une page à l'autre.
create or replace function turath_private.tawfeex_lire(p_action text,d jsonb,u uuid) returns jsonb language plpgsql volatile security definer set search_path='' set extra_float_digits=1 as $$
declare v_bloques uuid[]:='{}'; v_n integer:=least(30,greatest(1,coalesce((d->>'n')::integer,16))); v_de integer:=least(3000,greatest(0,coalesce((d->>'de')::integer,0)));
 v_id uuid; v_ids uuid[]; v_vals double precision[]; v_mode text; v_sujet text; v_val double precision; v_cur uuid; v_ligne turath_private.tawfeex_posts;
 v_mots text[]; v_mot text; v_q text; v_ville text; v_rayon text; v_tri text; v jsonb; r jsonb;
begin
 if u is not null then
  select coalesce(array_agg(case when blocker_id=u then blocked_id else blocker_id end),'{}') into v_bloques from public.community_blocks where u in (blocker_id,blocked_id);
 end if;
 if p_action='accueil' then
  r:=turath_private.tawfeex_lire('fil',jsonb_build_object('mode','toi','n',v_n),u)
   ||jsonb_build_object('marche',turath_private.tawfeex_lire('marche','{"n":8}',u)->'posts','themes',turath_private.tawfeex_lire('themes','{}',u));
  if u is not null then r:=r||jsonb_build_object('membres',turath_private.tawfeex_lire('membres','{"n":8}',u),'pouls',turath_private.tawfeex_lire('pouls','{}',u)); end if;
  return r;
 elsif p_action='fil' then
  v_mode:=coalesce(d->>'mode','toi'); v_sujet:=btrim(coalesce(d->>'s',''));
  if v_mode not in ('toi','recents','questions','sans-reponse','partages','suivis','gardes','auteur','miens') then raise exception 'mode' using errcode='22023'; end if;
  if u is null and v_mode in ('suivis','gardes','miens') then raise insufficient_privilege; end if;
  v_id:=(d->>'a')::uuid; v_val:=(d->'apres'->>0)::double precision; v_cur:=(d->'apres'->>1)::uuid;
  if v_mode='miens' then
   select array_agg(q.id order by q.cle desc,q.id desc),array_agg(q.cle order by q.cle desc,q.id desc) into v_ids,v_vals from (
    select p.id,extract(epoch from p.created)::double precision as cle from turath_private.market_posts p where p.author=u and p.state<>'withdrawn'
     and (v_val is null or (extract(epoch from p.created)::double precision,p.id)<(v_val,v_cur))
     order by p.created desc,p.id desc limit v_n+1) q;
  elsif v_mode in ('toi','questions','partages') then
   select array_agg(q.id order by q.cle desc,q.id desc),array_agg(q.cle order by q.cle desc,q.id desc) into v_ids,v_vals from (
    select p.id,p.chaleur as cle from turath_private.tawfeex_posts p where p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques)
     and (v_mode<>'questions' or p.question) and (v_mode<>'partages' or not (p.question or p.annonce)) and (v_sujet='' or p.topic=v_sujet)
     and (v_val is null or (p.chaleur,p.id)<(v_val,v_cur)) order by p.chaleur desc,p.id desc limit v_n+1) q;
  else
   select array_agg(q.id order by q.cle desc,q.id desc),array_agg(q.cle order by q.cle desc,q.id desc) into v_ids,v_vals from (
    select p.id,extract(epoch from p.created)::double precision as cle from turath_private.tawfeex_posts p where p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques)
     and (v_mode<>'auteur' or p.author=v_id) and (v_mode<>'sans-reponse' or (p.question and p.reponses=0)) and (v_sujet='' or p.topic=v_sujet)
     and (v_mode<>'suivis' or exists(select from turath_private.forum_follows f where f.actor=u and f.author=p.author))
     and (v_mode<>'gardes' or exists(select from turath_private.market_reactions x where x.post=p.id and x.actor=u and x.kind='save'))
     and (coalesce(d->>'k','')='' or d->>'k'=case when p.question then 'q' when p.annonce then 'a' else 'p' end)
     and (v_val is null or (extract(epoch from p.created)::double precision,p.id)<(v_val,v_cur)) order by p.created desc,p.id desc limit v_n+1) q;
  end if;
  v:=case when cardinality(v_ids)>v_n then jsonb_build_array(v_vals[v_n],v_ids[v_n]) end;
  v_ids:=coalesce(v_ids[1:v_n],'{}');
  if v_mode='toi' and v_val is null and v_sujet='' then
   -- Épinglées par l'équipe : en tête, une seule fois.
   v_ids:=(select array_agg(q.id order by q.rang,q.n) from (
    select p.id,0 as rang,row_number() over(order by p.epingle desc) as n from turath_private.tawfeex_posts p
     where p.epingle>now() and p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques)
    union all select i.id,1,i.n from unnest(v_ids) with ordinality i(id,n) where not exists(select from turath_private.market_posts z where z.id=i.id and z.epingle>now())) q);
  end if;
  return jsonb_build_object('posts',turath_private.tawfeex_cartes(coalesce(v_ids,'{}'),u,v_bloques,false),'apres',v);
 elsif p_action='marche' then
  v_q:=btrim(left(coalesce(d->>'q',''),100)); v_rayon:=coalesce(d->>'r',''); v_ville:=turath_private.plat(btrim(left(coalesce(d->>'v',''),100))); v_tri:=coalesce(d->>'tri','');
  v_id:=(d->>'sauf')::uuid;
  v_mots:=(select array_agg('%'||replace(replace(replace(m,'\','\\'),'%','\%'),'_','\_')||'%') from (select m from regexp_split_to_table(turath_private.plat(v_q),'\s+') m where m<>'' limit 6) z);
  v_ids:=array(select p.id from turath_private.tawfeex_posts p where p.state='published' and p.annonce and (u is not null or p.ouvert) and p.author<>all(v_bloques)
    and (v_rayon='' or p.rayon=v_rayon) and (v_mots is null or p.texte like all(v_mots)) and (v_ville='' or strpos(turath_private.plat(p.locality),v_ville)>0)
    and (coalesce(d->>'e','')='' or p.etat=d->>'e') and (d->>'min' is null or p.total>=(d->>'min')::integer) and (d->>'max' is null or p.total<=(d->>'max')::integer)
    and (d->>'dn' is distinct from 'true' or p.don) and (d->>'a' is null or p.author=(d->>'a')::uuid) and (v_id is null or p.id<>v_id) and (d->>'tout'='true' or p.stock>0)
   order by case when v_tri='prix' then p.total end,case when v_tri='prix-haut' then p.total end desc nulls last,p.created desc,p.id desc limit v_n+1 offset v_de);
  return jsonb_build_object('posts',turath_private.tawfeex_cartes(coalesce(v_ids[1:v_n],'{}'),u,v_bloques,false),'suite',case when cardinality(v_ids)>v_n then v_de+v_n end);
 elsif p_action='un' then
  v_id:=(d->>'id')::uuid;
  select * into v_ligne from turath_private.tawfeex_posts p where p.id=v_id and (p.author=u or (p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques)));
  -- Sans compte, on apprend seulement qu'il faut se connecter : une publication réservée aux membres ne montre rien d'elle.
  if not found then return jsonb_build_object('absent',true,'membres',u is null and exists(select from turath_private.tawfeex_posts p where p.id=v_id and p.state='published')); end if;
  r:=turath_private.tawfeex_lire('reponses',jsonb_build_object('id',v_id),u)||jsonb_build_object('post',turath_private.tawfeex_cartes(array[v_id],u,v_bloques,true)->0);
  if v_ligne.annonce then
   r:=r||jsonb_build_object('proches',turath_private.tawfeex_lire('marche',jsonb_build_object('r',v_ligne.rayon,'sauf',v_id,'n',6),u)->'posts',
    'vendeur',(select jsonb_build_object('n',count(*),'note',round(avg(w.stars),1),'annonces',(select count(*) from turath_private.tawfeex_posts z where z.author=v_ligne.author
      and z.state='published' and z.annonce and z.stock>0 and (u is not null or z.ouvert))) from turath_private.market_reviews w where w.seller=v_ligne.author),
    'ma_commande',(select jsonb_build_object('id',o.id,'et',o.state) from turath_private.market_orders o where o.post=v_id and o.buyer=u and o.state in ('requested','accepted','delivered')));
  end if;
  return r;
 elsif p_action='reponses' then
  v_id:=(d->>'id')::uuid;
  if not exists(select from turath_private.tawfeex_posts p where p.id=v_id and (p.author=u or (p.state='published' and (u is not null or p.ouvert) and p.author<>all(v_bloques))))
   then raise insufficient_privilege; end if;
  select array_agg(q.id order by q.rang) into v_ids from (
   select b.id,row_number() over(order by b.chosen desc,case when d->>'tri'='recentes' then 0 else b.utiles end desc,
     case when d->>'tri'='recentes' then b.created end desc,b.created,b.id) as rang
   from turath_private.tawfeex_reponses b where b.post=v_id and (u is not null or b.ouvert) and b.author<>all(v_bloques) order by rang limit 21 offset v_de) q;
  return jsonb_build_object('reponses',turath_private.tawfeex_paroles(coalesce(v_ids[1:20],'{}'),u,v_bloques),'suite',case when cardinality(v_ids)>20 then v_de+20 end,
   -- Des réponses que ce visiteur ne peut pas lire : leur nombre seulement, pour l'inviter à se connecter.
   'cachees',case when u is null then nullif((select count(*) from turath_private.tawfeex_reponses b where b.post=v_id and not b.ouvert),0) end);
 elsif p_action='repliques' then
  v_id:=(d->>'id')::uuid;
  if not exists(select from turath_private.tawfeex_reponses b join turath_private.tawfeex_posts p on p.id=b.post where b.id=v_id and p.state='published' and p.author<>all(v_bloques)
   and b.author<>all(v_bloques) and (u is not null or (b.ouvert and p.ouvert))) then raise insufficient_privilege; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'a',q.author,'nom',q.nom,'x',q.body,'le',extract(epoch from q.created)::bigint) order by q.created,q.id) from (
   select z.*,a.nom from turath_private.forum_replies z join turath_private.tawfeex_auteurs a on a.user_id=z.author
    where z.answer=v_id and not z.hidden and not z.suspendue and z.author<>all(v_bloques)
     and (u is not null or (a.ouvert and z.created>=(select g.reponses_depuis from turath_private.tawfeex_reglages g where g.seul))) order by z.created,z.id limit 100) q),'[]');
 elsif p_action='chercher' then
  v_q:=btrim(left(coalesce(d->>'q',''),100));
  v_mots:=(select array_agg('%'||replace(replace(replace(m,'\','\\'),'%','\%'),'_','\_')||'%' order by length(m) desc) from (select m from regexp_split_to_table(turath_private.plat(v_q),'\s+') m where m<>'' limit 6) z);
  if v_mots is null then return '{"posts":[],"membres":[]}'; end if;
  v_mot:=v_mots[1];
  select array_agg(q.id order by q.chaleur desc,q.id desc) into v_ids from (
   select p.id,p.chaleur from turath_private.tawfeex_posts p where p.state='published' and p.texte like v_mot and p.texte like all(v_mots) and (u is not null or p.ouvert) and p.author<>all(v_bloques)
    and (coalesce(d->>'k','')='' or d->>'k'=case when p.question then 'q' when p.annonce then 'a' else 'p' end) order by p.chaleur desc,p.id desc limit v_n+1 offset v_de) q;
  return jsonb_build_object('posts',turath_private.tawfeex_cartes(coalesce(v_ids[1:v_n],'{}'),u,v_bloques,false),'suite',case when cardinality(v_ids)>v_n then v_de+v_n end,
   'membres',case when u is not null and v_de=0 then turath_private.tawfeex_lire('membres',jsonb_build_object('q',v_q,'n',8),u) else '[]' end);
 elsif p_action='semblables' then
  -- Avant de poser une question : celles qui lui ressemblent, par le nombre de mots en commun.
  v_mots:=(select array_agg('%'||m||'%') from (select distinct m from regexp_split_to_table(turath_private.plat(left(coalesce(d->>'t',''),140)),'[^[:alnum:]]+') m where length(m)>=4 limit 8) z);
  if v_mots is null then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'t',q.title,'n',q.reponses) order by q.communs desc,q.chaleur desc) from (
   select p.id,p.title,p.reponses,p.chaleur,(select count(*) from unnest(v_mots) m where p.texte like m) as communs from turath_private.tawfeex_posts p
    where p.state='published' and p.question and p.texte like any(v_mots) and (u is not null or p.ouvert) and p.author<>all(v_bloques) order by communs desc,p.chaleur desc limit 4) q
   where q.communs>=least(2,cardinality(v_mots))),'[]');
 elsif p_action='themes' then
  return coalesce((select jsonb_agg(jsonb_build_object('s',q.topic,'n',q.n) order by q.n desc,q.topic) from (
   select p.topic,count(*) as n from turath_private.tawfeex_posts p where p.state='published' and p.topic<>'' and p.created>now()-interval '90 days' and (u is not null or p.ouvert)
    group by p.topic order by n desc,p.topic limit 12) q),'[]');
 elsif p_action='profil' then
  v_id:=(d->>'id')::uuid;
  if v_id=any(v_bloques) and not exists(select from public.community_blocks where blocker_id=u and blocked_id=v_id) then return '{"absent":true}'; end if;
  select jsonb_strip_nulls(jsonb_build_object('id',a.user_id,'nom',a.nom,'sv',nullif(a.savant,false),'depuis',to_char(a.depuis,'YYYY-MM'),
    'bio',case when u is not null and (a.annuaire or a.user_id=u) then nullif(a.bio,'') end,'langues',case when u is not null then to_jsonb(a.languages) end,
    'q',s.q,'p',s.p,'an',s.an,'rp',(select count(*) from turath_private.tawfeex_reponses b join turath_private.tawfeex_posts z on z.id=b.post
      where b.author=a.user_id and z.state='published' and (u is not null or (b.ouvert and z.ouvert))),
    'ut',coalesce((select n.utiles from turath_private.tawfeex_membres n where n.qui=a.user_id),0),
    'ab',(select count(*) from turath_private.forum_follows f where f.author=a.user_id),
    'nv',(select count(*) from turath_private.market_reviews w where w.seller=a.user_id),'note',(select round(avg(w.stars),1) from turath_private.market_reviews w where w.seller=a.user_id),
    'sm',nullif(exists(select from turath_private.forum_follows f where f.actor=u and f.author=a.user_id),false),
    'ecrire',nullif(u is not null and a.user_id<>u and a.annuaire and a.user_id<>all(v_bloques),false),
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
  return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',q.user_id,'nom',q.nom,'sv',nullif(q.savant,false),'bio',nullif(left(q.bio,120),''),'ut',nullif(q.ut,0),
    'sm',nullif(q.suivi,false))) order by q.suivi,q.savant desc,q.ut desc,q.nom) from (
   select a.*,exists(select from turath_private.forum_follows f where f.actor=u and f.author=a.user_id) as suivi,coalesce(n.utiles,0) as ut
    from turath_private.tawfeex_auteurs a left join turath_private.tawfeex_membres n on n.qui=a.user_id
    where a.annuaire and a.user_id<>u and a.user_id<>all(v_bloques) and (a.savant or not coalesce((d->>'sv')::boolean,false))
     and case when v_q<>'' or v_mot<>'' then strpos(turath_private.plat(a.nom||' '||coalesce(a.bio,'')),v_q)>0
       and (v_mot='' or exists(select from unnest(a.languages) l where turath_private.plat(btrim(l))=any(v_mots))) else a.user_id=any(array(
      (select r.user_id from public.scholar_reviews r where r.status='approved' order by r.reviewed_at desc limit 60) union
      (select z.qui from turath_private.tawfeex_membres z where z.utiles>0 order by z.utiles desc limit 60) union
      (select c.user_id from public.community_profiles c where c.directory_visible order by c.created_at desc limit 20))) end
    order by suivi,a.savant desc,ut desc,a.nom limit v_n offset v_de) q),'[]');
 elsif p_action='pouls' then
  return jsonb_build_object('a',(select count(*) from (select from turath_private.tawfeex_avis t where t.pour=u
     and t.le>coalesce((select le from turath_private.tawfeex_vu where qui=u),'-infinity') and (t.acteur is null or t.acteur<>all(v_bloques)) limit 99) z),
   'm',(select count(*) from (select from public.direct_messages m join public.direct_threads t on t.id=m.thread_id where u in (t.member_low,t.member_high) and m.sender_id<>u
     and m.created_at>now()-interval '30 days' and not exists(select from public.message_receipts x where x.message_id=m.id and x.reader_id=u)
     and not exists(select from public.thread_preferences f where f.user_id=u and f.thread_id=t.id and f.archived) limit 99) z));
 elsif p_action='activite' then
  delete from turath_private.tawfeex_avis where pour=u and le<now()-interval '120 days';
  return jsonb_build_object('vu',(select extract(epoch from le)::bigint from turath_private.tawfeex_vu where qui=u),
   'avis',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('o',q.sorte,'id',q.objet,'post',q.post,'a',q.acteur,'nom',c.display_name,
     't',left(coalesce(nullif(p.title,''),nullif(p.body,'')),120),'k',case when p.question then 'q' when p.net>0 or p.don then 'a' when p.id is not null then 'p' end,
     'le',extract(epoch from q.le)::bigint,
     'n',case q.sorte when 'aime' then p.aimes when 'reponse' then p.reponses when 'suivi' then (select count(*) from turath_private.forum_follows f where f.author=u)
       when 'utile' then (select b.utiles from turath_private.forum_answers b where b.id=q.objet) end,
     'et',case q.sorte when 'commande' then (select o.state from turath_private.market_orders o where o.id=q.objet) when 'relecture' then p.state end,
     'co',case when q.sorte='relecture' and q.objet=q.post then nullif(p.comment,'') end,
     'achat',case when q.sorte='commande' then nullif(p.author<>u,false) end)) order by q.le desc,q.objet)
    from (select * from turath_private.tawfeex_avis t where t.pour=u and (t.acteur is null or t.acteur<>all(v_bloques)) order by t.le desc,t.objet limit 40) q
    left join turath_private.market_posts p on p.id=q.post left join public.community_profiles c on c.user_id=q.acteur
    where q.post is null or p.state='published' or p.author=u),'[]'));
 elsif p_action='vu' then
  insert into turath_private.tawfeex_vu(qui) values(u) on conflict(qui) do update set le=now();
  return 'true';
 elsif p_action='moi' then
  return (select jsonb_build_object('policy',g.policy,'bp',g.basis_points,'ouvert',not exists(select from turath_private.closed_authors where user_id=u),
    'publiees',(select count(*) from turath_private.market_posts where author=u and state='published'),
    'attente',(select count(*) from turath_private.market_posts where author=u and state in ('pending','offer','paused')),
    'gardees',(select count(*) from turath_private.market_reactions where actor=u and kind='save'),
    'suivis',(select count(*) from turath_private.forum_follows where actor=u),
    'abonnes',(select count(*) from turath_private.forum_follows where author=u),
    'commandes',(select count(*) from turath_private.market_orders o join turath_private.market_posts p on p.id=o.post where u in (o.buyer,p.author) and o.state in ('requested','accepted','delivered')),
    'octets',(select coalesce(sum((o.metadata->>'size')::bigint),0) from storage.objects o where o.bucket_id='tawfeex' and o.name>=u||'/' and o.name<u||'0'),
    'octets_max',(select s.membre_octets from turath_private.tawfeex_reglages s where s.seul)) from turath_private.forum_rules g where g.singleton);
 end if;
 return null;
end $$;

-- Les gestes d'un membre.
create or replace function turath_private.tawfeex_agir(p_action text,d jsonb,u uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p turath_private.market_posts; b turath_private.forum_answers; g turath_private.forum_rules; v_id uuid; v_oui boolean:=coalesce((d->>'oui')::boolean,true);
 v_k text:=d->>'k'; v_t text:=btrim(coalesce(d->>'t','')); v_x text:=btrim(coalesce(d->>'x','')); v_m jsonb; v_net integer; v_marge integer; v_stock integer; v_don boolean; v_avant jsonb; v_motif text;
begin
 if not exists(select from public.community_profiles where user_id=u) then raise exception 'profil' using errcode='P0001'; end if;
 if p_action in ('publier','repondre','repliquer') and not exists(select from public.community_profiles where user_id=u and directory_visible) then raise exception 'profil' using errcode='P0001'; end if;
 if p_action in ('publier','modifier') then
  select * into strict g from turath_private.forum_rules where singleton for share;
  if p_action='modifier' then
   select * into p from turath_private.market_posts where id=(d->>'id')::uuid and author=u and state in ('published','pending') for update;
   if not found then raise insufficient_privilege; end if;
   v_k:=case when p.question then 'q' when p.net>0 or p.don then 'a' else 'p' end;
   if not d ? 't' then v_t:=p.title; end if;
   if not d ? 'x' then v_x:=p.body; end if;
  elsif d->'droits' is distinct from 'true'::jsonb then raise exception 'droits' using errcode='P0001'; end if;
  v_net:=case when v_k<>'a' then 0 when d ? 'px' then (d->>'px')::integer else coalesce(p.net,0) end;
  v_don:=v_k='a' and v_net=0 and coalesce((d->>'dn')::boolean,p.don,false);
  v_stock:=case when v_k<>'a' then 0 when d ? 'st' then (d->>'st')::integer else coalesce(p.stock,1) end;
  if v_k is null or v_k not in ('q','p','a') or v_net is null or v_net<0 or v_stock not between (case when p.id is null and v_k='a' then 1 else 0 end) and 1000
   or (v_k='q' and length(v_t)<6) or (v_k='a' and (length(v_t)<2 or not (v_net>0 or v_don))) then raise exception 'incomplet' using errcode='22023'; end if;
  v_marge:=round(v_net::numeric*g.basis_points/10000)::integer;
  if v_net>0 and (d ? 'px') and (d->>'total')::integer is distinct from v_net+v_marge then raise exception 'prix' using errcode='40001'; end if;
  if p_action='publier' then
   perform pg_advisory_xact_lock(hashtextextended(u::text,31));
   if (select count(*) from turath_private.market_posts where author=u and created>now()-interval '24 hours')>=20 then raise exception 'limite-jour' using errcode='P0001'; end if;
   v_m:=turath_private.tawfeex_joindre(d->'m',u,6);
   insert into turath_private.market_posts(author,title,body,topic,locality,question,net,margin,don,stock,rayon,etat,fond,medias,state)
    values(u,v_t,v_x,btrim(coalesce(d->>'s','')),btrim(coalesce(d->>'v','')),v_k='q',v_net,v_marge,v_don,v_stock,case when v_k='a' then coalesce(d->>'r','divers') else '' end,
     case when v_k='a' then coalesce(d->>'e','') else '' end,case when v_k='p' and v_m='[]'::jsonb then coalesce((d->>'f')::integer,0) else 0 end,v_m,
     case when g.policy='review' or (g.policy='notes' and v_k='a') then 'pending' else 'published' end) returning * into p;
   insert into turath_private.market_log(actor,post,action,amount) values(u,p.id,'author_publish',v_marge);
   return jsonb_build_object('id',p.id,'et',p.state);
  end if;
  v_avant:=turath_private.tawfeex_fichiers(p.medias);
  v_m:=case when d ? 'm' then turath_private.tawfeex_joindre(d->'m',u,6) else p.medias end;
  update turath_private.market_posts set title=v_t,body=v_x,topic=btrim(coalesce(d->>'s',topic)),locality=btrim(coalesce(d->>'v',locality)),net=v_net,margin=case when d ? 'px' then v_marge else margin end,
   don=v_don,stock=v_stock,rayon=case when v_k='a' then coalesce(d->>'r',rayon) else rayon end,etat=case when v_k='a' then coalesce(d->>'e',etat) else etat end,
   fond=case when v_k='p' and v_m='[]'::jsonb then coalesce((d->>'f')::integer,fond) else 0 end,medias=v_m,
   -- Changer le nombre d'exemplaires n'est pas retoucher le texte.
   retouche=case when (v_t,v_x,v_net) is distinct from (title,body,net) then now() else retouche end,changed=now() where id=p.id;
  -- Les fichiers qui ne servent plus : l'application les efface.
  return jsonb_build_object('id',p.id,'effacer',(select coalesce(jsonb_agg(f),'[]') from jsonb_array_elements_text(v_avant) f where not turath_private.tawfeex_fichiers(v_m) ? f));
 elsif p_action='retirer' then
  select * into p from turath_private.market_posts where id=(d->>'id')::uuid and author=u and state<>'withdrawn' for update;
  if not found then raise insufficient_privilege; end if;
  update turath_private.market_posts set state='withdrawn',epingle=null,changed=now() where id=p.id;
  return jsonb_build_object('effacer',turath_private.tawfeex_fichiers(p.medias));
 elsif p_action='suivre' then
  v_id:=(d->>'id')::uuid;
  if v_oui then
   if not turath_private.can_contact(v_id) or not exists(select from turath_private.tawfeex_auteurs where user_id=v_id) then raise insufficient_privilege; end if;
   if (select count(*) from turath_private.forum_follows where actor=u and le>now()-interval '1 day')>=300 then raise exception 'limite-jour' using errcode='P0001'; end if;
   insert into turath_private.forum_follows(actor,author) values(u,v_id) on conflict do nothing;
  else delete from turath_private.forum_follows where actor=u and author=v_id; end if;
  return to_jsonb(v_oui);
 elsif p_action='ouvrir' then
  -- Ses publications et ses réponses se lisent sans compte, ou seulement entre membres.
  if v_oui then delete from turath_private.closed_authors where user_id=u; else insert into turath_private.closed_authors values(u) on conflict do nothing; end if;
  return to_jsonb(v_oui);
 end if;
 v_motif:=btrim(left(coalesce(d->>'motif',''),300));
 if p_action='signaler' and length(v_motif)<2 then raise exception 'incomplet' using errcode='22023'; end if;
 if p_action='signaler' and d->>'quoi'='membre' then
  v_id:=(d->>'id')::uuid;
  if v_id=u or not exists(select from turath_private.tawfeex_auteurs where user_id=v_id) then raise insufficient_privilege; end if;
  if not exists(select from public.community_reports where reporter_id=u and target_type='profile' and target_id=v_id and created_at>now()-interval '1 day') then
   insert into public.community_reports(reporter_id,target_type,target_id,reason) values(u,'profile',v_id,rpad(v_motif,5,'.')); end if;
  return 'true';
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
  if b.id is null or b.hidden then raise insufficient_privilege; end if;
  v_id:=b.post;
 else v_id:=(d->>'id')::uuid; end if;
 -- Toujours la publication d'abord, puis la réponse : deux gestes en même temps ne se bloquent pas.
 select * into p from turath_private.market_posts where id=v_id for update;
 if not found then raise insufficient_privilege; end if;
 if p_action='retirer-reponse' then
  if b.author<>u then raise insufficient_privilege; end if;
  update turath_private.forum_answers set hidden=true,chosen=false where id=b.id;
  return jsonb_build_object('effacer',turath_private.tawfeex_fichiers(b.medias));
 end if;
 if p.state<>'published' or not (p.author=u or turath_private.can_contact(p.author)) then raise insufficient_privilege; end if;
 if b.id is not null and b.author<>u and not turath_private.can_contact(b.author) then raise insufficient_privilege; end if;
 if p_action in ('aimer','garder') then
  if p_action='aimer' and p.author=u then raise insufficient_privilege; end if;
  if v_oui then insert into turath_private.market_reactions(post,actor,kind) values(p.id,u,case p_action when 'aimer' then 'like' else 'save' end) on conflict do nothing;
  else delete from turath_private.market_reactions where post=p.id and actor=u and kind=case p_action when 'aimer' then 'like' else 'save' end; end if;
  return jsonb_build_object('j',(select aimes from turath_private.market_posts where id=p.id));
 elsif p_action='repondre' then
  perform pg_advisory_xact_lock(hashtextextended(u::text,32));
  if (select count(*) from turath_private.forum_answers where author=u and created>now()-interval '24 hours')>=60 then raise exception 'limite-jour' using errcode='P0001'; end if;
  v_m:=turath_private.tawfeex_joindre(d->'m',u,3);
  if length(v_x)<2 and v_m='[]'::jsonb then raise exception 'incomplet' using errcode='22023'; end if;
  insert into turath_private.forum_answers(post,author,body,citation,medias) values(p.id,u,v_x,btrim(coalesce(d->>'c','')),v_m) returning * into b;
  return turath_private.tawfeex_paroles(array[b.id],u,'{}')->0;
 elsif p_action='repliquer' then
  if length(v_x)<1 then raise exception 'incomplet' using errcode='22023'; end if;
  if (select count(*) from turath_private.forum_replies where author=u and created>now()-interval '24 hours')>=120 then raise exception 'limite-jour' using errcode='P0001'; end if;
  insert into turath_private.forum_replies(answer,author,body) values(b.id,u,v_x) returning id into v_id;
  return jsonb_build_object('id',v_id,'a',u,'nom',(select display_name from public.community_profiles where user_id=u),'x',v_x,'le',extract(epoch from now())::bigint);
 elsif p_action='utile' then
  if b.author=u then raise insufficient_privilege; end if;
  if v_oui then insert into turath_private.forum_votes(answer,actor) values(b.id,u) on conflict do nothing; else delete from turath_private.forum_votes where answer=b.id and actor=u; end if;
  return jsonb_build_object('u',(select utiles from turath_private.forum_answers where id=b.id));
 elsif p_action='choisir' then
  if p.author<>u or not p.question then raise insufficient_privilege; end if;
  update turath_private.forum_answers set chosen=false where post=p.id and chosen and (id<>b.id or not v_oui);
  if v_oui then update turath_private.forum_answers set chosen=true where id=b.id and not chosen and not suspendue; end if;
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
  if p.author=u or not (p.net>0 or p.don) or p.stock<1 or (d->>'total')::integer is distinct from p.net+p.margin then raise exception 'prix' using errcode='40001'; end if;
  if (select count(*) from turath_private.market_orders where buyer=u and created>now()-interval '24 hours')>=30 then raise exception 'limite-jour' using errcode='P0001'; end if;
  insert into turath_private.market_orders(post,buyer,net,margin) values(p.id,u,p.net,p.margin) returning id into v_id;
  update turath_private.market_posts set stock=stock-1 where id=p.id;
  return jsonb_build_object('id',v_id);
 end if;
 return null;
end $$;

-- L'équipe : relire ce qui est signalé, épingler, suivre la place et le trafic.
create or replace function turath_private.tawfeex_regir(p_action text,d jsonb,u uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v_id uuid:=(d->>'id')::uuid; v_garder boolean:=coalesce((d->>'garder')::boolean,false); v_motif text:=btrim(left(coalesce(d->>'motif',''),300)); v_auteur uuid; v_post uuid; v_actifs bigint; v_limites jsonb;
begin
 if not turath_private.can_moderate() then raise insufficient_privilege; end if;
 if p_action='a-relire' then
  return jsonb_build_object(
   'posts',coalesce((select jsonb_agg(to_jsonb(q) order by q.et='paused' desc,q.n desc) from (select p.id,p.author as a,c.display_name as nom,p.title as t,left(p.body,600) as x,p.medias as m,p.state as et,
      extract(epoch from p.created)::bigint as le,count(*) as n,jsonb_agg(distinct r.reason) as motifs from turath_private.market_posts p join turath_private.market_reactions r on r.post=p.id and r.kind='report'
      join public.community_profiles c on c.user_id=p.author where p.state in ('published','paused') and p.author<>u group by p.id,c.display_name order by p.state='paused' desc,n desc limit 30) q),'[]'),
   'reponses',coalesce((select jsonb_agg(to_jsonb(q) order by q.susp desc,q.n desc) from (select b.id,b.post,b.author as a,c.display_name as nom,left(b.body,600) as x,b.medias as m,b.suspendue as susp,
      extract(epoch from b.created)::bigint as le,count(*) as n,jsonb_agg(distinct f.reason) as motifs from turath_private.forum_answers b join turath_private.forum_flags f on f.answer=b.id
      join public.community_profiles c on c.user_id=b.author where not b.hidden and b.author<>u group by b.id,c.display_name order by b.suspendue desc,n desc limit 30) q),'[]'),
   'repliques',coalesce((select jsonb_agg(to_jsonb(q) order by q.susp desc,q.n desc) from (select z.id,b.post,z.author as a,c.display_name as nom,z.body as x,z.suspendue as susp,
      extract(epoch from z.created)::bigint as le,count(*) as n,jsonb_agg(distinct f.reason) as motifs from turath_private.forum_replies z join turath_private.forum_reply_flags f on f.reply=z.id
      join turath_private.forum_answers b on b.id=z.answer join public.community_profiles c on c.user_id=z.author where not z.hidden and z.author<>u group by z.id,b.post,c.display_name order by z.suspendue desc,n desc limit 30) q),'[]'));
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
   update turath_private.forum_answers set hidden=not v_garder,suspendue=false,chosen=chosen and v_garder,verifie=now() where id=v_id and author<>u and not hidden returning author into v_auteur;
   if not found then raise insufficient_privilege; end if;
   delete from turath_private.forum_flags where answer=v_id;
  elsif d->>'quoi'='replique' then
   update turath_private.forum_replies set hidden=not v_garder,suspendue=false,verifie=now() where id=v_id and author<>u and not hidden returning author,(select post from turath_private.forum_answers where id=answer) into v_auteur,v_post;
   if not found then raise insufficient_privilege; end if;
   delete from turath_private.forum_reply_flags where reply=v_id;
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
 if p_action='sante' then
  if to_regclass('auth.sessions') is not null then
   execute 'select count(distinct user_id) from auth.sessions where greatest(created_at,refreshed_at::timestamptz)>now()-interval ''30 days''' into v_actifs;
  else select count(*) into v_actifs from auth.users where last_sign_in_at>now()-interval '30 days'; end if;
  if to_regclass('turath_private.garde_etat') is not null then
   select jsonb_agg(jsonb_build_object('quoi',quoi,'pris',pris,'max',au_total,'periode',periode,'pc',pour_cent) order by pour_cent desc,quoi) into v_limites from turath_private.garde_etat;
  end if;
  return jsonb_build_object('comptes',(select count(*) from auth.users where deleted_at is null),'comptes_7j',(select count(*) from auth.users where deleted_at is null and created_at>now()-interval '7 days'),
   'actifs_30j',v_actifs,'membres',(select count(*) from turath_private.community_members where revoked_at is null),
   'publications',(select count(*) from turath_private.market_posts where state='published'),'publications_7j',(select count(*) from turath_private.market_posts where state='published' and created>now()-interval '7 days'),
   'reponses',(select count(*) from turath_private.forum_answers where not hidden),'reponses_7j',(select count(*) from turath_private.forum_answers where not hidden and created>now()-interval '7 days'),
   'base',pg_database_size(current_database()),
   'fichiers',(select jsonb_build_object('n',count(*),'octets',coalesce(sum((o.metadata->>'size')::bigint),0)) from storage.objects o where o.bucket_id='tawfeex'),
   'fichiers_max',(select fichiers_octets from turath_private.tawfeex_reglages where seul),
   'limites',v_limites,
   'orphelins',jsonb_array_length(turath_private.tawfeex_regir('orphelins','{}',u)));
 elsif p_action='orphelins' then
  -- Des fichiers qui ne servent plus à rien : ceux d'un compte supprimé, et après un jour ceux d'un envoi interrompu ou d'une publication retirée. L'application les efface.
  return coalesce((select jsonb_agg(q.name) from (select o.name from storage.objects o where o.bucket_id='tawfeex'
   and (o.created_at<now()-interval '1 day' or not exists(select from auth.users c where c.id::text=split_part(o.name,'/',1))) and o.name not in (
    select f from turath_private.market_posts p cross join lateral jsonb_array_elements_text(turath_private.tawfeex_fichiers(p.medias)) f where p.medias<>'[]'::jsonb and p.state<>'withdrawn'
    union all select f from turath_private.forum_answers b cross join lateral jsonb_array_elements_text(turath_private.tawfeex_fichiers(b.medias)) f where b.medias<>'[]'::jsonb and not b.hidden)
   order by o.created_at limit 100) q),'[]');
 end if;
 return null;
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
 if coalesce(v_moi,0)+v_poids>(case when turath_private.garde_pris('tawfeex-lu',l.jours)+v_poids>l.tous then l.garanti else l.un end) then return '{"e":"busy"}'; end if;
 if random()<v_part then perform turath_private.garde_passe('tawfeex-lu',v_poids); end if;
 return v;
end $$;

create or replace function turath_reader.tawfeex(p_action text,p_data jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb;
begin
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>40000 then raise exception 'incomplet' using errcode='22023'; end if;
 -- Un compte exclu, fermé ou sans adresse confirmée lit comme un visiteur, et n'agit pas.
 if u is not null and not (turath_private.is_member() and exists(select from auth.users where id=u and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<=now()))) then u:=null; end if;
 if p_action in ('accueil','fil','marche','un','reponses','repliques','chercher','semblables','themes','profil','reponses-de','membres','pouls','activite','vu','moi') then
  return turath_private.tawfeex_rend(turath_private.tawfeex_lire(p_action,p_data,u));
 end if;
 if u is null then raise insufficient_privilege; end if;
 if p_action in ('a-relire','trancher','epingler','sante','orphelins') then v:=turath_private.tawfeex_regir(p_action,p_data,u);
 elsif p_action in ('publier','modifier','retirer','repondre','repliquer','retirer-reponse','retirer-replique','aimer','garder','utile','choisir','suivre','signaler','reserver','ouvrir') then
  v:=turath_private.tawfeex_agir(p_action,p_data,u);
 end if;
 if v is null then raise exception 'action inconnue' using errcode='22023'; end if;
 return v;
end $$;
create or replace function public.tawfeex(p_action text,p_data jsonb default '{}') returns jsonb language sql volatile security invoker set search_path='' as $$select turath_reader.tawfeex(p_action,p_data)$$;

revoke all on turath_private.tawfeex_reglages,turath_private.forum_replies,turath_private.forum_reply_flags,turath_private.tawfeex_avis,turath_private.tawfeex_vu,turath_private.tawfeex_membres,
 turath_private.tawfeex_auteurs,turath_private.tawfeex_posts,turath_private.tawfeex_reponses from public,anon,authenticated;
revoke all on function turath_private.plat(text),turath_private.tawfeex_recompte(uuid),turath_private.tawfeex_merite(uuid),turath_private.tawfeex_avertir(uuid,text,uuid,uuid,uuid),turath_private.tawfeex_apres(),
 turath_private.tawfeex_depot(),turath_private.tawfeex_joindre(jsonb,uuid,integer),turath_private.tawfeex_fichiers(jsonb),turath_private.tawfeex_cartes(uuid[],uuid,uuid[],boolean),
 turath_private.tawfeex_paroles(uuid[],uuid,uuid[]),turath_private.tawfeex_lire(text,jsonb,uuid),turath_private.tawfeex_agir(text,jsonb,uuid),turath_private.tawfeex_regir(text,jsonb,uuid),
 turath_private.tawfeex_rend(jsonb),turath_reader.tawfeex(text,jsonb),public.tawfeex(text,jsonb) from public,anon,authenticated;
grant execute on function turath_private.tawfeex_depot() to authenticated;
grant execute on function turath_reader.tawfeex(text,jsonb),public.tawfeex(text,jsonb) to anon,authenticated;
commit;
