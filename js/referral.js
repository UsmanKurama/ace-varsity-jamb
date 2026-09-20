// ======================================== */
// REFERRAL CODES - Ace Varsity JAMB
// A referral code is the referrer's username.
//
// Shared by:
//   - the sign-up page (optional "Referral code" field)
//   - the dashboard (a card for people who did not enter a code at sign-up)
//
// Talks to Supabase through three functions from
// supabase/phase-i-referral-entry.sql:
//   check_referral_code(p_code)  - does this username exist? (works logged out)
//   claim_referral(p_code)       - link the logged-in user to a referrer, once
//   (sign-up applies a code passed as user metadata via a database trigger)
// ======================================== */

(function () {
    'use strict';

    const FORMAT = /^[A-Za-z][A-Za-z0-9_]{2,19}$/;
    const DISMISS_KEY = 'acevarsity_referral_card_dismissed';
    // Shown in messages. The database (referral_bonus_xp()) is what actually pays; on a
    // successful claim we show the number it reports.
    const BONUS_XP = 2000;

    function formatXp(n) { return Number(n).toLocaleString('en-US'); }

    const MESSAGES = {
        empty: "Enter your friend's username first.",
        format: 'Usernames are 3 to 20 letters, numbers or underscores, and start with a letter.',
        not_found: "We couldn't find that username. Please check the spelling with your friend.",
        already_referred: "You've already added a referral, so it can't be changed.",
        own_code: "That's your own username. Enter the friend who invited you.",
        mutual: 'You invited that friend, so they cannot also be your referrer.',
        not_authenticated: 'Please log in again to continue.',
        network: "We couldn't reach the server. Check your connection and try again.",
        unknown: 'Something went wrong. Please try again.'
    };

    function normalize(value) {
        return String(value || '').trim().replace(/^@/, '');
    }

    function looksValid(value) {
        return FORMAT.test(normalize(value));
    }

    function messageFor(code) {
        return MESSAGES[code] || MESSAGES.unknown;
    }

    // Does this username exist? Throws if the request itself fails, so callers
    // can tell "no such user" (valid:false) apart from "could not check".
    async function check(code) {
        const { data, error } = await window.sb.rpc('check_referral_code', { p_code: normalize(code) });
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        return { valid: !!(row && row.valid), username: (row && row.username) || null };
    }

    // Link the logged-in user to a referrer. Never throws; always returns
    // { ok, code, referrer_username? } where code is one of MESSAGES' keys
    // (or "success").
    async function claim(code) {
        try {
            const { data, error } = await window.sb.rpc('claim_referral', { p_code: normalize(code) });
            if (error) return { ok: false, code: 'network' };
            if (data && typeof data === 'object') return data;
            return { ok: false, code: 'unknown' };
        } catch (err) {
            return { ok: false, code: 'network' };
        }
    }

    // true / false, or null if we could not tell (we then keep the card hidden).
    async function alreadyReferred(userId) {
        try {
            const { data, error } = await window.sb
                .from('referrals')
                .select('id')
                .eq('referred_id', userId)
                .maybeSingle();
            if (error) return null;
            return !!data;
        } catch (err) {
            return null;
        }
    }

    // ------------------------------------------------------------------
    // DASHBOARD CARD: "Did a friend invite you?"
    // Markup: an element with [data-referral-claim] (see dashboard/index.html).
    // Shown only to signed-in users who have no referrer yet.
    // ------------------------------------------------------------------
    function dismissed() {
        try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch (e) { return false; }
    }

    function rememberDismissed() {
        try { localStorage.setItem(DISMISS_KEY, '1'); } catch (e) { /* private mode: fine */ }
    }

    function setupCard(card) {
        const form = card.querySelector('[data-referral-form]');
        const input = card.querySelector('[data-referral-input]');
        const button = card.querySelector('[data-referral-submit]');
        const status = card.querySelector('[data-referral-status]');
        const dismissBtn = card.querySelector('[data-referral-dismiss]');
        if (!form || !input || !button || !status) return;

        function say(text, kind) {
            status.textContent = text;
            status.className = 'referral-claim-status' + (kind ? ' is-' + kind : '');
            input.setAttribute('aria-invalid', kind === 'error' ? 'true' : 'false');
        }

        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            const code = normalize(input.value);

            if (!code) { say(messageFor('empty'), 'error'); input.focus(); return; }
            if (!FORMAT.test(code)) { say(messageFor('format'), 'error'); input.focus(); return; }

            button.disabled = true;
            const original = button.textContent;
            button.textContent = 'Checking…';
            say('', '');

            const result = await claim(code);

            button.disabled = false;
            button.textContent = original;

            if (result.ok) {
                form.hidden = true;
                if (dismissBtn) dismissBtn.hidden = true;
                say("You're all set! You and @" + (result.referrer_username || code) + ' each earned ' + formatXp(result.bonus_xp || BONUS_XP) + ' XP.', 'success');
                setTimeout(function () { card.hidden = true; }, 6000);
                return;
            }

            if (result.code === 'already_referred') {
                say(messageFor('already_referred'), 'error');
                setTimeout(function () { card.hidden = true; }, 4000);
                return;
            }

            if (result.code === 'not_authenticated') {
                window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
                return;
            }

            say(messageFor(result.code), 'error');
            input.focus();
        });

        input.addEventListener('input', function () {
            if (status.classList.contains('is-error')) say('', '');
        });

        if (dismissBtn) {
            dismissBtn.addEventListener('click', function () {
                rememberDismissed();
                card.hidden = true;
            });
        }
    }

    async function initClaimCards() {
        const cards = document.querySelectorAll('[data-referral-claim]');
        if (!cards.length || !window.sb || typeof window.getCurrentUser !== 'function') return;

        const { user } = await window.getCurrentUser();
        if (!user) return;

        // Only people who have not been referred yet. If we cannot tell
        // (network error), stay hidden rather than show a card that may not apply.
        const referred = await alreadyReferred(user.id);
        if (referred !== false) return;

        cards.forEach(function (card) {
            // The dashboard home card can be dismissed; the Refer & Earn page one always shows.
            if (card.hasAttribute('data-dismissible') && dismissed()) return;
            setupCard(card);
            card.hidden = false;
        });
    }

    window.AceReferral = {
        normalize: normalize,
        looksValid: looksValid,
        messageFor: messageFor,
        BONUS_XP: BONUS_XP,
        formatXp: formatXp,
        check: check,
        claim: claim,
        alreadyReferred: alreadyReferred
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initClaimCards);
    } else {
        initClaimCards();
    }
})();
