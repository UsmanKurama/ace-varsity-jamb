-- ============================================================
-- PHASE K: ACE VARSITY COIN (AC) WALLET SYSTEM
-- ============================================================
-- Depends on: phase-b-profile-upgrades.sql (profiles.username),
-- phase-d-gamification.sql (profiles.xp_points, award_xp()).
-- Run once in the Supabase SQL editor, after those.
--
-- Design:
--   - wallets.available_ac / pending_ac / locked_ac are the only
--     balance columns; nothing else in the app should ever set a
--     balance directly. Every change flows through one of the
--     functions below, inside a single transaction, so the balance
--     and its wallet_ledger trail never disagree.
--   - wallet_ledger is an append-only audit trail: one row per
--     debit/credit, carrying balance_before/after, so a balance can
--     always be reconstructed and verified independently of the
--     wallets table.
--   - wallet_transactions is the user-facing record (one row per
--     "thing that happened": a send, a buy, a withdrawal...).
--   - Client code NEVER writes to wallets, wallet_ledger,
--     wallet_transactions, wallet_purchases or wallet_withdrawals
--     directly — RLS only grants SELECT. All writes happen inside
--     SECURITY DEFINER functions, which is where every balance
--     check, lock and idempotency guard lives.
-- ============================================================

-- ---------- Admin flag (needed by admin_process_withdrawal) ----------
alter table public.profiles add column if not exists is_admin boolean not null default false;

-- ---------- Wallet-wide configuration (singleton row) ----------
create table if not exists public.wallet_config (
  id integer primary key default 1 check (id = 1),
  ac_to_ngn_rate numeric(18,4) not null default 1,       -- 1 AC = ₦ac_to_ngn_rate
  points_per_ac integer not null default 100,             -- 100 points = 1 AC
  send_fee_ac numeric(18,2) not null default 0,
  withdrawal_fee_percent numeric(5,2) not null default 0, -- e.g. 2.00 = 2%
  min_withdrawal_ac numeric(18,2) not null default 100,
  updated_at timestamptz not null default now()
);
insert into public.wallet_config (id) values (1) on conflict (id) do nothing;

alter table public.wallet_config enable row level security;
drop policy if exists "wallet_config_select_all" on public.wallet_config;
create policy "wallet_config_select_all" on public.wallet_config for select using (true);

-- ---------- Wallets ----------
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  wallet_identifier text not null unique, -- derived from username, used in QR payloads
  available_ac numeric(18,2) not null default 0 check (available_ac >= 0),
  pending_ac numeric(18,2) not null default 0 check (pending_ac >= 0),
  locked_ac numeric(18,2) not null default 0 check (locked_ac >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wallets_user_id_idx on public.wallets(user_id);

alter table public.wallets enable row level security;
drop policy if exists "wallets_select_own" on public.wallets;
create policy "wallets_select_own" on public.wallets for select using (user_id = auth.uid());
-- No insert/update/delete policies: balances only ever change via functions below.

-- ---------- Transactions (user-facing ledger of "things that happened") ----------
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('send','receive','deposit','buy','withdrawal','conversion','refund','adjustment')),
  status text not null default 'pending' check (status in ('pending','processing','successful','failed','declined','cancelled','expired')),
  amount_ac numeric(18,2) not null,
  amount_ngn numeric(18,2),
  fee_ac numeric(18,2) not null default 0,
  fee_ngn numeric(18,2) not null default 0,
  reference text not null unique,
  external_reference text,
  counterparty_user_id uuid references public.profiles(id),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wallet_transactions_user_id_idx on public.wallet_transactions(user_id, created_at desc);
create index if not exists wallet_transactions_external_ref_idx on public.wallet_transactions(external_reference);

alter table public.wallet_transactions enable row level security;
drop policy if exists "wallet_transactions_select_own" on public.wallet_transactions;
create policy "wallet_transactions_select_own" on public.wallet_transactions
  for select using (user_id = auth.uid() or counterparty_user_id = auth.uid());

-- ---------- Ledger (append-only audit trail, one row per debit/credit) ----------
create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  transaction_id uuid not null references public.wallet_transactions(id) on delete cascade,
  entry_type text not null check (entry_type in ('debit','credit')),
  amount_ac numeric(18,2) not null check (amount_ac > 0),
  balance_before numeric(18,2) not null,
  balance_after numeric(18,2) not null,
  created_at timestamptz not null default now()
);
create index if not exists wallet_ledger_wallet_id_idx on public.wallet_ledger(wallet_id, created_at desc);
-- One ledger entry per (transaction, wallet, direction) — blocks a webhook or
-- retried call from posting the same debit/credit twice.
create unique index if not exists wallet_ledger_dedupe_idx
  on public.wallet_ledger (transaction_id, wallet_id, entry_type);

alter table public.wallet_ledger enable row level security;
drop policy if exists "wallet_ledger_select_own" on public.wallet_ledger;
create policy "wallet_ledger_select_own" on public.wallet_ledger for select using (user_id = auth.uid());

-- ---------- Purchases (fiat -> AC via Flutterwave) ----------
create table if not exists public.wallet_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  transaction_id uuid not null references public.wallet_transactions(id) on delete cascade,
  amount_ngn numeric(18,2) not null check (amount_ngn > 0),
  amount_ac numeric(18,2) not null check (amount_ac > 0),
  exchange_rate numeric(18,4) not null,
  reference text not null unique,           -- our reference, sent to Flutterwave as tx_ref
  flutterwave_tx_id text,                    -- Flutterwave's numeric transaction id, set at verify time
  status text not null default 'pending' check (status in ('pending','processing','successful','failed','cancelled','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists wallet_purchases_flw_tx_id_idx on public.wallet_purchases(flutterwave_tx_id) where flutterwave_tx_id is not null;

alter table public.wallet_purchases enable row level security;
drop policy if exists "wallet_purchases_select_own" on public.wallet_purchases;
create policy "wallet_purchases_select_own" on public.wallet_purchases for select using (user_id = auth.uid());

-- ---------- Withdrawals ----------
create table if not exists public.wallet_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  transaction_id uuid not null references public.wallet_transactions(id) on delete cascade,
  amount_ac numeric(18,2) not null check (amount_ac > 0),
  amount_ngn numeric(18,2) not null,
  fee_ac numeric(18,2) not null default 0,
  net_ac numeric(18,2) not null,
  bank_name text not null,
  account_number text not null,
  account_name text not null,
  status text not null default 'pending_review' check (status in ('pending_review','processing','successful','declined')),
  admin_note text,
  processed_by uuid references public.profiles(id),
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists wallet_withdrawals_status_idx on public.wallet_withdrawals(status, created_at);

alter table public.wallet_withdrawals enable row level security;
drop policy if exists "wallet_withdrawals_select_own" on public.wallet_withdrawals;
create policy "wallet_withdrawals_select_own" on public.wallet_withdrawals for select using (user_id = auth.uid());
-- Admins can see every withdrawal, for the admin queue.
drop policy if exists "wallet_withdrawals_select_admin" on public.wallet_withdrawals;
create policy "wallet_withdrawals_select_admin" on public.wallet_withdrawals
  for select using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

-- ============================================================
-- HELPERS
-- ============================================================

create or replace function public.wallet_reference(p_prefix text)
returns text
language sql
as $$
  select 'ACE-' || p_prefix || '-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
$$;

-- Lazily creates a wallet the first time a user needs one (send/receive/
-- convert/buy/withdraw). Idempotent, locks the row for the rest of the
-- caller's transaction so concurrent first-touches can't race.
create or replace function public.wallet_get_or_create(p_user_id uuid)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets;
  v_username text;
begin
  select * into v_wallet from public.wallets where user_id = p_user_id for update;
  if found then
    return v_wallet;
  end if;

  select username into v_username from public.profiles where id = p_user_id;
  if v_username is null then
    raise exception 'Cannot create a wallet before a username is set';
  end if;

  insert into public.wallets (user_id, wallet_identifier)
  values (p_user_id, lower(v_username))
  returning * into v_wallet;

  return v_wallet;
end;
$$;
grant execute on function public.wallet_get_or_create(uuid) to authenticated;

-- Recipient lookup for the Send flow. Returns only what the sender needs
-- to see, never balances or private fields.
create or replace function public.wallet_find_recipient(p_username text)
returns table (user_id uuid, username text, full_name text, avatar_url text)
language sql
security definer
set search_path = public
as $$
  select p.id, p.username, p.full_name, p.avatar_url
  from public.profiles p
  where lower(p.username) = lower(trim(leading '@' from p_username))
    and p.id <> auth.uid()
  limit 1;
$$;
grant execute on function public.wallet_find_recipient(text) to authenticated;

-- ============================================================
-- CONVERT: points -> AC
-- ============================================================
create or replace function public.wallet_convert_points(p_points integer)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_points_per_ac integer;
  v_wallet public.wallets;
  v_current_points integer;
  v_ac numeric(18,2);
  v_txn public.wallet_transactions;
  v_balance_before numeric(18,2);
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_points is null or p_points <= 0 then raise exception 'Enter a positive number of points'; end if;

  select points_per_ac into v_points_per_ac from public.wallet_config where id = 1;
  v_ac := round(p_points::numeric / v_points_per_ac, 2);
  if v_ac <= 0 then
    raise exception 'That is not enough points to convert to AC (100 points = 1 AC)';
  end if;

  -- Lock the profile row so a concurrent conversion can't double-spend points.
  select xp_points into v_current_points from public.profiles where id = v_user_id for update;
  if coalesce(v_current_points, 0) < p_points then
    raise exception 'Insufficient points balance';
  end if;

  v_wallet := public.wallet_get_or_create(v_user_id);

  insert into public.wallet_transactions (user_id, type, status, amount_ac, amount_ngn, reference, description)
  values (v_user_id, 'conversion', 'successful', v_ac, null, public.wallet_reference('CONV'),
          p_points || ' points converted to AC')
  returning * into v_txn;

  -- Deduct points (award_xp clamps at 0, but we already verified sufficiency above).
  perform public.award_xp(v_user_id, -p_points, 'wallet_conversion:' || v_txn.reference, 'wallet_transaction', v_txn.id);

  v_balance_before := v_wallet.available_ac;
  update public.wallets set available_ac = available_ac + v_ac, updated_at = now()
    where id = v_wallet.id returning available_ac into v_wallet.available_ac;

  insert into public.wallet_ledger (wallet_id, user_id, transaction_id, entry_type, amount_ac, balance_before, balance_after)
  values (v_wallet.id, v_user_id, v_txn.id, 'credit', v_ac, v_balance_before, v_wallet.available_ac);

  return v_txn;
end;
$$;
grant execute on function public.wallet_convert_points(integer) to authenticated;

-- ============================================================
-- SEND: AC between two users
-- ============================================================
create or replace function public.wallet_send(p_to_username text, p_amount_ac numeric)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender_id uuid := auth.uid();
  v_receiver_id uuid;
  v_fee numeric(18,2);
  v_sender_wallet public.wallets;
  v_receiver_wallet public.wallets;
  v_first_id uuid; v_second_id uuid;
  v_txn public.wallet_transactions;
  v_bal_before numeric(18,2);
begin
  if v_sender_id is null then raise exception 'Not authenticated'; end if;
  if p_amount_ac is null or p_amount_ac <= 0 then raise exception 'Enter a positive amount'; end if;

  select id into v_receiver_id from public.profiles where lower(username) = lower(trim(leading '@' from p_to_username));
  if v_receiver_id is null then raise exception 'Recipient not found'; end if;
  if v_receiver_id = v_sender_id then raise exception 'You cannot send AC to yourself'; end if;

  select send_fee_ac into v_fee from public.wallet_config where id = 1;

  v_sender_wallet := public.wallet_get_or_create(v_sender_id);
  v_receiver_wallet := public.wallet_get_or_create(v_receiver_id);

  -- Lock both wallet rows in a fixed order (by id) to avoid deadlocks when
  -- two sends cross each other in opposite directions.
  if v_sender_wallet.id < v_receiver_wallet.id then
    v_first_id := v_sender_wallet.id; v_second_id := v_receiver_wallet.id;
  else
    v_first_id := v_receiver_wallet.id; v_second_id := v_sender_wallet.id;
  end if;
  perform 1 from public.wallets where id = v_first_id for update;
  perform 1 from public.wallets where id = v_second_id for update;

  select * into v_sender_wallet from public.wallets where id = v_sender_wallet.id;
  select * into v_receiver_wallet from public.wallets where id = v_receiver_wallet.id;

  if v_sender_wallet.available_ac < (p_amount_ac + v_fee) then
    raise exception 'Insufficient AC balance';
  end if;

  insert into public.wallet_transactions
    (user_id, type, status, amount_ac, fee_ac, reference, counterparty_user_id, description)
  values
    (v_sender_id, 'send', 'successful', p_amount_ac, v_fee, public.wallet_reference('SEND'), v_receiver_id,
     'Sent to @' || (select username from public.profiles where id = v_receiver_id))
  returning * into v_txn;

  v_bal_before := v_sender_wallet.available_ac;
  update public.wallets set available_ac = available_ac - (p_amount_ac + v_fee), updated_at = now()
    where id = v_sender_wallet.id returning available_ac into v_sender_wallet.available_ac;
  insert into public.wallet_ledger (wallet_id, user_id, transaction_id, entry_type, amount_ac, balance_before, balance_after)
  values (v_sender_wallet.id, v_sender_id, v_txn.id, 'debit', p_amount_ac + v_fee, v_bal_before, v_sender_wallet.available_ac);

  v_bal_before := v_receiver_wallet.available_ac;
  update public.wallets set available_ac = available_ac + p_amount_ac, updated_at = now()
    where id = v_receiver_wallet.id returning available_ac into v_receiver_wallet.available_ac;
  insert into public.wallet_ledger (wallet_id, user_id, transaction_id, entry_type, amount_ac, balance_before, balance_after)
  values (v_receiver_wallet.id, v_receiver_id, v_txn.id, 'credit', p_amount_ac, v_bal_before, v_receiver_wallet.available_ac);

  -- Mirror transaction row for the receiver's own history ("Received from @sender").
  insert into public.wallet_transactions
    (user_id, type, status, amount_ac, reference, external_reference, counterparty_user_id, description)
  values
    (v_receiver_id, 'receive', 'successful', p_amount_ac,
     public.wallet_reference('RECV'), v_txn.reference, v_sender_id,
     'Received from @' || (select username from public.profiles where id = v_sender_id));

  return v_txn;
end;
$$;
grant execute on function public.wallet_send(text, numeric) to authenticated;

-- ============================================================
-- BUY: create a pending purchase (Flutterwave payment is created
-- and later verified by the wallet-buy-initiate / flutterwave-webhook
-- Edge Functions — this function only ever records intent).
-- ============================================================
create or replace function public.wallet_create_purchase(p_amount_ngn numeric)
returns public.wallet_purchases
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_rate numeric(18,4);
  v_ac numeric(18,2);
  v_txn public.wallet_transactions;
  v_purchase public.wallet_purchases;
  v_ref text;
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_amount_ngn is null or p_amount_ngn <= 0 then raise exception 'Enter a positive amount'; end if;

  select ac_to_ngn_rate into v_rate from public.wallet_config where id = 1;
  v_ac := round(p_amount_ngn / v_rate, 2);
  v_ref := public.wallet_reference('AC');

  perform public.wallet_get_or_create(v_user_id);

  insert into public.wallet_transactions (user_id, type, status, amount_ac, amount_ngn, reference, description)
  values (v_user_id, 'buy', 'pending', v_ac, p_amount_ngn, v_ref, 'Buy AC via Flutterwave')
  returning * into v_txn;

  insert into public.wallet_purchases (user_id, transaction_id, amount_ngn, amount_ac, exchange_rate, reference, status)
  values (v_user_id, v_txn.id, p_amount_ngn, v_ac, v_rate, v_ref, 'pending')
  returning * into v_purchase;

  return v_purchase;
end;
$$;
grant execute on function public.wallet_create_purchase(numeric) to authenticated;

-- Called ONLY by the flutterwave-webhook Edge Function, with the
-- service-role key, after it has independently verified the payment
-- with Flutterwave's own /transactions/:id/verify endpoint. Never
-- reachable by a browser client (see grants at the bottom of this file).
create or replace function public.wallet_credit_purchase(
  p_reference text, p_flutterwave_tx_id text, p_verified_amount_ngn numeric, p_status text
)
returns public.wallet_purchases
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase public.wallet_purchases;
  v_wallet public.wallets;
  v_bal_before numeric(18,2);
begin
  select * into v_purchase from public.wallet_purchases where reference = p_reference for update;
  if not found then raise exception 'Unknown purchase reference: %', p_reference; end if;

  -- Idempotency: a webhook that fires twice for the same payment is a no-op
  -- the second time, because status is only ever 'pending' once.
  if v_purchase.status <> 'pending' then
    return v_purchase;
  end if;

  if p_status <> 'successful' then
    update public.wallet_purchases set status = p_status, updated_at = now() where id = v_purchase.id returning * into v_purchase;
    update public.wallet_transactions set status = p_status, updated_at = now() where reference = p_reference;
    return v_purchase;
  end if;

  if round(p_verified_amount_ngn, 2) <> round(v_purchase.amount_ngn, 2) then
    -- Amount mismatch between what Flutterwave verified and what we quoted:
    -- fail closed rather than credit an unverified amount.
    update public.wallet_purchases set status = 'failed', updated_at = now() where id = v_purchase.id returning * into v_purchase;
    update public.wallet_transactions set status = 'failed', updated_at = now() where reference = p_reference;
    return v_purchase;
  end if;

  update public.wallet_purchases
    set status = 'successful', flutterwave_tx_id = p_flutterwave_tx_id, updated_at = now()
    where id = v_purchase.id returning * into v_purchase;

  update public.wallet_transactions set status = 'successful', updated_at = now()
    where reference = p_reference;

  v_wallet := public.wallet_get_or_create(v_purchase.user_id);
  v_bal_before := v_wallet.available_ac;
  update public.wallets set available_ac = available_ac + v_purchase.amount_ac, updated_at = now()
    where id = v_wallet.id returning available_ac into v_wallet.available_ac;

  insert into public.wallet_ledger (wallet_id, user_id, transaction_id, entry_type, amount_ac, balance_before, balance_after)
  values (v_wallet.id, v_purchase.user_id, v_purchase.transaction_id, 'credit', v_purchase.amount_ac, v_bal_before, v_wallet.available_ac)
  on conflict (transaction_id, wallet_id, entry_type) do nothing;

  return v_purchase;
end;
$$;
-- Intentionally NOT granted to authenticated — only service_role (the
-- Edge Function) may call this. See bottom of file.

-- ============================================================
-- WITHDRAW
-- ============================================================
create or replace function public.wallet_request_withdrawal(
  p_amount_ac numeric, p_bank_name text, p_account_number text, p_account_name text
)
returns public.wallet_withdrawals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_wallet public.wallets;
  v_rate numeric(18,4);
  v_fee_pct numeric(5,2);
  v_min numeric(18,2);
  v_fee_ac numeric(18,2);
  v_net_ac numeric(18,2);
  v_txn public.wallet_transactions;
  v_withdrawal public.wallet_withdrawals;
  v_bal_before numeric(18,2);
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_amount_ac is null or p_amount_ac <= 0 then raise exception 'Enter a positive amount'; end if;
  if p_bank_name is null or p_account_number is null or p_account_name is null then
    raise exception 'Bank details are required';
  end if;

  select ac_to_ngn_rate, withdrawal_fee_percent, min_withdrawal_ac
    into v_rate, v_fee_pct, v_min from public.wallet_config where id = 1;

  if p_amount_ac < v_min then
    raise exception 'Minimum withdrawal is % AC', v_min;
  end if;

  v_wallet := public.wallet_get_or_create(v_user_id);
  select * into v_wallet from public.wallets where id = v_wallet.id for update;

  if v_wallet.available_ac < p_amount_ac then
    raise exception 'Insufficient AC balance';
  end if;

  v_fee_ac := round(p_amount_ac * v_fee_pct / 100, 2);
  v_net_ac := p_amount_ac - v_fee_ac;

  insert into public.wallet_transactions (user_id, type, status, amount_ac, amount_ngn, fee_ac, fee_ngn, reference, description)
  values (v_user_id, 'withdrawal', 'pending', p_amount_ac, round(p_amount_ac * v_rate, 2),
          v_fee_ac, round(v_fee_ac * v_rate, 2), public.wallet_reference('WD'), 'Withdrawal to ' || p_bank_name)
  returning * into v_txn;

  -- Move funds out of available into locked immediately, so the same AC
  -- can't be spent elsewhere while the withdrawal is under review.
  v_bal_before := v_wallet.available_ac;
  update public.wallets
    set available_ac = available_ac - p_amount_ac, locked_ac = locked_ac + p_amount_ac, updated_at = now()
    where id = v_wallet.id returning available_ac into v_wallet.available_ac;
  insert into public.wallet_ledger (wallet_id, user_id, transaction_id, entry_type, amount_ac, balance_before, balance_after)
  values (v_wallet.id, v_user_id, v_txn.id, 'debit', p_amount_ac, v_bal_before, v_wallet.available_ac);

  insert into public.wallet_withdrawals
    (user_id, transaction_id, amount_ac, amount_ngn, fee_ac, net_ac, bank_name, account_number, account_name, status)
  values
    (v_user_id, v_txn.id, p_amount_ac, round(p_amount_ac * v_rate, 2), v_fee_ac, v_net_ac,
     p_bank_name, p_account_number, p_account_name, 'pending_review')
  returning * into v_withdrawal;

  return v_withdrawal;
end;
$$;
grant execute on function public.wallet_request_withdrawal(numeric, text, text, text) to authenticated;

-- Admin approve / decline / progress a withdrawal. The `where status = ...`
-- clause on every branch is what makes double-processing impossible: if
-- two admins click "Approve" at once, only the first UPDATE finds a
-- matching row and the second is a no-op that reports "already handled".
create or replace function public.admin_process_withdrawal(p_withdrawal_id uuid, p_action text, p_note text default null)
returns public.wallet_withdrawals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_withdrawal public.wallet_withdrawals;
  v_wallet public.wallets;
  v_bal_before numeric(18,2);
begin
  if not exists (select 1 from public.profiles where id = v_admin_id and is_admin) then
    raise exception 'Not authorized';
  end if;
  if p_action not in ('approve','decline','mark_processing','mark_successful') then
    raise exception 'Unknown action: %', p_action;
  end if;

  if p_action = 'mark_processing' then
    update public.wallet_withdrawals
      set status = 'processing', admin_note = coalesce(p_note, admin_note), processed_by = v_admin_id, processed_at = now()
      where id = p_withdrawal_id and status = 'pending_review'
      returning * into v_withdrawal;

  elsif p_action = 'approve' then
    update public.wallet_withdrawals
      set status = 'processing', admin_note = coalesce(p_note, admin_note), processed_by = v_admin_id, processed_at = now()
      where id = p_withdrawal_id and status in ('pending_review')
      returning * into v_withdrawal;

  elsif p_action = 'mark_successful' then
    update public.wallet_withdrawals
      set status = 'successful', admin_note = coalesce(p_note, admin_note), processed_by = v_admin_id, processed_at = now()
      where id = p_withdrawal_id and status = 'processing'
      returning * into v_withdrawal;

    if found then
      select * into v_wallet from public.wallets
        where user_id = v_withdrawal.user_id for update;
      update public.wallets set locked_ac = locked_ac - v_withdrawal.amount_ac, updated_at = now()
        where id = v_wallet.id;
      update public.wallet_transactions set status = 'successful', updated_at = now()
        where id = v_withdrawal.transaction_id;
    end if;

  elsif p_action = 'decline' then
    update public.wallet_withdrawals
      set status = 'declined', admin_note = coalesce(p_note, admin_note), processed_by = v_admin_id, processed_at = now()
      where id = p_withdrawal_id and status in ('pending_review','processing')
      returning * into v_withdrawal;

    if found then
      select * into v_wallet from public.wallets
        where user_id = v_withdrawal.user_id for update;
      v_bal_before := v_wallet.available_ac;
      -- Refund: locked AC returns to available.
      update public.wallets
        set locked_ac = locked_ac - v_withdrawal.amount_ac,
            available_ac = available_ac + v_withdrawal.amount_ac, updated_at = now()
        where id = v_wallet.id returning available_ac into v_wallet.available_ac;

      insert into public.wallet_transactions (user_id, type, status, amount_ac, reference, description)
      values (v_withdrawal.user_id, 'refund', 'successful', v_withdrawal.amount_ac,
              public.wallet_reference('RFND'), 'Withdrawal declined — AC refunded')
      ;
      insert into public.wallet_ledger (wallet_id, user_id, transaction_id, entry_type, amount_ac, balance_before, balance_after)
      values (v_wallet.id, v_withdrawal.user_id, v_withdrawal.transaction_id, 'credit', v_withdrawal.amount_ac, v_bal_before, v_wallet.available_ac)
      on conflict (transaction_id, wallet_id, entry_type) do nothing;

      update public.wallet_transactions set status = 'declined', updated_at = now()
        where id = v_withdrawal.transaction_id;
    end if;
  end if;

  if not found then
    raise exception 'Withdrawal % is not in a state that allows "%"', p_withdrawal_id, p_action;
  end if;

  return v_withdrawal;
end;
$$;
grant execute on function public.admin_process_withdrawal(uuid, text, text) to authenticated;

-- ============================================================
-- GRANTS: lock down the two service-role-only entry points.
-- ============================================================
revoke all on function public.wallet_credit_purchase(text, text, numeric, text) from public, authenticated, anon;
grant execute on function public.wallet_credit_purchase(text, text, numeric, text) to service_role;
