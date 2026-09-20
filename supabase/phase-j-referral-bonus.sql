-- =====================================================================
-- PHASE J: REFERRAL BONUS (2,000 XP each) + SERVER-SIDE DAILY CHALLENGE XP
--
-- Run once in the Supabase SQL editor. Safe to re-run (create or replace).
-- Requires phase-e-referrals.sql and phase-i-referral-entry.sql.
-- Supersedes the _apply_referral() defined in phase-i (adds bonus_xp).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. THE BONUS AMOUNT lives in one place. Change 2000 here to change it
--    for everyone (the sign-up page, the dashboard card and the FAQ text
--    also mention the number, so update those too).
-- ---------------------------------------------------------------------
create or replace function public.referral_bonus_xp()
returns integer
language sql
immutable
as $$ select 2000 $$;

grant execute on function public.referral_bonus_xp() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. PAY THE BONUS whenever a referral is recorded, whichever way it was
--    created (sign-up code, dashboard claim, referral link). It runs
--    exactly once per referral row and pays BOTH people.
--    Then the referral milestone badges are re-checked for both.
-- ---------------------------------------------------------------------
create or replace function public.handle_referral_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set referrals_count = coalesce(referrals_count, 0) + 1
  where id = new.referrer_id;

  -- guard: never pay twice for the same referral
  if not exists (
    select 1 from public.xp_transactions
    where reference_type = 'referral' and reference_id = new.id
  ) then
    perform public.award_xp(new.referrer_id, public.referral_bonus_xp(), 'referral_bonus_referrer', 'referral', new.id);
    perform public.award_xp(new.referred_id, public.referral_bonus_xp(), 'referral_bonus_referred', 'referral', new.id);
  end if;

  perform public.check_and_award_achievements(new.referrer_id);
  perform public.check_and_award_achievements(new.referred_id);
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. _apply_referral now also reports the bonus, so the dashboard can say
--    "You earned 2,000 XP" using the real number.
-- ---------------------------------------------------------------------
create or replace function public._apply_referral(p_referred_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_referrer_id uuid;
  v_referrer_username text;
begin
  v_clean := lower(regexp_replace(btrim(coalesce(p_code, '')), '^@', ''));

  if v_clean = '' then
    return jsonb_build_object('ok', false, 'code', 'empty');
  end if;

  if v_clean !~ '^[a-z][a-z0-9_]{2,19}$' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if exists (select 1 from public.referrals where referred_id = p_referred_id) then
    return jsonb_build_object('ok', false, 'code', 'already_referred');
  end if;

  select p.id, p.username into v_referrer_id, v_referrer_username
  from public.profiles p
  where lower(p.username) = v_clean
    and coalesce(p.is_deleted, false) = false
  limit 1;

  if v_referrer_id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if v_referrer_id = p_referred_id then
    return jsonb_build_object('ok', false, 'code', 'own_code');
  end if;

  if exists (
    select 1 from public.referrals
    where referrer_id = p_referred_id and referred_id = v_referrer_id
  ) then
    return jsonb_build_object('ok', false, 'code', 'mutual');
  end if;

  begin
    insert into public.referrals (referrer_id, referred_id)
    values (v_referrer_id, p_referred_id);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'already_referred');
  end;

  return jsonb_build_object(
    'ok', true, 'code', 'success',
    'referrer_username', v_referrer_username,
    'bonus_xp', public.referral_bonus_xp()
  );
end;
$$;

revoke all on function public._apply_referral(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. DAILY CHALLENGE XP, decided by the server.
--    The dashboard used to call award_xp() itself with any amount, which
--    let anyone give anyone unlimited XP. This function checks that the
--    student really did the challenge today (Nigeria time), decides the
--    amount itself, and pays at most once per day.
-- ---------------------------------------------------------------------
create or replace function public.claim_daily_challenge(p_challenge_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today text := to_char(now() at time zone 'Africa/Lagos', 'YYYY-MM-DD');
  v_xp integer;
  v_min_sessions integer := 1;
  v_min_score numeric := null;
  v_done integer;
begin
  if v_user is null then
    return jsonb_build_object('awarded', false, 'code', 'not_authenticated');
  end if;

  -- same challenges and amounts as the dashboard
  case p_challenge_id
    when 'start_streak'    then v_xp := 15;
    when 'build_habit'     then v_xp := 15; v_min_sessions := 2;
    when 'score_50'        then v_xp := 20; v_min_score := 50;
    when 'score_70'        then v_xp := 20; v_min_score := 70;
    when 'explore_subject' then v_xp := 20;
    when 'keep_streak'     then v_xp := 20;
    else
      return jsonb_build_object('awarded', false, 'code', 'unknown_challenge');
  end case;

  -- serialise concurrent calls for the same user and day
  perform pg_advisory_xact_lock(hashtext(v_user::text || v_today));

  select count(*) filter (where v_min_score is null or r.score >= v_min_score) into v_done
  from public.practice_results r
  where r.user_id = v_user
    and (r.created_at at time zone 'Africa/Lagos')::date = (now() at time zone 'Africa/Lagos')::date;

  if v_done < v_min_sessions then
    return jsonb_build_object('awarded', false, 'code', 'not_completed');
  end if;

  if exists (
    select 1 from public.xp_transactions
    where user_id = v_user and reason like 'daily_challenge:%:' || v_today
  ) then
    return jsonb_build_object('awarded', false, 'code', 'already_claimed');
  end if;

  perform public.award_xp(v_user, v_xp, 'daily_challenge:' || p_challenge_id || ':' || v_today, 'daily_challenge', null);

  return jsonb_build_object('awarded', true, 'code', 'success', 'xp', v_xp);
end;
$$;

revoke all on function public.claim_daily_challenge(text) from public, anon;
grant execute on function public.claim_daily_challenge(text) to authenticated;
