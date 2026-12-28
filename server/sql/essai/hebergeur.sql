-- Imitation de l'hébergeur, pour les essais sur une base locale vide : rôles, comptes et espace de fichiers. Jamais sur la base en ligne.
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
drop schema if exists auth cascade; drop schema if exists storage cascade;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz,is_anonymous boolean not null default false,
 created_at timestamptz default now(),last_sign_in_at timestamptz);
create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,created_at timestamptz default now(),refreshed_at timestamp);
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create table storage.buckets(id text primary key,name text not null unique,public boolean default false,file_size_limit bigint,allowed_mime_types text[],created_at timestamptz default now());
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,owner_id text,created_at timestamptz default now(),metadata jsonb);
create unique index bucketid_objname on storage.objects(bucket_id,name);
alter table storage.objects enable row level security;
grant usage on schema auth,storage,public to anon,authenticated,service_role;
grant select,insert,update,delete on storage.objects to anon,authenticated;
grant select on storage.buckets to anon,authenticated;
