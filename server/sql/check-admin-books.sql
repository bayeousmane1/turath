-- Disposable users and synthetic non-religious fixtures only.
begin;
insert into auth.users(id,email_confirmed_at) select ('00000000-0000-4000-8000-00000000000'||x)::uuid,now() from generate_series(1,4) as x;
insert into turath_private.staff_roles(user_id,role) values
 ('00000000-0000-4000-8000-000000000001','admin'),
 ('00000000-0000-4000-8000-000000000002','super_admin'),
 ('00000000-0000-4000-8000-000000000003','moderator');
set local role authenticated;
do $checks$
declare item jsonb:='{"mode":"line","text":"Essai privé","meta":{"title":"Banc de test","lang":"fr","author":"Test","folder":"QA","source":"Fichier de test","rights":"Essai local","edition":"A"}}';
 source_id uuid;
begin
 if to_regprocedure('public.community_assign_fonds(uuid,uuid,integer)') is not null then raise exception 'Delegation';end if;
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
 if public.community_fonds_detail(source_id)::text like '%Essai privé%' then raise exception 'Withdrawal retained text';end if;
end $checks$;
reset role;
update auth.users set email_confirmed_at=null where id='00000000-0000-4000-8000-000000000002';
set local role authenticated;
do $noaccess$
begin
 if exists(select from public.community_fonds_queue()) then raise exception 'Email restriction missing';end if;
end $noaccess$;
reset role;
do $audit$
begin
 if (select count(*) from turath_private.audit where action like 'fonds.%')<>3 then raise exception 'Audit missing';end if;
 if exists(select from turath_private.audit where action like 'fonds.%' and after_value::text like '%Essai privé%') then raise exception 'Text in audit';end if;
end $audit$;
rollback;
