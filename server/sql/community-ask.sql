-- « Demander une réponse » : un membre invite jusqu'à 5 personnes à répondre à une question publiée.
-- La personne invitée le voit dans son Activité ; rien n'est envoyé hors de l'application.
-- Les blocages entre membres sont respectés. Limite : 30 demandes par jour et par membre.
-- Un membre exclu (revoked_at) ne peut plus s'en servir, et personne ne peut plus le solliciter.
-- À exécuter après community-invitations-rich-chat.sql et community-forum.sql. Se relance sans rien perdre : c'est aussi la mise à jour. Annulation : community-ask-revert.sql.

create table if not exists turath_private.answer_requests(
 post uuid not null references turath_private.market_posts(id) on delete cascade,
 target uuid not null references public.community_profiles(user_id) on delete cascade,
 asker uuid not null references public.community_profiles(user_id) on delete cascade,
 created timestamptz not null default now(),
 dismissed boolean not null default false,
 primary key(post,target)
);
create index if not exists answer_requests_target on turath_private.answer_requests(target,created desc);
create index if not exists answer_requests_asker on turath_private.answer_requests(asker,created desc);
alter table turath_private.answer_requests enable row level security;
revoke all on turath_private.answer_requests from public,anon,authenticated;

create or replace function public.community_ask(p_action text,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 q uuid;
 t uuid;
 n integer;
 txt text;
begin
 if u is null or not exists(select from turath_private.community_members where user_id=u and revoked_at is null) then
  raise exception 'members only' using errcode='42501';
 end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' then raise exception 'invalid data' using errcode='22023'; end if;
 if p_action='inbox' then
  return coalesce((select jsonb_agg(x order by x->>'created' desc) from (
   select jsonb_build_object('post',r.post,'title',m.title,'asker_name',a.display_name,'created',r.created,
    'answered',exists(select from turath_private.forum_answers f where f.post=r.post and f.author=u)) x
   from turath_private.answer_requests r
   join turath_private.market_posts m on m.id=r.post and m.state='published'
   join public.community_profiles a on a.user_id=r.asker
   where r.target=u and not r.dismissed and turath_private.can_contact(r.asker)
   order by r.created desc limit 30) s),'[]'::jsonb);
 end if;
 begin q:=(p_data->>'post')::uuid; exception when others then raise exception 'invalid post' using errcode='22023'; end;
 if q is null then raise exception 'invalid post' using errcode='22023'; end if;
 if p_action='dismiss' then
  update turath_private.answer_requests set dismissed=true where post=q and target=u;
  return jsonb_build_object('ok',true);
 end if;
 if not exists(select from turath_private.market_posts where id=q and state='published' and question) then
  raise exception 'not an open question' using errcode='42501';
 end if;
 if p_action='candidates' then
  -- People worth asking: those I follow, verified scholars and members listed in the directory.
  txt:=lower(btrim(coalesce(p_data->>'query','')));
  if length(txt)>100 then raise exception 'query too long' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(x) from (
   select jsonb_build_object('user_id',p.user_id,'display_name',p.display_name,
     'scholar',turath_private.is_verified(p.user_id),
     'followed',exists(select from turath_private.forum_follows f where f.actor=u and f.author=p.user_id),
     'asked',exists(select from turath_private.answer_requests r where r.post=q and r.target=p.user_id)) x
   from public.community_profiles p
   join turath_private.community_members cm on cm.user_id=p.user_id and cm.revoked_at is null
   where p.user_id<>u
    and p.user_id<>(select author from turath_private.market_posts where id=q)
    and turath_private.can_contact(p.user_id)
    and (p.directory_visible or turath_private.is_verified(p.user_id)
         or exists(select from turath_private.forum_follows f where f.actor=u and f.author=p.user_id))
    and (txt='' or strpos(lower(p.display_name),txt)>0)
   order by exists(select from turath_private.forum_follows f where f.actor=u and f.author=p.user_id) desc,
    turath_private.is_verified(p.user_id) desc, p.display_name
   limit 20) s),'[]'::jsonb);
 end if;
 if p_action='ask' then
  begin t:=(p_data->>'target')::uuid; exception when others then raise exception 'invalid member' using errcode='22023'; end;
  if t is null or t=u or t=(select author from turath_private.market_posts where id=q)
     or not exists(select from turath_private.community_members where user_id=t and revoked_at is null)
     or not turath_private.can_contact(t) then
   raise exception 'cannot ask this member' using errcode='42501';
  end if;
  if exists(select from turath_private.answer_requests where post=q and target=t) then
   return jsonb_build_object('ok',true,'already',true);
  end if;
  select count(*) into n from turath_private.answer_requests where post=q and asker=u;
  if n>=5 then raise exception 'five requests per question' using errcode='P0001'; end if;
  select count(*) into n from turath_private.answer_requests where asker=u and created>now()-interval '1 day';
  if n>=30 then raise exception 'daily request limit' using errcode='P0001'; end if;
  insert into turath_private.answer_requests(post,target,asker) values(q,t,u);
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'unknown action' using errcode='22023';
end $$;
revoke all on function public.community_ask(text,jsonb) from public,anon;
grant execute on function public.community_ask(text,jsonb) to authenticated;
