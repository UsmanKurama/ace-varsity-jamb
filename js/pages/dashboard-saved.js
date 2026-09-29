// ======================================== */
// SAVED QUESTIONS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE SAVED QUESTIONS — loaded from Supabase
    // ======================================== */
    let mockSavedQuestions = [];
    let currentUserId = null;
    const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

    async function loadSavedQuestions() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return false;
        }
        currentUserId = user.id;

        // Saved Questions is a Pro/Premium feature (see the
        // saved_owner_select RLS policy in
        // supabase/phase-l-subscriptions.sql, which already blocks a
        // Basic user's SELECT at the database level). Checking here too
        // means a Basic user sees a clear upgrade message instead of a
        // silently-empty list.
        if (typeof window.getUserProfile === 'function') {
            const { profile } = await window.getUserProfile(user.id);
            if (window.Entitlements && !window.Entitlements.hasAccess(profile, 'saved_questions')) {
                showSavedQuestionsLocked();
                return false;
            }
        }

        const { data, error } = await window.sb
            .from('saved_questions')
            .select('id, created_at, questions(id, question_text, options, correct_answer, explanation, difficulty, subjects(name))')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(500);

        if (error) {
            console.error('Failed to load saved questions:', error);
            mockSavedQuestions = [];
            return true;
        }

        mockSavedQuestions = (data || []).filter(row => row.questions).map(row => ({
            id: row.id,
            questionId: row.questions.id,
            subject: row.questions.subjects ? row.questions.subjects.name : 'General',
            level: row.questions.difficulty,
            question: row.questions.question_text,
            options: OPTION_LETTERS.map(l => row.questions.options[l]).filter(v => v !== undefined),
            correctAnswer: OPTION_LETTERS.indexOf(row.questions.correct_answer),
            userAnswer: null,
            explanation: row.questions.explanation || '',
            flagged: false,
            savedAt: row.created_at
        }));

        return true;
    }

    function showSavedQuestionsLocked() {
        const grid = document.getElementById('savedGrid');
        const main = document.querySelector('.dashboard-main');
        const target = grid || main;
        if (!target) return;
        target.innerHTML = `
            <div class="dashboard-card" style="text-align:center; padding: var(--space-8, 2rem);">
                <i class="fas fa-lock" style="font-size:2rem; opacity:0.6;"></i>
                <h3 style="margin-top: 1rem;">Pro Feature</h3>
                <p>Saved Questions is available on the Pro plan. Upgrade to Pro to save and review questions, plus get unlimited practice and performance analytics.</p>
                <a href="/pricing.html?plan=pro" class="btn btn-primary">Upgrade to Pro</a>
            </div>`;
    }



    // ======================================== */
    // STATE
    // ======================================== */
    let currentPage = 1;
    const itemsPerPage = 6;
    let filteredData = [...mockSavedQuestions];
    let currentFilters = {
        subject: 'all',
        level: 'all'
    };

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const totalSaved = document.getElementById('totalSaved');
    const subjectCount = document.getElementById('subjectCount');
    const levelCount = document.getElementById('levelCount');
    const flaggedCount = document.getElementById('flaggedCount');
    const savedGrid = document.getElementById('savedGrid');
    const paginationContainer = document.getElementById('pagination');
    const noResults = document.getElementById('noResults');

    const subjectFilter = document.getElementById('subjectFilter');
    const levelFilter = document.getElementById('levelFilter');
    const clearFiltersBtn = document.getElementById('clearFilters');
    const clearAllBtn = document.getElementById('clearAll');
    const practiceAllBtn = document.getElementById('practiceAll');
    const startPracticeBtn = document.getElementById('startPractice');

    // ======================================== */
    // UPDATE STATS
    // ======================================== */
    function updateStats(data) {
        const total = data.length;
        const subjects = new Set(data.map(item => item.subject));
        const levels = new Set(data.map(item => item.level));
        const flagged = data.filter(item => item.flagged).length;

        if (totalSaved) totalSaved.textContent = total;
        if (subjectCount) subjectCount.textContent = subjects.size;
        if (levelCount) levelCount.textContent = levels.size;
        if (flaggedCount) flaggedCount.textContent = flagged;
    }

    // ======================================== */
    // FILTER DATA
    // ======================================== */
    function filterData() {
        let data = [...mockSavedQuestions];

        // Subject filter
        if (currentFilters.subject !== 'all') {
            const subjectMap = {
                'english': 'Use of English',
                'mathematics': 'Mathematics',
                'physics': 'Physics',
                'chemistry': 'Chemistry',
                'biology': 'Biology',
                'agricultural-science': 'Agricultural Science',
                'economics': 'Economics',
                'government': 'Government',
                'geography': 'Geography',
                'commerce': 'Commerce',
                'accounts': 'Principles of Accounts',
                'crs': 'Christian Religious Studies (CRS)',
                'irs': 'Islamic Studies (IRS)',
                'history': 'History',
                'literature-in-english': 'Literature in English',
                'ict': 'Computer Studies / ICT',
                'yoruba': 'Yoruba',
                'igbo': 'Igbo',
                'hausa': 'Hausa',
                'french': 'French',
                'arabic': 'Arabic',
                'music': 'Music',
                'fine-arts': 'Art (Fine Arts)',
                'home-economics': 'Home Economics',
                'phe': 'Physical and Health Education (PHE)'
            };
            const subjectName = subjectMap[currentFilters.subject] || currentFilters.subject;
            data = data.filter(item => item.subject === subjectName);
        }

        // Level filter
        if (currentFilters.level !== 'all') {
            data = data.filter(item => item.level === currentFilters.level);
        }

        // Sort by saved date (newest first)
        data.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));

        filteredData = data;
        currentPage = 1;
        return data;
    }

    // ======================================== */
    // RENDER SAVED QUESTIONS
    // ======================================== */
    function renderSavedQuestions() {
        const data = filterData();
        const totalItems = data.length;

        // Update stats
        updateStats(data);

        // Show/hide no results
        if (totalItems === 0) {
            noResults.style.display = 'block';
            savedGrid.innerHTML = '';
            paginationContainer.innerHTML = '';
            return;
        }
        noResults.style.display = 'none';

        // Paginate
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
        const pageItems = data.slice(startIndex, endIndex);

        // Render cards
        savedGrid.innerHTML = pageItems.map((item, index) => {
            const labels = ['A', 'B', 'C', 'D'];
            const isCorrect = item.userAnswer === item.correctAnswer;
            const date = new Date(item.savedAt);
            const formattedDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            const levelClass = item.level;

            return `
                <div class="saved-card hover-lift" data-id="${item.id}">
                    <div class="saved-card-header">
                        <div class="saved-card-meta">
                            <span class="saved-subject">${item.subject}</span>
                            <span class="level-badge level-${levelClass}">${item.level.charAt(0).toUpperCase() + item.level.slice(1)}</span>
                            ${item.flagged ? '<span class="flagged-badge"><i class="fas fa-flag"></i> Flagged</span>' : ''}
                        </div>
                        <button class="saved-card-remove" data-id="${item.id}" aria-label="Remove saved question">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="saved-question">${item.question}</div>
                    <div class="saved-options">
                        ${item.options.map((opt, optIndex) => `
                            <div class="saved-option ${optIndex === item.correctAnswer ? 'correct' : ''} ${optIndex === item.userAnswer && optIndex !== item.correctAnswer ? 'incorrect' : ''}">
                                <span class="saved-option-label">${labels[optIndex]}.</span>
                                <span class="saved-option-text">${opt}</span>
                                ${optIndex === item.correctAnswer ? '<span class="saved-option-icon correct"><i class="fas fa-check-circle"></i></span>' : ''}
                                ${optIndex === item.userAnswer && optIndex !== item.correctAnswer ? '<span class="saved-option-icon incorrect"><i class="fas fa-times-circle"></i></span>' : ''}
                            </div>
                        `).join('')}
                    </div>
                    <div class="saved-card-footer">
                        <div class="saved-card-info">
                            <span class="saved-date"><i class="fas fa-calendar-alt"></i> ${formattedDate}</span>
                            <span class="saved-status ${isCorrect ? 'correct' : 'incorrect'}">
                                <i class="fas ${isCorrect ? 'fa-check-circle' : 'fa-times-circle'}" aria-hidden="true"></i> ${isCorrect ? 'Correct' : 'Incorrect'}
                            </span>
                        </div>
                        <div class="saved-card-actions">
                            <button class="btn btn-sm btn-outline view-explanation" data-id="${item.id}">
                                <i class="fas fa-lightbulb"></i> Explanation
                            </button>
                            <button class="btn btn-sm btn-primary practice-saved" data-id="${item.id}">
                                <i class="fas fa-play"></i> Practice
                            </button>
                        </div>
                    </div>
                    <div class="saved-explanation" id="explanation-${item.id}" style="display: none;">
                        <div class="explanation-content">
                            <strong><i class="fas fa-lightbulb"></i> Explanation:</strong>
                            <p>${item.explanation}</p>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Add event listeners for explanation toggle
        document.querySelectorAll('.view-explanation').forEach(btn => {
            btn.addEventListener('click', function() {
                const id = parseInt(this.dataset.id);
                const explanation = document.getElementById(`explanation-${id}`);
                if (explanation) {
                    const isVisible = explanation.style.display !== 'none';
                    explanation.style.display = isVisible ? 'none' : 'block';
                    this.innerHTML = isVisible ? 
                        '<i class="fas fa-lightbulb"></i> Explanation' : 
                        '<i class="fas fa-lightbulb"></i> Hide Explanation';
                }
            });
        });

        // Add event listeners for remove
        document.querySelectorAll('.saved-card-remove').forEach(btn => {
            btn.addEventListener('click', function() {
                const id = parseInt(this.dataset.id);
                removeSavedQuestion(id);
            });
        });

        // Add event listeners for practice
        document.querySelectorAll('.practice-saved').forEach(btn => {
            btn.addEventListener('click', function() {
                const id = parseInt(this.dataset.id);
                const question = mockSavedQuestions.find(q => q.id === id);
                if (question) {
                    showToast(`Starting practice for: ${question.subject}`, 'info');
                    // TODO: Navigate to practice with this question
                    // window.location.href = `/practice/configure.html`;
                }
            });
        });

        // Render pagination
        renderPagination(totalItems);
    }

    // ======================================== */
    // RENDER PAGINATION
    // ======================================== */
    function renderPagination(totalItems) {
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        if (totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }

        let html = `
            <button class="page-btn" data-page="prev" ${currentPage === 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i>
            </button>
        `;

        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, currentPage + 2);

        if (startPage > 1) {
            html += `<button class="page-btn" data-page="1">1</button>`;
            if (startPage > 2) {
                html += `<span class="page-ellipsis">…</span>`;
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            html += `
                <button class="page-btn ${i === currentPage ? 'active' : ''}" data-page="${i}">
                    ${i}
                </button>
            `;
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                html += `<span class="page-ellipsis">…</span>`;
            }
            html += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
        }

        html += `
            <button class="page-btn" data-page="next" ${currentPage === totalPages ? 'disabled' : ''}>
                <i class="fas fa-chevron-right"></i>
            </button>
        `;

        paginationContainer.innerHTML = html;

        paginationContainer.querySelectorAll('.page-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                if (this.disabled) return;
                const page = this.getAttribute('data-page');
                if (page === 'prev') {
                    if (currentPage > 1) currentPage--;
                } else if (page === 'next') {
                    if (currentPage < totalPages) currentPage++;
                } else {
                    currentPage = parseInt(page);
                }
                renderSavedQuestions();
                document.querySelector('.saved-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    // ======================================== */
    // REMOVE SAVED QUESTION
    // ======================================== */
    async function removeSavedQuestion(id) {
        const { error } = await window.sb.from('saved_questions').delete().eq('id', id);
        if (error) {
            showToast('️ Could not remove question', 'warning');
            return;
        }
        const index = mockSavedQuestions.findIndex(q => q.id === id);
        if (index !== -1) {
            mockSavedQuestions.splice(index, 1);
            showToast('️ Question removed from saved list', 'info');
            renderSavedQuestions();
        }
    }

    // ======================================== */
    // CLEAR ALL SAVED
    // ======================================== */
    async function clearAllSaved() {
        if (mockSavedQuestions.length === 0) {
            showToast('No saved questions to clear', 'info');
            return;
        }

        if (confirm('Are you sure you want to remove all saved questions?')) {
            const { error } = await window.sb.from('saved_questions').delete().eq('user_id', currentUserId);
            if (error) {
                showToast('️ Could not clear saved questions', 'warning');
                return;
            }
            mockSavedQuestions.length = 0;
            showToast('️ All saved questions cleared', 'info');
            renderSavedQuestions();
        }
    }

    // ======================================== */
    // PRACTICE ALL
    // ======================================== */
    function practiceAll() {
        if (mockSavedQuestions.length === 0) {
            showToast('No saved questions to practice', 'info');
            return;
        }
        showToast(`Starting practice with ${mockSavedQuestions.length} saved questions`, 'info');
        // TODO: Navigate to practice with all saved questions
        // window.location.href = `/practice/configure.html`;
    }

    // ======================================== */
    // APPLY FILTERS
    // ======================================== */
    function applyFilters() {
        currentFilters = {
            subject: subjectFilter ? subjectFilter.value : 'all',
            level: levelFilter ? levelFilter.value : 'all'
        };
        renderSavedQuestions();
    }

    // ======================================== */
    // CLEAR FILTERS
    // ======================================== */
    function clearFilters() {
        if (subjectFilter) subjectFilter.value = 'all';
        if (levelFilter) levelFilter.value = 'all';
        applyFilters();
    }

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
    // EVENT LISTENERS
    // ======================================== */
    if (subjectFilter) subjectFilter.addEventListener('change', applyFilters);
    if (levelFilter) levelFilter.addEventListener('change', applyFilters);
    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', clearFilters);
    if (clearAllBtn) clearAllBtn.addEventListener('click', clearAllSaved);
    if (practiceAllBtn) practiceAllBtn.addEventListener('click', practiceAll);
    if (startPracticeBtn) {
        startPracticeBtn.addEventListener('click', function() {
            window.location.href = '/practice/';
        });
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // 'p' key to start practice
        if (e.key === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' || 
                activeElement.tagName === 'TEXTAREA' || 
                activeElement.tagName === 'SELECT')) {
                return;
            }
            practiceAll();
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Saved Questions');
    console.log(`${mockSavedQuestions.length} questions saved.`);
    console.log('Press "p"to practice all saved questions');

    // ======================================== */
    // SKELETON LOADER — shown while loadSavedQuestions() is in flight
    // ======================================== */
    function renderSavedSkeleton() {
        if (!savedGrid) return;
        savedGrid.innerHTML = Array.from({ length: 4 }).map(() => `
            <div class="saved-card" aria-hidden="true">
                <div class="saved-card-header">
                    <span class="skeleton" style="display:inline-block;width:90px;height:1rem;"></span>
                    <span class="skeleton" style="display:inline-block;width:24px;height:24px;border-radius:50%;"></span>
                </div>
                <div class="skeleton" style="width:100%;height:1rem;margin:0.75rem 0 0.5rem;"></div>
                <div class="skeleton" style="width:85%;height:1rem;margin-bottom:1rem;"></div>
                <div class="skeleton" style="width:100%;height:2.5rem;margin-bottom:0.5rem;"></div>
                <div class="skeleton" style="width:100%;height:2.5rem;"></div>
            </div>
        `).join('');
    }

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    (async function initSaved() {
        renderSavedSkeleton();
        const ok = await loadSavedQuestions();
        if (ok) renderSavedQuestions();
    })();

})();