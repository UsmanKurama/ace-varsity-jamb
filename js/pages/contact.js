// ======================================== */
// CONTACT PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ========================================
    // CONTACT FORM HANDLING
    // ========================================
    const contactForm = document.getElementById('contactForm');
    const submitBtn = document.getElementById('submitBtn');
    const formStatus = document.getElementById('formStatus');

    // Form fields
    const nameInput = document.getElementById('contactName');
    const emailInput = document.getElementById('contactEmail');
    const subjectInput = document.getElementById('contactSubject');
    const messageInput = document.getElementById('contactMessage');
    const charCount = document.getElementById('charCount');

    // Error elements
    const nameError = document.getElementById('nameError');
    const emailError = document.getElementById('emailError');
    const subjectError = document.getElementById('subjectError');
    const messageError = document.getElementById('messageError');

    // ========================================
    // CHARACTER COUNTER
    // ========================================
    if (messageInput && charCount) {
        const maxLength = 1000;

        messageInput.addEventListener('input', function() {
            const currentLength = this.value.length;
            
            charCount.textContent = `${currentLength} / ${maxLength} characters`;
            
            if (currentLength > maxLength) {
                this.value = this.value.substring(0, maxLength);
                charCount.textContent = `${maxLength} / ${maxLength} characters`;
                charCount.classList.add('error');
            } else {
                charCount.classList.remove('error');
            }
        });
    }

    // ========================================
    // REAL-TIME VALIDATION
    // ========================================
    function validateField(input, errorElement, validationFn, errorMessage) {
        if (!input) return;

        input.addEventListener('blur', function() {
            const isValid = validationFn(this.value);
            const formGroup = this.closest('.form-group');
            
            if (!isValid && this.value.trim() !== '') {
                formGroup.classList.add('error');
                if (errorElement) errorElement.textContent = errorMessage;
            } else {
                formGroup.classList.remove('error');
            }
        });

        input.addEventListener('input', function() {
            const formGroup = this.closest('.form-group');
            if (formGroup.classList.contains('error')) {
                const isValid = validationFn(this.value);
                if (isValid || this.value.trim() === '') {
                    formGroup.classList.remove('error');
                }
            }
        });
    }

    // Validation functions
    function validateName(value) {
        return value.trim().length >= 2;
    }

    function validateEmail(value) {
        return /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/.test(value.trim());
    }

    function validateSubject(value) {
        return value !== '';
    }

    function validateMessage(value) {
        return value.trim().length >= 10;
    }

    // Apply validation
    if (nameInput) {
        validateField(nameInput, nameError, validateName, 'Please enter your full name (minimum 2 characters)');
    }

    if (emailInput) {
        validateField(emailInput, emailError, validateEmail, 'Please enter a valid email address');
    }

    if (subjectInput) {
        validateField(subjectInput, subjectError, validateSubject, 'Please select a subject');
    }

    if (messageInput) {
        validateField(messageInput, messageError, validateMessage, 'Please enter your message (minimum 10 characters)');
    }

    // ========================================
    // FORM SUBMISSION
    // ========================================
    if (contactForm) {
        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();

            // Validate all fields
            let isValid = true;

            // Name
            if (!validateName(nameInput.value)) {
                nameInput.closest('.form-group').classList.add('error');
                nameError.textContent = 'Please enter your full name';
                isValid = false;
            }

            // Email
            if (!validateEmail(emailInput.value)) {
                emailInput.closest('.form-group').classList.add('error');
                emailError.textContent = 'Please enter a valid email address';
                isValid = false;
            }

            // Subject
            if (!validateSubject(subjectInput.value)) {
                subjectInput.closest('.form-group').classList.add('error');
                subjectError.textContent = 'Please select a subject';
                isValid = false;
            }

            // Message
            if (!validateMessage(messageInput.value)) {
                messageInput.closest('.form-group').classList.add('error');
                messageError.textContent = 'Please enter your message (minimum 10 characters)';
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
            submitForm();
        });
    }

    // ========================================
    // SUBMIT FUNCTION
    // ========================================
    async function submitForm() {
        const originalText = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Sending...';
        submitBtn.style.opacity = '0.8';

        const formData = {
            name: nameInput.value.trim(),
            email: emailInput.value.trim(),
            subject: subjectInput.value,
            message: messageInput.value.trim()
        };

        try {
            const { error } = await window.sb.from('contact_messages').insert(formData);

            if (error) {
                showStatus('error', 'Something went wrong. Please try again later.');
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
                submitBtn.style.opacity = '1';
                return;
            }

            showStatus('success', 'Your message has been sent successfully! We\'ll get back to you within 24 hours.');

            contactForm.reset();
            if (charCount) {
                charCount.textContent = '0 / 1000 characters';
            }

            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
            submitBtn.style.opacity = '1';
        } catch (err) {
            console.error('Contact form error:', err);
            showStatus('error', 'Something went wrong. Please try again later.');
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
            submitBtn.style.opacity = '1';
        }
    }

    // ========================================
    // STATUS DISPLAY
    // ========================================
    function showStatus(type, message) {
        if (!formStatus) return;

        formStatus.className = 'form-status ' + type;
        formStatus.textContent = message;
        formStatus.style.display = 'block';

        // Scroll to status
        formStatus.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Auto hide after 10 seconds
        clearTimeout(window.statusTimeout);
        window.statusTimeout = setTimeout(function() {
            formStatus.style.display = 'none';
        }, 10000);
    }

    // ========================================
    // SOCIAL LINKS TRACKING
    // ========================================
    const socialLinks = document.querySelectorAll('.contact-social-links .social-link');
    socialLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const platform = this.getAttribute('aria-label') || 'social';
            console.log(`Social link clicked: ${platform}`);
            // TODO: Add analytics tracking
            // gtag('event', 'social_click', { platform: platform });
        });
    });

    // ========================================
    // CONSOLE BRANDING
    // ========================================
    console.log('Ace Varsity JAMB - Contact Page');
    console.log('Need help? Email us at acevarsityng@gmail.com');

})();