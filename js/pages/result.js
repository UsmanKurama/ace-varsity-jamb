// ======================================== */
// RESULT PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE RESULTS — loaded from Supabase (server-scored)
    // ======================================== */
    const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session');

    let results = {
        score: 0,
        total: 0,
        correct: 0,
        questions: [],
        answers: {},
        flagged: {},
        subjectResults: []
    };

    let currentUserId = null;
    let savedQuestionIds = new Set();

    async function loadResults() {
        if (!sessionId) {
            renderNoSession();
            return false;
        }

        const user = await window.requireAuth();
        if (!user) return false;
        currentUserId = user.id;

        try {
            const { data: resultData, error: resultErr } = await window.sb.rpc('get_practice_result', { p_session_id: sessionId });
            if (resultErr || !resultData) throw resultErr || new Error('No result found');

            const { data: reviewRows, error: reviewErr } = await window.sb.rpc('get_session_review', { p_session_id: sessionId });
            if (reviewErr) throw reviewErr;

            const questions = [];
            const answers = {};

            (reviewRows || []).forEach((r, idx) => {
                const optionValues = OPTION_LETTERS.map(l => r.options[l]).filter(v => v !== undefined);
                questions.push({
                    id: r.question_id,
                    question: r.question_text,
                    options: optionValues,
                    correct: OPTION_LETTERS.indexOf(r.correct_answer),
                    explanation: r.explanation || ''
                });
                if (r.selected_answer) {
                    answers[idx] = OPTION_LETTERS.indexOf(r.selected_answer);
                }
            });

            results = {
                score: Math.round(resultData.score),
                total: resultData.total_questions,
                correct: resultData.correct_count,
                questions,
                answers,
                flagged: {},
                subjectResults: resultData.subjects || []
            };

            try {
                const questionIds = questions.map(q => q.id).filter(Boolean);
                if (questionIds.length > 0) {
                    const { data: savedRows } = await window.sb
                        .from('saved_questions')
                        .select('question_id')
                        .eq('user_id', currentUserId)
                        .in('question_id', questionIds);
                    if (savedRows) savedQuestionIds = new Set(savedRows.map(r => r.question_id));
                }
            } catch (err) {
                console.error('Failed to preload saved questions:', err);
            }

            return true;
        } catch (err) {
            console.error('Failed to load results:', err);
            renderNoSession();
            return false;
        }
    }

    function renderNoSession() {
        const main = document.querySelector('main');
        if (main) {
            main.innerHTML = `
                <section style="padding: 4rem 0; text-align:center;">
                    <div class="container">
                        <i class="fas fa-triangle-exclamation" style="font-size:2rem; color: var(--error-red);"></i>
                        <h1>No result found</h1>
                        <p>This result doesn't exist, isn't yours, or the session hasn't been completed yet.</p>
                        <a href="/practice/configure.html" class="btn btn-primary">Start a New Practice</a>
                    </div>
                </section>
            `;
        }
    }

    function renderSubjectPerformance() {
        const section = document.getElementById('subjectPerformanceSection');
        const grid = document.getElementById('subjectPerformanceGrid');
        if (!section || !grid) return;

        if (!results.subjectResults || results.subjectResults.length <= 1) {
            section.hidden = true;
            return;
        }

        section.hidden = false;
        grid.innerHTML = results.subjectResults.map(s => `
            <div class="subject-perf-card hover-lift">
                <div class="subject-perf-name">${s.subject_name}</div>
                <div class="subject-perf-score">${Math.round(s.score)}%</div>
                <div class="subject-perf-detail">${s.correct_count} / ${s.total_questions} correct</div>
                <div class="subject-perf-bar"><div class="subject-perf-bar-fill" style="width:${Math.round(s.score)}%"></div></div>
            </div>
        `).join('');
    }

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const elements = {
        scoreNumber: document.getElementById('scoreNumber'),
        scoreRing: document.getElementById('scoreRing'),
        correctCount: document.getElementById('correctCount'),
        incorrectCount: document.getElementById('incorrectCount'),
        totalQuestions: document.getElementById('totalQuestions'),
        accuracyPercentage: document.getElementById('accuracyPercentage'),
        perfIcon: document.getElementById('perfIcon'),
        perfTitle: document.getElementById('perfTitle'),
        perfDescription: document.getElementById('perfDescription'),
        questionsReview: document.getElementById('questionsReview'),
        showAll: document.getElementById('showAll'),
        showCorrect: document.getElementById('showCorrect'),
        showIncorrect: document.getElementById('showIncorrect')
    };

    // ======================================== */
    // UPDATE SCORE DISPLAY
    // ======================================== */
    function updateScore() {
        const { score, total, correct } = results;
        const incorrect = total - correct;
        const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

        // Reveal the score card now that real data is ready (not on page load,
        // which would animate an empty "0%" placeholder before the real score
        // arrives).
        const scoreCard = document.getElementById('scoreCard');
        if (scoreCard && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            scoreCard.classList.add('scale-in');
        }

        // Update numbers
        elements.scoreNumber.textContent = `${score}%`;
        elements.correctCount.textContent = correct;
        elements.incorrectCount.textContent = incorrect;
        elements.totalQuestions.textContent = total;
        elements.accuracyPercentage.textContent = `${accuracy}%`;

        // Update score ring
        const circumference = 326.73;
        const offset = circumference - (score / 100) * circumference;
        elements.scoreRing.style.strokeDashoffset = offset;

        // Set color based on score
        const ringColor = score >= 70 ? '#10B981' : 
                         score >= 50 ? '#F59E0B' : 
                         score >= 30 ? '#3B82F6' : '#EF4444';
        elements.scoreRing.style.stroke = ringColor;

        // Update performance message
        updatePerformanceMessage(score, accuracy);
    }

    // ======================================== */
    // PERFORMANCE MESSAGE
    // ======================================== */
    function updatePerformanceMessage(score, accuracy) {
        let icon, title, description, iconClass;

        if (score >= 80 && accuracy >= 80) {
            icon = 'fa-trophy';
            iconClass = 'excellent';
            title = 'Excellent Performance!';
            description = 'Outstanding work! You\'ve demonstrated a strong understanding of the material. Keep up this momentum and you\'ll be well-prepared for JAMB!';
        } else if (score >= 60 && accuracy >= 60) {
            icon = 'fa-star';
            iconClass = 'good';
            title = 'Good Job!';
            description = 'You\'ve performed well in this practice session. Review the questions you missed to strengthen your understanding and aim for an even better score next time.';
        } else if (score >= 40 && accuracy >= 40) {
            icon = 'fa-chart-line';
            iconClass = 'average';
            title = 'Keep Going!';
            description = 'You\'re on the right track. Focus on the areas where you made mistakes and practice more to improve your score. Every practice session brings you closer to success!';
        } else {
            icon = 'fa-heart';
            iconClass = 'needs-improvement';
            title = 'Keep Learning!';
            description = 'Don\'t be discouraged. Use this as a learning opportunity. Review the explanations carefully and practice more to build your confidence and knowledge. You\'ve got this!';
        }

        elements.perfIcon.className = `fas ${icon} ${iconClass}`;
        elements.perfTitle.textContent = title;
        elements.perfDescription.textContent = description;
    }

    // ======================================== */
    // RENDER QUESTIONS REVIEW
    // ======================================== */
    function renderQuestions(filter = 'all') {
        const { questions, answers, flagged } = results;

        if (!questions || questions.length === 0) {
            elements.questionsReview.innerHTML = `
                <div class="no-questions">
                    <i class="fas fa-book-open"></i>
                    <h3>No questions to review</h3>
                    <p>Complete a practice session to see your detailed results.</p>
                </div>
            `;
            return;
        }

        let html = '';
        const labels = ['A', 'B', 'C', 'D'];

        questions.forEach((q, index) => {
            const userAnswer = answers[index];
            const isCorrect = userAnswer !== undefined && userAnswer === q.correct;
            const isIncorrect = userAnswer !== undefined && userAnswer !== q.correct;
            const isFlagged = flagged && flagged[index];
            
            // Apply filter
            if (filter === 'correct' && !isCorrect) return;
            if (filter === 'incorrect' && !isIncorrect) return;

            let statusClass = 'unanswered';
            let statusText = 'Not Answered';
            let statusIcon = 'fa-circle';

            if (isCorrect) {
                statusClass = 'correct';
                statusText = 'Correct';
                statusIcon = 'fa-check-circle';
            } else if (isIncorrect) {
                statusClass = 'incorrect';
                statusText = 'Incorrect';
                statusIcon = 'fa-times-circle';
            } else {
                statusClass = 'unanswered';
                statusText = 'Not Answered';
                statusIcon = 'fa-circle';
            }

            if (isFlagged) {
                statusClass += ' flagged';
                statusText += ' • Flagged';
            }

            const optionsHtml = q.options.map((option, optIndex) => {
                const isSelected = userAnswer === optIndex;
                const isCorrectOption = q.correct === optIndex;
                let optionClass = 'review-option';
                if (isSelected && isCorrectOption) optionClass += ' correct';
                else if (isSelected && !isCorrectOption) optionClass += ' incorrect';
                else if (isCorrectOption) optionClass += ' correct';

                let iconHtml = '';
                if (isCorrectOption && isSelected) iconHtml = '<span class="option-icon correct"><i class="fas fa-check-circle"></i></span>';
                else if (isCorrectOption && !isSelected) iconHtml = '<span class="option-icon correct"><i class="fas fa-check-circle"></i></span>';
                else if (isSelected && !isCorrectOption) iconHtml = '<span class="option-icon incorrect"><i class="fas fa-times-circle"></i></span>';

                return `
                    <div class="${optionClass}">
                        <span class="option-label">${labels[optIndex]}.</span>
                        <span class="option-text">${option}</span>
                        ${iconHtml}
                    </div>
                `;
            }).join('');

            const explanationHtml = q.explanation ? `
                <div class="review-explanation">
                    <strong><i class="fas fa-lightbulb" aria-hidden="true"></i> Explanation:</strong>
                    <p>${q.explanation}</p>
                </div>
            ` : '';

            const isSaved = q.id && savedQuestionIds.has(q.id);
            const saveBtnHtml = q.id ? `
                <button type="button" class="save-question-btn ${isSaved ? 'saved' : ''}" data-question-id="${q.id}" aria-pressed="${isSaved ? 'true' : 'false'}" aria-label="Save this question for later review">
                    <i class="${isSaved ? 'fas' : 'far'} fa-bookmark"></i> <span>${isSaved ? 'Saved' : 'Save'}</span>
                </button>
            ` : '';

            html += `
                <div class="review-item ${statusClass} hover-lift">
                    <div class="review-item-header">
                        <span class="review-question-number">Question ${index + 1}</span>
                        <span class="review-status ${statusClass}">
                            <i class="fas ${statusIcon}"></i> ${statusText}
                        </span>
                        ${saveBtnHtml}
                    </div>
                    <div class="review-question">${q.question}</div>
                    <div class="review-options">${optionsHtml}</div>
                    ${explanationHtml}
                </div>
            `;
        });

        // If no questions match the filter
        if (!html) {
            html = `
                <div class="no-questions">
                    <i class="fas fa-filter"></i>
                    <h3>No questions match this filter</h3>
                    <p>Try selecting a different filter to see more questions.</p>
                </div>
            `;
        }

        elements.questionsReview.innerHTML = html;
        wireSaveButtons();
    }

    async function toggleSaveQuestion(btn) {
        const questionId = btn.dataset.questionId;
        if (!questionId || !currentUserId || btn.dataset.pending === 'true') return;

        const wasSaved = savedQuestionIds.has(questionId);

        // Optimistic update first, so the icon responds instantly.
        if (wasSaved) {
            savedQuestionIds.delete(questionId);
        } else {
            savedQuestionIds.add(questionId);
        }
        const nowSavedOptimistic = savedQuestionIds.has(questionId);
        btn.classList.toggle('saved', nowSavedOptimistic);
        btn.setAttribute('aria-pressed', nowSavedOptimistic ? 'true' : 'false');
        btn.innerHTML = nowSavedOptimistic
            ? '<i class="fas fa-bookmark icon-pop-on"></i> <span>Saved</span>'
            : '<i class="far fa-bookmark"></i> <span>Save</span>';
        btn.dataset.pending = 'true';

        try {
            if (wasSaved) {
                const { error } = await window.sb
                    .from('saved_questions')
                    .delete()
                    .eq('user_id', currentUserId)
                    .eq('question_id', questionId);
                if (error) throw error;
            } else {
                const { error } = await window.sb
                    .from('saved_questions')
                    .insert({ user_id: currentUserId, question_id: questionId });
                if (error) throw error;
            }
        } catch (err) {
            console.error('Failed to toggle saved question:', err);
            // Revert on failure.
            if (wasSaved) {
                savedQuestionIds.add(questionId);
            } else {
                savedQuestionIds.delete(questionId);
            }
            const reverted = savedQuestionIds.has(questionId);
            btn.classList.toggle('saved', reverted);
            btn.setAttribute('aria-pressed', reverted ? 'true' : 'false');
            btn.innerHTML = reverted
                ? '<i class="fas fa-bookmark"></i> <span>Saved</span>'
                : '<i class="far fa-bookmark"></i> <span>Save</span>';
        } finally {
            btn.dataset.pending = 'false';
        }
    }

    function wireSaveButtons() {
        elements.questionsReview.querySelectorAll('.save-question-btn').forEach(btn => {
            btn.addEventListener('click', () => toggleSaveQuestion(btn));
        });
    }

    // ======================================== */
    // FILTER CONTROLS
    // ======================================== */
    let currentFilter = 'all';

    function setFilter(filter) {
        currentFilter = filter;
        
        // Update button states
        [elements.showAll, elements.showCorrect, elements.showIncorrect].forEach(btn => {
            btn.classList.remove('active');
        });
        
        if (filter === 'all') elements.showAll.classList.add('active');
        else if (filter === 'correct') elements.showCorrect.classList.add('active');
        else if (filter === 'incorrect') elements.showIncorrect.classList.add('active');
        
        renderQuestions(filter);
    }

    elements.showAll.addEventListener('click', () => setFilter('all'));
    elements.showCorrect.addEventListener('click', () => setFilter('correct'));
    elements.showIncorrect.addEventListener('click', () => setFilter('incorrect'));

    // ======================================== */
    // SHARE FUNCTIONS
    // ======================================== */
    function getShareText() {
        const { score, total, correct } = results;
        const percentage = Math.round((correct / total) * 100);
        return `🎓 I scored ${percentage}% (${correct}/${total}) on my JAMB practice session on Ace Varsity JAMB! 📚 Prepare Smart. Score Higher. Try it yourself! 🚀`;
    }

    function getShareUrl() {
        return encodeURIComponent(window.location.href);
    }

    // WhatsApp Share
    document.getElementById('shareWhatsApp').addEventListener('click', function() {
        const text = getShareText();
        const url = `https://wa.me/?text=${encodeURIComponent(text + ' ' + window.location.href)}`;
        window.open(url, '_blank');
    });

    // Twitter Share
    document.getElementById('shareTwitter').addEventListener('click', function() {
        const text = getShareText();
        const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${getShareUrl()}`;
        window.open(url, '_blank');
    });

    // Copy Link
    document.getElementById('shareCopy').addEventListener('click', function() {
        const text = getShareText() + ' ' + window.location.href;
        navigator.clipboard.writeText(text).then(() => {
            showToast('Link and results copied to clipboard!', 'success');
        }).catch(() => {
            // Fallback
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            showToast('Link and results copied to clipboard!', 'success');
        });
    });

    // ======================================== */
    // TOAST NOTIFICATION
    // ======================================== */
    const TOAST_ICONS = {
        success: { icon: 'fa-circle-check', color: '#10B981' },
        warning: { icon: 'fa-triangle-exclamation', color: '#F59E0B' },
        error: { icon: 'fa-circle-exclamation', color: '#EF4444' },
        info: { icon: 'fa-circle-info', color: 'var(--primary-gold, #F59E0B)' }
    };

    function showToast(message, type = 'info') {
        const toast = document.getElementById('toastMsg');
        const toastText = document.getElementById('toastText');
        const toastIcon = document.getElementById('toastIcon');
        if (!toast || !toastText) return;

        toastText.textContent = message;
        if (toastIcon) {
            const iconInfo = TOAST_ICONS[type] || TOAST_ICONS.info;
            toastIcon.className = `fas ${iconInfo.icon}`;
            toastIcon.style.color = iconInfo.color;
        }
        toast.className = `newsletter-toast ${type}`;
        toast.style.display = 'flex';

        if (type === 'success') {
            toast.style.borderLeftColor = '#10B981';
            toast.style.background = 'rgba(16, 185, 129, 0.15)';
        } else {
            toast.style.borderLeftColor = 'var(--primary-gold)';
            toast.style.background = 'rgba(15, 25, 45, 0.95)';
        }

        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                toast.style.display = 'none';
            }, 300);
        }, 3000);
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // '1' for All, '2' for Correct, '3' for Incorrect
        if (e.key === '1' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            setFilter('all');
        }
        if (e.key === '2' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            setFilter('correct');
        }
        if (e.key === '3' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            setFilter('incorrect');
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Results Page');
    console.log('Press "1"for All, "2"for Correct, "3"for Incorrect');

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    (async function initResults() {
        const ok = await loadResults();
        if (!ok) return;

        updateScore();
        renderSubjectPerformance();
        renderQuestions('all');

        setTimeout(() => {
            elements.scoreRing.style.transition = 'stroke-dashoffset 1.5s ease';
        }, 100);
    })();

})();