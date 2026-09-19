// ======================================== */
// WHAT DO YOU WANT TO STUDY? - Ace Varsity JAMB
//
// Data sources:
//  - window.COURSE_CATEGORIES / window.COURSES_DATA / window.SAMPLE_INSTITUTIONS
//    -> js/data/courses-data.js (frontend mock layer; see notice at the
//       top of that file). Swap this file's source once Supabase tables
//       from supabase/phase-g-courses-proposed.sql exist and are seeded
//       with verified data — the rendering code below does not need to
//       change as long as the same shape is provided.
//  - window.SUBJECTS_DATA -> js/data/subjects-data.js (real, existing data)
// ======================================== */
(function () {
    'use strict';

    const categories = window.COURSE_CATEGORIES || [];
    const courses = window.COURSES_DATA || [];
    const institutions = window.SAMPLE_INSTITUTIONS || [];
    const subjects = (window.SUBJECTS_DATA || []).slice().sort((a, b) => a.name.localeCompare(b.name));

    const categoryById = {};
    categories.forEach(c => { categoryById[c.id] = c; });

    const institutionById = {};
    institutions.forEach(i => { institutionById[i.id] = i; });

    const subjectBySlug = {};
    subjects.forEach(s => { subjectBySlug[s.slug] = s; });

    // ======================================== */
    // STATE
    // ======================================== */
    let currentSearch = '';
    let currentField = 'all';
    let currentSubjects = new Set(); // slugs

    // ======================================== */
    // DOM REFS
    // ======================================== */
    const searchInput = document.getElementById('courseSearch');
    const searchClearBtn = document.getElementById('courseSearchClear');
    const fieldsGrid = document.getElementById('fieldsGrid');
    const fieldFilterSelect = document.getElementById('fieldFilterSelect');
    const courseGrid = document.getElementById('courseGrid');
    const coursesLoading = document.getElementById('coursesLoading');
    const noCoursesFound = document.getElementById('noCoursesFound');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const resultsHeadingText = document.getElementById('resultsHeadingText');
    const resultsCount = document.getElementById('resultsCount');
    const activeChips = document.getElementById('activeChips');
    const subjectFilterBtn = document.getElementById('subjectFilterBtn');
    const subjectFilterBadge = document.getElementById('subjectFilterBadge');
    const mobileFilterBadge = document.getElementById('mobileFilterBadge');
    const clearFiltersBtn = document.getElementById('clearFiltersBtn');

    const statCourseCount = document.getElementById('statCourseCount');
    const statSubjectCount = document.getElementById('statSubjectCount');
    const statFieldCount = document.getElementById('statFieldCount');

    // ======================================== */
    // UTILITIES
    // ======================================== */
    function debounce(fn, wait) {
        let t;
        return function (...args) {
            clearTimeout(t);
            t = setTimeout(() => fn.apply(this, args), wait);
        };
    }

    function normalize(str) {
        return (str || '').toLowerCase().trim();
    }

    // A course "matches" a set of chosen subjects when every requirement
    // group (compulsory or alternative) has at least one option the
    // learner selected. This is a discovery signal, not an admission
    // guarantee -- see the disclaimers rendered alongside it.
    function courseMatchesSubjects(course, subjectSet) {
        if (subjectSet.size === 0) return true;
        return course.subjectRequirement.subjects.every(group =>
            group.options.some(opt => subjectSet.has(opt))
        );
    }

    function courseMatchesSearch(course, query) {
        if (!query) return true;
        const q = normalize(query);
        if (normalize(course.name).includes(q)) return true;
        if ((course.aliases || []).some(a => normalize(a).includes(q))) return true;
        if ((course.keywords || []).some(k => normalize(k).includes(q))) return true;
        const cat = categoryById[course.category];
        if (cat && normalize(cat.name).includes(q)) return true;
        return false;
    }

    function getFilteredCourses() {
        return courses.filter(c =>
            courseMatchesSearch(c, currentSearch) &&
            (currentField === 'all' || c.category === currentField) &&
            courseMatchesSubjects(c, currentSubjects)
        );
    }

    // ======================================== */
    // INITIAL STATS
    // ======================================== */
    function renderStats() {
        if (statCourseCount) statCourseCount.textContent = courses.length;
        if (statSubjectCount) statSubjectCount.textContent = subjects.length;
        if (statFieldCount) statFieldCount.textContent = categories.length;
    }

    // ======================================== */
    // FIELD GRID
    // ======================================== */
    function renderFieldsGrid() {
        if (!fieldsGrid) return;
        fieldsGrid.innerHTML = categories.map(cat => {
            const count = courses.filter(c => c.category === cat.id).length;
            const isActive = currentField === cat.id;
            return `
                <button type="button" class="wts-field-card${isActive ? ' active' : ''}" data-field="${cat.id}" role="listitem" aria-pressed="${isActive}">
                    <span class="wts-field-icon" style="background:${cat.color}17;">
                        <i class="fas ${cat.icon}" style="color:${cat.color};" aria-hidden="true"></i>
                    </span>
                    <span class="wts-field-name">
                        ${cat.name}
                        <span class="wts-field-count">${count} course${count === 1 ? '' : 's'}</span>
                    </span>
                </button>
            `;
        }).join('');

        fieldsGrid.querySelectorAll('.wts-field-card').forEach(btn => {
            btn.addEventListener('click', function () {
                const field = this.getAttribute('data-field');
                currentField = (currentField === field) ? 'all' : field;
                syncFieldControls();
                renderAll();
                document.getElementById('results-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    function renderFieldFilterSelect() {
        if (!fieldFilterSelect) return;
        const options = ['<option value="all">All Fields</option>']
            .concat(categories.map(c => `<option value="${c.id}">${c.name}</option>`));
        fieldFilterSelect.innerHTML = options.join('');
        fieldFilterSelect.value = currentField;
        fieldFilterSelect.addEventListener('change', function () {
            currentField = this.value;
            syncFieldControls();
            renderAll();
        });
    }

    function syncFieldControls() {
        if (fieldFilterSelect) fieldFilterSelect.value = currentField;
        fieldsGrid?.querySelectorAll('.wts-field-card').forEach(btn => {
            const isActive = btn.getAttribute('data-field') === currentField;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });
        renderMobileFieldPills();
    }

    // ======================================== */
    // SUBJECT PILL RENDERING (shared by mobile sheet, desktop modal, match modal)
    // ======================================== */
    function renderSubjectPills(container, selectedSet) {
        if (!container) return;
        container.innerHTML = subjects.map(s => `
            <button type="button" class="wts-filter-pill${selectedSet.has(s.slug) ? ' active' : ''}" data-subject="${s.slug}">
                ${s.name}
            </button>
        `).join('');
        container.querySelectorAll('.wts-filter-pill').forEach(btn => {
            btn.addEventListener('click', function () {
                const slug = this.getAttribute('data-subject');
                if (selectedSet.has(slug)) selectedSet.delete(slug);
                else selectedSet.add(slug);
                this.classList.toggle('active');
            });
        });
    }

    function renderMobileFieldPills() {
        const container = document.getElementById('mobileFieldPills');
        if (!container) return;
        const options = [{ id: 'all', name: 'All Fields' }].concat(categories);
        container.innerHTML = options.map(c => `
            <button type="button" class="wts-filter-pill${currentField === c.id ? ' active' : ''}" data-field="${c.id}">
                ${c.name}
            </button>
        `).join('');
        container.querySelectorAll('.wts-filter-pill').forEach(btn => {
            btn.addEventListener('click', function () {
                container.querySelectorAll('.wts-filter-pill').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
            });
        });
    }

    // ======================================== */
    // ACTIVE FILTER CHIPS + BADGES
    // ======================================== */
    function updateFilterIndicators() {
        const subjectCountActive = currentSubjects.size;
        [subjectFilterBadge, mobileFilterBadge].forEach(badge => {
            if (!badge) return;
            if (subjectCountActive > 0) {
                badge.textContent = String(subjectCountActive);
                badge.hidden = false;
            } else {
                badge.hidden = true;
            }
        });

        const hasAnyFilter = currentField !== 'all' || subjectCountActive > 0;
        if (clearFiltersBtn) clearFiltersBtn.hidden = !hasAnyFilter;

        if (!activeChips) return;
        const chips = [];
        if (currentField !== 'all' && categoryById[currentField]) {
            chips.push({ label: categoryById[currentField].name, onRemove: () => { currentField = 'all'; syncFieldControls(); renderAll(); } });
        }
        currentSubjects.forEach(slug => {
            const s = subjectBySlug[slug];
            if (!s) return;
            chips.push({ label: s.name, onRemove: () => { currentSubjects.delete(slug); renderAll(); } });
        });

        if (chips.length === 0) {
            activeChips.hidden = true;
            activeChips.innerHTML = '';
            return;
        }
        activeChips.hidden = false;
        activeChips.innerHTML = chips.map((chip, i) => `
            <span class="wts-chip" data-chip-index="${i}">
                ${chip.label}
                <button type="button" aria-label="Remove ${chip.label} filter"><i class="fas fa-xmark"></i></button>
            </span>
        `).join('');
        activeChips.querySelectorAll('.wts-chip button').forEach((btn, i) => {
            btn.addEventListener('click', () => {
                chips[i].onRemove();
                updateFilterIndicators();
            });
        });
    }

    // ======================================== */
    // COURSE GRID
    // ======================================== */
    function renderCourseGrid() {
        const filtered = getFilteredCourses();

        // Results heading
        if (resultsHeadingText) {
            if (currentSearch) resultsHeadingText.textContent = `Results for \u201c${currentSearch}\u201d`;
            else if (currentField !== 'all' && categoryById[currentField]) resultsHeadingText.textContent = categoryById[currentField].name;
            else resultsHeadingText.textContent = 'All Courses';
        }
        if (resultsCount) resultsCount.textContent = `(${filtered.length})`;

        if (filtered.length === 0) {
            courseGrid.innerHTML = '';
            noCoursesFound.hidden = false;
            return;
        }
        noCoursesFound.hidden = true;

        courseGrid.innerHTML = filtered.map(course => {
            const cat = categoryById[course.category] || {};
            return `
                <article class="wts-course-card" data-course="${course.slug}">
                    <div class="wts-course-card-top">
                        <h3 class="wts-course-name">${course.name}</h3>
                    </div>
                    <span class="wts-course-category" style="background:${cat.color}17;color:${cat.color};">
                        <i class="fas ${cat.icon}" aria-hidden="true"></i> ${cat.name}
                    </span>
                    <p class="wts-course-description">${course.shortDescription}</p>
                    <button type="button" class="btn btn-sm btn-outline view-course-btn" data-course="${course.slug}">
                        View Requirements <i class="fas fa-arrow-right" aria-hidden="true"></i>
                    </button>
                </article>
            `;
        }).join('');

        courseGrid.querySelectorAll('.view-course-btn').forEach(btn => {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                openCourseDetail(this.getAttribute('data-course'));
            });
        });
        courseGrid.querySelectorAll('.wts-course-card').forEach(card => {
            card.addEventListener('click', function () {
                openCourseDetail(this.getAttribute('data-course'));
            });
        });
    }

    function renderAll() {
        renderFieldsGrid();
        renderCourseGrid();
        updateFilterIndicators();
    }

    // ======================================== */
    // COURSE DETAIL MODAL (created dynamically, mirrors js/pages/materials.js)
    // ======================================== */
    let lastFocusedEl = null;

    function requirementLabel(group) {
        if (group.type === 'compulsory') {
            const s = subjectBySlug[group.options[0]];
            return { badge: 'Required', text: s ? s.name : group.options[0] };
        }
        const names = group.options.map(o => (subjectBySlug[o] ? subjectBySlug[o].name : o));
        return { badge: 'Alternative', text: (group.note ? `${group.note}: ` : 'One of: ') + names.join(', ') };
    }

    function practiceLinksForCourse(course) {
        const slugs = new Set();
        course.subjectRequirement.subjects.forEach(group => {
            if (group.type === 'compulsory') slugs.add(group.options[0]);
            else group.options.forEach(o => slugs.add(o));
        });
        return Array.from(slugs)
            .map(slug => subjectBySlug[slug])
            .filter(Boolean);
    }

    function openCourseDetail(slug) {
        const course = courses.find(c => c.slug === slug);
        if (!course) return;
        const cat = categoryById[course.category] || {};

        lastFocusedEl = document.activeElement;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay wts-detail-modal-overlay active';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');

        const reqRows = course.subjectRequirement.subjects.map(group => {
            const r = requirementLabel(group);
            return `
                <li class="wts-requirement-item">
                    <span class="req-badge ${group.type === 'compulsory' ? 'required' : 'alternative'}">${r.badge}</span>
                    <span>${r.text}</span>
                </li>
            `;
        }).join('');

        const careerTags = (course.careers || []).map(c => `<span class="wts-career-tag">${c}</span>`).join('');

        const matchedInstitutions = (course.institutionIds || []).map(id => institutionById[id]).filter(Boolean);
        const institutionRows = matchedInstitutions.length ? matchedInstitutions.map(inst => `
            <div class="wts-institution-item">
                <div class="wts-institution-info">
                    <span class="wts-institution-name">${inst.name}</span>
                    <span class="wts-institution-meta">${inst.state} State &bull; ${inst.type}</span>
                </div>
                <button type="button" class="btn btn-sm btn-outline check-institution-btn" data-institution="${inst.name}">
                    Check Institution Requirements <i class="fas fa-arrow-right" aria-hidden="true"></i>
                </button>
            </div>
        `).join('') : '<p>No sample institutions listed for this course yet.</p>';

        const practiceLinks = practiceLinksForCourse(course).map(s => `
            <a href="/practice/configure.html?subject=${encodeURIComponent(s.slug)}" class="btn btn-sm btn-outline-gold">
                <i class="fas fa-book-open" aria-hidden="true"></i> Practice ${s.name}
            </a>
        `).join('');

        modal.innerHTML = `
            <div class="modal wts-detail-modal">
                <div class="modal-header">
                    <h3 class="modal-title">${course.name}</h3>
                    <button type="button" class="modal-close" aria-label="Close">
                        <i class="fas fa-xmark" aria-hidden="true"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <span class="wts-detail-category" style="background:${cat.color}17;color:${cat.color};">
                        <i class="fas ${cat.icon}" aria-hidden="true"></i> ${cat.name}
                    </span>

                    <div class="wts-detail-section">
                        <h4><i class="fas fa-circle-info" aria-hidden="true"></i> About the Course</h4>
                        <p>${course.about}</p>
                    </div>

                    <div class="wts-detail-section">
                        <h4><i class="fas fa-list-check" aria-hidden="true"></i> JAMB UTME Subjects
                            <span class="wts-sample-badge">Sample data</span>
                        </h4>
                        <ul class="wts-requirement-list">${reqRows}</ul>
                        <p style="margin-top:0.75rem;font-size:var(--text-xs);">${course.subjectRequirement.note}</p>
                    </div>

                    <div class="wts-detail-section">
                        <h4><i class="fas fa-briefcase" aria-hidden="true"></i> Possible Career Paths</h4>
                        <div class="wts-career-tags">${careerTags}</div>
                    </div>

                    <div class="wts-detail-section">
                        <h4><i class="fas fa-building-columns" aria-hidden="true"></i> Universities Offering This Course
                            <span class="wts-sample-badge">Sample data</span>
                        </h4>
                        <div class="wts-institution-list">${institutionRows}</div>
                    </div>

                    <div class="wts-detail-section">
                        <h4><i class="fas fa-graduation-cap" aria-hidden="true"></i> Prepare for ${course.name}</h4>
                        <div class="wts-detail-actions">${practiceLinks}</div>
                    </div>

                    <p class="wts-disclaimer">
                        <i class="fas fa-circle-info" aria-hidden="true"></i>
                        Requirements may differ by programme, institution and course variation. This page shows unverified sample data for demonstration \u2014 always check the institution-specific requirement before registration.
                    </p>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';

        // Deep link
        const url = new URL(window.location.href);
        url.searchParams.set('course', course.slug);
        window.history.replaceState({}, '', url);

        function close() {
            modal.remove();
            document.body.style.overflow = '';
            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete('course');
            window.history.replaceState({}, '', cleanUrl);
            document.removeEventListener('keydown', escHandler);
            if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') lastFocusedEl.focus();
        }

        modal.querySelector('.modal-close').addEventListener('click', close);
        modal.addEventListener('click', function (e) {
            if (e.target === this) close();
        });

        modal.querySelectorAll('.check-institution-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                if (window.showToast) {
                    window.showToast(`Institution-specific requirements for ${this.getAttribute('data-institution')} need verified JAMB/IBASS data \u2014 coming soon.`, 'info');
                }
            });
        });

        const escHandler = function (e) {
            if (e.key === 'Escape') close();
        };
        document.addEventListener('keydown', escHandler);

        modal.querySelector('.modal-close').focus();
    }

    // ======================================== */
    // SEARCH
    // ======================================== */
    const runSearch = debounce(function () {
        currentSearch = searchInput.value.trim();
        searchClearBtn.hidden = !currentSearch;
        renderCourseGrid();
    }, 250);

    if (searchInput) {
        searchInput.addEventListener('input', runSearch);
    }
    if (searchClearBtn) {
        searchClearBtn.addEventListener('click', function () {
            searchInput.value = '';
            currentSearch = '';
            this.hidden = true;
            searchInput.focus();
            renderCourseGrid();
        });
    }
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', function () {
            searchInput.value = '';
            currentSearch = '';
            searchClearBtn.hidden = true;
            renderCourseGrid();
        });
    }
    document.querySelectorAll('.wts-example-chip').forEach(chip => {
        chip.addEventListener('click', function () {
            const example = this.getAttribute('data-example');
            searchInput.value = example;
            currentSearch = example;
            searchClearBtn.hidden = false;
            renderCourseGrid();
            document.getElementById('results-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    // ======================================== */
    // CLEAR ALL FILTERS
    // ======================================== */
    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', function () {
            currentField = 'all';
            currentSubjects = new Set();
            syncFieldControls();
            renderAll();
        });
    }

    // ======================================== */
    // DESKTOP SUBJECT FILTER MODAL
    // ======================================== */
    const subjectFilterModal = document.getElementById('subjectFilterModal');
    const desktopSubjectPills = document.getElementById('desktopSubjectPills');
    let desktopDraftSubjects = new Set();

    function openModal(modalEl) {
        lastFocusedEl = document.activeElement;
        modalEl.hidden = false;
        requestAnimationFrame(() => modalEl.classList.add('active'));
        document.body.style.overflow = 'hidden';
    }
    function closeModal(modalEl) {
        modalEl.classList.remove('active');
        document.body.style.overflow = '';
        setTimeout(() => { modalEl.hidden = true; }, 200);
        if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') lastFocusedEl.focus();
    }

    if (subjectFilterBtn && subjectFilterModal) {
        subjectFilterBtn.addEventListener('click', function () {
            desktopDraftSubjects = new Set(currentSubjects);
            renderSubjectPills(desktopSubjectPills, desktopDraftSubjects);
            openModal(subjectFilterModal);
        });
        document.getElementById('subjectFilterModalClose')?.addEventListener('click', () => closeModal(subjectFilterModal));
        subjectFilterModal.addEventListener('click', e => { if (e.target === subjectFilterModal) closeModal(subjectFilterModal); });
        document.getElementById('desktopSubjectClearBtn')?.addEventListener('click', () => {
            desktopDraftSubjects = new Set();
            renderSubjectPills(desktopSubjectPills, desktopDraftSubjects);
        });
        document.getElementById('desktopSubjectApplyBtn')?.addEventListener('click', () => {
            currentSubjects = new Set(desktopDraftSubjects);
            closeModal(subjectFilterModal);
            renderAll();
            document.getElementById('results-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    // ======================================== */
    // MOBILE FILTER BOTTOM SHEET
    // ======================================== */
    const wtsFilterSheet = document.getElementById('wtsFilterSheet');
    const wtsFilterOverlay = document.getElementById('wtsFilterOverlay');
    const mobileFilterBtn = document.getElementById('mobileFilterBtn');
    const mobileSubjectPills = document.getElementById('mobileSubjectPills');
    let mobileDraftSubjects = new Set();

    function openSheet() {
        mobileDraftSubjects = new Set(currentSubjects);
        renderMobileFieldPills();
        renderSubjectPills(mobileSubjectPills, mobileDraftSubjects);
        wtsFilterSheet.removeAttribute('hidden');
        wtsFilterOverlay.removeAttribute('hidden');
        requestAnimationFrame(() => {
            wtsFilterSheet.classList.add('open');
            wtsFilterOverlay.classList.add('active');
        });
        document.body.style.overflow = 'hidden';
    }
    function closeSheet() {
        wtsFilterSheet.classList.remove('open');
        wtsFilterOverlay.classList.remove('active');
        document.body.style.overflow = '';
        setTimeout(() => {
            wtsFilterSheet.setAttribute('hidden', '');
            wtsFilterOverlay.setAttribute('hidden', '');
        }, 300);
    }

    if (mobileFilterBtn && wtsFilterSheet) {
        mobileFilterBtn.addEventListener('click', openSheet);
        document.getElementById('wtsFilterSheetClose')?.addEventListener('click', closeSheet);
        wtsFilterOverlay.addEventListener('click', closeSheet);
        document.getElementById('mobileFilterClearBtn')?.addEventListener('click', () => {
            currentField = 'all';
            mobileDraftSubjects = new Set();
            syncFieldControls();
            renderSubjectPills(mobileSubjectPills, mobileDraftSubjects);
        });
        document.getElementById('mobileFilterApplyBtn')?.addEventListener('click', () => {
            const selectedFieldPill = document.querySelector('#mobileFieldPills .wts-filter-pill.active');
            currentField = selectedFieldPill ? selectedFieldPill.getAttribute('data-field') : 'all';
            currentSubjects = new Set(mobileDraftSubjects);
            closeSheet();
            syncFieldControls();
            renderAll();
            document.getElementById('results-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    // ======================================== */
    // "NOT SURE WHAT TO STUDY?" MATCH MODAL
    // ======================================== */
    const matchModal = document.getElementById('matchModal');
    const matchSubjectPills = document.getElementById('matchSubjectPills');
    const openMatchModalBtn = document.getElementById('openMatchModalBtn');
    let matchDraftSubjects = new Set();

    if (openMatchModalBtn && matchModal) {
        openMatchModalBtn.addEventListener('click', function () {
            matchDraftSubjects = new Set(currentSubjects);
            renderSubjectPills(matchSubjectPills, matchDraftSubjects);
            openModal(matchModal);
        });
        document.getElementById('matchModalClose')?.addEventListener('click', () => closeModal(matchModal));
        matchModal.addEventListener('click', e => { if (e.target === matchModal) closeModal(matchModal); });
        document.getElementById('matchClearBtn')?.addEventListener('click', () => {
            matchDraftSubjects = new Set();
            renderSubjectPills(matchSubjectPills, matchDraftSubjects);
        });
        document.getElementById('matchApplyBtn')?.addEventListener('click', () => {
            currentSubjects = new Set(matchDraftSubjects);
            currentField = 'all';
            closeModal(matchModal);
            syncFieldControls();
            renderAll();
            document.getElementById('results-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    // Escape key closes whichever overlay panel is open
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (subjectFilterModal && subjectFilterModal.classList.contains('active')) closeModal(subjectFilterModal);
        if (matchModal && matchModal.classList.contains('active')) closeModal(matchModal);
        if (wtsFilterSheet && wtsFilterSheet.classList.contains('open')) closeSheet();
    });

    // ======================================== */
    // INIT
    // ======================================== */
    renderStats();
    renderFieldFilterSelect();
    renderMobileFieldPills();
    renderAll();

    // Deep link: /what-to-study/?course=computer-science opens that course directly
    const initialParams = new URLSearchParams(window.location.search);
    const initialCourse = initialParams.get('course');
    if (initialCourse && courses.some(c => c.slug === initialCourse)) {
        openCourseDetail(initialCourse);
    }

    console.log('Ace Varsity JAMB - What Do You Want to Study?');
    console.log(`${courses.length} sample courses across ${categories.length} fields loaded.`);
})();
