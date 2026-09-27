// ======================================== */
// REWARDS PAGE - Ace Varsity JAMB
// ======================================== */

(function () {
    'use strict';

    const REFERRAL_MILESTONES = [1, 3, 5, 10, 20, 30, 50];

    let currentUserId = null;
    let allAchievements = [];
    let earnedMap = {}; // achievement_id -> earned_at
    let currentFilter = 'all';

    function escapeHtml(str) {
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function timeAgo(dateStr) {
        const diffMs = Date.now() - new Date(dateStr).getTime();
        const mins = Math.floor(diffMs / 60000);
        if (mins < 1) return 'Just now';
        if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
        const days = Math.floor(hrs / 24);
        if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
        return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    async function init() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return;
        }
        currentUserId = user.id;

        // Catch-up check first, so anything the user already qualifies for
        // (e.g. they crossed a streak/follower threshold since their last
        // visit) unlocks before we render the badge grid.
        const { data: newlyEarned } = await window.sb.rpc('check_and_award_achievements', { p_user_id: user.id });
        if (newlyEarned && newlyEarned.length) {
            showUnlockToast(newlyEarned);
        }

        const [{ profile }, achievementsRes, userAchievementsRes, xpLogRes] = await Promise.all([
            window.getUserProfile(user.id),
            window.sb.from('achievements').select('*').order('sort_order'),
            window.sb.from('user_achievements').select('achievement_id, earned_at').eq('user_id', user.id),
            window.sb.from('xp_transactions').select('amount, reason, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10)
        ]);

        allAchievements = achievementsRes.data || [];
        earnedMap = {};
        (userAchievementsRes.data || []).forEach(ua => { earnedMap[ua.achievement_id] = ua.earned_at; });

        renderStats(profile, Object.keys(earnedMap).length);
        renderMilestones((profile && profile.referrals_count) || 0);
        renderBadges();
        renderXpActivity(xpLogRes.data || []);
    }

    function renderStats(profile, badgeCount) {
        document.getElementById('walletXP').textContent = ((profile && profile.xp_points) || 0).toLocaleString();
        document.getElementById('rewardsStreak').textContent = (profile && profile.streak_days) || 0;
        document.getElementById('rewardsReferrals').textContent = (profile && profile.referrals_count) || 0;
        document.getElementById('rewardsBadgeCount').textContent = `${badgeCount}/${allAchievements.length || 79}`;
    }

    function renderMilestones(referralsCount) {
        const grid = document.getElementById('milestonesGrid');

        // Build the milestones from the real referral badges (name + XP reward come from the
        // database). Fall back to the fixed list only if the badges could not be loaded.
        const fromBadges = allAchievements
            .filter(a => a.category === 'referral' && a.criteria_type === 'referrals_count')
            .sort((a, b) => a.criteria_value - b.criteria_value)
            .map(a => ({ target: a.criteria_value, name: a.name, xp: a.xp_reward, earned: !!earnedMap[a.id] }));
        const milestones = fromBadges.length
            ? fromBadges
            : REFERRAL_MILESTONES.map(target => ({ target, name: null, xp: null, earned: false }));

        grid.innerHTML = milestones.map(m => {
            const target = m.target;
            const unlocked = m.earned || referralsCount >= target;
            const progress = Math.min(100, Math.round((referralsCount / target) * 100));
            return `
                <div class="milestone-card ${unlocked ? 'unlocked' : ''}">
                    <div class="milestone-icon"><i class="fas ${unlocked ? 'fa-gift' : 'fa-lock'}" aria-hidden="true"></i></div>
                    <p class="milestone-title">Invite ${target} friend${target === 1 ? '' : 's'}</p>
                    <div class="milestone-progress-track">
                        <div class="milestone-progress-fill" style="width:${progress}%"></div>
                    </div>
                    <p class="milestone-progress-label">${Math.min(referralsCount, target)}/${target}${unlocked ? ' · Unlocked' : ''}</p>
                    ${m.name ? `<p class="milestone-reward">${escapeHtml(m.name)}${m.xp ? ' · +' + m.xp + ' XP' : ''}</p>` : ''}
                </div>`;
        }).join('');
    }

    function renderBadges() {
        const grid = document.getElementById('badgesGrid');
        const filtered = allAchievements.filter(a => {
            const isEarned = !!earnedMap[a.id];
            if (currentFilter === 'unlocked') return isEarned;
            if (currentFilter === 'locked') return !isEarned;
            return true;
        });

        if (!filtered.length) {
            grid.innerHTML = '<p class="rewards-empty-note">No badges match this filter yet.</p>';
            return;
        }

        grid.innerHTML = filtered.map(a => {
            const earnedAt = earnedMap[a.id];
            const isEarned = !!earnedAt;
            return `
                <div class="badge-card ${isEarned ? 'earned' : 'locked'}" title="${escapeHtml(a.description)}">
                    <div class="badge-card-icon"><i class="fas ${escapeHtml(a.icon)}"></i></div>
                    <p class="badge-card-name">${escapeHtml(a.name)}</p>
                    <p class="badge-card-desc">${escapeHtml(a.description)}</p>
                    ${isEarned
                        ? `<p class="badge-card-earned"><i class="fas fa-check-circle"></i> ${timeAgo(earnedAt)}</p>`
                        : (a.xp_reward > 0 ? `<p class="badge-card-xp">+${a.xp_reward} XP</p>` : '')}
                </div>`;
        }).join('');
    }

    function renderXpActivity(transactions) {
        const list = document.getElementById('xpActivityList');
        if (!transactions.length) {
            list.innerHTML = '<p class="rewards-empty-note">No XP activity yet — complete a practice session to start earning.</p>';
            return;
        }
        list.innerHTML = transactions.map(t => `
            <div class="xp-activity-row">
                <span class="xp-activity-reason">${escapeHtml(formatReason(t.reason))}</span>
                <span class="xp-activity-amount ${t.amount >= 0 ? 'positive' : 'negative'}">${t.amount >= 0 ? '+' : ''}${t.amount} XP</span>
                <span class="xp-activity-time">${timeAgo(t.created_at)}</span>
            </div>
        `).join('');
    }

    function formatReason(reason) {
        if (!reason) return 'Activity';
        if (reason.startsWith('achievement:')) {
            const code = reason.replace('achievement:', '');
            const match = allAchievements.find(a => a.code === code);
            return match ? `Unlocked "${match.name}"` : 'Achievement unlocked';
        }
        if (reason.startsWith('daily_challenge')) return 'Daily challenge completed';

        // Reasons are like "login_bonus:2026-09-20"; the part before ":" names the event.
        const key = reason.split(':')[0];
        const labels = {
            referral_bonus_referrer: 'Referral bonus: a friend joined with your username',
            referral_bonus_referred: "Referral bonus: you joined with a friend's username",
            practice_session_completed: 'Completed a practice session',
            mock_session_completed: 'Completed a mock exam',
            login_bonus: 'Daily login bonus',
            practice_page_view: 'Visited the practice page',
            subjects_overview_view: 'Visited the subjects page',
            syllabus_overview_view: 'Visited the syllabus page',
            referral_link_click: 'Shared your referral link',
            legal_page_view: 'Read a policy page',
            legal_page_engaged: 'Read a policy page carefully'
        };
        if (labels[key]) return labels[key];
        return reason.charAt(0).toUpperCase() + reason.slice(1);
    }

    function showUnlockToast(newlyEarned) {
        if (typeof window.showToast === 'function') {
            const names = newlyEarned.map(a => a.newly_earned_name).join(', ');
            window.showToast(`🏆 Achievement unlocked: ${names}!`, 'success');
        }
    }

    document.getElementById('badgesFilter')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.badges-filter-btn');
        if (!btn) return;
        document.querySelectorAll('.badges-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        renderBadges();
    });

    init();
})();
