insert into auth.users(id,email_confirmed_at) select ('aaaaaaaa-0000-4000-8000-00000000000'||i)::uuid,now() from generate_series(1,3) i;
insert into turath_private.community_members(user_id) select id from auth.users;
insert into public.community_profiles(user_id,display_name,directory_visible) select id,'Ancien '||right(id::text,1),true from auth.users;
insert into turath_private.market_posts(id,author,title,body,net,stock,state,question,topic,created) values
 ('bbbbbbbb-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001','Où trouver ce livre ?','Je le cherche depuis longtemps.',0,0,'published',true,'Livres',now()+interval '1 minute'),
 ('bbbbbbbb-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-000000000001','Un livre ancien','Bon état.',5000,2,'published',false,'Livres',now()+interval '2 minutes');
insert into turath_private.market_media values('bbbbbbbb-0000-4000-8000-000000000002','["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="]');
insert into turath_private.market_reactions(post,actor,kind) values('bbbbbbbb-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000002','like');
insert into turath_private.forum_answers(id,post,author,body) values('cccccccc-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000002','Demande à la librairie.');
insert into turath_private.forum_votes(answer,actor) values('cccccccc-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001');
