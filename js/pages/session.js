// ======================================== */
// PRACTICE SESSION - Ace Varsity JAMB
// Talks only to secure RPCs. No correct answers are ever fetched
// or held client-side before the session is completed.
// ======================================== */

(function () {
    'use strict';

    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session');

    const els = {
        loading: document.getElementById('sessionLoadingState'),
        errorState: document.getElementById('sessionErrorState'),
        errorText: document.getElementById('sessionErrorText'),
        layout: document.getElementById('sessionLayout'),
        examTitle: document.getElementById('examTitle'),
        examSubject: document.getElementById('examSubject'),
        timerDisplay: document.getElementById('timerDisplay'),
        questionCounter: document.getElementById('questionCounter'),
        questionNumber: document.getElementById('questionNumber'),
        questionSubjectLabel: document.getElementById('questionSubjectLabel'),
        questionStatus: document.getElementById('questionStatus'),
        saveQuestionBtn: document.getElementById('saveQuestionBtn'),
        questionText: document.getElementById('questionText'),
        questionCard: document.getElementById('questionCard'),
        questionOptions: document.getElementById('questionOptions'),
        clearAnswer: document.getElementById('clearAnswer'),
        prevQuestion: document.getElementById('prevQuestion'),
        nextQuestion: document.getElementById('nextQuestion'),
        submitExam: document.getElementById('submitExam'),
        remainingQuestions: document.getElementById('remainingQuestions'),
        paletteGrid: document.getElementById('paletteGrid'),
        paletteToggle: document.getElementById('paletteToggle'),
        subjectTabs: document.getElementById('subjectTabs'),
        submitModal: document.getElementById('submitModal'),
        closeModal: document.getElementById('closeModal'),
        cancelSubmit: document.getElementById('cancelSubmit'),
        confirmSubmit: document.getElementById('confirmSubmit'),
        summaryTotal: document.getElementById('summaryTotal'),
        summaryAnswered: document.getElementById('summaryAnswered'),
        summaryUnanswered: document.getElementById('summaryUnanswered'),
        modalUnansweredCount: document.getElementById('modalUnansweredCount')
    };

    const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

    const state = {
        questions: [], // {question_id, subject_id, subject_name, position, question_text, options, selected_answer}
        currentIndex: 0,
        secondsRemaining: 0,
        timerInterval: null,
        submitting: false,
        lastIndexBySubject: {}, // remembers where the user left off in each subject
        userId: null,
        savedQuestionIds: new Set()
    };

    function showError(msg) {
        els.loading.hidden = true;
        els.layout.hidden = true;
        els.errorState.hidden = false;
        els.errorText.textContent = msg;
    }

    async function init() {
        if (!sessionId) {
            showError('No practice session was specified.');
            return;
        }

        const user = await window.requireAuth();
        if (!user) return;
        state.userId = user.id;

        // 1. Check session status/recovery
        const { data: statusRows, error: statusErr } = await window.sb.rpc('get_session_status', { p_session_id: sessionId });
        if (statusErr || !statusRows || statusRows.length === 0) {
            showError('This practice session could not be found, or does not belong to you.');
            return;
        }
        const status = statusRows[0];

        if (status.status === 'completed') {
            window.location.href = `/practice/result.html?session=${sessionId}`;
            return;
        }
        if (status.status === 'expired' || status.seconds_remaining <= 0) {
            // finalize scoring then go to result
            await window.sb.rpc('complete_practice_session', { p_session_id: sessionId });
            window.location.href = `/practice/result.html?session=${sessionId}`;
            return;
        }

        state.secondsRemaining = status.seconds_remaining;
        els.examTitle.textContent = status.session_type === 'mock'
            ? 'JAMB Mock Exam'
            : `${status.difficulty.charAt(0).toUpperCase() + status.difficulty.slice(1)} Practice`;

        // 2. Load questions (no correct answers included)
        const { data: qRows, error: qErr } = await window.sb.rpc('get_session_questions', { p_session_id: sessionId });
        if (qErr || !qRows || qRows.length === 0) {
            showError('Could not load your practice questions. Please try again.');
            return;
        }
        state.questions = qRows;

        // Preload which of this session's questions the user has already bookmarked
        try {
            const questionIds = qRows.map(q => q.question_id);
            const { data: savedRows } = await window.sb
                .from('saved_questions')
                .select('question_id')
                .eq('user_id', state.userId)
                .in('question_id', questionIds);
            if (savedRows) {
                state.savedQuestionIds = new Set(savedRows.map(r => r.question_id));
            }
        } catch (err) {
            console.error('Failed to preload saved questions:', err);
        }

        const subjectNames = [...new Set(qRows.map(q => q.subject_name))];
        els.examSubject.textContent = subjectNames.join(' • ');

        els.loading.hidden = true;
        els.layout.hidden = false;

        renderSubjectTabs();
        renderPalette();
        renderQuestion();
        startTimer();
    }

    // ---------------- TIMER ----------------
    function startTimer() {
        updateTimerDisplay();
        state.timerInterval = setInterval(async () => {
            state.secondsRemaining--;
            if (state.secondsRemaining <= 0) {
                clearInterval(state.timerInterval);
                await finishSession();
                return;
            }
            updateTimerDisplay();
        }, 1000);

        // Re-sync with server periodically to correct drift / handle multi-tab
        setInterval(async () => {
            const { data } = await window.sb.rpc('get_session_status', { p_session_id: sessionId });
            if (data && data[0]) {
                if (data[0].status !== 'active') {
                    clearInterval(state.timerInterval);
                    await finishSession();
                    return;
                }
                state.secondsRemaining = data[0].seconds_remaining;
            }
        }, 30000);

        document.addEventListener('visibilitychange', async () => {
            if (document.visibilityState === 'visible') {
                const { data } = await window.sb.rpc('get_session_status', { p_session_id: sessionId });
                if (data && data[0]) {
                    if (data[0].status !== 'active') {
                        clearInterval(state.timerInterval);
                        await finishSession();
                        return;
                    }
                    state.secondsRemaining = data[0].seconds_remaining;
                    updateTimerDisplay();
                }
            }
        });
    }

    function updateTimerDisplay() {
        const mins = Math.floor(state.secondsRemaining / 60);
        const secs = state.secondsRemaining % 60;
        els.timerDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        if (state.secondsRemaining <= 60) {
            els.timerDisplay.parentElement.style.color = 'var(--error-red)';
        }
    }

    // ---------------- SUBJECT TABS (multi-subject sessions) ----------------
    function renderSubjectTabs() {
        const subjectNames = [...new Set(state.questions.map(q => q.subject_name))];
        if (subjectNames.length <= 1) {
            els.subjectTabs.hidden = true;
            return;
        }

        els.subjectTabs.hidden = false;
        els.subjectTabs.innerHTML = subjectNames.map(name => {
            const qIndices = state.questions.map((q, i) => q.subject_name === name ? i : -1).filter(i => i !== -1);
            const answeredCount = qIndices.filter(i => state.questions[i].selected_answer).length;
            return `
                <button type="button" class="subject-tab" role="tab" data-subject="${name}" aria-selected="false">
                    ${name} <span class="tab-progress">${answeredCount}/${qIndices.length}</span>
                </button>
            `;
        }).join('');

        els.subjectTabs.querySelectorAll('.subject-tab').forEach(tab => {
            tab.addEventListener('click', function () {
                const subjectName = tab.dataset.subject;
                if (subjectName === state.questions[state.currentIndex]?.subject_name) return;

                // Prefer returning to wherever we last left off in this subject
                // (renderQuestion() keeps that up to date as the user moves
                // around); otherwise jump to its first unanswered question;
                // otherwise just its first question.
                const subjectIndices = state.questions
                    .map((q, i) => q.subject_name === subjectName ? i : -1)
                    .filter(i => i !== -1);
                const remembered = state.lastIndexBySubject[subjectName];
                const firstUnanswered = subjectIndices.find(i => !state.questions[i].selected_answer);
                const targetIndex = (remembered !== undefined) ? remembered
                    : (firstUnanswered !== undefined) ? firstUnanswered
                    : subjectIndices[0];

                if (targetIndex !== undefined) {
                    state.currentIndex = targetIndex;
                    renderQuestion();
                }
            });
        });
    }

    function highlightSubjectTabs() {
        if (els.subjectTabs.hidden) return;
        const currentSubject = state.questions[state.currentIndex]?.subject_name;
        els.subjectTabs.querySelectorAll('.subject-tab').forEach(tab => {
            const isActive = tab.dataset.subject === currentSubject;
            tab.setAttribute('aria-selected', isActive ? 'true' : 'false');

            // Keep the answered/total count fresh
            const qIndices = state.questions.map((q, i) => q.subject_name === tab.dataset.subject ? i : -1).filter(i => i !== -1);
            const answeredCount = qIndices.filter(i => state.questions[i].selected_answer).length;
            const progressEl = tab.querySelector('.tab-progress');
            if (progressEl) progressEl.textContent = `${answeredCount}/${qIndices.length}`;
        });
    }

    // ---------------- RENDERING ----------------
    function renderQuestion() {
        const q = state.questions[state.currentIndex];
        if (!q) return;

        // Subtle, fast content-swap animation (purposeful feedback that a new
        // question loaded, not decoration) -- restart-safe via reflow, and
        // skipped entirely under prefers-reduced-motion via the CSS itself.
        if (els.questionCard) {
            els.questionCard.classList.remove('question-card-enter');
            void els.questionCard.offsetWidth;
            els.questionCard.classList.add('question-card-enter');
        }

        // Keep track of the last question visited within this subject, so
        // switching subjects and back returns the user to where they were.
        state.lastIndexBySubject[q.subject_name] = state.currentIndex;

        els.questionNumber.textContent = `Question ${state.currentIndex + 1}`;
        els.questionSubjectLabel.textContent = q.subject_name;
        els.questionCounter.textContent = `${state.currentIndex + 1} / ${state.questions.length}`;
        els.questionText.textContent = q.question_text;

        const isAnswered = !!q.selected_answer;
        els.questionStatus.innerHTML = isAnswered
            ? '<i class="fas fa-check-circle"></i> Answered'
            : '<i class="fas fa-flag"></i> Not Answered';
        els.questionStatus.className = `question-status ${isAnswered ? 'answered' : ''}`;

        renderSaveButton(q);

        const optionEntries = OPTION_LETTERS.map((letter, i) => ({ letter, text: q.options[letter] })).filter(o => o.text !== undefined);

        els.questionOptions.innerHTML = optionEntries.map(opt => {
            const isSelected = q.selected_answer === opt.letter;
            return `
                <div class="option-item ${isSelected ? 'selected' : ''}" data-letter="${opt.letter}">
                    <input type="radio" name="question" value="${opt.letter}" id="option_${opt.letter}" ${isSelected ? 'checked' : ''} />
                    <label for="option_${opt.letter}">${opt.text}</label>
                </div>
            `;
        }).join('');

        els.questionOptions.querySelectorAll('.option-item').forEach(item => {
            item.addEventListener('click', function () {
                const input = this.querySelector('input[type="radio"]');
                if (input) input.checked = true;
                selectAnswer(this.dataset.letter);
            });
        });

        els.prevQuestion.disabled = state.currentIndex === 0;
        els.nextQuestion.innerHTML = state.currentIndex === state.questions.length - 1
            ? 'Finish <i class="fas fa-check"></i>'
            : 'Next <i class="fas fa-chevron-right"></i>';

        updateRemainingCount();
        highlightPalette();
        highlightSubjectTabs();
    }

    // ---------------- SAVE QUESTION (optimistic) ----------------
    function renderSaveButton(q) {
        if (!els.saveQuestionBtn) return;
        const isSaved = state.savedQuestionIds.has(q.question_id);
        els.saveQuestionBtn.classList.toggle('saved', isSaved);
        els.saveQuestionBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
        els.saveQuestionBtn.innerHTML = isSaved
            ? '<i class="fas fa-bookmark icon-pop-on"></i> <span>Saved</span>'
            : '<i class="far fa-bookmark"></i> <span>Save</span>';
    }

    async function toggleSaveQuestion() {
        const q = state.questions[state.currentIndex];
        if (!q || !state.userId || !els.saveQuestionBtn || els.saveQuestionBtn.dataset.pending === 'true') return;

        const wasSaved = state.savedQuestionIds.has(q.question_id);

        // 1. Update the UI immediately (optimistic) so the tap feels instant.
        if (wasSaved) {
            state.savedQuestionIds.delete(q.question_id);
        } else {
            state.savedQuestionIds.add(q.question_id);
        }
        renderSaveButton(q);
        els.saveQuestionBtn.dataset.pending = 'true';

        // 2. Send the request in the background.
        try {
            if (wasSaved) {
                const { error } = await window.sb
                    .from('saved_questions')
                    .delete()
                    .eq('user_id', state.userId)
                    .eq('question_id', q.question_id);
                if (error) throw error;
            } else {
                const { error } = await window.sb
                    .from('saved_questions')
                    .insert({ user_id: state.userId, question_id: q.question_id });
                if (error) throw error;
            }
            // 3. Success — optimistic state was correct, nothing further to do.
        } catch (err) {
            console.error('Failed to toggle saved question:', err);
            // 4. Revert the optimistic update on failure and let the user know.
            if (wasSaved) {
                state.savedQuestionIds.add(q.question_id);
            } else {
                state.savedQuestionIds.delete(q.question_id);
            }
            if (state.questions[state.currentIndex] === q) {
                renderSaveButton(q);
                const label = els.saveQuestionBtn.querySelector('span');
                if (label) {
                    const original = label.textContent;
                    label.textContent = "Couldn't save";
                    setTimeout(() => { if (label.isConnected) label.textContent = original; }, 2000);
                }
            }
        } finally {
            if (els.saveQuestionBtn) els.saveQuestionBtn.dataset.pending = 'false';
        }
    }

    if (els.saveQuestionBtn) {
        els.saveQuestionBtn.addEventListener('click', toggleSaveQuestion);
    }

    async function selectAnswer(letter) {
        const q = state.questions[state.currentIndex];
        q.selected_answer = letter; // optimistic UI update

        renderQuestion();

        const { error } = await window.sb.rpc('submit_answer', {
            p_session_id: sessionId,
            p_question_id: q.question_id,
            p_selected_answer: letter
        });

        if (error) {
            console.error('Failed to save answer:', error);
        }
    }

    els.clearAnswer.addEventListener('click', async function () {
        const q = state.questions[state.currentIndex];
        q.selected_answer = null;
        renderQuestion();

        const { error } = await window.sb.rpc('clear_answer', {
            p_session_id: sessionId,
            p_question_id: q.question_id
        });
        if (error) console.error('Failed to clear answer:', error);
    });

    els.prevQuestion.addEventListener('click', function () {
        if (state.currentIndex > 0) {
            state.currentIndex--;
            renderQuestion();
        }
    });

    els.nextQuestion.addEventListener('click', function () {
        if (state.currentIndex < state.questions.length - 1) {
            state.currentIndex++;
            renderQuestion();
        } else {
            openSubmitModal();
        }
    });

    function renderPalette() {
        els.paletteGrid.innerHTML = state.questions.map((q, i) => `
            <button type="button" class="palette-btn" data-index="${i}">${i + 1}</button>
        `).join('');

        els.paletteGrid.querySelectorAll('.palette-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.currentIndex = Number(btn.dataset.index);
                renderQuestion();
            });
        });
    }

    function highlightPalette() {
        els.paletteGrid.querySelectorAll('.palette-btn').forEach((btn, i) => {
            const q = state.questions[i];
            btn.classList.remove('answered', 'unanswered', 'current');
            if (i === state.currentIndex) btn.classList.add('current');
            else if (q.selected_answer) btn.classList.add('answered');
            else btn.classList.add('unanswered');
        });
    }

    function updateRemainingCount() {
        const unanswered = state.questions.filter(q => !q.selected_answer).length;
        els.remainingQuestions.textContent = unanswered;
    }

    els.paletteToggle.addEventListener('click', function () {
        document.querySelector('.exam-palette').classList.toggle('collapsed');
    });

    // ---------------- SUBMIT ----------------
    function openSubmitModal() {
        const total = state.questions.length;
        const answered = state.questions.filter(q => q.selected_answer).length;
        const unanswered = total - answered;

        els.summaryTotal.textContent = total;
        els.summaryAnswered.textContent = answered;
        els.summaryUnanswered.textContent = unanswered;
        els.modalUnansweredCount.textContent = unanswered;

        els.submitModal.classList.add('active');
    }

    els.submitExam.addEventListener('click', openSubmitModal);
    els.closeModal.addEventListener('click', () => els.submitModal.classList.remove('active'));
    els.cancelSubmit.addEventListener('click', () => els.submitModal.classList.remove('active'));

    els.confirmSubmit.addEventListener('click', async function () {
        if (state.submitting) return;
        state.submitting = true;
        els.confirmSubmit.disabled = true;
        els.confirmSubmit.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Submitting...';
        await finishSession();
    });

    async function finishSession() {
        clearInterval(state.timerInterval);
        try {
            await window.sb.rpc('complete_practice_session', { p_session_id: sessionId });
        } catch (err) {
            console.error('Failed to complete session:', err);
        }
        window.location.href = `/practice/result.html?session=${sessionId}`;
    }

    init();
})();
