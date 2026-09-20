// ======================================== */
// SUBJECTS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // SUBJECT DATA - All 24 JAMB Subjects
    // ======================================== */
    const subjects = window.SUBJECTS_DATA || [];

    // Award XP for viewing the subjects overview page (signed-in users
    // only, capped at once per day server-side — see recordPointEvent).
    if (typeof window.recordPointEvent === 'function') {
        window.recordPointEvent('subjects_overview_view');
    }

    // ======================================== */
    // RENDER SUBJECTS
    // ======================================== */
    const subjectsGrid = document.getElementById('subjectsGrid');
    const noResults = document.getElementById('noResults');
    const subjectCount = document.getElementById('subjectCount');
    const searchInput = document.getElementById('subjectSearch');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const clearSearchBtn = document.getElementById('clearSearch');

    let currentFilter = 'all';
    let currentSearch = '';
    let realQuestionCounts = {}; // slug -> real total_questions, from Supabase

    async function loadRealQuestionCounts() {
        if (typeof window.getSubjectStats !== 'function') return;
        const bySlug = await window.getSubjectStats();
        if (bySlug) realQuestionCounts = bySlug;
    }

    // Populate hero/subtitle/CTA counts with the real number of subjects rendered on this page
    ['subjectsHeroCount', 'subjectsSubtitleCount', 'subjectsCtaCount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = subjects.length;
    });

    // Icons mapping for categories
    const categoryIcons = {
        core: 'fa-star',
        science: 'fa-flask',
        arts: 'fa-paintbrush',
        commercial: 'fa-chart-line',
        languages: 'fa-language'
    };

    const categoryColors = {
        core: 'var(--primary-gold)',
        science: '#7C3AED',
        arts: '#B91C1C',
        commercial: '#059669',
        languages: '#2563EB'
    };

    function renderSubjects() {
        const filtered = subjects.filter(subject => {
            const matchesSearch = subject.name.toLowerCase().includes(currentSearch.toLowerCase()) ||
                                 subject.description.toLowerCase().includes(currentSearch.toLowerCase());
            const matchesFilter = currentFilter === 'all' || subject.category === currentFilter;
            return matchesSearch && matchesFilter;
        });

        // Update count
        if (subjectCount) {
            subjectCount.textContent = filtered.length;
        }

        // Show/hide no results
        if (filtered.length === 0) {
            noResults.style.display = 'block';
            subjectsGrid.innerHTML = '';
            return;
        }
        noResults.style.display = 'none';

        subjectsGrid.innerHTML = filtered.map(subject => {
            const icon = subject.icon || 'fa-book';
            const color = subject.color || 'var(--primary-blue)';
            const categoryIcon = categoryIcons[subject.category] || 'fa-tag';
            const categoryColor = categoryColors[subject.category] || 'var(--text-muted)';
            const realCount = realQuestionCounts[subject.slug];
            const questionCount = realCount !== undefined ? `${realCount} Questions` : 'Loading&hellip;';
            
            return `
                <div class="subject-card hover-lift" data-id="${subject.id}" data-category="${subject.category}">
                    <div class="subject-card-inner">
                        <div class="subject-card-icon" style="background: ${color}15;">
                            <i class="fas ${icon}" style="color: ${color};"></i>
                        </div>
                        <div class="subject-card-content">
                            <h3 class="subject-card-name">${subject.name}</h3>
                            <p class="subject-card-description">${subject.description}</p>
                            <div class="subject-card-meta">
                                <span class="subject-card-questions">
                                    <i class="fas fa-question-circle"></i>
                                    ${questionCount}
                                </span>
                                <span class="subject-card-category" style="background: ${categoryColor}20; color: ${categoryColor};">
                                    <i class="fas ${categoryIcon}"></i>
                                    ${subject.category.charAt(0).toUpperCase() + subject.category.slice(1)}
                                </span>
                            </div>
                        </div>
                        <div class="subject-card-actions">
                            <a href="/subjects/${subject.slug}.html" class="btn btn-sm btn-outline">
                                <i class="fas fa-book-open"></i> Practice
                            </a>
                            <a href="/syllabus/${subject.slug}.html" class="btn btn-sm btn-outline-gold">
                                <i class="fas fa-list-check"></i> Syllabus
                            </a>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Add entrance animation
        document.querySelectorAll('.subject-card').forEach((card, index) => {
            card.style.opacity = '0';
            card.style.transform = 'translateY(20px)';
            setTimeout(() => {
                card.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, index * 50);
        });
    }

    // ======================================== */
    // SEARCH FUNCTIONALITY
    // ======================================== */
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            currentSearch = this.value.trim();
            renderSubjects();
        });
    }

    // ======================================== */
    // FILTER FUNCTIONALITY
    // ======================================== */
    filterButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            filterButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            currentFilter = this.getAttribute('data-filter');
            renderSubjects();
        });
    });

    // ======================================== */
    // CLEAR SEARCH
    // ======================================== */
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', function() {
            if (searchInput) {
                searchInput.value = '';
                currentSearch = '';
                renderSubjects();
            }
        });
    }

    // ======================================== */
    // INITIAL RENDER
    // ======================================== */
    renderSubjects();
    loadRealQuestionCounts().then(renderSubjects);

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
        // Ctrl+K or Cmd+K to focus search
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            if (searchInput) {
                searchInput.focus();
                searchInput.select();
            }
        }
        
        // Escape to clear search
        if (e.key === 'Escape' && searchInput && document.activeElement === searchInput) {
            searchInput.value = '';
            currentSearch = '';
            renderSubjects();
            searchInput.blur();
        }
    });

    // ======================================== */
    // TRACK SUBJECT CLICKS (Analytics)
    // ======================================== */
    document.addEventListener('click', function(e) {
        const card = e.target.closest('.subject-card');
        if (card) {
            const name = card.querySelector('.subject-card-name')?.textContent || 'Unknown';
            const category = card.getAttribute('data-category') || 'unknown';
            console.log(`Subject Selected: ${name} (${category})`);
            // TODO: Add analytics tracking
            // gtag('event', 'select_subject', {
            //     subject_name: name,
            //     category: category
            // });
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - All Subjects');
    console.log(`${subjects.length} subjects loaded with practice questions.`);
    console.log('Press Ctrl+K to search, Escape to clear search');

})();