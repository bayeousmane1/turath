-- Avis sur les vendeurs de Tawfeex.
-- Seul l'acheteur d'une réservation terminée peut noter le vendeur, une fois par réservation.
-- Il peut modifier ou retirer son avis ; chaque membre peut signaler celui d'un autre, et l'administration le retirer.
-- Lecture publique : la note moyenne et les derniers avis d'un vendeur.
-- À exécuter après community-market.sql et community-invitations-rich-chat.sql. Se relance sans rien perdre. Annulation : community-reviews-revert.sql.

create table if not exists turath_private.market_reviews(
 order_id uuid primary key references turath_private.market_orders(id) on delete cascade,
 seller uuid not null references public.community_profiles(user_id) on delete cascade,
 buyer uuid not null references public.community_profiles(user_id) on delete cascade,
 stars smallint not null check(stars between 1 and 5),
 body text not null default '' check(length(body)<=500),
 created timestamptz not null default now(),
 changed timestamptz not null default now()
);
create index if not exists market_reviews_seller on turath_private.market_reviews(seller,created desc);
create index if not exists market_reviews_buyer on turath_private.market_reviews(buyer);
alter table turath_private.market_reviews enable row level security;
revoke all on turath_private.market_reviews from public,anon,authenticated;

create or replace function public.community_reviews(p_action text,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 o record;
 s uuid;
 n integer;
 t text;
begin
 if p_data is null or jsonb_typeof(p_data)<>'object' then raise exception 'invalid data' using errcode='22023'; end if;
 if p_action='seller' then
  begin s:=(p_data->>'seller')::uuid; exception when others then raise exception 'invalid seller' using errcode='22023'; end;
  if s is null then raise exception 'invalid seller' using errcode='22023'; end if;
  return jsonb_build_object(
   'count',(select count(*) from turath_private.market_reviews where seller=s),
   'average',(select round(avg(stars)::numeric,1) from turath_private.market_reviews where seller=s),
   'items',coalesce((select jsonb_agg(x order by x->>'created' desc) from (
     select jsonb_strip_nulls(jsonb_build_object(
      'stars',r.stars,'body',r.body,'created',r.created,'mine',(u is not null and r.buyer=u),
      -- Un membre peut signaler l'avis d'un autre (son auteur : a) ; l'administration le retire (sa réservation : o).
      'a',case when turath_private.is_member() and r.buyer<>u then r.buyer end,'o',case when turath_private.is_staff() then r.order_id end,
      -- Les visiteurs sans compte ne voient que l'initiale de l'auteur de l'avis.
      'display_name',case when u is null then left(p.display_name,1)||'.' else p.display_name end)) x
     from turath_private.market_reviews r join public.community_profiles p on p.user_id=r.buyer
     -- L'avis d'une personne exclue, ou bloquée d'un côté ou de l'autre, ne se lit plus ; sa note compte tant qu'il n'est pas retiré.
     where r.seller=s and (exists(select from turath_private.community_members m where m.user_id=r.buyer and m.revoked_at is null) or exists(select from turath_private.staff_roles t where t.user_id=r.buyer))
      and not exists(select from public.community_blocks b where (b.blocker_id=u and b.blocked_id=r.buyer) or (b.blocker_id=r.buyer and b.blocked_id=u))
     order by r.created desc limit 20) q),'[]'::jsonb));
 end if;
 if u is null then raise exception 'sign in required' using errcode='42501'; end if;
 if p_action='mine' then
  return coalesce((select jsonb_object_agg(order_id::text,jsonb_build_object('stars',stars,'body',body))
   from turath_private.market_reviews where buyer=u),'{}'::jsonb);
 end if;
 begin o:=null; s:=(p_data->>'order')::uuid; exception when others then raise exception 'invalid order' using errcode='22023'; end;
 if p_action='leave' then
  begin n:=(p_data->>'stars')::integer; exception when others then raise exception 'invalid stars' using errcode='22023'; end;
  if n is null or n<1 or n>5 then raise exception 'invalid stars' using errcode='22023'; end if;
  t:=btrim(coalesce(p_data->>'body',''));
  if length(t)>500 then raise exception 'review too long' using errcode='22023'; end if;
  select mo.id,mp.author into o from turath_private.market_orders mo
   join turath_private.market_posts mp on mp.id=mo.post
   where mo.id=s and mo.buyer=u and mo.state='completed';
  if not found then raise exception 'review not allowed' using errcode='42501'; end if;
  if o.author=u then raise exception 'review not allowed' using errcode='42501'; end if;
  insert into turath_private.market_reviews(order_id,seller,buyer,stars,body)
   values(o.id,o.author,u,n,t)
   on conflict(order_id) do update set stars=excluded.stars,body=excluded.body,changed=now();
  return jsonb_build_object('ok',true);
 elsif p_action='remove' then
  delete from turath_private.market_reviews where order_id=s and (buyer=u or turath_private.is_staff());
  get diagnostics n=row_count;
  if n=0 then raise exception 'review not found' using errcode='42501'; end if;
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'unknown action' using errcode='22023';
end $$;
revoke all on function public.community_reviews(text,jsonb) from public;
grant execute on function public.community_reviews(text,jsonb) to anon,authenticated;
