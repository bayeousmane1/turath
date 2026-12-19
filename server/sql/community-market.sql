-- Separate from scholarly credentials. Registration is opt-in and never
-- changes an existing suspension or a staff role. No payment API here.
create table turath_private.market_posts (
 id uuid primary key default gen_random_uuid(),
 author uuid not null references public.community_profiles(user_id) on delete cascade,
 title text not null check(length(btrim(title)) between 2 and 140),
 body text not null check(length(btrim(body)) between 2 and 3000),
 locality text not null default '' check(length(locality)<=100),
 net integer not null check(net between 0 and 100000000),
 margin integer not null default 0 check(margin between 0 and net),
 stock integer not null check(stock between 0 and 1000),
 state text not null default 'pending' check(state in ('pending','offer','published','rejected','withdrawn','paused')),
 comment text not null default '' check(length(comment)<=300),
 reviewed_by uuid references auth.users(id) on delete set null,
 created timestamptz not null default now(),changed timestamptz not null default now()
);
create index market_browse on turath_private.market_posts(state,created desc,id);
create index market_mine on turath_private.market_posts(author,created desc);
create index market_reviewer on turath_private.market_posts(reviewed_by);
create table turath_private.market_media(
 post uuid primary key references turath_private.market_posts(id) on delete cascade,
 files jsonb not null
);
create table turath_private.market_reactions(
 post uuid not null references turath_private.market_posts(id) on delete cascade,
 actor uuid not null references public.community_profiles(user_id) on delete cascade,
 kind text not null check(kind in ('like','save','report')), reason text not null default '' check(length(reason)<=300),
 primary key(post,actor,kind)
);
create index market_reaction_user on turath_private.market_reactions(actor,kind);
create table turath_private.market_orders(
 id uuid primary key default gen_random_uuid(),
 post uuid not null references turath_private.market_posts(id) on delete cascade,
 buyer uuid not null references public.community_profiles(user_id) on delete cascade,
 net integer not null, margin integer not null,
 state text not null default 'requested' check(state in ('requested','accepted','cancelled','delivered','completed')),
 created timestamptz not null default now(), changed timestamptz not null default now()
);
create unique index market_one_open on turath_private.market_orders(post,buyer) where state in ('requested','accepted','delivered');
create index market_orders_buyer on turath_private.market_orders(buyer,changed desc);
create index market_orders_post on turath_private.market_orders(post,changed desc);
create table turath_private.market_log (
 id bigint generated always as identity primary key, actor uuid references auth.users(id) on delete set null,
 post uuid references turath_private.market_posts(id) on delete cascade, action text not null,
 amount integer not null default 0, created timestamptz not null default now()
);
create index market_log_actor on turath_private.market_log(actor);
create index market_log_post on turath_private.market_log(post);
alter table turath_private.market_posts enable row level security;
alter table turath_private.market_media enable row level security;
alter table turath_private.market_reactions enable row level security;
alter table turath_private.market_orders enable row level security;
alter table turath_private.market_log enable row level security;
revoke all on turath_private.market_posts,turath_private.market_media,turath_private.market_reactions,
 turath_private.market_orders,turath_private.market_log from public,anon,authenticated;

create function turath_private.market(p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); admin boolean:=turath_private.is_staff();
 pid uuid; item turath_private.market_posts; ord turath_private.market_orders;
 mode text:=coalesce(p_data->>'mode','feed'); skip_n integer:=least(50000,greatest(0,(p_data->>'offset')::integer));
 query_text text:=lower(left(btrim(coalesce(p_data->>'query','')),100));
 m integer; price integer; reason_text text:=btrim(coalesce(p_data->>'reason',''));
 media jsonb:=coalesce(p_data->'media','[]'::jsonb); f text; raw bytea; can_see boolean;
begin
 if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 or not exists(select from auth.users where id=u and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<=now()))
 then raise insufficient_privilege; end if;
 if p_action='join' then
   if not turath_private.is_member() then
     insert into turath_private.community_members(user_id) values(u) on conflict do nothing;
   end if;
   if not turath_private.is_member() then raise insufficient_privilege; end if;
   return 'true';
 end if;
 if not turath_private.is_member() then raise insufficient_privilege; end if;
 if p_action='feed' then
   if mode not in ('feed','mine','saved','books','notes','review','flags','author') or
     (mode in ('review','flags') and not admin) then raise insufficient_privilege; end if;
   return coalesce((select jsonb_agg(to_jsonb(res) order by res.created desc,res.id desc) from (
     select p.id,p.author,p.title,p.body,p.locality,p.net,p.margin,p.net+p.margin as total,p.stock,p.state,p.created,
     case when admin or p.author=u then p.comment end as comment,
     a.display_name,turath_private.is_verified(p.author) as scholar,
     coalesce((select jsonb_array_length(files) from turath_private.market_media where post=p.id),0) as media,
     (select count(*) from turath_private.market_reactions where post=p.id and kind='like') as likes,
     exists(select from turath_private.market_reactions where post=p.id and actor=u and kind='like') as liked,
     exists(select from turath_private.market_reactions where post=p.id and actor=u and kind='save') as saved,
     case when admin and mode='flags' then (select jsonb_agg(reason) from
       (select reason from turath_private.market_reactions where post=p.id and kind='report' limit 20) reasons) end as flags
     from turath_private.market_posts p join public.community_profiles a on a.user_id=p.author
     where case mode when 'mine' then p.author=u
       when 'review' then p.state='pending' and p.author<>u
       when 'flags' then p.state='published' and exists(select from turath_private.market_reactions where post=p.id and kind='report')
       else p.state='published' and a.directory_visible and (p.author=u or turath_private.can_contact(p.author))
         and (mode<>'saved' or exists(select from turath_private.market_reactions where post=p.id and actor=u and kind='save'))
         and (mode<>'author' or p.author=(p_data->>'author')::uuid)
         and (mode<>'books' or p.net>0) and (mode<>'notes' or p.net=0) end
       and (query_text='' or strpos(lower(p.title||' '||p.body||' '||p.locality||' '||a.display_name),query_text)>0)
     order by p.created desc,p.id desc limit 12 offset skip_n
   ) res),'[]');
 end if;
 if p_action='ledger' then
   if not admin then raise insufficient_privilege; end if;
   return (select jsonb_build_object('count',count(*),'net',coalesce(sum(net),0),'margin',coalesce(sum(margin),0))
    from turath_private.market_orders where state='completed');
 end if;
 if not exists(select from public.community_profiles where user_id=u) and not admin then raise insufficient_privilege; end if;
 if p_action='orders' then
   return coalesce((select jsonb_agg(to_jsonb(r) order by r.changed desc,r.id desc) from (
    select o.*,p.title,p.author,case when o.buyer=u then p.author else o.buyer end as peer,
      a.display_name, turath_private.can_contact(a.user_id) as contact
    from turath_private.market_orders o join turath_private.market_posts p on p.id=o.post
    join public.community_profiles a on a.user_id=case when o.buyer=u then p.author else o.buyer end
    where u in (o.buyer,p.author) order by o.changed desc,o.id desc limit 12 offset skip_n
   ) r),'[]');
 end if;
 if p_action='post' then
   if not exists(select from public.community_profiles where user_id=u and directory_visible)
     or p_data->>'rights' is distinct from 'true' then raise insufficient_privilege; end if;
   perform pg_advisory_xact_lock(hashtextextended(u::text,31));
   if (select count(*) from turath_private.market_posts where author=u and created>now()-interval '24 hours')>=12 then raise exception 'daily limit'; end if;
   if jsonb_typeof(media)<>'array' or jsonb_array_length(media)>4 or octet_length(media::text)>3800000 then raise exception 'media limit'; end if;
   for f in select jsonb_array_elements_text(media) loop
     if f is null or f !~ '^data:(image/(png|jpeg|webp)|video/(mp4|webm));base64,' then raise exception 'unsupported media'; end if;
     raw:=decode(split_part(f,',',2),'base64');
     if octet_length(raw)<16 or f<>split_part(f,',',1)||','||replace(encode(raw,'base64'),E'\n','') or
       not (case split_part(f,';',1)
       when 'data:image/png' then substr(raw,1,8)=decode('89504e470d0a1a0a','hex')
       when 'data:image/jpeg' then substr(raw,1,3)=decode('ffd8ff','hex')
       when 'data:image/webp' then substr(raw,1,4)='RIFF'::bytea and substr(raw,9,4)='WEBP'::bytea
       when 'data:video/mp4' then substr(raw,5,4)='ftyp'::bytea
       when 'data:video/webm' then substr(raw,1,4)=decode('1a45dfa3','hex') else false end)
       then raise exception 'media format'; end if;
   end loop;
   price:=(p_data->>'net')::integer;
   insert into turath_private.market_posts(author,title,body,locality,net,stock)
   values(u,btrim(p_data->>'title'),btrim(p_data->>'body'),btrim(coalesce(p_data->>'locality','')),price,
    case when price=0 then 0 else greatest(1,(p_data->>'stock')::int) end) returning id into pid;
   if jsonb_array_length(media)>0 then insert into turath_private.market_media values(pid,media); end if;
   return jsonb_build_object('id',pid);
 end if;
 pid:=(p_data->>'id')::uuid;
 if p_action='media' then
   return coalesce((select files from turath_private.market_media x join turath_private.market_posts p on x.post=p.id
    join public.community_profiles a on a.user_id=p.author where p.id=pid and
    (admin or p.author=u or (p.state='published' and a.directory_visible and turath_private.can_contact(p.author)))),'[]');
 end if;
 select * into item from turath_private.market_posts where id=pid for update;
 if not found then raise insufficient_privilege; end if;
 can_see:=item.state='published' and (item.author=u or turath_private.can_contact(item.author))
   and exists(select from public.community_profiles where user_id=item.author and directory_visible);
 if p_action in ('approve','reject','pause') and admin and item.author<>u and
   ((item.state='pending' and p_action<>'pause') or (item.state='published' and p_action='pause')) then
    m:=case when p_action='approve' then (p_data->>'margin')::int else item.margin end;
    update turath_private.market_posts set margin=m,reviewed_by=u,comment=reason_text,changed=now(),
    state=case when p_action='reject' then 'rejected' when p_action='pause' then 'paused'
      when item.net=0 then 'published' else 'offer' end where id=pid;
    insert into turath_private.market_log(actor,post,action,amount) values(u,pid,p_action,m);
 elsif p_action='publish' and item.author=u and item.state='offer' and (p_data->>'total')::int=item.net+item.margin then
    update turath_private.market_posts set state='published',changed=now() where id=pid;
    insert into turath_private.market_log(actor,post,action,amount) values(u,pid,'publish',item.margin);
 elsif p_action='withdraw' and item.author=u and item.state in ('pending','offer','published','paused') then
    update turath_private.market_posts set state='withdrawn',changed=now() where id=pid;
 elsif p_action in ('like','save','report') and can_see then
    if p_action='report' and (item.author=u or length(reason_text)<2) then raise insufficient_privilege; end if;
    if p_data->>'on'='true' or p_action='report' then
      insert into turath_private.market_reactions values(pid,u,p_action,case when p_action='report' then reason_text else '' end)
         on conflict(post,actor,kind) do update set reason=excluded.reason;
    else delete from turath_private.market_reactions where post=pid and actor=u and kind=p_action; end if;
 elsif p_action='reserve' and can_see and item.net>0 and item.stock>0 and item.author<>u and
    (p_data->>'total')::int=item.net+item.margin then
    if (select count(*) from turath_private.market_orders where buyer=u and created>now()-interval '24 hours')>=30 then raise exception 'daily limit'; end if;
    insert into turath_private.market_orders(post,buyer,net,margin) values(pid,u,item.net,item.margin);
    update turath_private.market_posts set stock=stock-1 where id=pid;
 elsif p_action in ('accept','cancel','deliver','complete') then
    select * into ord from turath_private.market_orders where id=(p_data->>'order')::uuid and post=pid and u in (buyer,item.author) for update;
    if not found then raise insufficient_privilege; end if;
    if p_action='cancel' and ord.state in ('requested','accepted') then
      update turath_private.market_posts set stock=stock+1 where id=pid;
    elsif not ((p_action='accept' and ord.state='requested' and item.author=u and can_see and turath_private.can_contact(ord.buyer))
     or (p_action='deliver' and ord.state='accepted' and item.author=u and item.state='published' and turath_private.can_contact(ord.buyer))
     or (p_action='complete' and ord.state='delivered' and ord.buyer=u)) then raise insufficient_privilege; end if;
    update turath_private.market_orders set state=case p_action when 'accept' then 'accepted' when 'deliver' then 'delivered'
     when 'complete' then 'completed' else 'cancelled' end,changed=now() where id=ord.id;
 else raise insufficient_privilege; end if;
 return 'true';
end $$;
create function public.community_market(p_action text,p_data jsonb default '{}') returns jsonb
language sql volatile security invoker set search_path='' as $$select turath_private.market(p_action,p_data)$$;
revoke all on function turath_private.market(text,jsonb), public.community_market(text,jsonb) from public,anon,authenticated;
grant execute on function turath_private.market(text,jsonb), public.community_market(text,jsonb) to authenticated;
