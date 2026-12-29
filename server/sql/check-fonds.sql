-- Disposable users and synthetic non-religious fixtures only.
begin;
insert into auth.users(id) select ('00000000-0000-4000-8000-00000000000'||x)::uuid from generate_series(1,4) as x;
insert into turath_private.staff_roles(user_id,role) values
 ('00000000-0000-4000-8000-000000000001','admin'),
 ('00000000-0000-4000-8000-000000000002','super_admin'),
 ('00000000-0000-4000-8000-000000000003','moderator');
set local role authenticated;
do $checks$
declare item jsonb:='{"mode":"line","text":"Essai privé","meta":{"title":"Banc de test","lang":"fr","author":"Test","folder":"QA","source":"Fichier de test","rights":"Essai local","edition":"A"}}';
 source_id uuid;
begin
 if has_function_privilege('anon','public.community_submit_fonds(jsonb)','EXECUTE') then raise exception 'anonymous';end if;
 if has_table_privilege('authenticated','turath_private.editorial_inbox','SELECT') then raise exception 'table readable';end if;
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
 begin
   perform public.community_submit_fonds(jsonb_build_array(item));
   raise exception 'AAL1 accepted';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
 begin
   perform public.community_submit_fonds(jsonb_build_array(item,item||'{"status":"reviewed"}'::jsonb));
   raise exception 'Forged approval';
 exception when invalid_parameter_value then null;end;
 if exists(select from public.community_fonds_queue()) then raise exception 'Partial batch';end if;
 begin
   perform public.community_submit_fonds(jsonb_build_array(item #- '{meta,source}'));
   raise exception 'Missing provenance';
 exception when invalid_parameter_value then null;end;
 if public.community_submit_fonds(jsonb_build_array(item))<>1 then raise exception 'Submit failed';end if;
 select id into strict source_id from public.community_fonds_queue('banc',0);
 begin
   perform public.community_submit_fonds(jsonb_build_array(item));
   raise exception 'Duplicate';
 exception when unique_violation then null;end;
 begin
   perform public.community_decide_fonds(source_id,1,'reviewed','QA');
   raise exception 'Self approval';
 exception when insufficient_privilege then null;end;
 for i in 3..4 loop
   perform set_config('request.jwt.claims',format('{"sub":"00000000-0000-4000-8000-00000000000%s","role":"authenticated","aal":"aal2"}',i),true);
   if exists(select from public.community_fonds_queue()) or public.community_fonds_detail(source_id) is not null then raise exception 'Read by non-admin';end if;
   begin
     perform public.community_decide_fonds(source_id,1,'reviewed','QA');
     raise exception 'Unprivileged review';
   exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
 if (public.community_fonds_detail(source_id)->'item') is distinct from item then raise exception 'Roundtrip mismatch';end if;
 if public.community_decide_fonds(source_id,1,'reviewed','QA')<>2 then raise exception 'Review failed';end if;
 begin
   perform public.community_decide_fonds(source_id,1,'withdrawn','QA');
   raise exception 'Stale write';
 exception when serialization_failure or check_violation then null;end;
 perform public.community_decide_fonds(source_id,2,'withdrawn','QA');
 if public.community_fonds_detail(source_id)->>'state'<>'withdrawn' then raise exception 'Withdrawal failed';end if;
end $checks$;
reset role;
do $audit$
begin
 if (select count(*) from turath_private.audit where action like 'fonds.%')<>3 then raise exception 'Audit missing';end if;
 if exists(select from turath_private.audit where action like 'fonds.%' and after_value::text like '%Essai privé%') then raise exception 'Text in audit';end if;
end $audit$;
rollback;
-- Separate transaction. All names, users and records below are synthetic.
begin;
insert into auth.users(id) select ('10000000-0000-4000-8000-00000000000'||x)::uuid from generate_series(1,5) as x;
insert into turath_private.staff_roles(user_id,role) values
 ('10000000-0000-4000-8000-000000000001','admin'),
 ('10000000-0000-4000-8000-000000000002','super_admin');
insert into turath_private.community_members(user_id,joined_at) values
 ('10000000-0000-4000-8000-000000000003',now()-interval '10 days'),
 ('10000000-0000-4000-8000-000000000004',now()-interval '10 days');
set local role authenticated;
do $checks$
declare item jsonb:='{"mode":"line","text":"Essai privé","meta":{"title":"First","lang":"fr","author":"Test","folder":"QA","source":"Fichier de test","rights":"Private proof","notes":"Private note","edition":"A"}}';
 source_id uuid; second_id uuid; other_id uuid; mandate uuid; ref jsonb;
 reviewer uuid:='10000000-0000-4000-8000-000000000003';
 supervisor text:='{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
 delegate text:='{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
begin
 if has_table_privilege('authenticated','turath_private.fonds_grants','select') or
    has_table_privilege('authenticated','turath_private.fonds_grant_items','select') or
    has_function_privilege('anon','public.community_assign_fonds(uuid,uuid,integer)','execute') or
    has_function_privilege('authenticated','turath_private.match_mandate(turath_private.editorial_inbox,boolean)','execute')
 then raise exception 'Direct access';end if;
 perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
 perform public.community_submit_fonds(jsonb_build_array(item,
   jsonb_set(item,'{meta,title}','"Second"'),
   jsonb_set(item,'{meta,lang}','"ar"'),
   jsonb_set(item,'{meta,folder}','"Different"'),
   jsonb_set(item,'{meta,author}','"Another"')));
 select id into strict source_id from public.community_fonds_queue() where title='First' and author='Test' and folder='QA' and public.community_fonds_detail(id)#>>'{item,meta,lang}'='fr';
 select id into strict second_id from public.community_fonds_queue() where title='Second';
 select id into strict other_id from public.community_fonds_queue() where author='Another';
 begin
   perform public.community_assign_fonds(reviewer,source_id,7);
   raise exception 'Admin delegation without supervision';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',supervisor,true);
 begin
   perform public.community_assign_fonds(reviewer,source_id,31);
   raise exception 'Duration';
 exception when invalid_parameter_value then null;end;
 begin
   perform public.community_assign_fonds('10000000-0000-4000-8000-000000000005',source_id,2);
   raise exception 'Non-member assigned';
 exception when insufficient_privilege then null;end;
 mandate:=public.community_assign_fonds(reviewer,source_id,7);
 if (select count(*) from public.community_list_fonds_grants())<>1 then raise exception 'No supervisor list';end if;
 begin
   perform public.community_assign_fonds(reviewer,second_id,3);
   raise exception 'Duplicate scope';
 exception when unique_violation then null;end;
 perform public.community_submit_fonds(jsonb_build_array(jsonb_set(item,'{meta,title}','"Later"')));
 perform set_config('request.jwt.claims',replace(delegate,'aal2','aal1'),true);
 if exists(select from public.community_fonds_queue()) or public.community_fonds_detail(source_id) is not null then raise exception 'Missing MFA';end if;
 perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2","user_metadata":{"role":"super_admin"}}',true);
 if exists(select from public.community_fonds_queue()) then raise exception 'Wrong reviewer';end if;
 perform set_config('request.jwt.claims',delegate,true);
 if exists(select from public.community_list_fonds_grants()) or turath_private.is_staff() then raise exception 'Role escalation';end if;
 if (select count(*) from public.community_fonds_queue())<>2 or public.community_fonds_detail(other_id) is not null then raise exception 'Scope boundary';end if;
 ref:=public.community_fonds_detail(source_id);
 if ref#>>'{item,text}' is distinct from 'Essai privé' or (ref#>'{item,meta}') ?| array['notes','rights'] then raise exception 'Detail disclosure';end if;
 begin
   perform public.community_decide_fonds(other_id,1,'reviewed','Test');
   raise exception 'Outside assignment';
 exception when insufficient_privilege then null;end;
 begin
   perform public.community_decide_fonds(source_id,1,'withdrawn','Test');
   raise exception 'Reviewer withdrawal';
 exception when insufficient_privilege then null;end;
 begin
   perform public.community_submit_fonds(jsonb_build_array(item));
   raise exception 'Reviewer submission';
 exception when insufficient_privilege then null;end;
 begin
   perform public.community_release_fonds(mandate);
   raise exception 'Reviewer revocation';
 exception when insufficient_privilege then null;end;
 if public.community_decide_fonds(second_id,1,'changes','Please check')<>2 then raise exception 'Review failed';end if;
 if (select count(*) from public.community_fonds_queue())<>1 or public.community_fonds_detail(second_id) is not null then raise exception 'Closed file visible';end if;
 perform set_config('request.jwt.claims',supervisor,true);
 if not public.community_release_fonds(mandate) or public.community_release_fonds(mandate) then raise exception 'Revocation is not idempotent';end if;
 perform set_config('request.jwt.claims',delegate,true);
 if exists(select from public.community_fonds_queue()) or public.community_fonds_detail(source_id) is not null then raise exception 'Revoked assignment';end if;
 perform set_config('request.jwt.claims',supervisor,true);
 perform public.community_assign_fonds(reviewer,source_id,1);
end $checks$;
reset role;
do $audit$
begin
 if (select count(*) from turath_private.audit where action='review.assigned')<>2 or
   (select count(*) from turath_private.audit where action='review.revoked')<>1 or
   (select count(*) from turath_private.audit where action='fonds.changes' and after_value?'grant_id')<>1
 then raise exception 'Missing review audit';end if;
 if exists(select from turath_private.audit where coalesce(after_value::text,'') like '%Private proof%') then raise exception 'Proof in audit';end if;
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname like 'community_%fonds%' and p.prosecdef)
 then raise exception 'Public definer found';end if;
end $audit$;
update turath_private.community_members set revoked_at=now() where user_id='10000000-0000-4000-8000-000000000003';
set local role authenticated;
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
do $checks$ begin
 if exists(select from public.community_fonds_queue()) then raise exception 'Membership ended';end if;
end $checks$;
reset role;
update turath_private.community_members set revoked_at=null;
update turath_private.fonds_grants set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where revoked_at is null;
set local role authenticated;
do $checks$ begin
 if exists(select from public.community_fonds_queue()) then raise exception 'Expired assignment';end if;
end $checks$;
rollback;
