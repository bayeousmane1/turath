-- Synthetic check of community-open.sql. Rolled back: nothing persists.
begin;
insert into auth.users(id,email_confirmed_at) values
 ('31111111-1234-4111-8111-000000000001',now()),('31111111-1234-4111-8111-000000000002',now()),('31111111-1234-4111-8111-000000000003',null);
insert into turath_private.community_members(user_id) select id from auth.users where id::text like '31111111%';
insert into public.community_profiles(user_id,display_name) select id,'Membre '||right(id::text,1) from auth.users where id::text like '31111111%';
insert into turath_private.market_posts(id,author,title,body,net,stock,state,created) values
 ('41111111-1234-4111-8111-000000000001','31111111-1234-4111-8111-000000000001','Avant','Ancien texte',0,0,'published',now()-interval '2 days'),
 ('41111111-1234-4111-8111-000000000002','31111111-1234-4111-8111-000000000001','Question récente','Qui sait ?',0,0,'published',now()+interval '1 second'),
 ('41111111-1234-4111-8111-000000000003','31111111-1234-4111-8111-000000000002','Réservé','Texte réservé',0,0,'published',now()+interval '1 second'),
 ('41111111-1234-4111-8111-000000000004','31111111-1234-4111-8111-000000000001','En attente','Pas encore',0,0,'pending',now()+interval '1 second'),
 ('41111111-1234-4111-8111-000000000005','31111111-1234-4111-8111-000000000003','Non confirmé','Adresse non confirmée',0,0,'published',now()+interval '1 second');
update turath_private.market_posts set question=true where id='41111111-1234-4111-8111-000000000002';
-- The second author closes public reading through the same RPC as the app.
set local role authenticated;
select set_config('request.jwt.claim.sub','31111111-1234-4111-8111-000000000002',true);
do $$begin if public.community_personal('author-public','{"open":false}')<>'false'::jsonb then raise exception 'closing';end if;end$$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare r jsonb:=public.community_guest();
begin
 if jsonb_array_length(r)<>1 or r->0->>'title'<>'Question récente' then raise exception 'feed %',r;end if;
 if jsonb_array_length(public.community_guest(null,null,'questions',''))<>1 then raise exception 'questions';end if;
 if jsonb_array_length(public.community_guest(null,null,'books',''))<>0 then raise exception 'books';end if;
 if r->0 ? 'author' or r->0 ? 'email' then raise exception 'identity leak';end if;
 begin perform public.community_personal('get');raise exception 'anon personal';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if (select policy from turath_private.forum_rules)<>'instant' then raise exception 'policy';end if;
 if has_table_privilege('anon','turath_private.closed_authors','select') then raise exception 'grant';end if;
end$$;
rollback;
select 'PASS community-open';
