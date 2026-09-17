// ======================================== */
// QUICK START PRACTICE - Ace Varsity JAMB
// Reads ?subject=slug&difficulty=easy|moderate|advanced, creates a
// single-subject practice session immediately, and redirects straight
// into the exam. Used by the "Easy/Moderate/Advanced Practice" buttons
// on each subject's own page.
// ======================================== */

(function () {
    'use strict';

    const DEFAULT_DURATION_MINUTES = 15; // sensible default for a single-subject quick session

    const els = {
        loading: document.getElementById('quickStartLoading'),
        title: document.getElementById('quickStartTitle'),
        error: document.getElementById('quickStartError'),
        actions: document.getElementById('quickStartActions')
    };

    function showError(message) {
        if (els.loading) els.loading.style.display = 'none';
        if (els.error) {
            els.error.textContent = message;
            els.error.style.display = 'block';
        }
        if (els.actions) els.actions.style.display = 'block';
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

            if (els.title) {
                const label = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
                els.title.textContent = `Preparing your ${label} ${subjectRow.name} exam\u2026`;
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

            const { data: sessionId, error: sessionError } = await window.sb.rpc('create_practice_session', {
                p_difficulty: difficulty,
                p_subject_ids: [subjectRow.id],
                p_duration_minutes: DEFAULT_DURATION_MINUTES
            });

            if (sessionError) throw sessionError;

            window.location.href = `/practice/session.html?session=${sessionId}`;
        } catch (err) {
            console.error('Quick-start practice failed:', err);
            showError(err.message || 'Something went wrong starting your practice session. Please try again.');
        }
    }

    start();
})();
