// ======================================== */
// REGISTER PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // GUEST-ONLY PAGE: bounce signed-in users straight to their dashboard
    // ======================================== */
    if (typeof window.redirectIfAuthenticated === 'function') {
        window.redirectIfAuthenticated('/dashboard/');
    }

    // ======================================== */
    // REFERRAL CODE (optional)
    // The code is a friend's username. It can arrive pre-filled from a
    // referral link (?ref=username) or be typed in. It is checked live
    // (check_referral_code) and sent to Supabase together with the new
    // account (user metadata "referral_code"); a database trigger links the
    // two accounts, which also works when email confirmation is required.
    // See supabase/phase-i-referral-entry.sql. If someone skips it here they
    // can add it later from their dashboard.
    // ======================================== */
    const referralInput = document.getElementById('registerReferral');
    const referralGroup = document.getElementById('referralGroup');
    const referralStatusEl = document.getElementById('referralStatus');
    const referralErrorEl = document.getElementById('referralError');
    const referralBanner = document.getElementById('referralBanner');
    const referralBannerName = document.getElementById('referralBannerUsername');

    // The "Invited by" banner sits above the form, so it is only used for people who arrive through
    // a referral link (it appears at page load). Typed codes use the reserved status line instead,
    // because a banner appearing mid-tap would move the submit button.
    const referralLinkCode = (new URLSearchParams(window.location.search).get('ref') || '').replace(/^@/, '').slice(0, 21).toLowerCase();

    // valid: true (exists) | false (does not exist / wrong format) | null (not checked / could not check)
    const referralState = { valid: null, username: null, checkedFor: '', timer: null, run: 0 };

    function referralCodeValue() {
        return window.AceReferral ? window.AceReferral.normalize(referralInput ? referralInput.value : '') : '';
    }

    function showReferralState(kind, text) {
        if (!referralGroup) return;
        referralGroup.classList.toggle('error', kind === 'error');
        referralGroup.classList.toggle('referral-ok', kind === 'ok');
        if (referralErrorEl) referralErrorEl.textContent = kind === 'error' ? text : '';
        // The hint under the box never changes, and this status line always keeps its
        // space, so nothing on the page moves while the user is tapping "Create account".
        if (referralStatusEl) {
            referralStatusEl.textContent = kind === 'ok' || kind === 'checking' ? text : '';
        }
        if (referralInput) referralInput.setAttribute('aria-invalid', kind === 'error' ? 'true' : 'false');
        if (referralBanner && referralBannerName) {
            const show = kind === 'ok' && referralState.username && referralLinkCode &&
                referralCodeValue().toLowerCase() === referralLinkCode;
            referralBanner.hidden = !show;
            if (show) referralBannerName.textContent = referralState.username;
        }
    }

    // Checks the current value. Resolves to true/false/null like referralState.valid.
    async function verifyReferral() {
        const code = referralCodeValue();
        const myRun = ++referralState.run;

        if (!code) {
            referralState.valid = null; referralState.username = null; referralState.checkedFor = '';
            showReferralState('idle');
            return null;
        }
        if (!window.AceReferral || !window.AceReferral.looksValid(code)) {
            referralState.valid = false; referralState.username = null; referralState.checkedFor = code;
            showReferralState('error', window.AceReferral ? window.AceReferral.messageFor('format') : 'Please check the username.');
            return false;
        }

        showReferralState('checking', 'Checking username…');
        try {
            const result = await window.AceReferral.check(code);
            if (myRun !== referralState.run) return referralState.valid; // a newer check superseded this one
            referralState.checkedFor = code;
            if (result.valid) {
                referralState.valid = true; referralState.username = result.username;
                showReferralState('ok', 'Great! You were invited by @' + result.username + '. You will both earn ' + window.AceReferral.formatXp(window.AceReferral.BONUS_XP) + ' XP.');
                return true;
            }
            referralState.valid = false; referralState.username = null;
            showReferralState('error', "We couldn't find that username. Check the spelling, or clear the box to skip.");
            return false;
        } catch (err) {
            // Could not check (offline etc.). Do not block sign-up; the server ignores unknown codes.
            if (myRun !== referralState.run) return referralState.valid;
            console.warn('Referral code check failed:', err);
            referralState.valid = null; referralState.username = null; referralState.checkedFor = code;
            showReferralState('idle');
            return null;
        }
    }

    if (referralInput) {
        const fromLink = new URLSearchParams(window.location.search).get('ref');
        if (fromLink) {
            referralInput.value = fromLink.replace(/^@/, '').slice(0, 21);
            verifyReferral();
        }
        referralInput.addEventListener('input', function () {
            referralState.valid = null;
            clearTimeout(referralState.timer);
            if (!referralCodeValue()) { verifyReferral(); return; }
            showReferralState('idle');
            referralState.timer = setTimeout(verifyReferral, 500);
        });
    }

    // Called on submit. Returns false (and shows why) if a code was entered but does not exist.
    async function referralGate() {
        const code = referralCodeValue();
        if (!code) return true;
        clearTimeout(referralState.timer);
        const verdict = referralState.checkedFor === code && referralState.valid !== null
            ? referralState.valid
            : await verifyReferral();
        if (verdict === false) {
            if (referralInput) {
                referralGroup.scrollIntoView({ behavior: 'smooth', block: 'center' });
                referralInput.focus();
            }
            return false;
        }
        return true;
    }

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const registerForm = document.getElementById('registerForm');
    const nameInput = document.getElementById('registerName');
    const parentContactInput = document.getElementById('registerParentContact');
    const emailInput = document.getElementById('registerEmail');
    const passwordInput = document.getElementById('registerPassword');
    const confirmInput = document.getElementById('registerConfirmPassword');
    const termsCheck = document.getElementById('termsCheck');
    const registerBtn = document.getElementById('registerBtn');
    const formStatus = document.getElementById('formStatus');
    const passwordToggle = document.getElementById('passwordToggle');
    const passwordToggleIcon = document.getElementById('passwordToggleIcon');

    const nameError = document.getElementById('nameError');
    const parentContactError = document.getElementById('parentContactError');
    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');
    const confirmError = document.getElementById('confirmError');
    const termsError = document.getElementById('termsError');

    const passwordRequirements = document.getElementById('passwordRequirements');
    const reqItems = passwordRequirements ? passwordRequirements.querySelectorAll('.req-item') : [];

    // ======================================== */
    // PASSWORD REQUIREMENTS
    // ======================================== */
    const passwordRules = {
        length: {
            regex: /.{8,}/,
            label: 'At least 8 characters'
        },
        uppercase: {
            regex: /[A-Z]/,
            label: 'One uppercase letter'
        },
        lowercase: {
            regex: /[a-z]/,
            label: 'One lowercase letter'
        },
        number: {
            regex: /[0-9]/,
            label: 'One number'
        },
        special: {
            regex: /[!@#$%^&*(),.?":{}|<>]/,
            label: 'One special character'
        }
    };

    function validatePasswordStrength(password) {
        let valid = true;
        let allValid = true;

        reqItems.forEach(item => {
            const rule = item.getAttribute('data-rule');
            const ruleConfig = passwordRules[rule];
            if (ruleConfig) {
                const isValid = ruleConfig.regex.test(password);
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
                if (!isValid) valid = false;
            }
        });

        return allValid;
    }

    // ======================================== */
    // REAL-TIME VALIDATION
    // ======================================== */
    function validateName(value) {
        return value.trim().length >= 2;
    }

    function validateParentContact(value) {
        const digits = value.replace(/\D/g, '');
        return digits.length >= 7;
    }

    function validateEmail(value) {
        return /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/.test(value.trim());
    }

    function validatePasswordLength(value) {
        return value.trim().length >= 8;
    }

    function validateConfirmPassword(value) {
        return value === passwordInput.value;
    }

    // Name validation
    if (nameInput) {
        nameInput.addEventListener('blur', function() {
            const formGroup = this.closest('.form-group');
            if (this.value.trim() && !validateName(this.value)) {
                formGroup.classList.add('error');
                if (nameError) nameError.textContent = 'Please enter your full name (minimum 2 characters)';
            } else {
                formGroup.classList.remove('error');
            }
        });

        nameInput.addEventListener('input', function() {
            const formGroup = this.closest('.form-group');
            if (formGroup.classList.contains('error')) {
                if (this.value.trim() && validateName(this.value)) {
                    formGroup.classList.remove('error');
                }
            }
        });
    }

    // Parent/guardian contact validation
    if (parentContactInput) {
        parentContactInput.addEventListener('blur', function() {
            const formGroup = this.closest('.form-group');
            if (this.value.trim() && !validateParentContact(this.value)) {
                formGroup.classList.add('error');
                if (parentContactError) parentContactError.textContent = 'Please enter a valid phone number';
            } else {
                formGroup.classList.remove('error');
            }
        });

        parentContactInput.addEventListener('input', function() {
            const formGroup = this.closest('.form-group');
            if (formGroup.classList.contains('error')) {
                if (this.value.trim() && validateParentContact(this.value)) {
                    formGroup.classList.remove('error');
                }
            }
        });
    }

    // Email validation
    if (emailInput) {
        emailInput.addEventListener('blur', function() {
            const formGroup = this.closest('.form-group');
            if (this.value.trim() && !validateEmail(this.value)) {
                formGroup.classList.add('error');
                if (emailError) emailError.textContent = 'Please enter a valid email address';
            } else {
                formGroup.classList.remove('error');
            }
        });

        emailInput.addEventListener('input', function() {
            const formGroup = this.closest('.form-group');
            if (formGroup.classList.contains('error')) {
                if (this.value.trim() && validateEmail(this.value)) {
                    formGroup.classList.remove('error');
                }
            }
        });
    }

    // Password validation with requirements
    if (passwordInput) {
        passwordInput.addEventListener('input', function() {
            const isValid = validatePasswordStrength(this.value);
            const formGroup = this.closest('.form-group');
            
            // Check length requirement
            if (this.value.trim() && !validatePasswordLength(this.value)) {
                formGroup.classList.add('error');
                if (passwordError) passwordError.textContent = 'Password must be at least 8 characters';
            } else if (this.value.trim() && isValid) {
                formGroup.classList.remove('error');
            } else if (this.value.trim() && !isValid) {
                formGroup.classList.add('error');
                if (passwordError) passwordError.textContent = 'Please meet all password requirements';
            } else {
                formGroup.classList.remove('error');
            }

            // Also validate confirm password if it has value
            if (confirmInput && confirmInput.value.trim()) {
                const confirmGroup = confirmInput.closest('.form-group');
                if (confirmInput.value === this.value) {
                    confirmGroup.classList.remove('error');
                } else {
                    confirmGroup.classList.add('error');
                    if (confirmError) confirmError.textContent = 'Passwords do not match';
                }
            }
        });

        passwordInput.addEventListener('blur', function() {
            const formGroup = this.closest('.form-group');
            if (this.value.trim() && !validatePasswordLength(this.value)) {
                formGroup.classList.add('error');
                if (passwordError) passwordError.textContent = 'Password must be at least 8 characters';
            }
        });
    }

    // Confirm password validation
    if (confirmInput) {
        confirmInput.addEventListener('input', function() {
            const formGroup = this.closest('.form-group');
            if (this.value.trim() && this.value !== passwordInput.value) {
                formGroup.classList.add('error');
                if (confirmError) confirmError.textContent = 'Passwords do not match';
            } else if (this.value.trim() && this.value === passwordInput.value) {
                formGroup.classList.remove('error');
            } else {
                formGroup.classList.remove('error');
            }
        });

        confirmInput.addEventListener('blur', function() {
            const formGroup = this.closest('.form-group');
            if (this.value.trim() && this.value !== passwordInput.value) {
                formGroup.classList.add('error');
                if (confirmError) confirmError.textContent = 'Passwords do not match';
            }
        });
    }

    // Terms validation
    if (termsCheck) {
        termsCheck.addEventListener('change', function() {
            const formGroup = this.closest('.form-group');
            if (this.checked) {
                formGroup.classList.remove('error');
            }
        });
    }

    // ======================================== */
    // PASSWORD TOGGLE VISIBILITY
    // ======================================== */
    if (passwordToggle && passwordInput) {
        passwordToggle.addEventListener('click', function() {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            passwordToggleIcon.className = type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
        });
    }

    // ======================================== */
    // FORM SUBMISSION
    // ======================================== */
    if (registerForm) {
        registerForm.addEventListener('submit', function(e) {
            e.preventDefault();

            // Validate all fields
            let isValid = true;

            // Name validation
            if (!nameInput.value.trim() || !validateName(nameInput.value)) {
                nameInput.closest('.form-group').classList.add('error');
                if (nameError) nameError.textContent = 'Please enter your full name (minimum 2 characters)';
                isValid = false;
            }

            // Parent/guardian contact validation
            if (!parentContactInput.value.trim() || !validateParentContact(parentContactInput.value)) {
                parentContactInput.closest('.form-group').classList.add('error');
                if (parentContactError) parentContactError.textContent = 'Please enter your parent/guardian\'s phone number';
                isValid = false;
            }

            // Email validation
            if (!emailInput.value.trim() || !validateEmail(emailInput.value)) {
                emailInput.closest('.form-group').classList.add('error');
                if (emailError) emailError.textContent = 'Please enter a valid email address';
                isValid = false;
            }

            // Password validation
            const isPasswordValid = validatePasswordStrength(passwordInput.value);
            if (!passwordInput.value.trim() || !validatePasswordLength(passwordInput.value) || !isPasswordValid) {
                passwordInput.closest('.form-group').classList.add('error');
                if (passwordError) passwordError.textContent = 'Please meet all password requirements';
                isValid = false;
            }

            // Confirm password validation
            if (!confirmInput.value.trim() || confirmInput.value !== passwordInput.value) {
                confirmInput.closest('.form-group').classList.add('error');
                if (confirmError) confirmError.textContent = 'Passwords do not match';
                isValid = false;
            }

            // Terms validation
            if (!termsCheck.checked) {
                termsCheck.closest('.form-group').classList.add('error');
                if (termsError) termsError.textContent = 'Please agree to the terms to continue';
                isValid = false;
            }

            if (!isValid) {
                // Scroll to first error
                const firstError = document.querySelector('.form-group.error');
                if (firstError) {
                    firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                return;
            }

            // Submit form (a code that was entered but does not exist stops here)
            referralGate().then(function (allowed) {
                if (allowed) submitRegistration();
            });
        });
    }

    // ======================================== */
    // SUBMIT REGISTRATION
    // ======================================== */
    async function submitRegistration() {
        const originalText = registerBtn.innerHTML;
        registerBtn.disabled = true;
        registerBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Creating Account...';
        registerBtn.classList.add('loading');

        const name = nameInput.value.trim();
        const parentContact = parentContactInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();
        // Exact spelling from the check if we have it, otherwise what was typed
        const referralCode = referralState.username || referralCodeValue();

        try {
            const { data, error } = await window.sb.auth.signUp({
                email: email,
                password: password,
                options: {
                    data: Object.assign(
                        { full_name: name, parent_contact: parentContact },
                        referralCode ? { referral_code: referralCode } : {}
                    )
                }
            });

            if (error) {
                showStatus('error', error.message || 'Could not create account.');
                registerBtn.innerHTML = originalText;
                registerBtn.disabled = false;
                registerBtn.classList.remove('loading');
                return;
            }

            const needsEmailConfirmation = data?.user && !data.session;

            if (data && data.user && data.session && referralCode) {
                // Safety net only: the database trigger has already applied the
                // code from the sign-up metadata. record_referral() is idempotent
                // and now only works for the signed-in user's own account.
                try {
                    await window.sb.rpc('record_referral', {
                        p_referred_id: data.user.id,
                        p_referrer_username: referralCode
                    });
                } catch (refErr) {
                    console.error('record_referral failed:', refErr);
                }
            }

            const bonusNote = referralState.valid === true && window.AceReferral
                ? ' Your ' + window.AceReferral.formatXp(window.AceReferral.BONUS_XP) + ' XP referral bonus will be waiting on your Rewards page.'
                : '';
            showStatus('success', (needsEmailConfirmation
                ? 'Account created! Please check your email to confirm your account before signing in.'
                : 'Account created successfully! Welcome to Ace Varsity JAMB!') + bonusNote);

            registerBtn.innerHTML = originalText;
            registerBtn.disabled = false;
            registerBtn.classList.remove('loading');

            setTimeout(function() {
                window.location.href = needsEmailConfirmation ? '/auth/login.html' : '/dashboard/';
            }, 2000);
        } catch (err) {
            console.error('Registration error:', err);
            showStatus('error', 'Something went wrong. Please try again.');
            registerBtn.innerHTML = originalText;
            registerBtn.disabled = false;
            registerBtn.classList.remove('loading');
        }
    }

    // ======================================== */
    // STATUS DISPLAY
    // ======================================== */
    function showStatus(type, message) {
        if (!formStatus) return;

        formStatus.className = 'form-status ' + type;
        formStatus.textContent = message;
        formStatus.style.display = 'block';

        // Auto hide after 10 seconds for non-success
        if (type !== 'success') {
            clearTimeout(window.statusTimeout);
            window.statusTimeout = setTimeout(function() {
                formStatus.style.display = 'none';
            }, 10000);
        }
    }

    // ======================================== */
    // SOCIAL SIGN UP (Placeholder)
    // ======================================== */
    const googleSignUp = document.getElementById('googleSignUp');
    const facebookSignUp = document.getElementById('facebookSignUp');

    if (googleSignUp) {
        googleSignUp.addEventListener('click', function() {
            showStatus('info', 'Google sign up coming soon! Stay tuned.');
            console.log('Google sign up clicked');
            // TODO: Implement Google OAuth
        });
    }

    if (facebookSignUp) {
        facebookSignUp.addEventListener('click', function() {
            showStatus('info', 'Facebook sign up coming soon! Stay tuned.');
            console.log('Facebook sign up clicked');
            // TODO: Implement Facebook OAuth
        });
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // 'n' key to focus name field
        if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            if (nameInput) {
                nameInput.focus();
                nameInput.select();
            }
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Sign Up Page');
    console.log('Create your free account and start preparing for JAMB.');
    console.log('Press "n"to focus the name field');

})();