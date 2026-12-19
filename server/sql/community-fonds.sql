-- Pilot editorial inbox. Apply after the five community migrations, only in a test instance.
-- The reader never syncs a personal library. Only explicit submissions enter this queue.
create table turath_private.editorial_inbox (
 id uuid primary key default gen_random_uuid(),
 submitted_by uuid not null,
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

-- A grant is limited to the exact folder, attribution and language of a
-- submitted item. It does not confer any other community or staff role.
create table turath_private.fonds_grants (
 id uuid primary key default gen_random_uuid(),
 reviewer uuid not null references auth.users(id) on delete cascade,
 granted_by uuid not null references auth.users(id) on delete cascade,
 dossier uuid not null references turath_private.editorial_inbox(id) on delete cascade,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 check(reviewer<>granted_by and expires_at>created_at and expires_at<=created_at+interval '30 days')
);
alter table turath_private.fonds_grants enable row level security;
revoke all on turath_private.fonds_grants from public,anon,authenticated;
create index fonds_grants_reviewer on turath_private.fonds_grants(reviewer,expires_at) where revoked_at is null;
create index fonds_grants_creator on turath_private.fonds_grants(granted_by);
create index fonds_grants_dossier on turath_private.fonds_grants(dossier);
create table turath_private.fonds_grant_items (
 grant_id uuid not null references turath_private.fonds_grants(id) on delete cascade,
 submission_id uuid not null references turath_private.editorial_inbox(id) on delete cascade,
 primary key(grant_id,submission_id)
);
alter table turath_private.fonds_grant_items enable row level security;
revoke all on turath_private.fonds_grant_items from public,anon,authenticated;
create index fonds_grant_items_submission on turath_private.fonds_grant_items(submission_id);
-- The scope is bound to the reference submission as it existed when the grant
-- was made. Payloads are immutable. Subsequent deposits require a new grant.
create function turath_private.match_mandate(p_item turath_private.editorial_inbox,p_write boolean)
returns uuid language plpgsql volatile security invoker set search_path='' as $$
declare chosen uuid;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'aal','')<>'aal2'
    or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    or p_item.submitted_by=auth.uid() or p_item.state<>'submitted' then return null;end if;
 select g.id into chosen
 from turath_private.fonds_grants g
 join turath_private.community_members m on m.user_id=g.reviewer
 join turath_private.staff_roles s on s.user_id=g.granted_by and s.role='super_admin'
 join turath_private.editorial_inbox ref on ref.id=g.dossier
 where g.reviewer=auth.uid() and m.revoked_at is null and m.joined_at<=g.created_at
   and g.revoked_at is null and g.expires_at>clock_timestamp() and ref.state<>'withdrawn'
   and exists(select from turath_private.fonds_grant_items i where i.grant_id=g.id and i.submission_id=p_item.id)
   and ref.payload#>>'{meta,folder}'=p_item.payload#>>'{meta,folder}'
   and ref.payload#>>'{meta,author}'=p_item.payload#>>'{meta,author}'
   and ref.payload#>>'{meta,lang}'=p_item.payload#>>'{meta,lang}'
 order by g.expires_at desc,g.id limit 1;
 if chosen is not null and p_write then
   -- Keep revocation, loss of membership and review mutually ordered.
   perform 1 from turath_private.fonds_grants g
     join turath_private.community_members m on m.user_id=g.reviewer
     join turath_private.staff_roles s on s.user_id=g.granted_by
     join turath_private.editorial_inbox ref on ref.id=g.dossier
     where g.id=chosen and g.reviewer=auth.uid() and m.revoked_at is null
       and s.role='super_admin' and g.revoked_at is null and ref.state<>'withdrawn'
       and g.expires_at>clock_timestamp()
     for share of g,m,s,ref;
   if not found then return null;end if;
 end if;
 return chosen;
end $$;
revoke all on function turath_private.match_mandate(turath_private.editorial_inbox,boolean) from public,anon,authenticated;

create function turath_private.assign_fonds(p_reviewer uuid,p_dossier uuid,p_days integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare token uuid; ref turath_private.editorial_inbox;
begin
 if auth.uid() is null or not turath_private.is_staff() or turath_private.my_staff_role() is distinct from 'super_admin'
   or p_reviewer is null or p_reviewer=auth.uid() then raise exception 'Supervisor MFA required' using errcode='42501';end if;
 if p_days is null or p_days not between 1 and 30 then raise exception 'Duration must be between 1 and 30 days' using errcode='22023';end if;
 if not exists(select from turath_private.community_members m where m.user_id=p_reviewer and m.revoked_at is null)
   or exists(select from turath_private.staff_roles s where s.user_id=p_reviewer)
 then raise exception 'Active non-staff member required' using errcode='42501';end if;
 select * into ref from turath_private.editorial_inbox where id=p_dossier and state='submitted' for update;
 if not found or ref.submitted_by=p_reviewer then raise exception 'Submission unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('turath-review:'||p_reviewer::text,0));
 if exists(select from turath_private.fonds_grants g join turath_private.editorial_inbox a on a.id=g.dossier
   where g.reviewer=p_reviewer and g.revoked_at is null and g.expires_at>clock_timestamp()
   and a.payload#>>'{meta,folder}'=ref.payload#>>'{meta,folder}'
   and a.payload#>>'{meta,author}'=ref.payload#>>'{meta,author}'
   and a.payload#>>'{meta,lang}'=ref.payload#>>'{meta,lang}')
 then raise exception 'Revoke the existing grant first' using errcode='23505';end if;
 insert into turath_private.fonds_grants(reviewer,granted_by,dossier,expires_at)
 values(p_reviewer,auth.uid(),p_dossier,now()+make_interval(days=>p_days)) returning id into token;
 insert into turath_private.fonds_grant_items(grant_id,submission_id)
 select token,a.id from turath_private.editorial_inbox a
 where a.state='submitted' and a.submitted_by<>p_reviewer
   and a.payload#>>'{meta,folder}'=ref.payload#>>'{meta,folder}'
   and a.payload#>>'{meta,author}'=ref.payload#>>'{meta,author}'
   and a.payload#>>'{meta,lang}'=ref.payload#>>'{meta,lang}';
 insert into turath_private.audit(actor,action,entity_id,after_value)
 values(auth.uid(),'review.assigned',token,jsonb_build_object('dossier',p_dossier,'days',p_days));
 return token;
end $$;
create function turath_private.release_fonds(p_grant uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not turath_private.is_staff() or turath_private.my_staff_role() is distinct from 'super_admin'
 then raise exception 'Supervisor MFA required' using errcode='42501';end if;
 update turath_private.fonds_grants set revoked_at=clock_timestamp() where id=p_grant and revoked_at is null;
 if not found then return false;end if;
 insert into turath_private.audit(actor,action,entity_id) values(auth.uid(),'review.revoked',p_grant);
 return true;
end $$;
create function turath_private.list_fonds_grants()
returns table(id uuid,reviewer uuid,dossier uuid,folder text,author text,lang text,expires_at timestamptz)
language sql stable security definer set search_path='' as $$
 select g.id,g.reviewer,g.dossier,a.payload#>>'{meta,folder}',a.payload#>>'{meta,author}',a.payload#>>'{meta,lang}',g.expires_at
 from turath_private.fonds_grants g join turath_private.editorial_inbox a on a.id=g.dossier
 where auth.uid() is not null and turath_private.is_staff() and turath_private.my_staff_role()='super_admin'
 and g.revoked_at is null and g.expires_at>now() order by g.expires_at,g.id
$$;
create function public.community_assign_fonds(p_reviewer uuid,p_dossier uuid,p_days integer) returns uuid
language sql security invoker set search_path='' as $$select turath_private.assign_fonds(p_reviewer,p_dossier,p_days)$$;
create function public.community_release_fonds(p_grant uuid) returns boolean
language sql security invoker set search_path='' as $$select turath_private.release_fonds(p_grant)$$;
create function public.community_list_fonds_grants()
returns table(id uuid,reviewer uuid,dossier uuid,folder text,author text,lang text,expires_at timestamptz)
language sql stable security invoker set search_path='' as $$select * from turath_private.list_fonds_grants()$$;

create function turath_private.submit_fonds(p_items jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare item jsonb; m jsonb; k text; new_id uuid; total integer:=0;
begin
 if not turath_private.is_staff() then raise exception 'Administrator MFA required' using errcode='42501';end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 40 or
    octet_length(p_items::text)>9*1024*1024 then raise exception 'Invalid batch' using errcode='22023';end if;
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
 where ((select turath_private.is_staff()) or turath_private.match_mandate(a,false) is not null) and
 position(lower(left(coalesce(p_query,''),160)) in lower(concat_ws(' ',a.payload#>>'{meta,title}',a.payload#>>'{meta,author}',a.payload#>>'{meta,folder}',a.payload#>>'{meta,source}')))>0
 order by a.changed_at desc,a.id limit 25 offset greatest(0,coalesce(p_offset,0))
$$;

create function turath_private.fonds_detail(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('item',case when turath_private.is_staff() then a.payload
   else a.payload #- '{meta,notes}' #- '{meta,rights}' end,'state',a.state,'reason',a.reason,'version',a.version,'mine',a.submitted_by=auth.uid())
 from turath_private.editorial_inbox a where a.id=p_id
   and ((select turath_private.is_staff()) or turath_private.match_mandate(a,false) is not null)
$$;

create function turath_private.decide_fonds(p_id uuid,p_version integer,p_state text,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare old_row turath_private.editorial_inbox; privileged boolean:=turath_private.is_staff(); grant_id uuid;
begin
 if auth.uid() is null or (not privileged and p_state='withdrawn') then raise exception 'Forbidden' using errcode='42501';end if;
 if p_state is null or p_state not in ('changes','reviewed','withdrawn') or
   not (coalesce(p_reason,'') ~ '[^[:space:]]') or char_length(p_reason)>1000
 then raise exception 'Missing decision' using errcode='22023';end if;
 select * into old_row from turath_private.editorial_inbox a
 where a.id=p_id and (privileged or turath_private.match_mandate(a,false) is not null) for update;
 if not privileged then
   if old_row.id is null then raise exception 'Forbidden' using errcode='42501';end if;
   grant_id:=turath_private.match_mandate(old_row,true);
   if grant_id is null then raise exception 'Forbidden' using errcode='42501';end if;
 end if;
 if old_row.id is null or old_row.version is distinct from p_version or old_row.state='withdrawn'
    or (old_row.state<>'submitted' and p_state<>'withdrawn')
 then raise exception 'Reload submission' using errcode='40001';end if;
 if old_row.submitted_by=auth.uid() and p_state<>'withdrawn' then raise exception 'Independent review required' using errcode='42501';end if;
 update turath_private.editorial_inbox set state=p_state,reason=btrim(p_reason),decision_by=auth.uid(),version=p_version+1,changed_at=clock_timestamp()
 where id=p_id;
 insert into turath_private.audit(actor,action,entity_id,before_value,after_value)
 values(auth.uid(),'fonds.'||p_state,p_id,jsonb_build_object('state',old_row.state),jsonb_strip_nulls(jsonb_build_object('state',p_state,'version',p_version+1,'grant_id',grant_id)));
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
 foreach sig in array array['turath_private.assign_fonds(uuid,uuid,integer)','turath_private.release_fonds(uuid)','turath_private.list_fonds_grants()',
   'public.community_assign_fonds(uuid,uuid,integer)','public.community_release_fonds(uuid)','public.community_list_fonds_grants()',
   'turath_private.submit_fonds(jsonb)','turath_private.fonds_queue(text,integer)',
   'turath_private.fonds_detail(uuid)','turath_private.decide_fonds(uuid,integer,text,text)',
   'public.community_submit_fonds(jsonb)','public.community_fonds_queue(text,integer)',
   'public.community_fonds_detail(uuid)','public.community_decide_fonds(uuid,integer,text,text)'] loop
   execute 'revoke all on function '||sig||' from public, anon, authenticated';
   execute 'grant execute on function '||sig||' to authenticated';
 end loop;
end $permissions$;
