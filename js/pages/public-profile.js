// ======================================== */
// PUBLIC PROFILE PAGE - Ace Varsity JAMB
// Loads a student's public profile by username (?u=username, or /u/username
// if a hosting rewrite is in place — see _redirects / vercel.json) via the
// get_public_profile RPC (supabase/phase-c-follows.sql), which returns only
// safe aggregates — no private data ever comes back from it.
// ======================================== */

(function () {
    'use strict';

    function getUsernameFromURL() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('u')) return params.get('u');
        const parts = window.location.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && parts[0] === 'u' && !/^index\.html?$/i.test(parts[1])) {
            return decodeURIComponent(parts[1]);
        }
        return null;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    // ------------------------------------------------------------------
    // ACHIEVEMENTS - live from the database
    // Reads the student's earned badges (user_achievements joined to
    // achievements). Both tables are publicly readable by design (see the
    // Privacy Policy), so this works for logged-out visitors too.
    // The list refreshes itself every minute while the tab is open, and
    // straight away when you come back to the tab, so new badges appear
    // without reloading the page.
    // ------------------------------------------------------------------
    const BADGES_COLLAPSED_COUNT = 12;
    const BADGES_REFRESH_MS = 60 * 1000;
    const BADGE_NEW_WINDOW_MS = 24 * 60 * 60 * 1000;

    const badgeState = { profile: null, rows: [], total: 0, showAll: false, lastFetch: 0, loading: false, timer: null };

    function safeBadgeIcon(icon) {
        // Icons come from the database as Font Awesome class names.
        return /^fa-[a-z0-9-]+$/.test(icon || '') ? icon : 'fa-award';
    }

    function timeAgo(dateStr) {
        const seconds = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
        if (seconds < 60) return 'just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
        const days = Math.floor(hours / 24);
        if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
        const months = Math.floor(days / 30);
        if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
        const years = Math.floor(days / 365);
        return `${years} year${years === 1 ? '' : 's'} ago`;
    }

    function setBadgeNote(text) {
        const note = document.getElementById('publicBadgesNote');
        // Only write when it changed, so screen readers are not re-announcing
        // the same text on every background refresh.
        if (note && note.textContent !== text) note.textContent = text;
    }

    function renderBadges() {
        const grid = document.getElementById('publicBadgesGrid');
        const toggle = document.getElementById('publicBadgesToggle');
        const retry = document.getElementById('publicBadgesRetry');
        const rows = badgeState.rows;
        retry.hidden = true;

        if (!rows.length) {
            grid.hidden = true;
            grid.innerHTML = '';
            toggle.hidden = true;
            setBadgeNote('No badges earned yet.');
            return;
        }

        const xp = rows.reduce((sum, r) => sum + (r.xp_reward || 0), 0);
        setBadgeNote(`${rows.length} of ${badgeState.total} badges earned · ${xp.toLocaleString()} XP from badges`);

        const visible = badgeState.showAll ? rows : rows.slice(0, BADGES_COLLAPSED_COUNT);
        grid.innerHTML = visible.map(r => {
            const isNew = (Date.now() - new Date(r.earned_at).getTime()) < BADGE_NEW_WINDOW_MS;
            return `
                <li class="public-badge${isNew ? ' is-new' : ''}" data-category="${escapeHtml(r.category || '')}">
                    <div class="public-badge-icon"><i class="fas ${safeBadgeIcon(r.icon)}" aria-hidden="true"></i></div>
                    <p class="public-badge-name">${escapeHtml(r.name)}${isNew ? ' <span class="public-badge-new">New</span>' : ''}</p>
                    <p class="public-badge-desc">${escapeHtml(r.description || '')}</p>
                    <p class="public-badge-earned"><i class="fas fa-check-circle" aria-hidden="true"></i> <time datetime="${escapeHtml(r.earned_at)}">${timeAgo(r.earned_at)}</time></p>
                </li>`;
        }).join('');
        grid.hidden = false;

        if (rows.length > BADGES_COLLAPSED_COUNT) {
            toggle.hidden = false;
            toggle.setAttribute('aria-expanded', String(badgeState.showAll));
            toggle.textContent = badgeState.showAll ? 'Show fewer badges' : `Show all ${rows.length} badges`;
        } else {
            toggle.hidden = true;
        }
    }

    async function loadBadges(quiet) {
        if (badgeState.loading || !badgeState.profile) return;
        badgeState.loading = true;
        try {
            const [earnedRes, totalRes] = await Promise.all([
                window.sb
                    .from('user_achievements')
                    .select('earned_at, achievements ( id, name, description, icon, category, xp_reward )')
                    .eq('user_id', badgeState.profile.id)
                    .order('earned_at', { ascending: false }),
                window.sb.from('achievements').select('id', { count: 'exact', head: true })
            ]);
            if (earnedRes.error) throw earnedRes.error;

            badgeState.rows = (earnedRes.data || [])
                .filter(r => r.achievements)
                .map(r => Object.assign({ earned_at: r.earned_at }, r.achievements))
                .sort((a, b) => new Date(b.earned_at) - new Date(a.earned_at));
            if (!totalRes.error && typeof totalRes.count === 'number') badgeState.total = totalRes.count;
            if (!badgeState.total) badgeState.total = Math.max(badgeState.rows.length, 72);
            badgeState.lastFetch = Date.now();
            renderBadges();
        } catch (err) {
            console.error('Could not load achievements:', err);
            // A failed background refresh keeps what is already on screen.
            if (!quiet || !badgeState.lastFetch) {
                document.getElementById('publicBadgesGrid').hidden = true;
                document.getElementById('publicBadgesToggle').hidden = true;
                setBadgeNote('We could not load this student\'s badges right now.');
                document.getElementById('publicBadgesRetry').hidden = false;
            }
        } finally {
            badgeState.loading = false;
        }
    }

    function startAchievements(profile) {
        badgeState.profile = profile;

        document.getElementById('publicBadgesToggle').addEventListener('click', function () {
            badgeState.showAll = !badgeState.showAll;
            renderBadges();
        });
        document.getElementById('publicBadgesRetry').addEventListener('click', function () {
            setBadgeNote('Loading badges…');
            loadBadges(false);
        });

        loadBadges(false);

        // Keep it live: refresh every minute while the tab is visible ...
        badgeState.timer = setInterval(function () {
            if (!document.hidden) loadBadges(true);
        }, BADGES_REFRESH_MS);
        // ... and right away when the student comes back to the tab.
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden && Date.now() - badgeState.lastFetch > 30 * 1000) loadBadges(true);
        });
    }

    async function init() {
        const username = getUsernameFromURL();
        const loadingEl = document.getElementById('profileLoading');
        const notFoundEl = document.getElementById('profileNotFound');
        const contentEl = document.getElementById('profileContent');

        if (!username) {
            loadingEl.hidden = true;
            notFoundEl.hidden = false;
            return;
        }

        const { data, error } = await window.sb.rpc('get_public_profile', { p_username: username });
        const profile = (data && data.length) ? data[0] : null;

        if (error || !profile) {
            loadingEl.hidden = true;
            notFoundEl.hidden = false;
            return;
        }

        // Who's viewing this page (if anyone), to decide what the follow
        // area should show.
        const { user: viewer } = await window.getCurrentUser();

        renderProfile(profile);
        startAchievements(profile);
        await renderFollowArea(profile, viewer);

        loadingEl.hidden = true;
        contentEl.hidden = false;
        document.title = `${profile.full_name || profile.username} (@${profile.username}) - Ace Varsity JAMB`;
    }

    function renderProfile(profile) {
        const initials = (profile.full_name || profile.username || '?')
            .split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        document.getElementById('publicAvatarInitials').textContent = initials;
        const avatarBox = document.getElementById('publicAvatar');
        if (typeof window.avatarGradient === 'function') {
            avatarBox.style.background = window.avatarGradient(profile.id);
        }
        const avatarImg = document.getElementById('publicAvatarImage');
        if (profile.avatar_url) {
            avatarImg.src = profile.avatar_url;
            avatarImg.hidden = false;
            document.getElementById('publicAvatarInitials').style.display = 'none';
        }

        document.getElementById('publicName').textContent = profile.full_name || profile.username;
        document.getElementById('publicUsername').textContent = '@' + profile.username;

        const bioEl = document.getElementById('publicBio');
        if (profile.bio) {
            bioEl.textContent = profile.bio;
            bioEl.hidden = false;
        }

        const planBadge = document.getElementById('publicPlanBadge');
        if (profile.is_premium) {
            planBadge.classList.remove('badge-gray');
            planBadge.classList.add('badge-gold');
            planBadge.innerHTML = '<i class="fas fa-crown"></i> Premium';
        } else {
            planBadge.classList.remove('badge-gold');
            planBadge.classList.add('badge-gray');
            planBadge.innerHTML = '<i class="fas fa-circle-user"></i> Basic';
        }

        document.getElementById('publicJoined').textContent = new Date(profile.created_at)
            .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

        document.getElementById('publicFollowers').textContent = profile.followers_count || 0;
        document.getElementById('publicFollowing').textContent = profile.following_count || 0;
        document.getElementById('publicStreak').textContent = profile.streak_days || 0;
        document.getElementById('publicPractices').textContent = profile.total_practices || 0;
        document.getElementById('publicAvgScore').textContent = (profile.avg_score || 0) + '%';
    }

    async function renderFollowArea(profile, viewer) {
        const area = document.getElementById('followArea');

        if (!viewer) {
            area.innerHTML = `
                <a href="/auth/login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}" class="btn btn-outline">
                    <i class="fas fa-right-to-bracket"></i> Log in to Follow
                </a>`;
            return;
        }

        if (viewer.id === profile.id) {
            area.innerHTML = `
                <a href="/dashboard/profile.html" class="btn btn-outline">
                    <i class="fas fa-pen"></i> This is you — Edit Profile
                </a>`;
            return;
        }

        const { data: existingFollow } = await window.sb
            .from('follows')
            .select('follower_id')
            .eq('follower_id', viewer.id)
            .eq('following_id', profile.id)
            .maybeSingle();

        renderFollowButton(area, viewer.id, profile.id, !!existingFollow);
    }

    function renderFollowButton(area, viewerId, profileId, isFollowing) {
        area.innerHTML = isFollowing
            ? `<button class="btn btn-outline following-btn" id="followBtn" data-following="true">
                   <i class="fas fa-user-check"></i> <span>Following</span>
               </button>`
            : `<button class="btn btn-primary" id="followBtn" data-following="false">
                   <i class="fas fa-user-plus"></i> <span>Follow</span>
               </button>`;

        const btn = document.getElementById('followBtn');
        if (isFollowing) {
            btn.addEventListener('mouseenter', () => {
                btn.innerHTML = '<i class="fas fa-user-xmark"></i> <span>Unfollow</span>';
                btn.classList.add('unfollow-hover');
            });
            btn.addEventListener('mouseleave', () => {
                if (btn.dataset.following === 'true') {
                    btn.innerHTML = '<i class="fas fa-user-check"></i> <span>Following</span>';
                    btn.classList.remove('unfollow-hover');
                }
            });
        }

        btn.addEventListener('click', async () => {
            btn.disabled = true;
            const nowFollowing = btn.dataset.following === 'true';

            if (nowFollowing) {
                const { error } = await window.sb
                    .from('follows')
                    .delete()
                    .eq('follower_id', viewerId)
                    .eq('following_id', profileId);
                btn.disabled = false;
                if (error) { console.error('Unfollow failed:', error); return; }
                renderFollowButton(area, viewerId, profileId, false);
                adjustFollowerCount(-1);
            } else {
                const { error } = await window.sb
                    .from('follows')
                    .insert({ follower_id: viewerId, following_id: profileId });
                btn.disabled = false;
                if (error) { console.error('Follow failed:', error); return; }
                renderFollowButton(area, viewerId, profileId, true);
                adjustFollowerCount(1);
            }
        });
    }

    function adjustFollowerCount(delta) {
        const el = document.getElementById('publicFollowers');
        el.textContent = Math.max(0, parseInt(el.textContent, 10) + delta);
    }

    init();
})();
