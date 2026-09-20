// ======================================== */
// SYLLABUS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // SYLLABUS DATA - All 24 Subjects with Topics
    // ======================================== */
    const syllabusData = window.SYLLABUS_DATA || {};

    // Award XP for viewing the syllabus overview page (signed-in users
    // only, capped at once per day server-side — see recordPointEvent).
    if (typeof window.recordPointEvent === 'function') {
        window.recordPointEvent('syllabus_overview_view');
    }

    // ======================================== */
    // RENDER SYLLABUS
    // ======================================== */
    const syllabusGrid = document.getElementById('syllabusGrid');
    const noResults = document.getElementById('noResults');
    const topicCount = document.getElementById('topicCount');
    const syllabusSubjectCount = document.getElementById('syllabusSubjectCount');
    const searchInput = document.getElementById('syllabusSearch');
    const clearSearchBtn = document.getElementById('clearSearch');

    let currentSearch = '';

    // Subjects migrated to the official JAMB syllabus architecture (see
    // js/data/syllabus-data.js, format: "official") store their content as
    // generalObjectives/sections/topics rather than the legacy flat
    // topics/subtopics shape. This adapter flattens them into the same
    // { title, subtopics } shape the index preview already renders, so this
    // page's search/toggle/render logic doesn't need to branch on format.
    function getDisplayTopics(subject) {
        if (subject.format === 'official' && Array.isArray(subject.sections)) {
            const flat = [];
            subject.sections.forEach(section => {
                section.topics.forEach(topic => {
                    const previewItems = (topic.contents || [])
                        .map(item => item.text)
                        .filter(Boolean);
                    flat.push({
                        title: `${topic.number}. ${topic.title}`,
                        subtopics: previewItems.length ? previewItems : (topic.objectives || [])
                    });
                });
            });
            return flat;
        }
        return subject.topics || [];
    }

    function renderSyllabus() {
        const searchTerm = currentSearch.toLowerCase().trim();
        let totalTopics = 0;
        let html = '';

        Object.keys(syllabusData).forEach(key => {
            const subject = syllabusData[key];
            const subjectTopics = getDisplayTopics(subject);
            
            // Filter topics based on search
            const filteredTopics = subjectTopics.filter(topic => {
                if (!searchTerm) return true;
                const matchesTitle = topic.title.toLowerCase().includes(searchTerm);
                const matchesSubtopics = topic.subtopics.some(st => 
                    st.toLowerCase().includes(searchTerm)
                );
                return matchesTitle || matchesSubtopics;
            });

            if (filteredTopics.length === 0 && searchTerm) {
                return; // Skip subjects with no matching topics
            }

            totalTopics += filteredTopics.length;

            html += `
                <div class="syllabus-subject" data-subject="${subject.id}">
                    <div class="syllabus-subject-header">
                        <div class="syllabus-subject-title">
                            <div class="syllabus-subject-icon" style="background: ${subject.color}15;">
                                <i class="fas ${subject.icon}" style="color: ${subject.color};"></i>
                            </div>
                            <h3 class="syllabus-subject-name">${subject.name}</h3>
                            <span class="syllabus-topic-count">${filteredTopics.length} topics</span>
                        </div>
                        <button class="syllabus-toggle" aria-expanded="true" aria-label="Toggle ${subject.name} topics">
                            <i class="fas fa-chevron-down icon-rotate"></i>
                        </button>
                    </div>
                    <div class="syllabus-subject-body">
                        ${filteredTopics.map(topic => `
                            <div class="syllabus-topic">
                                <div class="syllabus-topic-header">
                                    <h4 class="syllabus-topic-name">
                                        <i class="fas fa-angle-right" style="color: ${subject.color};"></i>
                                        ${topic.title}
                                    </h4>
                                    <span class="syllabus-subtopic-count">${topic.subtopics.length}</span>
                                </div>
                                <ul class="syllabus-subtopics">
                                    ${topic.subtopics.map(subtopic => `
                                        <li>
                                            <i class="fas fa-circle" style="font-size: 0.4rem; color: ${subject.color};"></i>
                                            ${subtopic}
                                        </li>
                                    `).join('')}
                                </ul>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        });

        // Update topic count
        if (topicCount) {
            topicCount.textContent = totalTopics;
        }
        if (syllabusSubjectCount) {
            syllabusSubjectCount.textContent = Object.keys(syllabusData).length;
        }

        // Show/hide no results
        if (!html || totalTopics === 0) {
            noResults.style.display = 'block';
            syllabusGrid.innerHTML = '';
            return;
        }
        noResults.style.display = 'none';

        syllabusGrid.innerHTML = html;

        // Add toggle functionality to each subject
        document.querySelectorAll('.syllabus-subject').forEach(subject => {
            const toggle = subject.querySelector('.syllabus-toggle');
            const body = subject.querySelector('.syllabus-subject-body');
            
            if (toggle && body) {
                toggle.addEventListener('click', function() {
                    const isExpanded = this.getAttribute('aria-expanded') === 'true';
                    this.setAttribute('aria-expanded', String(!isExpanded));
                    body.style.display = isExpanded ? 'none' : 'block';
                    // Chevron rotation is handled purely by CSS (.icon-rotate +
                    // [aria-expanded="true"] in animations.css) — no class swap needed.
                });
            }
        });
    }

    // ======================================== */
    // SEARCH FUNCTIONALITY
    // ======================================== */
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            currentSearch = this.value.trim();
            renderSyllabus();
        });
    }

    // ======================================== */
    // CLEAR SEARCH
    // ======================================== */
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', function() {
            if (searchInput) {
                searchInput.value = '';
                currentSearch = '';
                renderSyllabus();
            }
        });
    }

    // ======================================== */
    // INITIAL RENDER
    // ======================================== */
    renderSyllabus();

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
            renderSyllabus();
            searchInput.blur();
        }
    });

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
    // TRACK SYLLABUS VIEWS (Analytics)
    // ======================================== */
    function trackSubjectViews() {
        const subjects = document.querySelectorAll('.syllabus-subject');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const subject = entry.target;
                    const name = subject.querySelector('.syllabus-subject-name')?.textContent || 'Unknown';
                    console.log(`Viewed syllabus: ${name}`);
                    // TODO: Add analytics tracking
                    // gtag('event', 'view_syllabus_subject', {
                    //     subject_name: name
                    // });
                }
            });
        }, { threshold: 0.3 });

        subjects.forEach(subject => observer.observe(subject));
    }

    // Initialize tracking after render
    setTimeout(trackSubjectViews, 500);

    // ======================================== */
    // DEEP-LINK TO A SPECIFIC SUBJECT (?subject=slug)
    // ======================================== */
    (function scrollToSubjectFromURL() {
        const params = new URLSearchParams(window.location.search);
        const slug = params.get('subject');
        if (!slug || !syllabusData[slug]) return;

        setTimeout(() => {
            const el = document.querySelector(`.syllabus-subject[data-subject="${slug}"]`);
            if (!el) return;
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            el.classList.add('syllabus-subject-highlight');
            setTimeout(() => el.classList.remove('syllabus-subject-highlight'), 2500);
        }, 300);
    })();

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Syllabus');
    console.log(`${Object.keys(syllabusData).length} subjects loaded with syllabus content.`);
    console.log('Press Ctrl+K to search, Escape to clear search');

})();