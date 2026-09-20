// ======================================== */
// PRACTICE HISTORY PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE PRACTICE HISTORY — loaded from Supabase
    // ======================================== */
    let mockPracticeData = [];

    // A session's "level" is really its difficulty, except mock exams store
    // 'mixed' (they pull from every difficulty tier) — label those as "Mock Exam".
    function levelLabel(level) {
        return level === 'mixed' ? 'Mock Exam' : level.charAt(0).toUpperCase() + level.slice(1);
    }

    async function loadPracticeHistory() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return false;
        }

        const { data, error } = await window.sb
            .from('practice_results')
            .select(`
                id, session_id, total_questions, correct_count, incorrect_count, unanswered_count,
                score, time_used_seconds, created_at,
                practice_sessions ( difficulty ),
                practice_subject_results ( subject_id, total_questions, correct_count, score, subjects ( name ) )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(200);

        if (error) {
            console.error('Failed to load practice history:', error);
            mockPracticeData = [];
            return true;
        }

        mockPracticeData = (data || []).map(r => {
            const subjectNames = (r.practice_subject_results || []).map(sr => sr.subjects ? sr.subjects.name : null).filter(Boolean);
            return {
                id: r.session_id,
                date: r.created_at.slice(0, 10),
                subject: subjectNames.length ? subjectNames.join(', ') : 'General',
                level: r.practice_sessions ? r.practice_sessions.difficulty : '-',
                score: Math.round(r.score || 0),
                totalQuestions: r.total_questions,
                correct: r.correct_count,
                incorrect: r.total_questions - r.correct_count,
                status: 'completed',
                duration: Math.round((r.time_used_seconds || 0) / 60),
                details: { correctAnswers: [], wrongAnswers: [] }
            };
        });

        return true;
    }


    // ======================================== */
    // STATE
    // ======================================== */
    let currentPage = 1;
    const itemsPerPage = 8;
    let filteredData = [...mockPracticeData];
    let currentFilters = {
        level: 'all',
        subject: 'all',
        period: 'all'
    };

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const totalPractices = document.getElementById('totalPractices');
    const totalQuestions = document.getElementById('totalQuestions');
    const averageScore = document.getElementById('averageScore');
    const bestScore = document.getElementById('bestScore');
    const historyBody = document.getElementById('historyBody');
    const paginationContainer = document.getElementById('pagination');
    const sessionCount = document.getElementById('sessionCount');
    const noResults = document.getElementById('noResults');

    const levelFilter = document.getElementById('levelFilter');
    const subjectFilter = document.getElementById('subjectFilter');
    const periodFilter = document.getElementById('periodFilter');
    const clearFiltersBtn = document.getElementById('clearFilters');
    const startPracticeBtn = document.getElementById('startPracticeBtn');
    const startPracticeEmpty = document.getElementById('startPracticeEmpty');

    // ======================================== */
    // UPDATE STATS
    // ======================================== */
    function updateStats(data) {
        const total = data.length;
        const totalQ = data.reduce((sum, item) => sum + item.totalQuestions, 0);
        const avg = total > 0 ? Math.round(data.reduce((sum, item) => sum + item.score, 0) / total) : 0;
        const best = total > 0 ? Math.max(...data.map(item => item.score)) : 0;

        if (totalPractices) totalPractices.textContent = total;
        if (totalQuestions) totalQuestions.textContent = totalQ.toLocaleString();
        if (averageScore) averageScore.textContent = avg + '%';
        if (bestScore) bestScore.textContent = best + '%';
    }

    // ======================================== */
    // FILTER DATA
    // ======================================== */
    function filterData() {
        let data = [...mockPracticeData];

        // Level filter
        if (currentFilters.level !== 'all') {
            data = data.filter(item => item.level === currentFilters.level);
        }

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

        // Period filter
        if (currentFilters.period === 'week') {
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            data = data.filter(item => new Date(item.date) >= weekAgo);
        } else if (currentFilters.period === 'month') {
            const monthAgo = new Date();
            monthAgo.setDate(monthAgo.getDate() - 30);
            data = data.filter(item => new Date(item.date) >= monthAgo);
        }

        // Sort by date descending (newest first)
        data.sort((a, b) => new Date(b.date) - new Date(a.date));

        filteredData = data;
        currentPage = 1;
        return data;
    }

    // ======================================== */
    // RENDER HISTORY TABLE
    // ======================================== */
    function renderHistory() {
        const data = filterData();
        const totalItems = data.length;

        // Update stats
        updateStats(data);

        // Update session count
        if (sessionCount) {
            sessionCount.textContent = `${totalItems} sessions`;
        }

        // Show/hide no results
        if (totalItems === 0) {
            noResults.style.display = 'block';
            historyBody.innerHTML = '';
            paginationContainer.innerHTML = '';
            return;
        }
        noResults.style.display = 'none';

        // Paginate
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
        const pageItems = data.slice(startIndex, endIndex);

        // Render rows
        historyBody.innerHTML = pageItems.map(item => {
            const date = new Date(item.date);
            const formattedDate = date.toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric', 
                year: 'numeric' 
            });
            const statusClass = item.score >= 70 ? 'status-passed' : 
                               item.score >= 50 ? 'status-average' : 'status-failed';
            const statusText = item.score >= 70 ? 'Passed' : 
                              item.score >= 50 ? 'Average' : 'Needs Improvement';
            const levelClass = item.level;

            return `
                <tr>
                    <td>${formattedDate}</td>
                    <td>${item.subject}</td>
                    <td><span class="level-badge level-${levelClass}">${levelLabel(item.level)}</span></td>
                    <td class="score-cell">${item.score}%</td>
                    <td>${item.totalQuestions}</td>
                    <td>${item.correct}</td>
                    <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                    <td>
                        <button class="btn btn-sm btn-outline view-details" data-id="${item.id}">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        // Add click events to view details buttons
        document.querySelectorAll('.view-details').forEach(btn => {
            btn.addEventListener('click', function() {
                const id = parseInt(this.dataset.id);
                const session = mockPracticeData.find(s => s.id === id);
                if (session) {
                    showSessionDetails(session);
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

        // Show limited page numbers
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

        // Add event listeners to pagination buttons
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
                renderHistory();
                // Scroll to table
                document.querySelector('.history-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    // ======================================== */
    // SHOW SESSION DETAILS (Modal)
    // ======================================== */
    function showSessionDetails(session) {
        const date = new Date(session.date);
        const formattedDate = date.toLocaleDateString('en-US', { 
            month: 'long', 
            day: 'numeric', 
            year: 'numeric' 
        });

        const modal = document.createElement('div');
        modal.className = 'modal-overlay session-modal-overlay active';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');

        modal.innerHTML = `
            <div class="modal session-modal">
                <div class="modal-header">
                    <h3 class="modal-title">Session Details</h3>
                    <button class="modal-close" aria-label="Close modal">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="session-detail">
                        <div class="session-detail-header">
                            <div class="session-detail-info">
                                <p><strong>Subject:</strong> ${session.subject}</p>
                                <p><strong>Level:</strong> ${levelLabel(session.level)}</p>
                                <p><strong>Date:</strong> ${formattedDate}</p>
                                <p><strong>Duration:</strong> ${session.duration} minutes</p>
                            </div>
                            <div class="session-detail-score">
                                <span class="session-score-number">${session.score}%</span>
                                <span class="session-score-label">Score</span>
                            </div>
                        </div>
                        
                        <div class="session-detail-stats">
                            <div class="session-stat">
                                <span class="session-stat-number">${session.totalQuestions}</span>
                                <span class="session-stat-label">Total Questions</span>
                            </div>
                            <div class="session-stat">
                                <span class="session-stat-number">${session.correct}</span>
                                <span class="session-stat-label">Correct</span>
                            </div>
                            <div class="session-stat">
                                <span class="session-stat-number">${session.incorrect}</span>
                                <span class="session-stat-label">Incorrect</span>
                            </div>
                            <div class="session-stat">
                                <span class="session-stat-number">${Math.round((session.correct / session.totalQuestions) * 100)}%</span>
                                <span class="session-stat-label">Accuracy</span>
                            </div>
                        </div>

                        <div class="session-detail-section">
                            <h4>Answer Breakdown</h4>
                            <div class="answer-breakdown">
                                <div class="answer-correct">
                                    <span class="answer-label">Correct Answers:</span>
                                    <span class="answer-list">${session.details.correctAnswers.join(', ')}</span>
                                </div>
                                <div class="answer-incorrect">
                                    <span class="answer-label">Incorrect Answers:</span>
                                    <span class="answer-list">${session.details.wrongAnswers.length > 0 ? session.details.wrongAnswers.join(', ') : 'None'}</span>
                                </div>
                            </div>
                        </div>

                        <div class="session-detail-actions">
                            <a href="${session.level === 'mixed' ? '/practice/mock.html' : `/practice/configure.html?difficulty=${session.level}`}" class="btn btn-primary">
                                <i class="fas fa-redo"></i> ${session.level === 'mixed' ? 'Retry Mock Exam' : 'Retry Practice'}
                            </a>
                            <button class="btn btn-outline close-modal-btn">
                                <i class="fas fa-times"></i> Close
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';

        // Close modal
        const closeModal = modal.querySelector('.modal-close');
        const closeBtn = modal.querySelector('.close-modal-btn');
        const closeFn = function() {
            modal.remove();
            document.body.style.overflow = '';
        };

        closeModal.addEventListener('click', closeFn);
        closeBtn.addEventListener('click', closeFn);

        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeFn();
            }
        });

        // Escape key to close
        const escHandler = function(e) {
            if (e.key === 'Escape') {
                closeFn();
                document.removeEventListener('keydown', escHandler);
            }
        };
        document.addEventListener('keydown', escHandler);
    }

    // ======================================== */
    // APPLY FILTERS
    // ======================================== */
    function applyFilters() {
        currentFilters = {
            level: levelFilter ? levelFilter.value : 'all',
            subject: subjectFilter ? subjectFilter.value : 'all',
            period: periodFilter ? periodFilter.value : 'all'
        };
        renderHistory();
    }

    // ======================================== */
    // CLEAR FILTERS
    // ======================================== */
    function clearFilters() {
        if (levelFilter) levelFilter.value = 'all';
        if (subjectFilter) subjectFilter.value = 'all';
        if (periodFilter) periodFilter.value = 'all';
        applyFilters();
    }

    // ======================================== */
    // EVENT LISTENERS
    // ======================================== */
    if (levelFilter) levelFilter.addEventListener('change', applyFilters);
    if (subjectFilter) subjectFilter.addEventListener('change', applyFilters);
    if (periodFilter) periodFilter.addEventListener('change', applyFilters);
    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', clearFilters);

    // Start practice buttons
    const startPractice = function() {
        window.location.href = '/practice/';
    };

    if (startPracticeBtn) startPracticeBtn.addEventListener('click', startPractice);
    if (startPracticeEmpty) startPracticeEmpty.addEventListener('click', startPractice);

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
            if (startPracticeBtn) startPracticeBtn.click();
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Practice History');
    console.log('Press "p"to start a new practice session');

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    (async function initPracticeHistory() {
        const ok = await loadPracticeHistory();
        if (ok) renderHistory();
    })();

})();