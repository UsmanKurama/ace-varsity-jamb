// ======================================== */
// FORGOT PASSWORD PAGE - Ace Varsity JAMB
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
    const forgotForm = document.getElementById('forgotForm');
    const emailInput = document.getElementById('forgotEmail');
    const resetBtn = document.getElementById('resetBtn');
    const formStatus = document.getElementById('formStatus');
    const emailError = document.getElementById('emailError');

    // ======================================== */
    // REAL-TIME VALIDATION
    // ======================================== */
    function validateEmail(value) {
        return /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/.test(value.trim());
    }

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

    // ======================================== */
    // FORM SUBMISSION
    // ======================================== */
    if (forgotForm) {
        forgotForm.addEventListener('submit', function(e) {
            e.preventDefault();

            // Validate email
            if (!emailInput.value.trim() || !validateEmail(emailInput.value)) {
                emailInput.closest('.form-group').classList.add('error');
                if (emailError) emailError.textContent = 'Please enter a valid email address';
                emailInput.focus();
                return;
            }

            // Submit form
            submitResetRequest();
        });
    }

    // ======================================== */
    // SUBMIT RESET REQUEST
    // ======================================== */
    async function submitResetRequest() {
        const originalText = resetBtn.innerHTML;
        resetBtn.disabled = true;
        resetBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Sending...';
        resetBtn.classList.add('loading');

        const email = emailInput.value.trim();

        try {
            const { error } = await window.sb.auth.resetPasswordForEmail(email, {
                redirectTo: window.location.origin + '/auth/reset-password.html'
            });

            resetBtn.innerHTML = originalText;
            resetBtn.disabled = false;
            resetBtn.classList.remove('loading');

            if (error) {
                showStatus ? showStatus('error', error.message) : console.error(error.message);
                return;
            }

            showSuccess(email);
        } catch (err) {
            console.error('Password reset error:', err);
            resetBtn.innerHTML = originalText;
            resetBtn.disabled = false;
            resetBtn.classList.remove('loading');
        }
    }

    // ======================================== */
    // SHOW SUCCESS STATE
    // ======================================== */
    function showSuccess(email) {
        // Clear form
        forgotForm.classList.add('success-state');

        // Create success message
        const successHTML = `
            <div class="success-message">
                <i class="fas fa-check-circle"></i>
                <h3>Check Your Email</h3>
                <p>
                    We've sent password reset instructions to 
                    <strong>${email}</strong>. Please check your inbox and 
                    follow the instructions to create a new password.
                </p>
                <p style="font-size: var(--text-xs); color: var(--text-muted);">
                    <i class="fas fa-clock"></i> The link will expire in 1 hour.
                </p>
                <a href="/auth/login.html" class="btn btn-primary btn-block" style="margin-top: var(--space-4);">
                    <i class="fas fa-arrow-left"></i> Back to Sign In
                </a>
            </div>
        `;

        // Insert success message
        const formStatus = document.getElementById('formStatus');
        if (formStatus) {
            formStatus.style.display = 'none';
        }

        // Add success message after the form
        const form = document.getElementById('forgotForm');
        const successDiv = document.createElement('div');
        successDiv.className = 'form-status success';
        successDiv.style.display = 'block';
        successDiv.innerHTML = successHTML;
        form.appendChild(successDiv);
    }

    // ======================================== */
    // STATUS DISPLAY (for errors)
    // ======================================== */
    function showStatus(type, message) {
        if (!formStatus) return;

        formStatus.className = 'form-status ' + type;
        formStatus.textContent = message;
        formStatus.style.display = 'block';

        // Auto hide after 10 seconds
        clearTimeout(window.statusTimeout);
        window.statusTimeout = setTimeout(function() {
            formStatus.style.display = 'none';
        }, 10000);
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // 'e' key to focus email field
        if (e.key === 'e' && !e.ctrlKey && !e.metaKey && !e.altKey) {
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
    console.log('Ace Varsity JAMB - Forgot Password');
    console.log('Enter your email to reset your password.');
    console.log('Press "e"to focus the email field');

})();