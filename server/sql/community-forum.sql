-- Linked to the moderated market. This migration never changes the visibility
-- of existing posts. Member actions and staff decisions take separate paths.
alter table turath_private.market_posts
  add column question boolean not null default false,
  add column topic text not null default '' check (char_length(topic)<=48),
  add constraint market_question_free check(not question or net=0);
create table turath_private.forum_rules(
 singleton boolean primary key default true check(singleton),
 policy text not null default 'instant' check(policy in ('instant','notes','review')),
 basis_points integer not null default 0 check(basis_points between 0 and 10000)
);
insert into turath_private.forum_rules default values;
create table turath_private.forum_answers(
 id uuid primary key default gen_random_uuid(),
 post uuid not null references turath_private.market_posts(id) on delete cascade,
 author uuid not null references public.community_profiles(user_id) on delete cascade,
 body text not null check(length(btrim(body)) between 2 and 3000),
 citation text not null default '' check(length(citation)<=360),
 created timestamptz not null default now(), hidden boolean not null default false,
 chosen boolean not null default false
);
create unique index forum_one_choice on turath_private.forum_answers(post) where chosen;
create index forum_by_post on turath_private.forum_answers(post,created);
create index forum_by_author on turath_private.forum_answers(author,created);
create table turath_private.forum_votes(
 answer uuid not null references turath_private.forum_answers(id) on delete cascade,
 actor uuid not null references public.community_profiles(user_id) on delete cascade,
 primary key(answer,actor)
);
create index forum_votes_actor on turath_private.forum_votes(actor);
create table turath_private.forum_follows(
 actor uuid not null references public.community_profiles(user_id) on delete cascade,
 author uuid not null references public.community_profiles(user_id) on delete cascade,
 primary key(actor,author),check(actor<>author)
);
create index forum_follows_author on turath_private.forum_follows(author);
create table turath_private.forum_flags(
 answer uuid not null references turath_private.forum_answers(id) on delete cascade,
 actor uuid not null references public.community_profiles(user_id) on delete cascade,
 reason text not null check(length(btrim(reason)) between 2 and 300),
 primary key(answer,actor)
);
create index forum_flags_actor on turath_private.forum_flags(actor);
alter table turath_private.forum_answers enable row level security;
alter table turath_private.forum_votes enable row level security;
alter table turath_private.forum_follows enable row level security;
alter table turath_private.forum_flags enable row level security;
alter table turath_private.forum_rules enable row level security;
revoke all on turath_private.forum_answers,turath_private.forum_votes,turath_private.forum_follows,
 turath_private.forum_flags,turath_private.forum_rules from public, anon, authenticated;

create function turath_private.forum(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); staff boolean:=turath_private.is_staff();
 cfg turath_private.forum_rules;
 pid uuid; item turath_private.market_posts; ans turath_private.forum_answers;
 mode text:=coalesce(p_data->>'mode','feed');
 skip_n integer:=least(50000,greatest(0,(p_data->>'offset')::integer));
 query_text text:=lower(left(btrim(coalesce(p_data->>'query','')),100));
 topic_text text:=btrim(coalesce(p_data->>'topic',''));
 who uuid:=(p_data->>'author')::uuid; m integer; active boolean; visible boolean;
begin
 if u is null or not turath_private.is_member() or not exists(select from auth.users where id=u
    and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<=now()))
 then raise insufficient_privilege; end if;
 select directory_visible into visible from public.community_profiles where user_id=u;
 if p_action='configure' then
   if not staff then raise insufficient_privilege; end if;
   update turath_private.forum_rules set policy=p_data->>'policy',basis_points=(p_data->>'basis_points')::int where singleton;
   insert into turath_private.market_log(actor,action,amount) values(u,'policy_'||(p_data->>'policy'),(p_data->>'basis_points')::int);
 end if;
 select * into strict cfg from turath_private.forum_rules where singleton for share;
 if p_action in ('rules','configure') then
   return to_jsonb(cfg)||jsonb_build_object('pending',(select count(*) from turath_private.market_posts where author=u and state in ('pending','offer')),
    'mine',(select count(*) from turath_private.market_posts where author=u and state='published'),
    'saved',(select count(*) from turath_private.market_reactions where actor=u and kind='save'),
    'following',(select count(*) from turath_private.forum_follows where actor=u));
 end if;
 if p_action='feed' then
   if mode not in ('feed','questions','mine','saved','books','notes','author','following','unanswered','activity','one')
      then raise insufficient_privilege; end if;
   return coalesce((select jsonb_agg(to_jsonb(res) order by res.ranking desc,res.created desc,res.id desc) from (
    select p.id,p.author,p.title,p.body,p.topic,p.question,p.locality,p.net,p.margin,p.net+p.margin as total,p.stock,p.state,p.created,
     case when p.author=u then p.comment end as comment, a.display_name,turath_private.is_verified(p.author) as scholar,
     coalesce((select jsonb_array_length(files) from turath_private.market_media where post=p.id),0) as media,
     (select count(*) from turath_private.market_reactions where post=p.id and kind='like') as likes,
     exists(select from turath_private.market_reactions where post=p.id and actor=u and kind='like') as liked,
     exists(select from turath_private.market_reactions where post=p.id and actor=u and kind='save') as saved,
     exists(select from turath_private.forum_follows where actor=u and author=p.author) as followed,
     r.n as answers, r.accepted, r.last_reply,
     case when mode='activity' then coalesce(extract(epoch from r.last_reply),0)
       when mode='books' and p_data->>'sort'='price' then -(p.net+p.margin)
       when p_data->>'sort'='popular' then r.n*2+(select count(*) from turath_private.market_reactions where post=p.id and kind='like')
       else 0 end as ranking
    from turath_private.market_posts p join public.community_profiles a on a.user_id=p.author
    cross join lateral (select count(*) as n,coalesce(bool_or(b.chosen),false) as accepted,max(b.created) as last_reply
      from turath_private.forum_answers b join public.community_profiles ba on ba.user_id=b.author
      where b.post=p.id and not b.hidden and ba.directory_visible and (b.author=u or turath_private.can_contact(b.author))) r
    where (case when mode='mine' then p.author=u
      else p.state='published' and a.directory_visible and (p.author=u or turath_private.can_contact(p.author)) end)
     and (mode<>'one' or p.id=(p_data->>'id')::uuid)
     and (mode<>'saved' or exists(select from turath_private.market_reactions where post=p.id and actor=u and kind='save'))
     and (mode<>'author' or p.author=who)
     and (mode<>'following' or exists(select from turath_private.forum_follows where actor=u and author=p.author))
     and (mode<>'activity' or (p.author=u and r.n>0))
     and (mode<>'books' or p.net>0) and (mode<>'notes' or (p.net=0 and not p.question))
     and (mode<>'questions' or p.question) and (mode<>'unanswered' or (p.question and r.n=0))
     and (topic_text='' or p.topic=topic_text)
     and (not coalesce((p_data->>'available')::boolean,false) or p.stock>0)
     and (query_text='' or strpos(lower(p.title||' '||p.body||' '||p.topic||' '||p.locality||' '||a.display_name),query_text)>0)
    order by ranking desc,p.created desc,p.id desc limit 12 offset skip_n
   )res),'[]'::jsonb);
 end if;
 if p_action='follow' then
   if p_data->>'on'='true' then
     if visible is null or not turath_private.can_contact(who)
       or not exists(select from public.community_profiles where user_id=who and directory_visible) then raise insufficient_privilege; end if;
     insert into turath_private.forum_follows values(u,who) on conflict do nothing;
   else delete from turath_private.forum_follows where actor=u and author=who; end if;
   return 'true';
 end if;
 if p_action='flags' then
   if not staff then raise insufficient_privilege; end if;
   return coalesce((select jsonb_agg(to_jsonb(q)) from (
    select b.id,b.post,b.body,b.citation,b.created,p.title,
     (select jsonb_agg(f.reason) from turath_private.forum_flags f where f.answer=b.id) as flags
    from turath_private.forum_answers b join turath_private.market_posts p on b.post=p.id
    where not b.hidden and b.author<>u and exists(select from turath_private.forum_flags f where f.answer=b.id)
    order by b.created desc,b.id limit 12 offset skip_n)q),'[]');
 end if;
 if p_action='post' then
   if p_data->>'kind' not in ('question','note','book') or p_data->>'kind' is null
     or ((p_data->>'kind'='book') is distinct from ((p_data->>'net')::integer>0))
     or length(topic_text)>48 then raise check_violation; end if;
   pid:=(turath_private.market('post',p_data)->>'id')::uuid;
   update turath_private.market_posts set question=(p_data->>'kind'='question'),topic=topic_text where id=pid;
 else pid:=(p_data->>'id')::uuid; end if;
 select * into item from turath_private.market_posts where id=pid for update;
 if not found then raise insufficient_privilege; end if;
 if p_action in ('post','release') then
   if item.author<>u or item.state<>'pending' or not coalesce(visible,false) or item.reviewed_by is not null
      then raise insufficient_privilege; end if;
   if cfg.policy='review' or (cfg.policy='notes' and item.net>0) then
      if p_action='release' then raise insufficient_privilege; end if;
      return jsonb_build_object('id',pid,'state','pending');
   end if;
   m:=round(item.net::numeric*cfg.basis_points/10000)::integer;
   if (p_data->>'total')::integer is distinct from item.net+m then
     raise exception 'price changed' using errcode='40001'; end if;
   update turath_private.market_posts set state='published',margin=m,changed=now() where id=pid;
   insert into turath_private.market_log(actor,post,action,amount) values(u,pid,'author_publish',m);
   return jsonb_build_object('id',pid,'state','published');
 end if;
 active:=item.state='published' and (item.author=u or turath_private.can_contact(item.author))
   and exists(select from public.community_profiles where user_id=item.author and directory_visible);
 if p_action='answers' and active then
   return coalesce((select jsonb_agg(to_jsonb(q) order by q.chosen desc,q.votes desc,q.created,q.id) from (
    select b.id,b.author,b.body,b.created,b.citation,b.chosen,a.display_name,turath_private.is_verified(b.author) as scholar,
     (select count(*) from turath_private.forum_votes where answer=b.id) as votes,
     exists(select from turath_private.forum_votes where answer=b.id and actor=u) as voted
    from turath_private.forum_answers b join public.community_profiles a on a.user_id=b.author
    where b.post=pid and not b.hidden and a.directory_visible and (b.author=u or turath_private.can_contact(b.author))
    order by b.chosen desc,votes desc,b.created,b.id limit 20 offset skip_n
   )q),'[]');
 end if;
 if p_action='answer' and active and coalesce(visible,false) then
   perform pg_advisory_xact_lock(hashtextextended(u::text,32));
   if (select count(*) from turath_private.forum_answers where author=u and created>now()-interval '24 hours')>=60
     then raise exception 'daily limit'; end if;
   insert into turath_private.forum_answers(post,author,body,citation)
    values(pid,u,btrim(p_data->>'body'),btrim(coalesce(p_data->>'citation',''))) returning id into ans.id;
   return jsonb_build_object('answer',ans.id);
 end if;
 select * into ans from turath_private.forum_answers where id=(p_data->>'answer')::uuid and post=pid and not hidden for update;
 if not found then raise insufficient_privilege; end if;
 if p_action='remove' and ans.author=u then
    update turath_private.forum_answers set hidden=true,chosen=false where id=ans.id;
 elsif p_action in ('hide','dismiss') and staff and ans.author<>u and exists(select from turath_private.forum_flags where answer=ans.id) then
    if p_action='hide' then update turath_private.forum_answers set hidden=true,chosen=false where id=ans.id;
    else delete from turath_private.forum_flags where answer=ans.id; end if;
    insert into turath_private.market_log(actor,post,action) values(u,pid,p_action||'_answer');
 elsif not active or not turath_private.can_contact(ans.author) or visible is null or
     not exists(select from public.community_profiles where user_id=ans.author and directory_visible) then raise insufficient_privilege;
 elsif p_action='vote' then
    if p_data->>'on'='true' then insert into turath_private.forum_votes values(ans.id,u) on conflict do nothing;
    else delete from turath_private.forum_votes where answer=ans.id and actor=u; end if;
 elsif p_action='choose' and item.author=u and item.question then
    update turath_private.forum_answers set chosen=false where post=pid and chosen;
    if p_data->>'on'='true' then update turath_private.forum_answers set chosen=true where id=ans.id; end if;
 elsif p_action='report' then
    insert into turath_private.forum_flags values(ans.id,u,btrim(p_data->>'reason'))
      on conflict (answer,actor) do update set reason=excluded.reason;
 else raise insufficient_privilege; end if;
 return 'true';
end $$;
create function public.community_forum(p_action text,p_data jsonb default '{}')
 returns jsonb language sql volatile security invoker set search_path='' as $$select turath_private.forum(p_action,p_data)$$;
revoke all on function turath_private.forum(text,jsonb),public.community_forum(text,jsonb) from public,anon,authenticated;
grant execute on function turath_private.forum(text,jsonb),public.community_forum(text,jsonb) to authenticated;
