-- Synthetic check of community-ask.sql, on a test database only (never online). Rolled back: nothing persists.
do $$begin
 if exists(select 1 from pg_roles where rolname='supabase_admin') and current_setting('turath.essai',true) is distinct from 'oui' then
  raise exception 'Ce contrôle est réservé à une base d''essai. Rien n''a été fait.'; end if;
end$$;
begin;
insert into auth.users(id,email_confirmed_at) select ('81111111-1234-4111-8111-00000000000'||i)::uuid,now() from generate_series(1,8) i;
insert into turath_private.community_members(user_id) select id from auth.users where id::text like '81111111%' and id::text not like '%8';
insert into public.community_profiles(user_id,display_name,directory_visible) select id,'Membre '||right(id::text,1),true from auth.users where id::text like '81111111%';
-- 1 asks, 2 is the question's author, 3..7 are members, 8 is not a member.
insert into turath_private.market_posts(id,author,title,body,net,stock,state,question) values
 ('91111111-1234-4111-8111-000000000001','81111111-1234-4111-8111-000000000002','Qui a copié ce manuscrit ?','Détails',0,0,'published',true),
 ('91111111-1234-4111-8111-000000000002','81111111-1234-4111-8111-000000000002','Un partage','Pas une question',0,0,'published',false);
insert into public.community_blocks(blocker_id,blocked_id) values('81111111-1234-4111-8111-000000000007','81111111-1234-4111-8111-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','81111111-1234-4111-8111-000000000001',true);
do $$
declare c jsonb:=public.community_ask('candidates','{"post":"91111111-1234-4111-8111-000000000001"}');
begin
 -- Neither me, nor the author, nor a non-member, nor someone who blocked me.
 if c::text like '%81111111-1234-4111-8111-000000000001%' or c::text like '%-000000000002%' or c::text like '%-000000000008%' or c::text like '%-000000000007%' then raise exception 'candidates %',c;end if;
 if jsonb_array_length(c)<>4 then raise exception 'count %',c;end if;
 if jsonb_array_length(public.community_ask('candidates','{"post":"91111111-1234-4111-8111-000000000001","query":"membre 3"}'))<>1 then raise exception 'search';end if;
 perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000003"}');
 if not (public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000003"}')->>'already')::boolean then raise exception 'twice';end if;
 begin perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000002"}');raise exception 'author';exception when insufficient_privilege then null;end;
 begin perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000008"}');raise exception 'non member';exception when insufficient_privilege then null;end;
 begin perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000007"}');raise exception 'blocked';exception when insufficient_privilege then null;end;
 begin perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000002","target":"81111111-1234-4111-8111-000000000003"}');raise exception 'not a question';exception when insufficient_privilege then null;end;
 perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000004"}');
 perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000005"}');
 perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000006"}');
end$$;
-- The target sees it, then dismisses it.
select set_config('request.jwt.claim.sub','81111111-1234-4111-8111-000000000003',true);
do $$
declare i jsonb:=public.community_ask('inbox');
begin
 if jsonb_array_length(i)<>1 or i->0->>'asker_name'<>'Membre 1' or (i->0->>'answered')::boolean then raise exception 'inbox %',i;end if;
 perform public.community_ask('dismiss','{"post":"91111111-1234-4111-8111-000000000001"}');
 if jsonb_array_length(public.community_ask('inbox'))<>0 then raise exception 'dismiss';end if;
end$$;
-- A non-member cannot use it at all.
select set_config('request.jwt.claim.sub','81111111-1234-4111-8111-000000000008',true);
do $$begin
 begin perform public.community_ask('inbox');raise exception 'non member inbox';exception when insufficient_privilege then null;end;
end$$;
reset role;
-- Un membre exclu ne peut plus rien demander, ni lire, ni écarter ; il n'est plus proposé et ne peut plus être sollicité.
update turath_private.community_members set revoked_at=now() where user_id in('81111111-1234-4111-8111-000000000003','81111111-1234-4111-8111-000000000005');
set local role authenticated;
select set_config('request.jwt.claim.sub','81111111-1234-4111-8111-000000000003',true);
do $$declare a text;
begin
 foreach a in array array['inbox','candidates','dismiss','ask'] loop
  begin
   perform public.community_ask(a,'{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000004"}');
   raise exception 'membre exclu : %',a;
  exception when insufficient_privilege then null;end;
 end loop;
end$$;
select set_config('request.jwt.claim.sub','81111111-1234-4111-8111-000000000004',true);
do $$begin
 if public.community_ask('candidates','{"post":"91111111-1234-4111-8111-000000000001"}')::text~'00000000000[35]"' then raise exception 'membre exclu proposé';end if;
 begin perform public.community_ask('ask','{"post":"91111111-1234-4111-8111-000000000001","target":"81111111-1234-4111-8111-000000000005"}');raise exception 'membre exclu sollicité';exception when insufficient_privilege then null;end;
 -- Celui qui est resté membre s'en sert toujours.
 if jsonb_array_length(public.community_ask('inbox'))<>1 then raise exception 'inbox d''un membre';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.community_ask(text,jsonb)','execute') then raise exception 'anon grant';end if;
 if has_table_privilege('authenticated','turath_private.answer_requests','select') then raise exception 'table grant';end if;
end$$;
rollback;
select 'PASS community-ask';
