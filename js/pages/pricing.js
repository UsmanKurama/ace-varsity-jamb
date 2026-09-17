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

    function applyBilling(isYearly) {
      const key = isYearly ? 'yearly' : 'monthly';

      priceAmounts.forEach(el => {
        el.textContent = el.getAttribute(`data-${key}`);
      });

      pricePeriods.forEach(el => {
        el.textContent = el.getAttribute(`data-${key}`);
      });

      toggle.setAttribute('aria-checked', String(isYearly));
    }

    toggle.addEventListener('click', function() {
      const isYearly = toggle.getAttribute('aria-checked') !== 'true';
      applyBilling(isYearly);
    });

    // Default to monthly billing on load
    applyBilling(false);

    console.log('Pricing toggle initialized.');
  });

})();
