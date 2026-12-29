begin;
insert into auth.users(id,email_confirmed_at)
select ('11111111-1234-4111-8111-00000000000'||i)::uuid,case when i<>4 then now() end from generate_series(1,5)i;
insert into turath_private.staff_roles(user_id,role) values('11111111-1234-4111-8111-000000000003','admin');
insert into turath_private.community_members(user_id,revoked_at) values ('11111111-1234-4111-8111-000000000005',now());
do $$begin
 if has_function_privilege('anon','public.community_market(text,jsonb)','execute') or
 has_table_privilege('authenticated','turath_private.market_media','select') then raise exception 'incorrect grants'; end if;
end$$;
set local role authenticated;
do $$
declare u1 uuid:='11111111-1234-4111-8111-000000000001';u2 uuid:='11111111-1234-4111-8111-000000000002';
 a jsonb:=jsonb_build_object('role','authenticated','sub',u1,'aal','aal1');
 b jsonb:=a||jsonb_build_object('sub',u2);
 c jsonb:=a||'{"sub":"11111111-1234-4111-8111-000000000003"}';
 payload jsonb:='{"title":"Livre","body":"Texte privé","stock":1,"net":5000,"rights":true,"media":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="]}';
 rec jsonb; oid jsonb; v integer;
begin
 for v in 4..5 loop
   perform set_config('request.jwt.claims',(a||jsonb_build_object('sub','11111111-1234-4111-8111-00000000000'||v))::text,true);
   begin perform public.community_market('join');raise exception 'unconfirmed or suspended';exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claims',a::text,true);
 perform public.community_market('join');
 insert into public.community_profiles(user_id,display_name,directory_visible) values(u1,'Auteur',true);
 begin perform public.community_market('post',payload||'{"media":["https://invalid.invalid/xx"]}');raise exception 'bad';exception when others then if sqlerrm<>'unsupported media' then raise; end if;end;
if has_function_privilege('anon','public.community_forum(text,jsonb)','execute') or
   has_table_privilege('authenticated','turath_private.forum_answers','select') then raise exception 'grant';end if;
 rec:=public.community_forum('post',payload||'{"net":0,"kind":"question","topic":"Culture","total":0}');
 if rec->>'state'<>'published' then raise exception 'missing post';end if;
 if jsonb_array_length(public.community_forum('feed','{"mode":"unanswered"}'))<>1 then raise exception 'question';end if;
 perform set_config('request.jwt.claims',b::text,true);
 perform public.community_market('join');
 insert into public.community_profiles(user_id,display_name,directory_visible) values(u2,'Lecteur',true);
 if jsonb_array_length(public.community_forum('feed','{"query":"culture","sort":"popular"}'))<>1 then raise exception 'topic';end if;
 perform public.community_forum('follow',jsonb_build_object('author',u1,'on',true));
 if jsonb_array_length(public.community_forum('feed','{"mode":"following"}'))<>1 then raise exception 'follow';end if;
 rec:=rec||public.community_forum('answer',rec||'{"body":"Un ouvrage","citation":"p. 10"}');
 begin perform public.community_forum('vote',rec||'{"on":true}');raise exception 'self-vote';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',a::text,true);
 perform public.community_forum('vote',rec||'{"on":true}');
 perform public.community_forum('choose',rec||'{"on":true}');
 if public.community_forum('answers',rec)->0->>'votes' is distinct from '1' or public.community_forum('feed','{"mode":"activity"}')->0->>'accepted' is distinct from 'true'
 or public.community_forum('feed','{"mode":"unanswered"}')<>'[]' then raise exception 'invalid answer state';end if;
 perform public.community_forum('report',rec||'{"reason":"Spam"}');
 insert into public.community_blocks(blocked_id) values(u2);
 if public.community_forum('answers',rec)<>'[]' then raise exception 'block leak';end if;
 perform set_config('request.jwt.claims',b::text,true);
 if public.community_forum('feed')<>'[]' then raise exception 'blocked posts';end if;
 begin perform public.community_forum('answer',rec||'{"body":"blocked"}');raise exception 'block';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',a::text,true);
 delete from public.community_blocks where blocker_id=u1;
 perform set_config('request.jwt.claims',c::text,true);
 begin perform public.community_forum('configure','{"policy":"instant","basis_points":500}');raise exception 'MFA';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',(c||'{"aal":"aal2"}')::text,true);
 if jsonb_array_length(public.community_forum('flags'))<>1 then raise exception 'report';end if;
 perform public.community_forum('hide',rec);
 perform public.community_forum('configure','{"policy":"instant","basis_points":500}');
 perform set_config('request.jwt.claims',a::text,true);
 if public.community_forum('answers',rec)<>'[]' then raise exception 'answer not hidden';end if;
 begin perform public.community_forum('post',payload||'{"kind":"book","total":5000}');raise exception 'wrong price';exception when serialization_failure or check_violation then null;end;
 rec:=public.community_forum('post',payload||'{"kind":"book","total":5250}');
 if public.community_forum('feed','{"mode":"books","sort":"price"}')->0->>'total' is distinct from '5250' then raise exception 'wrong total';end if;
 perform public.community_market('withdraw',rec);
 begin perform public.community_forum('release',rec||'{"total":5250}');raise exception 'withdrawn';exception when insufficient_privilege then null;end;
 rec:=public.community_market('post',payload);
 perform set_config('request.jwt.claims',b::text,true);
 begin perform public.community_forum('release',rec||'{"total":5250}');raise exception 'unowned';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',a::text,true);
 perform public.community_forum('release',rec||'{"total":5250}');
 perform set_config('request.jwt.claims',(c||'{"aal":"aal2"}')::text,true);
 perform public.community_forum('configure','{"policy":"notes","basis_points":0}');
 perform set_config('request.jwt.claims',b::text,true);
 rec:=public.community_forum('post',payload||'{"kind":"book","total":5000}');
 if rec->>'state' is distinct from 'pending' then raise exception 'no moderation';end if;
 begin perform public.community_forum('release',rec||'{"total":5000}');raise exception 'review bypass';exception when insufficient_privilege then null;end;
end $$;
rollback;
