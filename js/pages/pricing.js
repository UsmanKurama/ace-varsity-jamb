// ======================================== */
// PRICING PAGE JAVASCRIPT - Ace Varsity JAMB
// ======================================== */

(function() {
  'use strict';

  document.addEventListener('DOMContentLoaded', function() {
    const toggle = document.getElementById('pricingToggle');
    if (!toggle) return;

    const priceAmounts = document.querySelectorAll('.price-amount[data-monthly][data-yearly]');
    const pricePeriods = document.querySelectorAll('.price-period[data-monthly][data-yearly]');
    let billingCycle = 'monthly';

    function applyBilling(isYearly) {
      billingCycle = isYearly ? 'yearly' : 'monthly';

      priceAmounts.forEach(el => {
        el.textContent = el.getAttribute(`data-${billingCycle}`);
      });

      pricePeriods.forEach(el => {
        el.textContent = el.getAttribute(`data-${billingCycle}`);
      });

      toggle.setAttribute('aria-checked', String(isYearly));
    }

    toggle.addEventListener('click', function() {
      const isYearly = toggle.getAttribute('aria-checked') !== 'true';
      applyBilling(isYearly);
    });

    // Default to monthly billing on load
    applyBilling(false);

    // ======================================== */
    // UPGRADE BUTTONS
    // Reflect the signed-in user's current plan (disable/relabel a tier
    // they already have or have exceeded) and start real checkout for
    // everyone else. Guests are sent to register first — there is
    // nothing to charge an anonymous visitor.
    // ======================================== */
    const proBtn = document.getElementById('upgradeProBtn');
    const premiumBtn = document.getElementById('upgradePremiumBtn');
    const PLAN_RANK = { basic: 0, pro: 1, premium: 2 };

    async function reflectCurrentPlan() {
      if (typeof window.getCurrentUser !== 'function') return;
      const { user } = await window.getCurrentUser();
      if (!user || typeof window.getUserProfile !== 'function') return;
      const { profile } = await window.getUserProfile(user.id);
      if (!profile || !window.Entitlements) return;

      const currentPlan = window.Entitlements.getUserPlan(profile);

      [['pro', proBtn], ['premium', premiumBtn]].forEach(([plan, btn]) => {
        if (!btn) return;
        if (PLAN_RANK[currentPlan] >= PLAN_RANK[plan]) {
          btn.textContent = plan === currentPlan ? 'Current Plan' : 'Included in your plan';
          btn.disabled = true;
          btn.classList.add('btn-disabled');
        }
      });
    }
    reflectCurrentPlan();

    async function startCheckout(plan, btn) {
      if (typeof window.getCurrentUser !== 'function') return;
      const { user } = await window.getCurrentUser();
      if (!user) {
        window.location.href = '/auth/register.html?redirect=' + encodeURIComponent('/pricing.html');
        return;
      }
      if (!window.SubscriptionService) {
        console.error('SubscriptionService not loaded');
        return;
      }
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Starting checkout\u2026';
      try {
        const result = await window.SubscriptionService.initiatePurchase(plan, billingCycle);
        if (result && result.payment_link) {
          window.location.href = result.payment_link;
        } else {
          throw new Error('No payment link returned');
        }
      } catch (err) {
        console.error('Checkout failed:', err);
        alert(err.message || 'Could not start checkout. Please try again.');
        btn.disabled = false;
        btn.textContent = originalText;
      }
    }

    if (proBtn) proBtn.addEventListener('click', () => startCheckout('pro', proBtn));
    if (premiumBtn) premiumBtn.addEventListener('click', () => startCheckout('premium', premiumBtn));

    console.log('Pricing toggle initialized.');
  });

})();

