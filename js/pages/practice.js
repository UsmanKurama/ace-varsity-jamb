// ======================================== */
// PRACTICE PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // PRACTICE LEVEL CARD INTERACTIONS
    // ======================================== */
    const levelCards = document.querySelectorAll('.practice-level-card');

    // Award XP for viewing the practice page (signed-in users only,
    // capped at once per day server-side — see recordPointEvent).
    if (typeof window.recordPointEvent === 'function') {
        window.recordPointEvent('practice_page_view');
    }

    levelCards.forEach(card => {
        // Add subtle entrance animation
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';

        // Mouse enter effect - enhanced hover
        card.addEventListener('mouseenter', function() {
            const icon = this.querySelector('.level-icon');
            if (icon) {
                icon.style.transition = 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)';
            }
        });

        card.addEventListener('mouseleave', function() {
            const icon = this.querySelector('.level-icon');
            if (icon) {
                icon.style.transform = 'scale(1) rotate(0deg)';
            }
        });
    });

    // Staggered entrance animation
    setTimeout(() => {
        levelCards.forEach((card, index) => {
            setTimeout(() => {
                card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, index * 150);
        });
    }, 300);

    // ======================================== */
    // PLAN GATING (UX layer — server enforces this for real, see
    // create_practice_session() in supabase/phase-l-subscriptions.sql)
    // ======================================== */
    function waitForGlobal(name, maxWaitMs, intervalMs) {
        return new Promise(function (resolve) {
            const start = Date.now();
            (function poll() {
                if (window[name]) resolve(true);
                else if (Date.now() - start >= maxWaitMs) resolve(false);
                else setTimeout(poll, intervalMs);
            })();
        });
    }

    async function applyPlanGating() {
        if (!window.Entitlements) await waitForGlobal('Entitlements', 2500, 50);
        if (!window.Entitlements || typeof window.getCurrentUser !== 'function') return;

        const { user } = await window.getCurrentUser();
        let profile = null;
        if (user && typeof window.getUserProfile === 'function') {
            const res = await window.getUserProfile(user.id);
            profile = res && res.profile;
        }

        const gates = [
            { selector: '.level-moderate .level-footer a', feature: 'practice_moderate' },
            { selector: '.level-advanced .level-footer a', feature: 'practice_advanced' },
            { selector: '.mock-exam-cta-btn', feature: 'mock_exams' }
        ];

        gates.forEach(({ selector, feature }) => {
            document.querySelectorAll(selector).forEach(link => {
                if (window.Entitlements.hasAccess(profile, feature)) return;

                const card = link.closest('.practice-level-card');
                if (card) card.classList.add('feature-locked');

                const icon = document.createElement('i');
                icon.className = 'fas fa-lock';
                link.insertAdjacentElement('afterbegin', icon);
                link.insertAdjacentText('beforeend', ' ');

                link.addEventListener('click', function (e) {
                    e.preventDefault();
                    if (typeof window.showUpgradePrompt === 'function') {
                        window.showUpgradePrompt(feature);
                    } else {
                        window.location.href = '/pricing.html';
                    }
                });
            });
        });
    }

    applyPlanGating();

    // ======================================== */
    // SMOOTH SCROLL FOR ANCHOR LINKS
    // ======================================== */
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href === '#') return;

            const target = document.querySelector(href);
            if (target) {
                e.preventDefault();
                const navHeight = document.querySelector('.navbar')?.offsetHeight || 70;
                const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navHeight - 20;
                window.scrollTo({ top: targetPosition, behavior: 'smooth' });
            }
        });
    });

    // ======================================== */
    // TRACK LEVEL SELECTION (Analytics)
    // ======================================== */
    const levelButtons = document.querySelectorAll('.level-footer .btn');
    levelButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            const card = this.closest('.practice-level-card');
            if (card) {
                const level = card.getAttribute('data-level') || 'unknown';
                const levelName = card.querySelector('.level-name')?.textContent || level;

                console.log(`Practice Level Selected: ${levelName}`);

                // TODO: Add analytics tracking
                // gtag('event', 'select_practice_level', {
                //     level_name: levelName,
                //     level: level
                // });
            }
        });
    });

    // ======================================== */
    // TRACK SUBJECT SELECTION (Analytics)
    // ======================================== */
    const subjectCards = document.querySelectorAll('.subject-card');
    subjectCards.forEach(card => {
        card.addEventListener('click', function(e) {
            const subjectName = this.querySelector('h4')?.textContent || 'Unknown';
            const questionCount = this.querySelector('.subject-questions')?.textContent || '';

            console.log(`Subject Selected: ${subjectName} - ${questionCount}`);

            // TODO: Add analytics tracking
            // gtag('event', 'select_practice_subject', {
            //     subject_name: subjectName,
            //     question_count: questionCount
            // });
        });
    });

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // 't' key to go to top
        if (e.key === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        // '1', '2', '3' keys to jump to practice levels
        if (e.key === '1' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const easyCard = document.querySelector('.level-easy .level-footer .btn');
            if (easyCard) {
                e.preventDefault();
                easyCard.click();
            }
        }
        if (e.key === '2' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const moderateCard = document.querySelector('.level-moderate .level-footer .btn');
            if (moderateCard) {
                e.preventDefault();
                moderateCard.click();
            }
        }
        if (e.key === '3' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const advancedCard = document.querySelector('.level-advanced .level-footer .btn');
            if (advancedCard) {
                e.preventDefault();
                advancedCard.click();
            }
        }
    });

    // ======================================== */
    // RESPONSIVE LEVEL CARD ADJUSTMENTS
    // ======================================== */
    function adjustLevelCards() {
        const cards = document.querySelectorAll('.practice-level-card');
        const isMobile = window.innerWidth < 768;

        cards.forEach(card => {
            if (isMobile) {
                card.style.transform = 'none';
            } else {
                if (card.classList.contains('featured')) {
                    card.style.transform = 'scale(1.02)';
                }
            }
        });
    }

    // Check on load and resize
    window.addEventListener('resize', debounce(adjustLevelCards, 250));
    adjustLevelCards();

    // ======================================== */
    // DEBOUNCE HELPER
    // ======================================== */
    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Practice Page');
    console.log('Choose your practice level and start preparing for JAMB.');
    console.log('Press "1"for Easy, "2"for Moderate, "3"for Advanced');
    console.log('Press "t"to scroll to top');

})();