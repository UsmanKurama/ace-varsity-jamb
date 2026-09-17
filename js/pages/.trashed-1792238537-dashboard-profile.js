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
            bioUpdatedAt: (profile && profile.bio_updated_at) || null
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
            if (userData.premium) {
                premiumBadge.classList.remove('badge-gray');
                premiumBadge.classList.add('badge-gold');
                premiumBadge.innerHTML = '<i class="fas fa-crown"></i> Premium';
            } else {
                premiumBadge.classList.remove('badge-gold');
                premiumBadge.classList.add('badge-gray');
                premiumBadge.innerHTML = '<i class="fas fa-circle-user"></i> Basic';
            }
        }
        const verifiedBadge = document.getElementById('verifiedBadge');
        if (verifiedBadge) verifiedBadge.hidden = !userData.verified;

        const upgradeBanner = document.getElementById('upgradeBanner');
        if (upgradeBanner) upgradeBanner.hidden = userData.premium;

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
        const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying…';
        }

        // updateUser() alone would change the password using nothing but the
        // active session — it never actually checks the "current password"
        // field the form asks for, so a wrong entry there was silently
        // accepted. Re-authenticating with it first makes that field do
        // what its label says.
        const { error: verifyError } = await window.sb.auth.signInWithPassword({
            email: currentUserEmail,
            password: current
        });

        if (verifyError) {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalBtnHtml; }
            showToast('️ Your current password is incorrect.', 'warning');
            return;
        }

        const { error } = await window.sb.auth.updateUser({ password: newPwd });

        if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalBtnHtml; }

        if (error) {
            showToast('️ '+ error.message, 'warning');
            return;
        }

        showToast('Password updated successfully!', 'success');
        document.getElementById('securityForm').reset();
        document.querySelectorAll('#passwordRequirements .req-item').forEach(item => {
            item.classList.remove('valid', 'invalid');
            item.querySelector('i').className = 'fas fa-circle';
        });
    });

    // Preferences Form
    document.getElementById('preferencesForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        showToast('️ Preferences saved successfully!', 'success');
    });

    // Notifications Form
    document.getElementById('notificationsForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        showToast('Notification settings updated!', 'success');
    });

    // ======================================== */
    // ACTION BUTTONS
    // ======================================== */
    // Change Avatar
    document.getElementById('changeAvatar')?.addEventListener('click', function() {
        if (avatarFileInput) avatarFileInput.click();
    });

    avatarFileInput?.addEventListener('change', async function() {
        const file = this.files && this.files[0];
        if (!file) return;

        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            showToast('️ Please choose a PNG, JPG, or WEBP image.', 'warning');
            this.value = '';
            return;
        }
        if (file.size > 3 * 1024 * 1024) {
            showToast('️ Image must be smaller than 3MB.', 'warning');
            this.value = '';
            return;
        }

        const changeAvatarBtn = document.getElementById('changeAvatar');
        if (changeAvatarBtn) {
            changeAvatarBtn.disabled = true;
            changeAvatarBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Uploading...';
        }

        try {
            const ext = file.name.split('.').pop().toLowerCase();
            const filePath = `${currentUserId}/avatar.${ext}`;

            const { error: uploadError } = await window.sb.storage
                .from('avatars')
                .upload(filePath, file, { upsert: true, cacheControl: '3600' });

            if (uploadError) throw uploadError;

            const { data: publicUrlData } = window.sb.storage.from('avatars').getPublicUrl(filePath);
            // Cache-bust so the new photo shows immediately even if the filename is unchanged
            const avatarUrl = `${publicUrlData.publicUrl}?t=${Date.now()}`;

            const { error: updateError } = await window.updateUserProfile(currentUserId, { avatar_url: avatarUrl });
            if (updateError) throw updateError;

            userData.avatarUrl = avatarUrl;
            updateProfileDisplay();
            showToast('Profile photo updated!', 'success');
        } catch (err) {
            console.error('Avatar upload failed:', err);
            showToast('️ Could not upload photo: '+ (err.message || 'please try again.'), 'warning');
        } finally {
            this.value = '';
            if (changeAvatarBtn) {
                changeAvatarBtn.disabled = false;
                changeAvatarBtn.innerHTML = '<i class="fas fa-camera"></i> Change Photo';
            }
        }
    });

    // Reset Progress
    document.getElementById('resetProgress')?.addEventListener('click', async function() {
        if (!confirm('This will permanently clear your practice history, scores, and streak. Your account stays active. Continue?')) {
            return;
        }
        const btn = this;
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Resetting…';

        try {
            const { error: resultsError } = await window.sb
                .from('practice_results')
                .delete()
                .eq('user_id', currentUserId);
            if (resultsError) throw resultsError;

            const { error: sessionsError } = await window.sb
                .from('practice_sessions')
                .delete()
                .eq('user_id', currentUserId);
            if (sessionsError) throw sessionsError;

            await window.sb
                .from('saved_questions')
                .delete()
                .eq('user_id', currentUserId);

            const { error: profileError } = await window.updateUserProfile(currentUserId, {
                streak_days: 0,
                last_active_date: null
            });
            if (profileError) throw profileError;

            userData.practices = 0;
            userData.streak = 0;
            userData.avgScore = 0;
            updateProfileDisplay();
            showToast('Your progress has been reset.', 'success');
        } catch (err) {
            console.error('Reset progress failed:', err);
            showToast('️ Could not reset progress: ' + (err.message || 'please try again.'), 'warning');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
        }
    });

    // Delete Account (soft-delete / deactivation — see
    // supabase/phase-b-profile-upgrades.sql). Their data is kept; they just
    // can't sign back in with these credentials afterwards.
    document.getElementById('deleteAccount')?.addEventListener('click', async function() {
        if (!confirm('️ Are you sure you want to deactivate your account? You will be signed out immediately and won\'t be able to log back in with these details.')) {
            return;
        }
        if (!confirm('This is your last chance to change your mind. Deactivate your account now?')) {
            return;
        }

        const btn = this;
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deactivating…';

        const { error } = await window.updateUserProfile(currentUserId, {
            is_deleted: true,
            deleted_at: new Date().toISOString()
        });

        if (error) {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
            showToast('️ Could not deactivate your account: ' + error.message, 'warning');
            return;
        }

        showToast('Your account has been deactivated. Signing you out…', 'info');
        setTimeout(() => { window.signOut(); }, 1200);
    });

    // Export Data
    document.getElementById('exportData')?.addEventListener('click', function() {
        const data = {
            user: {
                name: userData.name,
                username: userData.username,
                bio: userData.bio,
                email: userData.email,
                phone: userData.phone,
                jambYear: userData.jambYear,
                memberSince: userData.memberSince,
                practices: userData.practices,
                streak: userData.streak,
                avgScore: userData.avgScore
            },
            exportedAt: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ace-varsity-jamb-profile-data-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('Profile data exported successfully!', 'success');
    });

    // ======================================== */
    // TOAST NOTIFICATION
    // ======================================== */
    const TOAST_ICONS = {
        success: { icon: 'fa-circle-check', color: '#10B981' },
        warning: { icon: 'fa-triangle-exclamation', color: '#F59E0B' },
        error: { icon: 'fa-circle-exclamation', color: '#EF4444' },
        info: { icon: 'fa-circle-info', color: 'var(--primary-gold, #F59E0B)' }
    };

    function showToast(message, type = 'info') {
        const toast = document.getElementById('toastMsg');
        const toastText = document.getElementById('toastText');
        const toastIcon = document.getElementById('toastIcon');
        if (!toast || !toastText) return;

        toastText.textContent = message;
        if (toastIcon) {
            const iconInfo = TOAST_ICONS[type] || TOAST_ICONS.info;
            toastIcon.className = `fas ${iconInfo.icon}`;
            toastIcon.style.color = iconInfo.color;
        }
        toast.className = `newsletter-toast ${type}`;
        toast.style.display = 'flex';

        if (type === 'success') {
            toast.style.borderLeftColor = '#10B981';
            toast.style.background = 'rgba(16, 185, 129, 0.15)';
        } else if (type === 'warning') {
            toast.style.borderLeftColor = '#F59E0B';
            toast.style.background = 'rgba(245, 158, 11, 0.15)';
        } else {
            toast.style.borderLeftColor = 'var(--primary-gold)';
            toast.style.background = 'rgba(15, 25, 45, 0.95)';
        }

        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                toast.style.display = 'none';
            }, 300);
        }, 3000);
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // Ctrl+1-4 for tab switching
        if (e.ctrlKey && e.key >= '1' && e.key <= '4') {
            e.preventDefault();
            const tabIndex = parseInt(e.key) - 1;
            const tabsList = document.querySelectorAll('.settings-tab');
            if (tabsList[tabIndex]) {
                tabsList[tabIndex].click();
            }
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Profile');
    console.log('Manage your account settings and preferences.');
    console.log('Ctrl+1-4 to switch between tabs');

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    (async function initProfile() {
        const ok = await loadProfileData();
        if (ok) {
            if (emailAddress) emailAddress.setAttribute('readonly', 'readonly');
            updateProfileDisplay();
        }
    })();

})();