-- ============================================================
-- PHASE I: POINTS / XP AWARDING RULES
-- ============================================================
-- Depends on phase-d-gamification.sql (award_xp(), xp_transactions,
-- profiles.xp_points) and phase-c-follows.sql (follows table + its
-- triggers). Run this once in the Supabase SQL editor, after those.
--
-- This file wires up every point-earning action the product currently
-- has no XP attached to:
--   - 35 XP  for completing a JAMB practice session
--   - 500 XP for completing a JAMB mock exam
--   - 3 XP   for viewing the syllabus overview page
--   - 10 XP  for viewing the subjects overview page
--   - 15 XP  for viewing the practice page
--   - 2 XP   for clicking/sharing a referral link
--   - 5 XP   for following another user
--   - -10 XP for unfollowing another user
--   - 3 XP   for visiting any legal page (terms, privacy, disclaimer,
--             copyright, accessibility)
--   - 5 XP   for spending 40+ seconds on any legal page
--   - 30 XP  for logging in
--
-- Practice/mock completion and follow/unfollow are awarded entirely
-- server-side, from triggers on rows the client can't fabricate
-- (practice_results, follows), so they can't be gamed by calling an
-- RPC directly.
--
-- The page-view / login / referral-click / legal-page events have no
-- natural backing row, so they're driven by an explicit RPC
-- (record_point_event) the client calls. To stop a user just calling
-- that RPC in a loop for free XP, the amounts live server-side in
-- point_rules (never trusted from the client) and every rule is
-- capped to once per WAT calendar day (optionally per-page, via
-- p_target) using the existing xp_transactions ledger as the de-dupe
-- log — the same pattern dashboard.js already uses for the daily
-- challenge bonus.
-- ============================================================

-- ---------- Catalog of client-triggerable point events ----------
create table if not exists public.point_rules (
  code text primary key,
  xp_amount integer not null,
  dedup text not null default 'once_per_day' check (dedup in ('once_per_day', 'unlimited')),
  description text
);

alter table public.point_rules enable row level security;
drop policy if exists "point_rules_select_all" on public.point_rules;
create policy "point_rules_select_all" on public.point_rules for select using (true);
-- No insert/update/delete policy for regular users — amounts are only
-- ever changed by re-running this migration.

insert into public.point_rules (code, xp_amount, dedup, description) values
  ('syllabus_overview_view', 3, 'once_per_day', 'Viewed the syllabus overview page'),
  ('subjects_overview_view', 10, 'once_per_day', 'Viewed the subjects overview page'),
  ('practice_page_view', 15, 'once_per_day', 'Viewed the practice page'),
  ('referral_link_click', 2, 'once_per_day', 'Clicked/shared their referral link'),
  ('legal_page_view', 3, 'once_per_day', 'Visited a legal page'),
  ('legal_page_engaged', 5, 'once_per_day', 'Spent 40+ seconds on a legal page'),
  ('login_bonus', 30, 'once_per_day', 'Logged in')
on conflict (code) do update set
  xp_amount = excluded.xp_amount,
  dedup = excluded.dedup,
  description = excluded.description;

-- ---------- Record a point event (called by the client) ----------
-- p_target optionally scopes the de-dupe key (e.g. which legal page),
-- so "3 XP per legal page per day" works out of the box for all five
-- legal pages independently rather than sharing one daily cap.
create or replace function public.record_point_event(p_code text, p_target text default null)
returns table (awarded boolean, xp_amount integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_rule public.point_rules%rowtype;
  v_reason text;
  v_date_key text;
  v_existing uuid;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_rule from public.point_rules where code = p_code;
  if not found then
    raise exception 'Unknown point event: %', p_code;
  end if;

  v_date_key := to_char(now() at time zone 'Africa/Lagos', 'YYYY-MM-DD');
  v_reason := p_code
    || case when p_target is not null and p_target <> '' then ':' || p_target else '' end
    || case when v_rule.dedup = 'once_per_day' then ':' || v_date_key else '' end;

  if v_rule.dedup = 'once_per_day' then
    select id into v_existing from public.xp_transactions
    where user_id = v_user_id and reason = v_reason
    limit 1;

    if v_existing is not null then
      awarded := false;
      xp_amount := 0;
      return next;
      return;
    end if;
  end if;

  perform public.award_xp(v_user_id, v_rule.xp_amount, v_reason, 'point_event', null);

  awarded := true;
  xp_amount := v_rule.xp_amount;
  return next;
end;
$$;

grant execute on function public.record_point_event(text, text) to authenticated;

-- ---------- Practice / mock completion XP ----------
-- Fires alongside the existing achievements trigger on practice_results.
-- session_type ('practice' vs 'mock') is read from practice_sessions,
-- which the client never writes directly (create_practice_session /
-- create_mock_session are both SECURITY DEFINER), so this can't be spoofed.
create or replace function public.award_practice_completion_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_type text;
  v_amount integer;
  v_reason text;
begin
  select coalesce(session_type, 'practice') into v_session_type
  from public.practice_sessions where id = new.session_id;

  if v_session_type = 'mock' then
    v_amount := 500;
    v_reason := 'mock_session_completed';
  else
    v_amount := 35;
    v_reason := 'practice_session_completed';
  end if;

  perform public.award_xp(new.user_id, v_amount, v_reason, 'practice_result', new.id);
  return new;
end;
$$;

drop trigger if exists trg_award_practice_xp on public.practice_results;
create trigger trg_award_practice_xp
  after insert on public.practice_results
  for each row execute function public.award_practice_completion_xp();

-- ---------- Follow / unfollow XP ----------
-- Re-defines the two trigger functions from phase-c-follows.sql to also
-- award/deduct XP, in the same transaction as the follow row itself so
-- counts and XP never drift apart.
create or replace function public.handle_follow_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set followers_count = coalesce(followers_count, 0) + 1 where id = new.following_id;
  update public.profiles set following_count = coalesce(following_count, 0) + 1 where id = new.follower_id;
  perform public.award_xp(new.follower_id, 5, 'follow_user', 'follow', null);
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
  perform public.award_xp(old.follower_id, -10, 'unfollow_user', 'follow', null);
  return old;
end;
$$;

-- Triggers already exist from phase-c-follows.sql (trg_follow_insert /
-- trg_follow_delete) and point at these same function names, so no need
-- to re-create them — CREATE OR REPLACE above is enough.
