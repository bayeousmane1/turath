-- Private admin collection. Install INSTEAD OF community-fonds.sql on a fresh
-- community foundation. No reviewer delegation, end-user grants or publication.
-- Withdrawal forgets the submitted text and evidence. The log holds IDs only.
create table turath_private.editorial_inbox (
 id uuid primary key default gen_random_uuid(),
 submitted_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 changed_at timestamptz not null default now(),
 payload jsonb not null,
 fingerprint bytea not null,
 state text not null default 'submitted' check (state in ('submitted','changes','reviewed','withdrawn')),
 decision_by uuid,
 reason text,
 version integer not null default 1 check(version>=1),
 check (state not in ('reviewed','changes') or (decision_by is not null and decision_by<>submitted_by))
);
alter table turath_private.editorial_inbox enable row level security;
revoke all on turath_private.editorial_inbox from public,anon,authenticated;
create unique index editorial_once on turath_private.editorial_inbox(fingerprint) where state<>'withdrawn';
create index editorial_recent on turath_private.editorial_inbox(changed_at desc,id);
create index editorial_owner on turath_private.editorial_inbox(submitted_by);
create index editorial_reviewer on turath_private.editorial_inbox(decision_by);


create function turath_private.can_manage_books() returns boolean language sql stable security invoker set search_path='' as $$
 select turath_private.is_staff() and exists (
   select from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
   and not exists(select from turath_private.community_members m where m.user_id=u.id and m.revoked_at is not null)
 )
$$;
revoke all on function turath_private.can_manage_books() from public,anon,authenticated;

create function turath_private.submit_fonds(p_items jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare item jsonb; m jsonb; k text; new_id uuid; total integer:=0;
begin
 if not turath_private.can_manage_books() then raise exception 'Administrator MFA required' using errcode='42501';end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 40 or
    octet_length(p_items::text)>9*1024*1024 then raise exception 'Invalid batch' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('admin-books:'||auth.uid()::text,0));
 if (select count(*) from turath_private.editorial_inbox where submitted_by=auth.uid() and created_at>now()-interval '1 day')+jsonb_array_length(p_items)>400
 then raise exception 'Daily item limit' using errcode='22023';end if;
 for item in select value from jsonb_array_elements(p_items) loop
   m:=item->'meta';
   if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(m) is distinct from 'object'
      or item - array['text','meta','mode']::text[]<>'{}'::jsonb
      or coalesce(item->>'mode','') not in ('line','para','tsv','plain')
      or jsonb_typeof(item->'text') is distinct from 'string' or not (item->>'text' ~ '[^[:space:]]')
      or octet_length(item->>'text')>4194304
      or m-array['title','alt','folder','author','lang','genre','source','edition','rights','credit','notes']::text[]<>'{}'::jsonb
   then raise exception 'Invalid editorial item' using errcode='22023';end if;
   foreach k in array array['title','folder','author','lang','source','edition','rights'] loop
     if not (coalesce(m->>k,'') ~ '[^[:space:]]') then raise exception 'Missing provenance' using errcode='22023';end if;
   end loop;
   for k in select jsonb_object_keys(m) loop
     if jsonb_typeof(m->k)<>'string' or char_length(m->>k)>(case when k in ('notes','source','rights') then 2000 else 350 end)
     then raise exception 'Invalid metadata' using errcode='22023';end if;
   end loop;
   insert into turath_private.editorial_inbox(submitted_by,payload,fingerprint)
   values (auth.uid(),item,sha256(convert_to(item::text,'UTF8'))) returning id into new_id;
   insert into turath_private.audit(actor,action,entity_id) values(auth.uid(),'fonds.submitted',new_id);
   total:=total+1;
 end loop;
 return total;
end $$;

create function turath_private.fonds_queue(p_query text,p_offset integer)
returns table(id uuid, title text, author text, folder text, state text, version integer, mine boolean, changed_at timestamptz)
language sql stable security definer set search_path='' as $$
 select a.id,a.payload#>>'{meta,title}',a.payload#>>'{meta,author}',a.payload#>>'{meta,folder}',a.state,a.version,
    a.submitted_by=auth.uid(),a.changed_at
 from turath_private.editorial_inbox a
 where (select turath_private.can_manage_books()) and
 position(lower(left(coalesce(p_query,''),160)) in lower(concat_ws(' ',a.payload#>>'{meta,title}',a.payload#>>'{meta,author}',a.payload#>>'{meta,folder}',a.payload#>>'{meta,source}')))>0
 order by a.changed_at desc,a.id limit 25 offset greatest(0,coalesce(p_offset,0))
$$;


create function turath_private.fonds_detail(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('item',a.payload,'state',a.state,'reason',a.reason,'version',a.version,'mine',a.submitted_by=auth.uid())
 from turath_private.editorial_inbox a where a.id=p_id and (select turath_private.can_manage_books())
$$;

create function turath_private.decide_fonds(p_id uuid,p_version integer,p_state text,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare prev turath_private.editorial_inbox;
begin
 if not turath_private.can_manage_books() then raise insufficient_privilege;end if;
 if p_state is null or p_state not in ('changes','reviewed','withdrawn') or
   not (coalesce(p_reason,'') ~ '[^[:space:]]') or char_length(p_reason)>1000
 then raise exception 'Missing decision' using errcode='22023';end if;
 select * into prev from turath_private.editorial_inbox where id=p_id for update;
 if not found or prev.version is distinct from p_version or prev.state='withdrawn'
    or (prev.state<>'submitted' and p_state<>'withdrawn')
 then raise exception 'Reload submission' using errcode='40001';end if;
 if prev.submitted_by=auth.uid() and p_state<>'withdrawn' then raise insufficient_privilege;end if;
 update turath_private.editorial_inbox
 set state=p_state,reason=case when p_state='withdrawn' then 'Dépôt retiré' else btrim(p_reason) end,
     decision_by=auth.uid(),version=p_version+1,changed_at=clock_timestamp(),
     payload=case when p_state='withdrawn' then '{"text":"","meta":{"title":"Dépôt retiré","author":"","folder":""}}'::jsonb else payload end,
     fingerprint=case when p_state='withdrawn' then sha256(convert_to(id::text,'UTF8')) else fingerprint end
 where id=p_id;
 insert into turath_private.audit(actor,action,entity_id,before_value,after_value)
 values(auth.uid(),'fonds.'||p_state,p_id,jsonb_build_object('state',prev.state),jsonb_build_object('state',p_state,'version',p_version+1));
 return p_version+1;
end $$;

create function public.community_submit_fonds(p_items jsonb) returns integer
language sql security invoker set search_path='' as $$select turath_private.submit_fonds(p_items)$$;
create function public.community_fonds_queue(p_query text default '',p_offset integer default 0)
returns table(id uuid, title text, author text, folder text, state text, version integer, mine boolean, changed_at timestamptz)
language sql stable security invoker set search_path='' as $$select * from turath_private.fonds_queue(p_query,p_offset)$$;
create function public.community_fonds_detail(p_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select turath_private.fonds_detail(p_id)$$;
create function public.community_decide_fonds(p_id uuid,p_version integer,p_state text,p_reason text) returns integer
language sql security invoker set search_path='' as $$select turath_private.decide_fonds(p_id,p_version,p_state,p_reason)$$;

do $permissions$
declare sig text;
begin
 foreach sig in array array['turath_private.submit_fonds(jsonb)','turath_private.fonds_queue(text,integer)',
   'turath_private.fonds_detail(uuid)','turath_private.decide_fonds(uuid,integer,text,text)',
   'public.community_submit_fonds(jsonb)','public.community_fonds_queue(text,integer)',
   'public.community_fonds_detail(uuid)','public.community_decide_fonds(uuid,integer,text,text)'] loop
   execute 'revoke all on function '||sig||' from public, anon, authenticated';
   execute 'grant execute on function '||sig||' to authenticated';
 end loop;
end $permissions$;
