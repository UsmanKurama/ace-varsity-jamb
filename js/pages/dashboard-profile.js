// ======================================== */
// PROFILE PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE USER DATA
    // ======================================== */
    let userData = {
        name: '',
        email: '',
        phone: '',
        jambYear: '',
        school: '',
        memberSince: '',
        practices: 0,
        streak: 0,
        avgScore: 0,
        premium: false,
        verified: false,
        avatarUrl: '',
        parentContact: '',
        username: '',
        usernameUpdatedAt: null,
        bio: '',
        bioUpdatedAt: null
    };
    let currentUserId = null;
    let currentUserEmail = null;

    async function loadProfileData() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return false;
        }
        currentUserId = user.id;
        currentUserEmail = user.email;

        const { profile } = await window.getUserProfile(user.id);

        const { data: sessions } = await window.sb
            .from('practice_results')
            .select('score')
            .eq('user_id', user.id)
            .limit(1000);

        const practices = sessions ? sessions.length : 0;
        const avgScore = practices ? Math.round(sessions.reduce((s, r) => s + (r.score || 0), 0) / practices) : 0;

        userData = {
            name: (profile && profile.full_name) || user.email.split('@')[0],
            email: user.email,
            phone: (profile && profile.phone) || '',
            jambYear: (profile && profile.jamb_year) || '',
            school: (profile && profile.school_name) || '',
            memberSince: new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            practices,
            streak: (profile && profile.streak_days) || 0,
            avgScore,
            premium: !!(profile && profile.is_premium),
            verified: !!user.email_confirmed_at,
            avatarUrl: (profile && profile.avatar_url) || '',
            parentContact: (profile && profile.parent_contact) || '',
            username: (profile && profile.username) || '',
            usernameUpdatedAt: (profile && profile.username_updated_at) || null,
            bio: (profile && profile.bio) || '',
            bioUpdatedAt: (profile && profile.bio_updated_at) || null,
            rawProfile: profile || null
        };
        return true;
    }


    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const avatarInitials = document.getElementById('avatarInitials');
    const avatarImage = document.getElementById('avatarImage');
    const avatarFileInput = document.getElementById('avatarFileInput');
    const profileName = document.getElementById('profileName');
    const profileEmail = document.getElementById('profileEmail');
    const memberSince = document.getElementById('memberSince');
    const profilePractices = document.getElementById('profilePractices');
    const profileStreak = document.getElementById('profileStreak');
    const profileScore = document.getElementById('profileScore');
    const profileUsernameDisplay = document.getElementById('profileUsernameDisplay');
    const profileUsernameText = document.getElementById('profileUsernameText');

    // Form fields
    const fullName = document.getElementById('fullName');
    const emailAddress = document.getElementById('emailAddress');
    const phoneNumber = document.getElementById('phoneNumber');
    const jambYear = document.getElementById('jambYear');
    const schoolName = document.getElementById('schoolName');
    const parentContact = document.getElementById('parentContact');
    const usernameInput = document.getElementById('username');
    const usernameHint = document.getElementById('usernameHint');
    const usernameStatus = document.getElementById('usernameStatus');
    const bioInput = document.getElementById('bio');
    const bioHint = document.getElementById('bioHint');

    // Days remaining until a cooldown (started at `updatedAt`, lasting
    // `days` days) is over. Returns 0 once it's over or was never started.
    function cooldownDaysLeft(updatedAt, days) {
        if (!updatedAt) return 0;
        const elapsedMs = Date.now() - new Date(updatedAt).getTime();
        const remainingMs = (days * 24 * 60 * 60 * 1000) - elapsedMs;
        return remainingMs > 0 ? Math.ceil(remainingMs / (24 * 60 * 60 * 1000)) : 0;
    }

    // ======================================== */
    // LIVE USERNAME AVAILABILITY CHECK
    // usernameAvailability: null = not checked / not applicable (e.g. it's
    // just their current username, unchanged), true = available,
    // false = taken. The save handler below blocks submission when this is
    // false, but the database's unique constraint remains the real,
    // final word — this is purely so a duplicate shows up before saving
    // instead of only as an error after.
    // ======================================== */
    let usernameAvailability = null;
    let usernameCheckToken = 0;
    let usernameCheckTimer = null;

    function setUsernameStatus(state, text) {
        if (!usernameStatus) return;
        usernameStatus.className = 'input-status input-status-' + state;
        usernameStatus.innerHTML = text;
    }

    function clearUsernameStatus() {
        usernameAvailability = null;
        if (usernameStatus) {
            usernameStatus.className = 'input-status';
            usernameStatus.innerHTML = '';
        }
    }

    async function checkUsernameAvailability(value) {
        const token = ++usernameCheckToken;
        setUsernameStatus('checking', '<i class="fas fa-spinner fa-spin"></i> Checking availability…');

        // is_username_available() is a SECURITY DEFINER RPC (see
        // supabase migration add_safe_public_profile_rpcs) — a direct
        // `.from('profiles')` select on another user's row is blocked by
        // RLS (profiles only exposes SELECT for auth.uid() = id), which
        // used to make this check always report "available" even when a
        // name was already taken.
        const { data, error } = await window.sb
            .rpc('is_username_available', { p_username: value });

        if (token !== usernameCheckToken) return; // a newer keystroke has already superseded this check

        if (error) {
            // Don't block on a network hiccup — the DB constraint still
            // has the final say when they actually save.
            clearUsernameStatus();
            return;
        }

        if (data === false) {
            usernameAvailability = false;
            setUsernameStatus('taken', '<i class="fas fa-circle-xmark"></i> Already taken');
        } else {
            usernameAvailability = true;
            setUsernameStatus('available', '<i class="fas fa-circle-check"></i> Available');
        }
    }

    if (usernameInput) {
        usernameInput.addEventListener('input', () => {
            const value = usernameInput.value.trim();
            clearTimeout(usernameCheckTimer);
            usernameCheckToken++; // invalidate any in-flight check immediately

            if (!value || value === userData.username) {
                clearUsernameStatus();
                return;
            }
            if (!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(value)) {
                usernameAvailability = null;
                setUsernameStatus('invalid', '<i class="fas fa-triangle-exclamation"></i> Invalid format');
                return;
            }
            setUsernameStatus('checking', '<i class="fas fa-spinner fa-spin"></i> Checking availability…');
            usernameCheckTimer = setTimeout(() => checkUsernameAvailability(value), 500);
        });
    }

    // ======================================== */
    // UPDATE PROFILE DISPLAY
    // ======================================== */
    function updateProfileDisplay() {
        const initials = userData.name.split(' ').map(n => n[0]).join('').toUpperCase();
        avatarInitials.textContent = initials;
        if (typeof window.avatarGradient === 'function') {
            document.getElementById('profileAvatar').style.background = window.avatarGradient(currentUserId || userData.name);
        }
        if (userData.avatarUrl && avatarImage) {
            avatarImage.src = userData.avatarUrl;
            avatarImage.hidden = false;
            avatarInitials.style.display = 'none';
        } else if (avatarImage) {
            avatarImage.hidden = true;
            avatarInitials.style.display = '';
        }
        profileName.textContent = userData.name;
        profileEmail.textContent = userData.email;
        memberSince.textContent = userData.memberSince;
        profilePractices.textContent = userData.practices;
        profileStreak.textContent = userData.streak;
        profileScore.textContent = userData.avgScore + '%';

        if (profileUsernameDisplay && profileUsernameText) {
            if (userData.username) {
                profileUsernameText.textContent = userData.username;
                profileUsernameDisplay.hidden = false;
                const link = document.getElementById('viewPublicProfileLink');
                if (link) link.href = `/u/index.html?u=${encodeURIComponent(userData.username)}`;
            } else {
                profileUsernameDisplay.hidden = true;
            }
        }

        // Plan status is always shown, one way or the other — not just
        // when premium — so it's clear to the user (and, on the public
        // profile page, to other visitors) which plan they're on.
        const premiumBadge = document.getElementById('premiumBadge');
        if (premiumBadge) {
            const plan = window.Entitlements ? window.Entitlements.getUserPlan(userData.rawProfile) : (userData.premium ? 'pro' : 'basic');
            const BADGE_CLASS = { basic: 'badge-gray', pro: 'badge-blue', premium: 'badge-gold' };
            const BADGE_ICON = { basic: 'fa-circle-user', pro: 'fa-star', premium: 'fa-crown' };
            premiumBadge.classList.remove('badge-gray', 'badge-blue', 'badge-gold');
            premiumBadge.classList.add(BADGE_CLASS[plan] || 'badge-gray');
            const label = window.Entitlements ? window.Entitlements.getPlanLabel(plan) : (userData.premium ? 'Premium' : 'Basic');
            premiumBadge.innerHTML = `<i class="fas ${BADGE_ICON[plan] || 'fa-circle-user'}"></i> ${label}`;
        }
        const verifiedBadge = document.getElementById('verifiedBadge');
        if (verifiedBadge) verifiedBadge.hidden = !userData.verified;

        const upgradeBanner = document.getElementById('upgradeBanner');
        // Still shown for both Basic and Pro (there's always a higher tier
        // to upgrade to until Premium); hidden only once Premium is reached.
        if (upgradeBanner) {
            const plan = window.Entitlements ? window.Entitlements.getUserPlan(userData.rawProfile) : (userData.premium ? 'pro' : 'basic');
            upgradeBanner.hidden = plan === 'premium';
        }

        // Update form fields
        fullName.value = userData.name;
        emailAddress.value = userData.email;
        phoneNumber.value = userData.phone || '';
        jambYear.value = userData.jambYear;
        schoolName.value = userData.school || '';
        if (parentContact) parentContact.value = userData.parentContact || '';

        if (usernameInput) {
            usernameInput.value = userData.username || '';
            const daysLeft = cooldownDaysLeft(userData.usernameUpdatedAt, 30);
            if (daysLeft > 0) {
                usernameInput.setAttribute('readonly', 'readonly');
                if (usernameHint) usernameHint.textContent = `You can change your username again in ${daysLeft} day${daysLeft === 1 ? '' : 's'}.`;
            } else {
                usernameInput.removeAttribute('readonly');
                if (usernameHint) usernameHint.textContent = '3-20 characters: letters, numbers, and underscores. This becomes your referral link.';
            }
        }
        if (bioInput) {
            bioInput.value = userData.bio || '';
            const daysLeft = cooldownDaysLeft(userData.bioUpdatedAt, 7);
            if (daysLeft > 0) {
                bioInput.setAttribute('readonly', 'readonly');
                if (bioHint) bioHint.textContent = `You can update your bio again in ${daysLeft} day${daysLeft === 1 ? '' : 's'}.`;
            } else {
                bioInput.removeAttribute('readonly');
                if (bioHint) bioHint.textContent = 'Shown on your public profile. Max 280 characters.';
            }
        }
    }

    // ======================================== */
    // PASSWORD TOGGLE
    // ======================================== */
    document.querySelectorAll('.password-toggle').forEach(btn => {
        btn.addEventListener('click', function() {
            const targetId = this.dataset.target;
            const input = document.getElementById(targetId);
            if (input) {
                const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
                input.setAttribute('type', type);
                this.querySelector('i').className = type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
                this.setAttribute('aria-label', type === 'password' ? 'Show password' : 'Hide password');
            }
        });
    });

    // ======================================== */
    // PASSWORD REQUIREMENTS
    // ======================================== */
    const passwordRules = {
        length: { regex: /.{8,}/ },
        uppercase: { regex: /[A-Z]/ },
        lowercase: { regex: /[a-z]/ },
        number: { regex: /[0-9]/ },
        special: { regex: /[!@#$%^&*(),.?":{}|<>]/ }
    };

    function validatePassword(password) {
        let allValid = true;
        document.querySelectorAll('#passwordRequirements .req-item').forEach(item => {
            const rule = item.dataset.rule;
            const isValid = passwordRules[rule]?.regex.test(password) || false;
            if (isValid) {
                item.classList.remove('invalid');
                item.classList.add('valid');
                item.querySelector('i').className = 'fas fa-check-circle';
            } else {
                item.classList.remove('valid');
                item.classList.add('invalid');
                item.querySelector('i').className = 'fas fa-circle';
                allValid = false;
            }
        });
        return allValid;
    }

    const newPassword = document.getElementById('newPassword');
    if (newPassword) {
        newPassword.addEventListener('input', function() {
            validatePassword(this.value);
        });
    }

    // ======================================== */
    // TABS
    // ======================================== */
    const tabs = document.querySelectorAll('.settings-tab');
    const panes = document.querySelectorAll('.settings-pane');

    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            // Update tabs
            tabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');

            // Update panes
            const tabId = this.dataset.tab;
            panes.forEach(pane => {
                pane.classList.remove('active');
                if (pane.id === `pane-${tabId}`) {
                    pane.classList.add('active');
                }
            });
        });
    });

    // ======================================== */
    // FORM SUBMISSIONS
    // ======================================== */
    // Personal Form
    document.getElementById('personalForm')?.addEventListener('submit', async function(e) {
        e.preventDefault();

        const newUsername = usernameInput ? usernameInput.value.trim() : userData.username;
        if (usernameInput && !usernameInput.hasAttribute('readonly') && newUsername !== userData.username) {
            if (!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(newUsername)) {
                showToast('️ Username must be 3-20 characters: letters, numbers, and underscores, starting with a letter.', 'warning');
                return;
            }
            if (usernameAvailability === false) {
                showToast('️ That username is already taken. Please choose another.', 'warning');
                return;
            }
        }
        const newBio = bioInput ? bioInput.value.trim() : userData.bio;

        // Update user data
        userData.name = fullName.value;
        userData.phone = phoneNumber.value;
        userData.jambYear = jambYear.value;
        userData.school = schoolName.value;
        userData.parentContact = parentContact ? parentContact.value : userData.parentContact;

        const updates = {
            full_name: userData.name,
            phone: userData.phone,
            jamb_year: userData.jambYear,
            school_name: userData.school,
            parent_contact: userData.parentContact
        };
        if (usernameInput && !usernameInput.hasAttribute('readonly')) updates.username = newUsername;
        if (bioInput && !bioInput.hasAttribute('readonly')) updates.bio = newBio;

        const { error } = await window.updateUserProfile(currentUserId, updates);

        if (error) {
            // The 30-day/7-day cooldowns are enforced by a database trigger
            // (see supabase/phase-b-profile-upgrades.sql) — if someone
            // finds a way to submit before their local cooldown check
            // clears (e.g. an old cached page), Postgres rejects it and we
            // just surface that message rather than a raw error dump.
            if (error.message && /username can only be changed/i.test(error.message)) {
                showToast('️ You can only change your username once every 30 days.', 'warning');
            } else if (error.message && /bio can only be changed/i.test(error.message)) {
                showToast('️ You can only update your bio once every 7 days.', 'warning');
            } else if (error.code === '23505') {
                showToast('️ That username is already taken. Please choose another.', 'warning');
            } else {
                showToast('️ Could not save changes: ' + error.message, 'warning');
            }
            return;
        }

        userData.username = (updates.username !== undefined) ? updates.username : userData.username;
        userData.bio = (updates.bio !== undefined) ? updates.bio : userData.bio;
        if (updates.username !== undefined) userData.usernameUpdatedAt = new Date().toISOString();
        if (updates.bio !== undefined) userData.bioUpdatedAt = new Date().toISOString();
        clearUsernameStatus();

        updateProfileDisplay();
        showToast('Personal information updated successfully!', 'success');
    });

    // Security Form
    document.getElementById('securityForm')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        const current = document.getElementById('currentPassword').value;
        const newPwd = document.getElementById('newPassword').value;
        const confirm = document.getElementById('confirmPassword').value;

        if (!current || !newPwd || !confirm) {
            showToast('️ Please fill in all password fields.', 'warning');
            return;
        }

        if (newPwd !== confirm) {
            showToast('️ Passwords do not match.', 'warning');
            return;
        }

        if (!validatePassword(newPwd)) {
            showToast('️ Password does not meet all requirements.', 'warning');
            return;
        }

        const submitBtn = this.querySelector('button[type="submit"]');
        const original