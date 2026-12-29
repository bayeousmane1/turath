-- Imitation de l'hébergeur, pour les essais sur une base locale vide : rôles, comptes et espace de fichiers. Jamais sur la base en ligne.
do $$ begin create role anon nologin; exception when duplicate_object or unique_violation then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object or unique_violation then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object or unique_violation then null; end $$;
-- Les réglages de la base en ligne, relevés le 29 décembre 2026 : ce qui change un résultat ou une vitesse doit se voir ici d'abord.
do $$ declare r text; begin
 foreach r in array array['extra_float_digits=0','work_mem=''2184kB''','maintenance_work_mem=''32MB''','effective_cache_size=''384MB''','random_page_cost=1.1','jit=off','max_parallel_workers_per_gather=1'] loop
  execute format('alter database %I set %s',current_database(),r); end loop; end $$;
drop schema if exists auth cascade; drop schema if exists storage cascade;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz,is_anonymous boolean not null default false,
 created_at timestamptz default now(),last_sign_in_at timestamptz);
create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,created_at timestamptz default now(),refreshed_at timestamp);
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create table storage.buckets(id text primary key,name text not null unique,public boolean default false,file_size_limit bigint,allowed_mime_types text[],created_at timestamptz default now());
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,owner uuid,created_at timestamptz default now(),updated_at timestamptz default now(),
 last_accessed_at timestamptz default now(),metadata jsonb,version text,owner_id text,user_metadata jsonb);
-- Les index de l'hébergeur : une suite de noms ne s'y cherche vite que dans l'ordre « C ».
create index name_prefix_search on storage.objects(name text_pattern_ops);
create unique index idx_objects_bucket_id_name on storage.objects(bucket_id,name collate "C");
alter table storage.objects enable row level security;
-- Chez l'hébergeur, un fichier ne s'efface que par le service de fichiers, qui lève ce verrou pour sa propre requête.
create function storage.protect_delete() returns trigger language plpgsql as $$ begin
 if coalesce(current_setting('storage.allow_delete_query',true),'false')<>'true' then raise exception 'Direct deletion from storage tables is not allowed. Use the Storage API instead.' using errcode='42501'; end if; return null; end $$;
create trigger protect_objects_delete before delete on storage.objects for each statement execute function storage.protect_delete();
grant usage on schema auth,storage,public to anon,authenticated,service_role;
grant select,insert,update,delete on storage.objects to anon,authenticated;
grant select on storage.buckets to anon,authenticated;
