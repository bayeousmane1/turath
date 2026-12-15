
create function public.list_favorite_listings(p_limit integer default 50,p_offset integer default 0)
 returns table(id uuid,owner_id uuid,title text,description text,category text,language text,mode text,created_at timestamptz,display_name text)
 language sql stable security invoker set search_path='' as $$
 select l.id,l.owner_id,l.title,l.description,l.category,l.language,l.mode,l.created_at,p.display_name
 from public.listing_favorites f join public.scholar_listings l on l.id=f.listing_id join public.community_directory p on p.user_id=l.owner_id
 where f.user_id=(select auth.uid()) and l.status='submitted' and p.verified and turath_private.listing_approved(l.id)
 order by f.created_at desc,l.id desc limit least(greatest(coalesce(p_limit,50),1),50) offset least(greatest(coalesce(p_offset,0),0),10000)
$$;
revoke all on function public.list_favorite_listings(integer,integer) from public,anon,authenticated;
grant execute on function public.list_favorite_listings(integer,integer) to authenticated;

create function turath_private.admin_members(p_query text,p_limit integer,p_offset integer)
 returns table(user_id uuid,display_name text,joined_at timestamptz,revoked_at timestamptz)
 language sql stable security definer set search_path='' as $$
 select m.user_id,p.display_name,m.joined_at,m.revoked_at
 from turath_private.community_members m left join public.community_profiles p on p.user_id=m.user_id
 where turath_private.is_staff() and (coalesce(btrim(p_query),'')='' or position(lower(left(p_query,100)) in lower(coalesce(p.display_name,'')))>0 or m.user_id::text=left(p_query,100))
 order by m.joined_at desc,m.user_id limit least(greatest(coalesce(p_limit,50),1),50) offset least(greatest(coalesce(p_offset,0),0),10000)
$$;
revoke all on function turath_private.admin_members(text,integer,integer) from public,anon,authenticated;
grant execute on function turath_private.admin_members(text,integer,integer) to authenticated;
create function public.community_admin_members(p_query text default '',p_limit integer default 50,p_offset integer default 0)
 returns table(user_id uuid,display_name text,joined_at timestamptz,revoked_at timestamptz)
 language sql stable security invoker set search_path='' as $$select * from turath_private.admin_members(p_query,p_limit,p_offset)$$;
revoke all on function public.community_admin_members(text,integer,integer) from public,anon,authenticated;
grant execute on function public.community_admin_members(text,integer,integer) to authenticated;

create function turath_private.admin_audit(p_limit integer,p_before bigint)
 returns table(id bigint,actor uuid,action text,entity_id uuid,created_at timestamptz)
 language sql stable security definer set search_path='' as $$
 select a.id,a.actor,a.action,a.entity_id,a.created_at from turath_private.audit a
 where turath_private.is_staff() and (p_before is null or a.id<p_before)
 order by a.id desc limit least(greatest(coalesce(p_limit,50),1),100)
$$;
revoke all on function turath_private.admin_audit(integer,bigint) from public,anon,authenticated;
grant execute on function turath_private.admin_audit(integer,bigint) to authenticated;
create function public.community_admin_audit(p_limit integer default 50,p_before bigint default null)
 returns table(id bigint,actor uuid,action text,entity_id uuid,created_at timestamptz)
 language sql stable security invoker set search_path='' as $$select * from turath_private.admin_audit(p_limit,p_before)$$;
revoke all on function public.community_admin_audit(integer,bigint) from public,anon,authenticated;
grant execute on function public.community_admin_audit(integer,bigint) to authenticated;

create function turath_private.admin_invites()
 returns table(id uuid,created_at timestamptz,expires_at timestamptz,claimed_at timestamptz,revoked_at timestamptz)
 language sql stable security definer set search_path='' as $$
 select i.id,i.created_at,i.expires_at,i.claimed_at,i.revoked_at from turath_private.community_invites i
 where turath_private.is_staff() and (i.created_by=auth.uid() or turath_private.my_staff_role()='super_admin')
 order by i.created_at desc limit 100
$$;
revoke all on function turath_private.admin_invites() from public,anon,authenticated;
grant execute on function turath_private.admin_invites() to authenticated;
create function public.community_admin_invites()
 returns table(id uuid,created_at timestamptz,expires_at timestamptz,claimed_at timestamptz,revoked_at timestamptz)
 language sql stable security invoker set search_path='' as $$select * from turath_private.admin_invites()$$;
revoke all on function public.community_admin_invites() from public,anon,authenticated;
grant execute on function public.community_admin_invites() to authenticated;
create function turath_private.revoke_invite(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not turath_private.is_staff() then raise exception 'Administrator MFA required' using errcode='42501';end if;
 update turath_private.community_invites i set revoked_at=now() where i.id=p_id and i.claimed_at is null and i.revoked_at is null and (i.created_by=auth.uid() or turath_private.my_staff_role()='super_admin');
 get diagnostics n=row_count;
 if n>0 then insert into turath_private.audit(actor,action,entity_id) values(auth.uid(),'community_invites:REVOKE',p_id);end if;
 return n=1;
end $$;
revoke all on function turath_private.revoke_invite(uuid) from public,anon,authenticated;
grant execute on function turath_private.revoke_invite(uuid) to authenticated;
create function public.community_revoke_invite(p_id uuid) returns boolean language sql volatile security invoker set search_path='' as $$select turath_private.revoke_invite(p_id)$$;
revoke all on function public.community_revoke_invite(uuid) from public,anon,authenticated;
grant execute on function public.community_revoke_invite(uuid) to authenticated;

-- Log issuance and redemption without copying invitation token hashes into audit.
create or replace function turath_private.issue_invite() returns text language plpgsql security definer set search_path='' as $$
declare token text; invite_id uuid;
begin
 if not turath_private.is_staff() then raise exception 'Administrator MFA required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('turath-invite:'||auth.uid()::text,0));
 if (select count(*) from turath_private.community_invites i where i.created_by=auth.uid() and i.claimed_at is null and i.revoked_at is null and i.expires_at>now())>=20 then raise exception 'Too many active invitations';end if;
 token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into turath_private.community_invites(token_hash,created_by) values(sha256(convert_to(token,'UTF8')),auth.uid()) returning id into invite_id;
 insert into turath_private.audit(actor,action,entity_id) values(auth.uid(),'community_invites:ISSUE',invite_id);
 return token;
end $$;
create function turath_private.audit_invite_claim() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.claimed_at is null and new.claimed_at is not null then
 insert into turath_private.audit(actor,action,entity_id) values(auth.uid(),'community_invites:CLAIM',new.id);
 end if;
 return new;
end $$;
revoke all on function turath_private.audit_invite_claim() from public,anon,authenticated;
create trigger audit_invite_claim after update on turath_private.community_invites for each row execute function turath_private.audit_invite_claim();
