// ======================================== */
// LOGIN PAGE - Ace Varsity JAMB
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
    // DOM ELEMENTS
    // ======================================== */
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const rememberMe = document.getElementById('rememberMe');
    const loginBtn = document.getElementById('loginBtn');
    const formStatus = document.getElementById('formStatus');
    const passwordToggle = document.getElementById('passwordToggle');
    const passwordToggleIcon = document.getElementById('passwordToggleIcon');

    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');

    // ======================================== */
    // REAL-TIME VALIDATION
    // ======================================== */
    function validateEmail(value) {
        return /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/.test(value.trim());
    }

    function validatePassword(value) {
        return value.trim().length >= 8;
    }

    // Email validation on blur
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

    // Password validation on blur
    if (passwordInput) {
        passwordInput.addEventListener('blur', function() {
            const formGroup = this.closest('.form-group');
            if (this.value.trim() && !validatePassword(this.value)) {
                formGroup.classList.add('error');
                if (passwordError) passwordError.textContent = 'Password must be at least 8 characters';
            } else {
                formGroup.classList.remove('error');
            }
        });

        passwordInput.addEventListener('input', function() {
            const formGroup = this.closest('.form-group');
            if (formGroup.classList.contains('error')) {
                if (this.value.trim() && validatePassword(this.value)) {
                    formGroup.classList.remove('error');
                }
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
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();

            // Validate all fields
            let isValid = true;

            // Email validation
            if (!emailInput.value.trim() || !validateEmail(emailInput.value)) {
                emailInput.closest('.form-group').classList.add('error');
                if (emailError) emailError.textContent = 'Please enter a valid email address';
                isValid = false;
            }

            // Password validation
            if (!passwordInput.value.trim() || !validatePassword(passwordInput.value)) {
                passwordInput.closest('.form-group').classList.add('error');
                if (passwordError) passwordError.textContent = 'Password must be at least 8 characters';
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

            // Submit form
            submitLogin();
        });
    }

    // ======================================== */
    // SUBMIT LOGIN
    // ======================================== */
    async function submitLogin() {
        const originalText = loginBtn.innerHTML;
        loginBtn.disabled = true;
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Signing In...';
        loginBtn.classList.add('loading');

        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();

        try {
            const { data, error } = await window.sb.auth.signInWithPassword({ email, password });

            if (error) {
                showStatus('error', error.message || 'Invalid email or password.');
                loginBtn.innerHTML = originalText;
                loginBtn.disabled = false;
                loginBtn.classList.remove('loading');
                return;
            }

            // Check for a deactivated (soft-deleted) account. Their
            // credentials still work, but they asked to no longer be able
            // to access the site, so we sign them right back out here
            // rather than letting them into the dashboard.
            if (data && data.user) {
                const { data: statusRow } = await window.sb
                    .from('profiles')
                    .select('is_deleted')
                    .eq('id', data.user.id)
                    .single();
                if (statusRow && statusRow.is_deleted) {
                    await window.sb.auth.signOut();
                    showStatus('error', 'This account has been deactivated. Contact support if this was a mistake.');
                    loginBtn.innerHTML = originalText;
                    loginBtn.disabled = false;
                    loginBtn.classList.remove('loading');
                    return;
                }
            }

            showStatus('success', 'Login successful! Redirecting to dashboard...');

            // Award the daily login bonus (capped at once per day server-side).
            if (typeof window.recordPointEvent === 'function') {
                window.recordPointEvent('login_bonus');
            }

            const params = new URLSearchParams(window.location.search);
            const redirectTo = params.get('redirect') || '/dashboard/';

            setTimeout(function() {
                window.location.href = redirectTo;
            }, 1000);
        } catch (err) {
            console.error('Login error:', err);
            showStatus('error', 'Something went wrong. Please try again.');
            loginBtn.innerHTML = originalText;
            loginBtn.disabled = false;
            loginBtn.classList.remove('loading');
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

        // Auto hide after 5 seconds for success
        if (type === 'success') {
            clearTimeout(window.statusTimeout);
            // Don't hide success messages automatically
        } else {
            // Auto hide error after 10 seconds
            clearTimeout(window.statusTimeout);
            window.statusTimeout = setTimeout(function() {
                formStatus.style.display = 'none';
            }, 10000);
        }
    }

    // ======================================== */
    // SOCIAL LOGIN (Placeholder)
    // ======================================== */
    const googleLogin = document.getElementById('googleLogin');
    const facebookLogin = document.getElementById('facebookLogin');

    if (googleLogin) {
        googleLogin.addEventListener('click', function() {
            showStatus('info', 'Google login coming soon! Stay tuned.');
            console.log('Google login clicked');
            // TODO: Implement Google OAuth
        });
    }

    if (facebookLogin) {
        facebookLogin.addEventListener('click', function() {
            showStatus('info', 'Facebook login coming soon! Stay tuned.');
            console.log('Facebook login clicked');
            // TODO: Implement Facebook OAuth
        });
    }

    // ======================================== */
    // REMEMBER ME PREFERENCE
    // ======================================== */
    // Load saved email if remember me was checked
    const savedEmail = localStorage.getItem('acevarsity_email');
    const savedRemember = localStorage.getItem('acevarsity_remember') === 'true';

    if (savedEmail && savedRemember && emailInput) {
        emailInput.value = savedEmail;
        if (rememberMe) rememberMe.checked = true;
    }

    // Save email when checkbox is checked
    if (rememberMe) {
        rememberMe.addEventListener('change', function() {
            if (this.checked && emailInput.value.trim()) {
                localStorage.setItem('acevarsity_email', emailInput.value.trim());
                localStorage.setItem('acevarsity_remember', 'true');
            } else if (!this.checked) {
                localStorage.removeItem('acevarsity_email');
                localStorage.setItem('acevarsity_remember', 'false');
            }
        });
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // 'r' key to focus email
        if (e.key === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            if (emailInput) {
                emailInput.focus();
                emailInput.select();
            }
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Login Page');
    console.log('Welcome back! Sign in to continue your JAMB preparation.');
    console.log('Press "r"to focus the email field');

})();