-- ============================================================
-- PHASE 2: FOLLOWS (social graph)
-- ============================================================
-- Depends on supabase/phase-b-profile-upgrades.sql having already been
-- run (it adds profiles.followers_count / profiles.following_count,
-- which this script's triggers keep in sync).
-- Run this once in the Supabase SQL editor.
-- ============================================================

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self_follow check (follower_id <> following_id)
);

create index if not exists follows_following_id_idx on public.follows (following_id);
create index if not exists follows_follower_id_idx on public.follows (follower_id);

alter table public.follows enable row level security;

drop policy if exists "follows_select_all" on public.follows;
create policy "follows_select_all" on public.follows for select using (true);

drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own" on public.follows for insert with check (auth.uid() = follower_id);

drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own" on public.follows for delete using (auth.uid() = follower_id);

-- ---------- Keep profiles.followers_count / following_count in sync ----------
create or replace function public.handle_follow_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set followers_count = coalesce(followers_count, 0) + 1 where id = new.following_id;
  update public.profiles set following_count = coalesce(following_count, 0) + 1 where id = new.follower_id;
  return new;
end;
$$;

create or replace function public.handle_follow_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set followers_count = greatest(coalesce(followers_count, 0) - 1, 0) where id = old.following_id;
  update public.profiles set following_count = greatest(coalesce(following_count, 0) - 1, 0) where id = old.follower_id;
  return old;
end;
$$;

drop trigger if exists trg_follow_insert on public.follows;
create trigger trg_follow_insert
  after insert on public.follows
  for each row execute function public.handle_follow_insert();

drop trigger if exists trg_follow_delete on public.follows;
create trigger trg_follow_delete
  after delete on public.follows
  for each row execute function public.handle_follow_delete();

-- One-time backfill, in case any follows already exist from testing
-- before this script's triggers were in place. Safe to run any time —
-- it recomputes counts from the actual follows rows rather than assuming
-- anything about their current (possibly stale) value.
update public.profiles p
set followers_count = coalesce((select count(*) from public.follows f where f.following_id = p.id), 0),
    following_count = coalesce((select count(*) from public.follows f where f.follower_id = p.id), 0);

-- ============================================================
-- PUBLIC PROFILE LOOKUP (safe aggregates only)
-- ============================================================
-- practice_results/practice_sessions are only selectable by their owner
-- (see phase-a-schema.sql's results_owner_select / sessions_owner_select
-- policies) — as they should be, since individual answers and session
-- timing are private. A public profile still needs to show a *summary*
-- (practice count, average score) though, so this function computes just
-- those aggregates with elevated privilege and returns nothing else —
-- no row-level session/answer data ever leaves this function.
create or replace function public.get_public_profile(p_username text)
returns table (
  id uuid,
  full_name text,
  username text,
  bio text,
  avatar_url text,
  is_premium boolean,
  streak_days integer,
  followers_count integer,
  following_count integer,
  created_at timestamptz,
  total_practices bigint,
  avg_score numeric
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    p.id, p.full_name, p.username, p.bio, p.avatar_url, p.is_premium,
    p.streak_days, p.followers_count, p.following_count, p.created_at,
    coalesce((select count(*) from public.practice_results r where r.user_id = p.id), 0) as total_practices,
    coalesce((select round(avg(r.score)) from public.practice_results r where r.user_id = p.id), 0) as avg_score
  from public.profiles p
  where lower(p.username) = lower(p_username)
    and coalesce(p.is_deleted, false) = false
  limit 1;
end;
$$;

grant execute on function public.get_public_profile(text) to anon, authenticated;
