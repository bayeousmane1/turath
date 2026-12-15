
create schema turath_private;
revoke all on schema turath_private from public, anon, authenticated;
grant usage on schema turath_private to authenticated;

create table turath_private.staff_roles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('super_admin','admin','moderator')),
 created_at timestamptz not null default now()
);
create table turath_private.audit (
 id bigint generated always as identity primary key,
 actor uuid, action text not null, entity_id uuid not null,
 before_value jsonb, after_value jsonb, created_at timestamptz not null default now()
);
alter table turath_private.staff_roles enable row level security;
alter table turath_private.audit enable row level security;
revoke all on all tables in schema turath_private from public,anon,authenticated;

create function turath_private.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null and coalesce(auth.jwt()->>'aal','')='aal2'
 and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 and exists(select 1 from turath_private.staff_roles s where s.user_id=auth.uid())
$$;
revoke all on function turath_private.is_staff() from public,anon,authenticated;
grant execute on function turath_private.is_staff() to authenticated;

create table public.community_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(btrim(display_name)) between 2 and 100),
 bio text not null default '' check(char_length(bio)<=2000),
 languages text[] not null default '{}' check(cardinality(languages)<=8),
 directory_visible boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.scholar_applications (
 user_id uuid primary key references public.community_profiles(user_id) on delete cascade,
 specialties text not null check(char_length(btrim(specialties)) between 2 and 1000),
 evidence text not null check(char_length(btrim(evidence)) between 10 and 8000),
 created_at timestamptz not null default now()
);
create table public.scholar_reviews (
 user_id uuid primary key references public.scholar_applications(user_id) on delete cascade,
 status text not null check(status in ('approved','rejected','revoked')),
 reason text not null check(char_length(btrim(reason)) between 1 and 2000),
 reviewed_at timestamptz not null default now()
);
create function turath_private.is_verified(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.scholar_reviews r where r.user_id=p_user and r.status='approved')
$$;
revoke all on function turath_private.is_verified(uuid) from public,anon,authenticated;
grant execute on function turath_private.is_verified(uuid) to authenticated;

create table public.scholar_listings (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references public.community_profiles(user_id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 4 and 160),
 description text not null check(char_length(btrim(description)) between 10 and 8000),
 category text not null check(category in ('teaching','consultation','translation','research','manuscripts','events','other')),
 language text not null check(language in ('ar','fr','wo','en','other')),
 mode text not null check(mode in ('online','in_person','hybrid')),
 status text not null default 'draft' check(status in ('draft','submitted')),
 created_at timestamptz not null default now()
);
create table public.listing_reviews (
 listing_id uuid primary key references public.scholar_listings(id) on delete cascade,
 status text not null check(status in ('approved','rejected','revoked')),
 reason text not null check(char_length(btrim(reason)) between 1 and 2000),
 reviewed_at timestamptz not null default now()
);
create function turath_private.listing_approved(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.listing_reviews r where r.listing_id=p_id and r.status='approved')
$$;
revoke all on function turath_private.listing_approved(uuid) from public,anon,authenticated;
grant execute on function turath_private.listing_approved(uuid) to authenticated;

create table public.community_blocks (
 blocker_id uuid not null default auth.uid() references public.community_profiles(user_id) on delete cascade,
 blocked_id uuid not null references public.community_profiles(user_id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(blocker_id,blocked_id), check(blocker_id<>blocked_id)
);
create function turath_private.can_contact(p_other uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and p_other<>auth.uid()
 and not exists(select 1 from public.community_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=p_other) or (b.blocker_id=p_other and b.blocked_id=auth.uid()))
$$;
revoke all on function turath_private.can_contact(uuid) from public,anon,authenticated;
grant execute on function turath_private.can_contact(uuid) to authenticated;

create table public.direct_threads (
 id uuid primary key default gen_random_uuid(),
 member_low uuid not null references public.community_profiles(user_id) on delete cascade,
 member_high uuid not null references public.community_profiles(user_id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(member_low,member_high), check(member_low<member_high)
);
create table public.direct_messages (
 id uuid primary key default gen_random_uuid(),
 thread_id uuid not null references public.direct_threads(id) on delete cascade,
 sender_id uuid not null default auth.uid() references public.community_profiles(user_id) on delete cascade,
 client_id uuid not null,
 body text not null check(char_length(btrim(body)) between 1 and 8000),
 created_at timestamptz not null default now(),
 unique(sender_id,client_id)
);
create table public.message_receipts (
 message_id uuid not null references public.direct_messages(id) on delete cascade,
 reader_id uuid not null default auth.uid() references public.community_profiles(user_id) on delete cascade,
 read_at timestamptz not null default now(),
 primary key(message_id,reader_id)
);
create table public.community_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null default auth.uid() references public.community_profiles(user_id) on delete cascade,
 target_type text not null check(target_type in ('profile','listing','message')),
 target_id uuid not null,
 reason text not null check(char_length(btrim(reason)) between 5 and 2000),
 created_at timestamptz not null default now()
);

create index scholar_listings_owner on public.scholar_listings(owner_id);
create index scholar_listings_search on public.scholar_listings(category,language,created_at desc) where status='submitted';
create index blocks_reverse on public.community_blocks(blocked_id,blocker_id);
create index threads_high on public.direct_threads(member_high);
create index messages_thread on public.direct_messages(thread_id,created_at desc,id);
create index receipts_reader on public.message_receipts(reader_id);
create index reports_reporter on public.community_reports(reporter_id);

alter table public.community_profiles enable row level security;
revoke all on public.community_profiles from public,anon,authenticated;
create policy real_account on public.community_profiles as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.scholar_applications enable row level security;
revoke all on public.scholar_applications from public,anon,authenticated;
create policy real_account on public.scholar_applications as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.scholar_reviews enable row level security;
revoke all on public.scholar_reviews from public,anon,authenticated;
create policy real_account on public.scholar_reviews as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.scholar_listings enable row level security;
revoke all on public.scholar_listings from public,anon,authenticated;
create policy real_account on public.scholar_listings as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.listing_reviews enable row level security;
revoke all on public.listing_reviews from public,anon,authenticated;
create policy real_account on public.listing_reviews as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.community_blocks enable row level security;
revoke all on public.community_blocks from public,anon,authenticated;
create policy real_account on public.community_blocks as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.direct_threads enable row level security;
revoke all on public.direct_threads from public,anon,authenticated;
create policy real_account on public.direct_threads as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.direct_messages enable row level security;
revoke all on public.direct_messages from public,anon,authenticated;
create policy real_account on public.direct_messages as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.message_receipts enable row level security;
revoke all on public.message_receipts from public,anon,authenticated;
create policy real_account on public.message_receipts as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
alter table public.community_reports enable row level security;
revoke all on public.community_reports from public,anon,authenticated;
create policy real_account on public.community_reports as restrictive for all to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));

grant select on public.community_profiles to authenticated;
grant insert(user_id,display_name,bio,languages,directory_visible),update(display_name,bio,languages,directory_visible) on public.community_profiles to authenticated;
create policy profiles_read on public.community_profiles for select to authenticated using (directory_visible or user_id=(select auth.uid()) or (select turath_private.is_staff()));
create policy profiles_create on public.community_profiles for insert to authenticated with check(user_id=(select auth.uid()));
create policy profiles_edit on public.community_profiles for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

grant select on public.scholar_applications,public.scholar_reviews to authenticated;
grant insert(user_id,specialties,evidence) on public.scholar_applications to authenticated;
create policy applications_read on public.scholar_applications for select to authenticated using(user_id=(select auth.uid()) or (select turath_private.is_staff()));
create policy applications_create on public.scholar_applications for insert to authenticated with check(user_id=(select auth.uid()));
grant insert(user_id,status,reason),update(status,reason) on public.scholar_reviews to authenticated;
create policy scholar_review_read on public.scholar_reviews for select to authenticated using(user_id=(select auth.uid()) or (select turath_private.is_staff()));
create policy scholar_review_create on public.scholar_reviews for insert to authenticated with check((select turath_private.is_staff()) and user_id<>(select auth.uid()));
create policy scholar_review_edit on public.scholar_reviews for update to authenticated using((select turath_private.is_staff()) and user_id<>(select auth.uid())) with check((select turath_private.is_staff()) and user_id<>(select auth.uid()));

grant select on public.scholar_listings,public.listing_reviews to authenticated;
grant insert(id,title,description,category,language,mode,status),update(title,description,category,language,mode,status) on public.scholar_listings to authenticated;
create policy listing_read on public.scholar_listings for select to authenticated using(owner_id=(select auth.uid()) or (select turath_private.is_staff()) or (status='submitted' and turath_private.is_verified(owner_id) and turath_private.listing_approved(id) and exists(select 1 from public.community_profiles p where p.user_id=owner_id and p.directory_visible)));
create policy listing_create on public.scholar_listings for insert to authenticated with check(owner_id=(select auth.uid()) and turath_private.is_verified(owner_id));
create policy listing_edit on public.scholar_listings for update to authenticated using(owner_id=(select auth.uid()) and status='draft') with check(owner_id=(select auth.uid()) and turath_private.is_verified(owner_id));
grant insert(listing_id,status,reason),update(status,reason) on public.listing_reviews to authenticated;
create policy listing_review_read on public.listing_reviews for select to authenticated using((select turath_private.is_staff()) or exists(select 1 from public.scholar_listings l where l.id=listing_id and l.owner_id=(select auth.uid())));
create policy listing_review_create on public.listing_reviews for insert to authenticated with check((select turath_private.is_staff()) and exists(select 1 from public.scholar_listings l where l.id=listing_id and l.status='submitted' and l.owner_id<>(select auth.uid())));
create policy listing_review_edit on public.listing_reviews for update to authenticated using((select turath_private.is_staff()) and exists(select 1 from public.scholar_listings l where l.id=listing_id and l.owner_id<>(select auth.uid()))) with check((select turath_private.is_staff()) and exists(select 1 from public.scholar_listings l where l.id=listing_id and l.owner_id<>(select auth.uid())));

grant select,delete on public.community_blocks to authenticated;
grant insert(blocked_id) on public.community_blocks to authenticated;
create policy blocks_read on public.community_blocks for select to authenticated using(blocker_id=(select auth.uid()));
create policy blocks_create on public.community_blocks for insert to authenticated with check(blocker_id=(select auth.uid()));
create policy blocks_delete on public.community_blocks for delete to authenticated using(blocker_id=(select auth.uid()));

grant select on public.direct_threads to authenticated;
grant insert(member_low,member_high) on public.direct_threads to authenticated;
create policy threads_read on public.direct_threads for select to authenticated using((select auth.uid()) in (member_low,member_high));
create policy threads_create on public.direct_threads for insert to authenticated with check((select auth.uid()) in (member_low,member_high) and turath_private.can_contact(case when member_low=(select auth.uid()) then member_high else member_low end) and exists(select 1 from public.community_profiles p where p.user_id=case when member_low=(select auth.uid()) then member_high else member_low end and p.directory_visible));

grant select on public.direct_messages to authenticated;
grant insert(thread_id,client_id,body) on public.direct_messages to authenticated;
create policy messages_read on public.direct_messages for select to authenticated using(exists(select 1 from public.direct_threads t where t.id=thread_id and (select auth.uid()) in (t.member_low,t.member_high)));
create policy messages_create on public.direct_messages for insert to authenticated with check(sender_id=(select auth.uid()) and exists(select 1 from public.direct_threads t where t.id=thread_id and (select auth.uid()) in (t.member_low,t.member_high) and turath_private.can_contact(case when t.member_low=(select auth.uid()) then t.member_high else t.member_low end)));

grant select on public.message_receipts to authenticated;
grant insert(message_id) on public.message_receipts to authenticated;
create policy receipts_read on public.message_receipts for select to authenticated using(exists(select 1 from public.direct_messages m where m.id=message_id));
create policy receipts_create on public.message_receipts for insert to authenticated with check(reader_id=(select auth.uid()) and exists(select 1 from public.direct_messages m where m.id=message_id and m.sender_id<>(select auth.uid())));

grant select on public.community_reports to authenticated;
grant insert(target_type,target_id,reason) on public.community_reports to authenticated;
create policy reports_read on public.community_reports for select to authenticated using(reporter_id=(select auth.uid()) or (select turath_private.is_staff()));
create policy reports_create on public.community_reports for insert to authenticated with check(reporter_id=(select auth.uid()) and ( (target_type='profile' and exists(select 1 from public.community_profiles p where p.user_id=target_id)) or (target_type='listing' and exists(select 1 from public.scholar_listings l where l.id=target_id)) or (target_type='message' and exists(select 1 from public.direct_messages m where m.id=target_id)) ));

create function turath_private.audit_review() returns trigger language plpgsql security definer set search_path='' as $$
declare v_old jsonb; v_new jsonb; v_id uuid;
begin
 if tg_op<>'INSERT' then v_old:=to_jsonb(old); end if;
 if tg_op<>'DELETE' then v_new:=to_jsonb(new); end if;
 v_id:=coalesce(v_new->>'user_id',v_new->>'listing_id',v_old->>'user_id',v_old->>'listing_id')::uuid;
 insert into turath_private.audit(actor,action,entity_id,before_value,after_value) values(auth.uid(),tg_table_name||':'||tg_op,v_id,v_old,v_new);
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function turath_private.audit_review() from public,anon,authenticated;
create trigger audit_scholar after insert or update or delete on public.scholar_reviews for each row execute function turath_private.audit_review();
create trigger audit_listing after insert or update or delete on public.listing_reviews for each row execute function turath_private.audit_review();
create trigger audit_staff after insert or update or delete on turath_private.staff_roles for each row execute function turath_private.audit_review();

create function turath_private.review_timestamp() returns trigger language plpgsql set search_path='' as $$ begin new.reviewed_at:=now(); return new; end $$;
revoke all on function turath_private.review_timestamp() from public,anon,authenticated;
create trigger scholar_review_time before update on public.scholar_reviews for each row execute function turath_private.review_timestamp();
create trigger listing_review_time before update on public.listing_reviews for each row execute function turath_private.review_timestamp();
