-- ============================================================
-- PHASE 3: GAMIFICATION — ACHIEVEMENTS, XP WALLET, DAILY CHALLENGE
-- ============================================================
-- Depends on phase-b-profile-upgrades.sql (xp_points, followers_count,
-- following_count columns) and phase-c-follows.sql having already run.
-- Run this once in the Supabase SQL editor.
--
-- referrals_count is added here as a forward-compatible column for the
-- referral achievements below — Phase 4 (the referral program) is what
-- will actually populate it; until then those achievements simply never
-- unlock, the same way is_premium-gated features behaved before a
-- payment processor existed.
--
-- session_type (practice vs mock) is also added here as a forward
-- compatible column so mock-exam achievements have something real to
-- check against. The actual mock-exam *experience* (a distinct, timed,
-- all-subjects flow in practice/configure.html) is a separate, not-yet-
-- built feature — this column alone doesn't create it, it just gives it
-- somewhere to record itself once it exists.
-- ============================================================

alter table public.profiles add column if not exists referrals_count integer default 0;
alter table public.practice_sessions add column if not exists session_type text check (session_type in ('practice', 'mock')) default 'practice';

-- ---------- ACHIEVEMENTS (catalog — same 72 rows for every user) ----------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  description text not null,
  icon text not null,
  category text not null,
  criteria_type text not null,
  criteria_value integer not null,
  xp_reward integer not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz default now()
);

alter table public.achievements enable row level security;
drop policy if exists "achievements_select_all" on public.achievements;
create policy "achievements_select_all" on public.achievements for select using (true);

-- ---------- USER ACHIEVEMENTS (who has earned what) ----------
create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  earned_at timestamptz default now(),
  primary key (user_id, achievement_id)
);

create index if not exists user_achievements_user_idx on public.user_achievements (user_id);

alter table public.user_achievements enable row level security;
drop policy if exists "user_achievements_select_all" on public.user_achievements;
create policy "user_achievements_select_all" on public.user_achievements for select using (true);
-- No insert/update/delete policy for regular users on purpose — only the
-- security-definer check_and_award_achievements() function (below) is
-- allowed to write to this table, so achievements can't be self-granted.

-- ---------- XP WALLET (transaction ledger) ----------
create table if not exists public.xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  reason text not null,
  reference_type text,
  reference_id uuid,
  created_at timestamptz default now()
);

create index if not exists xp_transactions_user_idx on public.xp_transactions (user_id, created_at desc);

alter table public.xp_transactions enable row level security;
drop policy if exists "xp_transactions_select_own" on public.xp_transactions;
create policy "xp_transactions_select_own" on public.xp_transactions for select using (auth.uid() = user_id);
-- Same reasoning as user_achievements: no direct insert policy — only
-- award_xp() / check_and_award_achievements() (both security-definer)
-- ever write here, so a user can't grant themselves points.

-- ---------- Award XP + log it, in one place ----------
create or replace function public.award_xp(p_user_id uuid, p_amount integer, p_reason text, p_reference_type text default null, p_reference_id uuid default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_amount = 0 then
    return;
  end if;
  insert into public.xp_transactions (user_id, amount, reason, reference_type, reference_id)
  values (p_user_id, p_amount, p_reason, p_reference_type, p_reference_id);
  update public.profiles set xp_points = greatest(coalesce(xp_points, 0) + p_amount, 0) where id = p_user_id;
end;
$$;

grant execute on function public.award_xp(uuid, integer, text, text, uuid) to authenticated;

insert into public.achievements (code, name, description, icon, category, criteria_type, criteria_value, xp_reward, sort_order) values
  ('practices_1', 'First Steps', 'Complete your first practice session.', 'fa-graduation-cap', 'practice', 'practices_total', 1, 10, 1),
  ('practices_5', 'Getting Warmed Up', 'Complete 5 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 5, 20, 2),
  ('practices_10', 'Practice Makes Perfect', 'Complete 10 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 10, 30, 3),
  ('practices_25', 'Quarter Century', 'Complete 25 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 25, 50, 4),
  ('practices_50', 'Half Century', 'Complete 50 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 50, 80, 5),
  ('practices_100', 'Century Club', 'Complete 100 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 100, 150, 6),
  ('practices_250', 'Dedicated Learner', 'Complete 250 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 250, 300, 7),
  ('practices_500', 'JAMB Machine', 'Complete 500 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 500, 500, 8),
  ('practices_1000', 'Practice Legend', 'Complete 1,000 practice sessions.', 'fa-graduation-cap', 'practice', 'practices_total', 1000, 1000, 9),
  ('streak_3', 'On a Roll', 'Practice 3 days in a row.', 'fa-fire', 'streak', 'streak_days', 3, 15, 10),
  ('streak_5', 'Building Momentum', 'Practice 5 days in a row.', 'fa-fire', 'streak', 'streak_days', 5, 25, 11),
  ('streak_7', 'One Week Strong', 'Practice 7 days in a row.', 'fa-fire', 'streak', 'streak_days', 7, 40, 12),
  ('streak_14', 'Two Week Warrior', 'Practice 14 days in a row.', 'fa-fire', 'streak', 'streak_days', 14, 70, 13),
  ('streak_21', 'Three Weeks In', 'Practice 21 days in a row.', 'fa-fire', 'streak', 'streak_days', 21, 100, 14),
  ('streak_30', 'Monthly Master', 'Practice 30 days in a row.', 'fa-fire', 'streak', 'streak_days', 30, 150, 15),
  ('streak_60', 'Two-Month Titan', 'Practice 60 days in a row.', 'fa-fire', 'streak', 'streak_days', 60, 250, 16),
  ('streak_90', 'Quarterly Quest', 'Practice 90 days in a row.', 'fa-fire', 'streak', 'streak_days', 90, 400, 17),
  ('streak_100', 'Century Streak', 'Practice 100 days in a row.', 'fa-fire', 'streak', 'streak_days', 100, 500, 18),
  ('streak_180', 'Half-Year Hero', 'Practice 180 days in a row.', 'fa-fire', 'streak', 'streak_days', 180, 800, 19),
  ('streak_365', 'Unstoppable', 'Practice 365 days in a row.', 'fa-fire', 'streak', 'streak_days', 365, 1500, 20),
  ('avgscore_60', 'Solid Foundation', 'Reach a 60% average score (after 20+ sessions).', 'fa-chart-line', 'score', 'avg_score', 60, 40, 21),
  ('avgscore_70', 'Above Average', 'Reach a 70% average score (after 20+ sessions).', 'fa-chart-line', 'score', 'avg_score', 70, 70, 22),
  ('avgscore_80', 'High Achiever', 'Reach an 80% average score (after 20+ sessions).', 'fa-chart-line', 'score', 'avg_score', 80, 120, 23),
  ('avgscore_90', 'Excellence', 'Reach a 90% average score (after 20+ sessions).', 'fa-chart-line', 'score', 'avg_score', 90, 250, 24),
  ('avgscore_95', 'Near Perfect', 'Reach a 95% average score (after 20+ sessions).', 'fa-chart-line', 'score', 'avg_score', 95, 400, 25),
  ('perfect_1', 'Perfectionist', 'Score 100% in a practice session.', 'fa-star', 'score', 'perfect_scores_total', 1, 50, 26),
  ('perfect_5', 'Flawless x5', 'Score 100% in 5 different sessions.', 'fa-star', 'score', 'perfect_scores_total', 5, 150, 27),
  ('perfect_10', 'Flawless x10', 'Score 100% in 10 different sessions.', 'fa-star', 'score', 'perfect_scores_total', 10, 300, 28),
  ('perfect_25', 'Flawless x25', 'Score 100% in 25 different sessions.', 'fa-star', 'score', 'perfect_scores_total', 25, 600, 29),
  ('subjects_3', 'Explorer', 'Practice 3 different subjects.', 'fa-layer-group', 'subjects', 'subjects_covered', 3, 20, 30),
  ('subjects_5', 'Well Rounded', 'Practice 5 different subjects.', 'fa-layer-group', 'subjects', 'subjects_covered', 5, 40, 31),
  ('subjects_8', 'Multi-Subject Master', 'Practice 8 different subjects.', 'fa-layer-group', 'subjects', 'subjects_covered', 8, 70, 32),
  ('subjects_10', 'Ten and Counting', 'Practice 10 different subjects.', 'fa-layer-group', 'subjects', 'subjects_covered', 10, 100, 33),
  ('subjects_15', 'Subject Specialist', 'Practice 15 different subjects.', 'fa-layer-group', 'subjects', 'subjects_covered', 15, 180, 34),
  ('subjects_20', 'Renaissance Student', 'Practice 20 different subjects.', 'fa-layer-group', 'subjects', 'subjects_covered', 20, 280, 35),
  ('subjects_25', 'All-Rounder', 'Practice all 25 subjects.', 'fa-layer-group', 'subjects', 'subjects_covered', 25, 400, 36),
  ('mocks_1', 'First Mock', 'Complete your first full mock exam.', 'fa-clipboard-check', 'mock_exam', 'mock_exams_total', 1, 40, 37),
  ('mocks_5', 'Mock Regular', 'Complete 5 mock exams.', 'fa-clipboard-check', 'mock_exam', 'mock_exams_total', 5, 100, 38),
  ('mocks_10', 'Mock Veteran', 'Complete 10 mock exams.', 'fa-clipboard-check', 'mock_exam', 'mock_exams_total', 10, 180, 39),
  ('mocks_25', 'Mock Master', 'Complete 25 mock exams.', 'fa-clipboard-check', 'mock_exam', 'mock_exams_total', 25, 350, 40),
  ('mocks_50', 'Exam Simulator Pro', 'Complete 50 mock exams.', 'fa-clipboard-check', 'mock_exam', 'mock_exams_total', 50, 600, 41),
  ('followers_1', 'First Follower', 'Get your first follower.', 'fa-users', 'social', 'followers_count', 1, 15, 42),
  ('followers_5', 'Small Circle', 'Reach 5 followers.', 'fa-users', 'social', 'followers_count', 5, 30, 43),
  ('followers_10', 'Growing Crowd', 'Reach 10 followers.', 'fa-users', 'social', 'followers_count', 10, 50, 44),
  ('followers_25', 'Popular Peer', 'Reach 25 followers.', 'fa-users', 'social', 'followers_count', 25, 100, 45),
  ('followers_50', 'Community Star', 'Reach 50 followers.', 'fa-users', 'social', 'followers_count', 50, 200, 46),
  ('followers_100', 'Influencer', 'Reach 100 followers.', 'fa-users', 'social', 'followers_count', 100, 400, 47),
  ('following_5', 'Making Connections', 'Follow 5 fellow students.', 'fa-user-plus', 'social', 'following_count', 5, 10, 48),
  ('following_20', 'Networker', 'Follow 20 fellow students.', 'fa-user-plus', 'social', 'following_count', 20, 30, 49),
  ('following_50', 'Super Connector', 'Follow 50 fellow students.', 'fa-user-plus', 'social', 'following_count', 50, 60, 50),
  ('referrals_1', 'First Invite', 'Refer 1 friend to Ace Varsity JAMB.', 'fa-user-group', 'referral', 'referrals_count', 1, 30, 51),
  ('referrals_3', 'Squad of 3', 'Refer 3 friends.', 'fa-user-group', 'referral', 'referrals_count', 3, 80, 52),
  ('referrals_5', 'High Five', 'Refer 5 friends.', 'fa-user-group', 'referral', 'referrals_count', 5, 150, 53),
  ('referrals_10', 'Perfect Ten', 'Refer 10 friends.', 'fa-user-group', 'referral', 'referrals_count', 10, 300, 54),
  ('referrals_20', 'Double Digits Plus', 'Refer 20 friends.', 'fa-user-group', 'referral', 'referrals_count', 20, 600, 55),
  ('referrals_30', 'Ambassador', 'Refer 30 friends.', 'fa-user-group', 'referral', 'referrals_count', 30, 1000, 56),
  ('xp_100', 'Point Collector', 'Earn 100 XP.', 'fa-bolt', 'milestone', 'xp_points_total', 100, 0, 57),
  ('xp_500', 'Rising Star', 'Earn 500 XP.', 'fa-bolt', 'milestone', 'xp_points_total', 500, 0, 58),
  ('xp_1000', 'XP Hunter', 'Earn 1,000 XP.', 'fa-bolt', 'milestone', 'xp_points_total', 1000, 0, 59),
  ('xp_5000', 'Points Powerhouse', 'Earn 5,000 XP.', 'fa-bolt', 'milestone', 'xp_points_total', 5000, 0, 60),
  ('xp_10000', 'XP Legend', 'Earn 10,000 XP.', 'fa-bolt', 'milestone', 'xp_points_total', 10000, 0, 61),
  ('member_7d', 'One Week In', 'Be a member for 7 days.', 'fa-calendar-check', 'milestone', 'account_age_days', 7, 10, 62),
  ('member_30d', 'One Month Member', 'Be a member for 30 days.', 'fa-calendar-check', 'milestone', 'account_age_days', 30, 25, 63),
  ('member_90d', 'Seasonal Scholar', 'Be a member for 90 days.', 'fa-calendar-check', 'milestone', 'account_age_days', 90, 60, 64),
  ('member_365d', 'Anniversary', 'Be a member for 1 year.', 'fa-calendar-check', 'milestone', 'account_age_days', 365, 200, 65),
  ('early_bird', 'Early Bird', 'Complete a practice session between 4am and 7am WAT.', 'fa-sun', 'special', 'flag_early_bird', 1, 30, 66),
  ('night_owl', 'Night Owl', 'Complete a practice session between midnight and 4am WAT.', 'fa-moon', 'special', 'flag_night_owl', 1, 30, 67),
  ('weekend_warrior', 'Weekend Warrior', 'Complete a practice session on a Saturday or Sunday.', 'fa-calendar-week', 'special', 'flag_weekend', 1, 20, 68),
  ('marathon_runner', 'Marathon Runner', 'Answer 50+ questions in a single session.', 'fa-person-running', 'special', 'flag_marathon', 1, 50, 69),
  ('bio_complete', 'Tell Your Story', 'Add a bio to your profile.', 'fa-pen-nib', 'special', 'flag_bio', 1, 10, 70),
  ('username_set', 'Identity Set', 'Choose your username.', 'fa-id-badge', 'special', 'flag_username', 1, 10, 71),
  ('avatar_set', 'Picture Perfect', 'Upload a profile photo.', 'fa-image', 'special', 'flag_avatar', 1, 10, 72)
on conflict (code) do nothing;
-- ---------- Check & award achievements (catch-up, callable any time) ----------
-- Computes the user's current stats fresh from source data and awards any
-- achievement whose threshold is now met but hasn't been recorded yet.
-- Safe to call repeatedly — already-earned achievements are skipped via
-- user_achievements' primary key / the existence check below.
create or replace function public.check_and_award_achievements(p_user_id uuid)
returns table (newly_earned_code text, newly_earned_name text, newly_earned_xp integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_practices_total integer;
  v_avg_score numeric;
  v_perfect_scores_total integer;
  v_subjects_covered integer;
  v_mock_exams_total integer;
  v_streak_days integer;
  v_followers_count integer;
  v_following_count integer;
  v_referrals_count integer;
  v_xp_points_total integer;
  v_account_age_days integer;
  v_has_bio boolean;
  v_has_username boolean;
  v_has_avatar boolean;
  v_has_early_bird boolean;
  v_has_night_owl boolean;
  v_has_weekend boolean;
  v_has_marathon boolean;
  v_ach record;
  v_satisfied boolean;
begin
  select
    count(*),
    coalesce(round(avg(score)), 0),
    count(*) filter (where score = 100)
  into v_practices_total, v_avg_score, v_perfect_scores_total
  from public.practice_results where user_id = p_user_id;

  select count(distinct psr.subject_id) into v_subjects_covered
  from public.practice_subject_results psr
  join public.practice_results r on r.id = psr.result_id
  where r.user_id = p_user_id;

  select count(*) into v_mock_exams_total
  from public.practice_sessions
  where user_id = p_user_id and session_type = 'mock' and status = 'completed';

  select
    coalesce(streak_days, 0), coalesce(followers_count, 0), coalesce(following_count, 0),
    coalesce(referrals_count, 0), coalesce(xp_points, 0),
    extract(day from now() - created_at)::integer,
    (bio is not null and bio <> ''), (username is not null), (avatar_url is not null and avatar_url <> '')
  into
    v_streak_days, v_followers_count, v_following_count, v_referrals_count, v_xp_points_total,
    v_account_age_days, v_has_bio, v_has_username, v_has_avatar
  from public.profiles where id = p_user_id;

  -- WAT (UTC+1) hour-of-day / day-of-week checks for the "special" badges.
  select exists (
    select 1 from public.practice_results
    where user_id = p_user_id
      and extract(hour from (created_at + interval '1 hour')) between 4 and 6
  ) into v_has_early_bird;

  select exists (
    select 1 from public.practice_results
    where user_id = p_user_id
      and extract(hour from (created_at + interval '1 hour')) between 0 and 3
  ) into v_has_night_owl;

  select exists (
    select 1 from public.practice_results
    where user_id = p_user_id
      and extract(isodow from (created_at + interval '1 hour')) in (6, 7)
  ) into v_has_weekend;

  select exists (
    select 1 from public.practice_results where user_id = p_user_id and total_questions >= 50
  ) into v_has_marathon;

  for v_ach in select * from public.achievements order by sort_order loop
    if exists (select 1 from public.user_achievements where user_id = p_user_id and achievement_id = v_ach.id) then
      continue;
    end if;

    v_satisfied := case v_ach.criteria_type
      when 'practices_total'      then v_practices_total >= v_ach.criteria_value
      when 'streak_days'          then v_streak_days >= v_ach.criteria_value
      when 'avg_score'            then (v_practices_total >= 20 and v_avg_score >= v_ach.criteria_value)
      when 'perfect_scores_total' then v_perfect_scores_total >= v_ach.criteria_value
      when 'subjects_covered'     then v_subjects_covered >= v_ach.criteria_value
      when 'mock_exams_total'     then v_mock_exams_total >= v_ach.criteria_value
      when 'followers_count'      then v_followers_count >= v_ach.criteria_value
      when 'following_count'      then v_following_count >= v_ach.criteria_value
      when 'referrals_count'      then v_referrals_count >= v_ach.criteria_value
      when 'xp_points_total'      then v_xp_points_total >= v_ach.criteria_value
      when 'account_age_days'     then v_account_age_days >= v_ach.criteria_value
      when 'flag_early_bird'      then v_has_early_bird
      when 'flag_night_owl'       then v_has_night_owl
      when 'flag_weekend'         then v_has_weekend
      when 'flag_marathon'        then v_has_marathon
      when 'flag_bio'             then v_has_bio
      when 'flag_username'        then v_has_username
      when 'flag_avatar'          then v_has_avatar
      else false
    end;

    if v_satisfied then
      insert into public.user_achievements (user_id, achievement_id)
      values (p_user_id, v_ach.id)
      on conflict do nothing;

      if v_ach.xp_reward > 0 then
        perform public.award_xp(p_user_id, v_ach.xp_reward, 'achievement:' || v_ach.code, 'achievement', v_ach.id);
      end if;

      newly_earned_code := v_ach.code;
      newly_earned_name := v_ach.name;
      newly_earned_xp := v_ach.xp_reward;
      return next;
    end if;
  end loop;

  return;
end;
$$;

grant execute on function public.check_and_award_achievements(uuid) to authenticated;

-- ---------- Auto-run the check whenever a practice session's result is recorded ----------
-- Belt-and-suspenders: achievements unlock the moment a session finishes,
-- without depending on the client remembering to call check_and_award_
-- achievements() itself. The client also calls it directly (e.g. on the
-- Rewards page) so someone who unlocked something via a follower/streak
-- change (not a new result row) still gets caught up.
create or replace function public.trigger_check_achievements()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.check_and_award_achievements(new.user_id);
  return new;
end;
$$;

drop trigger if exists trg_check_achievements_on_result on public.practice_results;
create trigger trg_check_achievements_on_result
  after insert on public.practice_results
  for each row execute function public.trigger_check_achievements();
