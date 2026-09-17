-- ============================================================
-- PHASE 1: PROFILE UPGRADES (username, bio, premium, soft-delete,
-- and foundation columns for the gamification/social phases to come)
-- ============================================================
-- Written defensively with IF NOT EXISTS everywhere so it's safe to
-- run against your live database regardless of exactly which of the
-- other schema files it currently matches (this repo's schema files
-- were already found to be out of sync with production in places —
-- e.g. profiles.parent_contact is used by the app but isn't created
-- by any script here, so it's included below too).
-- Run this once in the Supabase SQL editor.
-- ============================================================

-- ---------- New columns on profiles ----------
alter table public.profiles add column if not exists parent_contact text;
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists username_updated_at timestamptz;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists bio_updated_at timestamptz;
alter table public.profiles add column if not exists is_premium boolean default false;
alter table public.profiles add column if not exists premium_since timestamptz;
alter table public.profiles add column if not exists is_deleted boolean default false;
alter table public.profiles add column if not exists deleted_at timestamptz;
-- Foundation for the gamification/social phases that follow this one:
alter table public.profiles add column if not exists xp_points integer default 0;
alter table public.profiles add column if not exists followers_count integer default 0;
alter table public.profiles add column if not exists following_count integer default 0;

-- Case-insensitive uniqueness on username (nulls allowed, so users who
-- haven't set one yet don't conflict with each other).
create unique index if not exists profiles_username_unique_idx
  on public.profiles (lower(username))
  where username is not null;

-- Basic shape check: 3-20 chars, letters/numbers/underscore only,
-- must start with a letter — keeps usernames URL- and referral-link-safe.
alter table public.profiles drop constraint if exists profiles_username_format_chk;
alter table public.profiles add constraint profiles_username_format_chk
  check (username is null or username ~ '^[a-zA-Z][a-zA-Z0-9_]{2,19}$');

alter table public.profiles drop constraint if exists profiles_bio_length_chk;
alter table public.profiles add constraint profiles_bio_length_chk
  check (bio is null or char_length(bio) <= 280);

-- ---------- Cooldown enforcement (server-side, not just client-side) ----------
-- Username: once set, can only be changed again after 30 days.
-- Bio: once set, can only be changed again after 7 days.
-- Both timestamps are stamped automatically on the change that's allowed
-- through, so the cooldown always counts from the most recent change.
create or replace function public.enforce_profile_edit_cooldowns()
returns trigger
language plpgsql
as $$
begin
  if new.username is distinct from old.username then
    if old.username_updated_at is not null
       and now() - old.username_updated_at < interval '30 days' then
      raise exception 'username can only be changed once every 30 days (next change available %)',
        (old.username_updated_at + interval '30 days');
    end if;
    new.username_updated_at := now();
  end if;

  if new.bio is distinct from old.bio then
    if old.bio_updated_at is not null
       and now() - old.bio_updated_at < interval '7 days' then
      raise exception 'bio can only be changed once every 7 days (next change available %)',
        (old.bio_updated_at + interval '7 days');
    end if;
    new.bio_updated_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profile_edit_cooldowns on public.profiles;
create trigger trg_profile_edit_cooldowns
  before update on public.profiles
  for each row
  execute function public.enforce_profile_edit_cooldowns();

-- ============================================================
-- NOTES
-- ============================================================
-- 1. Soft-delete: the app sets is_deleted = true and signs the user out
--    client-side when they delete their account. It does NOT delete the
--    auth.users row or any profile data — exactly as requested ("don't
--    allow him to access the site anymore using same login details but
--    don't delete his information"). The login flow (js/auth.js) checks
--    is_deleted immediately after a successful sign-in and force-signs
--    the user back out with a "this account has been deactivated"
--    message if it's true. If you ever want to fully reactivate an
--    account, just set is_deleted back to false for that row.
--
-- 2. is_premium is a plain boolean here, set manually (e.g. after a
--    successful payment through whatever processor you connect later).
--    There's no payment processor wired into this app yet — nothing in
--    the frontend can set is_premium = true on its own.
-- ============================================================
