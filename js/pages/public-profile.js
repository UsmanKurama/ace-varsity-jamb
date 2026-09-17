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
