-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Creates the saved-beats table. Row Level Security means each signed-in buyer
-- can only see, add, and remove their own saved beats.

create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  beat_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, beat_id)
);

alter table public.favorites enable row level security;

drop policy if exists "favorites_select_own" on public.favorites;
drop policy if exists "favorites_insert_own" on public.favorites;
drop policy if exists "favorites_delete_own" on public.favorites;

create policy "favorites_select_own" on public.favorites
  for select to authenticated using (user_id = auth.uid());
create policy "favorites_insert_own" on public.favorites
  for insert to authenticated with check (user_id = auth.uid());
create policy "favorites_delete_own" on public.favorites
  for delete to authenticated using (user_id = auth.uid());
