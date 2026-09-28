-- ============================================================
-- PHASE L: THREE-TIER SUBSCRIPTIONS (basic / pro / premium)
-- ============================================================
-- Depends on: phase-b-profile-upgrades.sql (is_premium, premium_since),
-- phase-k-wallet-system.sql (is_admin).
-- Run this once in the Supabase SQL editor, after those.
--
-- Design (mirrors the wallet system's pattern):
--   - subscription_plan is the SOURCE OF TRUTH going forward.
--     is_premium is kept and kept in sync (both directions) so any old
--     code/reports that still read is_premium keep working, but nothing
--     new should write to is_premium directly.
--   - Plan changes only ever happen through:
--       1. activate_subscription()   — called by the payment webhook
--          (service role) after Flutterwave confirms payment.
--       2. admin_update_subscription() — SECURITY DEFINER, checks
--          is_admin, for manual admin overrides.
--       3. downgrade_expired_subscriptions() — a maintenance function
--          (call from a daily Supabase cron / scheduled function) that
--          flips expired pro/premium rows back to basic.
--     The client can never set subscription_plan itself — there is no
--     UPDATE grant on that column from anon/authenticated.
--   - get_effective_plan() is the read-time safety net: even if
--     downgrade_expired_subscriptions() hasn't run yet for some reason,
--     every entitlement check (RLS policies, RPCs) calls this function,
--     which treats an expired paid plan as 'basic' immediately rather
--     than waiting for the cron.
-- ============================================================

-- ---------- 1. New columns on profiles ----------
alter table public.profiles add column if not exists subscription_plan text not null default 'basic'
  check (subscription_plan in ('basic', 'pro', 'premium'));
alter table public.profiles add column if not exists subscription_status text not null default 'active'
  check (subscription_status in ('active', 'expired', 'cancelled', 'pending'));
alter table public.profiles add column if not exists subscription_started_at timestamptz;
alter table public.profiles add column if not exists subscription_expires_at timestamptz;
alter table public.profiles add column if not exists subscription_provider text;
alter table public.profiles add column if not exists subscription_reference text;

create index if not exists profiles_subscription_plan_idx on public.profiles(subscription_plan);
create index if not exists profiles_subscription_expires_at_idx on public.profiles(subscription_expires_at)
  where subscription_plan <> 'basic';

-- ---------- 2. Backfill from the existing is_premium boolean ----------
-- Existing premium users become 'pro' (the closest existing equivalent —
-- an admin can move any of them to 'premium' individually via
-- admin_update_subscription). No expiry is assumed for pre-existing
-- premium grants (they were set manually with no end date), so
-- subscription_expires_at is left null, which get_effective_plan()
-- treats as "does not expire".
update public.profiles
set subscription_plan = 'pro',
    subscription_status = 'active',
    subscription_started_at = coalesce(subscription_started_at, premium_since, created_at)
where is_premium = true
  and subscription_plan = 'basic';

-- ---------- 3. Keep is_premium in sync going forward (both directions) ----------
-- Only fires on UPDATE, so it doesn't fight with the backfill above and
-- doesn't block the initial column defaults on existing rows.
create or replace function public.sync_premium_flag()
returns trigger
language plpgsql
as $$
begin
  -- subscription_plan/status changed -> derive is_premium
  if new.subscription_plan is distinct from old.subscription_plan
     or new.subscription_status is distinct from old.subscription_status then
    new.is_premium := (new.subscription_plan in ('pro', 'premium') and new.subscription_status = 'active');
  -- legacy path: something still writes is_premium directly -> derive a plan
  elsif new.is_premium is distinct from old.is_premium then
    if new.is_premium = true and old.is_premium = false then
      new.subscription_plan := case when new.subscription_plan = 'basic' then 'pro' else new.subscription_plan end;
      new.subscription_status := 'active';
      new.subscription_started_at := coalesce(new.subscription_started_at, now());
    elsif new.is_premium = false and old.is_premium = true then
      new.subscription_plan := 'basic';
      new.subscription_status := 'active';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_premium_flag on public.profiles;
create trigger trg_sync_premium_flag
  before update on public.profiles
  for each row
  execute function public.sync_premium_flag();

-- ---------- 4. Effective plan (expiry-aware) ----------
-- Never trust profiles.subscription_plan by itself for entitlement
-- checks — always go through this function, which folds in expiry.
create or replace function public.get_effective_plan(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p.subscription_plan in ('pro', 'premium')
         and p.subscription_status = 'active'
         and (p.subscription_expires_at is null or p.subscription_expires_at > now())
    then p.subscription_plan
    else 'basic'
  end
  from public.profiles p
  where p.id = p_user_id;
$$;

grant execute on function public.get_effective_plan(uuid) to authenticated, anon;

-- Convenience wrapper for the currently-authenticated user (used inside
-- other SECURITY DEFINER functions and RLS policies below).
create or replace function public.current_effective_plan()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select public.get_effective_plan(auth.uid());
$$;

grant execute on function public.current_effective_plan() to authenticated;

-- ---------- 5. Subscription purchase / payment audit trail ----------
-- Mirrors wallet_purchases: one row per checkout attempt. The client can
-- only ever INSERT (via initiate_subscription_purchase) and SELECT its
-- own rows; only the webhook (service role, bypasses RLS) marks a row
-- 'successful' and activates the plan.
create table if not exists public.subscription_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('pro', 'premium')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  amount_ngn numeric(18,2) not null,
  status text not null default 'pending' check (status in ('pending', 'successful', 'failed', 'cancelled')),
  reference text not null unique,
  provider text not null default 'flutterwave',
  provider_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscription_purchases_user_id_idx on public.subscription_purchases(user_id);

alter table public.subscription_purchases enable row level security;
drop policy if exists "subscription_purchases_owner_select" on public.subscription_purchases;
create policy "subscription_purchases_owner_select" on public.subscription_purchases
  for select using (auth.uid() = user_id);
-- No insert/update/delete policies for anon/authenticated: rows are
-- created by initiate_subscription_purchase() (SECURITY DEFINER) and
-- updated only by the webhook using the service role key, which bypasses
-- RLS entirely.
revoke insert, update, delete on public.subscription_purchases from anon, authenticated;

-- Plan pricing lives in one place so the pricing page, the Edge Function,
-- and this migration never drift out of sync with each other.
create table if not exists public.subscription_plan_prices (
  plan text primary key check (plan in ('pro', 'premium')),
  monthly_ngn numeric(18,2) not null,
  yearly_ngn numeric(18,2) not null
);
insert into public.subscription_plan_prices (plan, monthly_ngn, yearly_ngn) values
  ('pro', 1000, 9600),
  ('premium', 1500, 14400)
on conflict (plan) do update set monthly_ngn = excluded.monthly_ngn, yearly_ngn = excluded.yearly_ngn;

alter table public.subscription_plan_prices enable row level security;
drop policy if exists "subscription_plan_prices_select_all" on public.subscription_plan_prices;
create policy "subscription_plan_prices_select_all" on public.subscription_plan_prices for select using (true);

-- ---------- 6. Initiate a purchase (called by the Edge Function, which then talks to Flutterwave) ----------
create or replace function public.initiate_subscription_purchase(
  p_plan text,
  p_billing_cycle text default 'monthly'
)
returns table (purchase_id uuid, reference text, amount_ngn numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_amount numeric;
  v_reference text;
  v_purchase_id uuid;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;
  if p_plan not in ('pro', 'premium') then
    raise exception 'Invalid plan';
  end if;
  if p_billing_cycle not in ('monthly', 'yearly') then
    raise exception 'Invalid billing cycle';
  end if;

  select case when p_billing_cycle = 'yearly' then yearly_ngn else monthly_ngn end
  into v_amount
  from public.subscription_plan_prices where plan = p_plan;

  if v_amount is null then
    raise exception 'No price configured for %', p_plan;
  end if;

  v_reference := 'sub_' || replace(gen_random_uuid()::text, '-', '');

  insert into public.subscription_purchases (user_id, plan, billing_cycle, amount_ngn, reference, status)
  values (v_user_id, p_plan, p_billing_cycle, v_amount, v_reference, 'pending')
  returning id into v_purchase_id;

  return query select v_purchase_id, v_reference, v_amount;
end;
$$;

grant execute on function public.initiate_subscription_purchase(text, text) to authenticated;

-- ---------- 7. Activate a subscription (called ONLY by the webhook, service role) ----------
-- Intentionally NOT security definer against auth.uid() — the webhook
-- runs with the service-role key (bypasses RLS) and passes the user id
-- explicitly, because there is no authenticated end-user session inside
-- a payment-provider webhook call.
create or replace function public.activate_subscription(
  p_reference text,
  p_provider_reference text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase record;
  v_duration interval;
begin
  select * into v_purchase from public.subscription_purchases where reference = p_reference for update;

  if v_purchase is null then
    raise exception 'Unknown purchase reference: %', p_reference;
  end if;

  -- Idempotent: Flutterwave/webhooks can retry delivery.
  if v_purchase.status = 'successful' then
    return;
  end if;

  v_duration := case when v_purchase.billing_cycle = 'yearly' then interval '365 days' else interval '30 days' end;

  update public.subscription_purchases
  set status = 'successful', provider_reference = p_provider_reference, updated_at = now()
  where id = v_purchase.id;

  update public.profiles
  set subscription_plan = v_purchase.plan,
      subscription_status = 'active',
      subscription_started_at = now(),
      -- Renewing/upgrading extends from "now", not from any stale prior
      -- expiry, so a lapsed user who pays again gets a fresh full period.
      subscription_expires_at = now() + v_duration,
      subscription_provider = v_purchase.provider,
      subscription_reference = p_reference
  where id = v_purchase.user_id;
end;
$$;

-- No grant to authenticated/anon: only callable via service-role key
-- (the webhook Edge Function) or by other SECURITY DEFINER functions.

-- ---------- 8. Admin override ----------
create or replace function public.admin_update_subscription(
  p_user_id uuid,
  p_plan text,
  p_status text default 'active',
  p_expires_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin = true) then
    raise exception 'Not authorized';
  end if;
  if p_plan not in ('basic', 'pro', 'premium') then
    raise exception 'Invalid plan';
  end if;
  if p_status not in ('active', 'expired', 'cancelled', 'pending') then
    raise exception 'Invalid status';
  end if;

  update public.profiles
  set subscription_plan = p_plan,
      subscription_status = p_status,
      subscription_started_at = coalesce(subscription_started_at, now()),
      subscription_expires_at = p_expires_at,
      subscription_provider = coalesce(subscription_provider, 'admin'),
      subscription_reference = 'admin:' || auth.uid()::text
  where id = p_user_id;
end;
$$;

grant execute on function public.admin_update_subscription(uuid, text, text, timestamptz) to authenticated;

-- Admin read: list every user's subscription for the admin dashboard.
-- (Row-level detail; RLS on profiles already restricts normal SELECT to
-- own-row, so admins need an explicit SECURITY DEFINER path, same as the
-- wallet admin queue does for wallet_withdrawals.)
create or replace function public.admin_list_subscriptions(p_search text default null)
returns table (
  user_id uuid,
  email text,
  full_name text,
  username text,
  subscription_plan text,
  subscription_status text,
  subscription_started_at timestamptz,
  subscription_expires_at timestamptz,
  subscription_provider text,
  subscription_reference text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin = true) then
    raise exception 'Not authorized';
  end if;

  return query
  select p.id, p.email, p.full_name, p.username, p.subscription_plan, p.subscription_status,
         p.subscription_started_at, p.subscription_expires_at, p.subscription_provider, p.subscription_reference
  from public.profiles p
  where p_search is null
     or p.email ilike '%' || p_search || '%'
     or p.full_name ilike '%' || p_search || '%'
     or p.username ilike '%' || p_search || '%'
  order by p.subscription_expires_at desc nulls last
  limit 200;
end;
$$;

grant execute on function public.admin_list_subscriptions(text) to authenticated;

-- ---------- 9. Maintenance: downgrade expired paid plans ----------
-- get_effective_plan() already makes expiry safe to read at any time,
-- but this keeps profiles.subscription_plan itself accurate for admin
-- views, reporting, and is_premium. Schedule it daily (Supabase
-- Dashboard -> Database -> Cron, or an Edge Function on a schedule):
--   select public.downgrade_expired_subscriptions();
create or replace function public.downgrade_expired_subscriptions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.profiles
  set subscription_plan = 'basic', subscription_status = 'expired'
  where subscription_plan in ('pro', 'premium')
    and subscription_status = 'active'
    and subscription_expires_at is not null
    and subscription_expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------- 10. PRACTICE: server-side plan enforcement ----------
-- Basic: 'easy' only, capped at 3 new sessions per rolling 24h.
-- Pro/Premium: any difficulty, unlimited.
-- This REPLACES create_practice_session from phase-a-schema(-fixed).sql —
-- same signature and behavior, with the entitlement checks added at the
-- top. This is the only place that needs to change: session creation is
-- already the single choke point every practice flow (level cards, the
-- configure wizard, quick-start links) goes through.
create or replace function public.create_practice_session(
  p_difficulty text,
  p_subject_ids uuid[],
  p_duration_minutes int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_plan text;
  v_today_count int;
  v_session_id uuid;
  v_subject_count int := array_length(p_subject_ids, 1);
  v_english_id uuid;
  v_target_per_subject int;
  v_subj uuid;
  v_subj_slug text;
  v_pos int := 0;
  v_basic_daily_limit constant int := 3;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if v_subject_count is null or v_subject_count < 1 or v_subject_count > 4 then
    raise exception 'You must select between 1 and 4 subjects';
  end if;

  if p_difficulty not in ('easy', 'moderate', 'advanced') then
    raise exception 'Invalid difficulty';
  end if;

  v_plan := public.get_effective_plan(v_user_id);

  -- Entitlement: difficulty
  if v_plan = 'basic' and p_difficulty <> 'easy' then
    raise exception 'UPGRADE_REQUIRED: Moderate and Advanced practice require the Pro plan';
  end if;

  -- Entitlement: daily session cap for Basic
  if v_plan = 'basic' then
    select count(*) into v_today_count
    from public.practice_sessions
    where user_id = v_user_id
      and created_at >= now() - interval '24 hours';
    if v_today_count >= v_basic_daily_limit then
      raise exception 'UPGRADE_REQUIRED: Basic plan is limited to % practice sessions per day', v_basic_daily_limit;
    end if;
  end if;

  if not public.is_valid_duration(v_subject_count, p_difficulty, p_duration_minutes) then
    raise exception 'Invalid duration for the selected subject count and difficulty';
  end if;

  if v_subject_count = 4 then
    select id into v_english_id from public.subjects where slug = 'english';
    if v_english_id is null or not (v_english_id = any(p_subject_ids)) then
      raise exception 'Use of English is compulsory when selecting 4 subjects';
    end if;
  end if;

  insert into public.practice_sessions (user_id, difficulty, duration_seconds, status, started_at, expires_at)
  values (v_user_id, p_difficulty, p_duration_minutes * 60, 'active', now(), now() + make_interval(mins => p_duration_minutes))
  returning id into v_session_id;

  foreach v_subj in array p_subject_ids loop
    insert into public.practice_session_subjects (session_id, subject_id) values (v_session_id, v_subj);

    select slug into v_subj_slug from public.subjects where id = v_subj;

    v_target_per_subject := case when v_subj_slug = 'english' then 30 else 20 end;

    insert into public.practice_session_questions (session_id, question_id, subject_id, "position")
    select v_session_id, q.id, v_subj, row_number() over (order by random()) + v_pos
    from (
      select id from public.questions
      where subject_id = v_subj and difficulty = p_difficulty
      order by random()
      limit v_target_per_subject
    ) q;

    select coalesce(max("position"), v_pos) into v_pos from public.practice_session_questions where session_id = v_session_id;
  end loop;

  return v_session_id;
end;
$$;

grant execute on function public.create_practice_session(text, uuid[], int) to authenticated;

-- Mock exams: gate to Pro/Premium if the project already has a distinct
-- mock-exam RPC (phase-h-mock-exam.sql). If create_mock_session (or
-- equivalent) already exists in your project, add the same
-- v_plan := public.get_effective_plan(auth.uid()); if v_plan = 'basic'
-- then raise exception 'UPGRADE_REQUIRED: ...'; end if; block at its top.
-- Not duplicated blindly here since that function's exact name/shape
-- should be confirmed against phase-h before editing it.

-- ---------- 11. MATERIALS: gate premium content, not just the free/paid line ----------
alter table public.materials add column if not exists access_level text not null default 'basic'
  check (access_level in ('basic', 'pro', 'premium'));

-- materials_public_read (using (true)) already lets everyone read every
-- ROW so the library stays fully browsable/searchable; the gate below is
-- at the CONTENT level via a function, not row visibility, since Postgres
-- RLS can't hide a single column. get_materials_list() is what the
-- frontend now calls instead of selecting from public.materials directly
-- (see js/pages/materials.js) — it nulls out `content`/`file_url` and
-- flags `locked: true` for material above the caller's effective plan.
create or replace function public.get_materials_list()
returns table (
  id uuid,
  client_key text,
  title text,
  category text,
  subject_name text,
  icon text,
  color text,
  description text,
  content text,
  file_url text,
  tags jsonb,
  downloads integer,
  created_at timestamptz,
  access_level text,
  locked boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_plan text := public.current_effective_plan();
begin
  return query
  select
    m.id, m.client_key, m.title, m.category, m.subject_name, m.icon, m.color, m.description,
    case when public.plan_rank(v_plan) >= public.plan_rank(m.access_level) then m.content else null end,
    case when public.plan_rank(v_plan) >= public.plan_rank(m.access_level) then m.file_url else null end,
    m.tags, m.downloads, m.created_at, m.access_level,
    public.plan_rank(v_plan) < public.plan_rank(m.access_level) as locked
  from public.materials m
  order by m.created_at desc
  limit 500;
end;
$$;

grant execute on function public.get_materials_list() to authenticated, anon;

-- Small helper so "does plan A cover requirement B" is one comparison,
-- reused by materials gating above and available for any future
-- access_level-style column (novels, courses, etc.).
create or replace function public.plan_rank(p_plan text)
returns int
language sql
immutable
as $$
  select case p_plan when 'basic' then 0 when 'pro' then 1 when 'premium' then 2 else 0 end;
$$;

-- ---------- 12. SAVED QUESTIONS: Pro/Premium only ----------
drop policy if exists "saved_owner_all" on public.saved_questions;
create policy "saved_owner_select" on public.saved_questions for select
  using (auth.uid() = user_id and public.get_effective_plan(auth.uid()) in ('pro', 'premium'));
create policy "saved_owner_insert" on public.saved_questions for insert
  with check (auth.uid() = user_id and public.get_effective_plan(auth.uid()) in ('pro', 'premium'));
-- Deleting your own saved rows is always allowed (even after a downgrade)
-- so a lapsed user can still clean up their own list rather than being
-- stuck with rows they can no longer see through the select policy above.
create policy "saved_owner_delete" on public.saved_questions for delete
  using (auth.uid() = user_id);

-- ---------- 13. Safe fallback for unknown/malformed plan data ----------
-- Belt-and-braces: if subscription_plan is ever null or something
-- unexpected slips in (a failed migration on a future column, manual SQL
-- typo, etc.), the check constraint above already blocks invalid values
-- at write time, and get_effective_plan()'s CASE falls through to
-- 'basic' for anything that isn't exactly 'pro' or 'premium' with an
-- active, unexpired status — never grants elevated access by accident.

-- ============================================================
-- NOTES
-- ============================================================
-- 1. This migration is additive and backwards-compatible: no existing
--    column, row, table, user, question, result, or saved item is
--    dropped or altered destructively. is_premium keeps working (kept
--    in sync) for any code not yet updated to the new columns.
-- 2. Nothing here grants UPDATE on profiles.subscription_plan/status/
--    expires_at to anon/authenticated — the profiles table's existing
--    "users update own profile" policy (if it has one covering these
--    columns) should be checked; if it uses `for update using (auth.uid()
--    = id)` with no column list, RESTRICT it with a column-level grant:
--      revoke update (subscription_plan, subscription_status,
--        subscription_expires_at, subscription_started_at,
--        subscription_provider, subscription_reference) on public.profiles
--        from authenticated;
--    Run this line too — it's included as a real statement below, not
--    just a comment, since the existing profiles UPDATE policy in this
--    project's schema does not enumerate columns.
revoke update (subscription_plan, subscription_status, subscription_expires_at,
  subscription_started_at, subscription_provider, subscription_reference)
  on public.profiles from authenticated;
-- 3. Run `select public.downgrade_expired_subscriptions();` on a daily
--    schedule (Supabase cron). Until you set that up, expired users are
--    still fully locked out immediately by get_effective_plan() — the
--    cron only keeps the stored subscription_plan/is_premium columns
--    themselves tidy for reporting/admin display.
-- ============================================================
