// ======================================== */
// INDIVIDUAL SUBJECT PAGE - Ace Varsity JAMB
// Expects window.SUBJECT_SLUG to be set inline on the page.
// ======================================== */

(function () {
    'use strict';

    const slug = window.SUBJECT_SLUG;
    if (!slug) return;

    const els = {
        totalQuestions: document.getElementById('subjectTotalQuestions'),
        easyCount: document.getElementById('subjectEasyCount'),
        moderateCount: document.getElementById('subjectModerateCount'),
        advancedCount: document.getElementById('subjectAdvancedCount'),
        startPracticeBtn: document.getElementById('subjectStartPracticeBtn'),
        easyPracticeBtn: document.getElementById('subjectEasyPracticeBtn'),
        moderatePracticeBtn: document.getElementById('subjectModeratePracticeBtn'),
        advancedPracticeBtn: document.getElementById('subjectAdvancedPracticeBtn'),
        syllabusBtn: document.getElementById('subjectSyllabusBtn'),
        materialsBtn: document.getElementById('subjectMaterialsBtn'),
        loadingNote: document.getElementById('subjectStatsLoading')
    };

    // Wire static links immediately (don't need to wait on the network)
    if (els.startPracticeBtn) els.startPracticeBtn.href = `/practice/configure.html?subject=${encodeURIComponent(slug)}`;
    if (els.easyPracticeBtn) els.easyPracticeBtn.href = `/practice/quick-start.html?subject=${encodeURIComponent(slug)}&difficulty=easy`;
    if (els.moderatePracticeBtn) els.moderatePracticeBtn.href = `/practice/quick-start.html?subject=${encodeURIComponent(slug)}&difficulty=moderate`;
    if (els.advancedPracticeBtn) els.advancedPracticeBtn.href = `/practice/quick-start.html?subject=${encodeURIComponent(slug)}&difficulty=advanced`;
    if (els.syllabusBtn) els.syllabusBtn.href = `/syllabus/${encodeURIComponent(slug)}.html`;
    if (els.materialsBtn) els.materialsBtn.href = `/materials/?subject=${encodeURIComponent(slug)}`;

    async function loadRealStats() {
        if (!window.sb) return;
        try {
            const { data, error } = await window.sb.rpc('get_subject_question_stats');
            if (error) throw error;
            const row = (data || []).find(r => r.slug === slug);
            if (!row) return;

            if (els.totalQuestions) els.totalQuestions.textContent = row.total_questions.toLocaleString();
            if (els.easyCount) els.easyCount.textContent = row.easy_count.toLocaleString();
            if (els.moderateCount) els.moderateCount.textContent = row.moderate_count.toLocaleString();
            if (els.advancedCount) els.advancedCount.textContent = row.advanced_count.toLocaleString();

            if (row.total_questions === 0 && els.startPracticeBtn) {
                els.startPracticeBtn.classList.add('disabled');
                els.startPracticeBtn.setAttribute('aria-disabled', 'true');
                els.startPracticeBtn.addEventListener('click', e => e.preventDefault());
            }
        } catch (err) {
            console.error('Failed to load real subject stats:', err);
        } finally {
            if (els.loadingNote) els.loadingNote.hidden = true;
        }
    }
    loadRealStats();
})();
