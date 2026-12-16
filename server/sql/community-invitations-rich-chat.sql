
-- Invitation-only pilot; ordinary Auth signup alone never grants community access.
create table turath_private.community_members(
 user_id uuid primary key references auth.users(id) on delete cascade,
 invited_by uuid references auth.users(id) on delete set null,
 joined_at timestamptz not null default now(),
 revoked_at timestamptz
);
create table turath_private.community_invites(
 id uuid primary key default gen_random_uuid(),
 token_hash bytea not null unique,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '7 days'),
 claimed_by uuid references auth.users(id) on delete set null,
 claimed_at timestamptz,
 revoked_at timestamptz
);
alter table turath_private.community_members enable row level security;
alter table turath_private.community_invites enable row level security;
revoke all on turath_private.community_members,turath_private.community_invites from public,anon,authenticated;
create index community_invites_creator on turath_private.community_invites(created_by,expires_at);
create function turath_private.member_active(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and
 (exists(select 1 from turath_private.staff_roles s where s.user_id=p_user)
  or exists(select 1 from turath_private.community_members m where m.user_id=p_user and m.revoked_at is null))
$$;
revoke all on function turath_private.member_active(uuid) from public,anon,authenticated;
grant execute on function turath_private.member_active(uuid) to authenticated;
create function turath_private.is_member() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 and turath_private.member_active(auth.uid())
$$;
revoke all on function turath_private.is_member() from public,anon,authenticated;
grant execute on function turath_private.is_member() to authenticated;
create function turath_private.issue_invite() returns text language plpgsql security definer set search_path='' as $$
declare token text;
begin
 if not turath_private.is_staff() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('turath-invite:'||auth.uid()::text,0));
 if (select count(*) from turath_private.community_invites i where i.created_by=auth.uid() and i.claimed_at is null and i.revoked_at is null and i.expires_at>now())>=20 then raise exception 'Too many active invitations'; end if;
 token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into turath_private.community_invites(token_hash,created_by) values(sha256(convert_to(token,'UTF8')),auth.uid());
 return token;
end $$;
revoke all on function turath_private.issue_invite() from public,anon,authenticated;
grant execute on function turath_private.issue_invite() to authenticated;
create function public.community_create_invite() returns text language sql volatile security invoker set search_path='' as $$ select turath_private.issue_invite() $$;
revoke all on function public.community_create_invite() from public,anon,authenticated;
grant execute on function public.community_create_invite() to authenticated;
create function turath_private.redeem_invite(p_code text) returns boolean language plpgsql security definer set search_path='' as $$
declare inv turath_private.community_invites%rowtype;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Sign in required' using errcode='42501'; end if;
 if not exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null) then raise exception 'Verified email required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('turath-member:'||auth.uid()::text,0));
 if turath_private.is_member() then return true; end if;
 if exists(select 1 from turath_private.community_members m where m.user_id=auth.uid()) then return false; end if;
 if p_code is null or p_code !~ '^[0-9a-f]{64}$' then return false; end if;
 select * into inv from turath_private.community_invites i where i.token_hash=sha256(convert_to(p_code,'UTF8')) and i.claimed_at is null and i.revoked_at is null and i.expires_at>now() for update;
 if not found then return false; end if;
 insert into turath_private.community_members(user_id,invited_by) values(auth.uid(),inv.created_by);
 update turath_private.community_invites set claimed_at=now(),claimed_by=auth.uid() where id=inv.id;
 return true;
end $$;
revoke all on function turath_private.redeem_invite(text) from public,anon,authenticated;
grant execute on function turath_private.redeem_invite(text) to authenticated;
create function public.community_redeem_invite(p_code text) returns boolean language sql volatile security invoker set search_path='' as $$ select turath_private.redeem_invite(p_code) $$;
revoke all on function public.community_redeem_invite(text) from public,anon,authenticated;
grant execute on function public.community_redeem_invite(text) to authenticated;
create function turath_private.set_member_revoked(p_user uuid,p_revoke boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare prior jsonb; after_row jsonb;
begin
 if not turath_private.is_staff() or p_user=auth.uid() or p_revoke is null then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 if exists(select 1 from turath_private.staff_roles where user_id=p_user) then raise exception 'Staff managed separately' using errcode='42501'; end if;
 select to_jsonb(m) into prior from turath_private.community_members m where user_id=p_user for update;
 if not found then return false; end if;
 update turath_private.community_members m set revoked_at=case when p_revoke then now() else null end where user_id=p_user returning to_jsonb(m) into after_row;
 insert into turath_private.audit(actor,action,entity_id,before_value,after_value) values(auth.uid(),'community_members:UPDATE',p_user,prior,after_row);
 return true;
end $$;
revoke all on function turath_private.set_member_revoked(uuid,boolean) from public,anon,authenticated;
grant execute on function turath_private.set_member_revoked(uuid,boolean) to authenticated;
create function public.community_set_member_revoked(p_user uuid,p_revoke boolean) returns boolean language sql volatile security invoker set search_path='' as $$ select turath_private.set_member_revoked(p_user,p_revoke) $$;
revoke all on function public.community_set_member_revoked(uuid,boolean) from public,anon,authenticated;
grant execute on function public.community_set_member_revoked(uuid,boolean) to authenticated;
create or replace function public.community_access() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('role',coalesce(turath_private.my_staff_role(),'user'),'aal',coalesce(auth.jwt()->>'aal','aal1'),'member',turath_private.is_member(),'can_review',turath_private.is_staff(),'can_moderate',turath_private.can_moderate(),'verified',turath_private.is_member() and turath_private.is_verified(auth.uid()))
$$;
create policy membership_required on public.community_profiles as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.scholar_applications as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.scholar_reviews as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.scholar_listings as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.listing_reviews as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.community_blocks as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.direct_threads as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.direct_messages as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.message_receipts as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.community_reports as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy membership_required on public.report_reviews as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
drop policy profiles_read on public.community_profiles;
create policy profiles_read on public.community_profiles for select to authenticated using ((directory_visible and turath_private.member_active(user_id)) or user_id=(select auth.uid()) or (select turath_private.is_staff()));
create or replace function turath_private.can_contact(p_other uuid) returns boolean language sql stable security definer set search_path='' as $$
 select turath_private.is_member() and p_other<>auth.uid() and turath_private.member_active(p_other)
 and not exists(select 1 from public.community_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=p_other) or (b.blocker_id=p_other and b.blocked_id=auth.uid()))
$$;

-- Replies and bibliographic references are part of the message, immutable after sending.
alter table public.direct_messages add column reference text not null default '' check(char_length(reference)<=1500);
alter table public.direct_messages add column reply_to uuid;
alter table public.direct_messages add constraint direct_messages_thread_id_id_unique unique(thread_id,id);
alter table public.direct_messages add constraint reply_same_thread foreign key(thread_id,reply_to) references public.direct_messages(thread_id,id) on delete set null(reply_to);
alter table public.direct_messages add constraint reply_not_self check(reply_to is null or reply_to<>id);
grant insert(reference,reply_to) on public.direct_messages to authenticated;
create index messages_reply on public.direct_messages(thread_id,reply_to) where reply_to is not null;
create index messages_fts on public.direct_messages using gin(to_tsvector('simple'::regconfig,body||' '||reference));

create table public.thread_preferences(
 user_id uuid not null default auth.uid() references public.community_profiles(user_id) on delete cascade,
 thread_id uuid not null references public.direct_threads(id) on delete cascade,
 archived boolean not null default false,
 muted boolean not null default false,
 primary key(user_id,thread_id)
);
create index thread_preferences_thread on public.thread_preferences(thread_id);
alter table public.thread_preferences enable row level security;
revoke all on public.thread_preferences from public,anon,authenticated;
grant select on public.thread_preferences to authenticated;
grant insert(thread_id,archived,muted),update(archived,muted) on public.thread_preferences to authenticated;
create policy prefs_member on public.thread_preferences as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy prefs_read on public.thread_preferences for select to authenticated using(user_id=(select auth.uid()) and exists(select 1 from public.direct_threads t where t.id=thread_id));
create policy prefs_insert on public.thread_preferences for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.direct_threads t where t.id=thread_id));
create policy prefs_update on public.thread_preferences for update to authenticated using(user_id=(select auth.uid()) and exists(select 1 from public.direct_threads t where t.id=thread_id)) with check(user_id=(select auth.uid()) and exists(select 1 from public.direct_threads t where t.id=thread_id));
create table public.listing_favorites(
 user_id uuid not null default auth.uid() references public.community_profiles(user_id) on delete cascade,
 listing_id uuid not null references public.scholar_listings(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,listing_id)
);
create index favorites_listing on public.listing_favorites(listing_id);
alter table public.listing_favorites enable row level security;
revoke all on public.listing_favorites from public,anon,authenticated;
grant select,delete on public.listing_favorites to authenticated;
grant insert(listing_id) on public.listing_favorites to authenticated;
create policy favorites_member on public.listing_favorites as restrictive for all to authenticated using((select turath_private.is_member())) with check((select turath_private.is_member()));
create policy favorites_read on public.listing_favorites for select to authenticated using(user_id=(select auth.uid()));
create policy favorites_insert on public.listing_favorites for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.scholar_listings l where l.id=listing_id and l.status='submitted' and turath_private.listing_approved(l.id)));
create policy favorites_delete on public.listing_favorites for delete to authenticated using(user_id=(select auth.uid()));

create function turath_private.thread_peer_name(p_thread uuid) returns text language sql stable security definer set search_path='' as $$
 select p.display_name from public.direct_threads t join public.community_profiles p on p.user_id=case when t.member_low=auth.uid() then t.member_high else t.member_low end
 where turath_private.is_member() and t.id=p_thread and auth.uid() in (t.member_low,t.member_high)
$$;
revoke all on function turath_private.thread_peer_name(uuid) from public,anon,authenticated;
grant execute on function turath_private.thread_peer_name(uuid) to authenticated;
create function public.list_my_threads(p_archived boolean default false,p_limit integer default 50,p_offset integer default 0)
 returns table(id uuid,member_low uuid,member_high uuid,peer_name text,last_message text,last_at timestamptz,unread bigint,archived boolean,muted boolean)
 language sql stable security invoker set search_path='' as $$
 select t.id,t.member_low,t.member_high,turath_private.thread_peer_name(t.id),left(m.body,160),coalesce(m.created_at,t.created_at),
 (select count(*) from public.direct_messages dm where dm.thread_id=t.id and dm.sender_id<>(select auth.uid()) and not exists(select 1 from public.message_receipts mr where mr.message_id=dm.id and mr.reader_id=(select auth.uid()))),
 coalesce(pr.archived,false),coalesce(pr.muted,false)
 from public.direct_threads t
 left join public.thread_preferences pr on pr.thread_id=t.id and pr.user_id=(select auth.uid())
 left join lateral(select dm.body,dm.created_at from public.direct_messages dm where dm.thread_id=t.id order by dm.created_at desc,dm.id desc limit 1)m on true
 where coalesce(pr.archived,false)=coalesce(p_archived,false)
 order by coalesce(m.created_at,t.created_at) desc,t.id desc
 limit least(greatest(coalesce(p_limit,50),1),50) offset least(greatest(coalesce(p_offset,0),0),10000)
$$;
revoke all on function public.list_my_threads(boolean,integer,integer) from public,anon,authenticated;
grant execute on function public.list_my_threads(boolean,integer,integer) to authenticated;
create function public.list_thread_messages(p_thread uuid,p_before timestamptz default null,p_before_id uuid default null,p_limit integer default 50)
 returns setof public.direct_messages language sql stable security invoker set search_path='' as $$
 select m.* from public.direct_messages m where m.thread_id=p_thread and
 (p_before is null or (m.created_at,m.id)<(p_before,coalesce(p_before_id,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
 order by m.created_at desc,m.id desc limit least(greatest(coalesce(p_limit,50),1),50)
$$;
revoke all on function public.list_thread_messages(uuid,timestamptz,uuid,integer) from public,anon,authenticated;
grant execute on function public.list_thread_messages(uuid,timestamptz,uuid,integer) to authenticated;
create function public.search_thread_messages(p_thread uuid,p_query text,p_limit integer default 50)
 returns setof public.direct_messages language sql stable security invoker set search_path='' as $$
 select m.* from public.direct_messages m where m.thread_id=p_thread and char_length(btrim(coalesce(p_query,'')))>0
 and to_tsvector('simple'::regconfig,m.body||' '||m.reference) @@ websearch_to_tsquery('simple'::regconfig,left(p_query,200))
 order by m.created_at desc,m.id desc limit least(greatest(coalesce(p_limit,50),1),50)
$$;
revoke all on function public.search_thread_messages(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.search_thread_messages(uuid,text,integer) to authenticated;
create function public.mark_thread_read(p_thread uuid,p_through uuid) returns integer language plpgsql volatile security invoker set search_path='' as $$
declare cutoff timestamptz; n integer;
begin
 select m.created_at into cutoff from public.direct_messages m where m.thread_id=p_thread and m.id=p_through;
 if not found then return 0; end if;
 insert into public.message_receipts(message_id) select m.id from public.direct_messages m
 where m.thread_id=p_thread and m.sender_id<>(select auth.uid()) and (m.created_at,m.id)<=(cutoff,p_through)
 on conflict(message_id,reader_id) do nothing;
 get diagnostics n=row_count; return n;
end $$;
revoke all on function public.mark_thread_read(uuid,uuid) from public,anon,authenticated;
grant execute on function public.mark_thread_read(uuid,uuid) to authenticated;

-- Only the message expressly reported is copied to the moderation case.
create table public.report_evidence(
 report_id uuid primary key references public.community_reports(id) on delete cascade,
 message_id uuid not null,
 sender_id uuid not null,
 body text not null,
 reference text not null,
 sent_at timestamptz not null
);
alter table public.report_evidence enable row level security;
revoke all on public.report_evidence from public,anon,authenticated;
grant select on public.report_evidence to authenticated;
create policy evidence_read on public.report_evidence for select to authenticated using((select turath_private.is_member()) and ((select turath_private.can_moderate()) or exists(select 1 from public.community_reports r where r.id=report_id and r.reporter_id=(select auth.uid()))));
create function turath_private.capture_report_evidence() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.target_type='message' then
 if auth.uid() is null or new.reporter_id<>auth.uid() or not turath_private.is_member() then raise exception 'Invalid reporter' using errcode='42501'; end if;
 insert into public.report_evidence(report_id,message_id,sender_id,body,reference,sent_at)
 select new.id,m.id,m.sender_id,m.body,m.reference,m.created_at from public.direct_messages m join public.direct_threads t on t.id=m.thread_id
 where m.id=new.target_id and auth.uid() in(t.member_low,t.member_high);
 if not found then raise exception 'Message not accessible' using errcode='42501'; end if;
 end if;
 return new;
end $$;
revoke all on function turath_private.capture_report_evidence() from public,anon,authenticated;
create trigger capture_report_evidence after insert on public.community_reports for each row execute function turath_private.capture_report_evidence();
