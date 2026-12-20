-- Two independent opt-ins. There is deliberately no backfill of earlier publications.
create table turath_private.open_posts (
 post uuid primary key references turath_private.market_posts(id) on delete cascade
);
create table turath_private.wird_state (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0,
 snapshot jsonb not null default '{"selected":"","profile":{},"entries":{}}',
 check(octet_length(snapshot::text)<=1048576)
);
alter table turath_private.open_posts enable row level security;
alter table turath_private.wird_state enable row level security;
revoke all on turath_private.open_posts,turath_private.wird_state from public,anon,authenticated;

-- No USAGE on turath_private for anonymous readers.
create schema turath_reader;
revoke all on schema turath_reader from public,anon,authenticated;
grant usage on schema turath_reader to anon,authenticated;
create function turath_reader.feed(p_before timestamptz,p_cursor uuid,p_kind text,p_query text)
 returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created desc,r.id desc),'[]'::jsonb)
 from (
   select p.id,p.title,p.body,p.topic,p.question,p.created,a.display_name,
    case when p.net>0 then p.net+p.margin end as total,case when p.net>0 then p.stock>0 end as available
   from turath_private.open_posts o
   join turath_private.market_posts p on p.id=o.post
   join public.community_profiles a on a.user_id=p.author
   join auth.users u on u.id=p.author
   where p.state='published' and a.directory_visible and u.email_confirmed_at is not null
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
create function public.community_guest(p_before timestamptz default null,p_cursor uuid default null,p_kind text default 'feed',p_query text default '')
 returns jsonb language sql stable security invoker set search_path='' as $$
 select turath_reader.feed(p_before,p_cursor,p_kind,p_query)
$$;
revoke all on function turath_reader.feed(timestamptz,uuid,text,text),public.community_guest(timestamptz,uuid,text,text) from public,anon,authenticated;
grant execute on function turath_reader.feed(timestamptz,uuid,text,text),public.community_guest(timestamptz,uuid,text,text) to anon,authenticated;

-- Bound the size and shape of private sync. No free text, pages, media, or credentials.
create function turath_private.check_progress(v jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare k text; item jsonb; a jsonb;
 id_re constant text:='(p-[a-f0-9]{32}|lazim|wazifa|hadra|dailyq|tawhibat|ghazali|ibn)';
begin
 if v is null or octet_length(v::text)>1048576 or jsonb_typeof(v)<>'object'
  or not (v ?& array['selected','profile','entries']) or v-array['selected','profile','entries']<>'{}'::jsonb
  or jsonb_typeof(v->'selected')<>'string' or (v->>'selected'<>'' and v->>'selected' !~ ('^'||id_re||'$'))
  or jsonb_typeof(v->'entries')<>'object' or jsonb_typeof(v->'profile')<>'object' then return false;end if;
 for k,item in select * from jsonb_each(v->'profile') loop
  if k !~ ('^'||id_re||'$') or jsonb_typeof(item)<>'array' then return false;end if;
  for a in select value from jsonb_array_elements(item) loop
   if jsonb_typeof(a)<>'object' or not (a ?& array['mode','since']) or a-array['mode','since']<>'{}'::jsonb
    or coalesce(a->>'mode','') not in ('pair','once','week','friday','combined','midday')
    or coalesce(a->>'since','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false;end if;
   perform (a->>'since')::date;
  end loop;
 end loop;
 for k,item in select * from jsonb_each(v->'entries') loop
  if k !~ ('^'||id_re||':[0-9]{4}-[0-9]{2}-[0-9]{2}:(am|pm|daily|noon|sunset|isha|fri|day|night)$')
   or jsonb_typeof(item)<>'object' or not (item ?& array['at','counts','seen','done','changed'])
   or item-array['at','counts','seen','done','changed','target']<>'{}'::jsonb
   or jsonb_typeof(item->'seen')<>'array' or jsonb_typeof(item->'counts')<>'array'
   or (item->'at')::text !~ '^[0-9]{1,4}$' or (item->'done')::text !~ '^[0-9]{1,16}$'
   or (item->'changed')::text !~ '^[0-9]{1,16}$'
   or (item?'target' and (item->'target')::text !~ '^[0-9]{1,6}$') then return false;end if;
  perform split_part(k,':',2)::date;
  if jsonb_array_length(item->'counts') not between 1 and 1000 or (item->>'at')::integer>=jsonb_array_length(item->'counts')
    or exists(select from jsonb_array_elements((item->'counts')||(item->'seen')) n where n::text !~ '^[0-9]{1,6}$')
    then return false;end if;
 end loop;
 return true;
exception when data_exception then return false;
end $$;
revoke all on function turath_private.check_progress(jsonb) from public,anon,authenticated;

create function turath_private.personal(p_action text,p_data jsonb)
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
create function public.community_personal(p_action text,p_data jsonb default '{}')
 returns jsonb language sql volatile security invoker set search_path='' as $$select turath_private.personal(p_action,p_data)$$;
revoke all on function turath_private.personal(text,jsonb),public.community_personal(text,jsonb) from public,anon,authenticated;
grant execute on function turath_private.personal(text,jsonb),public.community_personal(text,jsonb) to authenticated;
