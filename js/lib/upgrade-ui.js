// ======================================== */
// UPGRADE UI — Ace Varsity JAMB
// Reusable "locked feature" experience: a modal (reuses the site's
// existing .modal-overlay/.modal/.btn classes, not a new design system)
// plus small helpers for inline lock badges. Loaded after
// js/lib/entitlements.js.
// ======================================== */
(function () {
  'use strict';

  function ensureOverlay() {
    let overlay = document.getElementById('upgradeModalOverlay');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'upgradeModalOverlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgradeModalTitle">
        <div class="modal-header">
          <h3 class="modal-title" id="upgradeModalTitle"><i class="fas fa-lock"></i> <span id="upgradeModalPlanLabel">Pro</span> Feature</h3>
          <button type="button" class="modal-close" id="upgradeModalClose" aria-label="Close">&times;</button>
        </div>
        <div class="modal-body">
          <p id="upgradeModalMessage"></p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="upgradeModalDismiss">Maybe later</button>
          <a href="/pricing.html" class="btn btn-primary" id="upgradeModalCta">Upgrade</a>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeUpgradePrompt(); });
    overlay.querySelector('#upgradeModalClose').addEventListener('click', closeUpgradePrompt);
    overlay.querySelector('#upgradeModalDismiss').addEventListener('click', closeUpgradePrompt);
    return overlay;
  }

  function closeUpgradePrompt() {
    const overlay = document.getElementById('upgradeModalOverlay');
    if (overlay) overlay.classList.remove('active');
  }

  // showUpgradePrompt('mock_exams') or showUpgradePrompt('mock_exams', { name, benefit })
  function showUpgradePrompt(featureKey, copyOverride) {
    const overlay = ensureOverlay();
    const requiredPlan = window.Entitlements ? window.Entitlements.requiresPlan(featureKey) : 'pro';
    const planLabel = window.Entitlements ? window.Entitlements.getPlanLabel(requiredPlan) : 'Pro';
    const copy = copyOverride || (window.Entitlements ? window.Entitlements.getFeatureCopy(featureKey) : { name: featureKey, benefit: 'this feature' });

    overlay.querySelector('#upgradeModalPlanLabel').textContent = planLabel;
    overlay.querySelector('#upgradeModalMessage').textContent =
      `${copy.name} is available on the ${planLabel} plan. Upgrade to ${planLabel} to unlock ${copy.benefit}.`;
    overlay.querySelector('#upgradeModalCta').textContent = `Upgrade to ${planLabel}`;
    overlay.querySelector('#upgradeModalCta').href = `/pricing.html?plan=${requiredPlan}`;

    overlay.classList.add('active');
  }

  // Renders a small inline lock chip. Use next to a nav link, card
  // title, or table row for a locked feature. Clicking it opens the
  // same upgrade modal.
  function lockBadgeHtml(featureKey) {
    return `<span class="lock-badge" data-upgrade-feature="${featureKey}" title="Requires an upgrade"><i class="fas fa-lock"></i></span>`;
  }

  // Call once per page after rendering any lockBadgeHtml() output, to
  // wire up click handling via event delegation.
  function initLockBadges(root) {
    (root || document).addEventListener('click', function (e) {
      const el = e.target.closest('[data-upgrade-feature]');
      if (!el) return;
      e.preventDefault();
      showUpgradePrompt(el.getAttribute('data-upgrade-feature'));
    });
  }

  window.showUpgradePrompt = showUpgradePrompt;
  window.closeUpgradePrompt = closeUpgradePrompt;
  window.lockBadgeHtml = lockBadgeHtml;
  window.initLockBadges = initLockBadges;

  document.addEventListener('DOMContentLoaded', function () { initLockBadges(document.body); });
})();
