// ======================================== */
// JAMB MOCK EXAM WIZARD - Ace Varsity JAMB
// Choose 3 elective subjects (Use of English is added
// automatically), choose 1 or 2 hours, then create a mock session
// via the secure create_mock_session RPC and jump into the exam.
// ======================================== */

(function () {
    'use strict';

    const state = {
        step: 1,
        electiveSubjects: [], // array of {id, name, slug} — exactly 3, never English
        durationMinutes: null,
        allSubjects: []
    };

    const els = {
        steps: document.querySelectorAll('.config-step'),
        panels: document.querySelectorAll('.config-panel'),
        subjectGrid: document.getElementById('subjectGrid'),
        subjectCount: document.getElementById('subjectCount'),
        subjectError: document.getElementById('subjectError'),
        toStep2: document.getElementById('toStep2'),
        durationGrid: document.getElementById('durationGrid'),
        toStep3: document.getElementById('toStep3'),
        reviewSubjects: document.getElementById('reviewSubjects'),
        reviewQuestions: document.getElementById('reviewQuestions'),
        reviewDuration: document.getElementById('reviewDuration'),
        createSessionBtn: document.getElementById('createSessionBtn'),
        createError: document.getElementById('createError')
    };

    function goToStep(n) {
        state.step = n;
        els.panels.forEach(p => p.hidden = Number(p.dataset.panel) !== n);
        els.steps.forEach(s => {
            const stepNum = Number(s.dataset.step);
            s.classList.toggle('active', stepNum === n);
            s.classList.toggle('done', stepNum < n);
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });

        const activePanel = Array.from(els.panels).find(p => Number(p.dataset.panel) === n);
        if (activePanel && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            activePanel.classList.remove('slide-up');
            void activePanel.offsetWidth; // force reflow so the animation restarts
            activePanel.classList.add('slide-up');
        }
    }

    // ---------------- STEP 1: SUBJECTS ----------------
    const CATEGORY_LABELS = {
        core: 'Core',
        science: 'Sciences',
        arts: 'Arts & Humanities',
        commercial: 'Commercial',
        languages: 'Nigerian & Foreign Languages'
    };
    const CATEGORY_ORDER = ['science', 'commercial', 'arts', 'languages'];

    async function loadSubjects() {
        if (state.allSubjects.length) return;

        els.subjectGrid.innerHTML = Array.from({ length: 9 }).map(() => `
            <div class="subject-chip" aria-hidden="true">
                <span class="skeleton" style="display:block;width:70%;height:1rem;margin:0 auto;"></span>
            </div>
        `).join('');

        const { data, error } = await window.sb.from('subjects').select('id, name, slug').order('name');
        if (error) {
            els.subjectGrid.innerHTML = '<p>Could not load subjects. Please refresh and try again.</p>';
            return;
        }

        // Use of English is never selectable here — it's added automatically.
        state.allSubjects = (data || []).filter(s => s.slug !== 'english');
        renderSubjects();
    }

    function metaFor(slug) {
        const list = window.SUBJECTS_DATA || [];
        return list.find(s => s.slug === slug) || null;
    }

    function renderSubjects() {
        // Group by category (falls back to a flat list if subjects-data.js didn't load)
        const groups = {};
        state.allSubjects.forEach(s => {
            const meta = metaFor(s.slug);
            const category = (meta && meta.category) || 'other';
            if (!groups[category]) groups[category] = [];
            groups[category].push({ ...s, icon: meta ? meta.icon : 'fa-book' });
        });

        const orderedCategories = [
            ...CATEGORY_ORDER.filter(c => groups[c]),
            ...Object.keys(groups).filter(c => !CATEGORY_ORDER.includes(c))
        ];

        els.subjectGrid.innerHTML = orderedCategories.map(cat => `
            <div class="mock-subject-group">
                <h3 class="mock-subject-group-title">${CATEGORY_LABELS[cat] || 'Other Subjects'}</h3>
                <div class="mock-subject-group-grid">
                    ${groups[cat].map(s => `
                        <button type="button" class="subject-chip hover-lift" data-id="${s.id}" data-slug="${s.slug}" aria-pressed="false">
                            <i class="fas ${s.icon}" aria-hidden="true"></i>
                            <span>${s.name}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
        `).join('');

        els.subjectGrid.querySelectorAll('.subject-chip').forEach(chip => {
            chip.addEventListener('click', () => toggleSubject(chip));
        });
    }

    function toggleSubject(chip) {
        const id = chip.dataset.id;
        const slug = chip.dataset.slug;
        const name = chip.querySelector('span').textContent.trim();
        const selected = chip.getAttribute('aria-pressed') === 'true';

        if (selected) {
            state.electiveSubjects = state.electiveSubjects.filter(s => s.id !== id);
            chip.setAttribute('aria-pressed', 'false');
        } else {
            if (state.electiveSubjects.length >= 3) {
                showSubjectError('You can only select 3 subjects &mdash; Use of English is already included as your 4th.');
                return;
            }
            state.electiveSubjects.push({ id, name, slug });
            chip.setAttribute('aria-pressed', 'true');
        }

        hideSubjectError();
        updateSubjectUI();
    }

    function updateSubjectUI() {
        els.subjectCount.textContent = state.electiveSubjects.length;

        const atMax = state.electiveSubjects.length >= 3;
        els.subjectGrid.querySelectorAll('.subject-chip').forEach(chip => {
            const isSelected = chip.getAttribute('aria-pressed') === 'true';
            chip.disabled = atMax && !isSelected;
        });

        els.toStep2.disabled = state.electiveSubjects.length !== 3;
    }

    function showSubjectError(msg) {
        els.subjectError.innerHTML = msg;
        els.subjectError.hidden = false;
    }
    function hideSubjectError() {
        els.subjectError.hidden = true;
    }

    els.toStep2.addEventListener('click', function () {
        goToStep(2);
    });

    // ---------------- STEP 2: DURATION ----------------
    document.getElementById('backToStep1').addEventListener('click', () => goToStep(1));

    els.durationGrid.querySelectorAll('.duration-option').forEach(btn => {
        btn.addEventListener('click', function () {
            els.durationGrid.querySelectorAll('.duration-option').forEach(b => b.setAttribute('aria-checked', 'false'));
            btn.setAttribute('aria-checked', 'true');
            state.durationMinutes = Number(btn.dataset.minutes);
            els.toStep3.disabled = false;
        });
    });

    function formatDuration(minutes) {
        const hrs = minutes / 60;
        return hrs === 1 ? '1 hour' : `${hrs} hours`;
    }

    els.toStep3.addEventListener('click', function () {
        renderReview();
        goToStep(3);
    });

    // ---------------- STEP 3: REVIEW & CREATE ----------------
    function renderReview() {
        const subjectNames = ['Use of English', ...state.electiveSubjects.map(s => s.name)];
        els.reviewSubjects.textContent = subjectNames.join(', ');
        els.reviewQuestions.textContent = '180 (60 English + 40 per subject)';
        els.reviewDuration.textContent = formatDuration(state.durationMinutes);
    }

    document.getElementById('backToStep2').addEventListener('click', () => goToStep(2));

    els.createSessionBtn.addEventListener('click', async function () {
        els.createError.hidden = true;

        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
            return;
        }

        const originalText = els.createSessionBtn.innerHTML;
        els.createSessionBtn.disabled = true;
        els.createSessionBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Building your mock exam...';

        try {
            const { data, error } = await window.sb.rpc('create_mock_session', {
                p_elective_subject_ids: state.electiveSubjects.map(s => s.id),
                p_duration_minutes: state.durationMinutes
            });

            if (error) throw error;

            window.location.href = `/practice/session.html?session=${data}`;
        } catch (err) {
            console.error('Failed to create mock session:', err);
            els.createError.textContent = err.message || 'Could not create your mock exam. Please try again.';
            els.createError.hidden = false;
            els.createSessionBtn.disabled = false;
            els.createSessionBtn.innerHTML = originalText;
        }
    });

    // ---------------- INIT ----------------
    (async function init() {
        const user = await window.requireAuth();
        if (!user) return;
        await loadSubjects();
    })();

})();
