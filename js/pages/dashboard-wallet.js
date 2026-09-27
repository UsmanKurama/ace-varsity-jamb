// ======================================== */
// WALLET PAGE - Ace Varsity JAMB
// ======================================== */

(function () {
    'use strict';

    // Placeholder bank list for the withdrawal form's account-resolve step.
    // Swap this for a live GET /v3/banks/NG call (via a small Edge Function)
    // once you're ready to support every bank rather than the common ones.
    const BANKS = [
        { name: 'Access Bank', code: '044' },
        { name: 'GTBank', code: '058' },
        { name: 'Zenith Bank', code: '057' },
        { name: 'First Bank', code: '011' },
        { name: 'UBA', code: '033' },
        { name: 'Kuda Bank', code: '50211' },
        { name: 'Opay', code: '999992' },
        { name: 'Moniepoint', code: '50515' },
    ];

    const STATUS_BADGE = {
        successful: 'badge-green', pending: 'badge-gray', processing: 'badge-blue',
        failed: 'badge-red', declined: 'badge-red', cancelled: 'badge-gray', expired: 'badge-gray',
    };
    const STATUS_ICON = {
        successful: 'fa-circle-check', pending: 'fa-clock', processing: 'fa-spinner fa-spin',
        failed: 'fa-circle-xmark', declined: 'fa-circle-xmark', cancelled: 'fa-ban', expired: 'fa-hourglass-end',
    };
    const TYPE_META = {
        send: { icon: 'fa-paper-plane', credit: false, label: 'Sent AC' },
        receive: { icon: 'fa-arrow-down', credit: true, label: 'Received AC' },
        deposit: { icon: 'fa-qrcode', credit: true, label: 'Deposit' },
        buy: { icon: 'fa-cart-shopping', credit: true, label: 'Buy AC' },
        withdrawal: { icon: 'fa-building-columns', credit: false, label: 'Withdrawal' },
        conversion: { icon: 'fa-right-left', credit: true, label: 'Points Converted' },
        refund: { icon: 'fa-rotate-left', credit: true, label: 'Refund' },
        adjustment: { icon: 'fa-sliders', credit: true, label: 'Adjustment' },
    };

    let currentUser = null;
    let profile = null;
    let config = null;
    let wallet = null;
    let balanceHidden = false;
    let txOffset = 0;
    const PAGE_SIZE = 10;

    function escapeHtml(str) {
        return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    function fmtAC(n) { return Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function fmtNGN(n) { return '₦' + Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function timeAgo(dateStr) {
        const diffMs = Date.now() - new Date(dateStr).getTime();
        const mins = Math.floor(diffMs / 60000);
        if (mins < 1) return 'Just now';
        if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
        const days = Math.floor(hrs / 24);
        if (days < 2) return 'Yesterday';
        return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    }
    function debounce(fn, ms) {
        let t;
        return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
    }

    // ---------- Balance ----------
    async function loadBalance() {
        wallet = await window.WalletService.getWallet(currentUser.id);
        renderBalance();
    }

    function renderBalance() {
        const amountEl = document.getElementById('walletBalanceAmount');
        const ngnEl = document.getElementById('walletBalanceNgn');
        const pendingRow = document.getElementById('walletPendingRow');
        const pendingAmt = document.getElementById('walletPendingAmount');

        amountEl.setAttribute('aria-busy', 'false');
        const pointsEl = document.getElementById('walletPointsAmount');
        if (balanceHidden) {
            amountEl.textContent = '••••••';
            ngnEl.textContent = '••••••';
            pointsEl.textContent = '••••';
        } else {
            amountEl.textContent = fmtAC(wallet.available_ac) + ' AC';
            ngnEl.textContent = '≈ ' + fmtNGN(wallet.available_ac * (config ? config.ac_to_ngn_rate : 1));
            pointsEl.textContent = ((profile && profile.xp_points) || 0).toLocaleString();
        }
        if (wallet.pending_ac > 0) {
            pendingRow.hidden = false;
            pendingAmt.textContent = fmtAC(wallet.pending_ac);
        } else {
            pendingRow.hidden = true;
        }
    }

    // ---------- Transactions ----------
    async function loadTransactions(reset) {
        if (reset) txOffset = 0;
        const list = await window.WalletService.getTransactions(currentUser.id, { limit: PAGE_SIZE, offset: txOffset });
        const container = document.getElementById('walletTxList');
        const empty = document.getElementById('walletTxEmpty');
        container.setAttribute('aria-busy', 'false');

        if (txOffset === 0 && list.length === 0) {
            container.innerHTML = '';
            empty.hidden = false;
            return;
        }
        empty.hidden = true;
        if (txOffset === 0) container.innerHTML = '';
        list.forEach(tx => container.insertAdjacentHTML('beforeend', renderTxRow(tx)));

        document.getElementById('walletViewAllBtn').style.display = list.length === PAGE_SIZE ? 'inline-flex' : 'none';
        txOffset += list.length;

        container.querySelectorAll('[data-tx-id]').forEach(row => {
            row.addEventListener('click', () => {
                const tx = list.find(t => t.id === row.dataset.txId);
                if (tx) openDetail(tx);
            });
        });
    }

    function renderTxRow(tx) {
        const meta = TYPE_META[tx.type] || { icon: 'fa-circle', credit: true, label: tx.type };
        const sign = meta.credit ? '+' : '-';
        let title = meta.label;
        if (tx.type === 'send' || tx.type === 'receive') {
            title = tx.description || meta.label;
        }
        return `
<div class="wallet-tx-row" data-tx-id="${tx.id}">
    <div class="wallet-tx-icon ${meta.credit ? 'is-credit' : 'is-debit'}"><i class="fas ${meta.icon}"></i></div>
    <div class="wallet-tx-main">
        <div class="wallet-tx-title">${escapeHtml(title)}</div>
        <div class="wallet-tx-meta">${timeAgo(tx.created_at)} &middot; <span class="badge ${STATUS_BADGE[tx.status] || 'badge-gray'}"><i class="fas ${STATUS_ICON[tx.status] || 'fa-circle'}"></i> ${escapeHtml(tx.status)}</span></div>
    </div>
    <div class="wallet-tx-right">
        <div class="wallet-tx-amount ${meta.credit ? 'is-credit' : 'is-debit'}">${sign}${fmtAC(tx.amount_ac)} AC</div>
        ${tx.amount_ngn ? `<div class="wallet-tx-ngn">${fmtNGN(tx.amount_ngn)}</div>` : ''}
    </div>
</div>`;
    }

    function openDetail(tx) {
        const meta = TYPE_META[tx.type] || { label: tx.type };
        document.getElementById('walletDetailTitle').textContent = meta.label;
        const rows = [
            ['Status', `<span class="badge ${STATUS_BADGE[tx.status] || 'badge-gray'}">${escapeHtml(tx.status)}</span>`],
            ['Reference', escapeHtml(tx.reference)],
            ['Date', new Date(tx.created_at).toLocaleString('en-US')],
            ['Amount', fmtAC(tx.amount_ac) + ' AC'],
        ];
        if (tx.amount_ngn) rows.push(['NGN Value', fmtNGN(tx.amount_ngn)]);
        if (tx.fee_ac) rows.push(['Fee', fmtAC(tx.fee_ac) + ' AC']);
        if (tx.external_reference) rows.push(['Related Reference', escapeHtml(tx.external_reference)]);
        if (tx.description) rows.push(['Description', escapeHtml(tx.description)]);

        document.getElementById('walletDetailBody').innerHTML =
            rows.map(([k, v]) => `<div class="wallet-detail-row"><span>${k}</span><strong>${v}</strong></div>`).join('') +
            `<div style="margin-top:var(--space-4);text-align:right;">
                <button type="button" class="btn btn-outline" id="walletCopyRefBtn"><i class="fas fa-copy"></i> Copy Reference</button>
             </div>`;

        document.getElementById('walletCopyRefBtn').addEventListener('click', () => {
            navigator.clipboard.writeText(tx.reference).then(() => showToast('Reference copied'));
        });
        document.getElementById('walletDetailOverlay').classList.add('active');
    }

    // ---------- Generic modal shell ----------
    function openModal(title) {
        document.getElementById('walletModalTitle').textContent = title;
        document.getElementById('walletModalOverlay').classList.add('active');
    }
    function closeModal() {
        document.getElementById('walletModalOverlay').classList.remove('active');
        document.getElementById('walletModalBody').innerHTML = '';
        document.getElementById('walletModalFooter').innerHTML = '';
    }
    function setModal(bodyHtml, footerHtml) {
        document.getElementById('walletModalBody').innerHTML = bodyHtml;
        document.getElementById('walletModalFooter').innerHTML = footerHtml || '';
    }
    function showToast(msg) {
        const t = document.createElement('div');
        t.className = 'wallet-alert wallet-alert-success';
        t.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;box-shadow:var(--shadow-lg);';
        t.innerHTML = `<i class="fas fa-check-circle"></i> ${escapeHtml(msg)}`;
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 3000);
    }
    function modalError(msg) {
        let el = document.querySelector('#walletModalBody .wallet-alert-error');
        if (!el) {
            el = document.createElement('div');
            el.className = 'wallet-alert wallet-alert-error';
            document.getElementById('walletModalBody').prepend(el);
        }
        el.innerHTML = `<i class="fas fa-triangle-exclamation"></i> ${escapeHtml(msg)}`;
        document.querySelector('.wallet-modal').classList.add('wallet-shake');
        setTimeout(() => document.querySelector('.wallet-modal').classList.remove('wallet-shake'), 400);
    }

    // ---------- SEND ----------
    let sendRecipient = null;
    function openSendModal() {
        sendRecipient = null;
        openModal('Send AC');
        setModal(`
            <div class="wallet-field">
                <label for="wSendUsername">Recipient username</label>
                <input type="text" id="wSendUsername" placeholder="@username" autocomplete="off" />
            </div>
            <div id="wSendRecipientSlot"></div>
            <div class="wallet-field" id="wSendAmountField" style="display:none;">
                <label for="wSendAmount">Amount (AC)</label>
                <input type="number" id="wSendAmount" min="0" step="0.01" placeholder="0.00" />
                <div class="wallet-inline-equiv" id="wSendEquiv"></div>
            </div>
            <div id="wSendSummarySlot"></div>
        `, `
            <button type="button" class="btn btn-outline" data-close>Cancel</button>
            <button type="button" class="btn btn-primary" id="wSendFindBtn">Find User</button>
        `);

        document.getElementById('wSendFindBtn').addEventListener('click', handleSendFind);
    }

    async function handleSendFind() {
        const btn = document.getElementById('wSendFindBtn');
        if (!sendRecipient) {
            const username = document.getElementById('wSendUsername').value.trim();
            if (!username) return modalError('Enter a username to send to.');
            btn.disabled = true; btn.innerHTML = '<span class="wallet-spinner"></span> Searching...';
            try {
                const recipient = await window.WalletService.findRecipient(username);
                if (!recipient) { modalError('User not found. Check the username and try again.'); return; }
                sendRecipient = recipient;
                document.getElementById('wSendRecipientSlot').innerHTML = `
                    <div class="wallet-recipient-card">
                        <div class="wallet-recipient-avatar">${recipient.avatar_url ? `<img src="${escapeHtml(recipient.avatar_url)}" alt="">` : escapeHtml((recipient.full_name || recipient.username || '?')[0].toUpperCase())}</div>
                        <div>
                            <div style="font-weight:600;">${escapeHtml(recipient.full_name || recipient.username)}</div>
                            <div style="color:var(--text-secondary);font-size:var(--text-sm);">@${escapeHtml(recipient.username)}</div>
                        </div>
                    </div>`;
                document.getElementById('wSendAmountField').style.display = 'block';
                document.getElementById('wSendUsername').disabled = true;
                btn.textContent = 'Review & Send';
                wireAmountEquiv('wSendAmount', 'wSendEquiv');
            } catch (e) {
                modalError(e.message || 'Could not find that user.');
            } finally {
                btn.disabled = false;
                if (btn.textContent.includes('Searching')) btn.textContent = 'Find User';
            }
            return;
        }

        // Second click: show summary, then confirm on third click.
        const amount = parseFloat(document.getElementById('wSendAmount').value);
        if (!amount || amount <= 0) return modalError('Enter a valid amount to send.');

        if (btn.dataset.stage !== 'confirm') {
            const feeAc = config ? config.send_fee_ac : 0;
            document.getElementById('wSendSummarySlot').innerHTML = `
                <div class="wallet-summary">
                    <div class="wallet-summary-row"><span>To</span><span>@${escapeHtml(sendRecipient.username)}</span></div>
                    <div class="wallet-summary-row"><span>Amount</span><span>${fmtAC(amount)} AC</span></div>
                    <div class="wallet-summary-row"><span>Estimated value</span><span>${fmtNGN(amount * (config ? config.ac_to_ngn_rate : 1))}</span></div>
                    <div class="wallet-summary-row"><span>Transaction fee</span><span>${fmtAC(feeAc)} AC</span></div>
                    <div class="wallet-summary-row"><span>Total</span><span>${fmtAC(amount + feeAc)} AC</span></div>
                </div>`;
            btn.textContent = 'Confirm Send';
            btn.dataset.stage = 'confirm';
            return;
        }

        btn.disabled = true; btn.innerHTML = '<span class="wallet-spinner"></span> Sending...';
        try {
            await window.WalletService.sendAC(sendRecipient.username, amount);
            closeModal();
            showToast(`Sent ${fmtAC(amount)} AC to @${sendRecipient.username}`);
            await Promise.all([loadBalance(), loadTransactions(true)]);
        } catch (e) {
            modalError(e.message || 'Send failed. Please try again.');
            btn.disabled = false; btn.textContent = 'Confirm Send';
        }
    }

    function wireAmountEquiv(inputId, equivId) {
        const input = document.getElementById(inputId);
        const equiv = document.getElementById(equivId);
        const update = debounce(() => {
            const v = parseFloat(input.value) || 0;
            equiv.innerHTML = v > 0 ? `≈ <strong>${fmtNGN(v * (config ? config.ac_to_ngn_rate : 1))}</strong>` : '';
        }, 250);
        input.addEventListener('input', update);
    }

    // ---------- DEPOSIT ----------
    function openDepositModal() {
        openModal('Deposit AC');
        const identifier = wallet.wallet_identifier || profile.username;
        const payload = `ace://wallet/${identifier}`;
        setModal(`
            <p style="color:var(--text-secondary);margin-bottom:var(--space-4);">Share your username or scan your QR code to receive AC.</p>
            <div class="wallet-qr-box">
                <div id="wDepositQr"></div>
                <div class="wallet-username-pill"><i class="fas fa-at"></i> ${escapeHtml(profile.username || '')}</div>
            </div>
        `, `
            <button type="button" class="btn btn-outline" id="wDepositCopyBtn"><i class="fas fa-copy"></i> Copy Username</button>
            <button type="button" class="btn btn-primary" id="wDepositShareBtn"><i class="fas fa-share-nodes"></i> Share Wallet</button>
        `);

        if (window.QRCode) {
            new window.QRCode(document.getElementById('wDepositQr'), { text: payload, width: 176, height: 176, colorDark: '#1E3A8A' });
        } else {
            document.getElementById('wDepositQr').innerHTML = '<p style="color:var(--text-secondary);">QR code unavailable — share your username instead.</p>';
        }

        document.getElementById('wDepositCopyBtn').addEventListener('click', () => {
            navigator.clipboard.writeText('@' + (profile.username || '')).then(() => showToast('Username copied'));
        });
        document.getElementById('wDepositShareBtn').addEventListener('click', () => {
            const text = `Send me Ace Varsity Coin (AC) — my wallet: @${profile.username}`;
            if (navigator.share) navigator.share({ title: 'My Ace Wallet', text });
            else navigator.clipboard.writeText(text).then(() => showToast('Wallet details copied'));
        });
    }

    // ---------- CONVERT ----------
    function openConvertModal() {
        const points = profile.xp_points || 0;
        const pointsPerAc = config ? config.points_per_ac : 100;
        openModal('Convert Points to AC');
        setModal(`
            <div class="wallet-summary" style="margin-bottom:var(--space-4);">
                <div class="wallet-summary-row"><span>Available Points</span><span>${points.toLocaleString()}</span></div>
                <div class="wallet-summary-row"><span>Conversion rate</span><span>${pointsPerAc} Points = 1 AC</span></div>
            </div>
            <div class="wallet-field">
                <label for="wConvertPoints">Points to convert</label>
                <input type="number" id="wConvertPoints" min="0" max="${points}" step="1" placeholder="0" />
                <div class="wallet-inline-equiv" id="wConvertEquiv"></div>
            </div>
        `, `
            <button type="button" class="btn btn-outline" data-close>Cancel</button>
            <button type="button" class="btn btn-primary" id="wConvertBtn">Convert to AC</button>
        `);

        const input = document.getElementById('wConvertPoints');
        const equiv = document.getElementById('wConvertEquiv');
        input.addEventListener('input', debounce(() => {
            const v = parseInt(input.value, 10) || 0;
            equiv.innerHTML = v > 0 ? `You receive <strong>${fmtAC(v / pointsPerAc)} AC</strong>` : '';
        }, 200));

        document.getElementById('wConvertBtn').addEventListener('click', async () => {
            const v = parseInt(input.value, 10) || 0;
            if (v <= 0) return modalError('Enter how many points to convert.');
            if (v > points) return modalError('You do not have that many points.');
            const btn = document.getElementById('wConvertBtn');
            btn.disabled = true; btn.innerHTML = '<span class="wallet-spinner"></span> Converting...';
            try {
                await window.WalletService.convertPoints(v);
                profile.xp_points -= v;
                closeModal();
                showToast(`Converted ${v.toLocaleString()} points to ${fmtAC(v / pointsPerAc)} AC`);
                await Promise.all([loadBalance(), loadTransactions(true)]);
            } catch (e) {
                modalError(e.message || 'Conversion failed.');
                btn.disabled = false; btn.textContent = 'Convert to AC';
            }
        });
    }

    // ---------- BUY ----------
    function openBuyModal() {
        openModal('Buy AC');
        const rate = config ? config.ac_to_ngn_rate : 1;
        setModal(`
            <div class="wallet-field">
                <label for="wBuyNgn">Amount in NGN</label>
                <input type="number" id="wBuyNgn" min="100" step="1" placeholder="10000" />
            </div>
            <div class="wallet-summary">
                <div class="wallet-summary-row"><span>You receive</span><span id="wBuyAc">0.00 AC</span></div>
                <div class="wallet-summary-row"><span>Exchange rate</span><span>1 AC = ${fmtNGN(rate)}</span></div>
                <div class="wallet-summary-row"><span>Transaction fee</span><span>₦0</span></div>
            </div>
        `, `
            <button type="button" class="btn btn-outline" data-close>Cancel</button>
            <button type="button" class="btn btn-primary" id="wBuyBtn">Buy AC</button>
        `);

        const ngnInput = document.getElementById('wBuyNgn');
        const acOut = document.getElementById('wBuyAc');
        ngnInput.addEventListener('input', debounce(() => {
            const v = parseFloat(ngnInput.value) || 0;
            acOut.textContent = fmtAC(v / rate) + ' AC';
        }, 200));

        document.getElementById('wBuyBtn').addEventListener('click', async () => {
            const v = parseFloat(ngnInput.value) || 0;
            if (v < 100) return modalError('Enter at least ₦100.');
            const btn = document.getElementById('wBuyBtn');
            btn.disabled = true; btn.innerHTML = '<span class="wallet-spinner"></span> Starting payment...';
            try {
                const result = await window.WalletService.initiateBuy(v);
                setModal(`
                    <div class="wallet-alert wallet-alert-info">
                        <i class="fas fa-circle-info"></i>
                        Complete your payment in the new tab. Your ${fmtAC(result.amount_ac)} AC will be credited automatically once payment is confirmed — this can take a minute.
                    </div>
                    <div class="wallet-summary"><div class="wallet-summary-row"><span>Reference</span><span>${escapeHtml(result.reference)}</span></div></div>
                `, `<button type="button" class="btn btn-primary" data-close>Done</button>`);
                window.open(result.payment_link, '_blank', 'noopener');
                await loadTransactions(true);
            } catch (e) {
                modalError(e.message || 'Could not start payment.');
                btn.disabled = false; btn.textContent = 'Buy AC';
            }
        });
    }

    // ---------- WITHDRAW ----------
    function openWithdrawModal() {
        openModal('Withdraw AC');
        const rate = config ? config.ac_to_ngn_rate : 1;
        const feePct = config ? config.withdrawal_fee_percent : 0;
        setModal(`
            <div class="wallet-field">
                <label for="wWdBank">Bank</label>
                <select id="wWdBank">${BANKS.map(b => `<option value="${b.code}">${escapeHtml(b.name)}</option>`).join('')}</select>
            </div>
            <div class="wallet-field">
                <label for="wWdAccount">Account Number</label>
                <input type="text" id="wWdAccount" maxlength="10" placeholder="0123456789" />
            </div>
            <div id="wWdResolvedSlot"></div>
            <div class="wallet-field">
                <label for="wWdAmount">Amount (AC)</label>
                <input type="number" id="wWdAmount" min="${config ? config.min_withdrawal_ac : 100}" step="0.01" placeholder="0.00" />
            </div>
            <div class="wallet-summary" id="wWdSummary" style="display:none;"></div>
        `, `
            <button type="button" class="btn btn-outline" data-close>Cancel</button>
            <button type="button" class="btn btn-secondary" id="wWdResolveBtn">Resolve Account</button>
        `);

        let resolvedName = null;
        document.getElementById('wWdResolveBtn').addEventListener('click', async () => {
            const bankCode = document.getElementById('wWdBank').value;
            const accountNumber = document.getElementById('wWdAccount').value.trim();
            if (accountNumber.length < 10) return modalError('Enter a valid 10-digit account number.');
            const btn = document.getElementById('wWdResolveBtn');
            btn.disabled = true; btn.innerHTML = '<span class="wallet-spinner"></span> Resolving...';
            try {
                resolvedName = await window.WalletService.resolveAccount(accountNumber, bankCode);
                document.getElementById('wWdResolvedSlot').innerHTML = `
                    <div class="wallet-alert wallet-alert-success"><i class="fas fa-circle-check"></i> Account Name: <strong>${escapeHtml(resolvedName)}</strong></div>`;
                btn.style.display = 'none';
                renderFooterConfirm();
            } catch (e) {
                modalError(e.message || 'Could not resolve account.');
            } finally {
                if (btn.style.display !== 'none') { btn.disabled = false; btn.textContent = 'Resolve Account'; }
            }
        });

        function renderFooterConfirm() {
            document.getElementById('walletModalFooter').insertAdjacentHTML('beforeend',
                `<button type="button" class="btn btn-primary" id="wWdConfirmBtn">Review Withdrawal</button>`);
            document.getElementById('wWdConfirmBtn').addEventListener('click', onWithdrawConfirm);
        }

        function onWithdrawConfirm() {
            const btn = document.getElementById('wWdConfirmBtn');
            const amount = parseFloat(document.getElementById('wWdAmount').value);
            const minAc = config ? config.min_withdrawal_ac : 100;
            if (!amount || amount < minAc) return modalError(`Minimum withdrawal is ${fmtAC(minAc)} AC.`);
            if (wallet && amount > wallet.available_ac) return modalError('Insufficient AC balance. Please enter a smaller amount.');

            if (btn.dataset.stage !== 'confirm') {
                const fee = amount * feePct / 100;
                const net = amount - fee;
                const summary = document.getElementById('wWdSummary');
                summary.style.display = 'block';
                summary.innerHTML = `
                    <div class="wallet-summary-row"><span>Bank</span><span>${escapeHtml(BANKS.find(b => b.code === document.getElementById('wWdBank').value)?.name || '')}</span></div>
                    <div class="wallet-summary-row"><span>Account</span><span>${escapeHtml(resolvedName)}</span></div>
                    <div class="wallet-summary-row"><span>Amount</span><span>${fmtAC(amount)} AC</span></div>
                    <div class="wallet-summary-row"><span>Value</span><span>${fmtNGN(amount * rate)}</span></div>
                    <div class="wallet-summary-row"><span>Fee</span><span>${fmtNGN(fee * rate)}</span></div>
                    <div class="wallet-summary-row"><span>Net payout</span><span>${fmtNGN(net * rate)}</span></div>`;
                btn.textContent = 'Confirm Withdrawal';
                btn.dataset.stage = 'confirm';
                return;
            }

            btn.disabled = true; btn.innerHTML = '<span class="wallet-spinner"></span> Submitting...';
            window.WalletService.requestWithdrawal({
                amountAc: amount,
                bankName: BANKS.find(b => b.code === document.getElementById('wWdBank').value)?.name,
                accountNumber: document.getElementById('wWdAccount').value.trim(),
                accountName: resolvedName,
            }).then(async () => {
                closeModal();
                showToast('Withdrawal submitted for review');
                await Promise.all([loadBalance(), loadTransactions(true)]);
            }).catch(e => {
                modalError(e.message || 'Withdrawal request failed.');
                btn.disabled = false; btn.textContent = 'Confirm Withdrawal';
            });
        }
    }

    // ---------- Init ----------
    async function init() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return;
        }
        currentUser = user;

        document.getElementById('walletHeroCoin').innerHTML = window.renderAceCoin('hero', { spin: true });

        const { profile: p } = await window.getUserProfile(user.id);
        profile = p || {};

        try {
            config = await window.WalletService.getConfig();
        } catch { config = { ac_to_ngn_rate: 1, points_per_ac: 100, send_fee_ac: 0, withdrawal_fee_percent: 0, min_withdrawal_ac: 100 }; }

        await Promise.all([loadBalance(), loadTransactions(true)]);

        window.WalletService.subscribeToWallet(user.id, () => {
            loadBalance();
            loadTransactions(true);
        });

        document.getElementById('walletPointsConvertLink').addEventListener('click', () => openConvertModal());

        document.getElementById('walletHideBtn').addEventListener('click', () => {
            balanceHidden = !balanceHidden;
            document.querySelector('#walletHideBtn i').className = balanceHidden ? 'fas fa-eye-slash' : 'fas fa-eye';
            renderBalance();
        });

        document.querySelectorAll('.wallet-action-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                if (action === 'send') openSendModal();
                else if (action === 'deposit') openDepositModal();
                else if (action === 'convert') openConvertModal();
                else if (action === 'buy') openBuyModal();
                else if (action === 'withdraw') openWithdrawModal();
            });
        });

        document.getElementById('walletViewAllBtn').addEventListener('click', () => loadTransactions(false));

        document.getElementById('walletModalClose').addEventListener('click', closeModal);
        document.getElementById('walletModalOverlay').addEventListener('click', (e) => {
            if (e.target.id === 'walletModalOverlay') closeModal();
        });
        document.getElementById('walletModalBody').addEventListener('click', (e) => {
            if (e.target.closest('[data-close]')) closeModal();
        });
        document.getElementById('walletModalFooter').addEventListener('click', (e) => {
            if (e.target.closest('[data-close]')) closeModal();
        });

        document.getElementById('walletDetailClose').addEventListener('click', () => {
            document.getElementById('walletDetailOverlay').classList.remove('active');
        });
        document.getElementById('walletDetailOverlay').addEventListener('click', (e) => {
            if (e.target.id === 'walletDetailOverlay') e.currentTarget.classList.remove('active');
        });

        // Returning from a Flutterwave redirect: ?purchase=REFERENCE
        const params = new URLSearchParams(window.location.search);
        const purchaseRef = params.get('purchase');
        if (purchaseRef) {
            history.replaceState(null, '', window.location.pathname);
            const tx = await window.WalletService.getTransactionByReference(purchaseRef);
            if (tx && tx.status === 'successful') showToast(`${fmtAC(tx.amount_ac)} AC credited to your wallet`);
            else showToast('Payment verification is still pending — your AC will be credited automatically after confirmation.');
        }
    }

    document.addEventListener('DOMContentLoaded', init);
})();
