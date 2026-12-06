-- =====================================================================
-- ONLINE STORAGE FOR THE BIRTHDAY SITE (Supabase)
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run more than once.
--
-- Everything stored here is scrambled with the site's password on the device
-- BEFORE it's sent (js/utils/lock.js), so it's unreadable to anyone without the
-- password, Supabase included.
--
-- How getting in works: there are no accounts. The site makes a long secret
-- from the password and shows it with every request. The first secret ever
-- shown is remembered (only a fingerprint of it, never the secret itself), and
-- from then on only that secret is let in. Nothing can be read or changed
-- directly: only through the functions below, which check the secret first.
--
-- What it creates:
--   vault_owner  the fingerprint of the one secret allowed in
--   vault        one row per thing: wall, wallDesigns, songs, goals, notes, photos
--   vault_files  the pictures (her posters, Darkroom photos), each scrambled
--
-- Your notes and Darkroom photos also need your separate EDITOR password to be
-- changed, so Rujuta can use the site but can't edit what you wrote.
-- =====================================================================

-- Clear away the first version of this setup (it was never used)
drop policy if exists "owner sees pictures" on storage.objects;
drop policy if exists "owner adds pictures" on storage.objects;
drop policy if exists "owner replaces pictures" on storage.objects;
drop policy if exists "owner removes pictures" on storage.objects;
drop function if exists public.is_vault_owner() cascade;
drop function if exists public.vault_claimed() cascade;
do $$
begin
  -- the first version's owner table (by account) is replaced by the secret's fingerprint
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'vault_owner' and column_name = 'id') then
    drop table public.vault_owner cascade;
  end if;
end
$$;

create extension if not exists pgcrypto with schema extensions;

-- ---------- The tables (nobody may touch them directly) ----------
create table if not exists public.vault_owner (
  only_one boolean primary key default true check (only_one),
  secret_hash text not null
);

create table if not exists public.vault (
  key text primary key check (key in ('wall', 'wallDesigns', 'songs', 'goals', 'notes', 'photos')),
  value text not null check (char_length(value) <= 4000000),
  updated_at timestamptz not null default now()
);

create table if not exists public.vault_files (
  path text primary key check (path ~ '^(wall|photos)/[A-Za-z0-9._-]{1,120}$'),
  data text not null check (char_length(data) <= 28000000),
  updated_at timestamptz not null default now()
);

alter table public.vault_owner enable row level security;
alter table public.vault enable row level security;
alter table public.vault_files enable row level security;
revoke all on public.vault_owner, public.vault, public.vault_files from anon, authenticated;

-- ---------- The secret check ----------
-- True if this is the allowed secret. The very first secret ever shown becomes the allowed one.
create or replace function public.vault_check(secret text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  fingerprint text := encode(extensions.digest(secret, 'sha256'), 'hex');
begin
  if secret is null or char_length(secret) < 40 then
    return false;
  end if;
  insert into public.vault_owner (secret_hash) values (fingerprint) on conflict (only_one) do nothing;
  return exists (select 1 from public.vault_owner where secret_hash = fingerprint);
end
$$;

-- ---------- The editor password (yours only) ----------
-- Your notes and the Darkroom photos can only be changed with a second secret,
-- made from YOUR editor password. Rujuta's password lets her use the site
-- (wall, jar, songs) but not change what you wrote. The first editor secret ever
-- shown becomes the only one allowed.
alter table public.vault_owner add column if not exists editor_hash text;

create or replace function public.vault_editor_check(editor text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  fingerprint text := encode(extensions.digest(coalesce(editor, ''), 'sha256'), 'hex');
begin
  if editor is null or char_length(editor) < 40 then
    return false;
  end if;
  update public.vault_owner set editor_hash = fingerprint where editor_hash is null;
  return exists (select 1 from public.vault_owner where editor_hash = fingerprint);
end
$$;

-- For the edit page: is this your editor password? (the first one ever becomes yours)
create or replace function public.vault_editor_ok(secret text, editor text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.vault_check(secret) then raise exception 'not allowed'; end if;
  return public.vault_editor_check(editor);
end
$$;

-- For the edit page: has the editor password been chosen yet?
create or replace function public.vault_editor_set(secret text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.vault_check(secret) then raise exception 'not allowed'; end if;
  return exists (select 1 from public.vault_owner where editor_hash is not null);
end
$$;

-- ---------- Reading and saving ----------
drop function if exists public.vault_save(text, text, text);
drop function if exists public.vault_file_put(text, text, text);
drop function if exists public.vault_file_remove(text, text);
create or replace function public.vault_load(secret text)
returns table (key text, value text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.vault_check(secret) then raise exception 'not allowed'; end if;
  return query select v.key, v.value from public.vault v;
end
$$;

create or replace function public.vault_save(secret text, item text, sealed text, editor text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.vault_check(secret) then raise exception 'not allowed'; end if;
  if item in ('notes', 'photos') and not public.vault_editor_check(editor) then raise exception 'editor only'; end if;
  insert into public.vault (key, value, updated_at) values (item, sealed, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
end
$$;

create or replace function public.vault_file_put(secret text, file_path text, sealed text, editor text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.vault_check(secret) then raise exception 'not allowed'; end if;
  if file_path like 'photos/%' and not public.vault_editor_check(editor) then raise exception 'editor only'; end if;
  insert into public.vault_files (path, data, updated_at) values (file_path, sealed, now())
  on conflict (path) do update set data = excluded.data, updated_at = now();
end
$$;

create or replace function public.vault_file_get(secret text, file_path text)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.vault_check(secret) then raise exception 'not allowed'; end if;
  return (select f.data from public.vault_files f where f.path = file_path);
end
$$;

create or replace function public.vault_file_remove(secret text, file_path text, editor text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.vault_check(secret) then raise exception 'not allowed'; end if;
  if file_path like 'photos/%' and not public.vault_editor_check(editor) then raise exception 'editor only'; end if;
  delete from public.vault_files where path = file_path;
end
$$;

-- Only these functions can be used from the site
revoke all on function public.vault_check(text) from public, anon, authenticated;
revoke all on function public.vault_editor_check(text) from public, anon, authenticated;
grant execute on function public.vault_load(text) to anon, authenticated;
grant execute on function public.vault_editor_ok(text, text) to anon, authenticated;
grant execute on function public.vault_editor_set(text) to anon, authenticated;
grant execute on function public.vault_save(text, text, text, text) to anon, authenticated;
grant execute on function public.vault_file_put(text, text, text, text) to anon, authenticated;
grant execute on function public.vault_file_get(text, text) to anon, authenticated;
grant execute on function public.vault_file_remove(text, text, text) to anon, authenticated;

-- Make the new functions available to the site straight away
notify pgrst, 'reload schema';
