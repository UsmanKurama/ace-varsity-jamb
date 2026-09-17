// ======================================== */
// WHATSAPP PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // WHATSAPP JOIN CONFIGURATION
    // ======================================== */
    const WHATSAPP_GROUP_LINK = 'https://chat.whatsapp.com/KBeTmBmRIvP0d2Gb14pPn2';

    // ======================================== */
    // JOIN WHATSAPP BUTTONS
    // ======================================== */
    const joinButtons = document.querySelectorAll('#joinWhatsAppBtn, #ctaJoinBtn');

    joinButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            e.preventDefault();

            if (WHATSAPP_GROUP_LINK) {
                // Open WhatsApp group in new tab
                window.open(WHATSAPP_GROUP_LINK, '_blank');
                
                // Track join event
                console.log('WhatsApp Community Join Clicked');
                // TODO: Add analytics tracking
                // gtag('event', 'whatsapp_join', {
                //     source: 'whatsapp_page'
                // });
            } else {
                // Show toast notification
                showToast('WhatsApp community link coming soon! Stay tuned.', false);
            }
        });
    });

    // ======================================== */
    // TOAST NOTIFICATION
    // ======================================== */
    function showToast(message, isError = false) {
        const toast = document.getElementById('toastMsg');
        const toastText = document.getElementById('toastText');
        
        if (!toast || !toastText) return;

        toastText.innerText = message;
        toast.classList.add('show');

        if (isError) {
            toast.style.borderLeftColor = '#F87171';
            toast.style.background = 'rgba(120, 30, 30, 0.95)';
        } else {
            toast.style.borderLeftColor = 'var(--primary-gold)';
            toast.style.background = 'rgba(15, 25, 45, 0.95)';
        }

        setTimeout(() => {
            toast.classList.remove('show');
        }, 4000);
    }

    // ======================================== */
    // ANIMATED MEMBER COUNT (real, from Supabase)
    // ======================================== */
    async function animateMemberCount() {
        const memberCountEl = document.getElementById('memberCount');
        if (!memberCountEl) return;
        if (typeof window.getPlatformStats !== 'function') return;

        const stats = await window.getPlatformStats();
        const target = stats ? stats.total_users : 0;
        if (!target) {
            memberCountEl.textContent = '0';
            return;
        }

        let current = 0;
        const increment = Math.max(1, Math.ceil(target / 50));
        const duration = 2000;
        const intervalTime = duration / 50;

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const timer = setInterval(() => {
                        current += increment;
                        if (current >= target) {
                            memberCountEl.textContent = target.toLocaleString();
                            clearInterval(timer);
                        } else {
                            memberCountEl.textContent = current.toLocaleString();
                        }
                    }, intervalTime);
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });

        observer.observe(memberCountEl);
    }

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
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // 'j' key to join community
        if (e.key === 'j' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            // Click the first join button
            const firstBtn = document.querySelector('#joinWhatsAppBtn');
            if (firstBtn) firstBtn.click();
        }
    });

    // ======================================== */
    // TRACK SECTION VIEWS (Analytics)
    // ======================================== */
    function trackSectionViews() {
        const sections = document.querySelectorAll('.community-features, .how-it-works, .testimonials, .community-rules');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const section = entry.target;
                    const heading = section.querySelector('h2');
                    if (heading) {
                        const sectionName = heading.textContent.trim();
                        console.log(`Viewed WhatsApp section: ${sectionName}`);
                        // TODO: Add analytics tracking
                        // gtag('event', 'view_whatsapp_section', {
                        //     section_name: sectionName
                        // });
                    }
                }
            });
        }, { threshold: 0.3 });

        sections.forEach(section => observer.observe(section));
    }

    // ======================================== */
    // WHATSAPP SHARE FEATURE (Optional)
    // ======================================== */
    // This allows users to share the WhatsApp page
    function initShareFeature() {
        const shareBtn = document.querySelector('.share-page-btn');
        if (shareBtn) {
            shareBtn.addEventListener('click', function() {
                if (navigator.share) {
                    navigator.share({
                        title: 'Ace Varsity JAMB WhatsApp Community',
                        text: 'Join the Ace Varsity JAMB WhatsApp community for daily tips, live tutorials, and study support!',
                        url: window.location.href
                    }).catch(err => {
                        console.log('Share cancelled:', err);
                    });
                } else {
                    // Fallback: copy link to clipboard
                    const url = window.location.href;
                    navigator.clipboard.writeText(url).then(() => {
                        showToast('Link copied to clipboard! Share it with your friends.', false);
                    }).catch(() => {
                        // If clipboard not supported, show the URL
                        prompt('Copy this link to share:', url);
                    });
                }
            });
        }
    }

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - WhatsApp Community');
    console.log('Join fellow students preparing for JAMB.');
    console.log('Press "j"to join the community');

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    function init() {
        animateMemberCount();
        trackSectionViews();
        initShareFeature();

        // Log if WhatsApp link is configured
        if (WHATSAPP_GROUP_LINK) {
            console.log('WhatsApp group link is configured.');
        } else {
            console.log('ℹ️ WhatsApp group link will be added soon.');
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();