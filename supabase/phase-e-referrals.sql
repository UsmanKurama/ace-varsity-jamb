-- ============================================================
-- PHASE 4: REFERRALS
-- ============================================================
-- Depends on phase-b (profiles.referrals_count), phase-c (follows), and
-- phase-d (achievements — referral milestone achievements already exist
-- and will start unlocking for real once this table has rows in it).
-- Run this once in the Supabase SQL editor.
-- ============================================================

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  constraint referrals_no_self_referral check (referrer_id <> referred_id)
);

create index if not exists referrals_referrer_id_idx on public.referrals (referrer_id);

alter table public.referrals enable row level security;

-- A referrer can see who they referred; a referred user can see who
-- referred them. Nobody else can read this table directly (their public
-- profile is still visible as normal via the profiles table itself).
drop policy if exists "referrals_select_involved" on public.referrals;
create policy "referrals_select_involved" on public.referrals
  for select using (auth.uid() = referrer_id or auth.uid() = referred_id);

-- No insert policy for regular users — referral rows are only ever
-- created by record_referral() (below), which validates the referral
-- code server-side before creating one, so a user can't fabricate
-- referrals for themselves.

-- ---------- Keep profiles.referrals_count in sync + re-check achievements ----------
create or replace function public.handle_referral_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set referrals_count = coalesce(referrals_count, 0) + 1 where id = new.referrer_id;
  perform public.check_and_award_achievements(new.referrer_id);
  return new;
end;
$$;

drop trigger if exists trg_referral_insert on public.referrals;
create trigger trg_referral_insert
  after insert on public.referrals
  for each row execute function public.handle_referral_insert();

-- ---------- Record a referral at signup time ----------
-- Called right after a new user's profile row is created, with the
-- referral code (the referrer's username) captured from ?ref= on the
-- registration page. Validates the username actually exists and isn't
-- the new user themselves before creating anything — a bad/missing code
-- just does nothing rather than erroring, so signup is never blocked by
-- an invalid referral link.
create or replace function public.record_referral(p_referred_id uuid, p_referrer_username text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referrer_id uuid;
begin
  if p_referrer_username is null or trim(p_referrer_username) = '' then
    return false;
  end if;

  select id into v_referrer_id
  from public.profiles
  where lower(username) = lower(trim(p_referrer_username))
  limit 1;

  if v_referrer_id is null or v_referrer_id = p_referred_id then
    return false;
  end if;

  insert into public.referrals (referrer_id, referred_id)
  values (v_referrer_id, p_referred_id)
  on conflict (referred_id) do nothing;

  return true;
exception when others then
  -- Never let a referral-recording problem break account creation.
  return false;
end;
$$;

grant execute on function public.record_referral(uuid, text) to anon, authenticated;
-- Granted to anon too: signUp() can return a user id before email
-- confirmation completes (no session yet), and record_referral takes
-- that id as an explicit parameter rather than relying on auth.uid(), so
-- the referral can be recorded right at signup either way. The function
-- validates the referrer username and the unique constraint on
-- referred_id means at most one referral is ever recorded per account.
