
-- Only admins and super-admins may approve scholars and listings.
create or replace function turath_private.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null and coalesce(auth.jwt()->>'aal','')='aal2'
 and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 and exists(select 1 from turath_private.staff_roles s where s.user_id=auth.uid() and s.role in ('admin','super_admin'))
$$;
create function turath_private.can_moderate() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and coalesce(auth.jwt()->>'aal','')='aal2'
 and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 and exists(select 1 from turath_private.staff_roles s where s.user_id=auth.uid())
$$;
revoke all on function turath_private.can_moderate() from public,anon,authenticated;
grant execute on function turath_private.can_moderate() to authenticated;
create function turath_private.my_staff_role() returns text language sql stable security definer set search_path='' as $$
 select s.role from turath_private.staff_roles s where s.user_id=auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
$$;
revoke all on function turath_private.my_staff_role() from public,anon,authenticated;
grant execute on function turath_private.my_staff_role() to authenticated;
create function public.community_access() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('role',coalesce(turath_private.my_staff_role(),'user'),'aal',coalesce(auth.jwt()->>'aal','aal1'),'can_review',turath_private.is_staff(),'can_moderate',turath_private.can_moderate(),'verified',turath_private.is_verified(auth.uid()))
$$;
revoke all on function public.community_access() from public,anon,authenticated;
grant execute on function public.community_access() to authenticated;

-- Verification badges without disclosing application evidence or review reasons.
create view public.community_directory with (security_invoker=true) as
 select p.user_id,p.display_name,p.bio,p.languages,turath_private.is_verified(p.user_id) as verified
 from public.community_profiles p where p.directory_visible;
revoke all on public.community_directory from public,anon,authenticated;
grant select on public.community_directory to authenticated;

-- Withdrawing a submitted listing is irreversible; edited listings require a new review.
alter table public.scholar_listings drop constraint scholar_listings_status_check;
alter table public.scholar_listings add constraint scholar_listings_status_check check(status in ('draft','submitted','withdrawn'));
drop policy listing_create on public.scholar_listings;
create policy listing_create on public.scholar_listings for insert to authenticated with check(owner_id=(select auth.uid()) and status in ('draft','submitted') and turath_private.is_verified(owner_id));
drop policy listing_edit on public.scholar_listings;
create policy listing_edit on public.scholar_listings for update to authenticated using(owner_id=(select auth.uid()) and status in ('draft','submitted')) with check(owner_id=(select auth.uid()) and (status='withdrawn' or turath_private.is_verified(owner_id)));
create function turath_private.guard_listing_edit() returns trigger language plpgsql set search_path='' as $$
begin
 if old.status='withdrawn' then raise exception 'Withdrawn listing is immutable' using errcode='42501'; end if;
 if old.status='submitted' and (new.status<>'withdrawn' or row(new.id,new.owner_id,new.title,new.description,new.category,new.language,new.mode,new.created_at) is distinct from row(old.id,old.owner_id,old.title,old.description,old.category,old.language,old.mode,old.created_at)) then
 raise exception 'Submitted listing may only be withdrawn' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function turath_private.guard_listing_edit() from public,anon,authenticated;
create trigger guard_listing_edit before update on public.scholar_listings for each row execute function turath_private.guard_listing_edit();
create index scholar_listings_fts on public.scholar_listings using gin(to_tsvector('simple'::regconfig,title||' '||description)) where status='submitted';
create index scholar_listings_page on public.scholar_listings(created_at desc,id desc) where status='submitted';
create function public.search_scholar_listings(p_query text default '',p_category text default null,p_language text default null,p_mode text default null,p_limit integer default 30,p_before timestamptz default null,p_before_id uuid default null)
 returns table(id uuid,owner_id uuid,title text,description text,category text,language text,mode text,created_at timestamptz,display_name text)
 language sql stable security invoker set search_path='' as $$
 select l.id,l.owner_id,l.title,l.description,l.category,l.language,l.mode,l.created_at,p.display_name
 from public.scholar_listings l join public.community_directory p on p.user_id=l.owner_id
 where l.status='submitted' and p.verified and turath_private.listing_approved(l.id)
 and (coalesce(btrim(p_query),'')='' or to_tsvector('simple'::regconfig,l.title||' '||l.description) @@ websearch_to_tsquery('simple'::regconfig,left(p_query,200)))
 and (p_category is null or l.category=p_category) and (p_language is null or l.language=p_language) and (p_mode is null or l.mode=p_mode)
 and (p_before is null or (l.created_at,l.id)<(p_before,coalesce(p_before_id,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
 order by l.created_at desc,l.id desc limit least(greatest(coalesce(p_limit,30),1),50)
$$;
revoke all on function public.search_scholar_listings(text,text,text,text,integer,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.search_scholar_listings(text,text,text,text,integer,timestamptz,uuid) to authenticated;

-- Report review: moderators see submitted reports, not the underlying private conversation.
drop policy reports_read on public.community_reports;
create policy reports_read on public.community_reports for select to authenticated using(reporter_id=(select auth.uid()) or (select turath_private.can_moderate()));
create table public.report_reviews(
 report_id uuid primary key references public.community_reports(id) on delete cascade,
 status text not null check(status in ('in_review','resolved','dismissed')),
 reason text not null check(char_length(btrim(reason)) between 1 and 2000),
 reviewed_at timestamptz not null default now()
);
alter table public.report_reviews enable row level security;
revoke all on public.report_reviews from public,anon,authenticated;
grant select on public.report_reviews to authenticated;
grant insert(report_id,status,reason),update(status,reason) on public.report_reviews to authenticated;
create policy real_account on public.report_reviews as restrictive for all to authenticated using(not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check(not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy report_review_read on public.report_reviews for select to authenticated using((select turath_private.can_moderate()) or exists(select 1 from public.community_reports r where r.id=report_id and r.reporter_id=(select auth.uid())));
create policy report_review_create on public.report_reviews for insert to authenticated with check((select turath_private.can_moderate()) and exists(select 1 from public.community_reports r where r.id=report_id and r.reporter_id<>(select auth.uid())));
create policy report_review_edit on public.report_reviews for update to authenticated using((select turath_private.can_moderate()) and exists(select 1 from public.community_reports r where r.id=report_id and r.reporter_id<>(select auth.uid()))) with check((select turath_private.can_moderate()) and exists(select 1 from public.community_reports r where r.id=report_id and r.reporter_id<>(select auth.uid())));
create or replace function turath_private.audit_review() returns trigger language plpgsql security definer set search_path='' as $$
declare v_old jsonb; v_new jsonb; v_id uuid;
begin
 if tg_op<>'INSERT' then v_old:=to_jsonb(old); end if;
 if tg_op<>'DELETE' then v_new:=to_jsonb(new); end if;
 v_id:=coalesce(v_new->>'user_id',v_new->>'listing_id',v_new->>'report_id',v_old->>'user_id',v_old->>'listing_id',v_old->>'report_id')::uuid;
 insert into turath_private.audit(actor,action,entity_id,before_value,after_value) values(auth.uid(),tg_table_name||':'||tg_op,v_id,v_old,v_new);
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger audit_report after insert or update or delete on public.report_reviews for each row execute function turath_private.audit_review();
create trigger report_review_time before update on public.report_reviews for each row execute function turath_private.review_timestamp();

-- Rate limits for the pilot, per sender, serialised to avoid parallel-request bypass.
create function turath_private.guard_message_rate() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or new.sender_id<>auth.uid() then raise exception 'Invalid sender' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('turath-msg:'||new.sender_id::text,0));
 if (select count(*) from public.direct_messages m where m.sender_id=new.sender_id and m.created_at>now()-interval '1 minute')>=30 then raise exception 'Message rate limit reached' using errcode='P0001'; end if;
 if (select count(*) from public.direct_messages m where m.sender_id=new.sender_id and m.created_at>now()-interval '1 day')>=1000 then raise exception 'Daily message rate limit reached' using errcode='P0001'; end if;
 return new;
end $$;
revoke all on function turath_private.guard_message_rate() from public,anon,authenticated;
create index messages_sender_time on public.direct_messages(sender_id,created_at desc);
create trigger guard_message_rate before insert on public.direct_messages for each row execute function turath_private.guard_message_rate();
