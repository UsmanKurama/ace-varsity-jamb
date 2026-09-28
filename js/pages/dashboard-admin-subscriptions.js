// ======================================== */
// ADMIN SUBSCRIPTIONS — Ace Varsity JAMB
// Client-side is a convenience view only; every read/write still runs
// through admin_list_subscriptions() / admin_update_subscription(),
// which re-check profiles.is_admin server-side (see
// supabase/phase-l-subscriptions.sql). A user without is_admin gets
// "Not authorized" from Postgres even if they load this page directly.
// ======================================== */

(function () {
  'use strict';

  function escapeHtml(str) { return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  const PLAN_BADGE = { basic: 'badge-gray', pro: 'badge-blue', premium: 'badge-gold' };
  const STATUS_BADGE = { active: 'badge-green', expired: 'badge-red', cancelled: 'badge-gray', pending: 'badge-blue' };

  let rows = [];

  async function loadUsers(search) {
    const list = document.getElementById('adminSubList');
    const empty = document.getElementById('adminSubEmpty');
    list.setAttribute('aria-busy', 'true');

    try {
      rows = await window.SubscriptionService.adminListSubscriptions(search);
    } catch (e) {
      list.setAttribute('aria-busy', 'false');
      list.innerHTML = `<div class="wallet-alert wallet-alert-error"><i class="fas fa-triangle-exclamation"></i> ${escapeHtml(e.message)}</div>`;
      return;
    }

    list.setAttribute('aria-busy', 'false');
    if (!rows || rows.length === 0) {
      list.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    list.innerHTML = rows.map(rowHtml).join('');
    list.querySelectorAll('[data-user-id]').forEach(el => {
      el.addEventListener('click', () => openEditor(rows.find(r => r.user_id === el.dataset.userId)));
    });
  }

  function rowHtml(r) {
    const plan = r.subscription_plan || 'basic';
    const status = r.subscription_status || 'active';
    const expires = r.subscription_expires_at ? new Date(r.subscription_expires_at).toLocaleDateString('en-US') : '\u2014';
    return `
<div class="wallet-tx-row" data-user-id="${r.user_id}" style="cursor:pointer;">
    <div class="wallet-tx-icon"><i class="fas fa-user"></i></div>
    <div class="wallet-tx-main">
        <div class="wallet-tx-title">${escapeHtml(r.full_name || r.username || r.email || 'Unknown')}</div>
        <div class="wallet-tx-meta">${escapeHtml(r.email || '')} &middot; <span class="badge ${PLAN_BADGE[plan]}">${escapeHtml(plan)}</span> <span class="badge ${STATUS_BADGE[status]}">${escapeHtml(status)}</span></div>
    </div>
    <div class="wallet-tx-right">
        <div class="wallet-tx-ngn">Expires: ${expires}</div>
    </div>
</div>`;
  }

  function openEditor(user) {
    if (!user) return;
    const overlay = document.getElementById('adminSubModalOverlay');
    const body = document.getElementById('adminSubModalBody');
    const footer = document.getElementById('adminSubModalFooter');

    const expiresValue = user.subscription_expires_at ? user.subscription_expires_at.slice(0, 10) : '';

    body.innerHTML = `
      <p><strong>${escapeHtml(user.full_name || user.username || user.email)}</strong><br><span style="opacity:.75">${escapeHtml(user.email || '')}</span></p>
      <label class="form-label" style="display:block;margin-top:1rem;">Plan</label>
      <select id="adminSubPlan" class="form-input">
        <option value="basic" ${user.subscription_plan === 'basic' ? 'selected' : ''}>Basic</option>
        <option value="pro" ${user.subscription_plan === 'pro' ? 'selected' : ''}>Pro</option>
        <option value="premium" ${user.subscription_plan === 'premium' ? 'selected' : ''}>Premium</option>
      </select>
      <label class="form-label" style="display:block;margin-top:1rem;">Status</label>
      <select id="adminSubStatus" class="form-input">
        <option value="active" ${user.subscription_status === 'active' ? 'selected' : ''}>Active</option>
        <option value="expired" ${user.subscription_status === 'expired' ? 'selected' : ''}>Expired</option>
        <option value="cancelled" ${user.subscription_status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
        <option value="pending" ${user.subscription_status === 'pending' ? 'selected' : ''}>Pending</option>
      </select>
      <label class="form-label" style="display:block;margin-top:1rem;">Expires on (leave blank for no expiry)</label>
      <input type="date" id="adminSubExpires" class="form-input" value="${expiresValue}" />
    `;

    footer.innerHTML = `
      <button type="button" class="btn btn-outline" id="adminSubCancel">Cancel</button>
      <button type="button" class="btn btn-primary" id="adminSubSave">Save Changes</button>
    `;

    footer.querySelector('#adminSubCancel').addEventListener('click', () => overlay.classList.remove('active'));
    footer.querySelector('#adminSubSave').addEventListener('click', async () => {
      const btn = footer.querySelector('#adminSubSave');
      const plan = document.getElementById('adminSubPlan').value;
      const status = document.getElementById('adminSubStatus').value;
      const expiresRaw = document.getElementById('adminSubExpires').value;
      const expiresAt = expiresRaw ? new Date(expiresRaw + 'T23:59:59Z').toISOString() : null;

      btn.disabled = true;
      btn.textContent = 'Saving\u2026';
      try {
        await window.SubscriptionService.adminUpdateSubscription({
          userId: user.user_id, plan, status, expiresAt
        });
        overlay.classList.remove('active');
        await loadUsers(document.getElementById('adminSubSearch').value.trim());
      } catch (e) {
        alert(e.message || 'Could not update this user\u2019s plan.');
        btn.disabled = false;
        btn.textContent = 'Save Changes';
      }
    });

    overlay.classList.add('active');
  }

  async function init() {
    const { user } = await window.getCurrentUser();
    if (!user) { window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname); return; }

    const { profile } = await window.getUserProfile(user.id);
    if (!profile || !profile.is_admin) {
      document.getElementById('adminGate').hidden = false;
      document.getElementById('adminContent').style.display = 'none';
      return;
    }

    await loadUsers();

    document.getElementById('adminSubModalClose').addEventListener('click', () => document.getElementById('adminSubModalOverlay').classList.remove('active'));
    document.getElementById('adminSubModalOverlay').addEventListener('click', (e) => { if (e.target.id === 'adminSubModalOverlay') e.currentTarget.classList.remove('active'); });

    let searchTimer;
    document.getElementById('adminSubSearch').addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      const value = e.target.value.trim();
      searchTimer = setTimeout(() => loadUsers(value), 300);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
