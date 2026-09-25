# Ace Varsity Coin (AC) Wallet — what was added

Everything below was added on top of your existing project; nothing existing
was moved, renamed, or rewritten. `wallet.html` follows the exact page shell
your other dashboard pages use, and reuses `.btn`, `.modal-*`, `.dashboard-card`,
`.badge` and your CSS custom properties instead of introducing a second
design system.

## New files

| File | Purpose |
|---|---|
| `supabase/phase-k-wallet-system.sql` | Tables (`wallets`, `wallet_transactions`, `wallet_ledger`, `wallet_purchases`, `wallet_withdrawals`, `wallet_config`), RLS, and every balance-changing function (send, convert, buy, withdraw, admin actions). Run this once in the SQL editor, after phase-b and phase-d. |
| `supabase/functions/wallet-buy-initiate/` | Edge Function: creates a pending purchase + a Flutterwave payment link. |
| `supabase/functions/flutterwave-webhook/` | Edge Function: Flutterwave calls this; it re-verifies the payment server-to-server and credits AC idempotently. |
| `supabase/functions/wallet-resolve-account/` | Edge Function: resolves a bank account name for the withdrawal form. |
| `js/lib/wallet-service.js` | Frontend service layer — the only file that talks to Supabase for wallet data. |
| `components/ace-coin-icon.js` + `css/ace-coin.css` | `renderAceCoin(size, opts)` — the reusable AC coin mark (small/medium/large/hero). |
| `dashboard/wallet.html` + `css/pages/dashboard-wallet.css` + `js/pages/dashboard-wallet.js` | The wallet dashboard: balance card, 5 actions, transaction history, and the Send/Deposit/Convert/Buy/Withdraw modals. |
| `dashboard/admin-withdrawals.html` + `js/pages/dashboard-admin-withdrawals.js` | Admin queue to approve/decline/process withdrawals. Gated by `profiles.is_admin` (added by the migration). |

Nav links to `/dashboard/wallet.html` were added to `components/navbar.html`
(desktop dropdown, mobile menu, bottom sheet) next to the existing Rewards link.

## How AC and Points relate

Your existing gamification system (`phase-d-gamification.sql` /
`phase-i-points-system.sql`) already tracks `profiles.xp_points`. The wallet's
"Convert Points → AC" spends from that same balance via `award_xp()` with a
negative amount — no second points system was created.

## Deploy steps

1. **SQL**: open the Supabase SQL editor and run `phase-k-wallet-system.sql`.
2. **Make yourself an admin** (to see the withdrawal queue):
   ```sql
   update public.profiles set is_admin = true where username = 'your_username';
   ```
3. **Edge Functions** (needs the Supabase CLI):
   ```bash
   supabase functions deploy wallet-buy-initiate
   supabase functions deploy wallet-resolve-account
   supabase functions deploy flutterwave-webhook --no-verify-jwt
   ```
4. **Secrets**:
   ```bash
   supabase secrets set FLW_SECRET_KEY=FLWSECK_xxx
   supabase secrets set FLW_SECRET_HASH=some-long-random-string
   supabase secrets set APP_BASE_URL=https://acevarsity.com
   supabase secrets set SUPABASE_URL=https://<project-ref>.supabase.co
   supabase secrets set SUPABASE_ANON_KEY=<your anon key>
   supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<your service role key>
   ```
5. In the Flutterwave dashboard, set your webhook URL to the deployed
   `flutterwave-webhook` function's URL, and paste the same value you set as
   `FLW_SECRET_HASH` into Flutterwave's "Secret Hash" field.
6. Add `<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>`
   is already wired into `wallet.html` for the Deposit QR code — no extra step.

## Known scope limits (flagged rather than silently guessed)

- **QR *scanning*** (Send → "Scan QR Code") is not implemented — the SQL and
  QR *payload* (`ace://wallet/<identifier>`) are in place, and deposit QR
  *generation* works, but wiring a camera scanner (`getUserMedia` + a decode
  library) needs on-device testing I can't do here. Send-by-username is fully
  wired and works today.
- **Transaction PIN / biometric confirmation** on Send is not implemented —
  every mutating call already runs through an authenticated, server-checked
  RPC, so there's no unauthenticated path today, but a PIN step (as an extra
  factor before `wallet_send`) is a good next addition.
- **Bank list** in the Withdraw modal is a short hardcoded set of major
  Nigerian banks (`js/pages/dashboard-wallet.js`, `BANKS`) rather than
  Flutterwave's full `/v3/banks/NG` list — swap it for a live call once you're
  ready to support every bank.
- Account numbers are shown in full in the admin queue (admins need this to
  pay out); if you need it masked further per your compliance requirements,
  that's a one-line change in `dashboard-admin-withdrawals.js`.
