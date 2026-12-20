-- Synthetic check of community-reviews.sql. Rolled back: nothing persists.
begin;
insert into auth.users(id,email_confirmed_at) values
 ('51111111-1234-4111-8111-000000000001',now()),('51111111-1234-4111-8111-000000000002',now()),('51111111-1234-4111-8111-000000000003',now());
insert into turath_private.community_members(user_id) select id from auth.users where id::text like '51111111%';
insert into public.community_profiles(user_id,display_name) select id,'Membre '||right(id::text,1) from auth.users where id::text like '51111111%';
-- Seller 1, buyer 2 (completed order) and buyer 3 (order still open).
insert into turath_private.market_posts(id,author,title,body,net,stock,state) values
 ('61111111-1234-4111-8111-000000000001','51111111-1234-4111-8111-000000000001','Livre','Un exemplaire',1000,2,'published');
insert into turath_private.market_orders(id,post,buyer,net,margin,state) values
 ('71111111-1234-4111-8111-000000000001','61111111-1234-4111-8111-000000000001','51111111-1234-4111-8111-000000000002',1000,0,'completed'),
 ('71111111-1234-4111-8111-000000000002','61111111-1234-4111-8111-000000000001','51111111-1234-4111-8111-000000000003',1000,0,'accepted');
set local role authenticated;
-- The buyer of a completed order may review, then edit the same review.
select set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000002',true);
do $$begin
 perform public.community_reviews('leave','{"order":"71111111-1234-4111-8111-000000000001","stars":2,"body":"Lent"}');
 perform public.community_reviews('leave','{"order":"71111111-1234-4111-8111-000000000001","stars":5,"body":"  Livre conforme, remise rapide.  "}');
 if public.community_reviews('mine')->'71111111-1234-4111-8111-000000000001'->>'stars'<>'5' then raise exception 'edit';end if;
 begin perform public.community_reviews('leave','{"order":"71111111-1234-4111-8111-000000000001","stars":6}');raise exception 'stars bound';exception when invalid_parameter_value then null;end;
 begin perform public.community_reviews('leave',jsonb_build_object('order','71111111-1234-4111-8111-000000000001','stars',3,'body',repeat('x',501)));raise exception 'length bound';exception when invalid_parameter_value then null;end;
end$$;
-- A buyer whose order is not completed, and the seller, cannot review.
select set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000003',true);
do $$begin
 begin perform public.community_reviews('leave','{"order":"71111111-1234-4111-8111-000000000002","stars":1}');raise exception 'open order';exception when insufficient_privilege then null;end;
 begin perform public.community_reviews('leave','{"order":"71111111-1234-4111-8111-000000000001","stars":1}');raise exception 'other buyer';exception when insufficient_privilege then null;end;
 begin perform public.community_reviews('remove','{"order":"71111111-1234-4111-8111-000000000001"}');raise exception 'other remove';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000001',true);
do $$begin
 begin perform public.community_reviews('leave','{"order":"71111111-1234-4111-8111-000000000001","stars":5}');raise exception 'seller';exception when insufficient_privilege then null;end;
end$$;
reset role;
-- Public reading: average, count, trimmed text, initial only.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare r jsonb:=public.community_reviews('seller','{"seller":"51111111-1234-4111-8111-000000000001"}');
begin
 if (r->>'count')::int<>1 or (r->>'average')::numeric<>5 then raise exception 'summary %',r;end if;
 if r->'items'->0->>'body'<>'Livre conforme, remise rapide.' then raise exception 'body %',r;end if;
 if r->'items'->0->>'display_name'<>'M.' or r->'items'->0 ? 'buyer' then raise exception 'identity %',r;end if;
 begin perform public.community_reviews('mine');raise exception 'anon mine';exception when insufficient_privilege then null;end;
 begin perform public.community_reviews('seller','{"seller":"x"}');raise exception 'bad id';exception when invalid_parameter_value then null;end;
end$$;
reset role;
-- The author removes their review.
set local role authenticated;
select set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000002',true);
do $$begin
 perform public.community_reviews('remove','{"order":"71111111-1234-4111-8111-000000000001"}');
 if (public.community_reviews('seller','{"seller":"51111111-1234-4111-8111-000000000001"}')->>'count')::int<>0 then raise exception 'remove';end if;
end$$;
reset role;
do $$begin
 if has_table_privilege('anon','turath_private.market_reviews','select') or has_table_privilege('authenticated','turath_private.market_reviews','select') then raise exception 'grant';end if;
end$$;
rollback;
select 'PASS community-reviews';
