// ======================================== */
// INDEX PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ========================================
    // STATS COUNTER ANIMATION
    // ========================================
    function animateCounter(element, target, duration = 2000) {
        const startTime = performance.now();
        const startValue = 0;

        function updateCounter(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const currentValue = Math.floor(progress * target);
            
            element.textContent = currentValue.toLocaleString();

            if (progress < 1) {
                requestAnimationFrame(updateCounter);
            } else {
                element.textContent = target.toLocaleString();
            }
        }

        requestAnimationFrame(updateCounter);
    }

    // Animate hero stats. Subjects count is always correct immediately
    // (sourced from SUBJECTS_DATA, the same source of truth every other
    // page uses) rather than waiting on — or trusting — a live backend
    // call that can be slow, unreachable, or briefly out of sync. The
    // questions count still comes from Supabase since there's no
    // front-end source of truth for it, but if that call fails we hide
    // the stat instead of leaving it stuck at a misleading "0".
    async function initHeroStats() {
        const questionsEl = document.getElementById('heroQuestionsStat');
        const subjectsEl = document.getElementById('heroSubjectsStat');
        if (!questionsEl && !subjectsEl) return;

        // Correct immediately, no network round-trip required.
        const knownSubjectCount = Array.isArray(window.SUBJECTS_DATA) ? window.SUBJECTS_DATA.length : null;

        const targets = [];

        if (typeof window.getPlatformStats === 'function') {
            const stats = await window.getPlatformStats();
            if (questionsEl) {
                if (stats && stats.total_questions != null) {
                    targets.push([questionsEl, stats.total_questions]);
                } else {
                    hideStatItem(questionsEl);
                }
            }
            if (subjectsEl) {
                // Prefer the known-correct static count; only fall back to
                // the backend figure if for some reason it isn't available.
                const subjectCount = knownSubjectCount != null ? knownSubjectCount : stats && stats.total_subjects;
                if (subjectCount != null) targets.push([subjectsEl, subjectCount]);
                else hideStatItem(subjectsEl);
            }
        } else {
            // No stats function at all (e.g. Supabase script failed to
            // load) — still show the one number we know for certain.
            if (questionsEl) hideStatItem(questionsEl);
            if (subjectsEl) {
                if (knownSubjectCount != null) targets.push([subjectsEl, knownSubjectCount]);
                else hideStatItem(subjectsEl);
            }
        }

        if (!targets.length) return;

        if (!('IntersectionObserver' in window)) {
            targets.forEach(([el, val]) => { el.textContent = val.toLocaleString(); });
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const el = entry.target;
                    const match = targets.find(([target]) => target === el);
                    if (match && el.textContent === '0') {
                        animateCounter(el, match[1]);
                    }
                    observer.unobserve(el);
                }
            });
        }, { threshold: 0.5 });

        targets.forEach(([el]) => observer.observe(el));
    }

    function hideStatItem(el) {
        const item = el.closest('.stat-item');
        if (item) item.style.display = 'none';
    }
    initHeroStats();

    // ========================================
    // WHATSAPP CTA
    // ========================================
    const whatsappCta = document.getElementById('whatsappCta');
    if (whatsappCta) {
        whatsappCta.addEventListener('click', function(e) {
            e.preventDefault();
            window.open('https://chat.whatsapp.com/KBeTmBmRIvP0d2Gb14pPn2', '_blank', 'noopener,noreferrer');
        });
    }

    // ========================================
    // LIVE LEADERBOARD PREVIEW (top 3, from Supabase)
    // ========================================
    function initialsOf(name) {
        return (name || 'U').split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
    }

    async function loadHomeLeaderboard() {
        const grid = document.getElementById('homeTopPerformers');
        const emptyState = document.getElementById('homeLeaderboardEmpty');
        if (!grid || !window.sb) return;

        try {
            const { data, error } = await window.sb
                .from('leaderboard_view')
                .select('full_name, avg_score, total_sessions')
                .gt('total_sessions', 0)
                .order('avg_score', { ascending: false })
                .limit(3);

            if (error) throw error;

            if (!data || data.length === 0) {
                grid.style.display = 'none';
                if (emptyState) emptyState.style.display = 'block';
                return;
            }

            const medals = [
            '<i class="fas fa-medal" style="color:#FFD700;" aria-label="1st place"></i>',
            '<i class="fas fa-medal" style="color:#C0C0C0;" aria-label="2nd place"></i>',
            '<i class="fas fa-medal" style="color:#CD7F32;" aria-label="3rd place"></i>'
        ];
            const colors = ['#F59E0B', '#94A3B8', '#CD7F32'];

            grid.innerHTML = data.map((r, index) => `
                <div class="top-performer-card top-${index + 1} hover-lift">
                    <div class="top-performer-medal">${medals[index]}</div>
                    <div class="top-performer-avatar" style="background: ${colors[index]}20; color: ${colors[index]};">
                        ${initialsOf(r.full_name)}
                    </div>
                    <h3 class="top-performer-name">${r.full_name || 'Anonymous Student'}</h3>
                    <p class="top-performer-subject">Overall</p>
                    <div class="top-performer-score">${Math.round(r.avg_score || 0)}%</div>
                </div>
            `).join('');
        } catch (err) {
            console.error('Failed to load homepage leaderboard:', err);
            grid.style.display = 'none';
            if (emptyState) emptyState.style.display = 'block';
        }
    }
    loadHomeLeaderboard();

    if (window.AceReviews) {
        window.AceReviews.renderReviewList('homeReviewsGrid', 6);
    }

    // ========================================
    // SMOOTH SCROLL FOR ANCHOR LINKS
    // ========================================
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

    // ========================================
    // CONSOLE BRANDING
    // ========================================
    console.log('Ace Varsity JAMB - Homepage');
    console.log('Prepare Smart. Score Higher.');
    console.log('Visit: https://jamb.acevarsity.com.ng');

})();