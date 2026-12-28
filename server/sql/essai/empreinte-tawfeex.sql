select md5(string_agg(x,'|' order by x)) from (
 select concat_ws('~',id,author,title,body,locality,net,margin,stock,state,comment,question,topic,created,changed) as x from turath_private.market_posts
 union all select concat_ws('~',id,post,author,body,citation,hidden,chosen,created) from turath_private.forum_answers
 union all select concat_ws('~',post,actor,kind,reason) from turath_private.market_reactions union all select concat_ws('~',answer,actor) from turath_private.forum_votes
 union all select concat_ws('~',post,files) from turath_private.market_media union all select concat_ws('~',user_id,display_name,bio,directory_visible) from public.community_profiles
 union all select concat_ws('~',user_id,joined_at,revoked_at) from turath_private.community_members union all select id::text from auth.users) z;
