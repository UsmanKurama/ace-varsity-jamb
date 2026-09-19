// ======================================== */
// FOOTER JAVASCRIPT - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // rAF-throttle helper — collapses high-frequency scroll events down to
    // at most once per animation frame.
    function rafThrottle(func) {
        let scheduled = false;
        return function(...args) {
            if (scheduled) return;
            scheduled = true;
            requestAnimationFrame(() => {
                scheduled = false;
                func.apply(this, args);
            });
        };
    }

    // ======================================== */
    // BACK TO TOP
    // ======================================== */
    function initBackToTop() {
        const backToTop = document.getElementById('backToTopBtn');
        if (!backToTop) return;

        let isVisible = false;

        window.addEventListener('scroll', rafThrottle(function() {
            const shouldShow = window.scrollY > 300;
            if (shouldShow && !isVisible) {
                backToTop.classList.add('visible');
                isVisible = true;
            } else if (!shouldShow && isVisible) {
                backToTop.classList.remove('visible');
                isVisible = false;
            }
        }), { passive: true });

        backToTop.addEventListener('click', function(e) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // ======================================== */
    // FOOTER NEWSLETTER
    // ======================================== */
    function initNewsletter() {
        const form = document.getElementById('newsletterForm');
        const emailInput = document.getElementById('newsletterEmail');
        const subscribeBtn = document.getElementById('subscribeBtn');
        const toastEl = document.getElementById('toastMsg');
        const toastText = document.getElementById('toastText');

        if (!form || !emailInput) return;

        function showToast(message, isError = false) {
            if (!toastEl || !toastText) return;
            toastText.innerText = message;
            toastEl.classList.add('show');
            if (isError) {
                toastEl.style.borderLeftColor = '#F87171';
                toastEl.style.background = 'rgba(120, 30, 30, 0.95)';
            } else {
                toastEl.style.borderLeftColor = 'var(--primary-gold)';
                toastEl.style.background = 'rgba(15, 25, 45, 0.95)';
            }
            setTimeout(() => {
                toastEl.classList.remove('show');
            }, 3000);
        }

        function validateEmail(email) {
            return /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/.test(email.trim());
        }

        form.addEventListener('submit', function(e) {
            e.preventDefault();
            const email = emailInput.value.trim();

            if (!email || !validateEmail(email)) {
                emailInput.style.borderColor = '#F87171';
                showToast('Please enter a valid email address.', true);
                return;
            }

            const originalText = subscribeBtn.innerHTML;
            subscribeBtn.disabled = true;
            subscribeBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Subscribing...';

            // TODO: Replace with actual API call
            setTimeout(function() {
                subscribeBtn.innerHTML = '<i class="fas fa-check"></i> Subscribed!';
                subscribeBtn.style.background = '#10B981';
                subscribeBtn.style.color = 'white';
                emailInput.value = '';
                showToast(`Success! ${email} added to our newsletter.`, false);

                setTimeout(function() {
                    subscribeBtn.innerHTML = originalText;
                    subscribeBtn.style.background = '';
                    subscribeBtn.style.color = '';
                    subscribeBtn.disabled = false;
                    emailInput.style.borderColor = 'rgba(255, 255, 255, 0.35)';
                }, 2000);
            }, 1000);
        });

        emailInput.addEventListener('input', function() {
            this.style.borderColor = 'rgba(255, 255, 255, 0.35)';
            const helper = document.querySelector('.newsletter-helper');
            if (helper) helper.innerText = '';
        });
    }

    // ======================================== */
    // COPYRIGHT YEAR
    // ======================================== */
    function initCopyrightYear() {
        const yearSpan = document.getElementById('footerYear');
        if (yearSpan) {
            yearSpan.textContent = new Date().getFullYear();
        }
    }

    // ======================================== */
    // SOCIAL LINKS TRACKING
    // ======================================== */
    function initSocialTracking() {
        const socialLinks = document.querySelectorAll('.footer-social .social-link');
        socialLinks.forEach(link => {
            link.addEventListener('click', function(e) {
                const platform = this.getAttribute('aria-label') || 'social';
                console.log(`Social link clicked: ${platform}`);
                // TODO: Add analytics tracking
                // gtag('event', 'social_click', {
                //     platform: platform,
                //     source: 'footer'
                // });
            });
        });
    }

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Footer loaded');
    console.log('Subscribe to our newsletter for updates!');

    // ======================================== */
    // AUTH-AWARE FOOTER (concise app footer vs full marketing footer)
    // ======================================== */
    function waitForAuthHelpers(maxWaitMs, intervalMs) {
        return new Promise(function (resolve) {
            const start = Date.now();
            (function poll() {
                if (typeof window.getCurrentUser === 'function') {
                    resolve(true);
                } else if (Date.now() - start >= maxWaitMs) {
                    resolve(false);
                } else {
                    setTimeout(poll, intervalMs);
                }
            })();
        });
    }

    async function initFooterAuthState() {
        const footer = document.querySelector('.main-footer');
        const footerFull = document.getElementById('footerFull');
        const footerConcise = document.getElementById('footerConcise');
        if (!footer || !footerFull || !footerConcise) return;

        const helpersReady = await waitForAuthHelpers(5000, 50);
        if (!helpersReady) return; // stay on the default full footer

        try {
            const result = await window.getCurrentUser();
            if (result && result.user) {
                // Signed-in users get no footer link sections at all -- just
                // the bottom bar (copyright + Privacy/Terms/Accessibility/
                // Disclaimer), since the bottom tab bar already covers
                // in-app navigation.
                footer.classList.add('authenticated');
                footerFull.setAttribute('hidden', '');
                footerConcise.setAttribute('hidden', '');
            } else {
                footer.classList.remove('authenticated');
                footerFull.removeAttribute('hidden');
                footerConcise.setAttribute('hidden', '');
            }
        } catch (err) {
            console.error('Footer auth state check failed:', err);
        }
    }

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    initBackToTop();
    initNewsletter();
    initCopyrightYear();
    initSocialTracking();
    initFooterAuthState();

})();