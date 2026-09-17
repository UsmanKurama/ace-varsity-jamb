// ======================================== */
// LEADERBOARD PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE LEADERBOARD DATA — from Supabase leaderboard_view
    // ======================================== */
    let mockData = { totalUsers: 0, topPerformers: [], leaderboard: [] };

    function initialsOf(name) {
        return (name || 'U').split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
    }

    async function loadLeaderboardData() {
        const { data, error } = await window.sb
            .from('leaderboard_view')
            .select('user_id, full_name, avg_score, total_questions, streak_days, total_sessions')
            .gt('total_sessions', 0)
            .order('avg_score', { ascending: false })
            .limit(100);

        if (error) {
            console.error('Failed to load leaderboard:', error);
            return;
        }

        const rows = (data || []).map((r, i) => ({
            id: r.user_id,
            rank: i + 1,
            name: r.full_name || 'Anonymous Student',
            initials: initialsOf(r.full_name),
            subject: 'Overall',
            level: '-',
            score: Math.round(r.avg_score || 0),
            questions: r.total_questions || 0,
            streak: r.streak_days || 0
        }));

        mockData.totalUsers = rows.length;
        mockData.topPerformers = rows.slice(0, 3);
        mockData.leaderboard = rows.slice(3);
    }


    // Additional mock data for filtering
    const subjectMapping = {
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

    // ======================================== */
    // STATE
    // ======================================== */
    let currentPage = 1;
    const itemsPerPage = 10;
    let filteredData = [...mockData.leaderboard];
    let currentFilters = {
        period: 'all',
        subject: 'all',
        level: 'all'
    };

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const topPerformersContainer = document.getElementById('topPerformers');
    const leaderboardBody = document.getElementById('leaderboardBody');
    const paginationContainer = document.getElementById('pagination');
    const totalUsersEl = document.getElementById('totalUsers');
    const noResultsEl = document.getElementById('noResults');
    const clearFiltersBtn = document.getElementById('clearFilters');
    const applyFiltersBtn = document.getElementById('applyFilters');

    const periodFilter = document.getElementById('periodFilter');
    const subjectFilter = document.getElementById('subjectFilter');
    const levelFilter = document.getElementById('levelFilter');

    // ======================================== */
    // RENDER TOP PERFORMERS
    // ======================================== */
    function renderTopPerformers() {
        if (!topPerformersContainer) return;

        const medals = [
            '<i class="fas fa-medal" style="color:#FFD700;" aria-label="1st place"></i>',
            '<i class="fas fa-medal" style="color:#C0C0C0;" aria-label="2nd place"></i>',
            '<i class="fas fa-medal" style="color:#CD7F32;" aria-label="3rd place"></i>'
        ];
        const colors = ['#F59E0B', '#94A3B8', '#CD7F32'];

        topPerformersContainer.innerHTML = mockData.topPerformers.map((performer, index) => `
            <div class="top-performer-card top-${index + 1} hover-lift">
                <div class="top-performer-medal">${medals[index]}</div>
                <div class="top-performer-avatar" style="background: ${colors[index]}20; color: ${colors[index]};">
                    ${performer.initials}
                </div>
                <h3 class="top-performer-name">${performer.name}</h3>
                <p class="top-performer-subject">${performer.subject}</p>
                <div class="top-performer-stats">
                    <div class="top-performer-stat">
                        <span class="top-performer-stat-number">${performer.score}%</span>
                        <span class="top-performer-stat-label">Score</span>
                    </div>
                    <div class="top-performer-stat">
                        <span class="top-performer-stat-number">${performer.questions}</span>
                        <span class="top-performer-stat-label">Questions</span>
                    </div>
                    <div class="top-performer-stat">
                        <span class="top-performer-stat-number">${performer.streak}</span>
                        <span class="top-performer-stat-label">Streak</span>
                    </div>
                </div>
                <span class="top-performer-level badge badge-${performer.level.toLowerCase()}">
                    ${performer.level}
                </span>
            </div>
        `).join('');
    }

    // ======================================== */
    // FILTER DATA
    // ======================================== */
    function filterData() {
        let data = [...mockData.leaderboard];

        // Subject filter
        if (currentFilters.subject !== 'all') {
            const subjectName = subjectMapping[currentFilters.subject] || currentFilters.subject;
            data = data.filter(item => item.subject === subjectName);
        }

        // Level filter
        if (currentFilters.level !== 'all') {
            data = data.filter(item => item.level.toLowerCase() === currentFilters.level);
        }

        // Period filter (simulate by sorting)
        if (currentFilters.period === 'week') {
            data = data.slice(0, Math.min(15, data.length));
        } else if (currentFilters.period === 'month') {
            data = data.slice(0, Math.min(30, data.length));
        }

        // Sort by score descending
        data.sort((a, b) => b.score - a.score);

        // Re-assign ranks
        data.forEach((item, index) => {
            item.rank = index + 1;
        });

        filteredData = data;
        currentPage = 1;
        return data;
    }

    // ======================================== */
    // RENDER LEADERBOARD TABLE
    // ======================================== */
    function renderLeaderboard() {
        const data = filterData();
        const totalItems = data.length;

        // Update total users
        if (totalUsersEl) {
            totalUsersEl.textContent = `${mockData.totalUsers} total users`;
        }

        // Show/hide no results
        if (totalItems === 0) {
            noResultsEl.style.display = 'block';
            leaderboardBody.innerHTML = '';
            paginationContainer.innerHTML = '';
            return;
        }
        noResultsEl.style.display = 'none';

        // Paginate
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
        const pageItems = data.slice(startIndex, endIndex);

        // Render rows
        leaderboardBody.innerHTML = pageItems.map(item => `
            <tr class="${item.rank <= 3 ? 'top-ranked' : ''}">
                <td class="rank-cell">
                    ${item.rank <= 3 ? [
                        '<i class="fas fa-medal" style="color:#FFD700;" aria-label="1st place"></i>',
                        '<i class="fas fa-medal" style="color:#C0C0C0;" aria-label="2nd place"></i>',
                        '<i class="fas fa-medal" style="color:#CD7F32;" aria-label="3rd place"></i>'
                    ][item.rank - 1] : `#${item.rank}`}
                </td>
                <td class="name-cell">
                    <div class="student-info">
                        <span class="student-avatar" style="background: ${window.avatarGradient ? window.avatarGradient(item.id || item.name) : 'linear-gradient(135deg, #10B981, #059669)'};">${item.initials}</span>
                        <span class="student-name">${item.name}</span>
                    </div>
                </td>
                <td>${item.subject}</td>
                <td><span class="badge badge-${item.level.toLowerCase()}">${item.level}</span></td>
                <td class="score-cell">${item.score}%</td>
                <td>${item.questions}</td>
            </tr>
        `).join('');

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
                renderLeaderboard();
                // Scroll to table
                document.querySelector('.leaderboard-table-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    // ======================================== */
    // APPLY FILTERS
    // ======================================== */
    function applyFilters() {
        currentFilters = {
            period: periodFilter ? periodFilter.value : 'all',
            subject: subjectFilter ? subjectFilter.value : 'all',
            level: levelFilter ? levelFilter.value : 'all'
        };
        renderLeaderboard();
    }

    // ======================================== */
    // CLEAR FILTERS
    // ======================================== */
    function clearFilters() {
        if (periodFilter) periodFilter.value = 'all';
        if (subjectFilter) subjectFilter.value = 'all';
        if (levelFilter) levelFilter.value = 'all';
        applyFilters();
    }

    // ======================================== */
    // EVENT LISTENERS
    // ======================================== */
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', applyFilters);
    }

    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', clearFilters);
    }

    // Enter key on filters
    document.querySelectorAll('.filter-select').forEach(select => {
        select.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                applyFilters();
            }
        });
    });

    // ======================================== */
    // SMOOTH SCROLL FOR ANCHOR LINKS
    // ======================================== */
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href === '#') return;

            const target = document.querySelector(href);
            if (target) {
                e.preventDefault();
                const navHeight = document.querySelector('.navbar')?.offsetHeight || 70;
                const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navHeight - 20;
                window.scrollTo({ top: targetPosition, behavior: 'smooth' });
            }
        });
    });

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // 'f' key to focus first filter
        if (e.key === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' ||
                activeElement.tagName === 'TEXTAREA' ||
                activeElement.tagName === 'SELECT')) {
                return;
            }
            if (periodFilter) periodFilter.focus();
        }
    });

    // ======================================== */
    // TRACK LEADERBOARD INTERACTIONS (Analytics)
    // ======================================== */
    function trackInteractions() {
        // Track filter changes
        document.querySelectorAll('.filter-select').forEach(select => {
            select.addEventListener('change', function() {
                const filterName = this.id.replace('Filter', '');
                const value = this.value;
                console.log(`Filter changed: ${filterName} = ${value}`);
                // TODO: Add analytics tracking
                // gtag('event', 'leaderboard_filter', {
                //     filter_name: filterName,
                //     value: value
                // });
            });
        });

        // Track top performer clicks
        document.addEventListener('click', function(e) {
            const card = e.target.closest('.top-performer-card');
            if (card) {
                const name = card.querySelector('.top-performer-name')?.textContent || 'Unknown';
                console.log(`Top performer clicked: ${name}`);
                // TODO: Add analytics tracking
                // gtag('event', 'top_performer_click', {
                //     name: name
                // });
            }
        });
    }

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Leaderboard');
    console.log(`${mockData.totalUsers} total users on the leaderboard.`);
    console.log('Press "f"to focus the filters');

    // ======================================== */
    // SKELETON LOADING STATE
    // Shown immediately while loadLeaderboardData() is in flight, sized to
    // match the real top-performer cards / table rows so nothing jumps when
    // the real content swaps in.
    // ======================================== */
    function renderSkeletons() {
        if (topPerformersContainer) {
            topPerformersContainer.innerHTML = [1, 2, 3].map(() => `
                <div class="top-performer-card" aria-hidden="true">
                    <div class="top-performer-medal skeleton" style="width:28px;height:28px;border-radius:50%;margin:0 auto 0.75rem;"></div>
                    <div class="top-performer-avatar skeleton" style="width:56px;height:56px;border-radius:50%;margin:0 auto 0.75rem;"></div>
                    <div class="skeleton" style="width:70%;height:1rem;margin:0 auto 0.5rem;"></div>
                    <div class="skeleton" style="width:50%;height:0.8rem;margin:0 auto;"></div>
                </div>
            `).join('');
        }
        if (leaderboardBody) {
            leaderboardBody.innerHTML = Array.from({ length: 8 }).map(() => `
                <tr aria-hidden="true">
                    <td><span class="skeleton" style="width:1.5rem;height:1rem;"></span></td>
                    <td><span class="skeleton" style="width:120px;height:1rem;"></span></td>
                    <td><span class="skeleton" style="width:90px;height:1rem;"></span></td>
                    <td><span class="skeleton" style="width:60px;height:1rem;"></span></td>
                    <td><span class="skeleton" style="width:40px;height:1rem;"></span></td>
                    <td><span class="skeleton" style="width:40px;height:1rem;"></span></td>
                </tr>
            `).join('');
        }
    }

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    async function init() {
        renderSkeletons();
        await loadLeaderboardData();
        renderTopPerformers();
        renderLeaderboard();
        trackInteractions();

        // Animate rank cells on load
        setTimeout(() => {
            document.querySelectorAll('.rank-cell').forEach((cell, index) => {
                cell.style.opacity = '0';
                cell.style.transform = 'scale(0.8)';
                setTimeout(() => {
                    cell.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
                    cell.style.opacity = '1';
                    cell.style.transform = 'scale(1)';
                }, index * 30);
            });
        }, 300);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();