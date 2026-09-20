// ======================================== */
// DASHBOARD PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // WEST AFRICAN TIME (WAT, UTC+1, no DST) HELPERS
    // JAMB is a Nigerian exam, so greetings and the "day" boundary used for
    // the practice streak are both anchored to WAT rather than each
    // visitor's device clock/timezone — a visitor with a misconfigured
    // clock, or checking in from outside Nigeria, still gets a greeting
    // and streak that match what's actually happening in Nigeria right now.
    // ======================================== */
    const WAT_OFFSET_MS = 60 * 60 * 1000; // UTC+1

    function nowInWAT() {
        return new Date(Date.now() + WAT_OFFSET_MS);
    }

    function watDateKey(dateInput) {
        const d = new Date(new Date(dateInput).getTime() + WAT_OFFSET_MS);
        return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
    }

    function watMidnight(watDate) {
        return new Date(Date.UTC(watDate.getUTCFullYear(), watDate.getUTCMonth(), watDate.getUTCDate()));
    }

    function getGreeting() {
        const hour = nowInWAT().getUTCHours(); // WAT wall-clock hour, thanks to the offset above
        if (hour < 12) return 'Good morning';
        if (hour < 17) return 'Good afternoon';
        return 'Good evening';
    }

    // Consecutive-day practice streak, counted by WAT calendar day so it
    // can't be thrown off by a session logged just before/after local
    // midnight in some other timezone. A streak is "alive" if the user
    // practiced today OR yesterday (WAT) — practicing today isn't required
    // yet to keep yesterday's streak going, since today isn't over.
    function calculateStreak(sessions) {
        if (!sessions || !sessions.length) return 0;
        const dayKeys = new Set(sessions.map(s => watDateKey(s.created_at)));
        const today = watMidnight(nowInWAT());
        const keyFor = (d) => `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;

        const hasToday = dayKeys.has(keyFor(today));
        const yesterday = new Date(today);
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);
        const hasYesterday = dayKeys.has(keyFor(yesterday));

        if (!hasToday && !hasYesterday) return 0; // streak broken — no practice today or yesterday

        let streak = 1;
        const cursor = hasToday ? new Date(today) : new Date(yesterday);
        while (true) {
            cursor.setUTCDate(cursor.getUTCDate() - 1);
            if (dayKeys.has(keyFor(cursor))) {
                streak++;
            } else {
                break;
            }
        }
        return streak;
    }

    // ======================================== */
    // JAMB EXAM COUNTDOWN + MOTIVATION
    // ======================================== */
    const JAMB_EXAM_DATE = new Date(Date.UTC(2027, 3, 1)); // April 2027 (month is 0-indexed: 3 = April)

    function monthsUntilExam() {
        const now = watMidnight(nowInWAT());
        let months = (JAMB_EXAM_DATE.getUTCFullYear() - now.getUTCFullYear()) * 12
            + (JAMB_EXAM_DATE.getUTCMonth() - now.getUTCMonth());
        // If we've passed the exam's day-of-month within the target month, don't round up.
        if (now.getUTCDate() > JAMB_EXAM_DATE.getUTCDate()) months -= 1;
        return Math.max(months, 0);
    }

    const MOTIVATION_PHRASES = [
        'Every question you practice today is a mark closer to your dream course.',
        'Small daily wins add up — keep showing up for yourself.',
        'Consistency beats cramming. You\'re building real momentum.',
        'Your future self is counting on the work you put in today.',
        'Discipline now, celebration later — you\'ve got this.',
        'Top scorers aren\'t lucky, they\'re consistent. Keep going.',
        'One more session today is one step closer to your goal score.',
        'You don\'t have to be perfect, just consistent. Keep at it.'
    ];

    function pickMotivation() {
        // Stable per-day pick (WAT), so it doesn't change on every refresh.
        const dayIndex = Math.floor(watMidnight(nowInWAT()).getTime() / (24 * 60 * 60 * 1000));
        return MOTIVATION_PHRASES[dayIndex % MOTIVATION_PHRASES.length];
    }

    function renderGreetingAndCountdown() {
        const greetingEl = document.getElementById('dashboardGreeting');
        if (greetingEl) greetingEl.textContent = getGreeting() + ',';

        const months = monthsUntilExam();
        const countdownEl = document.getElementById('examCountdown');
        if (countdownEl) {
            countdownEl.textContent = months <= 0
                ? 'JAMB is happening this month!'
                : `${months} month${months === 1 ? '' : 's'} until JAMB (April 2027)`;
        }
        const motivationEl = document.getElementById('examMotivation');
        if (motivationEl) motivationEl.textContent = pickMotivation();
    }

    // ======================================== */
    // LIVE DATA — loaded from Supabase
    // ======================================== */
    let mockUserData = {
        name: '',
        totalPractices: 0,
        totalQuestions: 0,
        averageScore: 0,
        streakDays: 0,
        recentActivities: [],
        subjectProgress: [],
        allSessions: [],
        weeklyData: { labels: [], scores: [], questions: [] },
        monthlyData: { labels: [], scores: [], questions: [] },
        allData: { labels: [], scores: [], questions: [] }
    };
    let currentUserId = null;

    function timeAgo(dateStr) {
        const diffMs = Date.now() - new Date(dateStr).getTime();
        const mins = Math.floor(diffMs / 60000);
        if (mins < 1) return 'Just now';
        if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
        const days = Math.floor(hrs / 24);
        return `${days} day${days > 1 ? 's' : ''} ago`;
    }

    async function loadDashboardData() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return false;
        }
        currentUserId = user.id;

        const { profile } = await window.getUserProfile(user.id);
        mockUserData.name = (profile && profile.full_name) ? profile.full_name.split(' ')[0] : (user.email ? user.email.split('@')[0] : 'Student');

        const { data: sessions, error } = await window.sb
            .from('practice_results')
            .select(`
                id, session_id, total_questions, score, created_at,
                practice_sessions ( difficulty ),
                practice_subject_results ( subject_id, score, subjects ( name ) )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(1000);

        if (error) {
            console.error('Failed to load sessions:', error);
            // Even without session history, fall back to the profile's stored
            // streak rather than showing nothing.
            mockUserData.streakDays = (profile && profile.streak_days) || 0;
            return true;
        }

        const allSessions = sessions || [];
        mockUserData.allSessions = allSessions;
        // Calculated live from actual session dates (WAT calendar days) —
        // this is what was wrong before: the dashboard displayed whatever
        // profile.streak_days happened to hold, which isn't guaranteed to
        // stay in sync, instead of counting the user's real session history
        // it was already fetching right here.
        mockUserData.streakDays = calculateStreak(allSessions);
        mockUserData.totalPractices = allSessions.length;
        mockUserData.totalQuestions = allSessions.reduce((sum, s) => sum + (s.total_questions || 0), 0);
        mockUserData.averageScore = allSessions.length
            ? Math.round(allSessions.reduce((sum, s) => sum + (s.score || 0), 0) / allSessions.length)
            : 0;

        // Recent activities (last 6)
        mockUserData.recentActivities = allSessions.slice(0, 6).map(s => {
            const subjNames = (s.practice_subject_results || []).map(sr => sr.subjects ? sr.subjects.name : null).filter(Boolean);
            const difficulty = s.practice_sessions ? s.practice_sessions.difficulty : '';
            const activityTitle = difficulty === 'mixed'
                ? 'Completed JAMB Mock Exam'
                : `Completed ${difficulty ? difficulty.charAt(0).toUpperCase() + difficulty.slice(1) : ''} Practice`;
            return {
                type: 'completed',
                title: activityTitle,
                subtitle: `${subjNames.join(', ') || 'Subject'} - ${s.total_questions} questions - ${Math.round(s.score)}%`,
                time: timeAgo(s.created_at)
            };
        });

        // Subject progress: average score per subject (across all sessions' per-subject results)
        const bySubject = {};
        allSessions.forEach(s => {
            (s.practice_subject_results || []).forEach(sr => {
                const name = sr.subjects ? sr.subjects.name : 'Other';
                if (!bySubject[name]) bySubject[name] = { total: 0, count: 0 };
                bySubject[name].total += (sr.score || 0);
                bySubject[name].count += 1;
            });
        });
        mockUserData.subjectProgress = Object.keys(bySubject).map(name => ({
            name,
            progress: Math.round(bySubject[name].total / bySubject[name].count)
        }));

        // Weekly chart: last 7 days
        const dayLabels = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
        const now = new Date();
        const weekBuckets = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(now.getDate() - i);
            weekBuckets.push({ label: dayLabels[d.getDay()], date: d.toISOString().slice(0, 10), scores: [], questions: 0 });
        }
        allSessions.forEach(s => {
            const dateStr = s.created_at.slice(0, 10);
            const bucket = weekBuckets.find(b => b.date === dateStr);
            if (bucket) { bucket.scores.push(s.score || 0); bucket.questions += (s.total_questions || 0); }
        });
        mockUserData.weeklyData = {
            labels: weekBuckets.map(b => b.label),
            scores: weekBuckets.map(b => b.scores.length ? Math.round(b.scores.reduce((a,b2)=>a+b2,0)/b.scores.length) : 0),
            questions: weekBuckets.map(b => b.questions)
        };

        // Monthly chart: last 4 weeks
        const weekOfBuckets = [];
        for (let i = 3; i >= 0; i--) {
            const start = new Date(now);
            start.setDate(now.getDate() - (i * 7 + 6));
            const end = new Date(now);
            end.setDate(now.getDate() - (i * 7));
            weekOfBuckets.push({ label: `Week ${4 - i}`, start, end, scores: [], questions: 0 });
        }
        allSessions.forEach(s => {
            const d = new Date(s.created_at);
            const bucket = weekOfBuckets.find(b => d >= b.start && d <= b.end);
            if (bucket) { bucket.scores.push(s.score || 0); bucket.questions += (s.total_questions || 0); }
        });
        mockUserData.monthlyData = {
            labels: weekOfBuckets.map(b => b.label),
            scores: weekOfBuckets.map(b => b.scores.length ? Math.round(b.scores.reduce((a,b2)=>a+b2,0)/b.scores.length) : 0),
            questions: weekOfBuckets.map(b => b.questions)
        };

        // All-time chart: last 6 months
        const monthLabels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const monthBuckets = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            monthBuckets.push({ label: monthLabels[d.getMonth()], year: d.getFullYear(), month: d.getMonth(), scores: [], questions: 0 });
        }
        allSessions.forEach(s => {
            const d = new Date(s.created_at);
            const bucket = monthBuckets.find(b => b.year === d.getFullYear() && b.month === d.getMonth());
            if (bucket) { bucket.scores.push(s.score || 0); bucket.questions += (s.total_questions || 0); }
        });
        mockUserData.allData = {
            labels: monthBuckets.map(b => b.label),
            scores: monthBuckets.map(b => b.scores.length ? Math.round(b.scores.reduce((a,b2)=>a+b2,0)/b.scores.length) : 0),
            questions: monthBuckets.map(b => b.questions)
        };

        return true;
    }


    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const userDisplayName = document.getElementById('userDisplayName');
    const totalPractices = document.getElementById('totalPractices');
    const totalQuestions = document.getElementById('totalQuestions');
    const averageScore = document.getElementById('averageScore');
    const streakDays = document.getElementById('streakDays');
    const activityList = document.getElementById('activityList');
    const subjectProgressList = document.getElementById('subjectProgressList');
    const chartFilter = document.getElementById('chartFilter');
    const startPracticeBtn = document.getElementById('startPracticeBtn');

    // ======================================== */
    // UPDATE STATS
    // ======================================== */
    function updateStats() {
        if (userDisplayName) userDisplayName.textContent = mockUserData.name;
        if (totalPractices) totalPractices.textContent = mockUserData.totalPractices;
        if (totalQuestions) totalQuestions.textContent = mockUserData.totalQuestions.toLocaleString();
        if (averageScore) averageScore.textContent = mockUserData.averageScore + '%';
        if (streakDays) streakDays.textContent = mockUserData.streakDays;
    }

    // ======================================== */
    // RENDER ACTIVITIES
    // ======================================== */
    function renderActivities() {
        if (!activityList) return;

        const iconMap = {
            completed: 'fas fa-check-circle',
            practice: 'fas fa-book-open',
            streak: 'fas fa-fire'
        };

        const iconClassMap = {
            completed: 'completed',
            practice: 'practice',
            streak: 'streak'
        };

        activityList.innerHTML = mockUserData.recentActivities.slice(0, 5).map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${iconClassMap[activity.type] || ''}">
                    <i class="${iconMap[activity.type] || 'fas fa-circle'}"></i>
                </div>
                <div class="activity-content">
                    <p class="activity-title">${activity.title}</p>
                    <p class="activity-subtitle">${activity.subtitle}</p>
                </div>
                <span class="activity-time">${activity.time}</span>
            </div>
        `).join('');
    }

    // ======================================== */
    // RENDER SUBJECT PROGRESS
    // ======================================== */
    function renderSubjectProgress() {
        if (!subjectProgressList) return;

        const colors = {
            'English': '#1E3A8A',
            'Mathematics': '#059669',
            'Physics': '#7C3AED',
            'Chemistry': '#DC2626',
            'Biology': '#16A34A',
            'Economics': '#D97706',
            'Government': '#7C3AED',
            'Commerce': '#0D9488',
            'CRS': '#7C3AED',
            'Literature': '#B91C1C',
            'Geography': '#0D9488'
        };

        subjectProgressList.innerHTML = mockUserData.subjectProgress.map(subject => `
            <div class="subject-progress-item">
                <span class="subject-progress-name">${subject.name}</span>
                <div class="subject-progress-bar-wrapper">
                    <div class="subject-progress-bar" style="width: ${subject.progress}%; background: ${colors[subject.name] || '#F59E0B'};"></div>
                </div>
                <span class="subject-progress-percentage">${subject.progress}%</span>
            </div>
        `).join('');
    }

    // ======================================== */
    // PERFORMANCE CHART
    // ======================================== */
    let performanceChart = null;

    function initChart() {
        const ctx = document.getElementById('performanceChart');
        if (!ctx) return;

        // Destroy existing chart if any
        if (performanceChart) {
            performanceChart.destroy();
        }

        const data = getChartData('week');

        performanceChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.labels,
                datasets: [
                    {
                        label: 'Score (%)',
                        data: data.scores,
                        borderColor: '#F59E0B',
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#F59E0B',
                        pointBorderColor: '#FFFFFF',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Questions Answered',
                        data: data.questions,
                        borderColor: '#1E3A8A',
                        backgroundColor: 'rgba(30, 58, 138, 0.1)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#1E3A8A',
                        pointBorderColor: '#FFFFFF',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            usePointStyle: true,
                            pointStyle: 'circle',
                            padding: 20,
                            font: {
                                family: "'Inter', sans-serif",
                                size: 12
                            }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(255, 255, 255, 0.95)',
                        titleColor: '#1E293B',
                        bodyColor: '#475569',
                        borderColor: '#E2E8F0',
                        borderWidth: 1,
                        cornerRadius: 8,
                        padding: 12,
                        callbacks: {
                            label: function(context) {
                                return context.dataset.label + ': ' + context.parsed.y + (context.dataset.label.includes('Score') ? '%' : '');
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)'
                        },
                        ticks: {
                            callback: function(value) {
                                return value + '%';
                            },
                            font: {
                                size: 11
                            }
                        }
                    },
                    y1: {
                        position: 'right',
                        beginAtZero: true,
                        grid: {
                            display: false
                        },
                        ticks: {
                            font: {
                                size: 11
                            }
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            font: {
                                size: 11
                            }
                        }
                    }
                }
            }
        });

        // Apply dark mode if active
        updateChartTheme();
    }

    function getChartData(filter) {
        switch(filter) {
            case 'month':
                return mockUserData.monthlyData;
            case 'all':
                return mockUserData.allData;
            default:
                return mockUserData.weeklyData;
        }
    }

    function updateChartTheme() {
        if (!performanceChart) return;
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        
        const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
        const textColor = isDark ? '#94A3B8' : '#64748B';
        
        performanceChart.options.scales.y.grid.color = gridColor;
        performanceChart.options.scales.y.ticks.color = textColor;
        performanceChart.options.scales.x.ticks.color = textColor;
        performanceChart.options.scales.y1.ticks.color = textColor;
        
        performanceChart.update();
    }

    // ======================================== */
    // CHART FILTER CHANGE
    // ======================================== */
    if (chartFilter) {
        chartFilter.addEventListener('change', function() {
            const data = getChartData(this.value);
            if (performanceChart) {
                performanceChart.data.labels = data.labels;
                performanceChart.data.datasets[0].data = data.scores;
                performanceChart.data.datasets[1].data = data.questions;
                performanceChart.update();
            }
        });
    }

    // ======================================== */
    // START PRACTICE BUTTON
    // ======================================== */
    if (startPracticeBtn) {
        startPracticeBtn.addEventListener('click', function() {
            // Navigate to practice page or show toast
            const toast = document.getElementById('toastMsg');
            const toastText = document.getElementById('toastText');
            if (toast && toastText) {
                toastText.innerText = 'Redirecting to practice page...';
                toast.classList.add('show');
                setTimeout(() => {
                    toast.classList.remove('show');
                    window.location.href = '/practice/';
                }, 1500);
            } else {
                window.location.href = '/practice/';
            }
        });
    }

    // ======================================== */
    // DARK MODE OBSERVER FOR CHART
    // ======================================== */
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.attributeName === 'data-theme') {
                updateChartTheme();
            }
        });
    });

    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
    });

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
    console.log('Ace Varsity JAMB - Dashboard');
    console.log('Welcome back, '+ mockUserData.name + '!');
    console.log(`Total Practices: ${mockUserData.totalPractices}`);
    console.log(`Questions Answered: ${mockUserData.totalQuestions.toLocaleString()}`);
    console.log(`Average Score: ${mockUserData.averageScore}%`);
    console.log(`Streak: ${mockUserData.streakDays} days`);
    console.log('Press "p"to start a practice session');

    // ======================================== */
    // SKELETON LOADERS — shown while loadDashboardData() is in flight
    // ======================================== */
    function renderDashboardSkeletons() {
        if (activityList) {
            activityList.innerHTML = Array.from({ length: 4 }).map(() => `
                <div class="activity-item" aria-hidden="true">
                    <div class="skeleton" style="width:36px;height:36px;border-radius:50%;flex-shrink:0;"></div>
                    <div class="activity-content" style="flex:1;">
                        <div class="skeleton" style="width:70%;height:0.9rem;margin-bottom:0.4rem;"></div>
                        <div class="skeleton" style="width:50%;height:0.8rem;"></div>
                    </div>
                    <span class="skeleton" style="width:40px;height:0.8rem;"></span>
                </div>
            `).join('');
        }
        if (subjectProgressList) {
            subjectProgressList.innerHTML = Array.from({ length: 4 }).map(() => `
                <div class="subject-progress-item" aria-hidden="true">
                    <div class="skeleton" style="width:40%;height:0.9rem;margin-bottom:0.5rem;"></div>
                    <div class="skeleton" style="width:100%;height:0.6rem;border-radius:1rem;"></div>
                </div>
            `).join('');
        }
    }

    // ======================================== */
    // INITIALIZE DASHBOARD
    // ======================================== */
    async function initDashboard() {
        renderGreetingAndCountdown();
        renderDashboardSkeletons();
        const ok = await loadDashboardData();
        if (!ok) return;
        updateStats();
        renderActivities();
        renderSubjectProgress();
        renderDailyChallenge();
        // Delay chart initialization to ensure canvas is ready
        setTimeout(initChart, 100);
    }

    // ======================================== */
    // TODAY'S CHALLENGE
    // A short, achievable prompt picked from the user's own performance —
    // not random. Rules are checked in priority order (most relevant to
    // someone just getting started, or currently struggling, first); the
    // first one that applies is today's challenge. Completion is checked
    // against sessions actually logged today (WAT), and the small XP bonus
    // is only ever awarded once per calendar day per user.
    // ======================================== */
    const DAILY_CHALLENGES = [
        { id: 'start_streak', xp: 15, target: 1,
          test: (u) => u.streakDays === 0,
          text: 'Complete 1 practice session today to start a new streak.' },
        { id: 'build_habit', xp: 15, target: 2,
          test: (u) => u.totalPractices < 3,
          text: 'Complete 2 practice sessions today to build momentum.' },
        { id: 'score_50', xp: 20, targetScore: 50,
          test: (u) => u.averageScore < 50,
          text: 'Score 50%+ on a session today to boost your average.' },
        { id: 'score_70', xp: 20, targetScore: 70,
          test: (u) => u.averageScore < 70,
          text: 'Score 70%+ on a session today.' },
        { id: 'explore_subject', xp: 20, target: 1,
          test: (u) => u.subjectsCovered < 5,
          text: 'Practice a subject today — variety strengthens your overall score.' },
        { id: 'keep_streak', xp: 20, target: 1,
          test: () => true,
          text: 'Complete a session today to keep your streak alive.' }
    ];

    function pickTodaysChallenge() {
        const stats = {
            streakDays: mockUserData.streakDays,
            totalPractices: mockUserData.totalPractices,
            averageScore: mockUserData.averageScore,
            subjectsCovered: mockUserData.subjectProgress.length
        };
        return DAILY_CHALLENGES.find(c => c.test(stats)) || DAILY_CHALLENGES[DAILY_CHALLENGES.length - 1];
    }

    async function renderDailyChallenge() {
        const card = document.getElementById('dailyChallengeCard');
        if (!card) return;

        const challenge = pickTodaysChallenge();
        const todayKey = watDateKey(nowInWAT());
        const todaysSessions = (mockUserData.allSessions || []).filter(s => watDateKey(s.created_at) === todayKey);

        const isComplete = challenge.targetScore
            ? todaysSessions.some(s => (s.score || 0) >= challenge.targetScore)
            : todaysSessions.length >= challenge.target;

        const textEl = document.getElementById('dailyChallengeText');
        const xpEl = document.getElementById('dailyChallengeXP');
        const statusEl = document.getElementById('dailyChallengeStatus');
        if (textEl) textEl.textContent = challenge.text;
        if (xpEl) xpEl.textContent = `+${challenge.xp} XP`;

        if (!isComplete) {
            if (statusEl) statusEl.innerHTML = '<i class="fas fa-circle-notch"></i> In progress';
            card.classList.remove('challenge-complete');
            return;
        }

        card.classList.add('challenge-complete');
        if (statusEl) statusEl.innerHTML = '<i class="fas fa-circle-check"></i> Completed today';

        // Only award the bonus once per WAT calendar day per user — check
        // for an existing transaction with today's reason before awarding.
        const reason = `daily_challenge:${challenge.id}:${todayKey}`;
        const { data: existing } = await window.sb
            .from('xp_transactions')
            .select('id')
            .eq('user_id', currentUserId)
            .eq('reason', reason)
            .limit(1);

        if (!existing || !existing.length) {
            // The server checks that the practice really happened today and decides the
            // amount (it used to be sent from here, which anyone could fake).
            const { data: claim } = await window.sb.rpc('claim_daily_challenge', { p_challenge_id: challenge.id });
            if (claim && claim.awarded && typeof window.showToast === 'function') {
                window.showToast(`🎯 Challenge complete! +${claim.xp} XP`, 'success');
            }
        }
    }

    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDashboard);
    } else {
        initDashboard();
    }

})();