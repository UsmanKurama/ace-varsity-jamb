// ======================================== */
// ADMIN WITHDRAWAL QUEUE - Ace Varsity JAMB
// Client-side is a convenience view only; every action still runs
// through admin_process_withdrawal(), which re-checks profiles.is_admin
// and the withdrawal's current status server-side (see
// supabase/phase-k-wallet-system.sql). A user without is_admin gets
// "Not authorized" from Postgres even if they load this page directly.
// ======================================== */

(function () {
    'use strict';

    function escapeHtml(str) { return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function fmtAC(n) { return Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function fmtNGN(n) { return '₦' + Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

    const STATUS_BADGE = { pending_review: 'badge-gray', processing: 'badge-blue', successful: 'badge-green', declined: 'badge-red' };

    async function loadQueue() {
        const { data, error } = await window.sb
            .from('wallet_withdrawals')
            .select('*, profiles:user_id(username, full_name)')
            .in('status', ['pending_review', 'processing'])
            .order('created_at', { ascending: true });

        const list = document.getElementById('adminWdList');
        const empty = document.getElementById('adminWdEmpty');
        list.setAttribute('aria-busy', 'false');

        if (error) {
            list.innerHTML = `<div class="wallet-alert wallet-alert-error"><i class="fas fa-triangle-exclamation"></i> ${escapeHtml(error.message)}</div>`;
            return;
        }
        if (!data || data.length === 0) {
            list.innerHTML = '';
            empty.hidden = false;
            return;
        }
        empty.hidden = true;
        list.innerHTML = data.map(rowHtml).join('');
        list.querySelectorAll('[data-wd-id]').forEach(row => {
            row.addEventListener('click', () => openDetail(data.find(w => w.id === row.dataset.wdId)));
        });
    }

    function rowHtml(w) {
        return `
<div class="wallet-tx-row" data-wd-id="${w.id}">
    <div class="wallet-tx-icon is-debit"><i class="fas fa-building-columns"></i></div>
    <div class="wallet-tx-main">
        <div class="wallet-tx-title">@${escapeHtml(w.profiles?.username || 'unknown')} &middot; ${escapeHtml(w.bank_name)}</div>
        <div class="wallet-tx-meta">${new Date(w.created_at).toLocaleString('en-US')} &middot; <span class="badge ${STATUS_BADGE[w.status]}">${escapeHtml(w.status.replace('_', ' '))}</span></div>
    </div>
    <div class="wallet-tx-right">
        <div class="wallet-tx-amount is-debit">${fmtAC(w.amount_ac)} AC</div>
        <div class="wallet-tx-ngn">${fmtNGN(w.net_ac * (w.amount_ngn / w.amount_ac))}</div>
    </div>
</div>`;
    }

    function openDetail(w) {
        document.getElementById('adminModalBody').innerHTML = `
            <div class="wallet-detail-row"><span>User</span><strong>@${escapeHtml(w.profiles?.username)} (${escapeHtml(w.profiles?.full_name || '')})</strong></div>
            <div class="wallet-detail-row"><span>Bank</span><strong>${escapeHtml(w.bank_name)}</strong></div>
            <div class="wallet-detail-row"><span>Account Number</span><strong>${escapeHtml(w.account_number)}</strong></div>
            <div class="wallet-detail-row"><span>Account Name</span><strong>${escapeHtml(w.account_name)}</strong></div>
            <div class="wallet-detail-row"><span>Amount</span><strong>${fmtAC(w.amount_ac)} AC (${fmtNGN(w.amount_ngn)})</strong></div>
            <div class="wallet-detail-row"><span>Fee</span><strong>${fmtAC(w.fee_ac)} AC</strong></div>
            <div class="wallet-detail-row"><span>Net Payout</span><strong>${fmtAC(w.net_ac)} AC</strong></div>
            <div class="wallet-detail-row"><span>Status</span><strong>${escapeHtml(w.status)}</strong></div>
            <div class="wallet-field" style="margin-top:var(--space-4);">
                <label for="adminNote">Admin note</label>
                <input type="text" id="adminNote" placeholder="Optional note" value="${escapeHtml(w.admin_note || '')}" />
            </div>
        `;

        const actions = [];
        if (w.status === 'pending_review') {
            actions.push(['approve', 'Approve', 'btn-secondary']);
            actions.push(['decline', 'Decline', 'btn-outline']);
        } else if (w.status === 'processing') {
            actions.push(['mark_successful', 'Mark Successful', 'btn-primary']);
            actions.push(['decline', 'Decline', 'btn-outline']);
        }

        document.getElementById('adminModalFooter').innerHTML = actions
            .map(([action, label, cls]) => `<button type="button" class="btn ${cls}" data-action="${action}">${label}</button>`)
            .join('');

        document.getElementById('adminModalFooter').querySelectorAll('[data-action]').forEach(btn => {
            btn.addEventListener('click', () => processWithdrawal(w.id, btn.dataset.action, btn));
        });

        document.getElementById('adminModalOverlay').classList.add('active');
    }

    async function processWithdrawal(id, action, btn) {
        btn.disabled = true;
        const note = document.getElementById('adminNote').value.trim();
        try {
            const { error } = await window.sb.rpc('admin_process_withdrawal', { p_withdrawal_id: id, p_action: action, p_note: note || null });
            if (error) throw error;
            document.getElementById('adminModalOverlay').classList.remove('active');
            await loadQueue();
        } catch (e) {
            alert(e.message || 'Action failed.');
            btn.disabled = false;
        }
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

        await loadQueue();
        document.getElementById('adminModalClose').addEventListener('click', () => document.getElementById('adminModalOverlay').classList.remove('active'));
        document.getElementById('adminModalOverlay').addEventListener('click', (e) => { if (e.target.id === 'adminModalOverlay') e.currentTarget.classList.remove('active'); });
    }

    document.addEventListener('DOMContentLoaded', init);
})();
