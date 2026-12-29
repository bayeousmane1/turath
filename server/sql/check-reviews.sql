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
-- Un autre membre lit qui l'a écrit, pour pouvoir le signaler ; l'auteur, non, puisque c'est le sien ; et personne d'autre que l'administration ne reçoit la réservation.
set local role authenticated;
do $$
declare v jsonb; s jsonb:='{"seller":"51111111-1234-4111-8111-000000000001"}';
begin
 perform set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000003',true); v:=public.community_reviews('seller',s)->'items'->0;
 if v->>'a'<>'51111111-1234-4111-8111-000000000002' or v ? 'o' or v->>'display_name'<>'Membre 2' then raise exception 'signalable %',v;end if;
 perform set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000002',true); v:=public.community_reviews('seller',s)->'items'->0;
 if v ? 'a' or v ? 'o' or not (v->>'mine')::boolean then raise exception 'le sien %',v;end if;
 -- Bloquée d'un côté, la personne ne lit plus l'avis de l'autre, et l'autre ne lit plus le sien. La note reste celle que tout le monde voit.
 perform set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000003',true); insert into public.community_blocks(blocked_id) values('51111111-1234-4111-8111-000000000002');
 v:=public.community_reviews('seller',s); if jsonb_array_length(v->'items')<>0 or (v->>'count')::int<>1 then raise exception 'bloqué %',v;end if;
 delete from public.community_blocks where blocked_id='51111111-1234-4111-8111-000000000002';
end$$;
reset role;
-- Une personne exclue : son avis ne se lit plus, pour personne. Revenue, il se relit.
update turath_private.community_members set revoked_at=now() where user_id='51111111-1234-4111-8111-000000000002';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin if jsonb_array_length(public.community_reviews('seller','{"seller":"51111111-1234-4111-8111-000000000001"}')->'items')<>0 then raise exception 'exclue';end if;end$$;
reset role;
update turath_private.community_members set revoked_at=null where user_id='51111111-1234-4111-8111-000000000002';
-- L'administration reçoit la réservation, et retire un seul avis : la note se recalcule.
insert into turath_private.staff_roles(user_id,role) values('51111111-1234-4111-8111-000000000003','admin');
insert into turath_private.market_orders(id,post,buyer,net,margin,state) values('71111111-1234-4111-8111-000000000003','61111111-1234-4111-8111-000000000001','51111111-1234-4111-8111-000000000003',1000,0,'completed');
insert into turath_private.market_reviews(order_id,seller,buyer,stars,body) values('71111111-1234-4111-8111-000000000003','51111111-1234-4111-8111-000000000001','51111111-1234-4111-8111-000000000003',1,'Autre');
set local role authenticated;
do $$
declare v jsonb; s jsonb:='{"seller":"51111111-1234-4111-8111-000000000001"}';
begin
 perform set_config('request.jwt.claim.sub','51111111-1234-4111-8111-000000000003',true); perform set_config('request.jwt.claims','{"sub":"51111111-1234-4111-8111-000000000003","aal":"aal1"}',true);
 if exists(select from jsonb_array_elements(public.community_reviews('seller',s)->'items') x where x ? 'o') then raise exception 'sans second code';end if;
 begin perform public.community_reviews('remove','{"order":"71111111-1234-4111-8111-000000000001"}');raise exception 'retirer sans second code';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"sub":"51111111-1234-4111-8111-000000000003","aal":"aal2"}',true);
 select x into v from jsonb_array_elements(public.community_reviews('seller',s)->'items') x where x->>'stars'='1';
 if v->>'o'<>'71111111-1234-4111-8111-000000000003' then raise exception 'administration %',v;end if;
 perform public.community_reviews('remove',jsonb_build_object('order',v->>'o')); v:=public.community_reviews('seller',s);
 if (v->>'count')::int<>1 or (v->>'average')::numeric<>5 then raise exception 'retiré %',v;end if;
 perform set_config('request.jwt.claims','',true);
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
