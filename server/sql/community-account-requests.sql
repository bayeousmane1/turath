-- Intake only. No account is disabled, elevated, exported or deleted here.
-- Does not require pilot admission, a visible profile, or a staff role to request.
create table public.account_removal_requests (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','reviewing'))
);
alter table public.account_removal_requests enable row level security;
revoke all on public.account_removal_requests from public, anon, authenticated;
grant select,insert(user_id),update(status),delete on public.account_removal_requests to authenticated;
create index removal_requests_queue on public.account_removal_requests(requested_at,user_id);
create policy removal_requests_read on public.account_removal_requests for select to authenticated using (
 ((select auth.uid())=user_id and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false))
 or (select turath_private.is_staff())
);
create policy removal_requests_self on public.account_removal_requests for insert to authenticated with check (
 (select auth.uid())=user_id and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false)
 and status='pending'
);
create policy removal_requests_cancel on public.account_removal_requests for delete to authenticated using (
 (select auth.uid())=user_id and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false)
 and status='pending'
);
create policy removal_requests_review on public.account_removal_requests for update to authenticated using (
 (select turath_private.is_staff()) and (select auth.uid())<>user_id and status='pending'
) with check (
 (select turath_private.is_staff()) and (select auth.uid())<>user_id and status='reviewing'
);
