-- TURÂTH 0.9 · Catalogue des wirds publié par l'administration.
-- À exécuter dans Supabase › SQL Editor, après community-garde.sql. Se relance sans rien perdre : c'est aussi la mise à jour.
-- Lecture : tout le monde, avec ou sans compte, voit les wirds publiés.
-- Écriture : administrateurs uniquement, avec la double authentification (turath_private.is_staff()).
-- Chaque wird est un carnet « turath-wird-1 » (1 à 12 versions), vérifié par l'application avant l'envoi.
-- Annulation : community-wird-catalog-revert.sql.
begin;
do $$begin
 if to_regprocedure('turath_private.garde_rend(jsonb,text)') is null then raise exception 'Exécuter d''abord community-garde.sql. Rien n''a été modifié.'; end if;
end$$;
create table if not exists turath_private.wird_catalog(
 id uuid primary key default gen_random_uuid(),
 voie text not null check(char_length(btrim(voie)) between 1 and 80),
 title text not null check(char_length(btrim(title)) between 1 and 120),
 summary text not null default '' check(char_length(summary)<=400),
 position integer not null default 0 check(position between 0 and 999),
 pack jsonb not null check(pack->>'schema'='turath-wird-1' and jsonb_typeof(pack->'entries')='array'
   and jsonb_array_length(pack->'entries') between 1 and 12 and octet_length(pack::text)<=8388608),
 published boolean not null default true,
 created timestamptz not null default now(),
 changed timestamptz not null default now(),
 author uuid references auth.users(id) on delete set null
);
-- Le poids et le nombre de versions d'un carnet, notés une fois pour toutes : la liste ne relit plus les carnets entiers à chaque demande.
alter table turath_private.wird_catalog
 add column if not exists octets integer generated always as (octet_length(pack::text)) stored,
 add column if not exists versions integer generated always as (case when jsonb_typeof(pack->'entries')='array' then jsonb_array_length(pack->'entries') end) stored;
alter table turath_private.wird_catalog enable row level security;
revoke all on turath_private.wird_catalog from public,anon,authenticated;

create or replace function public.community_wirds(p_action text,p_data jsonb default '{}'::jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare staff boolean:=turath_private.is_staff(); v_id uuid; v_row turath_private.wird_catalog; ids uuid[]; v_poids bigint;
begin
 if p_action='list' then
  return turath_private.garde_rend(coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'voie',w.voie,'title',w.title,'summary',w.summary,
     'position',w.position,'changed',w.changed,'published',w.published,'versions',w.versions,
     'size',w.octets) order by lower(w.voie),w.position,lower(w.title))
   from turath_private.wird_catalog w where w.published or staff),'[]'::jsonb));
 elsif p_action='get' then
  if jsonb_typeof(p_data->'ids')<>'array' or jsonb_array_length(p_data->'ids') not between 1 and 40 then
   raise exception 'De 1 à 40 wirds par demande' using errcode='22023';
  end if;
  select array_agg(x::uuid) into ids from jsonb_array_elements_text(p_data->'ids') x;
  -- Quarante carnets de 8 Mo font une très grosse réponse : elle est pesée avant d'être préparée.
  if not staff then
   select coalesce(sum(w.octets),0) into v_poids from turath_private.wird_catalog w where w.id=any(ids) and w.published;
   perform set_config('synchronous_commit','off',true);
   if not turath_private.garde_passe('wirds-lu',v_poids) then return '{"e":"busy"}'; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'changed',w.changed,'pack',w.pack))
   from turath_private.wird_catalog w where w.id=any(ids) and (w.published or staff)),'[]'::jsonb);
 end if;
 if not staff then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 if p_action='save' then
  v_id:=nullif(p_data->>'id','')::uuid;
  if v_id is null then
   insert into turath_private.wird_catalog(voie,title,summary,position,pack,published,author)
   values(btrim(p_data->>'voie'),btrim(p_data->>'title'),coalesce(p_data->>'summary',''),coalesce((p_data->>'position')::int,0),
     p_data->'pack',coalesce((p_data->>'published')::boolean,true),auth.uid())
   returning * into v_row;
  else
   update turath_private.wird_catalog set voie=btrim(p_data->>'voie'),title=btrim(p_data->>'title'),
     summary=coalesce(p_data->>'summary',''),position=coalesce((p_data->>'position')::int,0),
     pack=coalesce(p_data->'pack',pack),published=coalesce((p_data->>'published')::boolean,published),changed=now()
   where id=v_id returning * into v_row;
   if not found then raise exception 'Wird introuvable' using errcode='P0002'; end if;
  end if;
  insert into turath_private.audit(actor,action,entity_id,after_value)
  values(auth.uid(),'wird_catalog:SAVE',v_row.id,jsonb_build_object('voie',v_row.voie,'title',v_row.title,'published',v_row.published,'size',v_row.octets));
  return jsonb_build_object('id',v_row.id,'changed',v_row.changed);
 elsif p_action='publish' then
  update turath_private.wird_catalog set published=(p_data->>'published')::boolean,changed=now() where id=(p_data->>'id')::uuid returning * into v_row;
  if not found then raise exception 'Wird introuvable' using errcode='P0002'; end if;
  insert into turath_private.audit(actor,action,entity_id,after_value) values(auth.uid(),'wird_catalog:PUBLISH',v_row.id,jsonb_build_object('published',v_row.published));
  return jsonb_build_object('id',v_row.id,'published',v_row.published);
 elsif p_action='remove' then
  delete from turath_private.wird_catalog where id=(p_data->>'id')::uuid returning * into v_row;
  if not found then raise exception 'Wird introuvable' using errcode='P0002'; end if;
  insert into turath_private.audit(actor,action,entity_id,before_value) values(auth.uid(),'wird_catalog:REMOVE',v_row.id,jsonb_build_object('voie',v_row.voie,'title',v_row.title));
  return jsonb_build_object('id',v_row.id,'removed',true);
 end if;
 raise exception 'Action inconnue' using errcode='22023';
end $$;
revoke all on function public.community_wirds(text,jsonb) from public,anon,authenticated;
grant execute on function public.community_wirds(text,jsonb) to anon,authenticated;
commit;
