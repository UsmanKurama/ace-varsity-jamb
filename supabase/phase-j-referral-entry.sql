-- =====================================================================
-- PHASE I: ENTER A REFERRAL CODE
-- At sign-up (optional field) or later from the dashboard.
-- A referral code is the referrer's username (letters, numbers, underscore).
--
-- Run once in the Supabase SQL editor. Safe to re-run (create or replace).
-- Requires phase-e-referrals.sql (referrals table + award triggers).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. INTERNAL HELPER: every referral rule lives here, so the sign-up
--    trigger and the dashboard claim behave identically.
--    Not callable from the API (execute is revoked below).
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
  -- accept "@Name", " name ", any letter case
  v_clean := lower(regexp_replace(btrim(coalesce(p_code, '')), '^@', ''));

  if v_clean = '' then
    return jsonb_build_object('ok', false, 'code', 'empty');
  end if;

  -- same shape as profiles_username_format_chk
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

  -- two accounts must not "refer" each other (A referred B, then B names A)
  if exists (
    select 1 from public.referrals
    where referrer_id = p_referred_id and referred_id = v_referrer_id
  ) then
    return jsonb_build_object('ok', false, 'code', 'mutual');
  end if;

  begin
    -- the existing trigger (handle_referral_insert) updates the referrer's
    -- count and awards their referral badges
    insert into public.referrals (referrer_id, referred_id)
    values (v_referrer_id, p_referred_id);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'already_referred');
  end;

  return jsonb_build_object('ok', true, 'code', 'success', 'referrer_username', v_referrer_username);
end;
$$;

revoke all on function public._apply_referral(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. CHECK A CODE (used live on the sign-up form; works before login).
--    Returns only whether the username exists and its exact spelling.
-- ---------------------------------------------------------------------
create or replace function public.check_referral_code(p_code text)
returns table (valid boolean, username text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_username text;
begin
  v_clean := lower(regexp_replace(btrim(coalesce(p_code, '')), '^@', ''));

  if v_clean !~ '^[a-z][a-z0-9_]{2,19}$' then
    return query select false, null::text;
    return;
  end if;

  select p.username into v_username
  from public.profiles p
  where lower(p.username) = v_clean
    and coalesce(p.is_deleted, false) = false
  limit 1;

  return query select (v_username is not null), v_username;
end;
$$;

revoke all on function public.check_referral_code(text) from public;
grant execute on function public.check_referral_code(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. CLAIM A CODE LATER (dashboard). Always about the logged-in user.
--    Returns {ok, code, referrer_username?}; codes: success, empty,
--    not_found, already_referred, own_code, mutual, not_authenticated.
-- ---------------------------------------------------------------------
create or replace function public.claim_referral(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 'not_authenticated');
  end if;
  return public._apply_referral(auth.uid(), p_code);
end;
$$;

revoke all on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

-- ---------------------------------------------------------------------
-- 4. HARDEN record_referral (legacy call made by the sign-up page).
--    It used to trust a caller-supplied user id and was open to anonymous
--    visitors, so anyone could attach any user to any referrer. It now only
--    works for the caller's own account.
-- ---------------------------------------------------------------------
create or replace function public.record_referral(p_referred_id uuid, p_referrer_username text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or auth.uid() <> p_referred_id then
    return false;
  end if;
  return coalesce((public._apply_referral(p_referred_id, p_referrer_username) ->> 'ok')::boolean, false);
exception when others then
  return false;
end;
$$;

revoke all on function public.record_referral(uuid, text) from public, anon;
grant execute on function public.record_referral(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. SIGN-UP TRIGGER: apply a referral code passed as user metadata.
--    Works even when email confirmation is on (no session yet), and can
--    never block account creation.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, parent_contact)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email, new.raw_user_meta_data->>'parent_contact')
  on conflict (id) do nothing;

  if nullif(btrim(coalesce(new.raw_user_meta_data->>'referral_code', '')), '') is not null then
    begin
      perform public._apply_referral(new.id, new.raw_user_meta_data->>'referral_code');
    exception when others then
      null; -- a referral problem must never stop someone signing up
    end;
  end if;

  return new;
end;
$$;
