// ======================================== */
// SubscriptionService — Ace Varsity JAMB
// Thin abstraction over Supabase for plan purchases, mirroring
// WalletService's pattern: no payment/activation logic in the browser,
// every mutating action is a server-side RPC or Edge Function.
// ======================================== */
(function () {
  'use strict';

  async function getPlanPrices() {
    const { data, error } = await window.sb.from('subscription_plan_prices').select('*');
    if (error) throw error;
    return data || [];
  }

  // Starts a checkout: creates a pending purchase row server-side, then
  // asks the Edge Function to open a Flutterwave payment link for it.
  // See supabase/functions/subscription-purchase-initiate/index.ts.
  async function initiatePurchase(plan, billingCycle) {
    const { data, error } = await window.sb.functions.invoke('subscription-purchase-initiate', {
      body: { plan, billing_cycle: billingCycle || 'monthly' }
    });
    if (error) throw new Error(error.message || 'Could not start checkout');
    if (data && data.error) throw new Error(data.error);
    return data; // { reference, amount_ngn, payment_link }
  }

  async function getPurchaseByReference(reference) {
    const { data, error } = await window.sb
      .from('subscription_purchases')
      .select('*')
      .eq('reference', reference)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  // Admin-only — throws server-side ("Not authorized") for non-admins.
  async function adminListSubscriptions(search) {
    const { data, error } = await window.sb.rpc('admin_list_subscriptions', { p_search: search || null });
    if (error) throw error;
    return data || [];
  }

  async function adminUpdateSubscription({ userId, plan, status, expiresAt }) {
    const { error } = await window.sb.rpc('admin_update_subscription', {
      p_user_id: userId,
      p_plan: plan,
      p_status: status || 'active',
      p_expires_at: expiresAt || null
    });
    if (error) throw error;
  }

  window.SubscriptionService = {
    getPlanPrices,
    initiatePurchase,
    getPurchaseByReference,
    adminListSubscriptions,
    adminUpdateSubscription
  };
})();
