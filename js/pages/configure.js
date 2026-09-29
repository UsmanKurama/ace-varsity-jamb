// ======================================== */
// CONFIGURE PRACTICE WIZARD - Ace Varsity JAMB
// ======================================== */

(function () {
    'use strict';

    const state = {
        step: 1,
        difficulty: null,
        subjects: [], // array of {id, name, slug}
        durationMinutes: null,
        allSubjects: []
    };

    const els = {
        steps: document.querySelectorAll('.config-step'),
        panels: document.querySelectorAll('.config-panel'),
        difficultyOptions: document.querySelectorAll('.difficulty-option'),
        toStep2: document.getElementById('toStep2'),
        subjectGrid: document.getElementById('subjectGrid'),
        subjectCount: document.getElementById('subjectCount'),
        subjectError: document.getElementById('subjectError'),
        toStep3: document.getElementById('toStep3'),
        durationGrid: document.getElementById('durationGrid'),
        toStep4: document.getElementById('toStep4'),
        reviewDifficulty: document.getElementById('reviewDifficulty'),
        reviewSubjects: document.getElementById('reviewSubjects'),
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

        // Animate the newly-shown panel in. Panels toggle via the "hidden"
        // attribute rather than scrolling into view, so a JS-triggered,
        // restart-safe animation is used here instead of the IntersectionObserver
        // -based .reveal utility (which wouldn't reliably re-fire for content
        // that was already in the DOM but display:none).
        const activePanel = Array.from(els.panels).find(p => Number(p.dataset.panel) === n);
        if (activePanel && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            activePanel.classList.remove('slide-up');
            void activePanel.offsetWidth; // force reflow so the animation restarts
            activePanel.classList.add('slide-up');
        }
    }

    // ---------------- QUICK START (direct-to-exam from a subject page) ----------------
    // A subject page's Easy/Moderate/Advanced buttons link here with BOTH
    // ?subject= and ?difficulty= set. When that's the case, skip the wizard
    // entirely: resolve the subject, pick a duration, create the session,
    // and jump straight into the exam.
    (async function maybeQuickStart() {
        const params = new URLSearchParams(window.location.search);
        const subjectSlug = params.get('subject');
        const difficulty = params.get('difficulty');
        const requestedDuration = Number(params.get('duration')) || 15;
        const VALID_DIFFICULTIES = ['easy', 'moderate', 'advanced'];

        if (!subjectSlug || !VALID_DIFFICULTIES.includes(difficulty)) {
            return; // not a quick-start link — fall through to the normal wizard below
        }

        const quickStartPanel = document.getElementById('quickStartPanel');
        const quickStartMessage = document.getElementById('quickStartMessage');
        const quickStartSubtext = document.getElementById('quickStartSubtext');
        const quickStartError = document.getElementById('quickStartError');
        const quickStartErrorText = document.getElementById('quickStartErrorText');
        const quickStartSpinner = document.querySelector('.quick-start-spinner');
        const configSteps = document.getElementById('configSteps');

        // Take over the page: hide the wizard, show the quick-start panel
        quickStartPanel.hidden = false;
        if (configSteps) configSteps.hidden = true;
        els.panels.forEach(p => p.hidden = true);

        function fail(message) {
            quickStartMessage.textContent = 'We hit a snag starting your practice.';
            if (quickStartSubtext) quickStartSubtext.hidden = true;
            if (quickStartSpinner) quickStartSpinner.style.display = 'none';
            quickStartErrorText.textContent = message;
            quickStartError.hidden = false;
        }

        try {
            const { user } = await window.getCurrentUser();
            if (!user) {
                window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
                return;
            }

            quickStartMessage.textContent = 'Finding your subject\u2026';
            const { data: subjectRow, error: subjectErr } = await window.sb
                .from('subjects')
                .select('id, name, slug')
                .eq('slug', subjectSlug)
                .single();
            if (subjectErr || !subjectRow) {
                fail('We couldn\u2019t find that subject.');
                return;
            }

            const difficultyLabel = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
            quickStartMessage.textContent = `Preparing your ${subjectRow.name} practice\u2026`;
            if (quickStartSubtext) quickStartSubtext.textContent = `${difficultyLabel} difficulty`;

            const { data: durationRows, error: durationErr } = await window.sb
                .from('duration_rules')
                .select('duration_minutes, difficulty')
                .lte('subject_count_min', 1)
                .gte('subject_count_max', 1)
                .order('duration_minutes');
            if (durationErr) {
                fail('Could not prepare your exam duration.');
                return;
            }

            const validDurations = (durationRows || [])
                .filter(r => r.difficulty === null || r.difficulty === difficulty)
                .map(r => r.duration_minutes);
            if (validDurations.length === 0) {
                fail(`No practice is available for ${subjectRow.name} at ${difficultyLabel} difficulty yet.`);
                return;
            }

            const durationMinutes = validDurations.includes(requestedDuration)
                ? requestedDuration
                : validDurations.reduce((closest, d) =>
                    Math.abs(d - requestedDuration) < Math.abs(closest - requestedDuration) ? d : closest, validDurations[0]);

            quickStartMessage.textContent = 'Creating your exam\u2026';
            const { data: sessionId, error: sessionErr } = await window.sb.rpc('create_practice_session', {
                p_difficulty: difficulty,
                p_subject_ids: [subjectRow.id],
                p_duration_minutes: durationMinutes
            });
            if (sessionErr) {
                if (/UPGRADE_REQUIRED/i.test(sessionErr.message || '') && typeof window.showUpgradePrompt === 'function') {
                    window.showUpgradePrompt(difficulty === 'moderate' ? 'practice_moderate' : 'practice_advanced');
                    fail('This difficulty requires an upgrade.');
                } else {
                    fail(sessionErr.message || 'Could not create your practice session.');
                }
                return;
            }

            quickStartMessage.textContent = 'Starting your exam\u2026';
            window.location.href = `/practice/session.html?session=${sessionId}`;
        } catch (err) {
            console.error('Quick start failed:', err);
            fail(err.message || 'Please try again, or set up your session manually.');
        }
    })();

    // ---------------- STEP 1: DIFFICULTY ----------------
    els.difficultyOptions.forEach(btn => {
        btn.addEventListener('click', function () {
            els.difficultyOptions.forEach(b => b.setAttribute('aria-checked', 'false'));
            btn.setAttribute('aria-checked', 'true');
            state.difficulty = btn.dataset.difficulty;
            els.toStep2.disabled = false;
        });
    });

    // Pre-select difficulty from URL (?difficulty=easy)
    (function preselectDifficulty() {
        const params = new URLSearchParams(window.location.search);
        const d = params.get('difficulty');
        if (d) {
            const btn = document.querySelector(`.difficulty-option[data-difficulty="${d}"]`);
            if (btn) btn.click();
        }
    })();

    els.toStep2.addEventListener('click', async function () {
        await loadSubjects();
        goToStep(2);
    });

    // ---------------- STEP 2: SUBJECTS ----------------
    async function loadSubjects() {
        if (state.allSubjects.length) {
            renderSubjects();
            return;
        }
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
        state.allSubjects = data || [];
        renderSubjects();
    }

    function renderSubjects() {
        els.subjectGrid.innerHTML = state.allSubjects.map(s => {
            const isEnglish = s.slug === 'english';
            return `
                <button type="button" class="subject-chip hover-lift" data-id="${s.id}" data-slug="${s.slug}" aria-pressed="false">
                    ${s.name}
                    ${isEnglish ? '<span class="required-tag">Required at 4 subjects</span>' : ''}
                </button>
            `;
        }).join('');

        els.subjectGrid.querySelectorAll('.subject-chip').forEach(chip => {
            chip.addEventListener('click', () => toggleSubject(chip));
        });

        // Pre-select a subject from URL (?subject=slug), e.g. linked from a novel or syllabus page
        const params = new URLSearchParams(window.location.search);
        const preselectSlug = params.get('subject');
        if (preselectSlug && state.subjects.length === 0) {
            const chip = els.subjectGrid.querySelector(`.subject-chip[data-slug="${preselectSlug}"]`);
            if (chip) chip.click();
        }
    }

    function toggleSubject(chip) {
        const id = chip.dataset.id;
        const name = chip.textContent.trim();
        const slug = chip.dataset.slug;
        const selected = chip.getAttribute('aria-pressed') === 'true';

        if (selected) {
            state.subjects = state.subjects.filter(s => s.id !== id);
            chip.setAttribute('aria-pressed', 'false');
        } else {
            if (state.subjects.length >= 4) {
                showSubjectError('You can select a maximum of 4 subjects.');
                return;
            }
            state.subjects.push({ id, name: chip.childNodes[0].textContent.trim(), slug });
            chip.setAttribute('aria-pressed', 'true');
        }

        hideSubjectError();
        updateSubjectUI();
    }

    function updateSubjectUI() {
        els.subjectCount.textContent = state.subjects.length;

        // Disable remaining unselected chips once 4 are picked
        const atMax = state.subjects.length >= 4;
        els.subjectGrid.querySelectorAll('.subject-chip').forEach(chip => {
            const isSelected = chip.getAttribute('aria-pressed') === 'true';
            chip.disabled = atMax && !isSelected;
        });

        // English-required-at-4 rule, enforced here for UX (DB enforces it for real)
        let valid = state.subjects.length >= 1 && state.subjects.length <= 4;
        if (state.subjects.length === 4) {
            const hasEnglish = state.subjects.some(s => s.slug === 'english');
            if (!hasEnglish) {
                showSubjectError('Use of English is compulsory when selecting 4 subjects.');
                valid = false;
            }
        }
        els.toStep3.disabled = !valid;
    }

    function showSubjectError(msg) {
        els.subjectError.textContent = msg;
        els.subjectError.hidden = false;
    }
    function hideSubjectError() {
        els.subjectError.hidden = true;
    }

    document.getElementById('backToStep1').addEventListener('click', () => goToStep(1));

    els.toStep3.addEventListener('click', async function () {
        await loadDurations();
        goToStep(3);
    });

    // ---------------- STEP 3: DURATION ----------------
    async function loadDurations() {
        els.durationGrid.innerHTML = Array.from({ length: 3 }).map(() => `
            <div class="duration-option" aria-hidden="true">
                <span class="skeleton" style="display:block;width:60%;height:1rem;margin:0 auto 0.4rem;"></span>
                <span class="skeleton" style="display:block;width:40%;height:0.8rem;margin:0 auto;"></span>
            </div>
        `).join('');
        state.durationMinutes = null;
        els.toStep4.disabled = true;

        const subjectCount = state.subjects.length;
        const { data, error } = await window.sb
            .from('duration_rules')
            .select('duration_minutes, difficulty')
            .lte('subject_count_min', subjectCount)
            .gte('subject_count_max', subjectCount)
            .order('duration_minutes');

        if (error) {
            els.durationGrid.innerHTML = '<p>Could not load duration options.</p>';
            return;
        }

        const valid = (data || []).filter(r => r.difficulty === null || r.difficulty === state.difficulty);
        const minutesSet = [...new Set(valid.map(r => r.duration_minutes))].sort((a, b) => a - b);

        if (minutesSet.length === 0) {
            els.durationGrid.innerHTML = '<p>No duration options available for this combination.</p>';
            return;
        }

        els.durationGrid.innerHTML = minutesSet.map(m => `
            <button type="button" class="duration-option hover-lift" data-minutes="${m}" aria-checked="false">
                ${formatDuration(m)}
            </button>
        `).join('');

        els.durationGrid.querySelectorAll('.duration-option').forEach(btn => {
            btn.addEventListener('click', function () {
                els.durationGrid.querySelectorAll('.duration-option').forEach(b => b.setAttribute('aria-checked', 'false'));
                btn.setAttribute('aria-checked', 'true');
                state.durationMinutes = Number(btn.dataset.minutes);
                els.toStep4.disabled = false;
            });
        });
    }

    function formatDuration(minutes) {
        if (minutes < 60) return `${minutes} min`;
        const hrs = minutes / 60;
        return hrs === 1 ? '1 hour' : (Number.isInteger(hrs) ? `${hrs} hours` : `${minutes} min`);
    }

    document.getElementById('backToStep2').addEventListener('click', () => goToStep(2));

    els.toStep4.addEventListener('click', function () {
        renderReview();
        goToStep(4);
    });

    // ---------------- STEP 4: REVIEW & CREATE ----------------
    function renderReview() {
        els.reviewDifficulty.textContent = state.difficulty.charAt(0).toUpperCase() + state.difficulty.slice(1);
        els.reviewSubjects.textContent = state.subjects.map(s => s.name).join(', ');
        els.reviewDuration.textContent = formatDuration(state.durationMinutes);
    }

    document.getElementById('backToStep3').addEventListener('click', () => goToStep(3));

    els.createSessionBtn.addEventListener('click', async function () {
        els.createError.hidden = true;

        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
            return;
        }

        const originalText = els.createSessionBtn.innerHTML;
        els.createSessionBtn.disabled = true;
        els.createSessionBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Creating session...';

        try {
            const { data, error } = await window.sb.rpc('create_practice_session', {
                p_difficulty: state.difficulty,
                p_subject_ids: state.subjects.map(s => s.id),
                p_duration_minutes: state.durationMinutes
            });

            if (error) {
                if (/UPGRADE_REQUIRED/i.test(error.message || '') && typeof window.showUpgradePrompt === 'function') {
                    window.showUpgradePrompt(state.difficulty === 'moderate' ? 'practice_moderate' : (state.difficulty === 'advanced' ? 'practice_advanced' : 'practice_unlimited'));
                }
                throw error;
            }

            window.location.href = `/practice/session.html?session=${data}`;
        } catch (err) {
            console.error('Failed to create session:', err);
            els.createError.textContent = err.message || 'Could not create your practice session. Please try again.';
            els.createError.hidden = false;
            els.createSessionBtn.disabled = false;
            els.createSessionBtn.innerHTML = originalText;
        }
    });

})();
