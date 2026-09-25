// ======================================== */
// WalletService - Ace Varsity JAMB
// Thin abstraction over Supabase for the AC wallet. Every method here
// maps to one server-side RPC or Edge Function — no balance math or
// balance-changing logic lives in the browser. Swapping the backend
// later means changing this file only; dashboard-wallet.js never
// talks to Supabase directly.
// ======================================== */

(function () {
    'use strict';

    const EDGE_FN_BASE = null; // null = use the Supabase project's default Functions URL via sb.functions.invoke

    async function getConfig() {
        const { data, error } = await window.sb.from('wallet_config').select('*').eq('id', 1).single();
        if (error) throw error;
        return data;
    }

    async function getWallet(userId) {
        // Lazily created server-side the first time any wallet function runs;
        // for a pure read on a brand-new account, that row may not exist yet.
        const { data, error } = await window.sb.from('wallets').select('*').eq('user_id', userId).maybeSingle();
        if (error) throw error;
        return data || { available_ac: 0, pending_ac: 0, locked_ac: 0, wallet_identifier: null };
    }

    async function getTransactions(userId, { limit = 10, offset = 0 } = {}) {
        const { data, error } = await window.sb
            .from('wallet_transactions')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);
        if (error) throw error;
        return data || [];
    }

    async function getTransactionByReference(reference) {
        const { data, error } = await window.sb.from('wallet_transactions').select('*').eq('reference', reference).maybeSingle();
        if (error) throw error;
        return data;
    }

    function subscribeToWallet(userId, onChange) {
        const channel = window.sb
            .channel('wallet-' + userId)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets', filter: `user_id=eq.${userId}` }, onChange)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'wallet_transactions', filter: `user_id=eq.${userId}` }, onChange)
            .subscribe();
        return () => window.sb.removeChannel(channel);
    }

    async function findRecipient(username) {
        const { data, error } = await window.sb.rpc('wallet_find_recipient', { p_username: username });
        if (error) throw error;
        return (data && data[0]) || null;
    }

    async function sendAC(toUsername, amountAc) {
        const { data, error } = await window.sb.rpc('wallet_send', { p_to_username: toUsername, p_amount_ac: amountAc }).single();
        if (error) throw error;
        return data;
    }

    async function convertPoints(points) {
        const { data, error } = await window.sb.rpc('wallet_convert_points', { p_points: points }).single();
        if (error) throw error;
        return data;
    }

    async function requestWithdrawal({ amountAc, bankName, accountNumber, accountName }) {
        const { data, error } = await window.sb.rpc('wallet_request_withdrawal', {
            p_amount_ac: amountAc,
            p_bank_name: bankName,
            p_account_number: accountNumber,
            p_account_name: accountName,
        }).single();
        if (error) throw error;
        return data;
    }

    async function resolveAccount(accountNumber, bankCode) {
        const { data, error } = await window.sb.functions.invoke('wallet-resolve-account', {
            body: { account_number: accountNumber, bank_code: bankCode },
        });
        if (error) throw new Error(error.message || 'Could not resolve account');
        if (data && data.error) throw new Error(data.error);
        return data.account_name;
    }

    async function initiateBuy(amountNgn) {
        const { data, error } = await window.sb.functions.invoke('wallet-buy-initiate', {
            body: { amount_ngn: amountNgn },
        });
        if (error) throw new Error(error.message || 'Could not start payment');
        if (data && data.error) throw new Error(data.error);
        return data; // { reference, amount_ac, payment_link }
    }

    window.WalletService = {
        getConfig,
        getWallet,
        getTransactions,
        getTransactionByReference,
        subscribeToWallet,
        findRecipient,
        sendAC,
        convertPoints,
        requestWithdrawal,
        resolveAccount,
        initiateBuy,
    };
})();
