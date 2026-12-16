-- Run inside a rolled-back test fixture with no production users or requests.
-- The session starts with the account_removal_requests table empty.
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","is_anonymous":false}';
do $checks$
begin
  if has_table_privilege('anon','public.account_removal_requests','select') then
    raise exception 'anonymous select grant';
  end if;
  if has_column_privilege('authenticated','public.account_removal_requests','requested_at','INSERT') then
    raise exception 'client-chosen timestamp';
  end if;
  begin
    insert into public.account_removal_requests(user_id) values ('00000000-0000-4000-8000-000000000002');
    raise exception 'cross-account insert';
  exception when insufficient_privilege then null;
  end;
  insert into public.account_removal_requests(user_id) values (auth.uid());
  if (select count(*) from public.account_removal_requests)<>1 then raise exception 'own request not visible';end if;
  update public.account_removal_requests set status='reviewing' where user_id=auth.uid();
  if found then raise exception 'self-review';end if;
  delete from public.account_removal_requests where user_id=auth.uid();
  if not found then raise exception 'cannot withdraw own pending request';end if;
  insert into public.account_removal_requests(user_id) values (auth.uid());
end
$checks$;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1","is_anonymous":false}';
do $checks$
begin
  if exists(select from public.account_removal_requests) then raise exception 'foreign request visible'; end if;
  delete from public.account_removal_requests;
  if found then raise exception 'foreign cancellation';end if;
end
$checks$;
reset role;
select 'owner intake and withdrawal, cross-account isolation and grants passed' as checks;
