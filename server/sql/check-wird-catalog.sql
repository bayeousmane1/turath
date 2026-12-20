-- Synthetic check of community-wird-catalog.sql. Rolled back: nothing persists.
begin;
insert into auth.users(id,email_confirmed_at) values('71111111-1234-4111-8111-000000000001',now()),('71111111-1234-4111-8111-000000000002',now());
insert into turath_private.staff_roles(user_id,role) values('71111111-1234-4111-8111-000000000001','admin');
set local role authenticated;
-- An administrator without the second factor cannot publish.
select set_config('request.jwt.claims','{"sub":"71111111-1234-4111-8111-000000000001","role":"authenticated","aal":"aal1"}',true);
do $$begin perform public.community_wirds('save','{"voie":"Essai","title":"A","pack":{"schema":"turath-wird-1","entries":[{"title":"x"}]}}');raise exception 'aal1 saved';exception when insufficient_privilege then null;end$$;
select set_config('request.jwt.claims','{"sub":"71111111-1234-4111-8111-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$
declare a jsonb; b jsonb;
begin
 a:=public.community_wirds('save','{"voie":"Voie B","title":"Second","position":2,"pack":{"schema":"turath-wird-1","entries":[{"title":"x"}],"checksum":"0"}}');
 b:=public.community_wirds('save','{"voie":"Voie B","title":"Premier","position":1,"pack":{"schema":"turath-wird-1","entries":[{"title":"y"},{"title":"z"}],"checksum":"0"}}');
 perform public.community_wirds('save','{"voie":"Voie A","title":"Brouillon","published":false,"pack":{"schema":"turath-wird-1","entries":[{"title":"w"}],"checksum":"0"}}');
 if jsonb_array_length(public.community_wirds('list'))<>3 then raise exception 'staff list';end if;
 begin perform public.community_wirds('save','{"voie":"V","title":"T","pack":{"schema":"autre","entries":[]}}');raise exception 'bad pack';exception when check_violation then null;end;
 perform public.community_wirds('save',jsonb_build_object('id',a->>'id','voie','Voie B','title','Second revu','position',2));
 perform set_config('wird.a',a->>'id',true);perform set_config('wird.b',b->>'id',true);
end$$;
-- A reader without account sees only published wirds, in order, and can fetch them.
reset role;set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$
declare l jsonb:=public.community_wirds('list'); g jsonb;
begin
 if jsonb_array_length(l)<>2 or l->0->>'title'<>'Premier' or l->1->>'title'<>'Second revu' or (l->0->>'versions')::int<>2 then raise exception 'public list %',l;end if;
 if l::text like '%Brouillon%' then raise exception 'draft visible';end if;
 g:=public.community_wirds('get',jsonb_build_object('ids',jsonb_build_array(current_setting('wird.a'),current_setting('wird.b'))));
 if jsonb_array_length(g)<>2 or g->0->'pack'->>'schema'<>'turath-wird-1' then raise exception 'get %',g;end if;
 begin perform public.community_wirds('remove',jsonb_build_object('id',current_setting('wird.a')));raise exception 'anon removed';exception when insufficient_privilege then null;end;
end$$;
reset role;set local role authenticated;
select set_config('request.jwt.claims','{"sub":"71111111-1234-4111-8111-000000000002","role":"authenticated","aal":"aal2"}',true);
do $$begin perform public.community_wirds('publish',jsonb_build_object('id',current_setting('wird.a'),'published',false));raise exception 'member published';exception when insufficient_privilege then null;end$$;
select set_config('request.jwt.claims','{"sub":"71111111-1234-4111-8111-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$begin
 perform public.community_wirds('publish',jsonb_build_object('id',current_setting('wird.a'),'published',false));
 perform public.community_wirds('remove',jsonb_build_object('id',current_setting('wird.b')));
end$$;
reset role;
do $$begin
 if (select count(*) from turath_private.wird_catalog where published)<>0 then raise exception 'state';end if;
 if (select count(*) from turath_private.audit where action like 'wird_catalog:%')<6 then raise exception 'audit';end if;
end$$;
rollback;
select 'PASS community-wird-catalog' as result;
