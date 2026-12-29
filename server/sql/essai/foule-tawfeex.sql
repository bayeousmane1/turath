insert into auth.users(id,email_confirmed_at) select ('dddddddd-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,now() from generate_series(0,40) i;
insert into turath_private.community_members(user_id) select id from auth.users where id::text like 'dddddddd%';
insert into public.community_profiles(user_id,display_name,directory_visible) select id,'Membre '||right(id::text,2),true from auth.users where id::text like 'dddddddd%';
insert into turath_private.market_posts(author,title,body,net,stock,state,question) values('dddddddd-0000-4000-8000-000000000000','Foule','Tout le monde répond.',0,0,'published',true);
insert into turath_private.forum_answers(post,author,body) select id,author,'Première' from turath_private.market_posts where title='Foule';
-- Une autre personne a répondu à deux questions : ses mercis arrivent en même temps des deux côtés.
insert into turath_private.market_posts(author,title,body,net,stock,state,question) select 'dddddddd-0000-4000-8000-000000000000','Double '||i,'',0,0,'published',true from generate_series(1,2) i;
insert into turath_private.forum_answers(post,author,body) select id,'dddddddd-0000-4000-8000-000000000040',title from turath_private.market_posts where title like 'Double %';
create or replace function public.essai_merci(i integer) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub','dddddddd-0000-4000-8000-'||lpad(i::text,12,'0'),'aal','aal1')::text,true);
 perform public.tawfeex('utile',jsonb_build_object('id',(select id from turath_private.forum_answers where body='Double '||(1+i%2))));
end $$;
create or replace function public.essai_geste(i integer) returns void language plpgsql as $$
declare p uuid:=(select id from turath_private.market_posts where title='Foule'); a uuid:=(select id from turath_private.forum_answers where body='Première');
begin
 perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub','dddddddd-0000-4000-8000-'||lpad(i::text,12,'0'),'aal','aal1')::text,true);
 perform public.tawfeex('aimer',jsonb_build_object('id',p)); perform public.tawfeex('garder',jsonb_build_object('id',p));
 perform public.tawfeex('utile',jsonb_build_object('id',a));
 if i<40 then perform public.tawfeex('repondre',jsonb_build_object('id',p,'x','Réponse '||i)); end if;
 perform public.tawfeex('fil');
end $$;
create or replace function public.essai_publier(i integer) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claims','{"role":"authenticated","sub":"dddddddd-0000-4000-8000-000000000040","aal":"aal1"}',true);
 perform public.tawfeex('publier',jsonb_build_object('k','p','t','Ensemble '||i,'x','Une page','droits',true));
end $$;
