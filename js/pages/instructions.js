// ======================================== */
// INSTRUCTIONS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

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
    const levelButtons = document.querySelectorAll('.quick-start-buttons .btn, .cta-actions .btn');
    levelButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            const levelText = this.textContent.trim();
            const level = levelText.toLowerCase().includes('easy') ? 'easy' :
                         levelText.toLowerCase().includes('moderate') ? 'moderate' :
                         levelText.toLowerCase().includes('advanced') ? 'advanced' : 'unknown';

            console.log(`Instructions - Selected Level: ${level}`);
            // TODO: Add analytics tracking
            // gtag('event', 'select_level_from_instructions', {
            //     level: level,
            //     source: 'instructions_page'
            // });
        });
    });

    // ======================================== */
    // ANIMATE OVERVIEW STATS
    // ======================================== */
    function animateStats() {
        const statNumbers = document.querySelectorAll('.overview-stat .stat-number');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const el = entry.target;
                    const text = el.textContent;
                    const numberMatch = text.match(/\d+/);
                    if (numberMatch) {
                        const target = parseInt(numberMatch[0]);
                        if (target > 0 && !isNaN(target)) {
                            let current = 0;
                            const increment = Math.ceil(target / 40);
                            const interval = setInterval(() => {
                                current += increment;
                                if (current >= target) {
                                    el.textContent = text.replace(/\d+/, target.toLocaleString()) + (text.includes('+') ? '+' : '');
                                    clearInterval(interval);
                                } else {
                                    el.textContent = text.replace(/\d+/, current.toLocaleString()) + (text.includes('+') ? '+' : '');
                                }
                            }, 30);
                        }
                    }
                    observer.unobserve(el);
                }
            });
        }, { threshold: 0.5 });

        statNumbers.forEach(el => observer.observe(el));
    }

    // Initialize stats animation
    if ('IntersectionObserver' in window) {
        setTimeout(animateStats, 300);
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // '1' key for Easy, '2' for Moderate, '3' for Advanced
        if (e.key === '1' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            const easyBtn = document.querySelector('.quick-start-buttons .btn:first-child');
            if (easyBtn) easyBtn.click();
        }
        if (e.key === '2' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            const moderateBtn = document.querySelector('.quick-start-buttons .btn-primary');
            if (moderateBtn) moderateBtn.click();
        }
        if (e.key === '3' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            const advancedBtn = document.querySelector('.quick-start-buttons .btn:last-child');
            if (advancedBtn) advancedBtn.click();
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Practice Instructions');
    console.log('Read the instructions carefully before starting your practice.');
    console.log('Press "1"for Easy, "2"for Moderate, "3"for Advanced');

})();