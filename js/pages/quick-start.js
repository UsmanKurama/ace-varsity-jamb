// ======================================== */
// QUICK START PRACTICE - Ace Varsity JAMB
// Reads ?subject=slug&difficulty=easy|moderate|advanced, confirms the
// subject has questions, lets the user pick a duration, then creates
// a single-subject practice session and redirects straight into the
// exam. Used by the "Easy/Moderate/Advanced Practice" buttons on each
// subject's own page.
// ======================================== */

(function () {
    'use strict';

    const els = {
        loading: document.getElementById('quickStartLoading'),
        title: document.getElementById('quickStartTitle'),
        error: document.getElementById('quickStartError'),
        actions: document.getElementById('quickStartActions'),
        durationPanel: document.getElementById('quickStartDuration'),
        durationTitle: document.getElementById('quickStartDurationTitle'),
        durationSubtitle: document.getElementById('quickStartDurationSubtitle'),
        durationGrid: document.getElementById('quickStartDurationGrid'),
        beginBtn: document.getElementById('quickStartBeginBtn')
    };

    let chosenMinutes = null;

    function showError(message) {
        if (els.loading) els.loading.style.display = 'none';
        if (els.durationPanel) els.durationPanel.hidden = true;
        if (els.error) {
            els.error.textContent = message;
            els.error.style.display = 'block';
        }
        if (els.actions) els.actions.style.display = 'block';
    }

    function formatDuration(minutes) {
        if (minutes < 60) return `${minutes} min`;
        const hrs = minutes / 60;
        return hrs === 1 ? '1 hour' : (Number.isInteger(hrs) ? `${hrs} hours` : `${minutes} min`);
    }

    async function start() {
        const params = new URLSearchParams(window.location.search);
        const subjectSlug = params.get('subject');
        const difficulty = params.get('difficulty');

        if (!subjectSlug || !['easy', 'moderate', 'advanced'].includes(difficulty)) {
            showError('This quick-start link is missing a subject or difficulty. Please pick a subject and try again.');
            return;
        }

        // Must be signed in
        const user = await window.requireAuth();
        if (!user) return; // requireAuth already redirects to login with a return path

        try {
            // Resolve subject slug -> id + display name
            const { data: subjectRow, error: subjectError } = await window.sb
                .from('subjects')
                .select('id, name')
                .eq('slug', subjectSlug)
                .single();

            if (subjectError || !subjectRow) {
                throw new Error(`We couldn't find the subject "${subjectSlug}".`);
            }

            const difficultyLabel = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);

            if (els.title) {
                els.title.textContent = `Checking ${subjectRow.name} questions\u2026`;
            }

            // Make sure there are actually questions for this subject/difficulty
            // combination before creating a session nobody can answer.
            const { count, error: countError } = await window.sb
                .from('questions')
                .select('id', { count: 'exact', head: true })
                .eq('subject_id', subjectRow.id)
                .eq('difficulty', difficulty);

            if (countError) throw countError;

            if (!count) {
                showError(`There are no ${difficulty} questions for ${subjectRow.name} yet. Try a different difficulty, or use full setup to combine subjects.`);
                return;
            }

            // Load the real duration options for a single subject at this
            // difficulty (server-side source of truth, same rules table the
            // full setup wizard uses) and let the user pick one — a subject
            // page's practice button should land here, not silently default.
            const { data: durationRows, error: durationErr } = await window.sb
                .from('duration_rules')
                .select('duration_minutes, difficulty')
                .lte('subject_count_min', 1)
                .gte('subject_count_max', 1)
                .order('duration_minutes');

            if (durationErr) throw durationErr;

            const validMinutes = [...new Set(
                (durationRows || [])
                    .filter(r => r.difficulty === null || r.difficulty === difficulty)
                    .map(r => r.duration_minutes)
            )].sort((a, b) => a - b);

            if (validMinutes.length === 0) {
                showError(`No duration options are available for ${subjectRow.name} at ${difficultyLabel} difficulty yet.`);
                return;
            }

            showDurationStep(subjectRow, difficulty, difficultyLabel, validMinutes);
        } catch (err) {
            console.error('Quick-start practice failed:', err);
            showError(err.message || 'Something went wrong starting your practice session. Please try again.');
        }
    }

    function showDurationStep(subjectRow, difficulty, difficultyLabel, validMinutes) {
        if (els.loading) els.loading.style.display = 'none';
        if (els.durationTitle) els.durationTitle.textContent = `${subjectRow.name} \u2014 ${difficultyLabel}`;
        if (els.durationSubtitle) els.durationSubtitle.textContent = 'Choose how long you\u2019d like to practice.';
        if (els.durationPanel) els.durationPanel.hidden = false;

        els.durationGrid.innerHTML = validMinutes.map(m => `
            <button type="button" class="duration-option hover-lift" data-minutes="${m}" aria-checked="false">
                ${formatDuration(m)}
            </button>
        `).join('');

        els.durationGrid.querySelectorAll('.duration-option').forEach(btn => {
            btn.addEventListener('click', function () {
                els.durationGrid.querySelectorAll('.duration-option').forEach(b => b.setAttribute('aria-checked', 'false'));
                btn.setAttribute('aria-checked', 'true');
                chosenMinutes = Number(btn.dataset.minutes);
                els.beginBtn.disabled = false;
            });
        });

        els.beginBtn.addEventListener('click', function () {
            createSession(subjectRow, difficulty);
        });
    }

    async function createSession(subjectRow, difficulty) {
        els.beginBtn.disabled = true;
        const originalText = els.beginBtn.innerHTML;
        els.beginBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Creating your exam\u2026';

        try {
            const { data: sessionId, error: sessionError } = await window.sb.rpc('create_practice_session', {
                p_difficulty: difficulty,
                p_subject_ids: [subjectRow.id],
                p_duration_minutes: chosenMinutes
            });

            if (sessionError) throw sessionError;

            window.location.href = `/practice/session.html?session=${sessionId}`;
        } catch (err) {
            console.error('Failed to create practice session:', err);
            els.beginBtn.disabled = false;
            els.beginBtn.innerHTML = originalText;
            showError(err.message || 'Could not create your practice session. Please try again.');
        }
    }

    start();
})();
