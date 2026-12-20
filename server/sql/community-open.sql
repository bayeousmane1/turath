-- TURÂTH 0.9 · Le Cercle ouvert. À exécuter une fois dans Supabase › SQL Editor, après community-practice.sql.
-- Effets :
--  1. Publication immédiate. Les signalements après publication et la modération restent actifs.
--  2. Lecture sans compte des publications publiées à partir de maintenant. Les plus anciennes restent
--     réservées aux membres, sauf ouverture explicite par leur auteur. Chaque auteur peut refuser la
--     lecture publique de ses nouvelles publications (action author-public).
--  3. Plus besoin d'apparaître dans l'annuaire pour être lu : seul le nom affiché est montré.
-- Annulation : community-open-revert.sql. Aucune donnée n'est supprimée par ce fichier.
begin;
update turath_private.forum_rules set policy='instant' where singleton;

create table turath_private.open_settings(
 singleton boolean primary key default true check(singleton),
 public_since timestamptz not null default now()
);
insert into turath_private.open_settings default values;
create table turath_private.closed_authors(
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table turath_private.open_settings enable row level security;
alter table turath_private.closed_authors enable row level security;
revoke all on turath_private.open_settings,turath_private.closed_authors from public,anon,authenticated;

create or replace function turath_reader.feed(p_before timestamptz,p_cursor uuid,p_kind text,p_query text)
 returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created desc,r.id desc),'[]'::jsonb)
 from (
   select p.id,p.title,p.body,p.topic,p.question,p.created,a.display_name,
    case when p.net>0 then p.net+p.margin end as total,case when p.net>0 then p.stock>0 end as available
   from turath_private.market_posts p
   join public.community_profiles a on a.user_id=p.author
   join auth.users u on u.id=p.author
   where p.state='published' and u.email_confirmed_at is not null
    and (exists(select from turath_private.open_posts o where o.post=p.id)
      or (p.created>=(select s.public_since from turath_private.open_settings s where s.singleton)
        and not exists(select from turath_private.closed_authors c where c.user_id=p.author)))
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
    and (exists(select from turath_private.community_members m where m.user_id=p.author and m.revoked_at is null)
      or exists(select from turath_private.staff_roles s where s.user_id=p.author))
    and (p_before is null or (p.created,p.id)<(p_before,p_cursor))
    and (p_kind='feed' or (p_kind='questions' and p.question)
      or (p_kind='books' and p.net>0) or (p_kind='notes' and p.net=0 and not p.question))
    and strpos(lower(concat_ws(' ',p.title,p.body,p.topic,a.display_name)),lower(left(btrim(coalesce(p_query,'')),100)))>0
   order by p.created desc,p.id desc limit 16
 ) r
$$;
revoke all on function turath_reader.feed(timestamptz,uuid,text,text) from public,anon,authenticated;
grant execute on function turath_reader.feed(timestamptz,uuid,text,text) to anon,authenticated;

create or replace function turath_private.personal(p_action text,p_data jsonb)
 returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare u uuid:=auth.uid(); pid uuid; w turath_private.wird_state;
begin
 if u is null or not turath_private.is_member() or not exists(select from auth.users where id=u
    and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<=now()))
 then raise insufficient_privilege; end if;
 if p_action='visibility' then
   pid:=(p_data->>'id')::uuid;
   perform from turath_private.market_posts where id=pid and author=u for update;
   if not found or jsonb_typeof(p_data->'open') is distinct from 'boolean' then raise insufficient_privilege;end if;
   if p_data->'open'='true'::jsonb then
     insert into turath_private.open_posts values(pid) on conflict do nothing;
   else delete from turath_private.open_posts where post=pid;end if;
   return p_data->'open';
 elsif p_action='author-public' then
   -- Each author chooses whether new publications are readable without an account. Open by default.
   if jsonb_typeof(p_data->'open')='boolean' then
     if p_data->'open'='true'::jsonb then delete from turath_private.closed_authors where user_id=u;
     else insert into turath_private.closed_authors values(u) on conflict do nothing;end if;
   end if;
   return to_jsonb(not exists(select from turath_private.closed_authors where user_id=u));
 elsif p_action='mine' then
   return coalesce((select jsonb_agg(o.post) from turath_private.open_posts o
      join turath_private.market_posts p on p.id=o.post where p.author=u),'[]');
 elsif p_action='get' then
   select * into w from turath_private.wird_state where owner_id=u;
   return jsonb_build_object('revision',coalesce(w.revision,0),'snapshot',w.snapshot);
 elsif p_action in ('save','erase') then
   if p_action='save' and not turath_private.check_progress(p_data->'snapshot') then raise invalid_parameter_value;end if;
   insert into turath_private.wird_state(owner_id) values(u) on conflict do nothing;
   -- Keep a versioned empty marker after erasure so a stale device cannot resurrect history.
   update turath_private.wird_state set revision=revision+1,
    snapshot=case when p_action='erase' then '{"selected":"","entries":{},"profile":{}}'::jsonb else p_data->'snapshot' end
    where owner_id=u and revision=(p_data->>'revision')::bigint returning * into w;
   if not found then return '{"conflict":true}';end if;
   return jsonb_build_object('revision',w.revision);
 end if;
 raise insufficient_privilege;
end $$;
revoke all on function turath_private.personal(text,jsonb) from public,anon,authenticated;
grant execute on function turath_private.personal(text,jsonb) to authenticated;
commit;

-- Facultatif : publier tout de suite les envois restés en attente de relecture.
-- Lis-les d'abord : select id,title,created from turath_private.market_posts where state='pending' order by created;
-- update turath_private.market_posts set state='published' where state='pending';
