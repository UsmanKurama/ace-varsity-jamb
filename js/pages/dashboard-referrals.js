// ======================================== */
// REFER & EARN PAGE - Ace Varsity JAMB
// ======================================== */

(function () {
    'use strict';

    const QR_CDN = 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';
    let referralLink = '';
    let shareMessage = '';
    let profileForCard = null;

    function escapeHtml(str) {
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function ensureQrLib() {
        if (window.QRCode) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-qrcode-lib]');
            if (existing) {
                existing.addEventListener('load', () => resolve());
                existing.addEventListener('error', reject);
                return;
            }
            const s = document.createElement('script');
            s.src = QR_CDN;
            s.setAttribute('data-qrcode-lib', '1');
            s.onload = () => resolve();
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    async function init() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return;
        }

        const { profile } = await window.getUserProfile(user.id);
        profileForCard = profile;

        if (!profile || !profile.username) {
            document.getElementById('noUsernameNote').hidden = false;
            return;
        }

        referralLink = `${window.location.origin}/r/${encodeURIComponent(profile.username)}`;
        shareMessage = `I'm preparing for JAMB with Ace Varsity JAMB — real past questions, a full syllabus, and progress tracking. Join me:`;

        document.getElementById('referralContent').hidden = false;
        document.getElementById('referralLinkInput').value = referralLink;

        wireShareButtons();
        renderQrCode();
        await renderReferrals(user.id);
        wireShareCardDownload();
    }

    // ---------- Copy link ---------- */
    document.getElementById('copyReferralLinkBtn')?.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(referralLink);
            flashButton('copyReferralLinkBtn', '<i class="fas fa-check"></i> Copied!');
            recordReferralLinkClick();
        } catch (err) {
            const input = document.getElementById('referralLinkInput');
            input.select();
            document.execCommand('copy');
            flashButton('copyReferralLinkBtn', '<i class="fas fa-check"></i> Copied!');
            recordReferralLinkClick();
        }
    });

    function flashButton(id, html) {
        const btn = document.getElementById(id);
        if (!btn) return;
        const original = btn.innerHTML;
        btn.innerHTML = html;
        setTimeout(() => { btn.innerHTML = original; }, 1800);
    }

    // Award XP for clicking/sharing the referral link (capped at once
    // per day server-side — see recordPointEvent).
    function recordReferralLinkClick() {
        if (typeof window.recordPointEvent === 'function') {
            window.recordPointEvent('referral_link_click');
        }
    }

    // ---------- QR code ---------- */
    async function renderQrCode() {
        const box = document.getElementById('referralQrCode');
        try {
            await ensureQrLib();
            new window.QRCode(box, {
                text: referralLink,
                width: 160,
                height: 160,
                colorDark: '#1E3A8A',
                colorLight: '#ffffff'
            });
        } catch (err) {
            box.innerHTML = '<p class="rewards-empty-note">QR code unavailable right now.</p>';
        }
    }

    // ---------- Social share links ---------- */
    // WhatsApp, Facebook, X, and Telegram all support pre-filled web share
    // URLs, so those go straight to the right compose screen. Instagram and
    // TikTok have no equivalent web share-intent URL for arbitrary links —
    // there is no "prefilled Instagram post" link that works from a
    // website — so those fall back to the device's native share sheet
    // (which *does* list Instagram/TikTok as targets on a phone) or, on
    // desktop where there's no share sheet, a copy-to-clipboard prompt.
    function wireShareButtons() {
        const encodedLink = encodeURIComponent(referralLink);
        const encodedMsg = encodeURIComponent(shareMessage);

        document.getElementById('shareWhatsApp').href = `https://wa.me/?text=${encodedMsg}%20${encodedLink}`;
        document.getElementById('shareFacebook').href = `https://www.facebook.com/sharer/sharer.php?u=${encodedLink}`;
        document.getElementById('shareX').href = `https://twitter.com/intent/tweet?text=${encodedMsg}&url=${encodedLink}`;
        document.getElementById('shareTelegram').href = `https://t.me/share/url?url=${encodedLink}&text=${encodedMsg}`;

        ['shareWhatsApp', 'shareFacebook', 'shareX', 'shareTelegram'].forEach((id) => {
            document.getElementById(id)?.addEventListener('click', recordReferralLinkClick);
        });

        const handleNativeShareFallback = async (e) => {
            e.preventDefault();
            if (navigator.share) {
                try {
                    await navigator.share({ title: 'Ace Varsity JAMB', text: shareMessage, url: referralLink });
                    recordReferralLinkClick();
                    return;
                } catch (err) {
                    // user cancelled the share sheet — fall through to the note below
                }
            }
            try {
                await navigator.clipboard.writeText(referralLink);
                recordReferralLinkClick();
            } catch (err) { /* clipboard unavailable — note still explains what to do */ }
            document.getElementById('instagramTikTokNote').hidden = false;
        };

        document.getElementById('shareInstagram').addEventListener('click', handleNativeShareFallback);
        document.getElementById('shareTikTok').addEventListener('click', handleNativeShareFallback);
    }

    // ---------- Referred users list ---------- */
    async function renderReferrals(userId) {
        const { data: referrals } = await window.sb
            .from('referrals')
            .select('referred_id, created_at')
            .eq('referrer_id', userId)
            .order('created_at', { ascending: false });

        document.getElementById('totalReferrals').textContent = (referrals || []).length;

        const listEl = document.getElementById('referredList');
        if (!referrals || !referrals.length) {
            listEl.innerHTML = '<p class="rewards-empty-note">No referrals yet — share your link to get started!</p>';
            return;
        }

        // get_public_profiles_by_ids() is a SECURITY DEFINER RPC (see
        // supabase migration add_safe_public_profile_rpcs) — a direct
        // `.from('profiles')` select on other users' rows is blocked by
        // RLS (profiles only exposes SELECT for auth.uid() = id), which
        // used to make every referred user show up as a blank "Student".
        const ids = referrals.map(r => r.referred_id);
        const { data: profiles } = await window.sb
            .rpc('get_public_profiles_by_ids', { p_ids: ids });

        const profileById = {};
        (profiles || []).forEach(p => { profileById[p.id] = p; });

        listEl.innerHTML = referrals.map(r => {
            const p = profileById[r.referred_id];
            const name = p ? (p.full_name || p.username || 'Student') : 'Student';
            const username = p && p.username ? `@${p.username}` : '';
            const joined = new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
            const avatarStyle = window.avatarGradient ? `background:${window.avatarGradient(r.referred_id)}` : '';
            return `
                <div class="referred-row">
                    <span class="referred-avatar" style="${avatarStyle}">${escapeHtml(initials)}</span>
                    <div class="referred-info">
                        <span class="referred-name">${escapeHtml(name)}</span>
                        ${username ? `<span class="referred-username">${escapeHtml(username)}</span>` : ''}
                    </div>
                    ${p && p.is_premium ? '<span class="badge badge-gold"><i class="fas fa-crown"></i> Premium</span>' : ''}
                    <span class="referred-joined">Joined ${joined}</span>
                </div>`;
        }).join('');
    }

    // ---------- Downloadable share card ---------- */
    function wireShareCardDownload() {
        document.getElementById('downloadShareCardBtn')?.addEventListener('click', () => {
            drawShareCard();
            const canvas = document.getElementById('shareCardCanvas');
            const link = document.createElement('a');
            link.download = `ace-varsity-jamb-${(profileForCard.username || 'student')}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }

    function drawShareCard() {
        const canvas = document.getElementById('shareCardCanvas');
        const ctx = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#1E3A8A');
        grad.addColorStop(1, '#3B5BDB');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Gold accent circle (decorative)
        ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
        ctx.beginPath();
        ctx.arc(W - 100, 100, 260, 0, Math.PI * 2);
        ctx.fill();

        // Avatar circle with initials
        const name = (profileForCard && (profileForCard.full_name || profileForCard.username)) || 'Student';
        const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(W / 2, 340, 110, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1E3A8A';
        ctx.font = 'bold 90px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(initials, W / 2, 350);

        // Name
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 56px sans-serif';
        ctx.fillText(name, W / 2, 530);

        // Username
        if (profileForCard && profileForCard.username) {
            ctx.fillStyle = '#F59E0B';
            ctx.font = '38px sans-serif';
            ctx.fillText('@' + profileForCard.username, W / 2, 590);
        }

        // Stats row
        const streak = (profileForCard && profileForCard.streak_days) || 0;
        const xp = (profileForCard && profileForCard.xp_points) || 0;
        ctx.font = 'bold 44px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`🔥 ${streak}-day streak     ⚡ ${xp} XP`, W / 2, 690);

        // CTA
        ctx.font = '34px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText('is preparing for JAMB with', W / 2, 780);
        ctx.font = 'bold 48px sans-serif';
        ctx.fillStyle = '#F59E0B';
        ctx.fillText('Ace Varsity JAMB', W / 2, 840);

        // Referral link
        ctx.font = '30px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(referralLink.replace('https://', ''), W / 2, 940);
    }

    init();
})();
