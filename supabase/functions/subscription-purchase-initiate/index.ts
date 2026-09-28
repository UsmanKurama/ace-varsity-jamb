// supabase/functions/subscription-purchase-initiate/index.ts
//
// Called by SubscriptionService.initiatePurchase() from the browser with
// the user's own auth token. Creates a pending row in
// subscription_purchases via the initiate_subscription_purchase() RPC
// (which runs as the calling user, RLS-safe), then asks Flutterwave for
// a hosted payment link for that exact amount + reference.
//
// Mirrors supabase/functions/wallet-buy-initiate/ from the wallet system
// — same provider, same verification-happens-in-the-webhook shape.
//
// Deploy: supabase functions deploy subscription-purchase-initiate
// Secrets required (same ones the wallet functions already use):
//   FLW_SECRET_KEY, APP_BASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FLW_SECRET_KEY = Deno.env.get('FLW_SECRET_KEY')!;
const APP_BASE_URL = Deno.env.get('APP_BASE_URL')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }

    const authHeader = req.headers.get('Authorization') || '';
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: userData, error: userErr } = await sb.auth.getUser();
    if (userErr || !userData?.user) {
      return json({ error: 'Not authenticated' }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const plan = body.plan;
    const billingCycle = body.billing_cycle || 'monthly';

    if (!['pro', 'premium'].includes(plan)) {
      return json({ error: 'Invalid plan' }, 400);
    }
    if (!['monthly', 'yearly'].includes(billingCycle)) {
      return json({ error: 'Invalid billing cycle' }, 400);
    }

    // Creates the pending subscription_purchases row server-side, RLS-safe,
    // and returns the exact amount to charge (never trust an amount the
    // client might send).
    const { data: initData, error: initErr } = await sb
      .rpc('initiate_subscription_purchase', { p_plan: plan, p_billing_cycle: billingCycle })
      .single();

    if (initErr || !initData) {
      return json({ error: initErr?.message || 'Could not start checkout' }, 400);
    }

    const { reference, amount_ngn } = initData as { purchase_id: string; reference: string; amount_ngn: number };

    const flwRes = await fetch('https://api.flutterwave.com/v3/payments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${FLW_SECRET_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tx_ref: reference,
        amount: amount_ngn,
        currency: 'NGN',
        redirect_url: `${APP_BASE_URL}/pricing.html?checkout=complete&ref=${reference}`,
        customer: { email: userData.user.email },
        customizations: {
          title: 'Ace Varsity JAMB',
          description: `${plan.charAt(0).toUpperCase() + plan.slice(1)} plan (${billingCycle})`
        }
      })
    });

    const flwData = await flwRes.json();
    if (!flwRes.ok || flwData.status !== 'success') {
      return json({ error: flwData.message || 'Could not create payment link' }, 502);
    }

    return json({
      reference,
      amount_ngn,
      payment_link: flwData.data.link
    });
  } catch (err) {
    console.error('subscription-purchase-initiate error:', err);
    return json({ error: 'Unexpected error starting checkout' }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

