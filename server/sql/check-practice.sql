begin;
insert into auth.users(id,email_confirmed_at) select ('21111111-1234-4111-8111-00000000000'||i)::uuid,now() from generate_series(1,2)i;
do $$begin
 if has_function_privilege('anon','public.community_personal(text,jsonb)','execute') or
   has_table_privilege('authenticated','turath_private.wird_state','select') then raise exception 'grant';end if;
end$$;
set local role authenticated;
do $$
declare u1 uuid:='21111111-1234-4111-8111-000000000001';u2 uuid:='21111111-1234-4111-8111-000000000002';
 a jsonb:=jsonb_build_object('role','authenticated','sub',u1,'aal','aal1'); b jsonb:=a||jsonb_build_object('sub',u2);
 post jsonb; change jsonb; v jsonb;
 snap jsonb:='{"selected":"lazim","profile":{"lazim":[{"since":"2026-04-04","mode":"pair"}]},"entries":{"lazim:2026-04-04:pm":{"at":0,"counts":[1,0],"seen":[0],"changed":42,"done":0}}}';
begin
 perform set_config('request.jwt.claims',a::text,true);perform public.community_market('join');
 insert into public.community_profiles(user_id,display_name,directory_visible) values(u1,'Auteur',true);
 post:=public.community_forum('post','{"title":"Guide","body":"Texte sans média","topic":"Culture","net":0,"stock":0,"rights":true,"kind":"question","total":0,"media":[]}');
 if public.community_guest()<>'[]'::jsonb then raise exception 'not opted in';end if;
 change:=jsonb_build_object('id',post->>'id','open',true);
 perform public.community_personal('visibility',change);
 v:=public.community_guest(null,null,'questions','guide');
 if jsonb_array_length(v)<>1 or (v->0 ?| array['author','media','locality','net','margin','comment','email']) then raise exception 'public projection';end if;
 if public.community_guest(null,null,'books','')<>'[]'::jsonb then raise exception 'filter';end if;
 v:=public.community_personal('save',jsonb_build_object('revision',0,'snapshot',snap));
 if v->>'revision'<>'1' or public.community_personal('get')->'snapshot'<>snap then raise exception 'sync';end if;
 if public.community_personal('save',jsonb_build_object('revision',0,'snapshot',snap))->>'conflict'<>'true' then raise exception 'version';end if;
 begin perform public.community_personal('save',jsonb_build_object('revision',1,'snapshot',snap||'{"text":"private"}'));
 raise exception 'unexpected upload';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claims',b::text,true);perform public.community_market('join');
 if public.community_personal('get')->>'snapshot' is not null or public.community_personal('mine')<>'[]'::jsonb then raise exception 'other user';end if;
 begin perform public.community_personal('visibility',change);raise exception 'ownership';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',a::text,true);
 perform public.community_personal('erase','{"revision":1}');
 if public.community_personal('get')->'snapshot'->'entries'<>'{}'::jsonb then raise exception 'erase';end if;
 perform public.community_personal('visibility',change||'{"open":false}');
 if public.community_guest()<>'[]'::jsonb then raise exception 'revocation';end if;
 perform public.community_personal('visibility',change);
end$$;
set local role anon;
set local request.jwt.claims='{"role":"anon"}';
do $$begin if jsonb_array_length(public.community_guest())<>1 then raise exception 'reader';end if;end$$;
rollback;
