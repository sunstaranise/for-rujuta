-- =====================================================================
-- ONLINE STORAGE FOR THE BIRTHDAY SITE (Supabase)
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run more than once.
--
-- What it creates:
--   site_state    the shared things: the wall, her saved walls, which photos are developed, which songs she's opened,
--                 your notes, and the list of Darkroom photos
--   goal_entries  her daily "Little by Little" entries (only she can read hers)
--   two private picture folders: "photos" (Darkroom) and "wall" (her posters)
--
-- Who can do what:
--   * nobody who isn't logged in can see or change anything
--   * Rujuta can move/add things on the wall, develop photos, write her entries
--   * only you (the "editor") can change the notes and the Darkroom photos
--   * her entries can only be written or changed on that same day (India time)
-- =====================================================================

-- Is the logged-in person you, the editor? (set at the end of the setup guide)
create or replace function public.is_editor()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'editor', false)
$$;

-- ---------- 1. Shared site data ----------
create table if not exists public.site_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_state enable row level security;

drop policy if exists "logged-in people can read" on public.site_state;
create policy "logged-in people can read"
  on public.site_state for select to authenticated
  using (true);

drop policy if exists "add: wall and developed for everyone, the rest for the editor" on public.site_state;
create policy "add: wall and developed for everyone, the rest for the editor"
  on public.site_state for insert to authenticated
  with check (key in ('wall', 'wallDesigns', 'developed', 'songs') or public.is_editor());

drop policy if exists "change: wall and developed for everyone, the rest for the editor" on public.site_state;
create policy "change: wall and developed for everyone, the rest for the editor"
  on public.site_state for update to authenticated
  using (key in ('wall', 'wallDesigns', 'developed', 'songs') or public.is_editor())
  with check (key in ('wall', 'wallDesigns', 'developed', 'songs') or public.is_editor());

-- ---------- 2. Her daily entries ----------
create table if not exists public.goal_entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  text text not null check (char_length(text) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.goal_entries enable row level security;

drop policy if exists "read your own entries" on public.goal_entries;
create policy "read your own entries"
  on public.goal_entries for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "write only today's entry" on public.goal_entries;
create policy "write only today's entry"
  on public.goal_entries for insert to authenticated
  with check (user_id = auth.uid() and day = (now() at time zone 'Asia/Kolkata')::date);

drop policy if exists "change only today's entry" on public.goal_entries;
create policy "change only today's entry"
  on public.goal_entries for update to authenticated
  using (user_id = auth.uid() and day = (now() at time zone 'Asia/Kolkata')::date)
  with check (user_id = auth.uid() and day = (now() at time zone 'Asia/Kolkata')::date);

-- ---------- 3. Private picture folders ----------
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false), ('wall', 'wall', false)
on conflict (id) do nothing;

drop policy if exists "logged-in people can see the pictures" on storage.objects;
create policy "logged-in people can see the pictures"
  on storage.objects for select to authenticated
  using (bucket_id in ('photos', 'wall'));

drop policy if exists "add pictures: wall for everyone, photos for the editor" on storage.objects;
create policy "add pictures: wall for everyone, photos for the editor"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'wall' or (bucket_id = 'photos' and public.is_editor()));

drop policy if exists "remove pictures: wall for everyone, photos for the editor" on storage.objects;
create policy "remove pictures: wall for everyone, photos for the editor"
  on storage.objects for delete to authenticated
  using (bucket_id = 'wall' or (bucket_id = 'photos' and public.is_editor()));
