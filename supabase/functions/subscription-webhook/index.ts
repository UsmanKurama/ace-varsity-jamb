// supabase/functions/subscription-webhook/index.ts
//
// Flutterwave calls this URL after a payment attempt. It:
//   1. Verifies the `verif-hash` header against FLW_SECRET_HASH (rejects
//      anything that isn't really from Flutterwave).
//   2. Re-verifies the transaction server-to-server via Flutterwave's
//      /transactions/{id}/verify endpoint — NEVER trusts the webhook
//      payload's own "successful" claim by itself.
//   3. Calls activate_subscription() with the service-role key, which
//      bypasses RLS (there's no end-user session in a webhook call) and
//      is the ONLY path that can set a paid subscription_plan.
//
// Mirrors supabase/functions/flutterwave-webhook/ from the wallet system.
//
// Deploy: supabase functions deploy subscription-webhook --no-verify-jwt
// (--no-verify-jwt because Flutterwave, not a signed-in user, calls this)
//
// Secrets required: FLW_SECRET_KEY, FLW_SECRET_HASH, SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FLW_SECRET_KEY = Deno.env.get('FLW_SECRET_KEY')!;
const FLW_SECRET_HASH = Deno.env.get('FLW_SECRET_HASH')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    const incomingHash = req.headers.get('verif-hash');
    if (!incomingHash || incomingHash !== FLW_SECRET_HASH) {
      return new Response('Invalid signature', { status: 401 });
    }

    const payload = await req.json();
    const txId = payload?.data?.id;
    const txRef = payload?.data?.tx_ref;

    if (!txId || !txRef) {
      return new Response('Missing transaction id/reference', { status: 400 });
    }

    // Server-to-server re-verification — the webhook body itself is never
    // trusted for the "did this actually succeed" decision.
    const verifyRes = await fetch(`https://api.flutterwave.com/v3/transactions/${txId}/verify`, {
      headers: { Authorization: `Bearer ${FLW_SECRET_KEY}` }
    });
    const verifyData = await verifyRes.json();

    const tx = verifyData?.data;
    if (!verifyRes.ok || !tx || tx.status !== 'successful' || tx.tx_ref !== txRef) {
      console.warn('subscription-webhook: verification failed for', txRef);
      return new Response('Verification failed', { status: 200 }); // 200 so Flutterwave doesn't retry forever on a genuinely failed tx
    }

    const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Confirm the amount actually paid matches what was requested for this
    // reference before activating anything.
    const { data: purchase, error: purchaseErr } = await sb
      .from('subscription_purchases')
      .select('amount_ngn, status')
      .eq('reference', txRef)
      .maybeSingle();

    if (purchaseErr || !purchase) {
      console.error('subscription-webhook: unknown reference', txRef);
      return new Response('Unknown reference', { status: 200 });
    }

    if (Number(tx.amount) < Number(purchase.amount_ngn)) {
      console.error('subscription-webhook: amount mismatch for', txRef, tx.amount, purchase.amount_ngn);
      return new Response('Amount mismatch', { status: 200 });
    }

    const { error: activateErr } = await sb.rpc('activate_subscription', {
      p_reference: txRef,
      p_provider_reference: String(txId)
    });

    if (activateErr) {
      console.error('subscription-webhook: activate_subscription failed', activateErr);
      return new Response('Activation failed', { status: 500 });
    }

    return new Response('OK', { status: 200 });
  } catch (err) {
    console.error('subscription-webhook error:', err);
    return new Response('Unexpected error', { status: 500 });
  }
});

